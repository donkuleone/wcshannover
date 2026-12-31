/**
 * Pure, deterministic analytics engine for WSDC Data Story #1 (`WSDC-E9`):
 * "How Long Does It Take WCS Pros to Reach All-Star?"
 *
 * Computes all cumulative milestone statistics, step-to-step transitions,
 * Covid-19 pandemic dip & cohort split, 2023 rule-change ADV-point comparison,
 * Leader vs. Follower parity, and dual-role share directly from
 * `public/data/pro-wsdc-history.json` (100% Static-First, 0 D1 reads, 0 API calls).
 *
 * Erasable TypeScript only (no enums / parameter properties) so Node 22, Vite,
 * and Vitest can import this module identically.
 */

import type { PublicLocale } from './i18n.ts';
import type { WsdcHistoryPayload, WsdcHistoryRow, WsdcMainDivisionCode } from './wsdcPoints.ts';

export const WSDC_MAIN_DIVISIONS: readonly WsdcMainDivisionCode[] = [
  'NEW',
  'NOV',
  'INT',
  'ADV',
  'ALS',
  'CHMP',
];

const DIV_RANK: Record<string, number> = {
  NEW: 0,
  NOV: 1,
  INT: 2,
  ADV: 3,
  ALS: 4,
  CHMP: 5,
};

const YM_REGEX = /^\d{4}-\d{2}$/;

export interface WsdcMilestoneStat {
  target: 'INT' | 'ADV' | 'ALS' | 'CHMP';
  n: number;
  medianMonths: number;
  q25Months: number;
  q75Months: number;
  meanMonths: number;
  medianFinalsBefore: number;
  minStartYear: number | null;
}

export interface WsdcStepStat {
  from: WsdcMainDivisionCode;
  to: WsdcMainDivisionCode;
  n: number;
  medianMonths: number;
  q25Months: number;
  q75Months: number;
}

export interface WsdcYearlyActivityPoint {
  year: number;
  finals: number;
  points: number;
  activePros: number;
  isPandemicYear: boolean;
}

export interface WsdcCohortSummary {
  n: number;
  medianMonths: number;
  q25Months: number;
  q75Months: number;
}

export interface WsdcRuleChangeBucket {
  n: number;
  medianPts: number;
}

export interface WsdcRoleStat {
  n: number;
  medianMonths: number;
}

export interface WsdcProgressionInsights {
  generatedAt: string;
  totalPros: number;
  totalEvents: number;
  totalScoringFinals: number;
  byHighestDivision: {
    CHMP: number;
    ALS: number;
    ADV: number;
    other: number;
  };
  leftCensoredExcluded: number;
  legacyChmpBeforeAlsExcluded: number;
  dualRole: {
    withSecondaryPoints: number;
    pctWithSecondaryPoints: number;
    secondaryAdvPlus: number;
    pctSecondaryAdvPlus: number;
  };
  milestones: WsdcMilestoneStat[];
  steps: WsdcStepStat[];
  yearlyActivity: WsdcYearlyActivityPoint[];
  pandemicDrop2020Pct: number;
  pandemicDrop2021Pct: number;
  peakYear: {
    year: number;
    finals: number;
    vs2019Pct: number;
  };
  covidImpact: {
    preCovid: WsdcCohortSummary;
    spannedCovid: WsdcCohortSummary;
    postCovidCount: number;
    deltaMonths: number;
  };
  ruleChange2023: {
    oldThreshold: number;
    newThreshold: number;
    effectiveYear: number;
    fullEffectCutoffYm: string;
    all: WsdcRuleChangeBucket;
    pre2024: WsdcRuleChangeBucket;
    post2024: WsdcRuleChangeBucket;
  };
  roleComparison: {
    adv: {
      leader: WsdcRoleStat;
      follower: WsdcRoleStat;
    };
    als: {
      leader: WsdcRoleStat;
      follower: WsdcRoleStat;
    };
  };
}

interface CumulativeSample {
  diffMonths: number;
  finalsBefore: number;
  primaryRole: 'L' | 'F';
  startYm: string;
  targetYm: string;
  advPtsAtAls: number;
}

function isMainDivision(div: string): div is WsdcMainDivisionCode {
  return Object.prototype.hasOwnProperty.call(DIV_RANK, div);
}

function ymToMonths(ym: string): number {
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  return year * 12 + (month - 1);
}

/**
 * Linear-interpolated percentile (matching standard NumPy/Python linear method).
 * Returns 0 for an empty list.
 */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];
  const clampedP = Math.max(0, Math.min(1, p));
  const k = (sorted.length - 1) * clampedP;
  const f = Math.floor(k);
  const c = Math.min(f + 1, sorted.length - 1);
  return sorted[f] + (sorted[c] - sorted[f]) * (k - f);
}

function arithmeticMean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

function roleScore(rows: readonly WsdcHistoryRow[]): { maxRank: number; pts: number } {
  if (rows.length === 0) return { maxRank: -1, pts: 0 };
  let maxRank = -1;
  let pts = 0;
  for (const r of rows) {
    const rank = DIV_RANK[r[2]];
    if (rank > maxRank) maxRank = rank;
    pts += r[5];
  }
  return { maxRank, pts };
}

function compareRoleScores(
  a: { maxRank: number; pts: number },
  b: { maxRank: number; pts: number },
): number {
  if (a.maxRank !== b.maxRank) return a.maxRank - b.maxRank;
  return a.pts - b.pts;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function summarizeCohort(values: readonly number[]): WsdcCohortSummary {
  return {
    n: values.length,
    medianMonths: percentile(values, 0.5),
    q25Months: percentile(values, 0.25),
    q75Months: percentile(values, 0.75),
  };
}

const STEP_PAIRS: ReadonlyArray<[WsdcMainDivisionCode, WsdcMainDivisionCode]> = [
  ['NEW', 'NOV'],
  ['NOV', 'INT'],
  ['INT', 'ADV'],
  ['ADV', 'ALS'],
  ['ALS', 'CHMP'],
];

const MILESTONE_TARGETS: ReadonlyArray<'INT' | 'ADV' | 'ALS' | 'CHMP'> = [
  'INT',
  'ADV',
  'ALS',
  'CHMP',
];

export function computeWsdcProgressionInsights(
  payload: WsdcHistoryPayload,
): WsdcProgressionInsights {
  const proEntries = Object.entries(payload?.pros ?? {});
  const totalPros = proEntries.length;
  const totalEvents = Object.keys(payload?.events ?? {}).length;

  let totalScoringFinals = 0;
  let leftCensoredExcluded = 0;
  let legacyChmpBeforeAlsExcluded = 0;
  let withSecondaryPoints = 0;
  let secondaryAdvPlus = 0;

  const byHighestDivision = {
    CHMP: 0,
    ALS: 0,
    ADV: 0,
    other: 0,
  };

  const yearlyMap = new Map<number, { finals: number; points: number; pros: Set<string> }>();
  const cumSamples: Record<'INT' | 'ADV' | 'ALS' | 'CHMP', CumulativeSample[]> = {
    INT: [],
    ADV: [],
    ALS: [],
    CHMP: [],
  };
  const stepSamples: Record<string, number[]> = {
    'NEW->NOV': [],
    'NOV->INT': [],
    'INT->ADV': [],
    'ADV->ALS': [],
    'ALS->CHMP': [],
  };

  for (const [slug, entry] of proEntries) {
    const validRows = (entry?.rows ?? []).filter(
      (r): r is WsdcHistoryRow =>
        Array.isArray(r) &&
        typeof r[0] === 'string' &&
        YM_REGEX.test(r[0]) &&
        typeof r[5] === 'number' &&
        r[5] > 0,
    );

    totalScoringFinals += validRows.length;

    for (const r of validRows) {
      const year = Number(r[0].slice(0, 4));
      let bucket = yearlyMap.get(year);
      if (!bucket) {
        bucket = { finals: 0, points: 0, pros: new Set<string>() };
        yearlyMap.set(year, bucket);
      }
      bucket.finals += 1;
      bucket.points += r[5];
      bucket.pros.add(slug);
    }

    const byRoleMain: Record<'L' | 'F', WsdcHistoryRow[]> = { L: [], F: [] };
    for (const r of validRows) {
      if ((r[3] === 'L' || r[3] === 'F') && isMainDivision(r[2])) {
        byRoleMain[r[3]].push(r);
      }
    }

    const leaderScore = roleScore(byRoleMain.L);
    const followerScore = roleScore(byRoleMain.F);
    const primaryRole: 'L' | 'F' = compareRoleScores(leaderScore, followerScore) >= 0 ? 'L' : 'F';
    const secondaryRole: 'L' | 'F' = primaryRole === 'L' ? 'F' : 'L';

    const primRows = [...byRoleMain[primaryRole]].sort((a, b) => a[0].localeCompare(b[0]));
    const secRows = byRoleMain[secondaryRole];

    if (secRows.length > 0) {
      withSecondaryPoints += 1;
      let maxSecRank = -1;
      for (const r of secRows) {
        const rank = DIV_RANK[r[2]];
        if (rank > maxSecRank) maxSecRank = rank;
      }
      if (maxSecRank >= DIV_RANK.ADV) {
        secondaryAdvPlus += 1;
      }
    }

    if (primRows.length === 0) continue;

    let highestRank = -1;
    for (const r of primRows) {
      const rank = DIV_RANK[r[2]];
      if (rank > highestRank) highestRank = rank;
    }
    const highestDiv = WSDC_MAIN_DIVISIONS[highestRank];
    if (highestDiv === 'CHMP') byHighestDivision.CHMP += 1;
    else if (highestDiv === 'ALS') byHighestDivision.ALS += 1;
    else if (highestDiv === 'ADV') byHighestDivision.ADV += 1;
    else byHighestDivision.other += 1;

    const firstYm: Partial<Record<WsdcMainDivisionCode, string>> = {};
    for (const r of primRows) {
      const div = r[2] as WsdcMainDivisionCode;
      if (!firstYm[div] || r[0] < firstYm[div]!) {
        firstYm[div] = r[0];
      }
    }

    let firstInvOrChmp: string | null = null;
    for (const r of validRows) {
      if (r[3] !== primaryRole) continue;
      if (r[2] === 'CHMP' || r[2] === 'INV') {
        if (!firstInvOrChmp || r[0] < firstInvOrChmp) {
          firstInvOrChmp = r[0];
        }
      }
    }
    const isLegacyChmpBeforeAls = Boolean(
      firstInvOrChmp && firstYm.ALS && firstInvOrChmp < firstYm.ALS,
    );
    if (isLegacyChmpBeforeAls) {
      legacyChmpBeforeAlsExcluded += 1;
    }

    const firstDiv = primRows[0][2];
    if (firstDiv !== 'NEW' && firstDiv !== 'NOV') {
      leftCensoredExcluded += 1;
    } else {
      const startYm = primRows[0][0];
      const startM = ymToMonths(startYm);
      const startYear = Number(startYm.slice(0, 4));

      for (const target of MILESTONE_TARGETS) {
        const targetYm = firstYm[target];
        if (!targetYm) continue;
        if (target !== 'INT' && startYear < 2008) continue;
        if (target === 'ALS' && isLegacyChmpBeforeAls) continue;

        const diffMonths = ymToMonths(targetYm) - startM;
        if (diffMonths < 0) continue;

        const targetRank = DIV_RANK[target];
        let finalsBefore = 0;
        let advPtsAtAls = 0;
        for (const r of primRows) {
          if (r[0] < targetYm || (r[0] === targetYm && DIV_RANK[r[2]] < targetRank)) {
            finalsBefore += 1;
          }
          if (target === 'ALS' && r[2] === 'ADV' && r[0] <= targetYm) {
            advPtsAtAls += r[5];
          }
        }

        cumSamples[target].push({
          diffMonths,
          finalsBefore,
          primaryRole,
          startYm,
          targetYm,
          advPtsAtAls,
        });
      }
    }

    for (const [fromDiv, toDiv] of STEP_PAIRS) {
      const fromYm = firstYm[fromDiv];
      const toYm = firstYm[toDiv];
      if (!fromYm || !toYm) continue;
      if (toDiv === 'ALS' && isLegacyChmpBeforeAls) continue;
      if (Number(fromYm.slice(0, 4)) < 2008) continue;
      const diff = ymToMonths(toYm) - ymToMonths(fromYm);
      if (diff >= 0) {
        stepSamples[`${fromDiv}->${toDiv}`].push(diff);
      }
    }
  }

  const allYears = [...yearlyMap.keys()].sort((a, b) => a - b);
  const maxYear = allYears.length > 0 ? allYears[allYears.length - 1] : 2026;
  const minChartYear = Math.min(2014, maxYear);
  const yearlyActivity: WsdcYearlyActivityPoint[] = [];
  for (let year = minChartYear; year <= maxYear; year += 1) {
    const bucket = yearlyMap.get(year);
    yearlyActivity.push({
      year,
      finals: bucket?.finals ?? 0,
      points: bucket?.points ?? 0,
      activePros: bucket?.pros.size ?? 0,
      isPandemicYear: year === 2020 || year === 2021,
    });
  }

  const finals2019 = yearlyMap.get(2019)?.finals ?? 0;
  const finals2020 = yearlyMap.get(2020)?.finals ?? 0;
  const finals2021 = yearlyMap.get(2021)?.finals ?? 0;
  const pandemicDrop2020Pct =
    finals2019 > 0 ? Math.round(((finals2020 - finals2019) / finals2019) * 100) : 0;
  const pandemicDrop2021Pct =
    finals2019 > 0 ? Math.round(((finals2021 - finals2019) / finals2019) * 100) : 0;

  let peakYear = { year: maxYear, finals: 0, vs2019Pct: 0 };
  for (const point of yearlyActivity) {
    if (point.finals > peakYear.finals) {
      peakYear = {
        year: point.year,
        finals: point.finals,
        vs2019Pct: finals2019 > 0 ? Math.round(((point.finals - finals2019) / finals2019) * 100) : 0,
      };
    }
  }

  const milestones: WsdcMilestoneStat[] = MILESTONE_TARGETS.map((target) => {
    const samples = cumSamples[target];
    const months = samples.map((s) => s.diffMonths);
    const finals = samples.map((s) => s.finalsBefore);
    return {
      target,
      n: samples.length,
      medianMonths: percentile(months, 0.5),
      q25Months: percentile(months, 0.25),
      q75Months: percentile(months, 0.75),
      meanMonths: arithmeticMean(months),
      medianFinalsBefore: Math.round(percentile(finals, 0.5)),
      minStartYear: target === 'INT' ? null : 2008,
    };
  });

  const steps: WsdcStepStat[] = STEP_PAIRS.map(([from, to]) => {
    const months = stepSamples[`${from}->${to}`];
    return {
      from,
      to,
      n: months.length,
      medianMonths: percentile(months, 0.5),
      q25Months: percentile(months, 0.25),
      q75Months: percentile(months, 0.75),
    };
  });

  const alsSamples = cumSamples.ALS;
  const preCovidVals = alsSamples.filter((s) => s.targetYm <= '2020-03').map((s) => s.diffMonths);
  const spannedCovidVals = alsSamples
    .filter((s) => s.startYm < '2020-03' && s.targetYm >= '2021-07')
    .map((s) => s.diffMonths);
  const postCovidCount = alsSamples.filter((s) => s.startYm >= '2021-07').length;

  const preCovid = summarizeCohort(preCovidVals);
  const spannedCovid = summarizeCohort(spannedCovidVals);

  const advPtsAll = alsSamples.filter((s) => s.advPtsAtAls > 0);
  // 2023 was a grandfathering transition year (dancers with pre-2023 ADV points could still
  // advance under 60); full 60+ enforcement shows cleanly from 2024-01 onward.
  const advPtsPre2024 = advPtsAll.filter((s) => s.targetYm < '2024-01');
  const advPtsPost2024 = advPtsAll.filter((s) => s.targetYm >= '2024-01');

  const advLeader = cumSamples.ADV.filter((s) => s.primaryRole === 'L').map((s) => s.diffMonths);
  const advFollower = cumSamples.ADV.filter((s) => s.primaryRole === 'F').map((s) => s.diffMonths);
  const alsLeader = cumSamples.ALS.filter((s) => s.primaryRole === 'L').map((s) => s.diffMonths);
  const alsFollower = cumSamples.ALS.filter((s) => s.primaryRole === 'F').map((s) => s.diffMonths);

  return {
    generatedAt: payload?.generatedAt || '',
    totalPros,
    totalEvents,
    totalScoringFinals,
    byHighestDivision,
    leftCensoredExcluded,
    legacyChmpBeforeAlsExcluded,
    dualRole: {
      withSecondaryPoints,
      pctWithSecondaryPoints: totalPros > 0 ? round1((withSecondaryPoints / totalPros) * 100) : 0,
      secondaryAdvPlus,
      pctSecondaryAdvPlus: totalPros > 0 ? round1((secondaryAdvPlus / totalPros) * 100) : 0,
    },
    milestones,
    steps,
    yearlyActivity,
    pandemicDrop2020Pct,
    pandemicDrop2021Pct,
    peakYear,
    covidImpact: {
      preCovid,
      spannedCovid,
      postCovidCount,
      deltaMonths: spannedCovid.medianMonths - preCovid.medianMonths,
    },
    ruleChange2023: {
      oldThreshold: 45,
      newThreshold: 60,
      effectiveYear: 2023,
      fullEffectCutoffYm: '2024-01',
      all: {
        n: advPtsAll.length,
        medianPts: Math.round(percentile(advPtsAll.map((s) => s.advPtsAtAls), 0.5)),
      },
      pre2024: {
        n: advPtsPre2024.length,
        medianPts: Math.round(percentile(advPtsPre2024.map((s) => s.advPtsAtAls), 0.5)),
      },
      post2024: {
        n: advPtsPost2024.length,
        medianPts: Math.round(percentile(advPtsPost2024.map((s) => s.advPtsAtAls), 0.5)),
      },
    },
    roleComparison: {
      adv: {
        leader: { n: advLeader.length, medianMonths: percentile(advLeader, 0.5) },
        follower: { n: advFollower.length, medianMonths: percentile(advFollower, 0.5) },
      },
      als: {
        leader: { n: alsLeader.length, medianMonths: percentile(alsLeader, 0.5) },
        follower: { n: alsFollower.length, medianMonths: percentile(alsFollower, 0.5) },
      },
    },
  };
}

/**
 * Formats a duration in months as a decimal number of years with locale-appropriate decimal separator.
 * EN uses '.', DE/FR/PL use ','.
 */
export function formatYearsDecimal(months: number, locale: PublicLocale, digits = 1): string {
  const num = (months / 12).toFixed(digits);
  return locale === 'en' ? num : num.replace('.', ',');
}

export function formatDurationYears(months: number, locale: PublicLocale, digits = 1): string {
  const val = formatYearsDecimal(months, locale, digits);
  if (locale === 'de') return `${val} J.`;
  if (locale === 'fr') return `${val} ans`;
  if (locale === 'pl') return `${val} lat`;
  return `${val} yrs`;
}

export function formatDurationMonths(months: number, locale: PublicLocale): string {
  const rounded = Math.round(months);
  if (locale === 'de') return `${rounded} Mon.`;
  if (locale === 'fr') return `${rounded} mois`;
  if (locale === 'pl') return `${rounded} mies.`;
  return `${rounded} mo`;
}

export function formatInteger(value: number, locale: PublicLocale): string {
  if (locale === 'de') return value.toLocaleString('de-DE');
  if (locale === 'fr') return value.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');
  if (locale === 'pl') return value.toLocaleString('pl-PL').replace(/\u202f|\u00a0/g, ' ');
  return value.toLocaleString('en-US');
}

export function formatIsoDateShort(iso: string, locale: PublicLocale): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!match) return iso;
  const [, y, m, d] = match;
  if (locale === 'en') return `${y}-${m}-${d}`;
  return `${d}.${m}.${y}`;
}
