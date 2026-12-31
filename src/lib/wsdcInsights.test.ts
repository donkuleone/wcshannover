import { describe, expect, it } from 'vitest';
import proWsdcHistoryJson from '../../public/data/pro-wsdc-history.json';
import {
  computeWsdcProgressionInsights,
  formatDurationMonths,
  formatDurationYears,
  formatIsoDateShort,
  formatYearsDecimal,
  percentile,
} from './wsdcInsights.ts';
import {
  INSIGHTS_SEO_META,
  buildInsightsHubJsonLd,
  buildInsightsHubStaticHtml,
  buildWsdcProgressionJsonLd,
  buildWsdcProgressionStaticHtml,
} from './insightsSsg.ts';
import type { WsdcHistoryPayload } from './wsdcPoints.ts';

function buildSyntheticPayload(): WsdcHistoryPayload {
  return {
    generatedAt: '2026-12-30T09:00:00.000Z',
    events: {
      '1': ['Event One', 'Berlin, DE'],
      '2': ['Event Two', 'Paris, FR'],
    },
    pros: {
      // Standard pre-Covid pro (Leader primary, also has secondary ADV points)
      'pre-covid-leader': {
        id: 1,
        rows: [
          ['2015-01', 1, 'NOV', 'L', '1', 10],
          ['2015-06', 1, 'NOV', 'L', '2', 8],
          ['2016-01', 1, 'INT', 'L', '1', 15],
          ['2016-06', 1, 'INT', 'L', '2', 15],
          ['2017-01', 1, 'ADV', 'L', '1', 25],
          ['2017-08', 1, 'ADV', 'L', '1', 23],
          ['2018-07', 1, 'ALS', 'L', '3', 10],
          ['2019-07', 1, 'ALS', 'L', '2', 15],
          ['2020-02', 1, 'ALS', 'L', '1', 20],
          ['2021-05', 1, 'ALS', 'L', '1', 20],
          // Secondary role (Follower) at ADV
          ['2019-05', 2, 'ADV', 'F', '4', 5],
        ],
      },
      // Spanned-Covid pro (Follower primary, post-2023/2024+ ADV->ALS rule change 60 pts)
      'spanned-covid-follower': {
        id: 2,
        rows: [
          ['2016-01', 1, 'NEW', 'F', '1', 1],
          ['2016-08', 1, 'NOV', 'F', '1', 16],
          ['2017-06', 1, 'INT', 'F', '1', 30],
          ['2018-06', 1, 'ADV', 'F', '1', 30],
          ['2019-06', 1, 'ADV', 'F', '1', 30],
          ['2024-06', 1, 'ALS', 'F', '3', 10],
          ['2026-06', 1, 'CHMP', 'F', '2', 10],
        ],
      },
      // Left-censored pro (first recorded point in INT — excluded from cumulative milestones)
      'left-censored': {
        id: 3,
        rows: [
          ['2017-01', 1, 'INT', 'L', '1', 10],
          ['2018-01', 1, 'ADV', 'L', '1', 20],
          ['2019-01', 1, 'ALS', 'L', '1', 15],
        ],
      },
      // Pre-2008 starter (included for INT, excluded from ADV/ALS/CHMP cumulative & step-to-step from<2008)
      'pre-2008-starter': {
        id: 4,
        rows: [
          ['2005-01', 1, 'NOV', 'F', '1', 10],
          ['2006-07', 1, 'INT', 'F', '1', 15],
          ['2007-07', 1, 'ADV', 'F', '1', 20],
          ['2009-07', 1, 'ALS', 'F', '1', 10],
        ],
      },
      // Legacy legend with CHMP/INV before first ALS (excluded from ALS & ADV->ALS)
      'legacy-legend': {
        id: 5,
        rows: [
          ['2010-01', 1, 'NOV', 'L', '1', 10],
          ['2011-01', 1, 'INT', 'L', '1', 15],
          ['2012-01', 1, 'ADV', 'L', '1', 20],
          ['2013-01', 1, 'INV', 'L', '2', 10],
          ['2015-01', 1, 'ALS', 'L', '1', 5],
        ],
      },
      // Non-scoring / malformed row should be ignored
      'zero-pt-only': {
        id: 6,
        rows: [['2020-01', 1, 'NOV', 'L', 'F', 0]],
      },
    },
  };
}

describe('wsdcInsights', () => {
  it('computes linear-interpolated percentiles safely', () => {
    expect(percentile([], 0.5)).toBe(0);
    expect(percentile([42], 0.5)).toBe(42);
    expect(percentile([10, 20, 30, 40], 0.5)).toBe(25);
    expect(percentile([10, 20, 30, 40], 0.25)).toBe(17.5);
    expect(percentile([10, 20, 30, 40], 0.75)).toBe(32.5);
  });

  it('handles left-censoring, pre-2008 filtering, legacy CHMP/INV, dual-role, Covid split, and 2023 rule change', () => {
    const insights = computeWsdcProgressionInsights(buildSyntheticPayload());

    expect(insights.totalPros).toBe(6);
    expect(insights.totalEvents).toBe(2);
    // 11 + 7 + 3 + 4 + 5 + 0 = 30 scoring finals
    expect(insights.totalScoringFinals).toBe(30);
    expect(insights.leftCensoredExcluded).toBe(1);
    expect(insights.legacyChmpBeforeAlsExcluded).toBe(1);

    // Dual-role: only pre-covid-leader has secondary main-div points (ADV)
    expect(insights.dualRole.withSecondaryPoints).toBe(1);
    expect(insights.dualRole.secondaryAdvPlus).toBe(1);
    expect(insights.dualRole.pctWithSecondaryPoints).toBeCloseTo(16.7, 1);

    // Cumulative INT includes pre-2008-starter (4 pros: pre-covid 12m, spanned 17m, pre-2008 18m, legacy 12m)
    const intM = insights.milestones.find((m) => m.target === 'INT')!;
    expect(intM.n).toBe(4);
    expect(intM.minStartYear).toBeNull();
    expect(intM.medianMonths).toBe(14.5);

    // Cumulative ADV excludes pre-2008-starter & left-censored (3 pros: 24m, 29m, 24m)
    const advM = insights.milestones.find((m) => m.target === 'ADV')!;
    expect(advM.n).toBe(3);
    expect(advM.minStartYear).toBe(2008);
    expect(advM.medianMonths).toBe(24);

    // Cumulative ALS excludes pre-2008, left-censored, AND legacy-legend (2 pros: pre-covid 42m, spanned 101m)
    const alsM = insights.milestones.find((m) => m.target === 'ALS')!;
    expect(alsM.n).toBe(2);
    expect(alsM.medianMonths).toBe(71.5);

    // Covid split
    expect(insights.covidImpact.preCovid.n).toBe(1);
    expect(insights.covidImpact.preCovid.medianMonths).toBe(42);
    expect(insights.covidImpact.spannedCovid.n).toBe(1);
    expect(insights.covidImpact.spannedCovid.medianMonths).toBe(101);
    expect(insights.covidImpact.deltaMonths).toBe(59);

    // 2023 rule change ADV pts at ALS (full effect from 2024-01 onward)
    expect(insights.ruleChange2023.effectiveYear).toBe(2023);
    expect(insights.ruleChange2023.fullEffectCutoffYm).toBe('2024-01');
    expect(insights.ruleChange2023.pre2024).toEqual({ n: 1, medianPts: 48 });
    expect(insights.ruleChange2023.post2024).toEqual({ n: 1, medianPts: 60 });
    expect(insights.ruleChange2023.all).toEqual({ n: 2, medianPts: 54 });

    // Role parity
    expect(insights.roleComparison.adv.leader.n).toBe(2);
    expect(insights.roleComparison.adv.follower.n).toBe(1);
    expect(insights.roleComparison.als.leader.n).toBe(1);
    expect(insights.roleComparison.als.follower.n).toBe(1);
  });

  it('classifies 2023-12 transitions as pre2024 (transition year) and 2024-01 as post2024', () => {
    const payload: WsdcHistoryPayload = {
      generatedAt: '2026-12-30T09:00:00.000Z',
      events: { '1': ['Boundary Event', 'Hannover, DE'] },
      pros: {
        'transition-2023-12': {
          id: 10,
          rows: [
            ['2019-01', 1, 'NOV', 'L', '1', 20],
            ['2020-01', 1, 'INT', 'L', '1', 30],
            ['2021-01', 1, 'ADV', 'L', '1', 47],
            ['2023-12', 1, 'ALS', 'L', '1', 6],
          ],
        },
        'full-effect-2024-01': {
          id: 11,
          rows: [
            ['2019-01', 1, 'NOV', 'F', '1', 20],
            ['2020-01', 1, 'INT', 'F', '1', 30],
            ['2022-01', 1, 'ADV', 'F', '1', 62],
            ['2024-01', 1, 'ALS', 'F', '1', 6],
          ],
        },
      },
    };
    const insights = computeWsdcProgressionInsights(payload);
    expect(insights.ruleChange2023.pre2024).toEqual({ n: 1, medianPts: 47 });
    expect(insights.ruleChange2023.post2024).toEqual({ n: 1, medianPts: 62 });
    expect(insights.ruleChange2023.all).toEqual({ n: 2, medianPts: 55 });
  });

  it('formats durations and dates per locale', () => {
    expect(formatYearsDecimal(53, 'en')).toBe('4.4');
    expect(formatYearsDecimal(53, 'de')).toBe('4,4');
    expect(formatDurationYears(53, 'en')).toBe('4.4 yrs');
    expect(formatDurationYears(53, 'de')).toBe('4,4 J.');
    expect(formatDurationYears(53, 'fr')).toBe('4,4 ans');
    expect(formatDurationYears(53, 'pl')).toBe('4,4 lat');
    expect(formatDurationMonths(21, 'en')).toBe('21 mo');
    expect(formatDurationMonths(21, 'de')).toBe('21 Mon.');
    expect(formatIsoDateShort('2026-12-30T09:17:10Z', 'en')).toBe('2026-12-30');
    expect(formatIsoDateShort('2026-12-30T09:17:10Z', 'de')).toBe('30.12.2026');
  });

  it('produces consistent live benchmarks on public/data/pro-wsdc-history.json', () => {
    const payload = proWsdcHistoryJson as unknown as WsdcHistoryPayload;
    const insights = computeWsdcProgressionInsights(payload);

    expect(insights.totalPros).toBeGreaterThanOrEqual(200);
    expect(insights.totalEvents).toBeGreaterThanOrEqual(250);
    expect(insights.totalScoringFinals).toBeGreaterThan(10000);

    const adv = insights.milestones.find((m) => m.target === 'ADV')!;
    const als = insights.milestones.find((m) => m.target === 'ALS')!;
    const chmp = insights.milestones.find((m) => m.target === 'CHMP')!;

    expect(adv.medianMonths / 12).toBeGreaterThan(1.8);
    expect(adv.medianMonths / 12).toBeLessThan(3.0);
    expect(als.medianMonths / 12).toBeGreaterThan(3.8);
    expect(als.medianMonths / 12).toBeLessThan(5.2);
    expect(chmp.medianMonths / 12).toBeGreaterThan(6.0);
    expect(chmp.medianMonths / 12).toBeLessThan(9.0);

    expect(insights.pandemicDrop2020Pct).toBeLessThanOrEqual(-70);
    expect(insights.pandemicDrop2021Pct).toBeLessThanOrEqual(-70);
    expect(insights.covidImpact.spannedCovid.medianMonths).toBeGreaterThan(
      insights.covidImpact.preCovid.medianMonths,
    );
    expect(insights.ruleChange2023.effectiveYear).toBe(2023);
    expect(insights.ruleChange2023.fullEffectCutoffYm).toBe('2024-01');
    expect(insights.ruleChange2023.pre2024.medianPts).toBeGreaterThanOrEqual(45);
    expect(insights.ruleChange2023.pre2024.medianPts).toBeLessThanOrEqual(52);
    expect(insights.ruleChange2023.post2024.n).toBeGreaterThanOrEqual(20);
    expect(insights.ruleChange2023.post2024.medianPts).toBeGreaterThanOrEqual(60);
    expect(insights.ruleChange2023.post2024.medianPts).toBeLessThanOrEqual(68);
  });

  it('builds valid static SSG HTML and JSON-LD within SEO metadata budgets across EN/DE/FR/PL', () => {
    const payload = proWsdcHistoryJson as unknown as WsdcHistoryPayload;
    const insights = computeWsdcProgressionInsights(payload);

    const countWords = (html: string) =>
      html
        .replace(/<[^>]+>/g, ' ')
        .replace(/&[a-z#0-9]+;/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .split(' ').length;

    for (const locale of ['en', 'de', 'fr', 'pl'] as const) {
      const prefix = locale === 'en' ? '' : `/${locale}`;
      const hubMeta = INSIGHTS_SEO_META.insights[locale];
      const storyMeta = INSIGHTS_SEO_META.wsdcProgression[locale];

      expect(hubMeta.title.length).toBeGreaterThanOrEqual(15);
      expect(hubMeta.title.length).toBeLessThanOrEqual(70);
      expect(hubMeta.description.length).toBeGreaterThanOrEqual(45);
      expect(hubMeta.description.length).toBeLessThanOrEqual(160);

      expect(storyMeta.title.length).toBeGreaterThanOrEqual(15);
      expect(storyMeta.title.length).toBeLessThanOrEqual(70);
      expect(storyMeta.description.length).toBeGreaterThanOrEqual(45);
      expect(storyMeta.description.length).toBeLessThanOrEqual(160);

      const hubHtml = buildInsightsHubStaticHtml(insights, locale);
      const storyHtml = buildWsdcProgressionStaticHtml(insights, locale);

      expect(countWords(hubHtml)).toBeGreaterThanOrEqual(150);
      expect(countWords(storyHtml)).toBeGreaterThanOrEqual(300);
      expect(hubHtml).not.toMatch(/wcs-hannover/i);
      expect(storyHtml).not.toMatch(/wcs-hannover/i);

      if (locale === 'fr' || locale === 'pl') {
        expect(hubHtml).toContain(`href="/${locale}/insights/wsdc-progression/"`);
        expect(hubHtml).toContain(`href="/${locale}/pros/"`);
        expect(hubHtml).not.toContain('href="/pros/"');
        expect(storyHtml).toContain(`href="/${locale}/wsdc/"`);
        expect(storyHtml).not.toContain('href="/wsdc/"');
      }

      const hubJson = JSON.parse(
        buildInsightsHubJsonLd(locale, `https://sugarpush.dance${prefix}/insights/`),
      ) as { '@graph': Array<{ '@type': string }> };
      expect(hubJson['@graph'].some((n) => n['@type'] === 'CollectionPage')).toBe(true);
      expect(hubJson['@graph'].some((n) => n['@type'] === 'BreadcrumbList')).toBe(true);

      const storyJson = JSON.parse(
        buildWsdcProgressionJsonLd(
          insights,
          locale,
          `https://sugarpush.dance${prefix}/insights/wsdc-progression/`,
        ),
      ) as { '@graph': Array<{ '@type': string }> };
      expect(storyJson['@graph'].some((n) => n['@type'] === 'Article')).toBe(true);
      expect(storyJson['@graph'].some((n) => n['@type'] === 'BreadcrumbList')).toBe(true);
    }
  });
});
