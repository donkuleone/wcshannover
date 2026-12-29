import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PLANNER_FILTER,
  HOME_CITY_STORAGE_KEY,
  NO_KURS_CATEGORIES,
  buildPlannerFilterSearch,
  canonicalizeAreaScope,
  clearStoredHomeCity,
  eventMatchesAreaScope,
  filterPlannerEvents,
  getAreaScopeShortLabel,
  getDefaultPlannerFilterForBrand,
  getHomeCityStorageKey,
  getPlannerAreaPickerGroups,
  getPlannerCategoryCounts,
  getPlannerCityOptions,
  getPlannerHomeCityOptions,
  getPlannerRegionOptions,
  getRegionalScopeMaxKm,
  getWsdcDefaultScopeForBrand,
  isNoKursCategories,
  normalizeRegionalScopeFromKm,
  readPlannerFilterFromSearch,
  readPlannerFilterWithStoredHome,
  readStoredHomeCity,
  resolveHomeCityCoords,
  resolveRegionalScopeForRadius,
  togglePlannerCategory,
  withHomeCityDistances,
  writeStoredHomeCity,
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
  it('defaults to Keine Kurse (party, workshop, sonstiges) and toggles multi-select categories according to spec', () => {
    expect(DEFAULT_PLANNER_FILTER.categories).toEqual([...NO_KURS_CATEGORIES]);
    expect(isNoKursCategories(DEFAULT_PLANNER_FILTER.categories)).toBe(true);

    // Von Keine Kurse (Default) -> Klick Kurse -> ['kurs'] (1-Klick-Zugriff für Kurssuchende)
    expect(togglePlannerCategory(NO_KURS_CATEGORIES, 'kurs')).toEqual(['kurs']);
    // Von Keine Kurse (Default) -> Klick Partys -> ['party']
    expect(togglePlannerCategory(NO_KURS_CATEGORIES, 'party')).toEqual(['party']);
    // Von Alle Kategorien ([]) -> Klick Keine Kurse -> NO_KURS_CATEGORIES
    expect(togglePlannerCategory([], 'no-kurs')).toEqual([...NO_KURS_CATEGORIES]);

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
    expect(togglePlannerCategory(NO_KURS_CATEGORIES, 'all')).toEqual([]);
  });

  it('combines Regional (off/local/20/50/100/all), Pro (off/region/de), and WSDC (off/region/de/dach/eu) sources cleanly and updates city dropdown options', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'reg-party', kategorie: 'party', region: 'hannover', ort: 'Hannover', distanceKm: 0 }),
      makeEvent({ id: 'reg-kurs', kategorie: 'kurs', region: 'braunschweig', regionLabel: 'Braunschweig · ~65 km', ort: 'Braunschweig', distanceKm: 65 }),
      makeEvent({ id: 'reg-pro', kategorie: 'workshop', region: 'hannover', ort: 'Hannover', distanceKm: 0, pro: true }),
      makeEvent({ id: 'de-pro', kategorie: 'workshop', region: 'dresden', regionLabel: 'Dresden · ~305 km', ort: 'Dresden', distanceKm: 305, pro: true }),
      makeEvent({ id: 'reg-wsdc', kategorie: 'festival', region: 'hamburg', regionLabel: 'Hamburg · ~155 km', ort: 'Hamburg', distanceKm: 155, wsdc: true, countryCode: 'DE' }),
      makeEvent({ id: 'de-wsdc', kategorie: 'festival', region: 'berlin', regionLabel: 'Berlin · ~285 km', ort: 'Berlin', distanceKm: 285, wsdc: true, countryCode: 'DE' }),
      makeEvent({ id: 'at-wsdc', kategorie: 'festival', region: 'wels', regionLabel: 'Wels (AT) · ~675 km', ort: 'Wels', distanceKm: 675, wsdc: true, countryCode: 'AT' }),
      makeEvent({ id: 'fr-wsdc', kategorie: 'festival', region: 'paris', regionLabel: 'Paris (FR)', ort: 'Paris', distanceKm: 750, wsdc: true, countryCode: 'FR' }),
    ];

    // Standard: Keine Kurse + Regional 20 km + Pro Region + WSDC Region -> Hannover (0 km), reg-pro & reg-wsdc (ohne Braunschweig 65 km)
    const regDefault = filterPlannerEvents(events, DEFAULT_PLANNER_FILTER);
    expect(regDefault.map((e) => e.id)).toEqual(['reg-party', 'reg-pro', 'reg-wsdc']);
    expect(getPlannerCityOptions(events, DEFAULT_PLANNER_FILTER).map((c) => c.key)).toEqual([
      'hannover',
      'hamburg',
    ]);

    // Regional Lokal (nur Hannover) + Pro DE + WSDC DE -> Braunschweig (65 km) fliegt raus, Dresden & Berlin bleiben drin!
    const localPlusOverregional: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      regionalScope: 'local',
      proScope: 'de',
      wsdcScope: 'de',
    };
    expect(filterPlannerEvents(events, localPlusOverregional).map((e) => e.id)).toEqual([
      'reg-party',
      'reg-pro',
      'de-pro',
      'reg-wsdc',
      'de-wsdc',
    ]);

    // Regional 50 km -> Braunschweig (65 km) raus; 100 km mit Keine Kurse -> reg-kurs bleibt ausgeblendet; mit Alle Kategorien -> reg-kurs drin
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        categories: [],
        regionalScope: '50',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['reg-party']);
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        regionalScope: '100',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['reg-party']);
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        categories: [],
        regionalScope: '100',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['reg-party', 'reg-kurs']);

    // Regional aus + Pro aus + WSDC DACH -> Hamburg, Berlin & Wels im Städte-Dropdown
    const wsdcDachState: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      regionalScope: 'off',
      proScope: 'off',
      wsdcScope: 'dach',
    };
    expect(filterPlannerEvents(events, wsdcDachState).map((e) => e.id)).toEqual([
      'reg-wsdc',
      'de-wsdc',
      'at-wsdc',
    ]);
    expect(getPlannerCityOptions(events, wsdcDachState).map((c) => c.key)).toEqual([
      'berlin',
      'hamburg',
      'wels',
    ]);

    // Regional Alle + Pro DE + WSDC DE + Alle Kategorien -> Dresden, Hamburg, Braunschweig & Berlin im selben Städte-Dropdown
    const combinedState: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      categories: [],
      regionalScope: 'all',
      proScope: 'de',
      wsdcScope: 'de',
    };
    expect(getPlannerCityOptions(events, combinedState).map((c) => c.key)).toEqual([
      'hannover',
      'berlin',
      'braunschweig',
      'dresden',
      'hamburg',
    ]);

    // Multi-Kategorie: Partys + Kurse filtert reguläre Events; aktive Pro- & WSDC-Quellen bleiben sichtbar (Option B)
    const multiCatState: PlannerFilterState = {
      ...combinedState,
      categories: ['party', 'kurs'],
    };
    expect(filterPlannerEvents(events, multiCatState).map((e) => e.id)).toEqual([
      'reg-party',
      'reg-kurs',
      'reg-pro',
      'de-pro',
      'reg-wsdc',
      'de-wsdc',
    ]);

    // Kategorie-Filter 'party' allein lässt aktive Pro- und WSDC-Events ebenfalls sichtbar
    const partyOnlyWithSources: PlannerFilterState = {
      ...combinedState,
      categories: ['party'],
    };
    expect(filterPlannerEvents(events, partyOnlyWithSources).map((e) => e.id)).toEqual([
      'reg-party',
      'reg-pro',
      'de-pro',
      'reg-wsdc',
      'de-wsdc',
    ]);

    // Kategorie-Zähler zählen nur reguläre Events (nicht-WSDC / nicht-Pro)
    const counts = getPlannerCategoryCounts(events, combinedState);
    expect(counts).toEqual({
      all: 2,
      noKurs: 1,
      party: 1,
      kurs: 1,
      workshop: 0,
      sonstiges: 0,
    });
  });

  it('round-trips URL params and supports legacy wsdc/pro query links', () => {
    // Default (Keine Kurse) produziert saubere URL ohne Query-String
    expect(buildPlannerFilterSearch(DEFAULT_PLANNER_FILTER)).toBe('');
    expect(readPlannerFilterFromSearch('')).toEqual(DEFAULT_PLANNER_FILTER);

    // Alle Kategorien weicht vom Default ab -> ?cats=all
    const allCatsState: PlannerFilterState = { ...DEFAULT_PLANNER_FILTER, categories: [] };
    expect(buildPlannerFilterSearch(allCatsState)).toBe('?cats=all');
    expect(readPlannerFilterFromSearch('?cats=all')).toEqual(allCatsState);

    // Explizites ?cats=no-kurs -> Keine Kurse
    expect(readPlannerFilterFromSearch('?cats=no-kurs').categories).toEqual([...NO_KURS_CATEGORIES]);

    const custom: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      categories: ['party', 'kurs'],
      regionalScope: 'region',
      proScope: 'de',
      wsdcScope: 'eu',
      city: 'berlin',
    };
    const qs = buildPlannerFilterSearch(custom);
    expect(qs).toBe('?cats=party%2Ckurs&reg=region&pro=de&wsdc=eu&city=berlin');
    expect(readPlannerFilterFromSearch(qs)).toEqual(custom);

    // Legacy ?reg=20 fällt sauber auf 'local' (+15 km) zurück
    expect(readPlannerFilterFromSearch('?reg=20').regionalScope).toBe('local');

    // Legacy Deep-Links
    const legacyWsdc = readPlannerFilterFromSearch('?wsdc=only&wsdcRegion=dach');
    expect(legacyWsdc.regionalScope).toBe('off');
    expect(legacyWsdc.proScope).toBe('off');
    expect(legacyWsdc.wsdcScope).toBe('dach');

    const legacyPro = readPlannerFilterFromSearch('?pro=only');
    expect(legacyPro.regionalScope).toBe('off');
    expect(legacyPro.proScope).toBe('de');
    expect(legacyPro.wsdcScope).toBe('off');
  });

  it('calculates Lokal (+15 km) and 50 km radii relative to a custom homeCity like Braunschweig', () => {
    const events: WcsEvent[] = [
      makeEvent({
        id: 'hannover-ev',
        region: 'hannover',
        ort: 'Hannover',
        distanceKm: 0,
        lat: 52.3759,
        lng: 9.732,
      }),
      makeEvent({
        id: 'bs-ev',
        region: 'braunschweig',
        regionLabel: 'Braunschweig · ~55 km',
        ort: 'Braunschweig',
        distanceKm: 55,
        lat: 52.2689,
        lng: 10.5268,
      }),
      makeEvent({
        id: 'wf-ev',
        region: 'wolfenbuettel',
        regionLabel: 'Wolfenbüttel · ~62 km',
        ort: 'Wolfenbüttel',
        distanceKm: 62,
        lat: 52.1644,
        lng: 10.5369,
      }),
      makeEvent({
        id: 'wob-ev',
        region: 'wolfsburg',
        regionLabel: 'Wolfsburg · ~74 km',
        ort: 'Wolfsburg',
        distanceKm: 74,
        lat: 52.4227,
        lng: 10.7865,
      }),
    ];

    // Braunschweig + Lokal (Stadt + 15 km) -> Braunschweig (0 km) + Wolfenbüttel (~12 km), ohne Wolfsburg (~25 km) & Hannover (~55 km)
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: 'braunschweig',
        regionalScope: 'local',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['bs-ev', 'wf-ev']);

    // Braunschweig + 50 km -> + Wolfsburg (~25 km), noch ohne Hannover (~55 km)
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: 'braunschweig',
        regionalScope: '50',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['bs-ev', 'wf-ev', 'wob-ev']);

    // URL Round-Trip mit home=braunschweig + globalem radius=300 (reg=local ist Default -> entfällt in URL)
    const bsState: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      homeCity: 'braunschweig',
      regionalScope: 'local',
      maxRadius: 300,
    };
    const qs = buildPlannerFilterSearch(bsState);
    expect(qs).toBe('?home=braunschweig&radius=300');
    expect(readPlannerFilterFromSearch(qs)).toEqual(bsState);

    // Globaler Umkreisfilter kappt auch überregionale Pro-/WSDC-Events ab gewähltem Standort
    const withOverregional: WcsEvent[] = [
      ...events,
      makeEvent({
        id: 'berlin-wsdc',
        region: 'berlin',
        ort: 'Berlin',
        distanceKm: 285,
        lat: 52.52,
        lng: 13.405,
        wsdc: true,
        countryCode: 'DE',
      }),
      makeEvent({
        id: 'paris-wsdc',
        region: 'paris',
        ort: 'Paris',
        distanceKm: 750,
        lat: 48.8566,
        lng: 2.3522,
        wsdc: true,
        countryCode: 'FR',
      }),
    ];
    expect(
      filterPlannerEvents(withOverregional, {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: 'braunschweig',
        regionalScope: 'local',
        proScope: 'off',
        wsdcScope: 'eu',
        maxRadius: 300,
      }).map((e) => e.id),
    ).toEqual(['bs-ev', 'wf-ev', 'berlin-wsdc']);
  });

  it('shows DACH-wide socials (> 175 km from Hannover) within 175 km of a selected homeCity and offers all DACH cities (DE/AT/CH) as homeCity', () => {
    const events: WcsEvent[] = [
      makeEvent({
        id: 'hannover-party',
        kategorie: 'party',
        region: 'hannover',
        ort: 'Hannover',
        distanceKm: 0,
        lat: 52.3759,
        lng: 9.732,
        countryCode: 'DE',
      }),
      makeEvent({
        id: 'berlin-social',
        kategorie: 'party',
        region: 'berlin',
        regionLabel: 'Berlin · ~250 km',
        ort: 'Berlin',
        distanceKm: 250,
        lat: 52.52,
        lng: 13.405,
        countryCode: 'DE',
      }),
      makeEvent({
        id: 'leipzig-social',
        kategorie: 'party',
        region: 'leipzig',
        regionLabel: 'Leipzig · ~225 km',
        ort: 'Leipzig',
        distanceKm: 225,
        lat: 51.3397,
        lng: 12.3731,
        countryCode: 'DE',
      }),
      makeEvent({
        id: 'wien-social',
        kategorie: 'party',
        region: 'wien',
        regionLabel: 'Wien (AT) · ~660 km',
        ort: 'Wien',
        distanceKm: 660,
        lat: 48.2082,
        lng: 16.3738,
        countryCode: 'AT',
      }),
      makeEvent({
        id: 'zuerich-social',
        kategorie: 'party',
        region: 'zuerich',
        regionLabel: 'Zürich (CH) · ~560 km',
        ort: 'Zürich',
        distanceKm: 560,
        lat: 47.3769,
        lng: 8.5417,
        countryCode: 'CH',
      }),
      makeEvent({
        id: 'basel-social',
        kategorie: 'party',
        region: 'basel',
        regionLabel: 'Basel (CH) · ~560 km',
        ort: 'Basel',
        distanceKm: 560,
        lat: 47.5596,
        lng: 7.5886,
        countryCode: 'CH',
      }),
      makeEvent({
        id: 'amsterdam-social',
        kategorie: 'party',
        region: 'amsterdam',
        regionLabel: 'Amsterdam (NL) · ~330 km',
        ort: 'Amsterdam',
        distanceKm: 330,
        lat: 52.3676,
        lng: 4.9041,
        countryCode: 'NL',
      }),
      makeEvent({
        id: 'paris-wsdc',
        kategorie: 'festival',
        region: 'paris',
        regionLabel: 'Paris (FR) · ~750 km',
        ort: 'Paris',
        distanceKm: 750,
        lat: 48.8566,
        lng: 2.3522,
        wsdc: true,
        countryCode: 'FR',
      }),
      makeEvent({
        id: 'atlanta-wsdc',
        kategorie: 'festival',
        region: 'atlanta',
        regionLabel: 'Atlanta (US) · ~7.450 km',
        ort: 'Atlanta, USA',
        distanceKm: 7450,
        lat: 33.749,
        lng: -84.388,
        wsdc: true,
        countryCode: 'US',
      }),
    ];

    // Standort-Dropdown enthält alle Städte mit bekannten Koordinaten (auf Hannover zuerst, dann alphabetisch)
    expect(getPlannerHomeCityOptions(events).map((c) => c.key)).toEqual([
      'hannover',
      'amsterdam',
      'atlanta',
      'basel',
      'berlin',
      'leipzig',
      'paris',
      'wien',
      'zuerich',
    ]);

    // Standort Hannover + Region (≤ 175 km) -> nur Hannover
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: 'hannover',
        regionalScope: 'region',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['hannover-party']);

    // Standort Hannover + Alle (unbegrenzt!) -> ALLE regulären Events & Socials (DE, AT, CH, NL), ohne WSDC
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: 'hannover',
        regionalScope: 'all',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual([
      'hannover-party',
      'berlin-social',
      'leipzig-social',
      'wien-social',
      'zuerich-social',
      'basel-social',
      'amsterdam-social',
    ]);

    // Standort Hannover + Alle + globaler maxRadius 300 km -> kappt Wien/Zürich/Basel/Amsterdam sauber weg
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: 'hannover',
        regionalScope: 'all',
        proScope: 'off',
        wsdcScope: 'off',
        maxRadius: 300,
      }).map((e) => e.id),
    ).toEqual(['hannover-party', 'berlin-social', 'leipzig-social']);

    // Standort Berlin + Lokal (+15 km) -> nur Berlin-Social
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: 'berlin',
        regionalScope: 'local',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['berlin-social']);

    // Standort Berlin + Region (≤ 175 km ab Berlin) -> Berlin (0 km) + Leipzig (~149 km), ohne Hannover (~250 km)
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: 'berlin',
        regionalScope: 'region',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['berlin-social', 'leipzig-social']);

    // Standort Zürich + Region (≤ 175 km ab Zürich) -> Zürich (0 km) + Basel (~75 km), ohne Wien/Berlin/Hannover
    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: 'zuerich',
        regionalScope: 'region',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['zuerich-social', 'basel-social']);
  });

  it('distinguishes European (eu) from worldwide (all) WSDC events and round-trips ?wsdc=all', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'de-wsdc', region: 'berlin', ort: 'Berlin', wsdc: true, countryCode: 'DE', distanceKm: 250 }),
      makeEvent({ id: 'fr-wsdc', region: 'paris', ort: 'Paris', wsdc: true, countryCode: 'FR', distanceKm: 750 }),
      makeEvent({ id: 'us-wsdc', region: 'atlanta', regionLabel: 'Atlanta (US) · ~7.450 km', ort: 'Atlanta, USA', wsdc: true, countryCode: 'US', distanceKm: 7450 }),
      makeEvent({ id: 'sg-wsdc', region: 'singapore', regionLabel: 'Singapore (SG) · ~10.100 km', ort: 'Singapore', wsdc: true, countryCode: 'SG', distanceKm: 10100 }),
    ];

    expect(
      filterPlannerEvents(events, {
        ...DEFAULT_PLANNER_FILTER,
        regionalScope: 'off',
        proScope: 'off',
        wsdcScope: 'eu',
      }).map((e) => e.id),
    ).toEqual(['de-wsdc', 'fr-wsdc']);

    const allState: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      regionalScope: 'off',
      proScope: 'off',
      wsdcScope: 'all',
    };
    expect(filterPlannerEvents(events, allState).map((e) => e.id)).toEqual([
      'de-wsdc',
      'fr-wsdc',
      'us-wsdc',
      'sg-wsdc',
    ]);
    const qs = buildPlannerFilterSearch(allState);
    expect(qs).toContain('wsdc=all');
    expect(readPlannerFilterFromSearch(qs).wsdcScope).toBe('all');
  });

  it('recalculates both distanceKm and regionLabel in withHomeCityDistances for any selected homeCity', () => {
    const ahrensburgEvent = makeEvent({
      id: 'ev-ahrensburg',
      region: 'ahrensburg',
      regionLabel: 'Ahrensburg · ~150 km',
      ort: 'Ahrensburg',
      lat: 53.676979,
      lng: 10.239687,
      distanceKm: 150,
    });
    const xmasSwing = makeEvent({
      id: 'ev-hh-xmas',
      titel: 'Hamburg Christmas Swing',
      region: 'hamburg',
      regionLabel: 'Hamburg · ~155 km',
      ort: 'Hamburg',
      lat: 53.620874,
      lng: 9.952882,
      distanceKm: 155,
      pro: true,
    });
    const amsterdamEvent = makeEvent({
      id: 'ev-ams',
      region: 'amsterdam',
      regionLabel: 'Amsterdam (NL) · ~330 km',
      ort: 'Amsterdam',
      countryCode: 'NL',
      lat: 52.3676,
      lng: 4.9041,
      distanceKm: 330,
    });
    const noCoordsEvent = makeEvent({
      id: 'ev-nocoords',
      region: 'badhomburg',
      regionLabel: 'Bad Homburg · ~250 km',
      ort: 'Bad Homburg',
      lat: null,
      lng: null,
      distanceKm: 250,
    });

    const allEvents = [ahrensburgEvent, xmasSwing, amsterdamEvent, noCoordsEvent];

    // Hannover (Default): Originalwerte unverändert
    const fromHannover = withHomeCityDistances(
      allEvents,
      'hannover',
      resolveHomeCityCoords('hannover', allEvents),
    );
    expect(fromHannover[1].distanceKm).toBe(155);
    expect(fromHannover[1].regionLabel).toBe('Hamburg · ~155 km');

    // Ahrensburg (nicht in CITY_COORDS, Koordinaten aus Event-lat/lng):
    const ahrensburgCoords = resolveHomeCityCoords('ahrensburg', allEvents);
    const fromAhrensburg = withHomeCityDistances(allEvents, 'ahrensburg', ahrensburgCoords);
    expect(fromAhrensburg[0].distanceKm).toBe(0);
    expect(fromAhrensburg[0].regionLabel).toBe('Ahrensburg');
    expect(fromAhrensburg[1].distanceKm).toBe(20);
    expect(fromAhrensburg[1].regionLabel).toBe('Hamburg');
    // Event ohne Koordinaten zeigt keine veraltete Hannover-Entfernung mehr
    expect(fromAhrensburg[3].distanceKm).toBeNull();
    expect(fromAhrensburg[3].regionLabel).toBe('Bad Homburg');

    // Amsterdam (mit Länderkürzel im Legacy-Label):
    const amsterdamCoords = resolveHomeCityCoords('amsterdam', allEvents);
    const fromAmsterdam = withHomeCityDistances(allEvents, 'amsterdam', amsterdamCoords);
    expect(fromAmsterdam[2].distanceKm).toBe(0);
    expect(fromAmsterdam[2].regionLabel).toBe('Amsterdam');
    expect(fromAmsterdam[1].distanceKm).toBe(365);
    expect(fromAmsterdam[1].regionLabel).toBe('Hamburg');

    // Original-Objekte bleiben unmutiert
    expect(xmasSwing.distanceKm).toBe(155);
    expect(xmasSwing.regionLabel).toBe('Hamburg · ~155 km');
  });
});

describe('homeCity localStorage persistence with URL precedence', () => {
  function makeStorage(initial: Record<string, string> = {}) {
    const map = new Map<string, string>(Object.entries(initial));
    return {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => {
        map.set(key, value);
      },
      removeItem: (key: string) => {
        map.delete(key);
      },
    };
  }

  it('reads, normalizes, writes, and clears the stored homeCity', () => {
    const storage = makeStorage();
    expect(readStoredHomeCity(storage)).toBeNull();

    writeStoredHomeCity('Köln', storage);
    expect(storage.getItem(HOME_CITY_STORAGE_KEY)).toBe('koeln');
    expect(readStoredHomeCity(storage)).toBe('koeln');

    writeStoredHomeCity('   ', storage);
    expect(readStoredHomeCity(storage)).toBeNull();

    writeStoredHomeCity('Hamburg', storage);
    expect(readStoredHomeCity(storage)).toBe('hamburg');
    clearStoredHomeCity(storage);
    expect(readStoredHomeCity(storage)).toBeNull();
  });

  it('prefers explicit URL ?home= without overwriting stored homeCity, and falls back to stored value otherwise', () => {
    const storage = makeStorage({ [HOME_CITY_STORAGE_KEY]: 'hamburg' });

    // No URL home -> fallback to stored value
    expect(readPlannerFilterWithStoredHome('', {}, storage).homeCity).toBe('hamburg');
    expect(readPlannerFilterWithStoredHome('?reg=50', {}, storage).homeCity).toBe('hamburg');

    // Explicit URL home -> wins for this visit without overwriting storage
    expect(readPlannerFilterWithStoredHome('?home=berlin', {}, storage).homeCity).toBe('berlin');
    expect(readStoredHomeCity(storage)).toBe('hamburg');

    // Neither URL nor storage -> fallback to brand/page default
    const emptyStorage = makeStorage();
    expect(readPlannerFilterWithStoredHome('', { homeCity: 'muenchen' }, emptyStorage).homeCity).toBe('muenchen');
  });
});

describe('resolveRegionalScopeForRadius', () => {
  it('returns the km limit for each regionalScope', () => {
    expect(getRegionalScopeMaxKm('local')).toBe(15);
    expect(getRegionalScopeMaxKm('50')).toBe(50);
    expect(getRegionalScopeMaxKm('100')).toBe(100);
    expect(getRegionalScopeMaxKm('region')).toBe(175);
    expect(getRegionalScopeMaxKm('300')).toBe(300);
    expect(getRegionalScopeMaxKm('off')).toBeNull();
    expect(getRegionalScopeMaxKm('all')).toBeNull();
  });

  it('auto-widens regionalScope to all when maxRadius exceeds current scope', () => {
    expect(resolveRegionalScopeForRadius('local', 50)).toBe('all');
    expect(resolveRegionalScopeForRadius('50', 100)).toBe('all');
    expect(resolveRegionalScopeForRadius('100', 250)).toBe('all');
    expect(resolveRegionalScopeForRadius('region', 250)).toBe('all');
    expect(resolveRegionalScopeForRadius('300', 500)).toBe('all');
  });

  it('keeps regionalScope unchanged when radius fits, is cleared, or scope is off/all', () => {
    expect(resolveRegionalScopeForRadius('local', 0)).toBe('local');
    expect(resolveRegionalScopeForRadius('50', 50)).toBe('50');
    expect(resolveRegionalScopeForRadius('100', 50)).toBe('100');
    expect(resolveRegionalScopeForRadius('region', 100)).toBe('region');
    expect(resolveRegionalScopeForRadius('300', 250)).toBe('300');
    expect(resolveRegionalScopeForRadius('50', null)).toBe('50');
    expect(resolveRegionalScopeForRadius('off', 250)).toBe('off');
    expect(resolveRegionalScopeForRadius('all', 50)).toBe('all');
  });

  it('filters Pro events strictly by countryCode for de, dach, eu, and all', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'pro-de', pro: true, countryCode: 'DE', region: 'Berlin', ort: 'Berlin', distanceKm: 280 }),
      makeEvent({ id: 'pro-at', pro: true, countryCode: 'AT', region: 'Wien', ort: 'Wien', distanceKm: 650 }),
      makeEvent({ id: 'pro-fr', pro: true, countryCode: 'FR', region: 'Paris', ort: 'Paris', distanceKm: 750 }),
      makeEvent({ id: 'pro-us', pro: true, countryCode: 'US', region: 'Austin', ort: 'Austin', distanceKm: 8200 }),
    ];
    const base: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      categories: [],
      regionalScope: 'off',
      wsdcScope: 'off',
    };

    expect(filterPlannerEvents(events, { ...base, proScope: 'de' }).map((e) => e.id)).toEqual(['pro-de']);
    expect(filterPlannerEvents(events, { ...base, proScope: 'dach' }).map((e) => e.id)).toEqual(['pro-de', 'pro-at']);
    expect(filterPlannerEvents(events, { ...base, proScope: 'eu' }).map((e) => e.id)).toEqual(['pro-de', 'pro-at', 'pro-fr']);
    expect(filterPlannerEvents(events, { ...base, proScope: 'all' }).map((e) => e.id)).toEqual(['pro-de', 'pro-at', 'pro-fr', 'pro-us']);

    const parsed = readPlannerFilterFromSearch('?reg=300&pro=eu&wsdc=all');
    expect(parsed.regionalScope).toBe('300');
    expect(parsed.proScope).toBe('eu');
    expect(parsed.wsdcScope).toBe('all');
  });

  it('filters Pro and WSDC dynamically by homeCity country and continent', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'wsdc-us', wsdc: true, countryCode: 'US', region: 'Austin', ort: 'Austin', distanceKm: 8200 }),
      makeEvent({ id: 'wsdc-ca', wsdc: true, countryCode: 'CA', region: 'Toronto', ort: 'Toronto', distanceKm: 6300 }),
      makeEvent({ id: 'wsdc-de', wsdc: true, countryCode: 'DE', region: 'Berlin', ort: 'Berlin', distanceKm: 280 }),
      makeEvent({ id: 'wsdc-fr', wsdc: true, countryCode: 'FR', region: 'Paris', ort: 'Paris', distanceKm: 750 }),
      makeEvent({ id: 'wsdc-au', wsdc: true, countryCode: 'AU', region: 'Sydney', ort: 'Sydney', distanceKm: 16000 }),
      makeEvent({ id: 'pro-us', pro: true, countryCode: 'US', region: 'Boston', ort: 'Boston', distanceKm: 5800 }),
      makeEvent({ id: 'pro-fr', pro: true, countryCode: 'FR', region: 'Lyon', ort: 'Lyon', distanceKm: 850 }),
    ];

    const usState: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      categories: [],
      homeCity: 'austin',
      regionalScope: 'off',
      proScope: 'country',
      wsdcScope: 'continent',
    };
    expect(filterPlannerEvents(events, usState).map((e) => e.id)).toEqual([
      'wsdc-us',
      'wsdc-ca',
      'pro-us',
    ]);

    const auState: PlannerFilterState = {
      ...usState,
      homeCity: 'sydney',
      proScope: 'off',
      wsdcScope: 'country',
    };
    expect(filterPlannerEvents(events, auState).map((e) => e.id)).toEqual(['wsdc-au']);

    const euState: PlannerFilterState = {
      ...usState,
      homeCity: 'paris',
      proScope: 'country',
      wsdcScope: 'continent',
    };
    expect(filterPlannerEvents(events, euState).map((e) => e.id)).toEqual([
      'wsdc-de',
      'wsdc-fr',
      'pro-fr',
    ]);

    const parsed = readPlannerFilterFromSearch('?home=austin&pro=country&wsdc=continent');
    expect(parsed.homeCity).toBe('austin');
    expect(parsed.proScope).toBe('country');
    expect(parsed.wsdcScope).toBe('continent');

    const worldWsdcState: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      categories: [],
      homeCity: 'austin',
      regionalScope: 'off',
      proScope: 'off',
      wsdcScope: 'all',
    };
    expect(getPlannerRegionOptions(events, worldWsdcState, 'de').map((r) => [r.key, r.count])).toEqual([
      ['continent:eu', 2],
      ['continent:na', 2],
      ['continent:oc', 1],
    ]);
    expect(
      filterPlannerEvents(events, { ...worldWsdcState, country: 'continent:eu' }).map((e) => e.id),
    ).toEqual(['wsdc-de', 'wsdc-fr']);
    const contParsed = readPlannerFilterFromSearch('?wsdc=all&country=continent:eu');
    expect(contParsed.country).toBe('continent:eu');
    expect(buildPlannerFilterSearch(contParsed)).toContain('country=continent%3Aeu');

    const regCountryEvents: WcsEvent[] = [
      makeEvent({ id: 'reg-de', countryCode: 'DE', region: 'Berlin', ort: 'Berlin', distanceKm: 280 }),
      makeEvent({ id: 'reg-ch', countryCode: 'CH', region: 'Zürich', ort: 'Zürich', distanceKm: 550 }),
      makeEvent({ id: 'reg-fr', countryCode: 'FR', region: 'Paris', ort: 'Paris', distanceKm: 750 }),
    ];
    expect(
      filterPlannerEvents(regCountryEvents, {
        ...DEFAULT_PLANNER_FILTER,
        categories: [],
        homeCity: 'berlin',
        regionalScope: 'country',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['reg-de']);
    expect(
      filterPlannerEvents(regCountryEvents, {
        ...DEFAULT_PLANNER_FILTER,
        categories: [],
        homeCity: 'zuerich',
        regionalScope: 'country',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['reg-ch']);
    expect(getRegionalScopeMaxKm('country')).toBeNull();
    expect(readPlannerFilterFromSearch('?reg=country').regionalScope).toBe('country');
  });

  it('counts categories accurately in a single pass with hybrid inklParty and festival mapping', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'p1', kategorie: 'party', titel: 'Friday Swing Social' }),
      makeEvent({ id: 'k1', kategorie: 'kurs', titel: 'Beginner Class' }),
      makeEvent({ id: 'w1', kategorie: 'workshop', inklParty: 'offen', titel: 'Weekend Swing Workshop' }),
      makeEvent({ id: 'f1', kategorie: 'festival', titel: 'City Festival' }),
      makeEvent({ id: 's1', kategorie: 'sonstiges', titel: 'Community Meetup' }),
    ];
    const allOpen: PlannerFilterState = {
      ...DEFAULT_PLANNER_FILTER,
      regionalScope: 'all',
      categories: [],
    };
    expect(getPlannerCategoryCounts(events, allOpen)).toEqual({
      all: 5,
      noKurs: 4,
      party: 2, // p1 + w1 (inklParty='offen')
      kurs: 1,
      workshop: 2, // w1 + f1 (festival counts under workshop)
      sonstiges: 1,
    });

    // Cached search haystack still matches accurately across repeated queries
    expect(getPlannerCategoryCounts(events, { ...allOpen, search: 'swing' })).toEqual({
      all: 2,
      noKurs: 2,
      party: 2,
      kurs: 0,
      workshop: 1,
      sonstiges: 0,
    });
    expect(getPlannerCategoryCounts(events, { ...allOpen, search: 'meetup' })).toEqual({
      all: 1,
      noKurs: 1,
      party: 0,
      kurs: 0,
      workshop: 0,
      sonstiges: 1,
    });
  });
});

describe('custom regional radius (slider)', () => {
  it('normalizes slider km values to presets or custom strings and clamps bounds', () => {
    expect(normalizeRegionalScopeFromKm(10)).toBe('local');
    expect(normalizeRegionalScopeFromKm(15)).toBe('local');
    expect(normalizeRegionalScopeFromKm(50)).toBe('50');
    expect(normalizeRegionalScopeFromKm(65)).toBe('65');
    expect(normalizeRegionalScopeFromKm(73)).toBe('75');
    expect(normalizeRegionalScopeFromKm(100)).toBe('100');
    expect(normalizeRegionalScopeFromKm(175)).toBe('region');
    expect(normalizeRegionalScopeFromKm(300)).toBe('300');
    expect(normalizeRegionalScopeFromKm(500)).toBe('300');
  });

  it('resolves max km for custom scopes and filters events accurately', () => {
    expect(getRegionalScopeMaxKm('65')).toBe(65);
    expect(getRegionalScopeMaxKm('75')).toBe(75);
    expect(getRegionalScopeMaxKm('local')).toBe(15);
    expect(getRegionalScopeMaxKm('region')).toBe(175);
    expect(getRegionalScopeMaxKm('off')).toBeNull();
    expect(getRegionalScopeMaxKm('country')).toBeNull();
    expect(getRegionalScopeMaxKm('all')).toBeNull();

    const bs = makeEvent({ id: 'ev-bs', region: 'braunschweig', distanceKm: 56, lat: 52.2689, lng: 10.5268 });
    const bi = makeEvent({ id: 'ev-bi', region: 'bielefeld', distanceKm: 92, lat: 52.0302, lng: 8.5325 });

    const at50 = filterPlannerEvents([bs, bi], { ...DEFAULT_PLANNER_FILTER, regionalScope: '50' });
    expect(at50.map((e) => e.id)).toEqual([]);

    const at65 = filterPlannerEvents([bs, bi], { ...DEFAULT_PLANNER_FILTER, regionalScope: '65' });
    expect(at65.map((e) => e.id)).toEqual(['ev-bs']);

    const at100 = filterPlannerEvents([bs, bi], { ...DEFAULT_PLANNER_FILTER, regionalScope: '100' });
    expect(at100.map((e) => e.id)).toEqual(['ev-bs', 'ev-bi']);
  });

  it('parses and serializes custom ?reg=<km> query parameters safely', () => {
    const parsed = readPlannerFilterFromSearch('?reg=65');
    expect(parsed.regionalScope).toBe('65');
    expect(buildPlannerFilterSearch(parsed)).toBe('?reg=65');

    // Preset snap via URL
    expect(readPlannerFilterFromSearch('?reg=175').regionalScope).toBe('region');
    expect(readPlannerFilterFromSearch('?reg=20').regionalScope).toBe('local');
    // Out-of-range values fall back safely
    expect(readPlannerFilterFromSearch('?reg=999').regionalScope).toBe(DEFAULT_PLANNER_FILTER.regionalScope);
    expect(readPlannerFilterFromSearch('?reg=5').regionalScope).toBe(DEFAULT_PLANNER_FILTER.regionalScope);
  });
});

describe('unified area scopes (Proposal 2) & locale-safe defaults', () => {
  it('canonicalizes area scope keys and generates localized short labels', () => {
    expect(canonicalizeAreaScope('DE')).toBe('de');
    expect(canonicalizeAreaScope('country:de')).toBe('de');
    expect(canonicalizeAreaScope('country:uk')).toBe('country:GB');
    expect(canonicalizeAreaScope('continent:eu')).toBe('eu');
    expect(canonicalizeAreaScope('continent:na')).toBe('continent:na');
    expect(canonicalizeAreaScope('fr-zone')).toBe('fr-zone');
    expect(canonicalizeAreaScope('pl-neighbors')).toBe('pl-neighbors');
    expect(canonicalizeAreaScope('invalid')).toBeNull();

    expect(getAreaScopeShortLabel('de', 'de')).toBe('DE');
    expect(getAreaScopeShortLabel('dach', 'de')).toBe('DACH');
    expect(getAreaScopeShortLabel('fr-zone', 'fr')).toBe('Zone FR');
    expect(getAreaScopeShortLabel('fr-zone', 'pl')).toBe('Strefa FR');
    expect(getAreaScopeShortLabel('pl-neighbors', 'pl')).toBe('PL+');
    expect(getAreaScopeShortLabel('continent:na', 'en')).toBe('N. America');
    expect(getAreaScopeShortLabel('country:FR', 'fr')).toBe('FR');
  });

  it('matches events accurately against country, sprachraum, and continent scopes', () => {
    const de = makeEvent({ id: 'de', countryCode: 'DE', region: 'berlin' });
    const chFr = makeEvent({ id: 'ch-fr', countryCode: 'CH', region: 'geneve', regionLabel: 'Genève' });
    const chDe = makeEvent({ id: 'ch-de', countryCode: 'CH', region: 'zuerich', regionLabel: 'Zürich' });
    const fr = makeEvent({ id: 'fr', countryCode: 'FR', region: 'paris' });
    const beFr = makeEvent({ id: 'be-fr', countryCode: 'BE', region: 'bruxelles', regionLabel: 'Bruxelles' });
    const pl = makeEvent({ id: 'pl', countryCode: 'PL', region: 'warsaw' });
    const cz = makeEvent({ id: 'cz', countryCode: 'CZ', region: 'prague' });
    const us = makeEvent({ id: 'us', countryCode: 'US', region: 'austin' });
    const au = makeEvent({ id: 'au', countryCode: 'AU', region: 'sydney' });

    expect(eventMatchesAreaScope(de, 'de')).toBe(true);
    expect(eventMatchesAreaScope(fr, 'de')).toBe(false);
    expect(eventMatchesAreaScope(chDe, 'dach')).toBe(true);
    expect(eventMatchesAreaScope(fr, 'fr-zone')).toBe(true);
    expect(eventMatchesAreaScope(chFr, 'fr-zone')).toBe(true);
    expect(eventMatchesAreaScope(beFr, 'fr-zone')).toBe(true);
    expect(eventMatchesAreaScope(chDe, 'fr-zone')).toBe(false);
    expect(eventMatchesAreaScope(pl, 'pl-neighbors')).toBe(true);
    expect(eventMatchesAreaScope(cz, 'pl-neighbors')).toBe(true);
    expect(eventMatchesAreaScope(de, 'pl-neighbors')).toBe(true);
    expect(eventMatchesAreaScope(fr, 'pl-neighbors')).toBe(false);
    expect(eventMatchesAreaScope(us, 'continent:na')).toBe(true);
    expect(eventMatchesAreaScope(au, 'continent:oc')).toBe(true);
    expect(eventMatchesAreaScope(fr, 'eu')).toBe(true);
    expect(eventMatchesAreaScope(us, 'eu')).toBe(false);
  });

  it('builds grouped picker options with counts per brand and locale', () => {
    const events = [
      makeEvent({ id: 'w-de', wsdc: true, countryCode: 'DE', region: 'berlin' }),
      makeEvent({ id: 'w-at', wsdc: true, countryCode: 'AT', region: 'wels' }),
      makeEvent({ id: 'w-fr', wsdc: true, countryCode: 'FR', region: 'paris' }),
      makeEvent({ id: 'w-us', wsdc: true, countryCode: 'US', region: 'austin' }),
    ];

    const hannoverGroups = getPlannerAreaPickerGroups(events, 'wsdc', {
      pubLocale: 'de',
      homeCountryCode: 'DE',
      brandId: 'hannover',
    });
    expect(hannoverGroups.quick.map((o) => o.value)).toEqual([
      'de',
      'dach',
      'country:AT',
      'country:CH',
    ]);
    expect(hannoverGroups.quick.find((o) => o.value === 'dach')?.count).toBe(2);
    expect(hannoverGroups.continents.map((o) => o.value)).toEqual(['eu', 'continent:na']);
    expect(hannoverGroups.countries.map((o) => o.value)).toEqual(['country:FR', 'country:US']);

    const enGlobalGroups = getPlannerAreaPickerGroups(events, 'wsdc', {
      pubLocale: 'en',
      homeCountryCode: null,
      brandId: 'sugarpush',
    });
    expect(enGlobalGroups.quick).toEqual([]);
    expect(enGlobalGroups.continents.map((o) => o.value)).toEqual(['eu', 'continent:na']);
  });

  it('keeps Hannover locked on Hannover and Sugar Push city-free by default with isolated storage keys', () => {
    expect(getDefaultPlannerFilterForBrand('hannover', 'de').homeCity).toBe('hannover');
    expect(getDefaultPlannerFilterForBrand('hannover', 'en').homeCity).toBe('hannover');
    expect(getDefaultPlannerFilterForBrand('sugarpush', 'en')).toMatchObject({
      homeCity: '',
      regionalScope: 'off',
      proScope: 'all',
      wsdcScope: 'all',
    });
    expect(getDefaultPlannerFilterForBrand('sugarpush', 'fr')).toMatchObject({
      homeCity: '',
      regionalScope: 'country:FR',
      proScope: 'country:FR',
      wsdcScope: 'country:FR',
    });
    expect(getDefaultPlannerFilterForBrand('sugarpush', 'pl')).toMatchObject({
      homeCity: '',
      regionalScope: 'country:PL',
      proScope: 'country:PL',
      wsdcScope: 'country:PL',
    });
    expect(getWsdcDefaultScopeForBrand('hannover', 'de')).toBe('dach');
    expect(getWsdcDefaultScopeForBrand('sugarpush', 'en')).toBe('all');
    expect(getWsdcDefaultScopeForBrand('sugarpush', 'fr')).toBe('country:FR');
    expect(getWsdcDefaultScopeForBrand('sugarpush', 'pl')).toBe('country:PL');

    expect(getHomeCityStorageKey('hannover', 'de')).toBe('wcs-home-city-v1');
    expect(getHomeCityStorageKey('hannover', 'en')).toBe('wcs-home-city-v1');
    expect(getHomeCityStorageKey('sugarpush', 'de')).toBe('wcs-home-city-v1:de');
    expect(getHomeCityStorageKey('sugarpush', 'fr')).toBe('wcs-home-city-v1:fr');
    expect(getHomeCityStorageKey('sugarpush', 'pl')).toBe('wcs-home-city-v1:pl');
    expect(getHomeCityStorageKey('sugarpush', 'en')).toBe('wcs-home-city-v1:en');
  });

  it('guards distance scopes and clears distances when homeCity is empty, and round-trips ?home=none', () => {
    const evDe = makeEvent({ id: 'ev-de', countryCode: 'DE', region: 'hannover', distanceKm: 0 });
    const evFr = makeEvent({ id: 'ev-fr', countryCode: 'FR', region: 'paris', distanceKm: 650 });

    const distFree = withHomeCityDistances([evDe, evFr], '', [52.3759, 9.732]);
    expect(distFree.every((e) => e.distanceKm === null)).toBe(true);

    // Without homeCity, distance scopes return empty instead of silently using Hannover
    expect(
      filterPlannerEvents([evDe, evFr], {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: '',
        regionalScope: 'local',
        proScope: 'off',
        wsdcScope: 'off',
      }),
    ).toEqual([]);

    // Area scopes work seamlessly without homeCity
    expect(
      filterPlannerEvents([evDe, evFr], {
        ...DEFAULT_PLANNER_FILTER,
        homeCity: '',
        regionalScope: 'country:FR',
        proScope: 'off',
        wsdcScope: 'off',
      }).map((e) => e.id),
    ).toEqual(['ev-fr']);

    const parsed = readPlannerFilterFromSearch('?home=none&pro=country:FR&wsdc=continent:na');
    expect(parsed.homeCity).toBe('');
    expect(parsed.proScope).toBe('country:FR');
    expect(parsed.wsdcScope).toBe('continent:na');
    expect(buildPlannerFilterSearch(parsed)).toBe('?home=none&pro=country%3AFR&wsdc=continent%3Ana');
  });
});


