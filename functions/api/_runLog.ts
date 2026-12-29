/**
 * Gemeinsame Helfer für die Lauf-Protokollierung in den Admin-Funktionen.
 * Ist die Migration 004 noch nicht angewendet, wird die Protokollierung still übersprungen,
 * damit Schreibzugriffe auf `events` nie daran scheitern.
 */
import {
  STALE_RUN_HOURS,
  buildChangeInsert,
  buildChangeRecord,
  buildDeleteChangeRecord,
  buildSnapshot,
  isoWeekKey,
  normalizeRunId,
  resolveChangeSource,
  type ChangeRecord,
} from '../../src/lib/runAnalytics.ts';
import type { PagesFunctionContext } from './_types.ts';
import type { D1Database, D1PreparedStatement } from './_types.ts';

export interface RunContext {
  runId: string | null;
  source: string;
}

export const RUN_HEADERS = 'X-Run-Id, X-Run-Source';

const MAX_RUN_SOURCE_CACHE = 200;
const runSourceCache = new Map<string, string>();

function rememberRunSource(runId: string, source: string): void {
  if (!runId || !source) return;
  if (runSourceCache.size >= MAX_RUN_SOURCE_CACHE) {
    const oldestKey = runSourceCache.keys().next().value;
    if (oldestKey !== undefined) runSourceCache.delete(oldestKey);
  }
  runSourceCache.set(runId, source);
}

function isMissingTableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /no such table|event_changes|sync_runs/i.test(msg);
}

/** Liest `X-Run-Id` / `X-Run-Source` und löst die Quelle auf (Lauf-Quelle > Header > Pseudo-Quelle). */
export async function resolveRunContext(
  context: PagesFunctionContext,
  db: D1Database,
  method: 'cloudflare-access' | 'bearer-token' | 'none',
  fallbackSource?: string,
): Promise<RunContext> {
  const runId = normalizeRunId(context.request.headers.get('X-Run-Id'));
  let source = resolveChangeSource(context.request.headers.get('X-Run-Source'), runId, method);
  if (!source && runId) {
    const cached = runSourceCache.get(runId);
    if (cached) {
      source = cached;
    } else {
      try {
        const row = await db
          .prepare('SELECT source FROM sync_runs WHERE run_id = ? LIMIT 1;')
          .bind(runId)
          .first<{ source: string }>();
        source = row?.source || '';
        if (source) rememberRunSource(runId, source);
      } catch {
        source = '';
      }
    }
    if (!source) source = 'unknown_run';
  }
  if (fallbackSource && !runId && !context.request.headers.get('X-Run-Source')) source = fallbackSource;
  return { runId: runId || null, source };
}

function toStatement(db: D1Database, rec: ChangeRecord): D1PreparedStatement {
  const { sql, params } = buildChangeInsert(rec);
  return db.prepare(sql).bind(...params);
}

/**
 * Führt eine Event-Mutation zusammen mit ihrem Protokolleintrag atomar aus (D1 `batch`).
 * Fällt bei fehlender Migration auf die reine Mutation zurück.
 */
export async function runWithChangeLog(
  db: D1Database,
  mutation: D1PreparedStatement,
  rec: ChangeRecord | null,
): Promise<{ changes: number }> {
  if (rec && typeof db.batch === 'function') {
    try {
      const results = await db.batch([mutation, toStatement(db, rec)]);
      return { changes: Number(results?.[0]?.meta?.changes ?? 0) };
    } catch (err) {
      if (!isMissingTableError(err)) throw err;
    }
  }
  const result = await mutation.run();
  return { changes: Number(result.meta?.changes ?? 0) };
}

export async function loadExistingEvent(
  db: D1Database,
  id: string,
): Promise<Record<string, unknown> | null> {
  try {
    return await db.prepare('SELECT * FROM events WHERE id = ? LIMIT 1;').bind(id).first();
  } catch {
    return null;
  }
}

export { buildChangeRecord, buildDeleteChangeRecord };

/** Läufe, die zu lange auf `running` stehen, als abgebrochen (`fehler`) markieren. */
export async function markStaleRuns(db: D1Database, now = new Date()): Promise<void> {
  const cutoff = new Date(now.getTime() - STALE_RUN_HOURS * 3_600_000).toISOString();
  try {
    await db
      .prepare(
        "UPDATE sync_runs SET status = 'fehler', finished_at = ?, summary = CASE WHEN summary = '' THEN 'Abgebrochen (Timeout – kein finish-Aufruf)' ELSE summary END WHERE status = 'running' AND started_at < ?;",
      )
      .bind(now.toISOString(), cutoff)
      .run();
  } catch {
    // Migration 004 noch nicht angewendet
  }
}

/** Legt den wöchentlichen Bestands-Schnappschuss an, falls für die aktuelle ISO-Woche noch keiner existiert. */
export async function ensureWeeklySnapshot(db: D1Database, now = new Date()): Promise<boolean> {
  const week = isoWeekKey(now);
  try {
    const existing = await db
      .prepare('SELECT week FROM dataset_snapshots WHERE week = ? LIMIT 1;')
      .bind(week)
      .first();
    if (existing) return false;
    const rows = await db
      .prepare(
        'SELECT status, kategorie, country_code, distance_km, wsdc, pro, beschreibung, trainer, website, anmeldung, lat, lng FROM events;',
      )
      .all<Record<string, unknown>>();
    const snap = buildSnapshot(rows.results || []);
    await db
      .prepare('INSERT OR IGNORE INTO dataset_snapshots (week, taken_at, active_total, data) VALUES (?, ?, ?, ?);')
      .bind(week, now.toISOString(), snap.activeTotal, JSON.stringify(snap.data))
      .run();
    return true;
  } catch {
    return false;
  }
}