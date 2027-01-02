import { describe, expect, it } from 'vitest';
import { createEmptySnapshot, type WsdcAnalyticsSnapshot } from './wsdcAnalytics.ts';
import {
  assertInsightsPrivacyAndSampleFloor,
  buildWsdcCommunityInsights,
  MIN_MEDIAN_SAMPLE_SIZE,
} from './wsdcCommunityInsights.ts';

function buildSyntheticSnapshot(): WsdcAnalyticsSnapshot {
  const snap = createEmptySnapshot('2026-12-31T08:00:00Z');
  snap.events = {
    '1': ['US', 'NA', 'Burbank, CA, USA', 'US_WEST'],
    '2': ['US', 'NA', 'Boston, MA, USA', 'US_EAST'],
    '3': ['DE', 'EU', 'Hamburg, Germany', ''],
    '4': ['JP', 'APAC', 'Tokyo, Japan', ''],
  };

  let id = 1;
  // 20 US West Leaders: graduated NOV -> INT in 12 months (Tier 1 small events, 10 pts for 1st)
  for (let i = 0; i < 20; i++) {
    snap.dancers[String(id++)] = {
      r: 'L',
      req: 'INT',
      ry: 2025,
      c: [
        [201801, 1, 'NOV', 'L', '1', 10], // Tier 1
        [201806, 1, 'NOV', 'L', '2', 8],  // Tier 1
        [201901, 1, 'INT', 'L', '4', 4],  // Tier 1
      ],
    };
  }

  // 20 US East Followers: graduated NOV -> INT in 24 months (Tier 4 large events, 25 pts for 1st)
  for (let i = 0; i < 20; i++) {
    snap.dancers[String(id++)] = {
      r: 'F',
      req: 'ALS',
      ry: 2026,
      c: [
        [201601, 2, 'NOV', 'F', '1', 25], // Tier 4
        [201801, 2, 'INT', 'F', '1', 25], // Tier 4
        [202001, 2, 'ADV', 'F', '1', 25], // Tier 4
        [202201, 2, 'ALS', 'F', '1', 25], // Tier 4
        [202206, 2, 'ALS', 'F', '2', 20], // Dual role check
        [202206, 2, 'NOV', 'L', '4', 4],
      ],
    };
  }

  // 18 German dancers: started NOV in 2017 and stopped in Novice (inactive, ry=2018)
  for (let i = 0; i < 18; i++) {
    snap.dancers[String(id++)] = {
      r: 'L',
      req: 'NOV',
      ry: 2018,
      c: [[201703, 3, 'NOV', 'L', '4', 4]],
    };
  }

  // 3 Japan dancers: shown honestly as counts (Every floor matters), medians stay null (< 10)
  for (let i = 0; i < 3; i++) {
    snap.dancers[String(id++)] = {
      r: 'F',
      req: 'NOV',
      ry: 2026,
      c: [[202501, 4, 'NOV', 'F', '3', 6]],
    };
  }

  // 1 Left-censored dancer (started 2005)
  snap.dancers[String(id++)] = {
    r: 'L',
    req: 'CHMP',
    ry: 2025,
    c: [
      [200501, 1, 'NOV', 'L', '1', 10],
      [200601, 1, 'INT', 'L', '1', 10],
    ],
  };

  snap.maxId = id - 1;
  snap.dancerCount = Object.keys(snap.dancers).length;
  return snap;
}

describe('wsdcCommunityInsights', () => {
  it('computes accurate Novice progression, role split, mature cohort outcomes & yearly stack', () => {
    const snap = buildSyntheticSnapshot();
    const out = buildWsdcCommunityInsights(snap, {
      nowYear: 2026,
      generatedAt: '2026-12-31T08:00:00Z',
    });

    expect(out.minMedianSampleSize).toBe(MIN_MEDIAN_SAMPLE_SIZE);
    expect(out.overview.totalDancers).toBe(62);
    expect(out.overview.noviceCountAll).toBe(21);
    expect(out.methodology.leftCensoredExcluded).toBe(1);

    // 40 graduated NOV->INT (20 at 12 mo, 20 at 24 mo) -> median = 18.0 mo
    expect(out.noviceProgression.overall).not.toBeNull();
    expect(out.noviceProgression.overall!.n).toBe(40);
    expect(out.noviceProgression.overall!.medianMonths).toBe(18);
    expect(out.noviceProgression.overall!.meanMonths).toBe(18);
    expect(out.noviceProgression.overall!.p25Months).toBe(12);
    expect(out.noviceProgression.overall!.p75Months).toBe(24);
    expect(out.noviceProgression.byRole.leader!.medianMonths).toBe(12);
    expect(out.noviceProgression.byRole.follower!.medianMonths).toBe(24);

    // Mature cohort 2015-2019: 40 graduated + 18 stopped in Novice = 58
    const mature = out.noviceProgression.matureCohortOutcomes.overall!;
    expect(mature.n).toBe(58);
    expect(mature.graduatedPct).toBeCloseTo(69.0, 1);
    expect(mature.stoppedInNovicePct).toBeCloseTo(31.0, 1);
    expect(mature.stoppedMedianPoints).toBe(4);
    expect(mature.stoppedMedianFinals).toBe(1);

    // Yearly division stack reflects point-in-time division in 2018 (not future ALS!)
    const y2018 = out.yearlyDivisionStack.find((y) => y.year === 2018)!;
    expect(y2018.byDivision.NOV).toBe(20); // 20 US West active in 2018 (18 DE competed in 2017)
    expect(y2018.byDivision.INT).toBe(20); // 20 US East promoted in 201801
    expect(y2018.byDivision.ALS).toBe(0);

    // Dual-role count in 2022 = 20 US East Followers
    const y2022 = out.yearlyDivisionStack.find((y) => y.year === 2022)!;
    expect(y2022.dualRoleCount).toBe(20);
  });

  it('shows honest counts openly while requiring n >= 10 for medians & US/tier splits', () => {
    const snap = buildSyntheticSnapshot();
    const out = buildWsdcCommunityInsights(snap, { nowYear: 2026 });

    // JP (3 dancers) is shown openly as a count, but its medians are null (< 10)
    expect(out.regionalAllStarAndProgression.byCountry.map((c) => c.countryCode)).toEqual(['US', 'JP']);
    expect(out.regionalAllStarAndProgression.byMacroRegion.map((r) => r.key)).toEqual(['NA', 'APAC']);
    const jp = out.regionalAllStarAndProgression.byCountry.find((c) => c.countryCode === 'JP')!;
    expect(jp.activeDancers).toBe(3);
    expect(jp.noviceToInt).toBeNull();
    expect(jp.toAdv).toBeNull();
    expect(jp.toAls).toBeNull();

    const usWest = out.regionalAllStarAndProgression.byUsSubRegion.find(
      (s) => s.key === 'US_WEST',
    )!;
    const usEast = out.regionalAllStarAndProgression.byUsSubRegion.find(
      (s) => s.key === 'US_EAST',
    )!;
    expect(usWest.activeDancers).toBe(21); // 20 US West + 1 left-censored active US West dancer
    expect(usWest.noviceToInt!.medianMonths).toBe(12);
    expect(usEast.activeDancers).toBe(20);
    expect(usEast.toAls!.medianMonths).toBe(72);

    // Event tier stats for INT: 20 small (Tier 1, 12 mo) & 20 large (Tier 4, 24 mo)
    const intStats = out.eventSizeAndFrequency.find((m) => m.milestone === 'INT')!;
    const small = intStats.byAvgTier.find((t) => t.key === 'small')!;
    const large = intStats.byAvgTier.find((t) => t.key === 'large')!;
    expect(small.n).toBe(20);
    expect(small.medianMonths).toBe(12);
    expect(small.avgTier).toBe(1);
    expect(large.n).toBe(20);
    expect(large.medianMonths).toBe(24);
    expect(large.avgTier).toBe(4);
  });

  it('enforces sample floor n >= 10 and rejects forbidden PII/ID keys', () => {
    const snap = buildSyntheticSnapshot();
    const out = buildWsdcCommunityInsights(snap, { nowYear: 2026 });
    expect(() => assertInsightsPrivacyAndSampleFloor(out, MIN_MEDIAN_SAMPLE_SIZE)).not.toThrow();

    const tamperedSmall = structuredClone(out);
    tamperedSmall.noviceProgression.overall!.n = 5;
    expect(() =>
      assertInsightsPrivacyAndSampleFloor(tamperedSmall, MIN_MEDIAN_SAMPLE_SIZE),
    ).toThrow(/Mindestgruppengröße|Sample-Floor|n=5/);

    const tamperedKey = { ...out, wsdc_id: 123 } as never;
    expect(() =>
      assertInsightsPrivacyAndSampleFloor(tamperedKey, MIN_MEDIAN_SAMPLE_SIZE),
    ).toThrow(/Verbotener Schlüssel "wsdc_id"/);
  });

  it('computes H5–H8 regional drivers and fixes stale BE→EU snapshot region labels', () => {
    const snap = buildSyntheticSnapshot();
    // Simulate legacy snapshot event where BE was stored with region OTHER
    snap.events['5'] = ['BE', 'OTHER', 'Brussels, Belgium', ''];
    for (let i = 0; i < 12; i++) {
      snap.dancers[String(200 + i)] = {
        r: 'L',
        req: 'INT',
        ry: 2026,
        c: [
          [202301, 5, 'NOV', 'L', '1', 15], // Tier 4+
          [202306, 3, 'NOV', 'L', '2', 8],  // Away in DE, Tier 1–3
          [202401, 5, 'INT', 'L', 'F', 1],
        ],
      };
    }
    snap.dancerCount = Object.keys(snap.dancers).length;

    const out = buildWsdcCommunityInsights(snap, { nowYear: 2026 });
    expect(() => assertInsightsPrivacyAndSampleFloor(out, MIN_MEDIAN_SAMPLE_SIZE)).not.toThrow();

    const be = out.regionalAllStarAndProgression.byCountry.find((c) => c.countryCode === 'BE')!;
    expect(be.region).toBe('EU');
    expect(be.drivers).not.toBeNull();
    expect(be.drivers!.n).toBe(12);
    expect(be.drivers!.awayCountryPct).toBeCloseTo(33.3, 1);
    expect(be.drivers!.multiCountryDancersPct).toBe(100);
    expect(be.drivers!.largeTierTop5SharePct).toBe(50);
    expect(be.drivers!.postPandemicNovToInt).not.toBeNull();
    expect(be.drivers!.prePandemicNovToInt).toBeNull();

    // US West: small Tier 1–3 events (10 & 8 pts -> 0% large-tier top-5)
    const usWest = out.regionalAllStarAndProgression.byUsSubRegion.find(
      (s) => s.key === 'US_WEST',
    )!;
    expect(usWest.drivers).not.toBeNull();
    expect(usWest.drivers!.largeTierTop5SharePct).toBe(0);
    expect(usWest.drivers!.avgPointsPerNoviceFinal).toBe(9);

    // US East: Tier 4+ event (25 pts -> 100% large-tier top-5)
    const usEast = out.regionalAllStarAndProgression.byUsSubRegion.find(
      (s) => s.key === 'US_EAST',
    )!;
    expect(usEast.drivers).not.toBeNull();
    expect(usEast.drivers!.largeTierTop5SharePct).toBe(100);

    // JP has only 3 dancers (< 10) -> drivers stays null
    const jp = out.regionalAllStarAndProgression.byCountry.find((c) => c.countryCode === 'JP')!;
    expect(jp.drivers).toBeNull();
  });

  it('computes dualRoleNoviceSplit for F->L vs L->F off-role Novice->INT', () => {
    const snap = buildSyntheticSnapshot();
    // 11 primary Followers already INT+ before dancing NOV as Leader (F->L)
    for (let i = 0; i < 11; i++) {
      snap.dancers[String(400 + i)] = {
        r: 'F',
        req: 'ADV',
        ry: 2026,
        c: [
          [202201, 1, 'INT', 'F', '1', 10],
          [202301, 1, 'NOV', 'L', '1', 12],
          [202307, 1, 'INT', 'L', 'F', 1], // 6 months
        ],
      };
    }
    // 10 primary Leaders already INT+ before dancing NOV as Follower (L->F)
    for (let i = 0; i < 10; i++) {
      snap.dancers[String(500 + i)] = {
        r: 'L',
        req: 'ADV',
        ry: 2026,
        c: [
          [202201, 1, 'INT', 'L', '1', 10],
          [202301, 1, 'NOV', 'F', '2', 8],
          [202401, 1, 'INT', 'F', 'F', 1], // 12 months
        ],
      };
    }
    snap.dancerCount = Object.keys(snap.dancers).length;

    const out = buildWsdcCommunityInsights(snap, { nowYear: 2026 });
    expect(() => assertInsightsPrivacyAndSampleFloor(out, MIN_MEDIAN_SAMPLE_SIZE)).not.toThrow();

    const split = out.dualRoleNoviceSplit!;
    expect(split.fToLAlreadyHigher?.n).toBe(11);
    expect(split.fToLAlreadyHigher?.medianMonths).toBe(6);
    expect(split.lToFAlreadyHigher?.n).toBe(10);
    expect(split.lToFAlreadyHigher?.medianMonths).toBe(12);
    // 11 added above + 20 US East Followers from buildSyntheticSnapshot() who start NOV L after ALS F
    expect(split.counts.fToLAlreadyHigherStarters).toBe(31);
    expect(split.counts.lToFAlreadyHigherStarters).toBe(10);
  });
});
