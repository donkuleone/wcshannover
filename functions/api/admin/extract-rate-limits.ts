/**
 * GET / DELETE /api/admin/extract-rate-limits
 * Geschützter Admin-Endpoint zum Einsehen und händischen Zurücksetzen
 * der öffentlichen Flyer-/URL-KI-Extraktions-Limits (`extract_rate_limits`).
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { getRateLimitConfig, getUtcDay } from '../_extractRateLimit.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

const ENSURE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS extract_rate_limits (
  bucket_key TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (bucket_key, day)
);`;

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
    await db.prepare(ENSURE_TABLE_SQL).run();
    const rows = await db
      .prepare(
        'SELECT bucket_key, day, count, updated_at FROM extract_rate_limits ORDER BY day DESC, updated_at DESC LIMIT 200;',
      )
      .all<{ bucket_key: string; day: string; count: number; updated_at: string }>();

    const config = getRateLimitConfig(context.env);
    return jsonResponse(
      {
        ok: true,
        today: getUtcDay(),
        ipLimit: config.ipLimit,
        globalLimit: config.globalLimit,
        entries: (rows.results || []).map((r) => ({
          bucketKey: String(r.bucket_key),
          day: String(r.day),
          count: Number(r.count ?? 0),
          updatedAt: String(r.updated_at || ''),
        })),
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Unexpected D1 error' },
      500,
      corsHeaders,
    );
  }
}

export async function onRequestDelete(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const url = new URL(context.request.url);
  const bucketKey = String(url.searchParams.get('bucketKey') || '').trim();
  const day = String(url.searchParams.get('day') || '').trim();

  try {
    await db.prepare(ENSURE_TABLE_SQL).run();
    let result: { success: boolean; meta?: { changes?: number } };

    if (bucketKey && day) {
      result = await db
        .prepare('DELETE FROM extract_rate_limits WHERE bucket_key = ? AND day = ?;')
        .bind(bucketKey, day)
        .run();
    } else if (day) {
      result = await db
        .prepare('DELETE FROM extract_rate_limits WHERE day = ?;')
        .bind(day)
        .run();
    } else {
      result = await db.prepare('DELETE FROM extract_rate_limits;').run();
    }

    return jsonResponse(
      {
        ok: true,
        deleted: Number(result.meta?.changes ?? 0),
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Unexpected D1 error' },
      500,
      corsHeaders,
    );
  }
}
