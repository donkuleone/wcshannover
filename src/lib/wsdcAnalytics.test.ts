import { describe, expect, it } from 'vitest';
import {
  assertSnapshotHasNoNames,
  classifyEventLocation,
  computeSafeContiguousCursor,
  createEmptySnapshot,
  createInitialState,
  extractAnonymousDancerRecord,
  getRegionForCountryCode,
  inferEventTierFromResult,
  isLargeTierTop5Result,
  planRollingIds,
} from './wsdcAnalytics.ts';

function makeRawLookup(overrides: Record<string, unknown> = {}) {
  return {
    dancer_wsdcid: 18678,
    dancer_first: 'JordanTestFirst',
    dancer_last: 'TatianaTestLast',
    short_dominate_role: 'Leader',
    dominate_required: 'ADV',
    dominate_allowed: 'ADV',
    recent_year: '2026',
    leader: {
      level: { required: 'ADV', allowed: 'ADV' },
      placements: {
        'West Coast Swing': {
          NOV: {
            division: { id: 4, abbreviation: 'NOV', name: 'Novice' },
            total_points: 16,
            competitions: [
              {
                role: 'leader',
                result: '1',
                points: 10,
                event: {
                  id: 276,
                  name: 'German Open',
                  date: 'March 2019',
                  location: 'Hamburg, Germany',
                },
              },
              {
                role: 'leader',
                result: '4',
                points: 6,
                event: {
                  id: 501,
                  name: 'US Open',
                  date: 'November 2019',
                  location: 'Burbank, CA, USA',
                },
              },
            ],
          },
        },
      },
    },
    follower: {
      level: { required: 'NOV', allowed: 'NOV' },
      placements: {
        'West Coast Swing': {
          NOV: {
            division: { id: 4, abbreviation: 'NOV', name: 'Novice' },
            total_points: 4,
            competitions: [
              {
                role: 'follower',
                result: '4',
                points: 4,
                event: {
                  id: 602,
                  name: 'Swingtacular',
                  date: 'July 2025',
                  location: 'Boston, Massachusetts, United States',
                },
              },
            ],
          },
        },
      },
    },
    ...overrides,
  };
}

describe('wsdcAnalytics', () => {
  it('strips all personal names immediately and keeps both roles with integer YYYYMM', () => {
    const raw = makeRawLookup();
    const extracted = extractAnonymousDancerRecord(raw);
    expect(extracted).not.toBeNull();
    if (!extracted) return;

    const serialized = JSON.stringify(extracted);
    expect(serialized).not.toContain('JordanTestFirst');
    expect(serialized).not.toContain('TatianaTestLast');
    expect(serialized).not.toContain('registryName');
    expect(serialized).not.toContain('dancer_first');
    expect(serialized).not.toContain('dancer_last');

    expect(extracted.wsdcId).toBe(18678);
    expect(extracted.dancer.r).toBe('L');
    expect(extracted.dancer.req).toBe('ADV');
    expect(extracted.dancer.ry).toBe(2026);
    expect(extracted.dancer.c.length).toBe(3);
    expect(extracted.dancer.c.map((r) => r[0])).toEqual([202507, 201911, 201903]);
    expect(extracted.dancer.c.map((r) => r[3])).toEqual(['F', 'L', 'L']);

    expect(extracted.events['276']).toEqual(['DE', 'EU', 'Hamburg, Germany', '']);
    expect(extracted.events['501']).toEqual(['US', 'NA', 'Burbank, CA, USA', 'US_WEST']);
    expect(extracted.events['602']).toEqual([
      'US',
      'NA',
      'Boston, Massachusetts, United States',
      'US_EAST',
    ]);
  });

  it('returns null for missing or invalid WSDC lookup payloads', () => {
    expect(extractAnonymousDancerRecord(null)).toBeNull();
    expect(extractAnonymousDancerRecord({})).toBeNull();
    expect(extractAnonymousDancerRecord({ dancer_wsdcid: 0 })).toBeNull();
  });

  it('passes valid anonymous snapshots and rejects stray name properties', () => {
    const snapshot = createEmptySnapshot('2026-12-31T08:00:00Z');
    snapshot.dancers['100'] = {
      r: 'F',
      req: 'NOV',
      ry: 2025,
      c: [[202503, 12, 'NOV', 'F', '4', 6]],
    };
    expect(() => assertSnapshotHasNoNames(snapshot)).not.toThrow();

    const polluted = {
      ...snapshot,
      dancers: {
        '100': {
          ...snapshot.dancers['100'],
          first_name: 'Alice',
        } as never,
      },
    };
    expect(() => assertSnapshotHasNoNames(polluted)).toThrow(/Unerlaubtes Feld "first_name"/);
  });

  it('classifies US sub-regions and global countries accurately', () => {
    expect(classifyEventLocation('Burbank, CA, USA')).toEqual([
      'US',
      'NA',
      'Burbank, CA, USA',
      'US_WEST',
    ]);
    expect(classifyEventLocation('Burbank, CA')).toEqual(['US', 'NA', 'Burbank, CA', 'US_WEST']);
    expect(classifyEventLocation('Chicago, IL, United States')).toEqual([
      'US',
      'NA',
      'Chicago, IL, United States',
      'US_MIDWEST',
    ]);
    expect(classifyEventLocation('Austin, Texas, USA')).toEqual([
      'US',
      'NA',
      'Austin, Texas, USA',
      'US_SOUTH',
    ]);
    expect(classifyEventLocation('New York, NY, USA')).toEqual([
      'US',
      'NA',
      'New York, NY, USA',
      'US_EAST',
    ]);
    expect(classifyEventLocation('Toronto, ON, Canada')).toEqual([
      'CA',
      'NA',
      'Toronto, ON, Canada',
      '',
    ]);
    expect(classifyEventLocation('Paris, France')).toEqual(['FR', 'EU', 'Paris, France', '']);
    expect(classifyEventLocation('Gdansk, Poland')).toEqual(['PL', 'EU', 'Gdansk, Poland', '']);
    expect(classifyEventLocation('London, England')).toEqual(['GB', 'EU', 'London, England', '']);
    expect(classifyEventLocation('Tokyo, Japan')).toEqual(['JP', 'APAC', 'Tokyo, Japan', '']);
    expect(classifyEventLocation('Sydney, Australia')).toEqual([
      'AU',
      'APAC',
      'Sydney, Australia',
      '',
    ]);
    expect(classifyEventLocation('Sao Paulo, Brazil')).toEqual([
      'BR',
      'LATAM',
      'Sao Paulo, Brazil',
      '',
    ]);
    expect(classifyEventLocation('Unknown Venue')).toEqual(['', 'OTHER', 'Unknown Venue', '']);
  });

  it('infers official WSDC event tiers from result and points', () => {
    expect(inferEventTierFromResult('1', 10)).toBe(1);
    expect(inferEventTierFromResult('1', 15)).toBe(2);
    expect(inferEventTierFromResult('1', 20)).toBe(3);
    expect(inferEventTierFromResult('1', 25)).toBe(4);
    expect(inferEventTierFromResult('1', 30)).toBe(5);
    expect(inferEventTierFromResult('3', 14)).toBe(3);
    expect(inferEventTierFromResult('5', 6)).toBe(2);
    expect(inferEventTierFromResult('F', 1)).toBe(1);
    expect(inferEventTierFromResult('Final', 3)).toBe(4);
    expect(inferEventTierFromResult('F', 4)).toBe(5);
    expect(inferEventTierFromResult('1', 99)).toBeNull();
    expect(inferEventTierFromResult('X', 10)).toBeNull();
  });

  it('normalizes macro-regions (BE→EU) and classifies Tier 4+ top-5 results', () => {
    expect(getRegionForCountryCode('BE')).toBe('EU');
    expect(getRegionForCountryCode('be')).toBe('EU');
    expect(getRegionForCountryCode('US')).toBe('NA');
    expect(getRegionForCountryCode('AU')).toBe('APAC');
    expect(getRegionForCountryCode('XX')).toBe('OTHER');
    expect(getRegionForCountryCode('')).toBe('OTHER');

    expect(isLargeTierTop5Result('1', 10)).toBe(false);
    expect(isLargeTierTop5Result('1', 15)).toBe(true);
    expect(isLargeTierTop5Result('1', 25)).toBe(true);
    expect(isLargeTierTop5Result('2', 8)).toBe(false);
    expect(isLargeTierTop5Result('2', 12)).toBe(true);
    expect(isLargeTierTop5Result('3', 6)).toBe(false);
    expect(isLargeTierTop5Result('3', 10)).toBe(true);
    expect(isLargeTierTop5Result('4', 4)).toBe(false);
    expect(isLargeTierTop5Result('4', 8)).toBe(true);
    expect(isLargeTierTop5Result('5', 2)).toBe(false);
    expect(isLargeTierTop5Result('5', 6)).toBe(true);
    expect(isLargeTierTop5Result('F', 1)).toBeNull();
    expect(isLargeTierTop5Result('1', 0)).toBeNull();
  });

  it('advances contiguous cursor without skipping gaps', () => {
    const done = new Set([101, 102, 103, 105, 106]);
    expect(computeSafeContiguousCursor(101, done, 106)).toBe(104);
    done.add(104);
    expect(computeSafeContiguousCursor(101, done, 106)).toBe(107);
  });

  it('plans rolling active and inactive ID slices with wrap-around', () => {
    const snapshot = createEmptySnapshot();
    const activeIds = [10, 20, 30, 40];
    const inactiveIds = [1, 2, 3];
    for (const id of activeIds) {
      snapshot.dancers[String(id)] = { r: 'L', req: 'NOV', ry: 2025, c: [] };
    }
    for (const id of inactiveIds) {
      snapshot.dancers[String(id)] = { r: 'F', req: 'NOV', ry: 2019, c: [] };
    }
    const state = createInitialState();
    state.rollingActiveCursorIdx = 3;
    state.rollingInactiveCursorIdx = 2;

    const plan = planRollingIds(snapshot, state, {
      currentYear: 2026,
      activeQuota: 3,
      inactiveQuota: 2,
    });
    expect(plan.activeTotal).toBe(4);
    expect(plan.inactiveTotal).toBe(3);
    expect(plan.ids).toEqual([40, 10, 20, 3, 1]);
    expect(plan.nextActiveCursorIdx).toBe(2);
    expect(plan.nextInactiveCursorIdx).toBe(1);
  });
});
