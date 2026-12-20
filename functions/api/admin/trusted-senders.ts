/**
 * GET / POST /api/admin/trusted-senders
 * Verwaltung der Vertrauens-Whitelist für Magic-Edit-Links.
 * - GET:  Einträge + (mit `?suggest=1`) Domain-Vorschläge aus den Veranstalter-Websites
 * - POST { action: "add" | "revoke", type: "domain" | "email", value, level?: "trusted" | "blocked" | "admin" (admin = Community Hero, nur type=email), note? }
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { parseSubmissionRow } from '../../../src/lib/d1Admin.ts';
import {
  DEFAULT_TRUST_MIN_APPROVED,
  buildAuthorTrustList,
  emailDomain,
  hostFromUrl,
  isFreemailDomain,
  normalizeEmailForTrust,
  registrableDomain,
  suggestTrustedDomains,
} from '../../../src/lib/editTrust.ts';
import { isValidEmailAddress } from '../../../src/lib/d1Submit.ts';
import { ensureTrustedSendersTable, parsePositiveInt } from '../_editApply.ts';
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

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  try {
    await ensureTrustedSendersTable(db);
    const list = await db
      .prepare('SELECT type, value, level, note, created_at, revoked_at FROM trusted_senders ORDER BY created_at DESC LIMIT 500;')
      .all<Record<string, unknown>>();
    const entries = list.results || [];

    let suggestions: ReturnType<typeof suggestTrustedDomains> = [];
    if (new URL(context.request.url).searchParams.get('suggest') === '1') {
      const events = await db
        .prepare("SELECT veranstalter, website FROM events WHERE status IN ('aktiv', 'manuell') AND website <> '';")
        .all<{ veranstalter: string; website: string }>();
      const existing = entries
        .filter((e) => e.type === 'domain' && !e.revoked_at)
        .map((e) => String(e.value));
      suggestions = suggestTrustedDomains(events.results || [], existing).slice(0, 60);
    }

    let authors: ReturnType<typeof buildAuthorTrustList> = [];
    const minApproved = parsePositiveInt(context.env.EDIT_TRUST_MIN_APPROVED, DEFAULT_TRUST_MIN_APPROVED);
    if (new URL(context.request.url).searchParams.get('authors') === '1') {
      const approved = await db
        .prepare(
          "SELECT payload_json, published_event_id, reviewed_at FROM submissions WHERE status = 'approved' AND published_event_id <> '' ORDER BY reviewed_at DESC LIMIT 3000;",
        )
        .all<{ payload_json: string; published_event_id: string; reviewed_at: string | null }>();
      const eventRows = await db
        .prepare('SELECT id, titel, website FROM events;')
        .all<{ id: string; titel: string; website: string }>();
      authors = buildAuthorTrustList({
        submissions: (approved.results || []).map((row) => ({
          payload: parseSubmissionRow({ payload_json: row.payload_json }).payload,
          publishedEventId: row.published_event_id,
          reviewedAt: String(row.reviewed_at || ''),
        })),
        events: eventRows.results || [],
        senders: entries
          .filter((e) => !e.revoked_at)
          .map((e) => ({
            type: String(e.type) as 'domain' | 'email',
            value: String(e.value),
            level: String(e.level) as 'trusted' | 'blocked' | 'admin',
          })),
        minApproved,
      });
    }

    return jsonResponse({ ok: true, entries, suggestions, authors, minApproved }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden der Whitelist.' },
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

  const action = String(body.action || '').trim().toLowerCase();
  const type = String(body.type || '').trim().toLowerCase();
  const rawLevel = String(body.level || 'trusted').trim().toLowerCase();
  const level = rawLevel === 'blocked' ? 'blocked' : rawLevel === 'admin' && type === 'email' ? 'admin' : 'trusted';
  const note = String(body.note || '').trim().slice(0, 200);
  const rawValue = String(body.value || '').trim();

  if (!['add', 'revoke'].includes(action) || !['domain', 'email'].includes(type) || !rawValue) {
    return jsonResponse(
      { ok: false, error: 'Felder "action" (add|revoke), "type" (domain|email) und "value" erforderlich.' },
      400,
      corsHeaders,
    );
  }

  let value = '';
  if (type === 'email') {
    if (!isValidEmailAddress(rawValue)) {
      return jsonResponse({ ok: false, error: 'Ungültige E-Mail-Adresse.' }, 400, corsHeaders);
    }
    value = normalizeEmailForTrust(rawValue);
  } else {
    const host = hostFromUrl(rawValue.includes('@') ? emailDomain(rawValue) : rawValue);
    value = registrableDomain(host);
    if (!value || !value.includes('.')) {
      return jsonResponse({ ok: false, error: 'Ungültige Domain.' }, 400, corsHeaders);
    }
    if (isFreemailDomain(value)) {
      return jsonResponse(
        { ok: false, error: 'Freemail-Domains (gmail.com, gmx.de …) können nicht als Domain gewhitelistet werden – bitte einzelne E-Mail-Adresse eintragen.' },
        400,
        corsHeaders,
      );
    }
  }

  try {
    await ensureTrustedSendersTable(db);
    if (action === 'add') {
      await db
        .prepare(
          `INSERT INTO trusted_senders (type, value, level, note, created_at, revoked_at)
           VALUES (?, ?, ?, ?, ?, NULL)
           ON CONFLICT(type, value) DO UPDATE SET level = excluded.level, note = excluded.note, revoked_at = NULL;`,
        )
        .bind(type, value, level, note, new Date().toISOString())
        .run();
    } else {
      await db
        .prepare('UPDATE trusted_senders SET revoked_at = ? WHERE type = ? AND value = ? AND revoked_at IS NULL;')
        .bind(new Date().toISOString(), type, value)
        .run();
    }
    // Hero-Badge der Events dieser Adresse an den neuen Status anpassen (Freischaltung/Entzug/Sperre)
    if (type === 'email') await syncHeroFlagForEmail(db, value);
    return jsonResponse({ ok: true, action, type, value, level }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Speichern der Whitelist.' },
      500,
      corsHeaders,
    );
  }
}
