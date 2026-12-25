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
    expect(htmlEn).toContain('href="/planner/?reg=off&amp;pro=off&amp;wsdc=all&amp;country=FR" rel="nofollow"');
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
    const escapedHannoverTitle = HANNOVER_BRAND_CONFIG.title.replace(/&/g, '&amp;');
    const hhHtml = renderLandingPageHtml(hhPage, 'de', HANNOVER_BRAND_CONFIG, [hhPage]);
    expect(hhHtml).toContain(
      `<title>WCS Events Hamburg – West Coast Swing Partys, Kurse &amp; Workshops | ${escapedHannoverTitle}</title>`,
    );
    expect(hhHtml).toContain('<h1>WCS Events Hamburg</h1>');
    expect(hhHtml).toContain(
      '<meta name="description" content="6 aktuelle West Coast Swing (WCS) Events in Hamburg – Partys, Kurse, Workshops und Festivals kompakt mit Terminen und Direktlinks." />',
    );
    expect(hhHtml).toContain('href="/events/?cats=all&amp;reg=all&amp;pro=de&amp;wsdc=all&amp;city=hamburg" rel="nofollow"');
    expect(hhHtml).toContain('href="/planer/?cats=all&amp;reg=all&amp;pro=de&amp;wsdc=all&amp;city=hamburg" rel="nofollow"');
    expect(hhHtml).toContain('href="/kalender/?cats=all&amp;reg=all&amp;pro=de&amp;wsdc=all&amp;city=hamburg" rel="nofollow"');
    expect(hhHtml).toContain('href="/karte/?cats=all&amp;reg=all&amp;pro=de&amp;wsdc=all&amp;city=hamburg" rel="nofollow"');

    const hhHtmlEn = renderLandingPageHtml(hhPage, 'en', HANNOVER_BRAND_CONFIG, [hhPage]);
    expect(hhHtmlEn).toContain(
      `<title>WCS Events Hamburg – West Coast Swing Socials, Classes &amp; Workshops | ${escapedHannoverTitle}</title>`,
    );
    expect(hhHtmlEn).toContain('<h1>WCS Events in Hamburg</h1>');
    expect(hhHtmlEn).toContain(
      '<meta name="description" content="6 active West Coast Swing (WCS) events in Hamburg – socials, classes, workshops, and festivals with dates, venues, and direct links." />',
    );
  });
});
