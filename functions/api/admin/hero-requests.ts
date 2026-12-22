/**
 * GET / POST /api/admin/hero-requests
 * Community-Hero-Anfragen (technisch `author_admin`) prüfen und freigeben.
 * - GET ?status=pending|all : Anfragen inkl. bisheriger Events der Person
 * - POST { id, action: "approve" | "reject", note? }
 *   approve → `trusted_senders` (type=email, level=admin) + Willkommens-Mail; reject → Absage-Mail
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { parseSubmissionRow } from '../../../src/lib/d1Admin.ts';
import { buildHeroDecisionEmail, sendResendEmail } from '../../../src/lib/d1Notify.ts';
import { normalizeEmailForTrust } from '../../../src/lib/editTrust.ts';
import { ensureTrustedSendersTable } from '../_editApply.ts';
import { resolveActiveEventEditLinks } from '../_editTokens.ts';
import { ensureHeroRequestsTable } from '../_heroRequests.ts';
import { syncHeroFlagForEmail } from '../_heroFlag.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

interface RequestRow {
  id: string;
  email: string;
  email_normalized: string;
  name: string;
  organisation: string;
  website: string;
  message: string;
  locale: string;
  source_brand: string;
  source_event_id: string;
  url_risk: string;
  status: string;
  created_at: string;
  decided_at: string | null;
  decided_by: string;
  decision_note: string;
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  try {
    await ensureHeroRequestsTable(db);
    const url = new URL(context.request.url);
    const all = url.searchParams.get('status') === 'all';
    const rows = await (all
      ? db.prepare('SELECT * FROM author_admin_requests ORDER BY created_at DESC LIMIT 200;')
      : db.prepare("SELECT * FROM author_admin_requests WHERE status = 'pending' ORDER BY created_at ASC LIMIT 200;")
    ).all<RequestRow>();
    const requests = rows.results || [];

    // Bisherige Events der Personen (freigegebene Erst-Meldungen)
    const eventsByEmail = new Map<string, Array<{ id: string; titel: string }>>();
    if (requests.length > 0) {
      const approved = await db
        .prepare(
          "SELECT payload_json, published_event_id, titel FROM submissions WHERE status = 'approved' AND published_event_id <> '' ORDER BY reviewed_at DESC LIMIT 3000;",
        )
        .all<{ payload_json: string; published_event_id: string; titel: string }>();
      const wanted = new Set(requests.map((r) => r.email_normalized));
      for (const row of approved.results || []) {
        const payload = parseSubmissionRow({ payload_json: row.payload_json }).payload;
        if (payload.isEdit === true) continue;
        const key = normalizeEmailForTrust(payload.submitterEmail);
        if (!wanted.has(key)) continue;
        const list = eventsByEmail.get(key) ?? [];
        if (!list.some((e) => e.id === row.published_event_id)) list.push({ id: row.published_event_id, titel: row.titel });
        eventsByEmail.set(key, list);
      }
    }

    return jsonResponse(
      {
        ok: true,
        count: requests.length,
        requests: requests.map((r) => {
          let urlRisk: unknown = null;
          try {
            urlRisk = r.url_risk ? JSON.parse(r.url_risk) : null;
          } catch {
            urlRisk = null;
          }
          const events = eventsByEmail.get(r.email_normalized) ?? [];
          return {
            id: r.id,
            email: r.email,
            name: r.name,
            organisation: r.organisation,
            website: r.website,
            message: r.message,
            locale: r.locale,
            sourceBrand: r.source_brand,
            status: r.status,
            createdAt: r.created_at,
            decidedAt: r.decided_at,
            decisionNote: r.decision_note,
            urlRisk,
            eventCount: events.length,
            events: events.slice(0, 5),
          };
        }),
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden der Hero-Anfragen.' },
      500,
      corsHeaders,
    );
  }
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const id = String(body.id || '').trim();
  const action = String(body.action || '').trim().toLowerCase();
  const note = String(body.note || '').trim().slice(0, 400);
  if (!id || !['approve', 'reject'].includes(action)) {
    return jsonResponse(
      { ok: false, error: 'Felder "id" und "action" ("approve" | "reject") sind erforderlich.' },
      400,
      corsHeaders,
    );
  }

  try {
    await ensureHeroRequestsTable(db);
    const row = await db
      .prepare('SELECT * FROM author_admin_requests WHERE id = ? LIMIT 1;')
      .bind(id)
      .first<RequestRow>();
    if (!row) {
      return jsonResponse({ ok: false, error: `Anfrage "${id}" nicht gefunden.` }, 404, corsHeaders);
    }
    if (row.status !== 'pending') {
      return jsonResponse({ ok: false, error: 'Diese Anfrage wurde bereits entschieden.' }, 409, corsHeaders);
    }

    const nowIso = new Date().toISOString();
    if (action === 'approve') {
      await ensureTrustedSendersTable(db);
      await db
        .prepare(
          `INSERT INTO trusted_senders (type, value, level, note, created_at, revoked_at)
           VALUES ('email', ?, 'admin', ?, ?, NULL)
           ON CONFLICT(type, value) DO UPDATE SET level = 'admin', note = excluded.note, revoked_at = NULL;`,
        )
        .bind(row.email_normalized, `Community Hero (${row.name})`, nowIso)
        .run();
    }
    await db
      .prepare(
        'UPDATE author_admin_requests SET status = ?, decided_at = ?, decided_by = ?, decision_note = ? WHERE id = ?;',
      )
      .bind(action === 'approve' ? 'approved' : 'rejected', nowIso, auth.identity.email, note, id)
      .run();
    if (action === 'approve') await syncHeroFlagForEmail(db, row.email_normalized);

    let notified = false;
    const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
    if (resendApiKey && row.email) {
      let editUrl: string | undefined;
      if (action === 'approve' && row.source_event_id) {
        const active = await resolveActiveEventEditLinks(db, context.env, {
          eventId: row.source_event_id,
          sourceBrand: row.source_brand,
        });
        editUrl = active?.links.editUrl;
      }
      const mail = buildHeroDecisionEmail({
        decision: action === 'approve' ? 'approved' : 'rejected',
        name: row.name,
        editUrl,
        sourceBrand: row.source_brand,
        locale: row.locale,
        note,
      });
      notified = await sendResendEmail({
        apiKey: resendApiKey,
        from: mail.from,
        to: row.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        replyTo: String(context.env.NOTIFY_EMAIL_REPLY_TO || '').trim(),
      });
    }

    return jsonResponse(
      { ok: true, id, status: action === 'approve' ? 'approved' : 'rejected', notified },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Speichern der Entscheidung.' },
      500,
      corsHeaders,
    );
  }
}
