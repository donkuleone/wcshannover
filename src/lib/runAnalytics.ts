/**
 * Run-Analytics: reine Hilfsfunktionen für Lauf-Protokollierung (sync_runs / event_changes /
 * dataset_snapshots) und Dashboard-Aggregation. Keine Cloudflare-Abhängigkeiten → gut testbar.
 */
import { D1_EVENT_COLUMNS, type D1EventRow } from './d1.ts';

export type ChangeAction = 'create' | 'update' | 'enrich' | 'archive' | 'reactivate' | 'delete';
export type RunStatus = 'running' | 'ok' | 'keine_aenderungen' | 'fehler';
export type ChangeScope = 'wsdc' | 'pro' | 'regional' | 'beyond';

/** Reine Anreicherungsfelder: Änderungen NUR an diesen Feldern zählen als `enrich`. */
export const ENRICH_FIELDS: ReadonlySet<string> = new Set([
  'beschreibung',
  'highlight',
  'trainer',
  'hotel_url',
  'video_url',
  'location_details',
  'mitgliedschaft',
  'mitgliedschaft_quelle',
  'lat',
  'lng',
  'coord_source',
  'distance_km',
  'country_code',
  'region_label',
  'website',
  'anmeldung',
  'anmeldung_modus',
]);

/** Erwartete Maximalpause je Lauf-Quelle in Stunden (für die Ampel „überfällig“). */
export const EXPECTED_RUN_INTERVAL_HOURS: Record<string, number> = {
  regional: 36,
  wsdc_pro: 24 * 8,
  wsdc_global: 24 * 32,
  qa_enrichment: 24 * 8,
  courses_de: 24 * 9,
  courses_at: 24 * 9,
  courses_pl: 24 * 9,
  courses_fr: 24 * 9,
  courses_eu_nord: 24 * 9,
  courses_benelux: 24 * 9,
  courses_uk: 24 * 9,
  courses_eu_ost: 24 * 9,
  courses_eu_sued: 24 * 9,
  courses_ca: 24 * 9,
  courses_au_nz: 24 * 9,
  courses_us_west: 24 * 9,
  courses_us_south: 24 * 9,
  courses_us_northeast: 24 * 9,
  courses_us_midwest: 24 * 9,
  courses_east_levant: 24 * 9,
  courses_asia_east_sea: 24 * 9,
  pro_profiles: 24 * 9,
  pro_videos: 24 * 9,
  seeding_weekly: 24 * 9,
  socials_nord_ost: 24 * 9,
  socials_west: 24 * 9,
  socials_sued: 24 * 9,
  socials_at_ch: 24 * 9,
  socials_nl: 24 * 9,
  socials_eu_west_fr_be: 24 * 9,
  socials_eu_west_uk_es: 24 * 9,
  socials_eu_nord: 24 * 9,
  socials_eu_ost: 24 * 9,
  socials_eu_sued: 24 * 9,
  socials_ca: 24 * 5,
  socials_au_nz: 24 * 5,
  socials_us_west: 24 * 5,
  socials_us_south: 24 * 5,
  socials_us_northeast: 24 * 9,
  socials_us_midwest: 24 * 5,
  socials_east_levant: 24 * 5,
  socials_asia_east_sea: 24 * 5,
  pro_dach_benelux: 24 * 18,
  pro_eu_west: 24 * 18,
  pro_eu_nord: 24 * 18,
  pro_eu_ost_sued: 24 * 18,
  pro_oceania: 24 * 35,
  pro_asia: 24 * 35,
  pro_na: 24 * 35,
  pro_latam_other: 24 * 35,
  // Kombinierte Bestandspflege (Events + Kurse, wöchentlich, 0 Websuchen, ab 02.01.2027)
  maintain_de_nord_ost: 24 * 9,
  maintain_de_west: 24 * 9,
  maintain_de_sued: 24 * 9,
  maintain_at_ch_li: 24 * 9,
  maintain_benelux: 24 * 9,
  maintain_fr: 24 * 9,
  maintain_gb_ie: 24 * 9,
  maintain_pl: 24 * 9,
  maintain_eu_nord: 24 * 9,
  maintain_eu_ost: 24 * 9,
  maintain_eu_sued: 24 * 9,
  maintain_ca: 24 * 9,
  maintain_au_nz: 24 * 9,
  maintain_asia_east_sea_levant: 24 * 9,
  maintain_us_west: 24 * 9,
  maintain_us_northeast: 24 * 9,
  maintain_us_midwest: 24 * 9,
  maintain_us_south: 24 * 9,
  // Rotierender Non-WSDC Discovery-Radar (wöchentlich, 4 Makroregionen)
  radar_non_wsdc: 24 * 9,
};

/** Läufe, die länger als diese Zeit auf `running` stehen, gelten als abgebrochen. */
export const STALE_RUN_HOURS = 6;

export const PSEUDO_SOURCES = {
  manualAdmin: 'manual_admin',
  apiUnassigned: 'api_unassigned',
  submission: 'submission',
  editLink: 'edit_link',
} as const;

const RUN_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const SOURCE_RE = /^[a-z0-9_]{1,48}$/;

export function normalizeRunId(value: unknown): string {
  const v = String(value ?? '').trim();
  return RUN_ID_RE.test(v) ? v : '';
}

export function normalizeRunSource(value: unknown): string {
  const v = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  return SOURCE_RE.test(v) ? v : '';
}

export function isActiveStatus(status: unknown): boolean {
  const s = String(status ?? '').trim().toLowerCase();
  return s === 'aktiv' || s === 'manuell';
}

function normValue(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

/** Namen der Felder (ohne `id`), deren Wert sich zwischen altem und neuem Datensatz unterscheidet. */
export function diffEventFields(
  oldRow: Record<string, unknown> | null,
  newRow: Record<string, unknown>,
): string[] {
  const changed: string[] = [];
  for (const col of D1_EVENT_COLUMNS) {
    if (col === 'id') continue;
    if (normValue(oldRow?.[col]) !== normValue(newRow[col])) changed.push(col);
  }
  return changed;
}

export function classifyScope(row: Partial<D1EventRow> | Record<string, unknown>): ChangeScope {
  const r = row as Record<string, unknown>;
  if (Number(r.wsdc) === 1) return 'wsdc';
  if (Number(r.pro) === 1) return 'pro';
  const km = r.distance_km === null || r.distance_km === undefined || r.distance_km === '' ? NaN : Number(r.distance_km);
  if (Number.isFinite(km) && km > 175) return 'beyond';
  return 'regional';
}

export function classifyChange(
  oldRow: Record<string, unknown> | null,
  newRow: Record<string, unknown>,
  fields: string[],
): ChangeAction | null {
  if (!oldRow) return 'create';
  if (fields.length === 0) return null;
  const wasActive = isActiveStatus(oldRow.status);
  const isActive = isActiveStatus(newRow.status);
  if (wasActive && !isActive) return 'archive';
  if (!wasActive && isActive) return 'reactivate';
  if (fields.every((f) => ENRICH_FIELDS.has(f))) return 'enrich';
  return 'update';
}

export interface ChangeRecord {
  runId: string | null;
  source: string;
  eventId: string;
  action: ChangeAction;
  fields: string[];
  country: string;
  category: string;
  scope: ChangeScope;
}

/** Baut den (parametrisierten) INSERT für das Änderungsprotokoll. */
export function buildChangeInsert(rec: ChangeRecord): { sql: string; params: (string | null)[] } {
  return {
    sql: 'INSERT INTO event_changes (run_id, source, event_id, action, fields, country, category, scope) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
    params: [
      rec.runId,
      rec.source,
      rec.eventId,
      rec.action,
      rec.fields.join(','),
      rec.country,
      rec.category,
      rec.scope,
    ],
  };
}

export function buildChangeRecord(
  oldRow: Record<string, unknown> | null,
  newRow: Record<string, unknown>,
  ctx: { runId: string | null; source: string },
): ChangeRecord | null {
  const fields = diffEventFields(oldRow, newRow);
  const action = classifyChange(oldRow, newRow, fields);
  if (!action) return null;
  return {
    runId: ctx.runId || null,
    source: ctx.source,
    eventId: normValue(newRow.id),
    action,
    fields: action === 'create' ? [] : fields,
    country: normValue(newRow.country_code).toUpperCase(),
    category: normValue(newRow.kategorie).toLowerCase(),
    scope: classifyScope(newRow),
  };
}

export function buildDeleteChangeRecord(
  oldRow: Record<string, unknown>,
  ctx: { runId: string | null; source: string },
): ChangeRecord {
  return {
    runId: ctx.runId || null,
    source: ctx.source,
    eventId: normValue(oldRow.id),
    action: 'delete',
    fields: [],
    country: normValue(oldRow.country_code).toUpperCase(),
    category: normValue(oldRow.kategorie).toLowerCase(),
    scope: classifyScope(oldRow),
  };
}

/** Quelle einer Änderung: expliziter Header > Identität (Access-Nutzer vs. Token). */
export function resolveChangeSource(
  headerSource: string | null,
  runId: string,
  method: 'cloudflare-access' | 'bearer-token' | 'none',
): string {
  const explicit = normalizeRunSource(headerSource);
  if (explicit) return explicit;
  if (runId) return '';
  return method === 'cloudflare-access' ? PSEUDO_SOURCES.manualAdmin : PSEUDO_SOURCES.apiUnassigned;
}

export interface RunCounts {
  created: number;
  updated: number;
  enriched: number;
  archived: number;
  reactivated: number;
  deleted: number;
}

export function countsFromActionRows(rows: { action: string; n: number }[]): RunCounts {
  const out: RunCounts = { created: 0, updated: 0, enriched: 0, archived: 0, reactivated: 0, deleted: 0 };
  for (const r of rows) {
    const n = Number(r.n) || 0;
    switch (r.action) {
      case 'create':
        out.created += n;
        break;
      case 'update':
        out.updated += n;
        break;
      case 'enrich':
        out.enriched += n;
        break;
      case 'archive':
        out.archived += n;
        break;
      case 'reactivate':
        out.reactivated += n;
        break;
      case 'delete':
        out.deleted += n;
        break;
      default:
        break;
    }
  }
  return out;
}

export function totalChanges(c: RunCounts): number {
  return c.created + c.updated + c.enriched + c.archived + c.reactivated + c.deleted;
}

/** Status-Vorschlag, wenn der Prompt keinen (gültigen) Status mitsendet. */
export function resolveFinishStatus(requested: unknown, counts: RunCounts, errors: number): RunStatus {
  const r = String(requested ?? '').trim().toLowerCase();
  if (r === 'ok' || r === 'keine_aenderungen' || r === 'fehler') {
    // `ok` ohne Änderungen → ehrlich als `keine_aenderungen` ausweisen
    if (r === 'ok' && totalChanges(counts) === 0) return 'keine_aenderungen';
    return r;
  }
  if (errors > 0 && totalChanges(counts) === 0) return 'fehler';
  return totalChanges(counts) > 0 ? 'ok' : 'keine_aenderungen';
}

export function nonNegInt(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

export function nonNegNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function clipText(value: unknown, max: number): string {
  return String(value ?? '').trim().slice(0, max);
}

/** ISO-Kalenderwoche `YYYY-Www` (UTC). */
export function isoWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Wöchentlicher Bestands-Schnappschuss
// ---------------------------------------------------------------------------

export interface SnapshotData {
  byScope: Record<ChangeScope, number>;
  byCountry: Record<string, number>;
  byCategory: Record<string, number>;
  completeness: {
    beschreibung: number;
    coords: number;
    website: number;
    trainer: number;
    translations?: number;
  };
  noinfo: number;
}

export function buildSnapshot(rows: Record<string, unknown>[]): { activeTotal: number; data: SnapshotData } {
  const byScope: Record<ChangeScope, number> = { wsdc: 0, pro: 0, regional: 0, beyond: 0 };
  const byCountry: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  let beschreibung = 0;
  let coords = 0;
  let website = 0;
  let trainerCount = 0;
  let proLike = 0;
  let noinfo = 0;
  let active = 0;

  for (const row of rows) {
    const status = normValue(row.status).toLowerCase();
    if (status === 'noinfo') noinfo += 1;
    if (!isActiveStatus(status)) continue;
    active += 1;
    byScope[classifyScope(row)] += 1;
    const cc = normValue(row.country_code).toUpperCase() || '??';
    byCountry[cc] = (byCountry[cc] || 0) + 1;
    const cat = normValue(row.kategorie).toLowerCase() || 'sonstiges';
    byCategory[cat] = (byCategory[cat] || 0) + 1;
    if (normValue(row.beschreibung)) beschreibung += 1;
    if (row.lat !== null && row.lat !== undefined && row.lat !== '' && row.lng !== null && row.lng !== undefined && row.lng !== '') coords += 1;
    if (normValue(row.website) || normValue(row.anmeldung)) website += 1;
    if (Number(row.wsdc) === 1 || Number(row.pro) === 1) {
      proLike += 1;
      if (normValue(row.trainer)) trainerCount += 1;
    }
  }

  const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);
  return {
    activeTotal: active,
    data: {
      byScope,
      byCountry,
      byCategory,
      completeness: {
        beschreibung: pct(beschreibung, active),
        coords: pct(coords, active),
        website: pct(website, active),
        trainer: pct(trainerCount, proLike),
      },
      noinfo,
    },
  };
}

// ---------------------------------------------------------------------------
// Dashboard-Aggregation
// ---------------------------------------------------------------------------

export interface RunRow {
  run_id: string;
  source: string;
  started_at: string;
  finished_at: string | null;
  status: RunStatus;
  created: number;
  updated: number;
  enriched: number;
  archived: number;
  reactivated: number;
  deleted: number;
  errors: number;
  duration_ms: number | null;
  tokens_in: number | null;
  tokens_out: number | null;
  cost_estimate: number | null;
}

export interface SourceRanking {
  source: string;
  runs: number;
  emptyRuns: number;
  emptyRate: number;
  avgChanges: number;
  totalCreated: number;
  totalChanges: number;
  failed: number;
  lastRunAt: string;
}

export function rankSources(runs: RunRow[]): SourceRanking[] {
  const map = new Map<string, SourceRanking & { _sum: number }>();
  for (const r of runs) {
    if (r.status === 'running') continue;
    const cur =
      map.get(r.source) ||
      ({
        source: r.source,
        runs: 0,
        emptyRuns: 0,
        emptyRate: 0,
        avgChanges: 0,
        totalCreated: 0,
        totalChanges: 0,
        failed: 0,
        lastRunAt: '',
        _sum: 0,
      } as SourceRanking & { _sum: number });
    const changes = r.created + r.updated + r.enriched + r.archived + r.reactivated + r.deleted;
    cur.runs += 1;
    if (changes === 0) cur.emptyRuns += 1;
    if (r.status === 'fehler') cur.failed += 1;
    cur.totalCreated += r.created;
    cur.totalChanges += changes;
    cur._sum += changes;
    if (r.started_at > cur.lastRunAt) cur.lastRunAt = r.started_at;
    map.set(r.source, cur);
  }
  return [...map.values()]
    .map(({ _sum, ...rest }) => ({
      ...rest,
      emptyRate: rest.runs ? Math.round((rest.emptyRuns / rest.runs) * 100) : 0,
      avgChanges: rest.runs ? Math.round((_sum / rest.runs) * 10) / 10 : 0,
    }))
    .sort((a, b) => b.avgChanges - a.avgChanges);
}

export interface OverdueEntry {
  source: string;
  lastRunAt: string | null;
  expectedHours: number;
  hoursSince: number | null;
  overdue: boolean;
}

export function computeOverdue(
  lastRunBySource: Record<string, string>,
  now: Date,
  expected: Record<string, number> = EXPECTED_RUN_INTERVAL_HOURS,
): OverdueEntry[] {
  return Object.entries(expected)
    .map(([source, expectedHours]) => {
      const last = lastRunBySource[source] || null;
      const hoursSince = last ? Math.round((now.getTime() - new Date(last).getTime()) / 3_600_000) : null;
      return {
        source,
        lastRunAt: last,
        expectedHours,
        hoursSince,
        overdue: hoursSince === null ? true : hoursSince > expectedHours,
      };
    })
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.source.localeCompare(b.source));
}

/** Datum `YYYY-MM-DD` (UTC) für N Tage in der Vergangenheit. */
export function daysAgoIso(days: number, now = new Date()): string {
  return new Date(now.getTime() - days * 86_400_000).toISOString();
}

export function clampDays(value: unknown, fallback = 30): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.round(n), 3650);
}
