import { describe, expect, it } from 'vitest';
import {
  buildWsdcAutocompleteQueries,
  buildWsdcMonthlyCumulativeSeries,
  deriveCuratedWsdcDivision,
  evaluateWsdcAutoMatch,
  extractWsdcDivisionMilestones,
  getWsdcDivisionProgress,
  layoutStaggeredMilestones,
  normalizeWsdcGermanDigraphName,
  normalizeWsdcSearchName,
  parseWsdcLookupResponse,
  parseWsdcMonthDate,
  parseWsdcSummaryJson,
  stripWsdcSuggestionId,
  wsdcHistoryPayloadEqual,
  ymToMonths,
} from './wsdcPoints.ts';
import type { WsdcHistoryPayload, WsdcHistoryRow } from './wsdcPoints.ts';
import { getProWsdcSearchAliases } from './pros.ts';

const BEN_MORRIS_FIXTURE = {
  dancer_first: 'Ben',
  dancer_last: 'Morris',
  dancer_wsdcid: 3125,
  short_dominate_role: 'Leader',
  dominate_required: 'CHMP',
  dominate_allowed: 'CHMP',
  recent_year: '2026',
  leader: {
    level: { required: 'CHMP', allowed: 'CHMP' },
    placements: {
      'West Coast Swing': {
        CHMP: {
          division: { id: 8, name: 'Champions', abbreviation: 'CHMP' },
          total_points: 749,
          competitions: [
            {
              role: 'leader',
              points: 12,
              result: '1',
              event: { id: 101, name: 'Budafest', location: 'Budapest, Hungary', date: 'January 2026' },
            },
          ],
        },
        INV: {
          division: { id: 9, name: 'Invitational', abbreviation: 'INV' },
          total_points: 124,
          competitions: [],
        },
        ALS: {
          division: { id: 7, name: 'All-Stars', abbreviation: 'ALS' },
          total_points: 129,
          competitions: [],
        },
      },
    },
  },
  // PHP-Leerray bei leerer Nebenrolle
  follower: {
    placements: [],
  },
};

const KYLE_FITZGERALD_FIXTURE = {
  dancer_first: 'Kyle',
  dancer_last: 'Fitzgerald',
  dancer_wsdcid: 7918,
  short_dominate_role: 'Leader',
  dominate_required: 'CHMP',
  dominate_allowed: 'CHMP',
  recent_year: '2026',
  leader: {
    level: { required: 'CHMP', allowed: 'CHMP' },
    placements: {
      'West Coast Swing': {
        CHMP: {
          division: { id: 8, name: 'Champions', abbreviation: 'CHMP' },
          total_points: 15,
          competitions: [
            {
              role: 'leader',
              points: 4,
              result: '4',
              event: { id: 201, name: 'D-Town Swing', location: 'Düsseldorf, Germany', date: 'October 2026' },
            },
          ],
        },
        ALS: {
          division: { id: 7, name: 'All-Stars', abbreviation: 'ALS' },
          total_points: 228,
          competitions: [
            {
              role: 'leader',
              points: 6,
              result: '3',
              event: { id: 202, name: 'Swingtacular', location: 'Atlanta, USA', date: 'June 2022' },
            },
          ],
        },
      },
    },
  },
  follower: {
    placements: {
      'West Coast Swing': {
        ALS: {
          division: { id: 7, name: 'All-Stars', abbreviation: 'ALS' },
          total_points: 5,
          competitions: [
            {
              role: 'follower',
              points: 2,
              result: '5',
              event: { id: 203, name: 'Paris Westie Fest', location: 'Paris, France', date: 'March 2026' },
            },
          ],
        },
      },
    },
  },
};

const ARIEL_PECK_EDGE_FIXTURE = {
  dancer_first: 'Ariel',
  dancer_last: 'Peck',
  dancer_wsdcid: 12162,
  short_dominate_role: 'Follower',
  dominate_required: 'ALS',
  dominate_allowed: 'ALS',
  recent_year: '2026',
  leader: {
    placements: [],
  },
  follower: {
    level: { required: 'ALS', allowed: 'ALS' },
    placements: {
      'West Coast Swing': {
        CHMP: {
          division: { id: 8, name: 'Champions', abbreviation: 'CHMP' },
          total_points: 3,
          competitions: [],
        },
        ALS: {
          division: { id: 7, name: 'All-Stars', abbreviation: 'ALS' },
          total_points: 120,
          competitions: [],
        },
      },
    },
  },
};

describe('wsdcPoints', () => {
  it('normalizes umlauts, diacritics and Nordic/Slavic characters for WSDC search', () => {
    expect(normalizeWsdcSearchName('Florian Gräbe')).toBe('florian grabe');
    expect(normalizeWsdcSearchName('Tuomas Sillanpää')).toBe('tuomas sillanpaa');
    expect(normalizeWsdcSearchName('Inga Kurciša')).toBe('inga kurcisa');
    expect(normalizeWsdcSearchName('Attila Kőbőri')).toBe('attila kobori');
    expect(normalizeWsdcSearchName('Bruno Líneker')).toBe('bruno lineker');
    expect(normalizeWsdcSearchName('Paulina Górka')).toBe('paulina gorka');
    expect(normalizeWsdcSearchName('Søren Łukasz Straße')).toBe('soren lukasz strasse');
    expect(stripWsdcSuggestionId('Florian Gräbe (18678)')).toBe('Florian Gräbe');
  });

  it('parses English month dates to YYYY-MM', () => {
    expect(parseWsdcMonthDate('December 2026')).toBe('2026-12');
    expect(parseWsdcMonthDate('January 2019')).toBe('2019-01');
    expect(parseWsdcMonthDate('invalid')).toBe('');
  });

  it('parses Ben Morris fixture and omits empty secondary role per WSDC-E6', () => {
    const parsed = parseWsdcLookupResponse(BEN_MORRIS_FIXTURE, '2026-12-30T00:00:00Z');
    expect(parsed).not.toBeNull();
    expect(parsed!.summary.wsdcId).toBe(3125);
    expect(parsed!.summary.primaryRole).toBe('leader');
    expect(parsed!.summary.primary.highestDivision).toBe('CHMP');
    expect(parsed!.summary.primary.highestPoints).toBe(749);
    expect(parsed!.summary.secondary).toBeUndefined();
    expect(parsed!.summary.primary.divisions.map((d) => d.code)).toEqual(['CHMP', 'INV', 'ALS']);
    expect(parsed!.events['101']).toEqual(['Budafest', 'Budapest, Hungary']);
    expect(parsed!.rows).toEqual([['2026-01', 101, 'CHMP', 'L', '1', 12]]);
    expect(deriveCuratedWsdcDivision(parsed!.summary)).toBe('Champion');
  });

  it('parses dual-role Kyle FitzGerald fixture and sorts history newest-first', () => {
    const parsed = parseWsdcLookupResponse(KYLE_FITZGERALD_FIXTURE, '2026-12-30T00:00:00Z');
    expect(parsed).not.toBeNull();
    expect(parsed!.summary.primaryRole).toBe('leader');
    expect(parsed!.summary.secondary?.role).toBe('follower');
    expect(parsed!.summary.secondary?.highestDivision).toBe('ALS');
    expect(parsed!.summary.secondary?.highestPoints).toBe(5);
    expect(parsed!.rows.map((r) => r[0])).toEqual(['2026-10', '2026-03', '2022-06']);
  });

  it('separates required division from highest division with points (Ariel Peck edge case)', () => {
    const parsed = parseWsdcLookupResponse(ARIEL_PECK_EDGE_FIXTURE, '2026-12-30T00:00:00Z');
    expect(parsed).not.toBeNull();
    expect(parsed!.summary.primary.required).toBe('ALS');
    expect(parsed!.summary.primary.highestDivision).toBe('CHMP');
    expect(parsed!.summary.primary.highestPoints).toBe(3);
    expect(deriveCuratedWsdcDivision(parsed!.summary)).toBe('Champion');
  });

  it('applies strict 3-tier auto-match rules including >= Advanced threshold (WSDC-E7)', () => {
    const ben = parseWsdcLookupResponse(BEN_MORRIS_FIXTURE)!.summary;

    // 1 exact match >= Advanced -> auto_verified
    const ok = evaluateWsdcAutoMatch({
      queryName: 'Ben Morris',
      suggestions: [{ name: 'Ben Morris (3125)', wscid: 3125 }],
      fetchedById: { 3125: ben },
    });
    expect(ok.status).toBe('auto_verified');

    // 1 exact match < Advanced (INT) -> ambiguous (below_auto_match_threshold)
    const intSummary = {
      ...ben,
      wsdcId: 99999,
      registryName: 'Local Coach',
      primary: {
        ...ben.primary,
        required: 'INT',
        highestDivision: 'INT' as const,
        highestDivisionName: 'Intermediate',
        highestPoints: 18,
      },
    };
    const belowThreshold = evaluateWsdcAutoMatch({
      queryName: 'Local Coach',
      suggestions: [{ name: 'Local Coach (99999)', wscid: 99999 }],
      fetchedById: { 99999: intSummary },
    });
    expect(belowThreshold.status).toBe('ambiguous');
    if (belowThreshold.status === 'ambiguous') {
      expect(belowThreshold.reason).toBe('below_auto_match_threshold');
    }

    // Partial nickname match (Abi -> Abigail) -> ambiguous
    const partial = evaluateWsdcAutoMatch({
      queryName: 'Abi Vogels',
      suggestions: [{ name: 'Abigail Vogels (12720)', wscid: 12720 }],
    });
    expect(partial.status).toBe('ambiguous');
    if (partial.status === 'ambiguous') {
      expect(partial.reason).toBe('partial_name_match');
    }

    // Multiple exact namesakes -> ambiguous
    const multi = evaluateWsdcAutoMatch({
      queryName: 'John Smith',
      suggestions: [
        { name: 'John Smith (1001)', wscid: 1001 },
        { name: 'John Smith (2002)', wscid: 2002 },
      ],
    });
    expect(multi.status).toBe('ambiguous');
    if (multi.status === 'ambiguous') {
      expect(multi.reason).toBe('multiple_exact_matches');
    }

    // Alias match (Alyssa McKeever via Alyssa Glanville) -> auto_verified
    const alyssa = { ...ben, wsdcId: 5555, registryName: 'Alyssa Glanville' };
    const aliasMatch = evaluateWsdcAutoMatch({
      queryName: 'Alyssa McKeever',
      aliasNames: ['Alyssa McKeever', 'Alyssa Glanville'],
      suggestions: [{ name: 'Alyssa Glanville (5555)', wscid: 5555 }],
      fetchedById: { 5555: alyssa },
    });
    expect(aliasMatch.status).toBe('auto_verified');

    // No suggestions -> not_found
    expect(evaluateWsdcAutoMatch({ queryName: 'Unknown Person', suggestions: [] }).status).toBe('not_found');
  });

  it('computes division progress thresholds and returns null for ALS/CHMP', () => {
    const nov = getWsdcDivisionProgress('NOV', 20);
    expect(nov?.canMoveUp).toBe(true);
    expect(nov?.toMandatory).toBe(10);
    const adv = getWsdcDivisionProgress('ADV', 49);
    expect(adv?.toAdvance).toBe(11);
    expect(adv?.toMandatory).toBe(41);
    expect(getWsdcDivisionProgress('ALS', 100)).toBeNull();
    expect(getWsdcDivisionProgress('CHMP', 500)).toBeNull();
  });

  it('validates summary JSON and compares history payloads ignoring generatedAt', () => {
    const ben = parseWsdcLookupResponse(BEN_MORRIS_FIXTURE)!.summary;
    expect(parseWsdcSummaryJson(JSON.stringify(ben))?.wsdcId).toBe(3125);
    expect(parseWsdcSummaryJson('invalid')).toBeNull();
    expect(parseWsdcSummaryJson('')).toBeNull();

    const a: WsdcHistoryPayload = {
      generatedAt: '2026-01-01T00:00:00Z',
      events: { '1': ['Test', 'Berlin'] },
      pros: { 'ben-morris': { id: 3125, rows: [['2026-01', 1, 'CHMP', 'L', '1', 12]] } },
    };
    const b: WsdcHistoryPayload = { ...a, generatedAt: '2026-12-30T00:00:00Z' };
    const c: WsdcHistoryPayload = {
      ...a,
      pros: { 'ben-morris': { id: 3125, rows: [['2026-02', 1, 'CHMP', 'L', '2', 10]] } },
    };
    expect(wsdcHistoryPayloadEqual(a, b)).toBe(true);
    expect(wsdcHistoryPayloadEqual(a, c)).toBe(false);
    expect(wsdcHistoryPayloadEqual(null, a)).toBe(false);
  });

  it('expands German umlaut digraphs and builds 2-word/parenthetical autocomplete queries', () => {
    expect(normalizeWsdcGermanDigraphName('Katja Röß')).toBe('katja roess');
    expect(normalizeWsdcGermanDigraphName('Bianca Schöttler')).toBe('bianca schoettler');

    expect(buildWsdcAutocompleteQueries(['Maïna Vila Cobarsi'])).toEqual([
      'maina vila cobarsi',
      'maina vila',
      'maina cobarsi',
    ]);
    const katjaQueries = buildWsdcAutocompleteQueries(['Katja Röß']);
    expect(katjaQueries).toContain('katja ross');
    expect(katjaQueries).toContain('katja roess');

    const stellaQueries = buildWsdcAutocompleteQueries(['Stella Maria Noldin (Schletterer)']);
    expect(stellaQueries).toContain('stella maria noldin');
    expect(stellaQueries).toContain('stella noldin');

    expect(getProWsdcSearchAliases('kenneth-rutland', 'Kenneth Rutland')).toContain('Ken Rutland');
  });

  it('matches German digraphs, 3-word names, reordered tokens, and parenthetical maiden names safely', () => {
    const ben = parseWsdcLookupResponse(BEN_MORRIS_FIXTURE)!.summary;

    const katja = evaluateWsdcAutoMatch({
      queryName: 'Katja Röß',
      suggestions: [{ name: 'Katja Roess (11462)', wscid: 11462 }],
      fetchedById: {
        11462: {
          ...ben,
          wsdcId: 11462,
          registryName: 'Katja Roess',
          primary: { ...ben.primary, required: 'ADV', highestDivision: 'ADV', highestDivisionName: 'Advanced' },
        },
      },
    });
    expect(katja.status).toBe('auto_verified');

    const maina = evaluateWsdcAutoMatch({
      queryName: 'Maïna Vila Cobarsi',
      suggestions: [{ name: 'Maina Vila Cobarsi (11162)', wscid: 11162 }],
      fetchedById: {
        11162: { ...ben, wsdcId: 11162, registryName: 'Maina Vila Cobarsi' },
      },
    });
    expect(maina.status).toBe('auto_verified');

    const wee = evaluateWsdcAutoMatch({
      queryName: 'Wee Tze Yi',
      suggestions: [
        { name: 'Tze Ming Wee (9285)', wscid: 9285 },
        { name: 'Tze Yi Wee (8785)', wscid: 8785 },
      ],
      fetchedById: {
        8785: { ...ben, wsdcId: 8785, registryName: 'Tze Yi Wee' },
      },
    });
    expect(wee.status).toBe('auto_verified');
    if (wee.status === 'auto_verified') {
      expect(wee.wscid).toBe(8785);
    }

    const benedetta = evaluateWsdcAutoMatch({
      queryName: 'Benedetta Fighera',
      suggestions: [{ name: 'Fighera Benedetta (25568)', wscid: 25568 }],
      fetchedById: {
        25568: {
          ...ben,
          wsdcId: 25568,
          registryName: 'Fighera Benedetta',
          primary: { ...ben.primary, required: 'INT', highestDivision: 'INT', highestDivisionName: 'Intermediate' },
        },
      },
    });
    expect(benedetta.status).toBe('ambiguous');
    if (benedetta.status === 'ambiguous') {
      expect(benedetta.reason).toBe('below_auto_match_threshold');
    }

    const stella = evaluateWsdcAutoMatch({
      queryName: 'Stella Maria Noldin (Schletterer)',
      suggestions: [{ name: 'Stella Maria Noldin (14459)', wscid: 14459 }],
      fetchedById: {
        14459: {
          ...ben,
          wsdcId: 14459,
          registryName: 'Stella Maria Noldin',
          primary: { ...ben.primary, required: 'ALS', highestDivision: 'ALS', highestDivisionName: 'All-Star' },
        },
      },
    });
    expect(stella.status).toBe('auto_verified');

    // Without alias, partial nickname still stays ambiguous (partial_name_match)
    const abi = evaluateWsdcAutoMatch({
      queryName: 'Abi Vogels',
      suggestions: [{ name: 'Abigail Vogels (12720)', wscid: 12720 }],
    });
    expect(abi.status).toBe('ambiguous');
    if (abi.status === 'ambiguous') {
      expect(abi.reason).toBe('partial_name_match');
    }
  });

  it('builds linear monthly cumulative series, extracts division milestones, and staggers tight labels', () => {
    expect(ymToMonths('2026-01')).toBe(2026 * 12);
    expect(ymToMonths('invalid')).toBeNaN();

    const rows: WsdcHistoryRow[] = [
      ['2012-11', 1, 'ADV', 'F', '1', 8],
      ['2012-11', 2, 'INT', 'F', '2', 6],
      ['2012-03', 3, 'INT', 'F', '3', 4],
      ['2011-08', 4, 'NOV', 'F', '1', 15],
      ['2011-07', 5, 'NEW', 'F', '1', 10],
      ['2011-03', 6, 'NEW', 'F', '5', 1],
      ['2025-01', 7, 'SPH', 'F', '1', 12], // side division ignored for main milestones
      ['2025-02', 8, 'INT', 'L', '1', 4], // other role ignored
      ['2025-03', 9, 'ALS', 'F', 'F', 0], // non-scoring row ignored
    ];

    const followerSeries = buildWsdcMonthlyCumulativeSeries(rows, 'F');
    expect(followerSeries.map((p) => [p.ym, p.cum])).toEqual([
      ['2011-03', 1],
      ['2011-07', 11],
      ['2011-08', 26],
      ['2012-03', 30],
      ['2012-11', 44],
      ['2025-01', 56],
    ]);

    const milestones = extractWsdcDivisionMilestones(rows, 'F');
    expect(milestones.map((m) => [m.code, m.ym, m.cum])).toEqual([
      ['NEW', '2011-03', 1],
      ['NOV', '2011-08', 26],
      ['INT', '2012-03', 30],
      ['ADV', '2012-11', 44],
    ]);

    const minM = ymToMonths('2011-03');
    const maxM = ymToMonths('2014-03');
    const xOf = (m: number) => 40 + ((m - minM) / (maxM - minM)) * 300;
    const laidOut = layoutStaggeredMilestones(milestones, xOf, 58, 322, 44);
    // NEW (40) -> NOV (81.7, gap 41.7 < 44 -> row 1) -> INT (140, gap 100 -> row 0) -> ADV (206.7, gap 66.7 -> row 0)
    expect(laidOut.map((m) => m.row)).toEqual([0, 1, 0, 0]);
    expect(laidOut[0].labelX).toBe(58);

    // Bei längerem Zeitraum (6 Jahre) liegen auch INT und ADV < 44px auseinander -> abwechselnd 2 Zeilen
    const maxM6 = ymToMonths('2017-03');
    const xOf6 = (m: number) => 40 + ((m - minM) / (maxM6 - minM)) * 300;
    const laidOut6 = layoutStaggeredMilestones(milestones, xOf6, 58, 322, 44);
    expect(laidOut6.map((m) => m.row)).toEqual([0, 1, 0, 1]);
  });
});
