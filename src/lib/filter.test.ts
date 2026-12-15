import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTER_STATE,
  buildCityOptions,
  eventMatchesDate,
  filterEvents,
  getClubOptions,
  getEventDateSpan,
  getProWorkshopCount,
  getRadiusCount,
  getWsdcRegionCounts,
  isDeProWorkshop,
  isRegionalEvent,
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

describe('filterEvents, WSDC & DE Pro-Workshop rules', () => {
  it('classifies <= 175 km non-WSDC as regional and > 175 km non-WSDC as DE Pro-Workshop', () => {
    expect(isRegionalEvent(SAMPLE_EVENTS[0])).toBe(true);
    expect(isRegionalEvent(SAMPLE_EVENTS[2])).toBe(true);
    expect(isDeProWorkshop(SAMPLE_EVENTS[2])).toBe(false);
    expect(isDeProWorkshop(SAMPLE_EVENTS[3])).toBe(true);
    expect(isRegionalEvent(SAMPLE_EVENTS[3])).toBe(false);
    expect(isDeProWorkshop(SAMPLE_EVENTS[5])).toBe(false); // WSDC ist kein DE-Pro-Workshop
    expect(getProWorkshopCount(SAMPLE_EVENTS)).toBe(2);
  });

  it('defaults to Hannover regional events only when WSDC and DE-Pro are off', () => {
    const res = filterEvents(SAMPLE_EVENTS, DEFAULT_FILTER_STATE);
    expect(res.map((e) => e.id)).toEqual(['han-party']);
  });

  it('keeps DE Pro-Workshops (> 175 km) out of regional city pills and regional all-cities list', () => {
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

  it('overlays DE Pro-Workshops in include mode regardless of local city/category/radius', () => {
    const state: FilterState = {
      ...DEFAULT_FILTER_STATE,
      city: 'hannover',
      category: 'party',
      maxRadius: 20,
      proWorkshopMode: 'include',
    };
    expect(filterEvents(SAMPLE_EVENTS, state).map((e) => e.id)).toEqual([
      'han-party',
      'pro-dresden',
      'pro-dus',
    ]);
    // Regionale Städte-Pills bleiben im Overlay sauber bei <= 175 km
    expect(buildCityOptions(SAMPLE_EVENTS, state).map((c) => c.key)).toEqual([
      'hannover',
      'garbsen',
    ]);
  });

  it('supports city and radius filtering in Nur DE-Pro mode while pausing category', () => {
    const state: FilterState = {
      ...DEFAULT_FILTER_STATE,
      category: 'kurs',
      proWorkshopMode: 'only',
      maxRadius: 300,
    };
    expect(filterEvents(SAMPLE_EVENTS, state).map((e) => e.id)).toEqual(['pro-dus']);
    expect(buildCityOptions(SAMPLE_EVENTS, state).map((c) => c.key)).toEqual(['duesseldorf']);
    expect(getRadiusCount(SAMPLE_EVENTS, state, null)).toBe(2);
    expect(getRadiusCount(SAMPLE_EVENTS, state, 300)).toBe(1);
    expect(getRadiusCount(SAMPLE_EVENTS, state, 500)).toBe(2);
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
    expect(getWsdcRegionCounts(SAMPLE_EVENTS)).toEqual({ de: 1, dach: 2, eu: 3 });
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
});
