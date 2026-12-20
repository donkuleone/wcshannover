/**
 * GET / POST /api/admin/runs
 *   POST { source, summary? }  → startet einen Lauf, liefert `runId` (für Header `X-Run-Id`).
 *   GET  ?days=30&source=regional&limit=100 → Läufe auflisten.
 * Geschützt über Cloudflare Access bzw. Bearer-Token (ADMIN_API_TOKEN).
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { clampDays, clipText, daysAgoIso, normalizeRunSource } from '../../../src/lib/runAnalytics.ts';
import { RUN_HEADERS, markStaleRuns } from '../_runLog.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, ' + RUN_HEADERS,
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

  let body: Record<string, unknown> = {};
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const source = normalizeRunSource(body.source);
  if (!source) {
    return jsonResponse(
      { ok: false, error: 'Feld "source" fehlt oder ist ungültig (a–z, 0–9, _; max. 48 Zeichen).' },
      400,
      corsHeaders,
    );
  }

  try {
    await markStaleRuns(db);
    const runId = crypto.randomUUID();
    await db
      .prepare('INSERT INTO sync_runs (run_id, source, summary) VALUES (?, ?, ?);')
      .bind(runId, source, clipText(body.summary, 300))
      .run();
    return jsonResponse({ ok: true, runId, source }, 201, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error:
          err instanceof Error && /no such table/i.test(err.message)
            ? 'Migration 004 (db/migrations/004_sync_runs.sql) ist noch nicht angewendet.'
            : err instanceof Error
              ? err.message
              : 'Fehler beim Anlegen des Laufs.',
      },
      500,
      corsHeaders,
    );
  }
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const url = new URL(context.request.url);
  const days = clampDays(url.searchParams.get('days'), 30);
  const source = normalizeRunSource(url.searchParams.get('source'));
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 100, 1), 500);

  try {
    await markStaleRuns(db);
    const since = daysAgoIso(days);
    const sql = `SELECT * FROM sync_runs WHERE started_at >= ?${source ? ' AND source = ?' : ''} ORDER BY started_at DESC LIMIT ${limit};`;
    const params: unknown[] = source ? [since, source] : [since];
    const res = await db.prepare(sql).bind(...params).all();
    return jsonResponse({ ok: true, runs: res.results || [] }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden der Läufe.' },
      500,
      corsHeaders,
    );
  }
}
