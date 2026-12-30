import { describe, expect, it } from 'vitest';
import { HANNOVER_BRAND_CONFIG, SUGARPUSH_BRAND_CONFIG } from '../brands/index.ts';
import {
  getCityLandingPath,
  getWsdcCountryLandingPath,
  renderLandingPageHtml,
  selectCityLandingPages,
  selectWsdcCountryLandingPages,
} from './landingPages.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'ev-1',
    status: 'aktiv',
    datum: '2027-02-10',
    endDatum: '',
    uhrzeit: '20:00 Uhr',
    titel: 'WCS Social',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover · 0 km',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Hannover',
    veranstalter: 'WCS Hannover',
    preis: '10 €',
    quelle: '',
    beschreibung: 'Test event.',
    hinzugefuegt_am: '2026-12-01',
    wsdc: false,
    pro: false,
    website: 'https://example.com',
    anmeldung: '',
    wiederholung: '',
    lat: 52.38,
    lng: 9.74,
    ...overrides,
  };
}

describe('static city & WSDC country landing pages (Split-Indexing)', () => {
  it('keeps regional cities on hannover and WSDC countries + overregional cities exclusively on sugarpush', () => {
    const events: WcsEvent[] = [
      ...Array.from({ length: 6 }, (_, i) =>
        makeEvent({ id: `han-${i}`, region: 'hannover', regionLabel: 'Hannover · 0 km', distanceKm: 0 }),
      ),
      ...Array.from({ length: 8 }, (_, i) =>
        makeEvent({
          id: `ber-${i}`,
          region: 'berlin',
          regionLabel: 'Berlin · ~285 km',
          distanceKm: 285,
        }),
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        makeEvent({
          id: `fr-${i}`,
          wsdc: true,
          kategorie: 'festival',
          region: 'paris',
          regionLabel: 'Paris (FR)',
          countryCode: 'FR',
          distanceKm: 775,
        }),
      ),
    ];

    const hanCities = selectCityLandingPages(events, HANNOVER_BRAND_CONFIG);
    const hanCountries = selectWsdcCountryLandingPages(events, HANNOVER_BRAND_CONFIG);
    expect(hanCities.map((c) => c.slug)).toEqual(['hannover']);
    expect(hanCountries).toEqual([]);

    const spCities = selectCityLandingPages(events, SUGARPUSH_BRAND_CONFIG);
    const spCountries = selectWsdcCountryLandingPages(events, SUGARPUSH_BRAND_CONFIG);
    expect(spCities.map((c) => c.slug)).toEqual(['berlin']);
    expect(spCountries.map((c) => c.countryCode)).toEqual(['FR']);

    expect(getCityLandingPath('hannover', 'de', HANNOVER_BRAND_CONFIG)).toBe('/events/hannover/');
    expect(getCityLandingPath('hannover', 'en', HANNOVER_BRAND_CONFIG)).toBe('/en/events/hannover/');
    expect(getCityLandingPath('berlin', 'en', SUGARPUSH_BRAND_CONFIG)).toBe('/events/berlin/');
    expect(getCityLandingPath('berlin', 'de', SUGARPUSH_BRAND_CONFIG)).toBe('/de/events/berlin/');
    expect(getWsdcCountryLandingPath(spCountries[0], 'en', SUGARPUSH_BRAND_CONFIG)).toBe('/wsdc/france/');
    expect(getWsdcCountryLandingPath(spCountries[0], 'de', SUGARPUSH_BRAND_CONFIG)).toBe('/de/wsdc/frankreich/');
  });

  it('renders localized HTML with canonical, reciprocal hreflang, and BreadcrumbList JSON-LD', () => {
    const events = Array.from({ length: 4 }, (_, i) =>
      makeEvent({
        id: `fr-${i}`,
        titel: `French Festival ${i + 1}`,
        wsdc: true,
        kategorie: 'festival',
        region: 'paris',
        regionLabel: 'Paris (FR)',
        ort: 'Paris',
        veranstalter: 'French Swing',
        countryCode: 'FR',
        distanceKm: 775,
      }),
    );
    const [frPage] = selectWsdcCountryLandingPages(events, SUGARPUSH_BRAND_CONFIG);
    const htmlEn = renderLandingPageHtml(frPage, 'en', SUGARPUSH_BRAND_CONFIG, [frPage]);
    expect(htmlEn).toContain('<html lang="en" data-brand="sugarpush">');
    expect(htmlEn).toContain('href="https://sugarpush.dance/wsdc/france/"');
    expect(htmlEn).toContain('hreflang="de" href="https://sugarpush.dance/de/wsdc/frankreich/"');
    expect(htmlEn).toContain('hreflang="x-default" href="https://sugarpush.dance/wsdc/france/"');
    expect(htmlEn).toContain('"@type": "BreadcrumbList"');
    expect(htmlEn).toContain('WSDC Events in France');
    expect(htmlEn).toContain('Open France WSDC list →');
    expect(htmlEn).toContain('href="/wsdc/?reg=off&amp;pro=off&amp;wsdc=all&amp;country=FR" rel="nofollow"');
    expect(htmlEn).toContain('href="/events/?reg=off&amp;pro=off&amp;wsdc=all&amp;country=FR" rel="nofollow"');
    expect(htmlEn).toContain('href="/calendar/?reg=off&amp;pro=off&amp;wsdc=all&amp;country=FR" rel="nofollow"');
    expect(htmlEn).toContain('href="/map/?reg=off&amp;pro=off&amp;wsdc=all&amp;country=FR" rel="nofollow"');
    expect(htmlEn).not.toContain('Hannover');

    const cityEvents = Array.from({ length: 6 }, (_, i) =>
      makeEvent({
        id: `hh-${i}`,
        titel: `Hamburg Event ${i + 1}`,
        region: 'hamburg',
        regionLabel: 'Hamburg · ~130 km',
        distanceKm: 130,
      }),
    );
    const [hhPage] = selectCityLandingPages(cityEvents, HANNOVER_BRAND_CONFIG);
    const hhHtml = renderLandingPageHtml(hhPage, 'de', HANNOVER_BRAND_CONFIG, [hhPage]);
    expect(hhHtml).toContain(
      `<title>WCS Events Hamburg – Partys, Kurse &amp; Workshops | WCS Hannover</title>`,
    );
    expect(hhHtml).toContain('<h1>WCS Events Hamburg</h1>');
    expect(hhHtml).toContain(
      '<meta name="description" content="6 aktuelle West Coast Swing (WCS) Events in Hamburg – Partys, Kurse, Workshops und Festivals kompakt mit Terminen und Direktlinks." />',
    );
    const cityEventsWithWsdc = [
      ...cityEvents,
      makeEvent({
        id: 'hh-wsdc-1',
        titel: 'Hamburg WSDC Open',
        kategorie: 'festival',
        wsdc: true,
        region: 'hamburg',
        regionLabel: 'Hamburg',
        distanceKm: 130,
      }),
    ];
    const [hhPageWithWsdc] = selectCityLandingPages(cityEventsWithWsdc, HANNOVER_BRAND_CONFIG);
    expect(hhPageWithWsdc.events).toHaveLength(7);
    expect(hhPageWithWsdc.events.some((e) => e.id === 'hh-wsdc-1')).toBe(true);

    expect(hhHtml).not.toContain('href="/events/?cats=all&amp;reg=all&amp;pro=all&amp;wsdc=all&amp;city=hamburg"');
    expect(hhHtml).not.toContain('href="/planer/?cats=all&amp;reg=all&amp;pro=all&amp;wsdc=all&amp;city=hamburg"');
    expect(hhHtml).not.toContain('href="/kalender/?cats=all&amp;reg=all&amp;pro=all&amp;wsdc=all&amp;city=hamburg"');
    expect(hhHtml).not.toContain('href="/karte/?cats=all&amp;reg=all&amp;pro=all&amp;wsdc=all&amp;city=hamburg"');
    expect(hhHtml).toContain('id="cal-subscribe-btn"');
    expect(hhHtml).toContain('href="webcal://www.wcs-hannover.de/feeds/city-hamburg.ics" rel="nofollow"');
    expect(hhHtml).toContain(
      'href="https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fwww.wcs-hannover.de%2Ffeeds%2Fcity-hamburg.ics"',
    );
    expect(hhHtml).toContain('id="copy-ics-btn"');
    expect(hhHtml).toContain('Hamburg-Kalender abonnieren');
    expect(hhHtml).toContain('Apple Kalender / Webcal');
    expect(hhHtml).toContain('Google Kalender');
    expect(hhHtml).toContain('ICS-Link kopieren');
    expect(hhHtml).toContain('id="copy-whatsapp-btn"');
    expect(hhHtml).toContain('Für WhatsApp kopieren');
    expect(hhHtml).toContain('Mehr Events entdecken →');
    expect(hhHtml).toContain('<section class="landing-hero">');
    expect(hhHtml).toContain('<div class="hero-eyebrow"><svg');
    expect(hhHtml).toContain('6 Events');
    expect(hhHtml).toContain('class="list-filters"');
    expect(hhHtml).toContain('data-filter-btn="all"');
    expect(hhHtml).toContain('data-filter-cat="party"');
    expect(hhHtml).toContain('.wrap { width: 100%; max-width: 1024px; margin: 0 auto; padding-left: 1rem; padding-right: 1rem; }');
    expect(hhHtml).toContain('main { flex: 1; padding-top: 1.5rem; padding-bottom: 3rem; }');

    const hhHtmlEn = renderLandingPageHtml(hhPage, 'en', HANNOVER_BRAND_CONFIG, [hhPage]);
    expect(hhHtmlEn).toContain(
      `<title>WCS Events Hamburg – Socials &amp; Workshops | WCS Hannover</title>`,
    );
    expect(hhHtmlEn).toContain('<h1>WCS Events in Hamburg</h1>');
    expect(hhHtmlEn).toContain(
      '<meta name="description" content="6 active West Coast Swing (WCS) events in Hamburg – socials, classes, workshops, and festivals with dates, venues, and direct links." />',
    );
  });

  it('generates native PL/FR city pages and 4-language WSDC country pages on sugarpush', () => {
    const events: WcsEvent[] = [
      ...Array.from({ length: 7 }, (_, i) =>
        makeEvent({
          id: `krk-${i}`,
          titel: `Krakow Class ${i + 1}`,
          kategorie: 'kurs',
          region: 'krakow',
          regionLabel: 'Kraków (PL)',
          countryCode: 'PL',
          distanceKm: 750,
        }),
      ),
      ...Array.from({ length: 7 }, (_, i) =>
        makeEvent({
          id: `nan-${i}`,
          titel: `Nantes Social ${i + 1}`,
          kategorie: 'party',
          region: 'nantes',
          regionLabel: 'Nantes (FR)',
          countryCode: 'FR',
          distanceKm: 980,
        }),
      ),
      ...Array.from({ length: 4 }, (_, i) =>
        makeEvent({
          id: `plw-${i}`,
          titel: `Poland WSDC ${i + 1}`,
          wsdc: true,
          kategorie: 'festival',
          region: 'warsaw',
          regionLabel: 'Warsaw (PL)',
          countryCode: 'PL',
          distanceKm: 700,
        }),
      ),
    ];

    const cities = selectCityLandingPages(events, SUGARPUSH_BRAND_CONFIG);
    const countries = selectWsdcCountryLandingPages(events, SUGARPUSH_BRAND_CONFIG);
    const krk = cities.find((c) => c.slug === 'krakow')!;
    const nan = cities.find((c) => c.slug === 'nantes')!;
    const plCountry = countries.find((c) => c.countryCode === 'PL')!;

    expect(getCityLandingPath(krk.slug, 'pl', SUGARPUSH_BRAND_CONFIG)).toBe('/pl/events/krakow/');
    expect(getCityLandingPath(nan.slug, 'fr', SUGARPUSH_BRAND_CONFIG)).toBe('/fr/events/nantes/');
    expect(getWsdcCountryLandingPath(plCountry, 'pl', SUGARPUSH_BRAND_CONFIG)).toBe('/pl/wsdc/polska/');
    expect(getWsdcCountryLandingPath(plCountry, 'fr', SUGARPUSH_BRAND_CONFIG)).toBe('/fr/wsdc/pologne/');

    const krkHtml = renderLandingPageHtml(krk, 'pl', SUGARPUSH_BRAND_CONFIG, cities, ['de', 'en', 'pl']);
    expect(krkHtml).toContain('<html lang="pl" data-brand="sugarpush">');
    expect(krkHtml).toContain('hreflang="pl" href="https://sugarpush.dance/pl/events/krakow/"');
    expect(krkHtml).toContain('hreflang="x-default" href="https://sugarpush.dance/events/krakow/"');
    expect(krkHtml).toContain('<span class="badge" style="background:#0ea5e9">Kurs</span>');
    expect(krkHtml).not.toContain('href="/pl/wydarzenia/?cats=all&amp;reg=all&amp;pro=all&amp;wsdc=all&amp;city=krakow"');
    expect(krkHtml).toContain('data-filter-btn="all"');
    expect(krkHtml).toContain('data-filter-btn="kurs"');

    const nanHtml = renderLandingPageHtml(nan, 'fr', SUGARPUSH_BRAND_CONFIG, cities, ['de', 'en', 'fr']);
    expect(nanHtml).toContain('<html lang="fr" data-brand="sugarpush">');
    expect(nanHtml).toContain('hreflang="fr" href="https://sugarpush.dance/fr/events/nantes/"');
    expect(nanHtml).toContain('Soirée / Social');
    expect(nanHtml).not.toContain('href="/fr/evenements/?cats=all&amp;reg=all&amp;pro=all&amp;wsdc=all&amp;city=nantes"');
    expect(nanHtml).toContain('data-filter-btn="all"');
    expect(nanHtml).toContain('data-filter-btn="party"');

    const plHtml = renderLandingPageHtml(plCountry, 'pl', SUGARPUSH_BRAND_CONFIG, countries, ['de', 'en', 'fr', 'pl']);
    expect(plHtml).toContain('hreflang="fr" href="https://sugarpush.dance/fr/wsdc/pologne/"');
    expect(plHtml).toContain('hreflang="pl" href="https://sugarpush.dance/pl/wsdc/polska/"');
    expect(plHtml).toContain('Wydarzenia WSDC – Polska');
    expect(plHtml).toContain('<section class="landing-hero">');
    expect(plHtml).toContain('<div class="hero-eyebrow"><svg');
  });

  it('applies thermostat hysteresis for published city pages and normalizes Polish/Nordic letters', () => {
    const events4 = Array.from({ length: 4 }, (_, i) =>
      makeEvent({
        id: `ams-${i}`,
        region: 'amsterdam',
        regionLabel: 'Amsterdam',
        countryCode: 'NL',
        distanceKm: 360,
      }),
    );
    const wroclawEvents = Array.from({ length: 7 }, (_, i) =>
      makeEvent({
        id: `wro-${i}`,
        region: 'wrocław',
        regionLabel: 'Wrocław',
        countryCode: 'PL',
        distanceKm: 600,
      }),
    );

    // Without registry: amsterdam (4 < 7) is excluded; wrocław normalizes cleanly to wroclaw
    const withoutPrev = selectCityLandingPages([...events4, ...wroclawEvents], SUGARPUSH_BRAND_CONFIG);
    expect(withoutPrev.map((c) => c.slug)).toEqual(['wroclaw']);

    // With registry containing amsterdam: 4 >= 3 keep floor retains amsterdam
    const withPrev = selectCityLandingPages(
      [...events4, ...wroclawEvents],
      SUGARPUSH_BRAND_CONFIG,
      new Set(['amsterdam']),
    );
    expect(withPrev.map((c) => c.slug)).toEqual(['wroclaw', 'amsterdam']);

    // Drops amsterdam once it falls below keep floor (2 < 3)
    const dropped = selectCityLandingPages(
      [...events4.slice(0, 2), ...wroclawEvents],
      SUGARPUSH_BRAND_CONFIG,
      new Set(['amsterdam']),
    );
    expect(dropped.map((c) => c.slug)).toEqual(['wroclaw']);
  });
});
