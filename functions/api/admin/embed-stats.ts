/**
 * GET /api/admin/embed-stats
 * Geschützter Admin-Endpunkt für die Auswertung der anonymen Embed-Nutzung (`embed_stats_daily`).
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  ENSURE_EMBED_STATS_INDEXES_SQL,
  ENSURE_EMBED_STATS_TABLE_SQL,
  ENSURE_EMBED_VARIANT_TABLE_SQL,
  summarizeEmbedStats,
  type EmbedStatsDailyRow,
  type EmbedVariantDailyRow,
} from '../../../src/lib/embedStats.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type D1Database,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

async function ensureEmbedStatsTable(db: D1Database): Promise<void> {
  await db.prepare(ENSURE_EMBED_STATS_TABLE_SQL).run();
  await db.prepare(ENSURE_EMBED_VARIANT_TABLE_SQL).run();
  for (const sql of ENSURE_EMBED_STATS_INDEXES_SQL) {
    await db.prepare(sql).run();
  }
}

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
    await ensureEmbedStatsTable(db);
    const res = await db
      .prepare(
        `SELECT s.day, s.event_id, s.embed_host, s.views, s.clicks, s.last_mode, s.last_seen_at,
                e.titel AS event_title
         FROM embed_stats_daily s
         LEFT JOIN events e ON e.id = s.event_id
         ORDER BY s.day DESC, s.last_seen_at DESC
         LIMIT 5000;`,
      )
      .all<EmbedStatsDailyRow>();

    const variantRes = await db
      .prepare(
        `SELECT day, event_id, embed_host, variant, views, clicks
         FROM embed_stats_variant_daily
         ORDER BY day DESC
         LIMIT 5000;`,
      )
      .all<EmbedVariantDailyRow>();

    const summary = summarizeEmbedStats(
      res.results ?? [],
      new Date().toISOString().slice(0, 10),
      variantRes.results ?? [],
    );
    return jsonResponse({ ok: true, ...summary }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden der Embed-Statistiken.' },
      500,
      corsHeaders,
      'no-store',
    );
  }
}
