import { resolveContinentCode, type ContinentCode } from './geo.ts';
import type { DatasetStats } from './stats.ts';

export const STATS_HISTORY_SCHEMA_VERSION = 1;

export type StatsTimelineRange = '7d' | '14d' | '30d' | '90d' | 'all';

export interface StatsHistorySnapshot {
  date: string;
  totals: {
    total: number;
    socials: number;
    openWorkshopParties: number;
    socialsTotal: number;
    kurse: number;
    workshops: number;
    festivals: number;
    sonstiges: number;
    proEvents: number;
    wsdcEvents: number;
    recurring: number;
  };
  scopes: {
    regionalHannover: number;
    overregionalDe: number;
    dach: number;
    europe: number;
    globalNonEurope: number;
  };
  coverage: {
    countries: number;
    cities: number;
    euWithSocials: number;
    euNoSocials: number;
    euLowSocials: number;
    euMissing: number;
  };
  quality: {
    missingCoords: number;
    cityFallbackCoords: number;
    missingDescription: number;
    missingLinks: number;
    manualStatus: number;
  };
  /** Kompakte Länder-Map: ISO-Code -> [total, socialsTotal] */
  byCountry: Record<string, [number, number]>;
}

export interface StatsHistoryPayload {
  schemaVersion: number;
  updatedAt: string;
  snapshots: StatsHistorySnapshot[];
}

export interface StatsDeltaSummary {
  baselineDate: string;
  currentDate: string;
  daysSpan: number;
  isFallbackWindow: boolean;
  total: number;
  socialsTotal: number;
  countries: number;
  cities: number;
  wsdcEvents: number;
  proEvents: number;
  kurse: number;
  euWithSocials: number;
  /** Veränderung der offenen EU-Lücken (euNoSocials + euMissing); negativ = Verbesserung. */
  euGaps: number;
  /** Veränderung der harten Qualitätslücken (missingCoords + missingDescription + missingLinks); negativ = Verbesserung. */
  qualityIssues: number;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDayMs(isoDate: string): number | null {
  if (!ISO_DATE_RE.test(isoDate)) return null;
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  return Number.isNaN(ms) ? null : ms;
}

export function diffIsoDays(olderIso: string, newerIso: string): number {
  const olderMs = parseIsoDayMs(olderIso);
  const newerMs = parseIsoDayMs(newerIso);
  if (olderMs === null || newerMs === null) return 0;
  return Math.round((newerMs - olderMs) / 86_400_000);
}

/**
 * Erzeugt einen kompakten, deterministisch serialisierbaren Tages-Snapshot aus DatasetStats.
 */
export function buildStatsHistorySnapshot(
  stats: DatasetStats,
  overrideDate?: string,
): StatsHistorySnapshot {
  const date =
    overrideDate && ISO_DATE_RE.test(overrideDate)
      ? overrideDate
      : ISO_DATE_RE.test(stats.todayIso)
        ? stats.todayIso
        : new Date().toISOString().slice(0, 10);

  const euWithSocials = stats.countries.filter(
    (c) => c.scope !== 'global' && c.socialsTotal > 0,
  ).length;

  const byCountry: Record<string, [number, number]> = {};
  const sortedCountries = [...stats.countries].sort((a, b) =>
    a.countryCode.localeCompare(b.countryCode),
  );
  for (const c of sortedCountries) {
    byCountry[c.countryCode] = [c.total, c.socialsTotal];
  }

  return {
    date,
    totals: {
      total: stats.totals.total,
      socials: stats.totals.socials,
      openWorkshopParties: stats.totals.openWorkshopParties,
      socialsTotal: stats.totals.socialsTotal,
      kurse: stats.totals.kurse,
      workshops: stats.totals.workshops,
      festivals: stats.totals.festivals,
      sonstiges: stats.totals.sonstiges,
      proEvents: stats.totals.proEvents,
      wsdcEvents: stats.totals.wsdcEvents,
      recurring: stats.totals.recurring,
    },
    scopes: {
      regionalHannover: stats.scopes.regionalHannover,
      overregionalDe: stats.scopes.overregionalDe,
      dach: stats.scopes.dach,
      europe: stats.scopes.europe,
      globalNonEurope: stats.scopes.globalNonEurope,
    },
    coverage: {
      countries: stats.countryCount,
      cities: stats.cityCount,
      euWithSocials,
      euNoSocials: stats.euCountriesWithoutSocials.length,
      euLowSocials: stats.euCountriesLowSocials.length,
      euMissing: stats.missingEuCountries.length,
    },
    quality: {
      missingCoords: stats.quality.missingCoords,
      cityFallbackCoords: stats.quality.cityFallbackCoords,
      missingDescription: stats.quality.missingDescription,
      missingLinks: stats.quality.missingLinks,
      manualStatus: stats.quality.manualStatus,
    },
    byCountry,
  };
}

/**
 * Fügt einen Tages-Snapshot hinzu oder überschreibt den bestehenden Eintrag desselben Tages.
 * Gibt `changed: false` zurück, wenn die Snapshots inhaltlich unverändert sind.
 */
export function upsertStatsHistorySnapshot(
  existing: StatsHistoryPayload | null | undefined,
  snapshot: StatsHistorySnapshot,
  updatedAt = new Date().toISOString(),
): { payload: StatsHistoryPayload; changed: boolean } {
  const prevSnapshots = Array.isArray(existing?.snapshots) ? existing.snapshots : [];
  const byDate = new Map<string, StatsHistorySnapshot>();

  for (const item of prevSnapshots) {
    if (item && typeof item.date === 'string' && ISO_DATE_RE.test(item.date)) {
      byDate.set(item.date, item);
    }
  }
  byDate.set(snapshot.date, snapshot);

  const nextSnapshots = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const changed = JSON.stringify(prevSnapshots) !== JSON.stringify(nextSnapshots);

  return {
    changed,
    payload: {
      schemaVersion: STATS_HISTORY_SCHEMA_VERSION,
      updatedAt: changed ? updatedAt : existing?.updatedAt || updatedAt,
      snapshots: nextSnapshots,
    },
  };
}

/**
 * Filtert die chronologisch sortierten Snapshots auf das gewählte Zeitfenster relativ zum letzten Snapshot.
 */
export function filterSnapshotsByRange(
  snapshots: readonly StatsHistorySnapshot[],
  range: StatsTimelineRange,
): StatsHistorySnapshot[] {
  if (snapshots.length === 0 || range === 'all') {
    return [...snapshots];
  }
  const days = range === '7d' ? 7 : range === '14d' ? 14 : range === '30d' ? 30 : 90;
  const latest = snapshots[snapshots.length - 1];
  const latestMs = parseIsoDayMs(latest.date);
  if (latestMs === null) return [...snapshots];

  const cutoffMs = latestMs - (days - 1) * 86_400_000;
  return snapshots.filter((s) => {
    const ms = parseIsoDayMs(s.date);
    return ms !== null && ms >= cutoffMs;
  });
}

/**
 * Berechnet die Veränderung zwischen einem Vergleichs-Snapshot (mind. `targetDays` älter,
 * sonst ältester verfügbarer Snapshot vor `current`) und dem aktuellen Snapshot.
 */
export function computeStatsDelta(
  snapshots: readonly StatsHistorySnapshot[],
  current: StatsHistorySnapshot,
  targetDays = 7,
): StatsDeltaSummary | null {
  const earlier = snapshots
    .filter((s) => s.date < current.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (earlier.length === 0) return null;

  let baseline: StatsHistorySnapshot | null = null;
  for (let i = earlier.length - 1; i >= 0; i -= 1) {
    if (diffIsoDays(earlier[i].date, current.date) >= targetDays) {
      baseline = earlier[i];
      break;
    }
  }

  let isFallbackWindow = false;
  if (!baseline) {
    baseline = earlier[0];
    isFallbackWindow = true;
  }

  const daysSpan = Math.max(1, diffIsoDays(baseline.date, current.date));
  const currentEuGaps = current.coverage.euNoSocials + current.coverage.euMissing;
  const baselineEuGaps = baseline.coverage.euNoSocials + baseline.coverage.euMissing;
  const currentQualityIssues =
    current.quality.missingCoords +
    current.quality.missingDescription +
    current.quality.missingLinks;
  const baselineQualityIssues =
    baseline.quality.missingCoords +
    baseline.quality.missingDescription +
    baseline.quality.missingLinks;

  return {
    baselineDate: baseline.date,
    currentDate: current.date,
    daysSpan,
    isFallbackWindow,
    total: current.totals.total - baseline.totals.total,
    socialsTotal: current.totals.socialsTotal - baseline.totals.socialsTotal,
    countries: current.coverage.countries - baseline.coverage.countries,
    cities: current.coverage.cities - baseline.coverage.cities,
    wsdcEvents: current.totals.wsdcEvents - baseline.totals.wsdcEvents,
    proEvents: current.totals.proEvents - baseline.totals.proEvents,
    kurse: current.totals.kurse - baseline.totals.kurse,
    euWithSocials: current.coverage.euWithSocials - baseline.coverage.euWithSocials,
    euGaps: currentEuGaps - baselineEuGaps,
    qualityIssues: currentQualityIssues - baselineQualityIssues,
  };
}

/**
 * Formatiert eine Delta-Zahl mit typografischem Minuszeichen (`+12`, `−3`, `±0`).
 */
export function formatSignedDelta(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return '±0';
}

/**
 * Kompakte Einzeiler-Zusammenfassung der Entwicklung für Wochen-E-Mail & Klartext-Report.
 */
export function formatDeltaSummaryLine(delta: StatsDeltaSummary): string {
  const parts = [
    `${formatSignedDelta(delta.total)} aktiv`,
    `${formatSignedDelta(delta.socialsTotal)} Socials`,
    `${formatSignedDelta(delta.countries)} Länder`,
    `${formatSignedDelta(delta.cities)} Städte`,
  ];
  if (delta.euGaps !== 0) {
    parts.push(`EU-Lücken ${formatSignedDelta(delta.euGaps)}`);
  }
  return `Entwicklung seit ${delta.baselineDate} (${delta.daysSpan}T): ${parts.join(' · ')}`;
}

/** Summiert alle aktiven Angebote eines Kontinents direkt aus `snapshot.byCountry` (ohne Schema-Bruch). */
export function getSnapshotContinentTotal(
  snapshot: StatsHistorySnapshot,
  continent: ContinentCode,
): number {
  let sum = 0;
  for (const [cc, pair] of Object.entries(snapshot.byCountry || {})) {
    if (resolveContinentCode(cc) === continent) {
      sum += Number(pair?.[0] ?? 0);
    }
  }
  return sum;
}

/** Zählt aktive Kontinente mit mindestens einem Angebot in `snapshot.byCountry`. */
export function getSnapshotActiveContinentCount(snapshot: StatsHistorySnapshot): number {
  const active = new Set<ContinentCode>();
  for (const [cc, pair] of Object.entries(snapshot.byCountry || {})) {
    if (Number(pair?.[0] ?? 0) <= 0) continue;
    const code = resolveContinentCode(cc);
    if (code) active.add(code);
  }
  return active.size;
}

/** Zählt Länder weltweit mit mindestens einem Social in `snapshot.byCountry`. */
export function getSnapshotCountriesWithSocials(snapshot: StatsHistorySnapshot): number {
  let count = 0;
  for (const pair of Object.values(snapshot.byCountry || {})) {
    if (Number(pair?.[1] ?? 0) > 0) count += 1;
  }
  return count;
}

export type TimelineCategoryDriverId = 'kurse' | 'socials' | 'wsdc' | 'workshops' | 'other';

export interface TimelineMomentumSummary {
  daysSpan: number;
  firstDate: string;
  lastDate: string;
  netTotal: number;
  pctTotal: number | null;
  avgPerDay: number;
  peakDay: { date: string; delta: number } | null;
  countriesDelta: number;
  citiesDelta: number;
  countriesWithSocialsDelta: number;
  topCategoryDriver: { id: TimelineCategoryDriverId; label: string; delta: number } | null;
  topContinentDriver: { continentCode: ContinentCode; delta: number } | null;
  dailyDeltas: Array<{ date: string; delta: number; total: number }>;
}

const MOMENTUM_CONTINENT_CODES: readonly ContinentCode[] = ['eu', 'na', 'as', 'oc', 'sa', 'af'];

/**
 * Berechnet Momentum-KPIs und tägliche Netto-Deltas für das gewählte Zeitfenster.
 * Gibt `null` zurück, wenn weniger als 2 Snapshots vorliegen.
 */
export function computeTimelineMomentumSummary(
  snapshots: readonly StatsHistorySnapshot[],
): TimelineMomentumSummary | null {
  if (snapshots.length < 2) return null;

  const first = snapshots[0];
  const last = snapshots[snapshots.length - 1];
  const daysSpan = Math.max(1, diffIsoDays(first.date, last.date));
  const netTotal = last.totals.total - first.totals.total;
  const pctTotal =
    first.totals.total > 0 ? Math.round((netTotal / first.totals.total) * 100) : null;
  const avgPerDay = Math.round(netTotal / daysSpan);

  const dailyDeltas: Array<{ date: string; delta: number; total: number }> = [];
  let peakDay: { date: string; delta: number } | null = null;
  for (let i = 0; i < snapshots.length; i += 1) {
    const snap = snapshots[i];
    const delta = i === 0 ? 0 : snap.totals.total - snapshots[i - 1].totals.total;
    dailyDeltas.push({ date: snap.date, delta, total: snap.totals.total });
    if (i >= 1 && (peakDay === null || delta > peakDay.delta)) {
      peakDay = { date: snap.date, delta };
    }
  }

  const categoryCandidates: Array<{ id: TimelineCategoryDriverId; label: string; delta: number }> = [
    { id: 'kurse', label: 'Kurse', delta: last.totals.kurse - first.totals.kurse },
    { id: 'socials', label: 'Partys / Socials', delta: last.totals.socials - first.totals.socials },
    { id: 'wsdc', label: 'WSDC', delta: last.totals.wsdcEvents - first.totals.wsdcEvents },
    { id: 'workshops', label: 'Workshops', delta: last.totals.workshops - first.totals.workshops },
    {
      id: 'other',
      label: 'Fest./Sonst.',
      delta:
        last.totals.festivals +
        last.totals.sonstiges -
        (first.totals.festivals + first.totals.sonstiges),
    },
  ];
  let topCategoryDriver: TimelineMomentumSummary['topCategoryDriver'] = null;
  for (const cand of categoryCandidates) {
    if (cand.delta > 0 && (topCategoryDriver === null || cand.delta > topCategoryDriver.delta)) {
      topCategoryDriver = cand;
    }
  }

  let topContinentDriver: TimelineMomentumSummary['topContinentDriver'] = null;
  for (const continentCode of MOMENTUM_CONTINENT_CODES) {
    const delta =
      getSnapshotContinentTotal(last, continentCode) -
      getSnapshotContinentTotal(first, continentCode);
    if (delta > 0 && (topContinentDriver === null || delta > topContinentDriver.delta)) {
      topContinentDriver = { continentCode, delta };
    }
  }

  return {
    daysSpan,
    firstDate: first.date,
    lastDate: last.date,
    netTotal,
    pctTotal,
    avgPerDay,
    peakDay,
    countriesDelta: last.coverage.countries - first.coverage.countries,
    citiesDelta: last.coverage.cities - first.coverage.cities,
    countriesWithSocialsDelta:
      getSnapshotCountriesWithSocials(last) - getSnapshotCountriesWithSocials(first),
    topCategoryDriver,
    topContinentDriver,
    dailyDeltas,
  };
}

