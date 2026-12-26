/**
 * POST /api/embed-ping
 * Öffentlicher, anonymer Beacon für das Pinnwand-Embed (`public/embed/board.js`).
 * Speichert keine Cookies, IPs, Pfade oder Query-Parameter – nur Tageszähler
 * pro `(day, event_id, embed_host)`.
 */
import {
  ENSURE_EMBED_STATS_INDEXES_SQL,
  ENSURE_EMBED_STATS_TABLE_SQL,
  ENSURE_EMBED_VARIANT_TABLE_SQL,
  embedVariantFromMode,
  validateEmbedPing,
} from '../../src/lib/embedStats.ts';
import { ensureSchemaOnce } from './_ensureSchema.ts';
import {
  jsonResponse,
  missingDbResponse,
  type D1Database,
  type PagesFunctionContext,
} from './_types.ts';

const MAX_BODY_BYTES = 1024;

const PUBLIC_PING_CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

async function ensureEmbedStatsTable(db: D1Database): Promise<void> {
  await ensureSchemaOnce(db, 'embed_stats', [
    ENSURE_EMBED_STATS_TABLE_SQL,
    ENSURE_EMBED_VARIANT_TABLE_SQL,
    ...ENSURE_EMBED_STATS_INDEXES_SQL,
  ]);
}

export function onRequestOptions(): Response {
  return new Response(null, { status: 204, headers: PUBLIC_PING_CORS });
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const db = context.env.DB;
  if (!db) return missingDbResponse(PUBLIC_PING_CORS);

  const rawText = await context.request.text();
  if (new TextEncoder().encode(rawText).length > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'Payload too large.' }, 413, PUBLIC_PING_CORS, 'no-store');
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON.' }, 400, PUBLIC_PING_CORS, 'no-store');
  }

  const parsed = validateEmbedPing(body, context.request.headers);
  if (!parsed.ok) {
    return jsonResponse({ ok: false, error: parsed.error }, 400, PUBLIC_PING_CORS, 'no-store');
  }

  const nowIso = new Date().toISOString();
  const day = nowIso.slice(0, 10);
  const viewInc = parsed.data.kind === 'view' ? 1 : 0;
  const clickInc = parsed.data.kind === 'click' ? 1 : 0;

  try {
    await ensureEmbedStatsTable(db);
    const dailyStmt = db
      .prepare(
        `INSERT INTO embed_stats_daily (day, event_id, embed_host, views, clicks, last_mode, last_seen_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(day, event_id, embed_host) DO UPDATE SET
           views = views + excluded.views,
           clicks = clicks + excluded.clicks,
           last_mode = CASE WHEN excluded.last_mode != 'unknown' THEN excluded.last_mode ELSE embed_stats_daily.last_mode END,
           last_seen_at = excluded.last_seen_at;`,
      )
      .bind(day, parsed.data.eventId, parsed.data.embedHost, viewInc, clickInc, parsed.data.mode, nowIso);

    const variantStmt = db
      .prepare(
        `INSERT INTO embed_stats_variant_daily (day, event_id, embed_host, variant, views, clicks, last_seen_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(day, event_id, embed_host, variant) DO UPDATE SET
           views = views + excluded.views,
           clicks = clicks + excluded.clicks,
           last_seen_at = excluded.last_seen_at;`,
      )
      .bind(
        day,
        parsed.data.eventId,
        parsed.data.embedHost,
        embedVariantFromMode(parsed.data.mode),
        viewInc,
        clickInc,
        nowIso,
      );

    if (typeof db.batch === 'function') {
      await db.batch([dailyStmt, variantStmt]);
    } else {
      await dailyStmt.run();
      await variantStmt.run();
    }

    return new Response(null, {
      status: 204,
      headers: {
        ...PUBLIC_PING_CORS,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Embed ping failed.' },
      500,
      PUBLIC_PING_CORS,
      'no-store',
    );
  }
}
