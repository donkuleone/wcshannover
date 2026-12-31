import {
  CRAWLER_SOURCES,
  getCrawlerSourcesForCountry,
  normalizeCoverageCountryCode,
  type CoverageRadarType,
  type CrawlerRadar,
  type CrawlerScheduleStatus,
  type CrawlerSourceSpec,
} from './coverageScope.ts';
import type { OverdueEntry, SourceRanking } from './runAnalytics.ts';
import type { WcsEvent } from './types.ts';

export interface CountryActivityRow {
  lastChangeAt: string | null;
  changesInWindow: number;
  createdInWindow: number;
  lastVerifiedAt: string | null;
  lastEventUpdatedAt: string | null;
}

export type CountryFreshnessLevel = 'overdue' | 'seed-only' | 'stale' | 'ok' | 'unmonitored';

export interface SourceFreshnessItem {
  source: string;
  radar: CrawlerRadar;
  promptFile: string;
  scheduleStatus: CrawlerScheduleStatus;
  expectedRunHours: number;
  effectiveCountryHours: number;
  lastRunAt: string | null;
  hoursSinceRun: number | null;
  overdue: boolean;
  runs: number | null;
  emptyRate: number | null;
  avgChanges: number | null;
}

export interface CountryFreshnessSummary {
  countryCode: string;
  level: CountryFreshnessLevel;
  activeSources: SourceFreshnessItem[];
  seedOnlySources: SourceFreshnessItem[];
  overdueSources: SourceFreshnessItem[];
  lastCheckedAt: string | null;
  hoursSinceChecked: number | null;
  expectedCheckHours: number | null;
  lastDataUpdateAt: string | null;
  daysSinceDataUpdate: number | null;
  staleThresholdDays: number | null;
  changesInWindow: number;
  createdInWindow: number;
}

export interface IdleSourceHint {
  source: string;
  runs: number;
  emptyRate: number;
  avgChanges: number;
  expectedRunHours: number;
  countries: readonly string[] | 'GLOBAL_NON_EU';
}

export interface AnalyticsFreshnessSlice {
  lastRunBySource?: Record<string, string>;
  overdue?: readonly Pick<OverdueEntry, 'source' | 'lastRunAt'>[];
}

/** Picks the newer of two valid ISO / YYYY-MM-DD timestamps. */
export function pickNewerIso(a: string | null | undefined, b: string | null | undefined): string | null {
  const va = a ? String(a).trim() : '';
  const vb = b ? String(b).trim() : '';
  const msA = va ? Date.parse(va) : NaN;
  const msB = vb ? Date.parse(vb) : NaN;
  const okA = Number.isFinite(msA);
  const okB = Number.isFinite(msB);
  if (!okA && !okB) return null;
  if (okA && !okB) return va;
  if (!okA && okB) return vb;
  return msB > msA ? vb : va;
}

export function buildEventsFallbackUpdateMap(
  events: readonly Pick<WcsEvent, 'countryCode' | 'lastVerifiedAt' | 'hinzugefuegt_am'>[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const ev of events) {
    const code = normalizeCoverageCountryCode(ev.countryCode);
    if (!code) continue;
    const candidate = pickNewerIso(ev.lastVerifiedAt, ev.hinzugefuegt_am);
    if (!candidate) continue;
    const prev = map.get(code);
    const newer = pickNewerIso(prev, candidate);
    if (newer) map.set(code, newer);
  }
  return map;
}

export function extractLastRunBySource(
  analytics: AnalyticsFreshnessSlice | null | undefined,
): { lastRunBySource: Record<string, string>; hasRunAnalytics: boolean } {
  if (!analytics) return { lastRunBySource: {}, hasRunAnalytics: false };
  const hasExplicitMap =
    analytics.lastRunBySource !== undefined &&
    analytics.lastRunBySource !== null &&
    typeof analytics.lastRunBySource === 'object';
  const hasOverdueArray = Array.isArray(analytics.overdue);

  if (!hasExplicitMap && !hasOverdueArray) {
    return { lastRunBySource: {}, hasRunAnalytics: false };
  }

  const out: Record<string, string> = {};
  if (hasExplicitMap) {
    for (const [source, lastAt] of Object.entries(analytics.lastRunBySource!)) {
      if (lastAt) out[source] = lastAt;
    }
  }
  if (hasOverdueArray) {
    for (const entry of analytics.overdue!) {
      if (!entry?.source || !entry.lastRunAt) continue;
      if (!out[entry.source]) out[entry.source] = entry.lastRunAt;
    }
  }
  return { lastRunBySource: out, hasRunAnalytics: true };
}

export interface ComputeCountryFreshnessParams {
  isoCode: string;
  radar: CoverageRadarType | 'all';
  eventCountForRadar: number;
  now: Date;
  hasRunAnalytics: boolean;
  lastRunBySource: Record<string, string>;
  rankingBySource?: ReadonlyMap<string, SourceRanking>;
  countryActivity?: CountryActivityRow | null;
  eventsFallbackDate?: string | null;
  crawlerSources?: readonly CrawlerSourceSpec[];
}

export function computeCountryFreshness(
  params: ComputeCountryFreshnessParams,
): CountryFreshnessSummary {
  const {
    isoCode,
    radar,
    eventCountForRadar,
    now,
    hasRunAnalytics,
    lastRunBySource,
    rankingBySource,
    countryActivity,
    eventsFallbackDate,
    crawlerSources,
  } = params;

  const countryCode = normalizeCoverageCountryCode(isoCode);
  const nowMs = now.getTime();
  const rawMatching = getCrawlerSourcesForCountry(countryCode, radar, crawlerSources);

  const seen = new Set<string>();
  const matching = rawMatching.filter((spec) => {
    const key = `${spec.source}:${spec.radar}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const activeSources: SourceFreshnessItem[] = [];
  const seedOnlySources: SourceFreshnessItem[] = [];
  const overdueSources: SourceFreshnessItem[] = [];

  for (const spec of matching) {
    const lastRunAt = lastRunBySource[spec.source] || null;
    const parsedRunMs = lastRunAt ? Date.parse(lastRunAt) : NaN;
    const hoursSinceRun = Number.isFinite(parsedRunMs)
      ? Math.max(0, Math.round((nowMs - parsedRunMs) / 3_600_000))
      : null;
    const isActive = spec.scheduleStatus === 'active';
    const overdue =
      isActive && hasRunAnalytics
        ? hoursSinceRun === null || hoursSinceRun > spec.expectedRunHours
        : false;
    const ranking = rankingBySource?.get(spec.source) ?? null;

    const item: SourceFreshnessItem = {
      source: spec.source,
      radar: spec.radar,
      promptFile: spec.promptFile,
      scheduleStatus: spec.scheduleStatus,
      expectedRunHours: spec.expectedRunHours,
      effectiveCountryHours: spec.expectedRunHours * Math.max(1, spec.rotationSlots),
      lastRunAt,
      hoursSinceRun,
      overdue,
      runs: ranking ? ranking.runs : null,
      emptyRate: ranking ? ranking.emptyRate : null,
      avgChanges: ranking ? ranking.avgChanges : null,
    };

    if (isActive) {
      activeSources.push(item);
      if (overdue) overdueSources.push(item);
    } else if (spec.scheduleStatus === 'seed-only') {
      seedOnlySources.push(item);
    }
  }

  let lastCheckedAt: string | null = null;
  let expectedCheckHours: number | null = null;
  for (const s of activeSources) {
    lastCheckedAt = pickNewerIso(lastCheckedAt, s.lastRunAt);
    if (expectedCheckHours === null || s.expectedRunHours < expectedCheckHours) {
      expectedCheckHours = s.expectedRunHours;
    }
  }

  const checkedMs = lastCheckedAt ? Date.parse(lastCheckedAt) : NaN;
  const hoursSinceChecked = Number.isFinite(checkedMs)
    ? Math.max(0, Math.round((nowMs - checkedMs) / 3_600_000))
    : null;

  let lastDataUpdateAt: string | null = null;
  lastDataUpdateAt = pickNewerIso(lastDataUpdateAt, countryActivity?.lastChangeAt);
  lastDataUpdateAt = pickNewerIso(lastDataUpdateAt, countryActivity?.lastVerifiedAt);
  lastDataUpdateAt = pickNewerIso(lastDataUpdateAt, countryActivity?.lastEventUpdatedAt);
  lastDataUpdateAt = pickNewerIso(lastDataUpdateAt, eventsFallbackDate);

  const updateMs = lastDataUpdateAt ? Date.parse(lastDataUpdateAt) : NaN;
  const daysSinceDataUpdate = Number.isFinite(updateMs)
    ? Math.max(0, Math.floor((nowMs - updateMs) / 86_400_000))
    : null;

  const staleThresholdDays =
    activeSources.length > 0
      ? Math.max(
          30,
          Math.round((Math.min(...activeSources.map((s) => s.effectiveCountryHours)) / 24) * 2),
        )
      : null;

  let level: CountryFreshnessLevel;
  if (matching.length === 0) {
    level = 'unmonitored';
  } else if (hasRunAnalytics && overdueSources.length > 0) {
    level = 'overdue';
  } else if (activeSources.length === 0 && seedOnlySources.length > 0) {
    level = 'seed-only';
  } else if (
    radar === 'all' &&
    !activeSources.some((s) => s.radar === 'social') &&
    seedOnlySources.some((s) => s.radar === 'social')
  ) {
    level = 'seed-only';
  } else if (
    hasRunAnalytics &&
    eventCountForRadar >= 3 &&
    daysSinceDataUpdate !== null &&
    staleThresholdDays !== null &&
    daysSinceDataUpdate > staleThresholdDays
  ) {
    level = 'stale';
  } else {
    level = 'ok';
  }

  return {
    countryCode,
    level,
    activeSources,
    seedOnlySources,
    overdueSources,
    lastCheckedAt,
    hoursSinceChecked,
    expectedCheckHours,
    lastDataUpdateAt,
    daysSinceDataUpdate,
    staleThresholdDays,
    changesInWindow: countryActivity?.changesInWindow ?? 0,
    createdInWindow: countryActivity?.createdInWindow ?? 0,
  };
}

export function computeIdleCrawlerHints(
  ranking: readonly SourceRanking[],
  crawlerSources: readonly CrawlerSourceSpec[] = CRAWLER_SOURCES,
): IdleSourceHint[] {
  const activeSpecBySource = new Map<
    string,
    { expectedRunHours: number; countries: readonly string[] | 'GLOBAL_NON_EU' }
  >();
  for (const spec of crawlerSources) {
    if (spec.scheduleStatus !== 'active') continue;
    if (!activeSpecBySource.has(spec.source)) {
      activeSpecBySource.set(spec.source, {
        expectedRunHours: spec.expectedRunHours,
        countries: spec.countries,
      });
    }
  }

  const out: IdleSourceHint[] = [];
  const seen = new Set<string>();
  for (const row of ranking) {
    if (seen.has(row.source)) continue;
    const spec = activeSpecBySource.get(row.source);
    if (!spec) continue;
    if (row.runs >= 3 && row.emptyRate >= 80) {
      seen.add(row.source);
      out.push({
        source: row.source,
        runs: row.runs,
        emptyRate: row.emptyRate,
        avgChanges: row.avgChanges,
        expectedRunHours: spec.expectedRunHours,
        countries: spec.countries,
      });
    }
  }

  return out.sort((a, b) => b.emptyRate - a.emptyRate || b.runs - a.runs || a.source.localeCompare(b.source));
}

export function freshnessSortRank(summary: CountryFreshnessSummary | undefined): number {
  if (!summary || summary.level === 'unmonitored') return 0;
  const days = summary.daysSinceDataUpdate ?? 0;
  switch (summary.level) {
    case 'overdue':
      return 40_000 + days;
    case 'stale':
      return 30_000 + days;
    case 'seed-only':
      return 20_000 + days;
    case 'ok':
      return 10_000 + days;
  }
}
