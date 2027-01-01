import { describe, it, expect } from 'vitest';
import { createDatasetBAggregator } from './wsdc-dataset-b-aggregator.mjs';

function makePersonFeature({
  role = 'L',
  division = 'NOV',
  nameKey = 'name1',
  eventId = 'evt-1',
  eventDate = '2023-03-01',
  weekendKey = '2023-W09',
  seasonQuarter = 'Q1',
  countryCode = 'DE',
  region = 'EU',
  subRegion = null,
  eventSize = 'small',
  fieldSize = 30,
  roundsCount = 2,
  advAlsShare = 0.12,
  firstRoundYShare = 0.75,
  firstRoundState = 'CB',
  reached = 'final',
  finalPlace = 2,
  estimatedPoints = 4,
  partnerKey = null,
}) {
  return {
    role,
    division,
    nameKey,
    fieldSize,
    roundsCount,
    firstRoundYShare,
    firstRoundState,
    firstRoundAltRank: null,
    reached,
    finalPlace: reached === 'final' ? finalPlace : null,
    finalCouples: reached === 'final' ? 10 : null,
    estimatedPoints: reached === 'final' ? estimatedPoints : 0,
    partnerKey,
    partnerFirstRoundYShare: null,
    alsoStartedDivisions: [],
    eventMeta: {
      eventId,
      eventDate,
      weekendKey,
      seasonQuarter,
      countryCode,
      region,
      subRegion,
      eventSize,
      advAlsShare,
    },
  };
}

describe('wsdc-dataset-b-aggregator', () => {
  it('enforces k-anonymity (n >= 10) by default', () => {
    const agg = createDatasetBAggregator(); // minN = 10
    const people = new Map();
    people.set('p1', makePersonFeature({ eventDate: '2023-03-01', reached: 'final' }));
    agg.ingestEvent(people, []);
    const out = agg.finalize();

    expect(out.percentiles.startsToFirstFinal.n).toBeNull();
    expect(out.percentiles.startsToFirstFinal.median).toBeNull();
    expect(out.retention2023to2024.all).toBeNull();
    expect(out.judgeDynamics.uniqueJudges).toBeNull();
    expect(JSON.stringify(out)).not.toMatch(/name1|\bp1\b|evt-1/);
  });

  it('computes all Dataset-B cohort, jump, switcher, snapshot and judge sections accurately', () => {
    const agg = createDatasetBAggregator({ minN: 1 });

    // Create a synthetic dancer who starts NOV in 2023, gets 5 finals in 6 starts, switches role, moves to INT
    const novDates = [
      { id: 'sd:1', date: '2023-01-10', wk: '2023-W02', q: 'Q1', cc: 'DE', reg: 'EU', size: 'small', fs: 30, reached: 'prelim', place: null, pts: 0, state: 'ALT', y: 0.4 },
      { id: 'sd:2', date: '2023-01-20', wk: '2023-W03', q: 'Q1', cc: 'DE', reg: 'EU', size: 'small', fs: 32, reached: 'final', place: 3, pts: 4, state: 'CB', y: 0.8 },
      { id: 'sd:3', date: '2023-03-10', wk: '2023-W10', q: 'Q1', cc: 'FR', reg: 'EU', size: 'medium', fs: 55, reached: 'final', place: 4, pts: 3, state: 'CB', y: 0.7 },
      { id: 'sd:4', date: '2023-06-15', wk: '2023-W24', q: 'Q2', cc: 'DE', reg: 'EU', size: 'small', fs: 35, reached: 'final', place: 5, pts: 2, state: 'CB', y: 0.75 },
      { id: 'sd:5', date: '2023-09-10', wk: '2023-W36', q: 'Q3', cc: 'SE', reg: 'EU', size: 'small', fs: 28, reached: 'final', place: 2, pts: 6, state: 'CB', y: 0.9 },
      { id: 'sd:6', date: '2024-01-10', wk: '2024-W02', q: 'Q1', cc: 'DE', reg: 'EU', size: 'small', fs: 30, reached: 'final', place: 1, pts: 6, state: 'CB', y: 1.0 },
    ];

    for (const d of novDates) {
      const m = new Map();
      m.set('leadA', makePersonFeature({
        role: 'L', division: 'NOV', nameKey: 'personA',
        eventId: d.id, eventDate: d.date, weekendKey: d.wk, seasonQuarter: d.q,
        countryCode: d.cc, region: d.reg, eventSize: d.size, fieldSize: d.fs,
        reached: d.reached, finalPlace: d.place, estimatedPoints: d.pts,
        firstRoundState: d.state, firstRoundYShare: d.y,
        partnerKey: d.reached === 'final' ? 'followB' : null,
      }));
      if (d.id === 'sd:2') {
        // Also competes as Follower on the same weekend (switcher + dual-role same weekend)
        m.set('followA', makePersonFeature({
          role: 'F', division: 'NOV', nameKey: 'personA',
          eventId: d.id, eventDate: d.date, weekendKey: d.wk, seasonQuarter: d.q,
          countryCode: d.cc, region: d.reg, eventSize: d.size, fieldSize: d.fs,
          reached: 'prelim', finalPlace: null, estimatedPoints: 0,
        }));
      }
      if (d.reached === 'final') {
        m.set('followB', makePersonFeature({
          role: 'F', division: 'NOV', nameKey: 'personB',
          eventId: d.id, eventDate: d.date, weekendKey: d.wk, seasonQuarter: d.q,
          countryCode: 'DE', region: 'EU', eventSize: d.size, fieldSize: d.fs,
          reached: 'final', finalPlace: d.place, estimatedPoints: d.pts,
        }));
      }
      agg.ingestEvent(m, []);
    }

    // Moves up to INT + travels to NA
    const intEu = new Map();
    intEu.set('leadA', makePersonFeature({
      role: 'L', division: 'INT', nameKey: 'personA',
      eventId: 'sd:10', eventDate: '2024-03-01', weekendKey: '2024-W09',
      countryCode: 'DE', region: 'EU', fieldSize: 40, reached: 'final', finalPlace: 5,
    }));
    agg.ingestEvent(intEu, []);

    const intNa = new Map();
    intNa.set('leadA', makePersonFeature({
      role: 'L', division: 'INT', nameKey: 'personA',
      eventId: 'ee:madjam', eventDate: '2024-03-20', weekendKey: '2024-W12',
      countryCode: 'US', region: 'NA', subRegion: 'East', fieldSize: 90, reached: 'prelim',
    }));
    agg.ingestEvent(intNa, []);

    const intEu2 = new Map();
    intEu2.set('leadA', makePersonFeature({
      role: 'L', division: 'INT', nameKey: 'personA',
      eventId: 'sd:11', eventDate: '2024-06-01', weekendKey: '2024-W22',
      countryCode: 'FR', region: 'EU', fieldSize: 45, reached: 'prelim',
    }));
    agg.ingestEvent(intEu2, []);

    // Add deduplicated judge panels across 2 years (2023 & 2024)
    agg.ingestEvent(new Map(), [
      {
        division: 'NOV', round: 'prelim', role: 'L', kind: 'callback', fieldSize: 30,
        votingJudgeKeys: ['j1', 'j2'],
        panelAgreement: { agree: 24, total: 30 },
        byJudge: {
          j1: { yesRate: 0.5, agreeWithRestRate: 0.8 },
          j2: { yesRate: 0.4, agreeWithRestRate: 0.8 },
        },
        eventMeta: { eventId: 'sd:1', eventDate: '2023-01-10', weekendKey: '2023-W02', region: 'EU' },
      },
      {
        division: 'NOV', round: 'prelim', role: 'L', kind: 'callback', fieldSize: 32,
        votingJudgeKeys: ['j1', 'j2'],
        panelAgreement: { agree: 26, total: 32 },
        byJudge: {
          j1: { yesRate: 0.6, agreeWithRestRate: 0.85 },
          j2: { yesRate: 0.45, agreeWithRestRate: 0.85 },
        },
        eventMeta: { eventId: 'sd:6', eventDate: '2024-01-10', weekendKey: '2024-W02', region: 'EU' },
      },
      {
        division: 'NOV', round: 'final', role: 'couple', kind: 'final', fieldSize: 10,
        votingJudgeKeys: ['j1', 'j2'],
        panelAgreement: { rhoSum: 0.9, rhoPairs: 1 },
        byJudge: {
          j1: { spearmanWithRest: 0.9 },
          j2: { spearmanWithRest: 0.9 },
        },
        eventMeta: { eventId: 'sd:6', eventDate: '2024-01-10', weekendKey: '2024-W02', region: 'EU' },
      },
    ]);

    const out = agg.finalize();
    expect(out.percentiles.startsToFirstFinal.median).toBe(1.5); // leadA=2, followB=1
    expect(out.percentiles.startsToFiveFinals.median).toBe(5.5); // leadA=6, followB=5
    expect(out.percentiles.monthsToFiveFinals.median).toBeGreaterThan(11);
    expect(out.eventSizeSplits.startsToFiveFinals.small.median).toBe(5.5);
    expect(out.travelDiversityToFive['2to3'].median).toBe(6); // leadA visited DE/FR/SE; followB only DE
    expect(out.switchers.startsToFiveFinals.switcher.median).toBe(6);
    expect(out.switchers.novStartsToFirstByOtherRole.otherRoleNovOnly).toBeDefined();
    expect(out.switchers.novStartsToFirstByOtherRole.otherRoleHigher).toBeDefined();
    expect(out.momentumAndStrategy.afterFirstFinalByDiv.NOV.pct).toBe(100);
    expect(out.momentumAndStrategy.afterFirstFinalByDiv.INT.pct).toBe(0);
    expect(out.momentumAndStrategy.afterFirstFinalByDiv).toHaveProperty('ADV');
    expect(out.momentumAndStrategy.afterFirstFinalByDiv).toHaveProperty('ALS');
    expect(out.momentumAndStrategy.afterFirstFinalByDiv).toHaveProperty('CHMP');
    expect(out.switchers.directionCounts.LtoF).toBe(1);
    expect(out.switchers.dualRoleSameWeekend.dual.pct).toBe(100);
    expect(out.switchers.dualWeekendNovVsHigherYShare).toHaveProperty('nov');
    expect(out.switchers.dualWeekendNovVsHigherYShare).toHaveProperty('higher');
    expect(out.retention2023to2024.all.final5Pct).toBe(66.7); // leadA + followB reached 5 finals; followA had 1 start
    expect(out.progressionJumps.firstStartFinalRate['NOV->INT'].pct).toBe(100);
    expect(out.progressionJumps.gradSpeedToInt.fast5to7.n).toBe(3);
    expect(out.homeVsAwayExtended.fieldSizeByDiv.INT.homeAvg).toBe(42.5);
    expect(out.homeVsAwayExtended.fieldSizeByDiv.INT.awayAvg).toBe(90);
    expect(out.homeVsAwayExtended.direction.EUtoNA.away.pct).toBe(0);
    expect(out.homeVsAwayExtended.euHomeVsNeighbor.home.pct).toBe(100);
    expect(out.momentumAndStrategy.alternatesNextEvent.ALT.pct).toBe(100);
    expect(out.momentumAndStrategy.maxDryStreaks.median).toBe(0.5); // leadA=1, followB=0
    expect(out.momentumAndStrategy.pointsStrategyTo15.podiumHit.median).toBe(4.5); // leadA=5, followB=4
    expect(out.fieldContext.sameDanceDialectFinals.sameCountryAvgPlace).toBe(3);
    expect(out.fieldContext.sameDanceDialectFinals.byStrength).toHaveProperty('high');
    expect(out.eventSizeSplits.sizeMixBySpeed.fast1).toBeDefined();
    expect(out.eventSizeSplits.sizeMixBySpeed.slow7plus).toBeDefined();
    expect(out.homeVsAwayExtended.euHomeVsNeighborBySize.small).toBeDefined();
    expect(out.cohortByStartYear['2023'].startsToFiveFinals.median).toBe(5.5);
    expect(out.firstAbroadEvent.startsBeforeFirstAbroad.median).toBe(3); // sd:3 FR
    expect(out.timingEffects.comebackAfter12m).toBeDefined();
    expect(out.progressionJumps.intEntryByQuarter.Q1).toBeDefined();
    expect(out.progressionJumps.fastClimber12mToIntFinal).toHaveProperty('gt12m');
    expect(out.momentumAndStrategy.earlyYSharePredictorToFive.gt50.median).toBe(5.5);
    expect(out.fieldContext.longTenureInDiv).toHaveProperty('INT');
    expect(out.judgeDynamics.uniqueJudges).toBe(2);
    expect(out.judgeDynamics.experienceCallbacks['1to4'].meanAgree).toBeCloseTo(0.83, 2);
    expect(out.judgeDynamics.experienceFinals['1to4'].meanSpearman).toBe(0.9);
    expect(out.judgeDynamics.yesRateDrift.n).toBe(2);
    expect(out.judgeDynamics.top10ConcentrationPct).toBe(50);

    // Zero-PII check on serialized output
    const raw = JSON.stringify(out);
    expect(raw).not.toMatch(/personA|personB|leadA|followA|followB|j1|j2|madjam/);
  });
});
