import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIMELINE_FILTER,
  buildTimelineSearch,
  detectTimelineConflicts,
  filterTimelineEvents,
  formatTimelineDateBadge,
  getAvailableTimelineYears,
  getCountryFlag,
  getCountryNameDe,
  getTimelineFacetCounts,
  getWeekendKey,
  groupTimelineEventsByMonth,
  isTimelineEligibleEvent,
  readTimelineFilterFromSearch,
} from './timeline.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'ev-1',
    status: 'aktiv',
    datum: '2027-03-12',
    endDatum: '2027-03-14',
    uhrzeit: '',
    titel: 'Test Event',
    kategorie: 'festival',
    region: 'berlin',
    regionLabel: 'Berlin · ~285 km',
    distanceKm: 285,
    countryCode: 'DE',
    ort: 'Berlin',
    veranstalter: 'Test Org',
    preis: '',
    quelle: '',
    beschreibung: '',
    hinzugefuegt_am: '',
    wsdc: true,
    pro: false,
    website: '',
    anmeldung: '',
    wiederholung: '',
    lat: 52.52,
    lng: 13.405,
    ...overrides,
  };
}

describe('timeline helpers', () => {
  it('converts ISO country codes including UK and EU into flag emojis and German names', () => {
    expect(getCountryFlag('DE')).toBe('🇩🇪');
    expect(getCountryFlag('AT')).toBe('🇦🇹');
    expect(getCountryFlag('CH')).toBe('🇨🇭');
    expect(getCountryFlag('UK')).toBe('🇬🇧');
    expect(getCountryFlag('EU')).toBe('🇪🇺');
    expect(getCountryFlag('')).toBe('🌍');

    expect(getCountryNameDe('DE')).toBe('Deutschland');
    expect(getCountryNameDe('UK')).toBe('Vereinigtes Königreich');
    expect(getCountryNameDe('FR')).toBe('Frankreich');
  });

  it('selects only dated WSDC and Pro events as timeline-eligible', () => {
    expect(isTimelineEligibleEvent(makeEvent({ wsdc: true, pro: false, datum: '2027-03-12' }))).toBe(true);
    expect(isTimelineEligibleEvent(makeEvent({ wsdc: false, pro: true, datum: '2027-03-12' }))).toBe(true);
    expect(isTimelineEligibleEvent(makeEvent({ wsdc: false, pro: false, datum: '2027-03-12' }))).toBe(false);
    expect(isTimelineEligibleEvent(makeEvent({ wsdc: true, pro: false, datum: '' }))).toBe(false);
  });

  it('maps Friday, Saturday, and Sunday to the same Saturday weekend key', () => {
    // 2027-03-12 is Friday, 2027-03-13 is Saturday, 2027-03-14 is Sunday
    expect(getWeekendKey('2027-03-12')).toBe('2027-03-13');
    expect(getWeekendKey('2027-03-13')).toBe('2027-03-13');
    expect(getWeekendKey('2027-03-14')).toBe('2027-03-13');
    // 2027-03-11 is Thursday
    expect(getWeekendKey('2027-03-11')).toBeNull();
  });

  it('detects weekend conflicts even when one event is Fri-Sat and another is Sun only', () => {
    const evA = makeEvent({
      id: 'ev-a',
      titel: 'Berlin WSDC',
      datum: '2027-03-12',
      endDatum: '2027-03-13',
      region: 'berlin',
      wsdc: true,
    });
    const evB = makeEvent({
      id: 'ev-b',
      titel: 'Hannover Pro Sunday',
      datum: '2027-03-14',
      endDatum: '',
      region: 'hannover',
      regionLabel: 'Hannover · 0 km',
      wsdc: false,
      pro: true,
    });
    const evC = makeEvent({
      id: 'ev-c',
      titel: 'Next Weekend Event',
      datum: '2027-03-19',
      endDatum: '2027-03-21',
      region: 'hamburg',
      wsdc: true,
    });

    const conflicts = detectTimelineConflicts([evA, evB, evC]);
    expect(conflicts.has('ev-a')).toBe(true);
    expect(conflicts.get('ev-a')?.peers.map((p) => p.id)).toEqual(['ev-b']);
    expect(conflicts.has('ev-b')).toBe(true);
    expect(conflicts.get('ev-b')?.peers.map((p) => p.id)).toEqual(['ev-a']);
    expect(conflicts.has('ev-c')).toBe(false);
  });

  it('formats compact timeline date badges for single-day, same-month and cross-month events', () => {
    expect(formatTimelineDateBadge({ datum: '2027-01-16', endDatum: '' })).toEqual({
      dateText: '16.01.',
      weekdayText: 'Sa',
    });
    expect(formatTimelineDateBadge({ datum: '2027-01-22', endDatum: '2027-01-24' })).toEqual({
      dateText: '22.–24.01.',
      weekdayText: 'Fr–So',
    });
    expect(formatTimelineDateBadge({ datum: '2026-12-30', endDatum: '2027-01-04' })).toEqual({
      dateText: '30.12.–04.01.',
      weekdayText: 'Mi–Mo',
    });
  });

  it('filters by type, region, year, search and groups by month with counts', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'de-wsdc', titel: 'German Open', datum: '2027-07-08', endDatum: '2027-07-11', countryCode: 'DE', wsdc: true, pro: false }),
      makeEvent({ id: 'at-wsdc', titel: 'SwingVester', datum: '2026-12-30', endDatum: '2027-01-04', region: 'wels', regionLabel: 'Wels (AT) · ~675 km', countryCode: 'AT', wsdc: true, pro: false }),
      makeEvent({ id: 'fr-wsdc', titel: 'Paris Open', datum: '2027-07-09', endDatum: '2027-07-11', region: 'paris', regionLabel: 'Paris (FR)', countryCode: 'FR', wsdc: true, pro: false }),
      makeEvent({ id: 'de-pro', titel: 'Chaos Swing', datum: '2027-01-22', endDatum: '2027-01-24', region: 'dresden', regionLabel: 'Dresden · ~305 km', countryCode: 'DE', wsdc: false, pro: true, trainer: 'Joscha Brick' }),
      makeEvent({ id: 'reg-party', titel: 'Regional Party', datum: '2027-01-23', endDatum: '', region: 'hannover', countryCode: 'DE', wsdc: false, pro: false }),
    ];

    expect(getAvailableTimelineYears(events, 'dach', 'all')).toEqual([2026, 2027]);

    const dachAll = filterTimelineEvents(events, DEFAULT_TIMELINE_FILTER);
    expect(dachAll.map((e) => e.id)).toEqual(['at-wsdc', 'de-pro', 'de-wsdc']);

    const euAll = filterTimelineEvents(events, { ...DEFAULT_TIMELINE_FILTER, region: 'eu' });
    const euGroups = groupTimelineEventsByMonth(euAll);
    const julyGroup = euGroups.find((g) => g.monthKey === '2027-07');
    expect(julyGroup?.items.length).toBe(2);
    expect(julyGroup?.conflictCount).toBe(2);

    const trainerMatch = filterTimelineEvents(events, {
      ...DEFAULT_TIMELINE_FILTER,
      search: 'Joscha',
    });
    expect(trainerMatch.map((e) => e.id)).toEqual(['de-pro']);

    const counts = getTimelineFacetCounts(events, DEFAULT_TIMELINE_FILTER);
    expect(counts.byType).toEqual({ all: 3, wsdc: 2, pro: 1 });
    expect(counts.byRegion).toEqual({ de: 2, dach: 3, eu: 4 });
  });

  it('round-trips URL query parameters cleanly', () => {
    const filter = {
      type: 'wsdc' as const,
      region: 'de' as const,
      year: 2027 as const,
      search: 'Berlin',
    };
    const qs = buildTimelineSearch(filter);
    expect(qs).toBe('?type=wsdc&region=de&year=2027&q=Berlin');
    expect(readTimelineFilterFromSearch(qs)).toEqual(filter);
    expect(buildTimelineSearch(DEFAULT_TIMELINE_FILTER)).toBe('');
    expect(readTimelineFilterFromSearch('')).toEqual(DEFAULT_TIMELINE_FILTER);
  });

  it('ignores parent-child pairs in conflict detection and distinguishes weekday vs weekend conflicts', () => {
    const parentWorkshop = makeEvent({
      id: 'ws-1',
      titel: 'Hannover Pro Weekend',
      datum: '2027-02-13',
      endDatum: '2027-02-14',
      wsdc: false,
      pro: true,
    });
    const childParty = makeEvent({
      id: 'party-1',
      titel: 'Hannover Samstagsparty',
      datum: '2027-02-13',
      endDatum: '',
      parentId: 'ws-1',
      wsdc: false,
      pro: false,
      kategorie: 'party',
    });
    const weekdayA = makeEvent({
      id: 'wed-1',
      titel: 'Mittwochs-Social A',
      datum: '2027-02-17',
      endDatum: '',
      wsdc: false,
      pro: false,
    });
    const weekdayB = makeEvent({
      id: 'wed-2',
      titel: 'Mittwochs-Social B',
      datum: '2027-02-17',
      endDatum: '',
      wsdc: false,
      pro: false,
    });

    const conflicts = detectTimelineConflicts([parentWorkshop, childParty, weekdayA, weekdayB]);
    expect(conflicts.has('ws-1')).toBe(false);
    expect(conflicts.has('party-1')).toBe(false);
    expect(conflicts.get('wed-1')?.sameWeekend).toBe(false);
    expect(conflicts.get('wed-1')?.peers.map((p) => p.id)).toEqual(['wed-2']);
  });
});
