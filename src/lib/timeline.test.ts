import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIMELINE_FILTER,
  areSameDayEventsTimeCompatible,
  buildTimelineMonthBlocks,
  buildTimelineSearch,
  detectTimelineConflicts,
  filterTimelineEvents,
  formatTimelineDateBadge,
  getAvailableTimelineYears,
  getCountryFlag,
  getCountryNameDe,
  getTimelineFacetCounts,
  getTimelineYearsFromEvents,
  getWeekendKey,
  groupTimelineEventsByMonth,
  isTimelineEligibleEvent,
  parseEventTimeRangeMinutes,
  prepareTimelineEvents,
  readTimelineFilterFromSearch,
  sliceTimelineMonthBlocks,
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
    expect(counts.byRegion).toEqual({ de: 2, dach: 3, eu: 4, all: 4 });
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

  it('auto-expands monthly-nth series, expands bounded weekly courses only when enabled, and excludes unbounded weekly courses', () => {
    const monthlyParty = makeEvent({
      id: 'monthly-party',
      titel: 'WCS Party Hannover',
      datum: '',
      endDatum: '',
      wiederholung: 'Jeden 3. Freitag im Monat',
      kategorie: 'party',
      region: 'hannover',
      wsdc: false,
      pro: false,
    });
    const boundedCourse = makeEvent({
      id: 'spokusa-27164',
      titel: 'WCS Anfänger 27164',
      datum: '2027-01-11',
      endDatum: '2027-03-15',
      wiederholung: 'Montags',
      kategorie: 'kurs',
      region: 'hannover',
      wsdc: false,
      pro: false,
    });
    const unboundedCourse = makeEvent({
      id: 'weekly-open',
      titel: 'Offener Dienstags-Kurs',
      datum: '2026-09-01',
      endDatum: '',
      wiederholung: 'Dienstags',
      kategorie: 'kurs',
      region: 'hannover',
      wsdc: false,
      pro: false,
    });
    const fridayWorkshop = makeEvent({
      id: 'fri-ws',
      titel: 'Freitags-Workshop',
      datum: '2027-01-15',
      endDatum: '',
      wiederholung: '',
      kategorie: 'workshop',
      region: 'hannover',
      wsdc: false,
      pro: true,
    });

    const allEvents = [monthlyParty, boundedCourse, unboundedCourse, fridayWorkshop];

    // Standardmodus (includeRecurring = false): Monats-Party automatisch ausgerollt (3 Monate),
    // befristeter und unbefristeter wöchentlicher Kurs gezählt aber versteckt.
    const defaultPrepared = prepareTimelineEvents(allEvents, {
      todayIso: '2027-01-01',
      monthlyHorizonMonths: 3,
      weeklyHorizonMonths: 3,
      includeRecurring: false,
    });
    expect(defaultPrepared.hiddenRecurringCount).toBe(2);
    expect(defaultPrepared.hiddenUndatedCount).toBe(0);
    const monthlyInstances = defaultPrepared.items.filter((i) => i.event.id === 'monthly-party');
    expect(monthlyInstances.map((i) => i.event.datum)).toEqual([
      '2027-01-15',
      '2027-02-19',
      '2027-03-19',
    ]);
    expect(monthlyInstances[0].occurrenceLabel).toBe('Monatlich');
    expect(monthlyInstances[0].sourceEvent.datum).toBe('');

    // Tages-Konflikt: 3. Freitag (2027-01-15) kollidiert mit Freitags-Workshop (2027-01-15)
    const groupsDefault = groupTimelineEventsByMonth(defaultPrepared.items);
    const janGroup = groupsDefault.find((g) => g.monthKey === '2027-01');
    const janMonthly = janGroup?.items.find((i) => i.event.id === 'monthly-party');
    expect(janMonthly?.conflict?.peers.map((p) => p.id)).toEqual(['fri-ws']);

    // Mit Kurstermine aktiv (includeRecurring = true): alle 10 Montage von SPOKUSA 27164
    // UND unbefristeter wöchentlicher Kurs (3 Monate voraus) sichtbar
    const withCourses = prepareTimelineEvents(allEvents, {
      todayIso: '2027-01-01',
      monthlyHorizonMonths: 3,
      weeklyHorizonMonths: 3,
      includeRecurring: true,
    });
    expect(withCourses.hiddenRecurringCount).toBe(0);
    const courseInstances = withCourses.items.filter((i) => i.event.id === 'spokusa-27164');
    expect(courseInstances.length).toBe(10);
    expect(courseInstances[0].event.datum).toBe('2027-01-11');
    expect(courseInstances[0].occurrenceLabel).toBe('Termin 1/10');
    expect(courseInstances[9].event.datum).toBe('2027-03-15');
    expect(courseInstances[9].occurrenceLabel).toBe('Termin 10/10');
    // sourceEvent behält Original-Datum für stabile Detail-URLs
    expect(courseInstances[9].sourceEvent.datum).toBe('2027-01-11');
    // Unbefristeter wöchentlicher Kurs (Dienstags, Jan–März 2027 = 13 Dienstage) wird ebenfalls ausgerollt
    const openWeeklyInstances = withCourses.items.filter((i) => i.event.id === 'weekly-open');
    expect(openWeeklyInstances.length).toBe(13);
    expect(openWeeklyInstances[0].event.datum).toBe('2027-01-05');
    expect(openWeeklyInstances[0].occurrenceLabel).toBe('Wöchentlich');
    expect(openWeeklyInstances[0].sourceEvent.datum).toBe('2026-09-01');
    expect(openWeeklyInstances[0].sourceEvent.wiederholung).toBe('Dienstags');

    // Verfügbare Jahre berücksichtigen ausgerollte Serien
    expect(getTimelineYearsFromEvents(allEvents, true, '2027-01-01')).toEqual([2027]);
  });

  it('does not mark single-day regional events on different days of the same weekend (Fri vs Sun) as a conflict', () => {
    const garbsenFri = makeEvent({
      id: 'garbsen-fri',
      titel: 'WCS Level 2 Einstieg Garbsen',
      datum: '2027-01-08', // Freitag
      endDatum: '',
      kategorie: 'kurs',
      region: 'garbsen',
      wsdc: false,
      pro: false,
    });
    const neustadtSun = makeEvent({
      id: 'neustadt-sun',
      titel: 'WCS Level 2 Einstieg Neustadt',
      datum: '2027-01-10', // Sonntag
      endDatum: '',
      kategorie: 'kurs',
      region: 'neustadt',
      wsdc: false,
      pro: false,
    });
    const hannoverFri = makeEvent({
      id: 'hannover-fri',
      titel: 'Freitags-Party Hannover',
      datum: '2027-01-08', // derselbe Freitag
      endDatum: '',
      kategorie: 'party',
      region: 'hannover',
      wsdc: false,
      pro: false,
    });

    // Freitag vs. Sonntag (je 1 Tag, regional) -> kein Konflikt
    const noConflict = detectTimelineConflicts([garbsenFri, neustadtSun]);
    expect(noConflict.size).toBe(0);

    // Derselbe Freitag (Garbsen + Hannover) -> Konflikt am selben Tag
    const sameDayConflict = detectTimelineConflicts([garbsenFri, hannoverFri, neustadtSun]);
    expect(sameDayConflict.has('garbsen-fri')).toBe(true);
    expect(sameDayConflict.get('garbsen-fri')?.peers.map((p) => p.id)).toEqual(['hannover-fri']);
    expect(sameDayConflict.has('neustadt-sun')).toBe(false);
  });

  it('groups consecutive conflicting events into a single conflict-cluster block', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'solo-1', datum: '2027-04-03', endDatum: '', wsdc: false, pro: false }),
      makeEvent({ id: 'wk-a', datum: '2027-04-09', endDatum: '2027-04-11', wsdc: true }),
      makeEvent({ id: 'wk-b', datum: '2027-04-10', endDatum: '', wsdc: false, pro: true }),
      makeEvent({ id: 'wk-c', datum: '2027-04-11', endDatum: '', wsdc: false, pro: false }),
      makeEvent({ id: 'solo-2', datum: '2027-04-24', endDatum: '', wsdc: false, pro: false }),
    ];

    const groups = groupTimelineEventsByMonth(events);
    expect(groups.length).toBe(1);
    const blocks = buildTimelineMonthBlocks(groups[0].items);
    expect(blocks.map((b) => b.kind)).toEqual(['single', 'conflict-cluster', 'single']);
    if (blocks[1].kind === 'conflict-cluster') {
      expect(blocks[1].sameWeekend).toBe(true);
      expect(blocks[1].items.map((i) => i.event.id)).toEqual(['wk-a', 'wk-b', 'wk-c']);
    }
  });

  it('parses single HH:MM time ranges and suppresses false same-day conflicts for sequential events', () => {
    expect(parseEventTimeRangeMinutes('Montags, 18:30 – 19:30 Uhr')).toEqual({
      startMin: 1110,
      endMin: 1170,
    });
    expect(parseEventTimeRangeMinutes('20:00 - 01:00 Uhr')).toEqual({
      startMin: 1200,
      endMin: 1500,
    });
    expect(parseEventTimeRangeMinutes('ab 20:00 Uhr')).toBeNull();
    expect(parseEventTimeRangeMinutes('Fr 19:00–23:00, Sa 11:00–18:00')).toBeNull();

    // Zwei direkt aufeinanderfolgende SPOKUSA-Kurse am selben Ort/Veranstalter -> KEIN Konflikt
    const spokusaAnfaenger = makeEvent({
      id: 'spokusa-1',
      titel: 'WCS Anfänger*innen',
      datum: '2027-01-11',
      endDatum: '',
      uhrzeit: 'Montags, 18:30 – 19:30 Uhr',
      kategorie: 'kurs',
      region: 'hannover',
      ort: 'Lilienthalstraße 2, 30179 Hannover',
      veranstalter: 'SPOKUSA e.V. Hannover',
      wsdc: false,
      pro: false,
    });
    const spokusaFortg = makeEvent({
      id: 'spokusa-2',
      titel: 'WCS leicht Fortgeschrittene',
      datum: '2027-01-11',
      endDatum: '',
      uhrzeit: 'Montags, 19:30 – 20:30 Uhr',
      kategorie: 'kurs',
      region: 'hannover',
      ort: 'Lilienthalstraße 2, 30179 Hannover',
      veranstalter: 'SPOKUSA e.V. Hannover',
      wsdc: false,
      pro: false,
    });
    // Überlappender Kurs zur selben Zeit -> ECHTER Konflikt
    const overlapCourse = makeEvent({
      id: 'other-overlap',
      titel: 'Anderer Kurs parallel',
      datum: '2027-01-11',
      endDatum: '',
      uhrzeit: '19:00 – 20:00 Uhr',
      kategorie: 'kurs',
      region: 'hannover',
      ort: 'Anderer Saal, Hannover',
      veranstalter: 'Andere Tanzschule',
      wsdc: false,
      pro: false,
    });
    // Andere Stadt, nahtlos (0 min Pause) -> bleibt Konflikt (Fahrzeit)
    const otherCityImmediate = makeEvent({
      id: 'bs-immediate',
      titel: 'Kurs Braunschweig',
      datum: '2027-01-11',
      endDatum: '',
      uhrzeit: '19:30 – 20:30 Uhr',
      kategorie: 'kurs',
      region: 'braunschweig',
      ort: 'Tanzschule Braunschweig',
      veranstalter: 'BS Swing',
      wsdc: false,
      pro: false,
    });
    // Andere Stadt, >= 90 min Pause -> KEIN Konflikt
    const otherCityLater = makeEvent({
      id: 'bs-later',
      titel: 'Späte Party Braunschweig',
      datum: '2027-01-11',
      endDatum: '',
      uhrzeit: '21:00 – 23:30 Uhr',
      kategorie: 'party',
      region: 'braunschweig',
      ort: 'Tanzschule Braunschweig',
      veranstalter: 'BS Swing',
      wsdc: false,
      pro: false,
    });
    // Ohne Endzeit -> konservativ weiterhin Konflikt
    const openEndParty = makeEvent({
      id: 'open-end',
      titel: 'Social ab 20 Uhr',
      datum: '2027-01-11',
      endDatum: '',
      uhrzeit: 'ab 20:00 Uhr',
      kategorie: 'party',
      region: 'hannover',
      ort: 'Lilienthalstraße 2, 30179 Hannover',
      veranstalter: 'SPOKUSA e.V. Hannover',
      wsdc: false,
      pro: false,
    });

    expect(areSameDayEventsTimeCompatible(spokusaAnfaenger, spokusaFortg)).toBe(true);
    expect(areSameDayEventsTimeCompatible(spokusaAnfaenger, otherCityImmediate)).toBe(false);
    expect(areSameDayEventsTimeCompatible(spokusaAnfaenger, otherCityLater)).toBe(true);
    expect(areSameDayEventsTimeCompatible(spokusaAnfaenger, openEndParty)).toBe(false);

    const noConflict = detectTimelineConflicts([spokusaAnfaenger, spokusaFortg]);
    expect(noConflict.size).toBe(0);

    const withOverlap = detectTimelineConflicts([spokusaAnfaenger, spokusaFortg, overlapCourse]);
    expect(withOverlap.has('spokusa-1')).toBe(true);
    expect(withOverlap.get('spokusa-1')?.peers.map((p) => p.id)).toEqual(['other-overlap']);
    expect(withOverlap.get('spokusa-2')?.peers.map((p) => p.id)).toEqual(['other-overlap']);
  });
});

describe('sliceTimelineMonthBlocks', () => {
  it('returns all months unchanged when limit >= total, cuts cleanly across months, and truncates conflict clusters with totalCount', () => {
    const events = [
      makeEvent({ id: 'jan-1', datum: '2027-01-05', titel: 'Jan Single' }),
      makeEvent({ id: 'feb-1', datum: '2027-02-05', titel: 'Feb Cluster A', wsdc: true }),
      makeEvent({ id: 'feb-2', datum: '2027-02-06', titel: 'Feb Cluster B', wsdc: true }),
      makeEvent({ id: 'feb-3', datum: '2027-02-06', titel: 'Feb Cluster C', wsdc: true }),
      makeEvent({ id: 'mar-1', datum: '2027-03-10', titel: 'Mar Single' }),
    ];
    const groups = groupTimelineEventsByMonth(events, 'de');
    const monthBlocks = groups.map((group) => ({
      group,
      blocks: buildTimelineMonthBlocks(group.items),
    }));

    // Limit >= total -> unchanged, no totalCount set
    const full = sliceTimelineMonthBlocks(monthBlocks, 10);
    expect(full.renderedCount).toBe(5);
    expect(full.months.map((m) => m.group.monthKey)).toEqual(['2027-01', '2027-02', '2027-03']);
    const fullCluster = full.months[1].blocks[0];
    expect(fullCluster.kind).toBe('conflict-cluster');
    if (fullCluster.kind === 'conflict-cluster') {
      expect(fullCluster.items).toHaveLength(3);
      expect(fullCluster.totalCount).toBeUndefined();
    }

    // Limit cuts across month boundary AND inside conflict cluster
    const partial = sliceTimelineMonthBlocks(monthBlocks, 3);
    expect(partial.renderedCount).toBe(3);
    expect(partial.months.map((m) => m.group.monthKey)).toEqual(['2027-01', '2027-02']);
    expect(partial.months[0].renderedCount).toBe(1);
    expect(partial.months[1].renderedCount).toBe(2);
    expect(partial.months[1].group.items).toHaveLength(3);
    const partialCluster = partial.months[1].blocks[0];
    expect(partialCluster.kind).toBe('conflict-cluster');
    if (partialCluster.kind === 'conflict-cluster') {
      expect(partialCluster.items).toHaveLength(2);
      expect(partialCluster.totalCount).toBe(3);
    }
  });
});
