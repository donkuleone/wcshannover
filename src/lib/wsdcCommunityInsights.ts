/**
 * Reine, k-anonyme Aggregations-Engine für die WSDC-Community-Analytics-Zeitreihenbasis
 * (`wcs-private/wsdc-analytics/snapshot.json.gz` -> `public/data/wsdc-community-insights.json`).
 *
 * Beantwortet direkt:
 * 1. Data Story #3: „Novice Hell – Myth or Reality?“ (inkl. Leader vs. Follower, Kohorten,
 *    Reife-Kohorten-Ausgänge 2015–2019 und lebendigem Division-Stack 2012..heute).
 * 2. Community-Request #1 (`r/WestCoastSwing`, 31.12.2026): Länder-, Makroregionen- &
 *    US-Subregionen-Split (US_WEST / US_EAST / US_MIDWEST / US_SOUTH).
 * 3. Community-Request #2 (`r/WestCoastSwing`, 31.12.2026): Small Events („Point-Chasing“)
 *    vs. Large Tier-4/5-Events & Turnier-Frequenz pro Jahr.
 *
 * Erasable TypeScript (keine enums / Parameter-Properties), damit Node 22, Vite und Vitest
 * das Modul identisch importieren können.
 */
import {
  getRegionForCountryCode,
  inferEventTierFromResult,
  isLargeTierTop5Result,
  type UsSubRegion,
  type WsdcAnalyticsEventEntry,
  type WsdcAnalyticsRow,
  type WsdcAnalyticsSnapshot,
  type WsdcGeoRegion,
} from './wsdcAnalytics.ts';

export const MIN_MEDIAN_SAMPLE_SIZE = 10;

export type MainDivisionCode = 'NEW' | 'NOV' | 'INT' | 'ADV' | 'ALS' | 'CHMP';

export const MAIN_DIVISIONS: readonly MainDivisionCode[] = [
  'NEW',
  'NOV',
  'INT',
  'ADV',
  'ALS',
  'CHMP',
];

const DIV_RANK: Readonly<Record<string, number>> = {
  NEW: 0,
  NOV: 1,
  INT: 2,
  ADV: 3,
  ALS: 4,
  CHMP: 5,
};

const FORBIDDEN_OUTPUT_KEYS = new Set([
  'dancers',
  'wsdcId',
  'wsdc_id',
  'dancer_first',
  'dancer_last',
  'registryName',
  'first_name',
  'last_name',
]);

const DEFAULT_MIN_START_YEAR_PROGRESSION = 2008;
const DEFAULT_MIN_START_YEAR_TIERS = 2012;
const ACTIVE_WINDOW_YEARS = 3;

export interface HistogramBin {
  key: 'lt6m' | '6to12m' | '1to2y' | '2to3y' | '3yPlus';
  count: number;
  pct: number;
}

export interface SimpleProgressionStats {
  n: number;
  medianMonths: number;
  p25Months: number;
  p75Months: number;
  p90Months: number;
  medianFinals: number;
}

export interface ProgressionBucket extends SimpleProgressionStats {
  meanMonths: number;
  pctWithin4Finals: number;
  pctOver3Years: number;
  histogram: HistogramBin[];
}

export interface CohortProgressionEntry {
  key: string;
  startYear: number;
  endYear: number;
  stats: ProgressionBucket;
}

export interface RegionProgressionEntry {
  key: WsdcGeoRegion;
  stats: ProgressionBucket;
}

export interface MatureCohortOutcome {
  n: number;
  graduatedPct: number;
  stillActiveNovicePct: number;
  stoppedInNovicePct: number;
  stoppedMedianPoints: number;
  stoppedMedianFinals: number;
}

export interface DivisionTransitionStat extends SimpleProgressionStats {
  from: MainDivisionCode;
  to: MainDivisionCode;
}

export interface YearlyDivisionStackPoint {
  year: number;
  activeDancers: number;
  scoringFinals: number;
  byDivision: Record<MainDivisionCode, number>;
  noviceSharePct: number;
  dualRoleCount: number;
  dualRoleSharePct: number;
}

export interface RegionalCohortSlice {
  n: number;
  medianMonths: number;
  medianFinals: number;
}

export interface RegionalDrivers {
  n: number;
  medianFinalsPerYear: number;
  meanFinalsPerYear: number;
  activeFinalsPerActiveYear: number;
  awayCountryPct: number;
  awaySubRegionPct: number | null;
  multiCountryDancersPct: number;
  avgDistinctEventsNovToInt: number;
  pandemicCohortSharePct: number;
  prePandemicNovToInt: RegionalCohortSlice | null;
  postPandemicNovToInt: RegionalCohortSlice | null;
  avgPointsPerNoviceFinal: number;
  medianPointsPerNoviceFinal: number;
  top5SharePct: number;
  largeTierTop5SharePct: number | null;
}

export interface RegionalProgressionEntry {
  key: WsdcGeoRegion;
  activeDancers: number;
  noviceToInt: SimpleProgressionStats | null;
  toAdv: SimpleProgressionStats | null;
  toAls: SimpleProgressionStats | null;
  drivers?: RegionalDrivers | null;
}

export interface UsSubRegionProgressionEntry {
  key: Exclude<UsSubRegion, ''>;
  activeDancers: number;
  noviceToInt: SimpleProgressionStats | null;
  toAdv: SimpleProgressionStats | null;
  toAls: SimpleProgressionStats | null;
  drivers?: RegionalDrivers | null;
}

export interface CountryProgressionEntry {
  countryCode: string;
  region: WsdcGeoRegion;
  activeDancers: number;
  noviceToInt: SimpleProgressionStats | null;
  toAdv: SimpleProgressionStats | null;
  toAls: SimpleProgressionStats | null;
  drivers?: RegionalDrivers | null;
}

export interface TierBucketStat {
  key: 'small' | 'mixed' | 'large';
  n: number;
  sharePct: number;
  medianMonths: number;
  medianFinals: number;
  avgTier: number;
}

export interface FrequencyBucketStat {
  key: 'low' | 'moderate' | 'high';
  n: number;
  sharePct: number;
  medianMonths: number;
  medianFinals: number;
  avgFinalsPerYear: number;
}

export interface MilestoneTierAndFrequency {
  milestone: 'INT' | 'ADV' | 'ALS';
  byAvgTier: TierBucketStat[];
  byFrequency: FrequencyBucketStat[];
}

export interface WsdcCommunityInsightsPayload {
  version: 1;
  generatedAt: string;
  snapshotGeneratedAt: string;
  minMedianSampleSize: number;
  overview: {
    totalDancers: number;
    activeDancersRecent: number;
    totalScoringFinals: number;
    totalEvents: number;
    noviceCountAll: number;
    noviceShareAllPct: number;
    noviceCountActive: number;
    noviceShareActivePct: number;
    currentDivisionStack: Record<MainDivisionCode, number>;
  };
  yearlyDivisionStack: YearlyDivisionStackPoint[];
  noviceProgression: {
    overall: ProgressionBucket | null;
    byRole: {
      leader: ProgressionBucket | null;
      follower: ProgressionBucket | null;
    };
    byRegion: RegionProgressionEntry[];
    byCohort: CohortProgressionEntry[];
    matureCohortOutcomes: {
      startYearMin: number;
      startYearMax: number;
      overall: MatureCohortOutcome | null;
      leader: MatureCohortOutcome | null;
      follower: MatureCohortOutcome | null;
    };
  };
  allDivisionTransitions: DivisionTransitionStat[];
  regionalAllStarAndProgression: {
    byMacroRegion: RegionalProgressionEntry[];
    byUsSubRegion: UsSubRegionProgressionEntry[];
    byCountry: CountryProgressionEntry[];
  };
  eventSizeAndFrequency: MilestoneTierAndFrequency[];
  dualRoleNoviceSplit?: DualRoleNoviceSplit;
  methodology: {
    leftCensoredExcluded: number;
    minStartYearForProgression: number;
    minStartYearForTiers: number;
    activeWindowYears: number;
    caveats: string[];
  };
}

export interface DualRoleNoviceSplit {
  fToLAll: ProgressionBucket | null;
  lToFAll: ProgressionBucket | null;
  fToLAlreadyHigher: ProgressionBucket | null;
  lToFAlreadyHigher: ProgressionBucket | null;
  singleRoleLeader: ProgressionBucket | null;
  singleRoleFollower: ProgressionBucket | null;
  counts: {
    fToLStarters: number;
    lToFStarters: number;
    fToLAlreadyHigherStarters: number;
    lToFAlreadyHigherStarters: number;
  };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return round1((part / total) * 100);
}

function ymIntToMonths(ym: number): number {
  const year = Math.floor(ym / 100);
  const month = ym % 100;
  return year * 12 + (month - 1);
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1];
  if (next === undefined) return sorted[base];
  return sorted[base] + rest * (next - sorted[base]);
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

function emptyDivisionStack(): Record<MainDivisionCode, number> {
  return { NEW: 0, NOV: 0, INT: 0, ADV: 0, ALS: 0, CHMP: 0 };
}

function isMainDivision(div: string): div is MainDivisionCode {
  return div in DIV_RANK;
}

function normalizeMainDivision(div: string): MainDivisionCode | null {
  const upper = String(div || '').trim().toUpperCase();
  if (isMainDivision(upper)) return upper;
  return null;
}

function computeHistogram(durations: number[]): HistogramBin[] {
  const counts = { lt6m: 0, '6to12m': 0, '1to2y': 0, '2to3y': 0, '3yPlus': 0 };
  for (let i = 0; i < durations.length; i++) {
    const m = durations[i];
    if (m < 6) counts.lt6m++;
    else if (m < 12) counts['6to12m']++;
    else if (m < 24) counts['1to2y']++;
    else if (m < 36) counts['2to3y']++;
    else counts['3yPlus']++;
  }
  const total = durations.length;
  return [
    { key: 'lt6m', count: counts.lt6m, pct: pct(counts.lt6m, total) },
    { key: '6to12m', count: counts['6to12m'], pct: pct(counts['6to12m'], total) },
    { key: '1to2y', count: counts['1to2y'], pct: pct(counts['1to2y'], total) },
    { key: '2to3y', count: counts['2to3y'], pct: pct(counts['2to3y'], total) },
    { key: '3yPlus', count: counts['3yPlus'], pct: pct(counts['3yPlus'], total) },
  ];
}

interface DurationSample {
  months: number;
  finals: number;
  avgTier: number | null;
  finalsPerYear: number;
  startYear: number;
}

function summarizeSimple(samples: DurationSample[], minK: number): SimpleProgressionStats | null {
  if (samples.length < minK) return null;
  const durations = samples.map((s) => s.months).sort((a, b) => a - b);
  const finals = samples.map((s) => s.finals).sort((a, b) => a - b);
  return {
    n: samples.length,
    medianMonths: round1(quantile(durations, 0.5)),
    p25Months: round1(quantile(durations, 0.25)),
    p75Months: round1(quantile(durations, 0.75)),
    p90Months: round1(quantile(durations, 0.9)),
    medianFinals: round1(quantile(finals, 0.5)),
  };
}

function summarizeBucket(samples: DurationSample[], minK: number): ProgressionBucket | null {
  const simple = summarizeSimple(samples, minK);
  if (!simple) return null;
  const durations = samples.map((s) => s.months);
  const within4 = samples.filter((s) => s.finals <= 4).length;
  const over3y = samples.filter((s) => s.months >= 36).length;
  return {
    ...simple,
    meanMonths: round1(mean(durations)),
    pctWithin4Finals: pct(within4, samples.length),
    pctOver3Years: pct(over3y, samples.length),
    histogram: computeHistogram(durations),
  };
}

function modalString<T extends string>(counts: Map<T, number>): T | null {
  let bestKey: T | null = null;
  let bestCount = 0;
  for (const [k, c] of counts.entries()) {
    if (c > bestCount) {
      bestCount = c;
      bestKey = k;
    }
  }
  return bestKey;
}

function inferHomeGeo(
  rows: WsdcAnalyticsRow[],
  events: Record<string, WsdcAnalyticsEventEntry>,
): { countryCode: string; region: WsdcGeoRegion; usRegion: UsSubRegion } {
  const countryCounts = new Map<string, number>();
  const regionCounts = new Map<WsdcGeoRegion, number>();
  const usCounts = new Map<Exclude<UsSubRegion, ''>, number>();

  for (let i = 0; i < rows.length; i++) {
    const ev = events[String(rows[i][1])];
    if (!ev) continue;
    const [cc, reg, , usReg] = ev;
    const resolvedReg = cc ? getRegionForCountryCode(cc) : reg;
    if (cc) countryCounts.set(cc, (countryCounts.get(cc) ?? 0) + 1);
    if (resolvedReg) regionCounts.set(resolvedReg, (regionCounts.get(resolvedReg) ?? 0) + 1);
    if (usReg) usCounts.set(usReg, (usCounts.get(usReg) ?? 0) + 1);
  }

  const countryCode = modalString(countryCounts) ?? '';
  const region = countryCode
    ? getRegionForCountryCode(countryCode)
    : (modalString(regionCounts) ?? 'OTHER');

  return {
    countryCode,
    region,
    usRegion: modalString(usCounts) ?? '',
  };
}

function computeAvgTier(rowsSlice: WsdcAnalyticsRow[]): number | null {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < rowsSlice.length; i++) {
    const tier = inferEventTierFromResult(rowsSlice[i][4], rowsSlice[i][5]);
    if (tier !== null) {
      sum += tier;
      count++;
    }
  }
  if (count === 0) return null;
  return sum / count;
}

function buildSample(
  primaryRows: WsdcAnalyticsRow[],
  startIdx: number,
  endIdx: number,
): DurationSample {
  const startYm = primaryRows[startIdx][0];
  const endYm = primaryRows[endIdx][0];
  const months = Math.max(0, ymIntToMonths(endYm) - ymIntToMonths(startYm));
  const slice = primaryRows.slice(startIdx, endIdx + 1);
  // Finals bis zum Erreichen (ohne das Aufstiegs-Final doppelt zu zählen, mind. 1)
  const finals = Math.max(1, endIdx - startIdx + 1);
  const avgTier = computeAvgTier(slice);
  const yearsSpan = Math.max(0.5, months / 12);
  const finalsPerYear = finals / yearsSpan;
  return {
    months,
    finals,
    avgTier,
    finalsPerYear,
    startYear: Math.floor(startYm / 100),
  };
}

interface MatureRecord {
  outcome: 'graduated' | 'still_active' | 'stopped';
  stoppedPoints: number;
  stoppedFinals: number;
}

function summarizeMatureCohort(records: MatureRecord[], minK: number): MatureCohortOutcome | null {
  if (records.length < minK) return null;
  let graduated = 0;
  let stillActive = 0;
  let stopped = 0;
  const stoppedPts: number[] = [];
  const stoppedFin: number[] = [];
  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    if (rec.outcome === 'graduated') graduated++;
    else if (rec.outcome === 'still_active') stillActive++;
    else {
      stopped++;
      stoppedPts.push(rec.stoppedPoints);
      stoppedFin.push(rec.stoppedFinals);
    }
  }
  stoppedPts.sort((a, b) => a - b);
  stoppedFin.sort((a, b) => a - b);
  return {
    n: records.length,
    graduatedPct: pct(graduated, records.length),
    stillActiveNovicePct: pct(stillActive, records.length),
    stoppedInNovicePct: pct(stopped, records.length),
    stoppedMedianPoints: round1(quantile(stoppedPts, 0.5)),
    stoppedMedianFinals: round1(quantile(stoppedFin, 0.5)),
  };
}

function buildTierAndFrequencyStats(
  milestone: 'INT' | 'ADV' | 'ALS',
  samples: DurationSample[],
  minStartYearForTiers: number,
  minK: number,
): MilestoneTierAndFrequency {
  const filtered = samples.filter((s) => s.startYear >= minStartYearForTiers);

  const tierGroups: Record<'small' | 'mixed' | 'large', DurationSample[]> = {
    small: [],
    mixed: [],
    large: [],
  };
  let tierTotal = 0;
  for (const s of filtered) {
    if (s.avgTier === null) continue;
    tierTotal++;
    if (s.avgTier <= 2.2) tierGroups.small.push(s);
    else if (s.avgTier <= 3.2) tierGroups.mixed.push(s);
    else tierGroups.large.push(s);
  }

  const byAvgTier: TierBucketStat[] = [];
  for (const key of ['small', 'mixed', 'large'] as const) {
    const group = tierGroups[key];
    if (group.length < minK) continue;
    const durations = group.map((s) => s.months).sort((a, b) => a - b);
    const finals = group.map((s) => s.finals).sort((a, b) => a - b);
    const avgTierVal = mean(group.map((s) => s.avgTier ?? 0));
    byAvgTier.push({
      key,
      n: group.length,
      sharePct: pct(group.length, tierTotal),
      medianMonths: round1(quantile(durations, 0.5)),
      medianFinals: round1(quantile(finals, 0.5)),
      avgTier: round2(avgTierVal),
    });
  }

  const freqGroups: Record<'low' | 'moderate' | 'high', DurationSample[]> = {
    low: [],
    moderate: [],
    high: [],
  };
  for (const s of filtered) {
    if (s.finalsPerYear < 2.5) freqGroups.low.push(s);
    else if (s.finalsPerYear < 4.5) freqGroups.moderate.push(s);
    else freqGroups.high.push(s);
  }

  const byFrequency: FrequencyBucketStat[] = [];
  for (const key of ['low', 'moderate', 'high'] as const) {
    const group = freqGroups[key];
    if (group.length < minK) continue;
    const durations = group.map((s) => s.months).sort((a, b) => a - b);
    const finals = group.map((s) => s.finals).sort((a, b) => a - b);
    const avgFreq = mean(group.map((s) => s.finalsPerYear));
    byFrequency.push({
      key,
      n: group.length,
      sharePct: pct(group.length, filtered.length),
      medianMonths: round1(quantile(durations, 0.5)),
      medianFinals: round1(quantile(finals, 0.5)),
      avgFinalsPerYear: round2(avgFreq),
    });
  }

  return { milestone, byAvgTier, byFrequency };
}

export interface BuildWsdcCommunityInsightsOptions {
  nowYear?: number;
  minMedianSampleSize?: number;
  generatedAt?: string;
}

const TRANSITION_PAIRS: ReadonlyArray<readonly [MainDivisionCode, MainDivisionCode]> = [
  ['NEW', 'NOV'],
  ['NOV', 'INT'],
  ['INT', 'ADV'],
  ['ADV', 'ALS'],
  ['ALS', 'CHMP'],
];

const COHORT_DEFS: ReadonlyArray<{ key: string; startYear: number; endYear: number }> = [
  { key: '2012-2015', startYear: 2012, endYear: 2015 },
  { key: '2016-2019', startYear: 2016, endYear: 2019 },
  { key: '2020-2021', startYear: 2020, endYear: 2021 },
  { key: '2022-2023', startYear: 2022, endYear: 2023 },
  { key: '2024-2025', startYear: 2024, endYear: 2025 },
];

const MACRO_REGIONS: readonly WsdcGeoRegion[] = ['NA', 'EU', 'APAC', 'LATAM', 'OTHER'];
const US_SUB_REGIONS: ReadonlyArray<Exclude<UsSubRegion, ''>> = [
  'US_WEST',
  'US_EAST',
  'US_MIDWEST',
  'US_SOUTH',
];

interface RegionalDriverSample {
  months: number;
  finals: number;
  finalsPerYear: number;
  startYear: number;
  distinctEvents: number;
  distinctCountries: number;
  knownCountryFinals: number;
  awayCountryFinals: number;
  knownSubRegionFinals: number;
  awaySubRegionFinals: number;
  novicePoints: number[];
  top5Count: number;
  largeTierTop5Count: number;
  knownTop5Count: number;
}

interface RegionalAccumulator {
  active: number;
  novToInt: DurationSample[];
  toAdv: DurationSample[];
  toAls: DurationSample[];
  activeFinalsPerYear: number[];
  driverSamples: RegionalDriverSample[];
}

function buildRegionalDriverSample(
  sample: DurationSample,
  primaryRows: WsdcAnalyticsRow[],
  novStartIdx: number,
  intStartIdx: number,
  geo: { countryCode: string; region: WsdcGeoRegion; usRegion: UsSubRegion },
  events: Record<string, WsdcAnalyticsEventEntry>,
): RegionalDriverSample {
  const slice = primaryRows.slice(novStartIdx, intStartIdx + 1);
  const eventIds = new Set<number>();
  const countries = new Set<string>();
  let knownCountryFinals = 0;
  let awayCountryFinals = 0;
  let knownSubRegionFinals = 0;
  let awaySubRegionFinals = 0;

  for (let i = 0; i < slice.length; i++) {
    const evId = slice[i][1];
    eventIds.add(evId);
    const ev = events[String(evId)];
    if (!ev) continue;
    const [cc, , , usReg] = ev;
    if (cc) {
      countries.add(cc);
      if (geo.countryCode) {
        knownCountryFinals++;
        if (cc !== geo.countryCode) awayCountryFinals++;
      }
    }
    if (usReg && geo.usRegion) {
      knownSubRegionFinals++;
      if (usReg !== geo.usRegion) awaySubRegionFinals++;
    }
  }

  const novRows =
    intStartIdx > novStartIdx
      ? primaryRows.slice(novStartIdx, intStartIdx)
      : primaryRows.slice(novStartIdx, novStartIdx + 1);
  const novicePoints: number[] = [];
  let top5Count = 0;
  let largeTierTop5Count = 0;
  let knownTop5Count = 0;

  for (let i = 0; i < novRows.length; i++) {
    const r = novRows[i];
    const pts = Number(r[5]) || 0;
    if (pts > 0) novicePoints.push(pts);
    const isLarge = isLargeTierTop5Result(r[4], pts);
    if (isLarge !== null) {
      top5Count++;
      knownTop5Count++;
      if (isLarge) largeTierTop5Count++;
    }
  }

  return {
    months: sample.months,
    finals: sample.finals,
    finalsPerYear: sample.finalsPerYear,
    startYear: sample.startYear,
    distinctEvents: eventIds.size,
    distinctCountries: countries.size,
    knownCountryFinals,
    awayCountryFinals,
    knownSubRegionFinals,
    awaySubRegionFinals,
    novicePoints,
    top5Count,
    largeTierTop5Count,
    knownTop5Count,
  };
}

function summarizeCohortSlice(
  samples: RegionalDriverSample[],
  minK: number,
): RegionalCohortSlice | null {
  if (samples.length < minK) return null;
  const durations = samples.map((s) => s.months).sort((a, b) => a - b);
  const finals = samples.map((s) => s.finals).sort((a, b) => a - b);
  return {
    n: samples.length,
    medianMonths: round1(quantile(durations, 0.5)),
    medianFinals: round1(quantile(finals, 0.5)),
  };
}

function summarizeRegionalDrivers(
  samples: RegionalDriverSample[],
  activeFinalsPerYearValues: number[],
  includeSubRegionAway: boolean,
  minK: number,
): RegionalDrivers | null {
  if (samples.length < minK) return null;

  const fpy = samples.map((s) => s.finalsPerYear).sort((a, b) => a - b);
  let knownCountryFinals = 0;
  let awayCountryFinals = 0;
  let knownSubRegionFinals = 0;
  let awaySubRegionFinals = 0;
  let multiCountryDancers = 0;
  let distinctEventsSum = 0;
  let pandemicCohortCount = 0;
  const prePandemic: RegionalDriverSample[] = [];
  const postPandemic: RegionalDriverSample[] = [];
  const allNovPts: number[] = [];
  let totalNovFinals = 0;
  let totalTop5 = 0;
  let totalKnownTop5 = 0;
  let totalLargeTop5 = 0;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    knownCountryFinals += s.knownCountryFinals;
    awayCountryFinals += s.awayCountryFinals;
    knownSubRegionFinals += s.knownSubRegionFinals;
    awaySubRegionFinals += s.awaySubRegionFinals;
    if (s.distinctCountries >= 2) multiCountryDancers++;
    distinctEventsSum += s.distinctEvents;
    if (s.startYear >= 2016 && s.startYear <= 2021) pandemicCohortCount++;
    if (s.startYear >= 2012 && s.startYear <= 2015) prePandemic.push(s);
    if (s.startYear >= 2022 && s.startYear <= 2025) postPandemic.push(s);
    for (let j = 0; j < s.novicePoints.length; j++) {
      allNovPts.push(s.novicePoints[j]);
    }
    totalNovFinals += s.novicePoints.length;
    totalTop5 += s.top5Count;
    totalKnownTop5 += s.knownTop5Count;
    totalLargeTop5 += s.largeTierTop5Count;
  }

  allNovPts.sort((a, b) => a - b);
  const activeFpy =
    activeFinalsPerYearValues.length > 0 ? round2(mean(activeFinalsPerYearValues)) : 0;

  return {
    n: samples.length,
    medianFinalsPerYear: round2(quantile(fpy, 0.5)),
    meanFinalsPerYear: round2(mean(fpy)),
    activeFinalsPerActiveYear: activeFpy,
    awayCountryPct: pct(awayCountryFinals, knownCountryFinals),
    awaySubRegionPct:
      includeSubRegionAway && knownSubRegionFinals >= minK
        ? pct(awaySubRegionFinals, knownSubRegionFinals)
        : null,
    multiCountryDancersPct: pct(multiCountryDancers, samples.length),
    avgDistinctEventsNovToInt: round2(distinctEventsSum / samples.length),
    pandemicCohortSharePct: pct(pandemicCohortCount, samples.length),
    prePandemicNovToInt: summarizeCohortSlice(prePandemic, minK),
    postPandemicNovToInt: summarizeCohortSlice(postPandemic, minK),
    avgPointsPerNoviceFinal: allNovPts.length > 0 ? round2(mean(allNovPts)) : 0,
    medianPointsPerNoviceFinal: allNovPts.length > 0 ? round1(quantile(allNovPts, 0.5)) : 0,
    top5SharePct: pct(totalTop5, totalNovFinals),
    largeTierTop5SharePct:
      totalKnownTop5 >= minK ? pct(totalLargeTop5, totalKnownTop5) : null,
  };
}

function getOrCreateRegionalLists<K extends string>(
  map: Map<K, RegionalAccumulator>,
  key: K,
): RegionalAccumulator {
  let entry = map.get(key);
  if (!entry) {
    entry = {
      active: 0,
      novToInt: [],
      toAdv: [],
      toAls: [],
      activeFinalsPerYear: [],
      driverSamples: [],
    };
    map.set(key, entry);
  }
  return entry;
}

/**
 * Berechnet in einem einzigen linearen Pass über `snapshot.dancers` alle
 * k-anonymen (`k >= 15`) Community-Insights für `public/data/wsdc-community-insights.json`.
 */
export function buildWsdcCommunityInsights(
  snapshot: WsdcAnalyticsSnapshot,
  options: BuildWsdcCommunityInsightsOptions = {},
): WsdcCommunityInsightsPayload {
  const nowYear = options.nowYear ?? new Date().getUTCFullYear();
  const minK = Math.max(
    MIN_MEDIAN_SAMPLE_SIZE,
    options.minMedianSampleSize ?? MIN_MEDIAN_SAMPLE_SIZE,
  );
  const generatedAt = options.generatedAt ?? new Date().toISOString();
  const activeThresholdYear = nowYear - (ACTIVE_WINDOW_YEARS - 1);
  const minStartYmProg = DEFAULT_MIN_START_YEAR_PROGRESSION * 100 + 1;

  const currentStack = emptyDivisionStack();
  let totalDancers = 0;
  let activeDancersRecent = 0;
  let totalScoringFinals = 0;
  let noviceCountAll = 0;
  let noviceCountActive = 0;
  let leftCensoredExcluded = 0;

  // Yearly stack maps (2012..nowYear)
  const yearlyStart = 2012;
  const yearlyEnd = Math.max(yearlyStart, nowYear);
  const yearlyBuckets = new Map<
    number,
    {
      active: number;
      finals: number;
      byDivision: Record<MainDivisionCode, number>;
      dualRole: number;
    }
  >();
  for (let y = yearlyStart; y <= yearlyEnd; y++) {
    yearlyBuckets.set(y, {
      active: 0,
      finals: 0,
      byDivision: emptyDivisionStack(),
      dualRole: 0,
    });
  }

  // Novice progression collectors
  const novToIntAll: DurationSample[] = [];
  const novToIntByRole: { L: DurationSample[]; F: DurationSample[] } = { L: [], F: [] };
  const novToIntSingleRole: { L: DurationSample[]; F: DurationSample[] } = { L: [], F: [] };
  const dualNovToIntAll: { FtoL: DurationSample[]; LtoF: DurationSample[] } = { FtoL: [], LtoF: [] };
  const dualNovToIntAlreadyHigher: { FtoL: DurationSample[]; LtoF: DurationSample[] } = {
    FtoL: [],
    LtoF: [],
  };
  let dualFtoLStarters = 0;
  let dualLtoFStarters = 0;
  let dualFtoLAlreadyHigherStarters = 0;
  let dualLtoFAlreadyHigherStarters = 0;
  const novToIntByRegion = new Map<WsdcGeoRegion, DurationSample[]>();
  const novToIntByCohort = new Map<string, DurationSample[]>();
  const matureAll: MatureRecord[] = [];
  const matureByRole: { L: MatureRecord[]; F: MatureRecord[] } = { L: [], F: [] };

  // All division transitions
  const transitionSamples = new Map<string, DurationSample[]>();
  for (const [from, to] of TRANSITION_PAIRS) {
    transitionSamples.set(`${from}->${to}`, []);
  }

  // Cumulative progression for tier/frequency & regional splits
  const cumSamples: Record<'INT' | 'ADV' | 'ALS', DurationSample[]> = {
    INT: [],
    ADV: [],
    ALS: [],
  };

  const macroMap = new Map<WsdcGeoRegion, RegionalAccumulator>();
  const usMap = new Map<Exclude<UsSubRegion, ''>, RegionalAccumulator>();
  const countryMap = new Map<string, RegionalAccumulator & { region: WsdcGeoRegion }>();

  for (const dancer of Object.values(snapshot.dancers)) {
    totalDancers++;
    const isActiveRecent = dancer.ry >= activeThresholdYear;
    if (isActiveRecent) activeDancersRecent++;

    const reqDiv = normalizeMainDivision(dancer.req);
    if (reqDiv) {
      currentStack[reqDiv]++;
      if (reqDiv === 'NOV') {
        noviceCountAll++;
        if (isActiveRecent) noviceCountActive++;
      }
    }

    const rows = dancer.c;
    if (!Array.isArray(rows) || rows.length === 0) continue;
    totalScoringFinals += rows.length;

    const geo = inferHomeGeo(rows, snapshot.events);
    const macroEntry = getOrCreateRegionalLists(macroMap, geo.region);
    const usEntry = geo.usRegion ? getOrCreateRegionalLists(usMap, geo.usRegion) : null;
    let countryEntry = geo.countryCode ? countryMap.get(geo.countryCode) : undefined;
    if (geo.countryCode && !countryEntry) {
      countryEntry = {
        region: getRegionForCountryCode(geo.countryCode),
        active: 0,
        novToInt: [],
        toAdv: [],
        toAls: [],
        activeFinalsPerYear: [],
        driverSamples: [],
      };
      countryMap.set(geo.countryCode, countryEntry);
    }

    if (isActiveRecent) {
      macroEntry.active++;
      if (usEntry) usEntry.active++;
      if (countryEntry) countryEntry.active++;

      let recentFinals = 0;
      const recentYears = new Set<number>();
      for (let i = 0; i < rows.length; i++) {
        const ym = rows[i][0];
        if (ym <= 0) continue;
        const y = Math.floor(ym / 100);
        if (y >= activeThresholdYear && y <= nowYear) {
          recentFinals++;
          recentYears.add(y);
        }
      }
      if (recentFinals > 0 && recentYears.size > 0) {
        const fpyActive = recentFinals / recentYears.size;
        macroEntry.activeFinalsPerYear.push(fpyActive);
        if (usEntry) usEntry.activeFinalsPerYear.push(fpyActive);
        if (countryEntry) countryEntry.activeFinalsPerYear.push(fpyActive);
      }
    }

    // Track per-year activity (finals + active dancer + division-at-time + dual-role)
    const yearStats = new Map<number, { maxDiv: MainDivisionCode | null; roles: number }>();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const ym = r[0];
      if (ym <= 0) continue;
      const y = Math.floor(ym / 100);
      if (y < yearlyStart || y > yearlyEnd) continue;
      const yb = yearlyBuckets.get(y);
      if (yb) yb.finals++;

      const prev = yearStats.get(y) ?? { maxDiv: null, roles: 0 };
      prev.roles |= r[3] === 'F' ? 2 : 1;
      const dDiv = normalizeMainDivision(r[2]);
      if (dDiv && (!prev.maxDiv || DIV_RANK[dDiv] > DIV_RANK[prev.maxDiv])) {
        prev.maxDiv = dDiv;
      }
      yearStats.set(y, prev);
    }
    for (const [y, ys] of yearStats.entries()) {
      const yb = yearlyBuckets.get(y);
      if (!yb) continue;
      yb.active++;
      if (ys.maxDiv) yb.byDivision[ys.maxDiv]++;
      if (ys.roles === 3) yb.dualRole++;
    }

    // Filter primary & secondary role rows & sort chronologically ascending
    const secondaryRole = dancer.r === 'L' ? 'F' : 'L';
    const sortRowsAsc = (a: WsdcAnalyticsRow, b: WsdcAnalyticsRow) => {
      if (a[0] !== b[0]) return a[0] - b[0];
      const da = DIV_RANK[a[2]] ?? -1;
      const db = DIV_RANK[b[2]] ?? -1;
      return da - db;
    };
    const primaryRows = rows.filter((r) => r[3] === dancer.r && r[0] > 0).sort(sortRowsAsc);
    const secondaryRows = rows.filter((r) => r[3] === secondaryRole && r[0] > 0).sort(sortRowsAsc);
    const hasSecondaryPoints = secondaryRows.length > 0;

    if (primaryRows.length === 0) continue;

    // First index of each main division in primary role
    const firstIdx: Partial<Record<MainDivisionCode, number>> = {};
    for (let i = 0; i < primaryRows.length; i++) {
      const d = normalizeMainDivision(primaryRows[i][2]);
      if (d && firstIdx[d] === undefined) {
        firstIdx[d] = i;
      }
    }

    // Dual-role off-role Novice -> INT split (F->L vs L->F)
    if (hasSecondaryPoints) {
      const secFirstIdx: Partial<Record<MainDivisionCode, number>> = {};
      for (let i = 0; i < secondaryRows.length; i++) {
        const d = normalizeMainDivision(secondaryRows[i][2]);
        if (d && secFirstIdx[d] === undefined) {
          secFirstIdx[d] = i;
        }
      }
      const secNovIdx = secFirstIdx.NOV;
      const secIntIdx = secFirstIdx.INT;
      if (secNovIdx !== undefined && secondaryRows[secNovIdx][0] >= minStartYmProg) {
        const secNovYm = secondaryRows[secNovIdx][0];
        const primFirstHigherIdx = [firstIdx.INT, firstIdx.ADV, firstIdx.ALS, firstIdx.CHMP]
          .filter((idx): idx is number => idx !== undefined)
          .sort((a, b) => a - b)[0];
        const primAlreadyHigher =
          primFirstHigherIdx !== undefined && primaryRows[primFirstHigherIdx][0] <= secNovYm;
        const dirKey = dancer.r === 'F' ? 'FtoL' : 'LtoF';
        if (dirKey === 'FtoL') {
          dualFtoLStarters++;
          if (primAlreadyHigher) dualFtoLAlreadyHigherStarters++;
        } else {
          dualLtoFStarters++;
          if (primAlreadyHigher) dualLtoFAlreadyHigherStarters++;
        }
        if (secIntIdx !== undefined && secIntIdx >= secNovIdx) {
          const secSample = buildSample(secondaryRows, secNovIdx, secIntIdx);
          dualNovToIntAll[dirKey].push(secSample);
          if (primAlreadyHigher) {
            dualNovToIntAlreadyHigher[dirKey].push(secSample);
          }
        }
      }
    }

    const firstRow = primaryRows[0];
    const firstYm = firstRow[0];
    const firstMainDiv = normalizeMainDivision(firstRow[2]);
    if (firstYm < minStartYmProg) {
      leftCensoredExcluded++;
    }

    // Step-to-step transitions (for non-left-censored starts)
    if (firstYm >= minStartYmProg) {
      for (const [from, to] of TRANSITION_PAIRS) {
        const iFrom = firstIdx[from];
        const iTo = firstIdx[to];
        if (iFrom !== undefined && iTo !== undefined && iTo >= iFrom) {
          const sample = buildSample(primaryRows, iFrom, iTo);
          transitionSamples.get(`${from}->${to}`)!.push(sample);
        }
      }
    }

    // Novice -> INT progression & mature cohort outcomes (2015..2019)
    const novStartIdx = firstIdx.NOV;
    const intStartIdx = firstIdx.INT;
    if (novStartIdx !== undefined && primaryRows[novStartIdx][0] >= minStartYmProg) {
      const novStartYm = primaryRows[novStartIdx][0];
      const novStartYear = Math.floor(novStartYm / 100);

      if (intStartIdx !== undefined && intStartIdx >= novStartIdx) {
        const sample = buildSample(primaryRows, novStartIdx, intStartIdx);
        novToIntAll.push(sample);
        novToIntByRole[dancer.r].push(sample);
        if (!hasSecondaryPoints) {
          novToIntSingleRole[dancer.r].push(sample);
        }
        const regList = novToIntByRegion.get(geo.region) ?? [];
        regList.push(sample);
        novToIntByRegion.set(geo.region, regList);
        macroEntry.novToInt.push(sample);
        if (usEntry) usEntry.novToInt.push(sample);
        if (countryEntry) countryEntry.novToInt.push(sample);
        const driverSample = buildRegionalDriverSample(
          sample,
          primaryRows,
          novStartIdx,
          intStartIdx,
          geo,
          snapshot.events,
        );
        macroEntry.driverSamples.push(driverSample);
        if (usEntry) usEntry.driverSamples.push(driverSample);
        if (countryEntry) countryEntry.driverSamples.push(driverSample);
        cumSamples.INT.push(sample);

        for (const cDef of COHORT_DEFS) {
          if (novStartYear >= cDef.startYear && novStartYear <= cDef.endYear) {
            const list = novToIntByCohort.get(cDef.key) ?? [];
            list.push(sample);
            novToIntByCohort.set(cDef.key, list);
          }
        }
      }

      if (novStartYear >= 2015 && novStartYear <= 2019) {
        const graduated =
          intStartIdx !== undefined ||
          firstIdx.ADV !== undefined ||
          firstIdx.ALS !== undefined ||
          firstIdx.CHMP !== undefined;
        let rec: MatureRecord;
        if (graduated) {
          rec = { outcome: 'graduated', stoppedPoints: 0, stoppedFinals: 0 };
        } else if (isActiveRecent) {
          rec = { outcome: 'still_active', stoppedPoints: 0, stoppedFinals: 0 };
        } else {
          let novPts = 0;
          let novFin = 0;
          for (let i = 0; i < primaryRows.length; i++) {
            if (primaryRows[i][2] === 'NOV') {
              novPts += Number(primaryRows[i][5]) || 0;
              novFin++;
            }
          }
          rec = { outcome: 'stopped', stoppedPoints: novPts, stoppedFinals: novFin };
        }
        matureAll.push(rec);
        matureByRole[dancer.r].push(rec);
      }
    }

    // Cumulative first-point -> ADV / ALS (only dancers starting in NEW or NOV, >= 200801)
    if (firstYm >= minStartYmProg && (firstMainDiv === 'NEW' || firstMainDiv === 'NOV')) {
      const advIdx = firstIdx.ADV;
      if (advIdx !== undefined) {
        const sample = buildSample(primaryRows, 0, advIdx);
        cumSamples.ADV.push(sample);
        macroEntry.toAdv.push(sample);
        if (usEntry) usEntry.toAdv.push(sample);
        if (countryEntry) countryEntry.toAdv.push(sample);
      }
      const alsIdx = firstIdx.ALS;
      if (alsIdx !== undefined) {
        const sample = buildSample(primaryRows, 0, alsIdx);
        cumSamples.ALS.push(sample);
        macroEntry.toAls.push(sample);
        if (usEntry) usEntry.toAls.push(sample);
        if (countryEntry) countryEntry.toAls.push(sample);
      }
    }
  }

  // Assemble yearly stack (open honest counts — Every floor matters)
  const yearlyDivisionStack: YearlyDivisionStackPoint[] = [];
  for (let y = yearlyStart; y <= yearlyEnd; y++) {
    const yb = yearlyBuckets.get(y)!;
    if (yb.active <= 0) continue;
    const byDivision = emptyDivisionStack();
    for (const d of MAIN_DIVISIONS) {
      byDivision[d] = yb.byDivision[d];
    }
    const dualRoleCount = yb.dualRole;
    yearlyDivisionStack.push({
      year: y,
      activeDancers: yb.active,
      scoringFinals: yb.finals,
      byDivision,
      noviceSharePct: pct(byDivision.NOV, yb.active),
      dualRoleCount,
      dualRoleSharePct: pct(dualRoleCount, yb.active),
    });
  }

  const byRegion: RegionProgressionEntry[] = [];
  for (const reg of MACRO_REGIONS) {
    const stats = summarizeBucket(novToIntByRegion.get(reg) ?? [], minK);
    if (stats) byRegion.push({ key: reg, stats });
  }

  const byCohort: CohortProgressionEntry[] = [];
  for (const cDef of COHORT_DEFS) {
    const stats = summarizeBucket(novToIntByCohort.get(cDef.key) ?? [], minK);
    if (stats) {
      byCohort.push({
        key: cDef.key,
        startYear: cDef.startYear,
        endYear: cDef.endYear,
        stats,
      });
    }
  }

  const allDivisionTransitions: DivisionTransitionStat[] = [];
  for (const [from, to] of TRANSITION_PAIRS) {
    const stats = summarizeSimple(transitionSamples.get(`${from}->${to}`) ?? [], minK);
    if (stats) allDivisionTransitions.push({ from, to, ...stats });
  }

  const byMacroRegion: RegionalProgressionEntry[] = [];
  for (const reg of MACRO_REGIONS) {
    const entry = macroMap.get(reg);
    if (!entry || entry.active <= 0) continue;
    byMacroRegion.push({
      key: reg,
      activeDancers: entry.active,
      noviceToInt: summarizeSimple(entry.novToInt, minK),
      toAdv: summarizeSimple(entry.toAdv, minK),
      toAls: summarizeSimple(entry.toAls, minK),
      drivers: summarizeRegionalDrivers(
        entry.driverSamples,
        entry.activeFinalsPerYear,
        reg === 'NA',
        minK,
      ),
    });
  }

  const byUsSubRegion: UsSubRegionProgressionEntry[] = [];
  for (const sub of US_SUB_REGIONS) {
    const entry = usMap.get(sub);
    if (!entry || entry.active <= 0) continue;
    byUsSubRegion.push({
      key: sub,
      activeDancers: entry.active,
      noviceToInt: summarizeSimple(entry.novToInt, minK),
      toAdv: summarizeSimple(entry.toAdv, minK),
      toAls: summarizeSimple(entry.toAls, minK),
      drivers: summarizeRegionalDrivers(
        entry.driverSamples,
        entry.activeFinalsPerYear,
        true,
        minK,
      ),
    });
  }

  const byCountry: CountryProgressionEntry[] = [];
  for (const [countryCode, entry] of countryMap.entries()) {
    if (entry.active <= 0) continue;
    byCountry.push({
      countryCode,
      region: entry.region,
      activeDancers: entry.active,
      noviceToInt: summarizeSimple(entry.novToInt, minK),
      toAdv: summarizeSimple(entry.toAdv, minK),
      toAls: summarizeSimple(entry.toAls, minK),
      drivers: summarizeRegionalDrivers(
        entry.driverSamples,
        entry.activeFinalsPerYear,
        countryCode === 'US',
        minK,
      ),
    });
  }
  byCountry.sort((a, b) => b.activeDancers - a.activeDancers || a.countryCode.localeCompare(b.countryCode));

  const eventSizeAndFrequency: MilestoneTierAndFrequency[] = [
    buildTierAndFrequencyStats('INT', cumSamples.INT, DEFAULT_MIN_START_YEAR_TIERS, minK),
    buildTierAndFrequencyStats('ADV', cumSamples.ADV, DEFAULT_MIN_START_YEAR_TIERS, minK),
    buildTierAndFrequencyStats('ALS', cumSamples.ALS, DEFAULT_MIN_START_YEAR_TIERS, minK),
  ];

  const payload: WsdcCommunityInsightsPayload = {
    version: 1,
    generatedAt,
    snapshotGeneratedAt: snapshot.generatedAt,
    minMedianSampleSize: minK,
    overview: {
      totalDancers,
      activeDancersRecent,
      totalScoringFinals,
      totalEvents: Object.keys(snapshot.events).length,
      noviceCountAll,
      noviceShareAllPct: pct(noviceCountAll, totalDancers),
      noviceCountActive,
      noviceShareActivePct: pct(noviceCountActive, activeDancersRecent),
      currentDivisionStack: currentStack,
    },
    yearlyDivisionStack,
    noviceProgression: {
      overall: summarizeBucket(novToIntAll, minK),
      byRole: {
        leader: summarizeBucket(novToIntByRole.L, minK),
        follower: summarizeBucket(novToIntByRole.F, minK),
      },
      byRegion,
      byCohort,
      matureCohortOutcomes: {
        startYearMin: 2015,
        startYearMax: 2019,
        overall: summarizeMatureCohort(matureAll, minK),
        leader: summarizeMatureCohort(matureByRole.L, minK),
        follower: summarizeMatureCohort(matureByRole.F, minK),
      },
    },
    allDivisionTransitions,
    regionalAllStarAndProgression: {
      byMacroRegion,
      byUsSubRegion,
      byCountry,
    },
    eventSizeAndFrequency,
    dualRoleNoviceSplit: {
      fToLAll: summarizeBucket(dualNovToIntAll.FtoL, minK),
      lToFAll: summarizeBucket(dualNovToIntAll.LtoF, minK),
      fToLAlreadyHigher: summarizeBucket(dualNovToIntAlreadyHigher.FtoL, minK),
      lToFAlreadyHigher: summarizeBucket(dualNovToIntAlreadyHigher.LtoF, minK),
      singleRoleLeader: summarizeBucket(novToIntSingleRole.L, minK),
      singleRoleFollower: summarizeBucket(novToIntSingleRole.F, minK),
      counts: {
        fToLStarters: dualFtoLStarters,
        lToFStarters: dualLtoFStarters,
        fToLAlreadyHigherStarters: dualFtoLAlreadyHigherStarters,
        lToFAlreadyHigherStarters: dualLtoFAlreadyHigherStarters,
      },
    },
    methodology: {
      leftCensoredExcluded,
      minStartYearForProgression: DEFAULT_MIN_START_YEAR_PROGRESSION,
      minStartYearForTiers: DEFAULT_MIN_START_YEAR_TIERS,
      activeWindowYears: ACTIVE_WINDOW_YEARS,
      caveats: [
        'Only scoring Jack & Jill finals are recorded in the WSDC registry; non-final prelim entries are not included.',
        'Dancer country and US sub-region are approximated from the most frequent event location where points were earned.',
        'Event tier (1–5) is inferred from placement and points awarded under standard WSDC J&J rules.',
        'Dancer and country counts are shown openly (Every floor matters); median timelines and breakdowns require at least 10 dancers per group for statistical reliability.',
      ],
    },
  };

  assertInsightsPrivacyAndSampleFloor(payload, minK);
  return payload;
}

/**
 * Harter Laufzeit-Check für öffentliche Insights-JSONs:
 * - Prüft, dass keine Roh-/ID-/Namens-Schlüssel enthalten sind.
 * - Prüft rekursiv, dass jede veröffentlichte Median-/Verteilungsgruppe mit Feld `n > 0`
 *   mindestens `minSampleSize` (Standard: 10) groß ist.
 */
export function assertInsightsPrivacyAndSampleFloor(
  payload: WsdcCommunityInsightsPayload,
  minSampleSize = MIN_MEDIAN_SAMPLE_SIZE,
): void {
  const minN = Math.max(MIN_MEDIAN_SAMPLE_SIZE, minSampleSize);

  function walk(node: unknown, pathLabel: string): void {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) walk(node[i], `${pathLabel}[${i}]`);
      return;
    }
    const obj = node as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      if (FORBIDDEN_OUTPUT_KEYS.has(key)) {
        throw new Error(
          `WSDC-Insights-Privacy-Fehler: Verbotener Schlüssel "${key}" unter ${pathLabel}.`,
        );
      }
      if (key === 'n' && typeof obj[key] === 'number' && obj[key] > 0 && obj[key] < minN) {
        throw new Error(
          `WSDC-Insights-Sample-Floor-Fehler: Gruppe unter ${pathLabel} hat n=${obj[key]} (< ${minN}).`,
        );
      }
      walk(obj[key], `${pathLabel}.${key}`);
    }
  }

  walk(payload, 'insights');
}
