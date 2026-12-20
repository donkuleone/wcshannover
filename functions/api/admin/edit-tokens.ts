/**
 * POST /api/admin/edit-tokens
 * Geschützte Verwaltung von Magic-Edit-Links pro Event:
 * - action: "list"   → aktive Token-Metadaten (nie Klartext-Token)
 * - action: "revoke" → alle aktiven Tokens für eventId sofort sperren
 * - action: "rotate" → alte Tokens sperren & neuen Link einmalig zurückgeben
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { resolveBrandMailMeta } from '../../../src/lib/d1Notify.ts';
import {
  ENSURE_EDIT_TOKENS_INDEX_SQL,
  ENSURE_EDIT_TOKENS_TABLE_SQL,
  buildEditEventUrl,
  computeEditTokenExpiry,
  generateEditToken,
  hashEditToken,
} from '../../../src/lib/editTokens.ts';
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
  if (!eventId || !['list', 'revoke', 'rotate'].includes(action)) {
    return jsonResponse(
      { ok: false, error: 'Felder "eventId" und "action" ("list" | "revoke" | "rotate") erforderlich.' },
      400,
      corsHeaders,
    );
  }

  try {
    await db.prepare(ENSURE_EDIT_TOKENS_TABLE_SQL).run();
    await db.prepare(ENSURE_EDIT_TOKENS_INDEX_SQL).run();

    const nowIso = new Date().toISOString();

    if (action === 'list') {
      const result = await db
        .prepare(
          'SELECT submission_id, source_brand, expires_at, revoked_at, created_at, last_used_at FROM event_edit_tokens WHERE published_event_id = ? ORDER BY created_at DESC LIMIT 20;',
        )
        .bind(eventId)
        .all<Record<string, unknown>>();
      return jsonResponse({ ok: true, tokens: result.results || [] }, 200, corsHeaders, 'no-store');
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

    await db
      .prepare(
        'UPDATE event_edit_tokens SET revoked_at = ? WHERE published_event_id = ? AND revoked_at IS NULL;',
      )
      .bind(nowIso, eventId)
      .run();

    const sourceBrand = String(body.sourceBrand || 'hannover').trim().toLowerCase() === 'sugarpush'
      ? 'sugarpush'
      : 'hannover';
    const rawToken = generateEditToken();
    const tokenHash = await hashEditToken(rawToken);
    const expiresAt = computeEditTokenExpiry({
      datum: eventRow.datum,
      endDatum: eventRow.end_datum,
      wiederholung: eventRow.wiederholung,
    });

    await db
      .prepare(
        `INSERT INTO event_edit_tokens (token_hash, submission_id, published_event_id, source_brand, expires_at, created_at)
         VALUES (?, '', ?, ?, ?, ?);`,
      )
      .bind(tokenHash, eventId, sourceBrand, expiresAt, nowIso)
      .run();

    const brandMeta = resolveBrandMailMeta(sourceBrand);
    const editUrl = buildEditEventUrl(brandMeta.baseUrl, rawToken);

    return jsonResponse(
      { ok: true, rotated: true, eventId, expiresAt, editUrl },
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
