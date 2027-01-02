import { describe, expect, it } from 'vitest';
import {
  ALL_MONITORED_COUNTRIES,
  COURSE_MONITORED_COUNTRIES,
  CRAWLER_SOURCES,
  PRO_MONITORED_COUNTRIES,
  SOCIAL_MONITORED_COUNTRIES,
  computeCountryEventStats,
  formatCountryEventSummary,
  getCrawlerSourcesForCountry,
  isCountryMonitoredForRadar,
} from './coverageScope.ts';
import {
  buildEventsFallbackUpdateMap,
  computeCountryFreshness,
  computeIdleCrawlerHints,
  extractLastRunBySource,
  freshnessSortRank,
  pickNewerIso,
} from './countryFreshness.ts';
import { EXPECTED_RUN_INTERVAL_HOURS, type SourceRanking } from './runAnalytics.ts';
import type { WcsEvent } from './types.ts';

const NOW = new Date('2026-12-29T12:00:00Z');
const RECENT_RUN = '2026-12-28T12:00:00Z'; // 24h ago
const OLD_RUN = '2026-12-01T12:00:00Z'; // 28d ago

function makeEvent(partial: Partial<WcsEvent>): WcsEvent {
  return {
    id: partial.id ?? 'ev-1',
    status: 'aktiv',
    datum: '2027-01-15',
    endDatum: '',
    uhrzeit: '20:00',
    titel: 'Test Event',
    kategorie: 'party',
    region: 'Berlin',
    regionLabel: 'Berlin',
    distanceKm: 250,
    countryCode: 'DE',
    ort: 'Berlin',
    veranstalter: 'Club',
    preis: '',
    quelle: '',
    beschreibung: '',
    hinzugefuegt_am: '2026-12-20',
    wsdc: false,
    pro: false,
    website: '',
    anmeldung: '',
    wiederholung: '',
    lat: 52.52,
    lng: 13.4,
    ...partial,
  };
}

function allActiveRuns(ts = RECENT_RUN): Record<string, string> {
  const map: Record<string, string> = {};
  for (const spec of CRAWLER_SOURCES) {
    if (spec.scheduleStatus === 'active') {
      map[spec.source] = ts;
    }
  }
  return map;
}

describe('coverageScope central crawler registry', () => {
  it('keeps every active CRAWLER_SOURCES entry synced with EXPECTED_RUN_INTERVAL_HOURS', () => {
    for (const spec of CRAWLER_SOURCES) {
      if (spec.scheduleStatus !== 'active') continue;
      expect(EXPECTED_RUN_INTERVAL_HOURS[spec.source], `missing ${spec.source}`).toBe(
        spec.expectedRunHours,
      );
    }
  });

  it('derives Pro, Social, and Course country sets completely', () => {
    for (const cc of ['DE', 'AT', 'CH', 'NL', 'BE', 'LU', 'FR', 'GB', 'US', 'CA', 'AU', 'NZ', 'JP', 'BR', 'BY', 'UA']) {
      expect(PRO_MONITORED_COUNTRIES.has(cc), `pro missing ${cc}`).toBe(true);
    }
    for (const cc of ['DE', 'AT', 'CH', 'LI', 'NL', 'FR', 'BE', 'LU', 'GB', 'IE', 'ES', 'PT', 'SE', 'NO', 'DK', 'FI', 'IS', 'PL', 'CZ', 'HU', 'SK', 'EE', 'LV', 'LT', 'IT', 'SI', 'HR', 'RO', 'BG', 'GR', 'CA', 'AU', 'NZ', 'US', 'UA', 'BY', 'MD', 'TR', 'IL', 'JP', 'SG', 'KR', 'TW', 'HK', 'MY']) {
      expect(SOCIAL_MONITORED_COUNTRIES.has(cc), `social missing ${cc}`).toBe(true);
    }
    for (const cc of ['DE', 'AT', 'PL', 'FR', 'CH', 'BE', 'SE', 'NO', 'FI', 'DK', 'IS', 'NL', 'LU', 'GB', 'IE', 'HU', 'CZ', 'SK', 'EE', 'LV', 'LT', 'IT', 'ES', 'PT', 'SI', 'HR', 'RO', 'BG', 'GR', 'CA', 'AU', 'NZ', 'US', 'UA', 'BY', 'MD', 'TR', 'IL', 'JP', 'SG', 'KR', 'TW', 'HK', 'MY']) {
      expect(COURSE_MONITORED_COUNTRIES.has(cc), `course missing ${cc}`).toBe(true);
    }
    expect(ALL_MONITORED_COUNTRIES.size).toBeGreaterThanOrEqual(SOCIAL_MONITORED_COUNTRIES.size);
  });

  it('maps EU countries to wsdc_pro and non-EU countries to wsdc_global', () => {
    expect(getCrawlerSourcesForCountry('DE', 'wsdc').map((s) => s.source)).toEqual(['wsdc_pro']);
    expect(getCrawlerSourcesForCountry('FR', 'wsdc').map((s) => s.source)).toEqual(['wsdc_pro']);
    expect(getCrawlerSourcesForCountry('US', 'wsdc').map((s) => s.source)).toEqual(['wsdc_global']);
    expect(getCrawlerSourcesForCountry('JP', 'wsdc').map((s) => s.source)).toEqual(['wsdc_global']);
  });

  it('supports workshop, other, course, and all radar monitoring checks', () => {
    expect(isCountryMonitoredForRadar('DE', 'course')).toBe(true);
    expect(isCountryMonitoredForRadar('DE', 'workshop')).toBe(true);
    expect(isCountryMonitoredForRadar('DE', 'other')).toBe(true);
    expect(isCountryMonitoredForRadar('BR', 'pro')).toBe(true);
    expect(isCountryMonitoredForRadar('BR', 'social')).toBe(false);
    expect(isCountryMonitoredForRadar('BR', 'workshop')).toBe(false);
    expect(isCountryMonitoredForRadar('BR', 'other')).toBe(false);
    expect(isCountryMonitoredForRadar('BR', 'all')).toBe(true);
    expect(isCountryMonitoredForRadar('ZZ', 'all')).toBe(false);
  });

  it('counts workshop, course, and other (sonstiges) buckets and normalizes UK to GB', () => {
    const map = computeCountryEventStats([
      makeEvent({ id: '1', countryCode: 'UK', wsdc: true, kategorie: 'festival' }),
      makeEvent({ id: '2', countryCode: 'GB', pro: true, kategorie: 'workshop' }),
      makeEvent({ id: '3', countryCode: 'GB', kategorie: 'party' }),
      makeEvent({ id: '4', countryCode: 'GB', kategorie: 'workshop' }),
      makeEvent({ id: '5', countryCode: 'GB', kategorie: 'festival' }),
      makeEvent({ id: '6', countryCode: 'GB', kategorie: 'kurs' }),
      makeEvent({ id: '7', countryCode: 'GB', kategorie: 'sonstiges' }),
    ]);
    expect(map.has('UK')).toBe(false);
    const gb = map.get('GB');
    expect(gb).toEqual({
      wsdc: 1,
      pro: 1,
      social: 1,
      workshop: 2,
      course: 1,
      other: 1,
    });
    expect(formatCountryEventSummary(gb)).toBe(
      '1 WSDC · 1 Pro · 1 Socials · 2 Workshops · 1 Kurse · 1 Sonst.',
    );
    expect(
      formatCountryEventSummary({ wsdc: 1, pro: 0, social: 2, workshop: 0, course: 0, other: 0 }),
    ).toBe('1 WSDC · 2 Socials');
  });
});

describe('countryFreshness helpers', () => {
  it('picks newer ISO and date-only timestamps safely', () => {
    expect(pickNewerIso('2026-12-20', '2026-12-20T05:00:00Z')).toBe('2026-12-20T05:00:00Z');
    expect(pickNewerIso('invalid', '2026-12-10')).toBe('2026-12-10');
    expect(pickNewerIso(null, undefined)).toBeNull();
  });

  it('extracts lastRunBySource cleanly and avoids false positives on empty analytics payloads', () => {
    expect(extractLastRunBySource(null)).toEqual({ lastRunBySource: {}, hasRunAnalytics: false });
    expect(extractLastRunBySource({} as Record<string, never>)).toEqual({
      lastRunBySource: {},
      hasRunAnalytics: false,
    });
    expect(
      extractLastRunBySource({
        overdue: [{ source: 'regional', lastRunAt: RECENT_RUN }],
      }),
    ).toEqual({
      lastRunBySource: { regional: RECENT_RUN },
      hasRunAnalytics: true,
    });
    expect(
      extractLastRunBySource({
        lastRunBySource: { regional: RECENT_RUN, wsdc_pro: OLD_RUN },
        overdue: [{ source: 'regional', lastRunAt: OLD_RUN }],
      }),
    ).toEqual({
      lastRunBySource: { regional: RECENT_RUN, wsdc_pro: OLD_RUN },
      hasRunAnalytics: true,
    });
  });

  it('builds fallback update map from lastVerifiedAt and hinzugefuegt_am', () => {
    const map = buildEventsFallbackUpdateMap([
      makeEvent({ countryCode: 'FR', lastVerifiedAt: '2026-12-10', hinzugefuegt_am: '2026-12-01' }),
      makeEvent({ countryCode: 'FR', lastVerifiedAt: '', hinzugefuegt_am: '2026-12-22' }),
      makeEvent({ countryCode: 'UK', lastVerifiedAt: '2026-12-15', hinzugefuegt_am: '' }),
    ]);
    expect(map.get('FR')).toBe('2026-12-22');
    expect(map.get('GB')).toBe('2026-12-15');
  });

  it('classifies unmonitored, overdue, seed-only, stale, and ok countries accurately', () => {
    const runs = allActiveRuns();

    const unmonitored = computeCountryFreshness({
      isoCode: 'ZZ',
      radar: 'all',
      eventCountForRadar: 0,
      now: NOW,
      hasRunAnalytics: true,
      lastRunBySource: runs,
    });
    expect(unmonitored.level).toBe('unmonitored');

    const okFr = computeCountryFreshness({
      isoCode: 'FR',
      radar: 'all',
      eventCountForRadar: 10,
      now: NOW,
      hasRunAnalytics: true,
      lastRunBySource: runs,
      countryActivity: {
        lastChangeAt: '2026-12-26T10:00:00Z',
        changesInWindow: 4,
        createdInWindow: 1,
        lastVerifiedAt: null,
        lastEventUpdatedAt: null,
      },
    });
    expect(okFr.level).toBe('ok');
    expect(okFr.changesInWindow).toBe(4);
    expect(okFr.daysSinceDataUpdate).toBe(3);

    const noAnalyticsDe = computeCountryFreshness({
      isoCode: 'DE',
      radar: 'all',
      eventCountForRadar: 200,
      now: NOW,
      hasRunAnalytics: false,
      lastRunBySource: {},
    });
    expect(noAnalyticsDe.level).toBe('ok');
    expect(noAnalyticsDe.overdueSources).toEqual([]);

    const overdueDe = computeCountryFreshness({
      isoCode: 'DE',
      radar: 'all',
      eventCountForRadar: 200,
      now: NOW,
      hasRunAnalytics: true,
      lastRunBySource: { ...runs, regional: '2026-12-25T00:00:00Z' },
    });
    expect(overdueDe.level).toBe('overdue');
    expect(overdueDe.overdueSources.map((s) => s.source)).toContain('regional');

    const activeUs = computeCountryFreshness({
      isoCode: 'US',
      radar: 'all',
      eventCountForRadar: 373,
      now: NOW,
      hasRunAnalytics: true,
      lastRunBySource: runs,
    });
    expect(activeUs.level).toBe('ok');

    const activeCaSocial = computeCountryFreshness({
      isoCode: 'CA',
      radar: 'social',
      eventCountForRadar: 10,
      now: NOW,
      hasRunAnalytics: true,
      lastRunBySource: runs,
    });
    expect(activeCaSocial.level).toBe('ok');

    const syntheticSeedSources = [
      {
        source: 'socials_pilot_seed',
        radar: 'social' as const,
        countries: ['CA'],
        expectedRunHours: 24 * 9,
        rotationSlots: 1,
        scheduleStatus: 'seed-only' as const,
        promptFile: 'prompts/update_socials_ca.txt',
      },
    ];
    const seedOnlyUs = computeCountryFreshness({
      isoCode: 'CA',
      radar: 'all',
      eventCountForRadar: 10,
      now: NOW,
      hasRunAnalytics: true,
      lastRunBySource: runs,
      crawlerSources: syntheticSeedSources,
    });
    expect(seedOnlyUs.level).toBe('seed-only');

    const seedOnlyCaSocial = computeCountryFreshness({
      isoCode: 'CA',
      radar: 'social',
      eventCountForRadar: 10,
      now: NOW,
      hasRunAnalytics: true,
      lastRunBySource: runs,
      crawlerSources: syntheticSeedSources,
    });
    expect(seedOnlyCaSocial.level).toBe('seed-only');

    const staleNl = computeCountryFreshness({
      isoCode: 'NL',
      radar: 'all',
      eventCountForRadar: 10,
      now: NOW,
      hasRunAnalytics: true,
      lastRunBySource: runs,
      countryActivity: {
        lastChangeAt: '2026-10-01T10:00:00Z',
        changesInWindow: 0,
        createdInWindow: 0,
        lastVerifiedAt: null,
        lastEventUpdatedAt: null,
      },
    });
    expect(staleNl.level).toBe('stale');
    expect(staleNl.staleThresholdDays).toBe(30);

    const smallOkNl = computeCountryFreshness({
      isoCode: 'NL',
      radar: 'all',
      eventCountForRadar: 2,
      now: NOW,
      hasRunAnalytics: true,
      lastRunBySource: runs,
      countryActivity: {
        lastChangeAt: '2026-10-01T10:00:00Z',
        changesInWindow: 0,
        createdInWindow: 0,
        lastVerifiedAt: null,
        lastEventUpdatedAt: null,
      },
    });
    expect(smallOkNl.level).toBe('ok');

    expect(freshnessSortRank(overdueDe)).toBeGreaterThan(freshnessSortRank(staleNl));
    expect(freshnessSortRank(staleNl)).toBeGreaterThan(freshnessSortRank(seedOnlyUs));
    expect(freshnessSortRank(seedOnlyUs)).toBeGreaterThan(freshnessSortRank(okFr));
    expect(freshnessSortRank(okFr)).toBeGreaterThan(freshnessSortRank(unmonitored));
  });

  it('computes idle crawler hints for active sources with >=3 runs and >=80% empty rate', () => {
    const mk = (source: string, runs: number, emptyRate: number, avgChanges = 0.2): SourceRanking => ({
      source,
      runs,
      emptyRuns: Math.round((runs * emptyRate) / 100),
      emptyRate,
      avgChanges,
      totalCreated: 0,
      totalChanges: 1,
      failed: 0,
      lastRunAt: RECENT_RUN,
    });
    const hints = computeIdleCrawlerHints([
      mk('maintain_benelux', 4, 80),
      mk('maintain_eu_nord', 5, 100, 0),
      mk('maintain_at_ch_li', 2, 100, 0),
      mk('maintain_de_west', 6, 40, 2.5),
      mk('courses_pilot_seed', 5, 100, 0), // seed-only -> ignored
    ], [
      ...CRAWLER_SOURCES,
      {
        source: 'courses_pilot_seed',
        radar: 'course',
        countries: ['ZZ'],
        expectedRunHours: 24 * 9,
        rotationSlots: 1,
        scheduleStatus: 'seed-only',
        promptFile: 'prompts/pilot.txt',
      },
    ]);
    expect(hints.map((h) => h.source)).toEqual(['maintain_eu_nord', 'maintain_benelux']);
  });
});
