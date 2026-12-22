/**
 * GET / DELETE /api/admin/board-rate-limits
 * Geschützter Admin-Endpoint zum Einsehen und händischen Zurücksetzen
 * der Pinnwand-Rate-Limits (`board_rate_limits`).
 */
import { ENSURE_BOARD_RATE_LIMITS_TABLE_SQL } from '../../../src/lib/board.ts';
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { getBoardLimitConfig, getUtcDay, getUtcHour, hashKey } from '../_boardRateLimit.ts';
import { extractClientIp } from '../_extractRateLimit.ts';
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
    await db.prepare(ENSURE_BOARD_RATE_LIMITS_TABLE_SQL).run();
    const rows = await db
      .prepare(
        'SELECT bucket_key, window_key, count, updated_at FROM board_rate_limits ORDER BY window_key DESC, updated_at DESC LIMIT 200;',
      )
      .all<{ bucket_key: string; window_key: string; count: number; updated_at: string }>();

    const limits = getBoardLimitConfig(context.env);
    return jsonResponse(
      {
        ok: true,
        today: getUtcDay(),
        hour: getUtcHour(),
        limits,
        entries: (rows.results || []).map((r) => ({
          bucketKey: String(r.bucket_key),
          windowKey: String(r.window_key),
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
  const windowKey = String(url.searchParams.get('windowKey') || '').trim();
  const emailRaw = String(url.searchParams.get('email') || '').trim().toLowerCase();
  const includeIp = url.searchParams.get('includeIp') === '1';

  try {
    await db.prepare(ENSURE_BOARD_RATE_LIMITS_TABLE_SQL).run();

    // 1. Einzelner Eintrag (bucketKey + windowKey)
    if (bucketKey && windowKey) {
      const result = await db
        .prepare('DELETE FROM board_rate_limits WHERE bucket_key = ? AND window_key = ?;')
        .bind(bucketKey, windowKey)
        .run();
      return jsonResponse(
        { ok: true, mode: 'single', deleted: Number(result.meta?.changes ?? 0) },
        200,
        corsHeaders,
        'no-store',
      );
    }

    // 2. Gezielter Reset nach E-Mail und/oder aktueller IP (ohne Klartext in D1)
    if (emailRaw || includeIp) {
      if (emailRaw && !emailRaw.includes('@')) {
        return jsonResponse(
          { ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein.' },
          400,
          corsHeaders,
          'no-store',
        );
      }

      const day = getUtcDay();
      const hour = getUtcHour();
      const targets: Array<{ key: string; win: string }> = [];

      if (emailRaw) {
        targets.push({ key: await hashKey('create-email', hour, emailRaw), win: hour });
        const postRows = await db
          .prepare('SELECT id FROM board_posts;')
          .all<{ id: string }>()
          .catch(() => ({ results: [] as Array<{ id: string }> }));
        const postIds = (postRows.results || []).map((r) => String(r.id)).filter(Boolean);
        const spKeys = await Promise.all(
          postIds.map((postId) => hashKey('msg-sp', day, `${postId}:${emailRaw}`)),
        );
        for (const key of spKeys) {
          targets.push({ key, win: day });
        }
      }

      if (includeIp) {
        const ip = extractClientIp(context.request);
        const [createIpKey, msgIpKey, reportIpKey] = await Promise.all([
          hashKey('create-ip', day, ip),
          hashKey('msg-ip', hour, ip),
          hashKey('report-ip', day, ip),
        ]);
        targets.push({ key: createIpKey, win: day });
        targets.push({ key: msgIpKey, win: hour });
        targets.push({ key: reportIpKey, win: day });
      }

      let deleted = 0;
      const chunkSize = 25;
      for (let i = 0; i < targets.length; i += chunkSize) {
        const chunk = targets.slice(i, i + chunkSize);
        const statements = chunk.map((t) =>
          db
            .prepare('DELETE FROM board_rate_limits WHERE bucket_key = ? AND window_key = ?;')
            .bind(t.key, t.win),
        );
        const results = db.batch
          ? await db.batch(statements)
          : await Promise.all(statements.map((stmt) => stmt.run()));
        for (const r of results) {
          deleted += Number((r as { meta?: { changes?: number } }).meta?.changes ?? 0);
        }
      }

      return jsonResponse(
        { ok: true, mode: 'targeted', deleted },
        200,
        corsHeaders,
        'no-store',
      );
    }

    // 3. Alle Einträge zurücksetzen
    const result = await db.prepare('DELETE FROM board_rate_limits;').run();
    return jsonResponse(
      { ok: true, mode: 'all', deleted: Number(result.meta?.changes ?? 0) },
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
