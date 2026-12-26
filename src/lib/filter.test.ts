import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTER_STATE,
  buildCityOptions,
  eventMatchesDate,
  expandBoundedCoursesForList,
  filterEvents,
  getBoundedCourseSessionCount,
  getClubOptions,
  getChildEvents,
  getEventDateSpan,
  getEventDatesInMonth,
  getInklPartyLabel,
  getParentEvent,
  getProWorkshopCount,
  getRadiusCount,
  getWsdcRegionCounts,
  isOverregionalProEvent,
  isProEvent,
  isRegionalEvent,
  parseRecurrenceRule,
  type FilterState,
} from './filter.ts';
import { buildFilterSearch, readFilterStateFromSearch } from './urlState.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(partial: Partial<WcsEvent>): WcsEvent {
  return {
    id: 'ev-1',
    status: 'aktiv',
    datum: '2026-12-20',
    endDatum: '',
    uhrzeit: '20:00 – 00:00 Uhr',
    titel: 'Test Event',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover · 0 km',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Hannover',
    veranstalter: 'WCS Hannover',
    preis: '10 €',
    quelle: '',
    beschreibung: '',
    hinzugefuegt_am: '',
    wsdc: false,
    pro: false,
    website: '',
    anmeldung: '',
    wiederholung: '',
    lat: 52.3759,
    lng: 9.732,
    ...partial,
  };
}

const SAMPLE_EVENTS: WcsEvent[] = [
  makeEvent({ id: 'han-party', titel: 'Hannover Party', kategorie: 'party', region: 'hannover', distanceKm: 0 }),
  makeEvent({ id: 'gar-kurs', titel: 'Garbsen Kurs', kategorie: 'kurs', region: 'garbsen', distanceKm: 15 }),
  makeEvent({
    id: 'hh-fest',
    titel: 'Hamburg Christmas Swing',
    kategorie: 'festival',
    region: 'hamburg',
    distanceKm: 155,
    pro: true,
    datum: '2026-12-19',
    endDatum: '2026-12-22',
  }),
  makeEvent({
    id: 'pro-dresden',
    titel: 'Oster-Intensive Dresden',
    kategorie: 'workshop',
    region: 'dresden',
    regionLabel: 'Dresden · ~370 km',
    distanceKm: 370,
    countryCode: 'DE',
    wsdc: false,
    pro: true,
    datum: '2027-03-26',
    endDatum: '2027-03-28',
  }),
  makeEvent({
    id: 'pro-dus',
    titel: 'Sommer-Workshop Düsseldorf',
    kategorie: 'workshop',
    region: 'duesseldorf',
    regionLabel: 'Düsseldorf · ~280 km',
    distanceKm: 280,
    countryCode: 'DE',
    wsdc: false,
    pro: true,
    datum: '2027-07-10',
    endDatum: '2027-07-11',
  }),
  makeEvent({
    id: 'wsdc-de',
    titel: 'Berlin Swing Revolution',
    kategorie: 'festival',
    region: 'berlin',
    distanceKm: 285,
    countryCode: 'DE',
    wsdc: true,
    datum: '2027-01-15',
    endDatum: '2027-01-18',
  }),
  makeEvent({
    id: 'wsdc-at',
    titel: 'Vienna Swing',
    kategorie: 'festival',
    region: 'wien',
    distanceKm: 650,
    countryCode: 'AT',
    wsdc: true,
    datum: '2027-02-10',
    endDatum: '2027-02-13',
  }),
  makeEvent({
    id: 'wsdc-pl',
    titel: 'Santa Swing',
    kategorie: 'festival',
    region: 'krakow',
    distanceKm: 820,
    countryCode: 'PL',
    wsdc: true,
    datum: '2026-12-10',
    endDatum: '2026-12-14',
  }),
];

describe('filterEvents, WSDC & Pro-Event rules', () => {
  it('separates regional visibility (<= 175 km) from explicit Pro-Event classification (pro = true)', () => {
    expect(isRegionalEvent(SAMPLE_EVENTS[0])).toBe(true);
    expect(isProEvent(SAMPLE_EVENTS[0])).toBe(false);
    // Regionales Pro-Event (Hamburg 155 km): sowohl regional als auch Pro-Event, aber nicht überregional
    expect(isRegionalEvent(SAMPLE_EVENTS[2])).toBe(true);
    expect(isProEvent(SAMPLE_EVENTS[2])).toBe(true);
    expect(isOverregionalProEvent(SAMPLE_EVENTS[2])).toBe(false);
    // Überregionales Pro-Event (Dresden 370 km)
    expect(isProEvent(SAMPLE_EVENTS[3])).toBe(true);
    expect(isOverregionalProEvent(SAMPLE_EVENTS[3])).toBe(true);
    expect(isRegionalEvent(SAMPLE_EVENTS[3])).toBe(false);
    // WSDC hat Vorrang vor pro
    expect(isProEvent({ wsdc: true, pro: true })).toBe(false);
    // Events ohne distanceKm fallen auf CITY_COORDS bzw. countryCode zurück (nicht auf regionLabel-km)
    expect(
      isRegionalEvent({
        wsdc: false,
        distanceKm: null,
        region: 'berlin',
        regionLabel: 'Berlin',
        countryCode: 'DE',
      }),
    ).toBe(false);
    expect(
      isRegionalEvent({
        wsdc: false,
        distanceKm: null,
        regionLabel: 'Joure',
        countryCode: 'NL',
      }),
    ).toBe(false);
    expect(
      isRegionalEvent({
        wsdc: false,
        distanceKm: null,
        region: 'bordeaux',
        regionLabel: 'Bordeaux',
        countryCode: 'FR',
      }),
    ).toBe(false);
    expect(
      isRegionalEvent({
        wsdc: false,
        distanceKm: null,
        region: 'garbsen',
        regionLabel: 'Garbsen',
        countryCode: 'DE',
      }),
    ).toBe(true);
    expect(getProWorkshopCount(SAMPLE_EVENTS)).toBe(3);
  });

  it('defaults to Hannover regional events only when WSDC and Pro are off', () => {
    const res = filterEvents(SAMPLE_EVENTS, DEFAULT_FILTER_STATE);
    expect(res.map((e) => e.id)).toEqual(['han-party']);
  });

  it('keeps overregional Pro-Events (> 175 km) out of regional city pills and regional all-cities list', () => {
    const state: FilterState = { ...DEFAULT_FILTER_STATE, city: 'all' };
    expect(filterEvents(SAMPLE_EVENTS, state).map((e) => e.id)).toEqual([
      'han-party',
      'gar-kurs',
      'hh-fest',
    ]);
    expect(buildCityOptions(SAMPLE_EVENTS, state).map((c) => c.key)).toEqual([
      'hannover',
      'garbsen',
      'hamburg',
    ]);
  });

  it('includes regional non-WSDC festivals under Workshops as well as Alle Kategorien', () => {
    const state: FilterState = { ...DEFAULT_FILTER_STATE, city: 'all', category: 'workshop' };
    expect(filterEvents(SAMPLE_EVENTS, state).map((e) => e.id)).toEqual(['hh-fest']);
  });

  it('overlays all Pro-Events (regional + nationwide) in include mode regardless of local city/category/radius', () => {
    const state: FilterState = {
      ...DEFAULT_FILTER_STATE,
      city: 'hannover',
      category: 'party',
      maxRadius: 20,
      proWorkshopMode: 'include',
    };
    expect(filterEvents(SAMPLE_EVENTS, state).map((e) => e.id)).toEqual([
      'han-party',
      'hh-fest',
      'pro-dresden',
      'pro-dus',
    ]);
    // Regionale Städte-Pills bleiben im Overlay sauber bei <= 175 km
    expect(buildCityOptions(SAMPLE_EVENTS, state).map((c) => c.key)).toEqual([
      'hannover',
      'garbsen',
    ]);
  });

  it('includes both regional and nationwide Pro-Events in Nur Pro mode with city and radius filtering', () => {
    const state: FilterState = {
      ...DEFAULT_FILTER_STATE,
      category: 'kurs',
      proWorkshopMode: 'only',
      maxRadius: 300,
    };
    expect(filterEvents(SAMPLE_EVENTS, state).map((e) => e.id)).toEqual(['hh-fest', 'pro-dus']);
    expect(buildCityOptions(SAMPLE_EVENTS, state).map((c) => c.key)).toEqual([
      'duesseldorf',
      'hamburg',
    ]);
    expect(getRadiusCount(SAMPLE_EVENTS, state, null)).toBe(3);
    expect(getRadiusCount(SAMPLE_EVENTS, state, 300)).toBe(2);
    expect(getRadiusCount(SAMPLE_EVENTS, state, 500)).toBe(3);
  });

  it('overlays WSDC events of selected region in include mode regardless of city/category/radius', () => {
    const state: FilterState = {
      ...DEFAULT_FILTER_STATE,
      city: 'hannover',
      category: 'party',
      maxRadius: 20,
      wsdcMode: 'include',
      wsdcRegion: 'dach',
    };
    expect(filterEvents(SAMPLE_EVENTS, state).map((e) => e.id)).toEqual([
      'han-party',
      'wsdc-de',
      'wsdc-at',
    ]);
  });

  it('supports radius and city filtering in Nur WSDC mode while ignoring category', () => {
    const state: FilterState = {
      ...DEFAULT_FILTER_STATE,
      category: 'kurs',
      wsdcMode: 'only',
      wsdcRegion: 'eu',
      maxRadius: 700,
    };
    expect(filterEvents(SAMPLE_EVENTS, state).map((e) => e.id)).toEqual(['wsdc-de', 'wsdc-at']);
    expect(buildCityOptions(SAMPLE_EVENTS, state).map((c) => c.key)).toEqual(['berlin', 'wien']);
  });

  it('computes WSDC region counts and multi-day date spans', () => {
    expect(getWsdcRegionCounts(SAMPLE_EVENTS)).toEqual({ de: 1, dach: 2, eu: 3, all: 3 });
    expect(eventMatchesDate(SAMPLE_EVENTS[2], '2026-12-21')).toBe(true);
    expect(getEventDateSpan(SAMPLE_EVENTS[2])).toEqual([
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
    ]);
  });

  it('scopes club/organizer options to active WSDC mode, WSDC region, and city filters', () => {
    const eventsWithClubs: WcsEvent[] = [
      makeEvent({ id: 'han', region: 'hannover', veranstalter: 'WCS Hannover' }),
      makeEvent({ id: 'hh', region: 'hamburg', veranstalter: 'Hamburg Swing' }),
      makeEvent({ id: 'de', wsdc: true, region: 'berlin', countryCode: 'DE', veranstalter: 'Berlin WSDC Org' }),
      makeEvent({ id: 'at', wsdc: true, region: 'wien', countryCode: 'AT', veranstalter: 'Vienna WSDC Org' }),
      makeEvent({ id: 'pl', wsdc: true, region: 'krakow', countryCode: 'PL', veranstalter: 'Krakow WSDC Org' }),
    ];

    expect(getClubOptions(eventsWithClubs, DEFAULT_FILTER_STATE)).toEqual(['WCS Hannover']);
    expect(
      getClubOptions(eventsWithClubs, { ...DEFAULT_FILTER_STATE, wsdcMode: 'only', wsdcRegion: 'de' }),
    ).toEqual(['Berlin WSDC Org']);
    expect(
      getClubOptions(eventsWithClubs, { ...DEFAULT_FILTER_STATE, wsdcMode: 'only', wsdcRegion: 'dach' }),
    ).toEqual(['Berlin WSDC Org', 'Vienna WSDC Org']);
    expect(
      getClubOptions(eventsWithClubs, { ...DEFAULT_FILTER_STATE, wsdcMode: 'include', wsdcRegion: 'de' }),
    ).toEqual(['Berlin WSDC Org', 'WCS Hannover']);
  });
});

describe('urlState serialization & parsing', () => {
  it('omits defaults to keep URL clean', () => {
    expect(buildFilterSearch(DEFAULT_FILTER_STATE)).toBe('');
  });

  it('round-trips non-default WSDC filter state via URL query params', () => {
    const state: FilterState = {
      ...DEFAULT_FILTER_STATE,
      wsdcMode: 'only',
      wsdcRegion: 'dach',
      wsdcCity: 'berlin',
      maxRadius: 500,
      search: 'Swing',
    };
    const qs = buildFilterSearch(state);
    expect(qs).toBe('?wsdc=only&region=dach&city=berlin&radius=500&q=Swing');

    const restored = readFilterStateFromSearch(qs);
    expect(restored.wsdcMode).toBe('only');
    expect(restored.wsdcRegion).toBe('dach');
    expect(restored.wsdcCity).toBe('berlin');
    expect(restored.maxRadius).toBe(500);
    expect(restored.search).toBe('Swing');
  });

  it('round-trips DE Pro-Workshop filter state via URL query params', () => {
    const state: FilterState = {
      ...DEFAULT_FILTER_STATE,
      proWorkshopMode: 'only',
      proWorkshopCity: 'dresden',
      maxRadius: 500,
    };
    const qs = buildFilterSearch(state);
    expect(qs).toBe('?pro=only&city=dresden&radius=500');

    const restored = readFilterStateFromSearch(qs);
    expect(restored.proWorkshopMode).toBe('only');
    expect(restored.proWorkshopCity).toBe('dresden');
    expect(restored.maxRadius).toBe(500);
    expect(restored.wsdcMode).toBe('off');

    // Mutually exclusive safeguard
    const conflict = readFilterStateFromSearch('?wsdc=only&pro=only');
    expect(conflict.wsdcMode).toBe('only');
    expect(conflict.proWorkshopMode).toBe('off');
  });

  it('expands recurring courses in MonthCalendar starting from their start date (datum)', () => {
    const tscCourse = makeEvent({
      id: 'kurs-hannover-tsc-l3',
      datum: '2027-01-12',
      endDatum: '',
      wiederholung: 'Dienstags',
    });

    expect(parseRecurrenceRule('Dienstags')).toEqual({ kind: 'weekly', jsDays: [2] });
    expect(parseRecurrenceRule('Montags & Mittwochs')).toEqual({ kind: 'weekly', jsDays: [1, 3] });
    expect(parseRecurrenceRule('Jeden 1. Mittwoch im Monat')).toEqual({
      kind: 'monthly-nth',
      nth: 1,
      jsDay: 3,
    });

    // Dezember 2026: vor Startdatum -> keine Termine
    expect(getEventDatesInMonth(tscCourse, 2026, 11, '2026-12-16')).toEqual([]);
    // Januar 2027: erst ab Dienstag 12.01.2027 (nicht 05.01.2027!)
    expect(getEventDatesInMonth(tscCourse, 2027, 0, '2026-12-16')).toEqual([
      '2027-01-12',
      '2027-01-19',
      '2027-01-26',
    ]);
    // Februar 2027: alle Dienstage
    expect(getEventDatesInMonth(tscCourse, 2027, 1, '2026-12-16')).toEqual([
      '2027-02-02',
      '2027-02-09',
      '2027-02-16',
      '2027-02-23',
    ]);
    expect(eventMatchesDate(tscCourse, '2027-01-05')).toBe(false);
    expect(eventMatchesDate(tscCourse, '2027-01-19')).toBe(true);

    // Monatliche Regel: Jeden 1. Mittwoch im Monat (Januar 2027 -> Mi 06.01.2027)
    const monthlyParty = makeEvent({
      id: 'party-monthly',
      datum: '',
      wiederholung: 'Jeden 1. Mittwoch im Monat',
    });
    expect(getEventDatesInMonth(monthlyParty, 2027, 0, '2026-12-16')).toEqual(['2027-01-06']);
  });

  it('includes workshops/festivals with inklParty="offen" in party category filter but excludes "teilnehmer"', () => {
    const pureParty = makeEvent({ id: 'p-1', kategorie: 'party', region: 'hannover' });
    const openWs = makeEvent({
      id: 'ws-open',
      kategorie: 'workshop',
      pro: true,
      inklParty: 'offen',
      region: 'hannover',
    });
    const internalWs = makeEvent({
      id: 'ws-internal',
      kategorie: 'workshop',
      pro: true,
      inklParty: 'teilnehmer',
      region: 'hannover',
    });
    const linkedParty = makeEvent({
      id: 'p-linked',
      kategorie: 'party',
      parentId: 'ws-internal',
      region: 'hannover',
    });

    const list = [pureParty, openWs, internalWs, linkedParty];

    const partyFiltered = filterEvents(list, {
      ...DEFAULT_FILTER_STATE,
      city: 'hannover',
      category: 'party',
    });
    expect(partyFiltered.map((e) => e.id)).toEqual(['p-1', 'ws-open', 'p-linked']);

    const searchSocial = filterEvents(list, {
      ...DEFAULT_FILTER_STATE,
      city: 'hannover',
      search: 'offene party',
    });
    expect(searchSocial.map((e) => e.id)).toEqual(['ws-open']);

    expect(getParentEvent(linkedParty, list)?.id).toBe('ws-internal');
    expect(getParentEvent(pureParty, list)).toBeNull();
    expect(getChildEvents(internalWs, list).map((e) => e.id)).toEqual(['p-linked']);
    expect(getInklPartyLabel('offen')).toBe('♪ Offene Party');
    expect(getInklPartyLabel('teilnehmer')).toBe('♪ inkl. Party');
    expect(getInklPartyLabel('')).toBe('');
  });

  it('counts sessions for bounded weekly courses and returns null otherwise', () => {
    expect(
      getBoundedCourseSessionCount({
        datum: '2027-01-11',
        endDatum: '2027-03-15',
        wiederholung: 'Montags',
      }),
    ).toBe(10);
    expect(
      getBoundedCourseSessionCount({
        datum: '2027-01-11',
        endDatum: '',
        wiederholung: 'Montags',
      }),
    ).toBeNull();
    expect(
      getBoundedCourseSessionCount({
        datum: '2027-01-15',
        endDatum: '2027-06-18',
        wiederholung: 'Jeden 3. Freitag im Monat',
      }),
    ).toBeNull();
  });

  it('expands bounded weekly courses for the main event list with Termin X von Y and chronological sorting', () => {
    const course = makeEvent({
      id: 'spokusa-27164',
      titel: 'WCS Anfänger 27164',
      kategorie: 'kurs',
      datum: '2027-01-11',
      endDatum: '2027-01-25',
      wiederholung: 'Montags',
    });
    const party = makeEvent({
      id: 'party-mid',
      titel: 'Samstags-Party',
      kategorie: 'party',
      datum: '2027-01-16',
    });
    const ongoing = makeEvent({
      id: 'kurs-laufend',
      titel: 'Laufender Dienstagskurs',
      kategorie: 'kurs',
      datum: '',
      wiederholung: 'Dienstags',
    });

    // Alle 3 Termine in der Zukunft -> chronologisch mit Party dazwischen, laufender Kurs am Ende
    const expanded = expandBoundedCoursesForList([course, party, ongoing], {
      todayIso: '2027-01-01',
    });
    expect(expanded.map((e) => `${e.event.datum}:${e.event.id}:${e.occurrenceIndex ?? '-'}/${e.occurrenceTotal ?? '-'}:${e.isFirstForEvent}`)).toEqual([
      '2027-01-11:spokusa-27164:1/3:true',
      '2027-01-16:party-mid:-/-:true',
      '2027-01-18:spokusa-27164:2/3:false',
      '2027-01-25:spokusa-27164:3/3:false',
      ':kurs-laufend:-/-:true',
    ]);
    // sourceEvent behält Original-Datum für statische Detailseiten-Slugs
    expect(expanded[2].sourceEvent.datum).toBe('2027-01-11');
    expect(expanded[2].event.datum).toBe('2027-01-18');
    expect(expanded[2].event.wiederholung).toBe('');

    // Wenn Termin 1 in der Vergangenheit liegt, bleibt die echte Nummerierung (Termin 2 von 3) erhalten
    const midCourse = expandBoundedCoursesForList([course], { todayIso: '2027-01-15' });
    expect(midCourse.map((e) => `${e.event.datum}:${e.occurrenceIndex}/${e.occurrenceTotal}:${e.isFirstForEvent}`)).toEqual([
      '2027-01-18:2/3:true',
      '2027-01-25:3/3:false',
    ]);

    // Bei aktivem Tagesfilter erscheint nur der exakt passende Kurstermin
    const singleDay = expandBoundedCoursesForList([course], {
      todayIso: '2027-01-01',
      selectedDate: '2027-01-18',
    });
    expect(singleDay).toHaveLength(1);
    expect(singleDay[0].occurrenceIndex).toBe(2);
    expect(singleDay[0].occurrenceTotal).toBe(3);
    expect(singleDay[0].isFirstForEvent).toBe(true);
  });

  it('expands weekly, multi-weekday, and monthly-nth recurrences with min/max bounds accurately', () => {
    const weekly = makeEvent({
      id: 'w-mon',
      datum: '2027-01-11',
      endDatum: '2027-01-25',
      wiederholung: 'Montags',
    });
    expect(getEventDatesInMonth(weekly, 2027, 0, '2027-01-01')).toEqual([
      '2027-01-11',
      '2027-01-18',
      '2027-01-25',
    ]);
    // Outside range -> empty
    expect(getEventDatesInMonth(weekly, 2027, 1, '2027-01-01')).toEqual([]);
    expect(getEventDatesInMonth(weekly, 2026, 11, '2026-12-01')).toEqual([]);

    const biWeeklyDays = makeEvent({
      id: 'w-mo-we',
      datum: '2027-01-01',
      endDatum: '2027-01-13',
      wiederholung: 'Montags & Mittwochs',
    });
    expect(getEventDatesInMonth(biWeeklyDays, 2027, 0, '2027-01-01')).toEqual([
      '2027-01-04',
      '2027-01-06',
      '2027-01-11',
      '2027-01-13',
    ]);

    const monthlyNth = makeEvent({
      id: 'm-2nd-sat',
      datum: '2027-01-01',
      endDatum: '',
      wiederholung: 'Jeden 2. Samstag',
    });
    expect(getEventDatesInMonth(monthlyNth, 2027, 0, '2027-01-01')).toEqual(['2027-01-09']);
    expect(getEventDatesInMonth(monthlyNth, 2027, 1, '2027-01-01')).toEqual(['2027-02-13']);

    // 5th Saturday in Feb 2027 does not exist -> []
    const monthly5th = makeEvent({
      id: 'm-5th-sat',
      datum: '2027-01-01',
      endDatum: '',
      wiederholung: 'Jeden 5. Samstag',
    });
    expect(getEventDatesInMonth(monthly5th, 2027, 0, '2027-01-01')).toEqual(['2027-01-30']);
    expect(getEventDatesInMonth(monthly5th, 2027, 1, '2027-01-01')).toEqual([]);
  });
});
