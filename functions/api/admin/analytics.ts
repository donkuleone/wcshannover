/**
 * GET /api/admin/analytics?days=30
 * Aggregierte Kennzahlen für das Admin-Analytics-Dashboard (nur Lesezugriff + lazy Housekeeping).
 */
import { normalizeCoverageCountryCode } from '../../../src/lib/coverageScope.ts';
import { pickNewerIso, type CountryActivityRow } from '../../../src/lib/countryFreshness.ts';
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  clampDays,
  computeOverdue,
  countsFromActionRows,
  daysAgoIso,
  rankSources,
  type RunRow,
} from '../../../src/lib/runAnalytics.ts';
import { RUN_HEADERS, ensureWeeklySnapshot, markStaleRuns } from '../_runLog.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, ' + RUN_HEADERS,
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

  const url = new URL(context.request.url);
  const days = clampDays(url.searchParams.get('days'), 30);
  const since = daysAgoIso(days);
  const now = new Date();

  try {
    await markStaleRuns(db, now);
    await ensureWeeklySnapshot(db, now);

    const [
      runsRes,
      dailyRes,
      actionRes,
      lastRunRes,
      snapshotRes,
      qualityRes,
      totalsRes,
      countryChangesRes,
      countryEventsRes,
    ] = await Promise.all([
      db
        .prepare('SELECT * FROM sync_runs WHERE started_at >= ? ORDER BY started_at DESC LIMIT 1000;')
        .bind(since)
        .all<RunRow>(),
      db
        .prepare(
          `SELECT substr(at, 1, 10) AS day, action, COUNT(*) AS n
           FROM event_changes WHERE at >= ? GROUP BY day, action ORDER BY day;`,
        )
        .bind(since)
        .all<{ day: string; action: string; n: number }>(),
      db
        .prepare(
          `SELECT CASE WHEN source = '' THEN 'unknown' ELSE source END AS source, action, COUNT(*) AS n
           FROM event_changes WHERE at >= ? GROUP BY source, action;`,
        )
        .bind(since)
        .all<{ source: string; action: string; n: number }>(),
      db
        .prepare('SELECT source, MAX(started_at) AS last_at FROM sync_runs WHERE status <> \'running\' GROUP BY source;')
        .all<{ source: string; last_at: string }>(),
      db
        .prepare('SELECT week, taken_at, active_total, data FROM dataset_snapshots ORDER BY week;')
        .all<{ week: string; taken_at: string; active_total: number; data: string }>(),
      db
        .prepare(
          `SELECT
             SUM(CASE WHEN lower(status) IN ('aktiv','manuell') THEN 1 ELSE 0 END) AS active,
             SUM(CASE WHEN lower(status) = 'noinfo' THEN 1 ELSE 0 END) AS noinfo,
             SUM(CASE WHEN lower(status) IN ('aktiv','manuell') AND (beschreibung IS NULL OR beschreibung = '') THEN 1 ELSE 0 END) AS no_description,
             SUM(CASE WHEN lower(status) IN ('aktiv','manuell') AND lat IS NULL THEN 1 ELSE 0 END) AS no_coords,
             SUM(CASE WHEN lower(status) IN ('aktiv','manuell') AND (website IS NULL OR website = '') AND (anmeldung IS NULL OR anmeldung = '') THEN 1 ELSE 0 END) AS no_link
           FROM events;`,
        )
        .first<Record<string, number>>(),
      db
        .prepare(
          `SELECT COUNT(*) AS runs, COALESCE(SUM(tokens_in), 0) AS tokens_in, COALESCE(SUM(tokens_out), 0) AS tokens_out,
                  COALESCE(SUM(cost_estimate), 0) AS cost, SUM(CASE WHEN status = 'fehler' THEN 1 ELSE 0 END) AS failed,
                  SUM(CASE WHEN tokens_in IS NOT NULL OR tokens_out IS NOT NULL THEN 1 ELSE 0 END) AS runs_with_tokens
           FROM sync_runs WHERE started_at >= ?;`,
        )
        .bind(since)
        .first<Record<string, number>>(),
      db
        .prepare(
          `SELECT UPPER(country) AS country,
                  MAX(at) AS last_change_at,
                  SUM(CASE WHEN at >= ? THEN 1 ELSE 0 END) AS changes_in_window,
                  SUM(CASE WHEN at >= ? AND action = 'create' THEN 1 ELSE 0 END) AS created_in_window
           FROM event_changes
           WHERE country <> ''
           GROUP BY UPPER(country);`,
        )
        .bind(since, since)
        .all<{
          country: string;
          last_change_at: string | null;
          changes_in_window: number;
          created_in_window: number;
        }>(),
      db
        .prepare(
          `SELECT UPPER(country_code) AS country,
                  MAX(NULLIF(last_verified_at, '')) AS last_verified_at,
                  MAX(updated_at) AS last_event_updated_at
           FROM events
           WHERE lower(status) IN ('aktiv', 'manuell') AND country_code <> ''
           GROUP BY UPPER(country_code);`,
        )
        .all<{
          country: string;
          last_verified_at: string | null;
          last_event_updated_at: string | null;
        }>(),
    ]);

    const runs = runsRes.results || [];
    const daily = dailyRes.results || [];
    const totals = countsFromActionRows(
      Object.values(
        daily.reduce<Record<string, { action: string; n: number }>>((acc, r) => {
          acc[r.action] = acc[r.action] || { action: r.action, n: 0 };
          acc[r.action].n += Number(r.n);
          return acc;
        }, {}),
      ),
    );

    const lastRunBySource: Record<string, string> = {};
    for (const r of lastRunRes.results || []) lastRunBySource[r.source] = r.last_at;

    const countryActivity: Record<string, CountryActivityRow> = {};
    const ensureCountry = (rawCode: string): CountryActivityRow | null => {
      const code = normalizeCoverageCountryCode(rawCode);
      if (!code) return null;
      let entry = countryActivity[code];
      if (!entry) {
        entry = {
          lastChangeAt: null,
          changesInWindow: 0,
          createdInWindow: 0,
          lastVerifiedAt: null,
          lastEventUpdatedAt: null,
        };
        countryActivity[code] = entry;
      }
      return entry;
    };

    for (const row of countryChangesRes.results || []) {
      const entry = ensureCountry(row.country);
      if (!entry) continue;
      entry.lastChangeAt = pickNewerIso(entry.lastChangeAt, row.last_change_at);
      entry.changesInWindow += Number(row.changes_in_window ?? 0);
      entry.createdInWindow += Number(row.created_in_window ?? 0);
    }

    for (const row of countryEventsRes.results || []) {
      const entry = ensureCountry(row.country);
      if (!entry) continue;
      entry.lastVerifiedAt = pickNewerIso(entry.lastVerifiedAt, row.last_verified_at);
      entry.lastEventUpdatedAt = pickNewerIso(entry.lastEventUpdatedAt, row.last_event_updated_at);
    }

    const snapshots = (snapshotRes.results || []).map((s) => {
      let data: unknown = {};
      try {
        data = JSON.parse(s.data);
      } catch {
        data = {};
      }
      return { week: s.week, takenAt: s.taken_at, activeTotal: s.active_total, data };
    });

    return jsonResponse(
      {
        ok: true,
        days,
        generatedAt: now.toISOString(),
        totals: { ...totals, runs: Number(totalsRes?.runs ?? 0), failedRuns: Number(totalsRes?.failed ?? 0) },
        tokens: {
          runsWithTokens: Number(totalsRes?.runs_with_tokens ?? 0),
          tokensIn: Number(totalsRes?.tokens_in ?? 0),
          tokensOut: Number(totalsRes?.tokens_out ?? 0),
          cost: Number(totalsRes?.cost ?? 0),
        },
        quality: {
          active: Number(qualityRes?.active ?? 0),
          noinfo: Number(qualityRes?.noinfo ?? 0),
          noDescription: Number(qualityRes?.no_description ?? 0),
          noCoords: Number(qualityRes?.no_coords ?? 0),
          noLink: Number(qualityRes?.no_link ?? 0),
        },
        daily,
        bySourceActions: actionRes.results || [],
        runs,
        ranking: rankSources(runs),
        overdue: computeOverdue(lastRunBySource, now),
        lastRunBySource,
        countryActivity,
        snapshots,
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    const missing = err instanceof Error && /no such table/i.test(err.message);
    return jsonResponse(
      {
        ok: false,
        migrationMissing: missing,
        error: missing
          ? 'Migration 004 (db/migrations/004_sync_runs.sql) ist noch nicht angewendet.'
          : err instanceof Error
            ? err.message
            : 'Fehler beim Laden der Analytics.',
      },
      500,
      corsHeaders,
    );
  }
}
