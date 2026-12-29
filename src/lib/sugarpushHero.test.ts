import { describe, expect, it } from 'vitest';
import {
  computeSugarPushHeroStats,
  getSugarPushDefaultFilterForLocale,
  getSugarPushScopeCountryForLocale,
  resolveProOrWsdcAreaScopeWithFallback,
  searchSugarPushCities,
} from './sugarpushHero.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent>): WcsEvent {
  return {
    status: 'aktiv',
    id: overrides.id ?? 'ev-1',
    datum: overrides.datum ?? '2027-02-10',
    endDatum: overrides.endDatum ?? '',
    uhrzeit: '',
    titel: overrides.titel ?? 'Test Event',
    kategorie: overrides.kategorie ?? 'party',
    region: overrides.region ?? 'paris',
    regionLabel: overrides.regionLabel ?? 'Paris',
    distanceKm: null,
    countryCode: overrides.countryCode ?? 'FR',
    ort: overrides.ort ?? '',
    veranstalter: '',
    preis: '',
    quelle: '',
    beschreibung: '',
    hinzugefuegt_am: '',
    wsdc: overrides.wsdc ?? false,
    pro: overrides.pro ?? false,
    anmeldungModus: '',
    locationDetails: '',
    website: '',
    anmeldung: '',
    wiederholung: '',
    lat: null,
    lng: null,
  };
}

describe('sugarpushHero', () => {
  it('maps public locales to the expected scope country', () => {
    expect(getSugarPushScopeCountryForLocale('en')).toBeNull();
    expect(getSugarPushScopeCountryForLocale('fr')).toBe('FR');
    expect(getSugarPushScopeCountryForLocale('pl')).toBe('PL');
    expect(getSugarPushScopeCountryForLocale('de')).toBe('DE');
  });

  it('builds locale-aware default filters without hardcoded city lock on EN/FR/PL/DE', () => {
    const en = getSugarPushDefaultFilterForLocale('en');
    expect(en.country).toBe('all');
    expect(en.regionalScope).toBe('off');
    expect(en.proScope).toBe('all');
    expect(en.wsdcScope).toBe('all');
    expect(en.homeCity).toBe('');

    const de = getSugarPushDefaultFilterForLocale('de');
    expect(de.country).toBe('all');
    expect(de.regionalScope).toBe('de');
    expect(de.proScope).toBe('de');
    expect(de.wsdcScope).toBe('de');
    expect(de.homeCity).toBe('');

    const pl = getSugarPushDefaultFilterForLocale('pl');
    expect(pl.country).toBe('all');
    expect(pl.regionalScope).toBe('country:PL');
    expect(pl.proScope).toBe('country:PL');
    expect(pl.wsdcScope).toBe('country:PL');
    expect(pl.homeCity).toBe('');

    const fr = getSugarPushDefaultFilterForLocale('fr');
    expect(fr.country).toBe('all');
    expect(fr.regionalScope).toBe('country:FR');
    expect(fr.proScope).toBe('country:FR');
    expect(fr.wsdcScope).toBe('country:FR');
    expect(fr.homeCity).toBe('');
  });

  it('computes global and scoped stats and deduplicates city casing/accents', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: '1', countryCode: 'PL', region: 'Poznań', regionLabel: 'Poznań', kategorie: 'kurs' }),
      makeEvent({ id: '2', countryCode: 'PL', region: 'poznan', regionLabel: 'Poznan', kategorie: 'party' }),
      makeEvent({ id: '3', countryCode: 'PL', region: 'krakow', regionLabel: 'Kraków', kategorie: 'workshop' }),
      makeEvent({ id: '4', countryCode: 'PL', region: 'warschau', regionLabel: 'Warsaw', kategorie: 'festival', wsdc: true }),
      makeEvent({ id: '5', countryCode: 'FR', region: 'Nantes', regionLabel: 'Nantes', kategorie: 'kurs' }),
      makeEvent({ id: '6', countryCode: 'FR', region: 'nantes', regionLabel: 'nantes', kategorie: 'party' }),
      makeEvent({ id: '7', countryCode: 'DE', region: 'berlin', regionLabel: 'Berlin', kategorie: 'workshop', pro: true }),
      makeEvent({ id: '8', countryCode: 'US', region: 'orlando', regionLabel: 'Orlando', kategorie: 'festival', wsdc: true }),
      makeEvent({ id: 'expired', datum: '2025-01-01', countryCode: 'PL', region: 'lodz', kategorie: 'party' }),
    ];

    const pl = computeSugarPushHeroStats(events, 'pl', { todayIso: '2026-12-27' });
    expect(pl.totalActive).toBe(8);
    expect(pl.countriesCount).toBe(4);
    expect(pl.globalWsdcCount).toBe(2);
    expect(pl.globalProCount).toBe(1);
    expect(pl.globalSocialCount).toBe(2);
    expect(pl.globalClassCount).toBe(2);
    expect(pl.globalClassCountries).toEqual(['FR', 'PL']);
    expect(pl.scopeTotalCount).toBe(4);
    expect(pl.scopeClassCount).toBe(1);
    expect(pl.scopeSocialCount).toBe(1);
    expect(pl.scopeWorkshopCount).toBe(1);
    expect(pl.scopeWsdcCount).toBe(1);
    expect(pl.scopeCityCount).toBe(3);
    expect(pl.topCities[0].key).toBe('warschau');
    expect(pl.topCities.find((c) => c.key === 'poznan')?.count).toBe(2);

    const fr = computeSugarPushHeroStats(events, 'fr', { todayIso: '2026-12-27' });
    expect(fr.scopeCityCount).toBe(1);
    expect(fr.topCities[0]).toMatchObject({ key: 'nantes', count: 2, countryCode: 'FR' });

    const en = computeSugarPushHeroStats(events, 'en', { todayIso: '2026-12-27' });
    expect(en.activeContinents).toEqual([
      { code: 'eu', filterKey: 'continent:eu', label: 'Europe', count: 5 },
      { code: 'na', filterKey: 'continent:na', label: 'North America', count: 1 },
    ]);
  });

  it('searches and prioritizes cities inside the active locale scope', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: '1', countryCode: 'DE', region: 'parchim', regionLabel: 'Parchim' }),
      makeEvent({ id: '2', countryCode: 'FR', region: 'paris', regionLabel: 'Paris' }),
      makeEvent({ id: '3', countryCode: 'FR', region: 'Paris', regionLabel: 'Paris' }),
    ];
    const hits = searchSugarPushCities(events, 'par', 'fr', { todayIso: '2026-12-27' });
    expect(hits[0]).toMatchObject({ key: 'paris', count: 2, countryCode: 'FR' });
    expect(hits[1]).toMatchObject({ key: 'parchim', count: 1, countryCode: 'DE' });
  });

  it('weights topCities by WSDC/Pro and caps distinct course organizers while keeping raw count', () => {
    const events: WcsEvent[] = [
      // Single school with 5 course rows -> +1 only (raw count 5)
      ...Array.from({ length: 5 }, (_, idx) => ({
        ...makeEvent({
          id: `bi-${idx}`,
          countryCode: 'DE',
          region: 'bielefeld',
          regionLabel: 'Bielefeld',
          kategorie: 'kurs',
        }),
        veranstalter: 'Tanzschule A',
      })),
      // 1 WSDC (+3) + 1 Pro (+2) -> score 5 (raw count 2)
      makeEvent({ id: 'd-1', countryCode: 'DE', region: 'duesseldorf', regionLabel: 'Düsseldorf', kategorie: 'festival', wsdc: true }),
      makeEvent({ id: 'd-2', countryCode: 'DE', region: 'duesseldorf', regionLabel: 'Düsseldorf', kategorie: 'festival', pro: true }),
      // 1 social (+1) + 4 distinct course orgs (capped at +3) -> score 4 (raw count 5)
      makeEvent({ id: 'b-s', countryCode: 'DE', region: 'braunschweig', regionLabel: 'Braunschweig', kategorie: 'party' }),
      ...['School 1', 'School 2', 'School 3', 'School 4'].map((org, idx) => ({
        ...makeEvent({
          id: `b-k-${idx}`,
          countryCode: 'DE',
          region: 'braunschweig',
          regionLabel: 'Braunschweig',
          kategorie: 'kurs',
        }),
        veranstalter: org,
      })),
    ];

    const de = computeSugarPushHeroStats(events, 'de', { todayIso: '2026-12-27' });
    expect(de.topCities.map((c) => c.key)).toEqual(['duesseldorf', 'braunschweig', 'bielefeld']);
    expect(de.topCities[0].count).toBe(2);
    expect(de.topCities[1].count).toBe(5);
    expect(de.topCities[2].count).toBe(5);
  });

  it('tracks category-accurate city/country counts and avoids double-counting workshop+pro', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'c1', countryCode: 'DE', region: 'berlin', kategorie: 'kurs' }),
      makeEvent({ id: 'c2', countryCode: 'DE', region: 'Berlin', kategorie: 'kurs' }),
      makeEvent({ id: 'c3', countryCode: 'FR', region: 'paris', kategorie: 'kurs' }),
      makeEvent({ id: 's1', countryCode: 'DE', region: 'hamburg', kategorie: 'party' }),
      makeEvent({ id: 's2', countryCode: 'PL', region: 'poznan', kategorie: 'party' }),
      makeEvent({ id: 'w1', countryCode: 'PL', region: 'krakow', kategorie: 'workshop' }),
      makeEvent({ id: 'wp1', countryCode: 'PL', region: 'krakow', kategorie: 'workshop', pro: true }),
      makeEvent({ id: 'p1', countryCode: 'PL', region: 'warschau', kategorie: 'festival', pro: true }),
      makeEvent({ id: 'f1', countryCode: 'US', region: 'boston', kategorie: 'festival', wsdc: true }),
      makeEvent({ id: 'f2', countryCode: 'PL', region: 'gdansk', kategorie: 'festival', wsdc: true }),
      // Event with wsdc + workshop must only count in WSDC, not in scopeWorkshopOrProCount
      makeEvent({ id: 'fw1', countryCode: 'PL', region: 'gdansk', kategorie: 'workshop', wsdc: true }),
    ];

    const en = computeSugarPushHeroStats(events, 'en', { todayIso: '2026-12-29' });
    expect(en.globalClassCount).toBe(3);
    expect(en.globalClassCityCount).toBe(2);
    expect(en.globalClassCountryCount).toBe(2);
    expect(en.globalSocialCount).toBe(2);
    expect(en.globalSocialCityCount).toBe(2);
    expect(en.globalSocialCountryCount).toBe(2);
    expect(en.globalProCount).toBe(2);
    expect(en.globalProCityCount).toBe(2);
    expect(en.globalProCountryCount).toBe(1);
    expect(en.globalWsdcCount).toBe(3);
    expect(en.globalWsdcCityCount).toBe(2);
    expect(en.globalWsdcCountryCount).toBe(2);

    const de = computeSugarPushHeroStats(events, 'de', { todayIso: '2026-12-29' });
    expect(de.scopeClassCount).toBe(2);
    expect(de.scopeClassCityCount).toBe(1);
    expect(de.scopeSocialCount).toBe(1);
    expect(de.scopeSocialCityCount).toBe(1);
    expect(de.scopeProCount).toBe(0);
    expect(de.scopeProCityCount).toBe(0);
    expect(de.scopeWsdcCount).toBe(0);
    expect(de.scopeWsdcCityCount).toBe(0);

    const pl = computeSugarPushHeroStats(events, 'pl', { todayIso: '2026-12-29' });
    expect(pl.scopeWorkshopOrProCount).toBe(3); // w1 + wp1 (once!) + p1; fw1 excluded (wsdc)
    expect(pl.scopeWorkshopOrProCityCount).toBe(2); // krakow, warschau
    expect(pl.scopeWsdcCount).toBe(2);
    expect(pl.scopeWsdcCityCount).toBe(1); // gdansk
  });

  it('resolves Pro/WSDC country and continent scopes with 0-hit fallback', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'de-pro', countryCode: 'DE', region: 'berlin', kategorie: 'workshop', pro: true }),
      makeEvent({ id: 'fr-wsdc', countryCode: 'FR', region: 'paris', kategorie: 'festival', wsdc: true }),
      makeEvent({ id: 'us-wsdc', countryCode: 'US', region: 'boston', kategorie: 'festival', wsdc: true }),
      makeEvent({ id: 'expired-at', datum: '2025-01-01', countryCode: 'AT', region: 'wien', kategorie: 'workshop', pro: true }),
    ];

    // Country hits (canonicalized DE -> 'de', US -> 'country:US')
    expect(
      resolveProOrWsdcAreaScopeWithFallback(events, 'pro', 'country', 'DE', { todayIso: '2026-12-29' }),
    ).toEqual({ scope: 'de', fellBackFromCountry: false });
    expect(
      resolveProOrWsdcAreaScopeWithFallback(events, 'wsdc', 'country', 'US', { todayIso: '2026-12-29' }),
    ).toEqual({ scope: 'country:US', fellBackFromCountry: false });

    // Country 0-hit (AT only has expired Pro) -> falls back to continent 'eu'
    expect(
      resolveProOrWsdcAreaScopeWithFallback(events, 'pro', 'country', 'AT', { todayIso: '2026-12-29' }),
    ).toEqual({ scope: 'eu', fellBackFromCountry: true });

    // Country 0-hit & continent 0-hit (AU has 0 Pro in Oceania) -> falls back to 'all'
    expect(
      resolveProOrWsdcAreaScopeWithFallback(events, 'pro', 'country', 'AU', { todayIso: '2026-12-29' }),
    ).toEqual({ scope: 'all', fellBackFromCountry: true });

    // Direct continent requests
    expect(
      resolveProOrWsdcAreaScopeWithFallback(events, 'wsdc', 'continent', 'US', { todayIso: '2026-12-29' }),
    ).toEqual({ scope: 'continent:na', fellBackFromCountry: false });
    expect(
      resolveProOrWsdcAreaScopeWithFallback(events, 'pro', 'continent', 'FR', { todayIso: '2026-12-29' }),
    ).toEqual({ scope: 'eu', fellBackFromCountry: false });

    // Null / invalid country code
    expect(
      resolveProOrWsdcAreaScopeWithFallback(events, 'wsdc', 'country', null, { todayIso: '2026-12-29' }),
    ).toEqual({ scope: 'all', fellBackFromCountry: false });
    expect(
      resolveProOrWsdcAreaScopeWithFallback(events, 'wsdc', 'country', 'EU', { todayIso: '2026-12-29' }),
    ).toEqual({ scope: 'all', fellBackFromCountry: false });
  });
});
