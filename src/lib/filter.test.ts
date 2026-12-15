import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTER_STATE,
  buildCityOptions,
  eventMatchesDate,
  filterEvents,
  getClubOptions,
  getEventDateSpan,
  getWsdcRegionCounts,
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

describe('filterEvents & WSDC rules', () => {
  it('defaults to Hannover regional events only when WSDC is off', () => {
    const res = filterEvents(SAMPLE_EVENTS, DEFAULT_FILTER_STATE);
    expect(res.map((e) => e.id)).toEqual(['han-party']);
  });

  it('includes regional non-WSDC festivals under Workshops as well as Alle Kategorien', () => {
    const state: FilterState = { ...DEFAULT_FILTER_STATE, city: 'all', category: 'workshop' };
    expect(filterEvents(SAMPLE_EVENTS, state).map((e) => e.id)).toEqual(['hh-fest']);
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

  it('round-trips non-default filter state via URL query params', () => {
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
});
