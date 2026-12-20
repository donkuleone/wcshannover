/**
 * GET / POST /api/admin/whatsapp
 * Geschützte Verwaltung der WhatsApp-Beitrittsanfragen in Cloudflare D1.
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  parseWhatsappRequestRow,
  validateWhatsappStatus,
} from '../../../src/lib/d1Submit.ts';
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
    const url = new URL(context.request.url);
    const statusParam = String(url.searchParams.get('status') || 'all').toLowerCase();
    const validStatus = validateWhatsappStatus(statusParam);

    const stmt =
      statusParam === 'all' || !validStatus
        ? db.prepare('SELECT * FROM whatsapp_requests ORDER BY created_at DESC LIMIT 200;')
        : db
            .prepare('SELECT * FROM whatsapp_requests WHERE status = ? ORDER BY created_at DESC LIMIT 200;')
            .bind(validStatus);

    const result = await stmt.all<Record<string, unknown>>();
    const requests = (result.results || []).map((row) => parseWhatsappRequestRow(row));

    return jsonResponse({ ok: true, count: requests.length, requests }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Unexpected D1 error' },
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
  const status = validateWhatsappStatus(body.status);
  if (!id || !status) {
    return jsonResponse(
      { ok: false, error: 'Felder "id" und "status" ("offen" | "eingeladen" | "erledigt") sind erforderlich.' },
      400,
      corsHeaders,
    );
  }

  try {
    const result = await db
      .prepare(
        "UPDATE whatsapp_requests SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?;",
      )
      .bind(status, id)
      .run();

    if (Number(result.meta?.changes ?? 0) === 0) {
      return jsonResponse({ ok: false, error: `Anfrage "${id}" nicht gefunden.` }, 404, corsHeaders);
    }

    return jsonResponse({ ok: true, id, status }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Aktualisieren in D1.' },
      500,
      corsHeaders,
    );
  }
}
