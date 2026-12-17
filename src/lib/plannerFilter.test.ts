import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PLANNER_FILTER,
  buildPlannerFilterSearch,
  filterPlannerEvents,
  getPlannerCategoryCounts,
  getPlannerCityOptions,
  readPlannerFilterFromSearch,
  togglePlannerCategory,
  type PlannerFilterState,
} from './plannerFilter.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'ev-1',
    status: 'aktiv',
    datum: '2027-02-12',
    endDatum: '',
    uhrzeit: '',
    titel: 'Test Event',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover · 0 km',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Hannover',
    veranstalter: 'Test Club',
    preis: '',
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
    ...overrides,
  };
}

describe('plannerFilter', () => {
  it('toggles multi-select categories according to spec', () => {
    // Start: Alle Kategorien ([]) -> Klick Partys -> ['party']
    let cats = togglePlannerCategory([], 'party');
    expect(cats).toEqual(['party']);

    // Klick Kurse -> ['party', 'kurs']
    cats = togglePlannerCategory(cats, 'kurs');
    expect(cats).toEqual(['party', 'kurs']);

    // Nochmal Klick Kurse -> ['party']
    cats = togglePlannerCategory(cats, 'kurs');
    expect(cats).toEqual(['party']);

    // Nochmal Klick Partys -> zurück auf Alle ([])
    cats = togglePlannerCategory(cats, 'party');
    expect(cats).toEqual([]);

    // Alle 4 auswählen -> normalisiert auf Alle ([])
    cats = togglePlannerCategory(['party', 'kurs', 'workshop'], 'sonstiges');
    expect(cats).toEqual([]);

    // Klick auf 'all' setzt immer zurück auf []
    expect(togglePlannerCategory(['party', 'workshop'], 'all')).toEqual([]);
  });

  it('combines Regional, Pro, and WSDC sources cleanly and updates city dropdown options', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'reg-party', kategorie: 'party', region: 'hannover', ort: 'Hannover', distanceKm: 0 }),
      makeEvent({ id: 'reg-kurs', kategorie: 'kurs', region: 'braunschweig', regionLabel: 'Braunschweig · ~65 km', ort: 'Braunschweig', distanceKm: 65 }),
      makeEvent({ id: 'de-pro', kategorie: 'workshop', region: 'dresden', regionLabel: 'Dresden · ~305 km', ort: 'Dresden', distanceKm: 305, pro: true }),
      makeEvent({ id: 'de-wsdc', kategorie: 'festival', region: 'berlin', regionLabel: 'Berlin · ~285 km', ort: 'Berlin', distanceKm: 285, wsdc: true, countryCode: 'DE' }),
      makeEvent({ id: 'at-wsdc', kategorie: 'festival', region: 'wels', regionLabel: 'Wels (AT) · ~675 km', ort: 'Wels', distanceKm: 675, wsdc: true, countryCode: 'AT' }),
      makeEvent({ id: 'fr-wsdc', kategorie: 'festival', region: 'paris', regionLabel: 'Paris (FR)', ort: 'Paris', distanceKm: 750, wsdc: true, countryCode: 'FR' }),
    ];

    // Standard: nur Regional an
    const regOnly = filterPlannerEvents(events, DEFAULT_PLANNER_FILTER);
    expect(regOnly.map((e) => e.id)).toEqual(['reg-party', 'reg-kurs']);
    expect(getPlannerCityOptions(events, DEFAULT_PLANNER_FILTER).map((c) => c.key)).toEqual([
      'hannover',
      'braunschweig',
    ]);

    // Regional aus + WSDC DACH an -> Berlin & Wels im Städte-Dropdown
    const wsdcDachState: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      includeRegional: false,
      wsdcScope: 'dach',
    };
    expect(filterPlannerEvents(events, wsdcDachState).map((e) => e.id)).toEqual([
      'de-wsdc',
      'at-wsdc',
    ]);
    expect(getPlannerCityOptions(events, wsdcDachState).map((c) => c.key)).toEqual([
      'berlin',
      'wels',
    ]);

    // Regional an + Pro an + WSDC DE an -> Dresden & Berlin erscheinen im selben Städte-Dropdown
    const combinedState: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      includeRegional: true,
      includePro: true,
      wsdcScope: 'de',
    };
    expect(getPlannerCityOptions(events, combinedState).map((c) => c.key)).toEqual([
      'hannover',
      'berlin',
      'braunschweig',
      'dresden',
    ]);

    // Multi-Kategorie: Partys + Kurse
    const multiCatState: PlannerFilterState = {
      ...combinedState,
      categories: ['party', 'kurs'],
    };
    expect(filterPlannerEvents(events, multiCatState).map((e) => e.id)).toEqual([
      'reg-party',
      'reg-kurs',
    ]);

    // Kategorie-Zähler
    const counts = getPlannerCategoryCounts(events, combinedState);
    expect(counts).toEqual({
      all: 4,
      party: 1,
      kurs: 1,
      workshop: 2, // de-pro (workshop) + de-wsdc (festival)
      sonstiges: 0,
    });
  });

  it('round-trips URL params and supports legacy wsdc/pro query links', () => {
    const custom: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      categories: ['party', 'kurs'],
      includeRegional: false,
      includePro: true,
      wsdcScope: 'eu',
      city: 'berlin',
    };
    const qs = buildPlannerFilterSearch(custom);
    expect(qs).toBe('?cats=party%2Ckurs&reg=0&pro=1&wsdc=eu&city=berlin');
    expect(readPlannerFilterFromSearch(qs)).toEqual(custom);

    // Legacy Deep-Links
    const legacyWsdc = readPlannerFilterFromSearch('?wsdc=only&wsdcRegion=dach');
    expect(legacyWsdc.includeRegional).toBe(false);
    expect(legacyWsdc.wsdcScope).toBe('dach');

    const legacyPro = readPlannerFilterFromSearch('?pro=only');
    expect(legacyPro.includeRegional).toBe(false);
    expect(legacyPro.includePro).toBe(true);
  });
});
