/**
 * POST /api/admin/edit-tokens
 * Geschützte Verwaltung von deterministisch ableitbaren Magic-Edit-Links pro Event:
 * - action: "list"   → aktive Token-Metadaten (nie Klartext-Token)
 * - action: "link"   → aktuellen aktiven Link erneut ableiten (ohne Rotation)
 * - action: "resend" → aktuellen aktiven Link erneut per E-Mail senden (ohne Rotation)
 * - action: "revoke" → alle aktiven Tokens für eventId sofort sperren
 * - action: "rotate" → alte Tokens sperren, `token_version` erhöhen & neuen Link zurückgeben
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  buildSubmissionDecisionEmail,
  resolveBrandMailMeta,
  sendResendEmail,
} from '../../../src/lib/d1Notify.ts';
import { parseSubmissionRow } from '../../../src/lib/d1Admin.ts';
import { isValidEmailAddress } from '../../../src/lib/d1Submit.ts';
import { buildEventSlug } from '../../../src/lib/seo.ts';
import type { EventCategory } from '../../../src/lib/types.ts';
import {
  ensureEventEditTokensTable,
  issueEventEditToken,
  resolveActiveEventEditLinks,
} from '../_editTokens.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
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

  const eventId = String(body.eventId || '').trim();
  const action = String(body.action || 'list').trim().toLowerCase();
  if (!eventId || !['list', 'link', 'resend', 'revoke', 'rotate'].includes(action)) {
    return jsonResponse(
      { ok: false, error: 'Felder "eventId" und "action" ("list" | "link" | "resend" | "revoke" | "rotate") erforderlich.' },
      400,
      corsHeaders,
    );
  }

  try {
    await ensureEventEditTokensTable(db);

    const nowIso = new Date().toISOString();

    if (action === 'list') {
      const result = await db
        .prepare(
          'SELECT submission_id, source_brand, token_version, expires_at, revoked_at, created_at, last_used_at FROM event_edit_tokens WHERE published_event_id = ? ORDER BY created_at DESC LIMIT 20;',
        )
        .bind(eventId)
        .all<Record<string, unknown>>();
      return jsonResponse({ ok: true, tokens: result.results || [] }, 200, corsHeaders, 'no-store');
    }

    if (action === 'link') {
      const active = await resolveActiveEventEditLinks(db, context.env, {
        eventId,
        sourceBrand: body.sourceBrand,
      });
      if (!active) {
        return jsonResponse(
          { ok: false, error: `Kein aktiver ableitbarer Bearbeitungs-Link für "${eventId}" gefunden.` },
          404,
          corsHeaders,
        );
      }
      return jsonResponse(
        {
          ok: true,
          eventId,
          editUrl: active.links.editUrl,
          actionLinks: active.links,
          version: active.version,
          expiresAt: active.expiresAt,
        },
        200,
        corsHeaders,
        'no-store',
      );
    }

    if (action === 'resend') {
      const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
      if (!resendApiKey) {
        return jsonResponse(
          { ok: false, error: 'RESEND_API_KEY ist nicht konfiguriert.' },
          500,
          corsHeaders,
        );
      }
      const active = await resolveActiveEventEditLinks(db, context.env, {
        eventId,
        sourceBrand: body.sourceBrand,
      });
      if (!active) {
        return jsonResponse(
          { ok: false, error: `Kein aktiver ableitbarer Bearbeitungs-Link für "${eventId}" gefunden.` },
          404,
          corsHeaders,
        );
      }
      const eventRow = await db
        .prepare('SELECT id, titel, datum, region, region_label, kategorie, slug FROM events WHERE id = ? LIMIT 1;')
        .bind(eventId)
        .first<{
          id: string;
          titel: string;
          datum?: string;
          region?: string;
          region_label?: string;
          kategorie?: string;
          slug?: string;
        }>();
      if (!eventRow) {
        return jsonResponse({ ok: false, error: `Event "${eventId}" nicht gefunden.` }, 404, corsHeaders);
      }
      const subRow = await db
        .prepare(
          "SELECT payload_json FROM submissions WHERE published_event_id = ? AND status = 'approved' ORDER BY reviewed_at DESC LIMIT 1;",
        )
        .bind(eventId)
        .first<{ payload_json: string }>();
      const payload = subRow ? parseSubmissionRow(subRow).payload : {};
      const email = String(body.email || payload.submitterEmail || '').trim().toLowerCase();
      if (!email || !isValidEmailAddress(email)) {
        return jsonResponse(
          { ok: false, error: 'Keine gültige Rückmelde-E-Mail für dieses Event hinterlegt.' },
          400,
          corsHeaders,
        );
      }
      const brandMeta = resolveBrandMailMeta(body.sourceBrand ?? active.sourceBrand ?? payload.sourceBrand);
      const slug = buildEventSlug({
        id: eventRow.id,
        datum: String(eventRow.datum || ''),
        titel: String(eventRow.titel || ''),
        region: String(eventRow.region || ''),
        regionLabel: String(eventRow.region_label || ''),
        kategorie: (eventRow.kategorie as EventCategory) || 'party',
        slug: String(eventRow.slug || ''),
      });
      const eventUrl = `${brandMeta.baseUrl}/events/${slug}/`;
      const mail = buildSubmissionDecisionEmail({
        decision: 'approved',
        titel: eventRow.titel,
        eventUrl,
        editUrl: active.links.editUrl,
        editActionLinks: active.links,
        sourceBrand: brandMeta.brand,
        locale: payload.locale,
      });
      const sent = await sendResendEmail({
        apiKey: resendApiKey,
        from: mail.from,
        to: email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        replyTo: String(context.env.NOTIFY_EMAIL_REPLY_TO || '').trim(),
      });
      if (!sent) {
        return jsonResponse(
          { ok: false, error: 'E-Mail konnte aktuell nicht versendet werden.' },
          502,
          corsHeaders,
        );
      }
      return jsonResponse(
        {
          ok: true,
          resent: true,
          eventId,
          email,
          expiresAt: active.expiresAt,
        },
        200,
        corsHeaders,
        'no-store',
      );
    }

    if (action === 'revoke') {
      await db
        .prepare(
          'UPDATE event_edit_tokens SET revoked_at = ? WHERE published_event_id = ? AND revoked_at IS NULL;',
        )
        .bind(nowIso, eventId)
        .run();
      return jsonResponse({ ok: true, revoked: true, eventId }, 200, corsHeaders, 'no-store');
    }

    // action === 'rotate'
    const eventRow = await db
      .prepare('SELECT id, datum, end_datum, wiederholung FROM events WHERE id = ? LIMIT 1;')
      .bind(eventId)
      .first<{ id: string; datum?: string; end_datum?: string; wiederholung?: string }>();
    if (!eventRow) {
      return jsonResponse({ ok: false, error: `Event "${eventId}" nicht gefunden.` }, 404, corsHeaders);
    }

    const issued = await issueEventEditToken(db, context.env, {
      eventId,
      sourceBrand: body.sourceBrand,
      datum: eventRow.datum,
      endDatum: eventRow.end_datum,
      wiederholung: eventRow.wiederholung,
      revokeExisting: true,
      nowIso,
    });
    if (!issued) {
      return jsonResponse(
        { ok: false, error: 'APP_SECRET ist nicht konfiguriert – kein ableitbarer Link erzeugbar.' },
        500,
        corsHeaders,
      );
    }

    return jsonResponse(
      {
        ok: true,
        rotated: true,
        eventId,
        version: issued.version,
        expiresAt: issued.expiresAt,
        editUrl: issued.links.editUrl,
        actionLinks: issued.links,
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler bei Token-Verwaltung.' },
      500,
      corsHeaders,
    );
  }
}
