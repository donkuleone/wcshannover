/**
 * GET / POST /api/admin/runs/<runId>
 *   POST { status?, summary?, details_url?, errors?, urls_checked?, model?, tokens_in?, tokens_out?, cost_estimate? }
 *        → beendet den Lauf; Zähler werden serverseitig aus `event_changes` aggregiert.
 *   GET  → Lauf inkl. Einzeländerungen (Drill-down im Dashboard).
 */
import { getCorsHeaders } from '../../../../src/lib/d1.ts';
import {
  clipText,
  countsFromActionRows,
  nonNegInt,
  nonNegNumber,
  normalizeRunId,
  resolveFinishStatus,
} from '../../../../src/lib/runAnalytics.ts';
import { RUN_HEADERS, ensureWeeklySnapshot } from '../../_runLog.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../../_types.ts';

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

  const runId = normalizeRunId(context.params.id);
  if (!runId) return jsonResponse({ ok: false, error: 'Ungültige Run-ID.' }, 400, corsHeaders);

  let body: Record<string, unknown> = {};
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  try {
    const run = await db
      .prepare('SELECT run_id, started_at FROM sync_runs WHERE run_id = ? LIMIT 1;')
      .bind(runId)
      .first<{ run_id: string; started_at: string }>();
    if (!run) return jsonResponse({ ok: false, error: `Lauf "${runId}" nicht gefunden.` }, 404, corsHeaders);

    const actionRows = await db
      .prepare('SELECT action, COUNT(*) AS n FROM event_changes WHERE run_id = ? GROUP BY action;')
      .bind(runId)
      .all<{ action: string; n: number }>();
    const counts = countsFromActionRows(actionRows.results || []);
    const errors = nonNegInt(body.errors) ?? 0;
    const status = resolveFinishStatus(body.status, counts, errors);

    const activeRow = await db
      .prepare("SELECT COUNT(*) AS n FROM events WHERE lower(status) IN ('aktiv', 'manuell');")
      .first<{ n: number }>();

    const finishedAt = new Date();
    const startedMs = Date.parse(run.started_at);
    const durationMs = Number.isFinite(startedMs) ? Math.max(finishedAt.getTime() - startedMs, 0) : null;

    await db
      .prepare(
        `UPDATE sync_runs SET status = ?, finished_at = ?, created = ?, updated = ?, enriched = ?, archived = ?,
          reactivated = ?, deleted = ?, errors = ?, urls_checked = ?, active_total_after = ?, duration_ms = ?,
          summary = CASE WHEN ? <> '' THEN ? ELSE summary END, details_url = ?, model = ?,
          tokens_in = ?, tokens_out = ?, cost_estimate = ?
         WHERE run_id = ?;`,
      )
      .bind(
        status,
        finishedAt.toISOString(),
        counts.created,
        counts.updated,
        counts.enriched,
        counts.archived,
        counts.reactivated,
        counts.deleted,
        errors,
        nonNegInt(body.urls_checked),
        Number(activeRow?.n ?? 0),
        durationMs,
        clipText(body.summary, 600),
        clipText(body.summary, 600),
        clipText(body.details_url, 300),
        clipText(body.model, 80),
        nonNegInt(body.tokens_in),
        nonNegInt(body.tokens_out),
        nonNegNumber(body.cost_estimate),
        runId,
      )
      .run();

    const snapshotCreated = await ensureWeeklySnapshot(db, finishedAt);
    return jsonResponse(
      { ok: true, runId, status, counts, activeTotal: Number(activeRow?.n ?? 0), snapshotCreated },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Beenden des Laufs.' },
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

  const runId = normalizeRunId(context.params.id);
  if (!runId) return jsonResponse({ ok: false, error: 'Ungültige Run-ID.' }, 400, corsHeaders);

  try {
    const run = await db.prepare('SELECT * FROM sync_runs WHERE run_id = ? LIMIT 1;').bind(runId).first();
    if (!run) return jsonResponse({ ok: false, error: `Lauf "${runId}" nicht gefunden.` }, 404, corsHeaders);
    const changes = await db
      .prepare(
        `SELECT c.at, c.event_id, c.action, c.fields, c.country, c.category, c.scope, e.titel
         FROM event_changes c LEFT JOIN events e ON e.id = c.event_id
         WHERE c.run_id = ? ORDER BY c.id DESC LIMIT 500;`,
      )
      .bind(runId)
      .all();
    return jsonResponse({ ok: true, run, changes: changes.results || [] }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden des Laufs.' },
      500,
      corsHeaders,
    );
  }
}
