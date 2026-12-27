import { describe, expect, it } from 'vitest';
import { SUGARPUSH_BRAND_CONFIG } from '../brands/sugarpush/config.ts';
import {
  buildSugarPushCoreRouteAlternates,
  buildSugarPushEventAlternates,
  getSugarPushEventLocales,
  renderExtraLocaleCorePageHtml,
  renderExtraLocaleEventDetailHtml,
} from './multilangPages.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    status: 'aktiv',
    id: 'ev-ml-1',
    datum: '2027-04-10',
    endDatum: '2027-04-12',
    uhrzeit: '20:00',
    titel: 'Paris Swing Weekend',
    kategorie: 'festival',
    region: 'paris',
    regionLabel: 'Paris',
    countryCode: 'FR',
    distanceKm: 750,
    ort: 'Paris Center',
    veranstalter: 'Paris WCS',
    preis: '120 €',
    quelle: 'https://example.org/paris-swing',
    website: 'https://example.org/paris-swing',
    anmeldung: 'https://example.org/paris-swing/register',
    beschreibung: 'International WCS festival in Paris.',
    hinzugefuegt_am: '2026-12-01',
    wiederholung: '',
    lat: 48.8566,
    lng: 2.3522,
    wsdc: true,
    pro: false,
    ...overrides,
  };
}

describe('multilangPages (/fr/ & /pl/ on sugarpush.dance)', () => {
  it('computes reciprocal hreflang strictly per event scope', () => {
    const wsdc = makeEvent({ wsdc: true, pro: false, countryCode: 'FR' });
    expect(getSugarPushEventLocales(wsdc, SUGARPUSH_BRAND_CONFIG)).toEqual([
      'en',
      'de',
      'fr',
      'pl',
    ]);
    const wsdcAlts = buildSugarPushEventAlternates(wsdc, SUGARPUSH_BRAND_CONFIG);
    expect(wsdcAlts.map((a) => a.hreflang)).toEqual(['en', 'de', 'fr', 'pl', 'x-default']);

    const frSocial = makeEvent({
      id: 'fr-soc',
      wsdc: false,
      pro: false,
      countryCode: 'FR',
      kategorie: 'party',
    });
    expect(getSugarPushEventLocales(frSocial, SUGARPUSH_BRAND_CONFIG)).toEqual(['en', 'fr']);
    const frAlts = buildSugarPushEventAlternates(frSocial, SUGARPUSH_BRAND_CONFIG);
    expect(frAlts.map((a) => a.hreflang)).toEqual(['en', 'fr', 'x-default']);

    const plSocial = makeEvent({
      id: 'pl-soc',
      wsdc: false,
      pro: false,
      countryCode: 'PL',
      region: 'krakow',
      regionLabel: 'Kraków',
      kategorie: 'party',
    });
    expect(getSugarPushEventLocales(plSocial, SUGARPUSH_BRAND_CONFIG)).toEqual(['en', 'pl']);

    const gbSocial = makeEvent({
      id: 'gb-soc',
      wsdc: false,
      pro: false,
      countryCode: 'GB',
      region: 'london',
      regionLabel: 'London',
      kategorie: 'party',
    });
    expect(getSugarPushEventLocales(gbSocial, SUGARPUSH_BRAND_CONFIG)).toEqual(['en']);
    expect(buildSugarPushEventAlternates(gbSocial, SUGARPUSH_BRAND_CONFIG)).toEqual([]);
  });

  it('builds core route alternates with localized FR & PL slugs', () => {
    const alts = buildSugarPushCoreRouteAlternates(
      'kalender',
      '/calendar/',
      '/de/kalender/',
      SUGARPUSH_BRAND_CONFIG,
    );
    expect(alts).toContainEqual({
      hreflang: 'fr',
      href: 'https://sugarpush.dance/fr/calendrier/',
    });
    expect(alts).toContainEqual({
      hreflang: 'pl',
      href: 'https://sugarpush.dance/pl/kalendarz/',
    });
  });

  it('renders localized core and detail HTML with canonical and hreflang', () => {
    const wsdc = makeEvent();
    const coreHtml = renderExtraLocaleCorePageHtml({
      locale: 'fr',
      routeKey: 'home',
      events: [wsdc],
      brand: SUGARPUSH_BRAND_CONFIG,
      cssHref: '/assets/event-detail.css',
      enPath: '/',
      dePath: '/de/',
    });
    expect(coreHtml).toContain('<html lang="fr"');
    expect(coreHtml).toContain('<link rel="canonical" href="https://sugarpush.dance/fr/"');
    expect(coreHtml).toContain('hreflang="pl"');

    const detailHtml = renderExtraLocaleEventDetailHtml({
      locale: 'pl',
      event: wsdc,
      localizedFields: { beschreibung: 'Międzynarodowy festiwal WCS w Paryżu.' },
      brand: SUGARPUSH_BRAND_CONFIG,
      cssHref: '/assets/event-detail.css',
    });
    expect(detailHtml).toContain('<html lang="pl"');
    expect(detailHtml).toContain('Międzynarodowy festiwal WCS w Paryżu.');
    expect(detailHtml).toContain('hreflang="fr"');
    expect(detailHtml).not.toContain('data-event-langs-note="true"');
  });

  it('shows available-languages note, localizes date, and omits missing locales in switcher for local events', () => {
    const plSocial = makeEvent({
      id: 'pl-local-1',
      titel: 'Kraków Social',
      wsdc: false,
      pro: false,
      countryCode: 'PL',
      region: 'krakow',
      regionLabel: 'Kraków',
      kategorie: 'party',
      datum: '2027-04-10',
      endDatum: '',
    });
    const plHtml = renderExtraLocaleEventDetailHtml({
      locale: 'pl',
      event: plSocial,
      localizedFields: { beschreibung: 'Wieczorna impreza WCS w Krakowie.' },
      brand: SUGARPUSH_BRAND_CONFIG,
      cssHref: '/assets/event-detail.css',
    });
    expect(plHtml).toContain('kwi 2027');
    expect(plHtml).not.toContain('Apr 2027');
    expect(plHtml).toContain('data-event-langs-note="true"');
    expect(plHtml).toContain('Dostępne w:');
    expect(plHtml).not.toMatch(/id="lang-switcher"[\s\S]*?href="[^"]*\/de\/events\//);
    expect(plHtml).not.toMatch(/id="lang-switcher"[\s\S]*?href="[^"]*\/fr\/events\//);

    const frSocial = makeEvent({
      id: 'fr-local-1',
      titel: 'Nantes Social',
      wsdc: false,
      pro: false,
      countryCode: 'FR',
      region: 'nantes',
      regionLabel: 'Nantes',
      kategorie: 'party',
      datum: '2027-04-10',
      endDatum: '',
    });
    const frHtml = renderExtraLocaleEventDetailHtml({
      locale: 'fr',
      event: frSocial,
      localizedFields: { beschreibung: 'Soirée WCS à Nantes.' },
      brand: SUGARPUSH_BRAND_CONFIG,
      cssHref: '/assets/event-detail.css',
    });
    expect(frHtml).toContain('avr. 2027');
    expect(frHtml).toContain('data-event-langs-note="true"');
    expect(frHtml).toContain('Disponible en :');
    expect(frHtml).not.toMatch(/id="lang-switcher"[\s\S]*?href="[^"]*\/de\/events\//);
    expect(frHtml).not.toMatch(/id="lang-switcher"[\s\S]*?href="[^"]*\/pl\/events\//);
  });
});
