import { describe, expect, it, vi } from 'vitest';
import {
  buildEventDetailRenderContext,
  getEventDetailSharedCss,
  getEventDetailSharedScript,
  renderStaticEventDetailHtml,
} from './eventPageTemplate.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> & { id: string }): WcsEvent {
  return {
    status: 'aktiv',
    datum: '2027-03-12',
    endDatum: '2027-03-14',
    uhrzeit: '20:00 – 01:00 Uhr',
    titel: `Event ${overrides.id}`,
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Hannover',
    veranstalter: 'WCS Hannover',
    preis: '10 €',
    quelle: '',
    beschreibung: 'Test event description',
    hinzugefuegt_am: '',
    wsdc: false,
    pro: false,
    website: 'https://example.com',
    anmeldung: '',
    wiederholung: '',
    lat: 52.3759,
    lng: 9.732,
    ...overrides,
  };
}

describe('eventPageTemplate render context parity', () => {
  it('renders byte-for-byte identical HTML with and without EventDetailRenderContext', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'reg-parent', titel: 'Hannover Swing Weekend', kategorie: 'workshop', region: 'hannover', distanceKm: 0 }),
      makeEvent({ id: 'reg-child', titel: 'Hannover Weekend Party', kategorie: 'party', region: 'hannover', distanceKm: 0, parentId: 'reg-parent' }),
      makeEvent({ id: 'reg-other-city', titel: 'Bremen Social', kategorie: 'party', region: 'bremen', distanceKm: 100 }),
      makeEvent({ id: 'reg-han-2', titel: 'Hannover Friday Social', kategorie: 'party', region: 'hannover', distanceKm: 0 }),
      makeEvent({ id: 'pro-de-1', titel: 'Pro Intensive Dresden', kategorie: 'workshop', region: 'dresden', distanceKm: 370, pro: true }),
      makeEvent({ id: 'pro-de-2', titel: 'Pro Weekend Dresden', kategorie: 'workshop', region: 'dresden', distanceKm: 370, pro: true }),
      makeEvent({ id: 'pro-de-3', titel: 'Pro Workshop Berlin', kategorie: 'workshop', region: 'berlin', distanceKm: 285, pro: true }),
      makeEvent({ id: 'wsdc-de-1', titel: 'Berlin Swing', kategorie: 'festival', region: 'berlin', distanceKm: 285, countryCode: 'DE', wsdc: true }),
      makeEvent({ id: 'wsdc-de-2', titel: 'Munich Swing', kategorie: 'festival', region: 'muenchen', distanceKm: 490, countryCode: 'DE', wsdc: true }),
      makeEvent({ id: 'wsdc-at-1', titel: 'Vienna Swing', kategorie: 'festival', region: 'wien', distanceKm: 650, countryCode: 'AT', wsdc: true }),
      makeEvent({ id: 'wsdc-fr-1', titel: 'Paris Swing', kategorie: 'festival', region: 'paris', distanceKm: 750, countryCode: 'FR', wsdc: true }),
      makeEvent({ id: 'pl-krk-party', titel: 'Krakow Friday Social', kategorie: 'party', region: 'krakow', regionLabel: 'Kraków', distanceKm: 755, countryCode: 'PL', lat: 50.0647, lng: 19.945 }),
      makeEvent({ id: 'pl-krk-ws', titel: 'Krakow Weekend Workshop', kategorie: 'workshop', region: 'Kraków', regionLabel: 'Kraków', distanceKm: 755, countryCode: 'PL', lat: 50.0647, lng: 19.945 }),
      makeEvent({ id: 'pl-krk-kurs', titel: 'Krakow Beginners Class', kategorie: 'kurs', region: 'krakow', regionLabel: 'Kraków', distanceKm: 755, countryCode: 'PL', lat: 50.0647, lng: 19.945 }),
      makeEvent({ id: 'pl-ktw-party', titel: 'Katowice Social', kategorie: 'party', region: 'katowice', regionLabel: 'Katowice', distanceKm: 690, countryCode: 'PL', lat: 50.2649, lng: 19.0238 }),
      makeEvent({ id: 'pl-gdn-party', titel: 'Gdansk Far Social', kategorie: 'party', region: 'gdansk', regionLabel: 'Gdańsk', distanceKm: 660, countryCode: 'PL', lat: 54.352, lng: 18.6466 }),
    ];

    const context = buildEventDetailRenderContext(events);

    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-12-28T13:00:00Z'));
      for (const target of [
        events[0], // regional parent
        events[1], // regional child
        events[4], // overregional pro
        events[7], // wsdc DE
        events[10], // wsdc FR
        events[11], // krakow party
        events[13], // krakow course
      ]) {
        const htmlUnindexed = renderStaticEventDetailHtml(target, events, { locale: 'de' });
        const htmlIndexed = renderStaticEventDetailHtml(target, events, { locale: 'de', context });
        expect(htmlIndexed).toBe(htmlUnindexed);
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('scopes related events for non-Hannover cities to the same city/nearby country without Hannover fallback or legacy km', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'han-party', titel: 'Hannover Social', kategorie: 'party', region: 'hannover', regionLabel: 'Hannover · ~0 km', distanceKm: 0, countryCode: 'DE', lat: 52.3759, lng: 9.732 }),
      makeEvent({ id: 'bs-party', titel: 'Braunschweig Social', kategorie: 'party', region: 'braunschweig', regionLabel: 'Braunschweig · ~55 km', distanceKm: 55, countryCode: 'DE', lat: 52.2689, lng: 10.5268 }),
      makeEvent({ id: 'pl-krk-party', titel: 'Krakow Friday Social', kategorie: 'party', region: 'krakow', regionLabel: 'Kraków · ~755 km', distanceKm: 755, countryCode: 'PL', lat: 50.0647, lng: 19.945 }),
      makeEvent({ id: 'pl-krk-ws', titel: 'Krakow Workshop', kategorie: 'workshop', region: 'Kraków', regionLabel: 'Kraków · ~755 km', distanceKm: 755, countryCode: 'PL', lat: 50.0647, lng: 19.945 }),
      makeEvent({ id: 'pl-krk-kurs', titel: 'Krakow Class', kategorie: 'kurs', region: 'krakow', regionLabel: 'Kraków', distanceKm: 755, countryCode: 'PL', lat: 50.0647, lng: 19.945 }),
      makeEvent({ id: 'pl-ktw-party', titel: 'Katowice Social', kategorie: 'party', region: 'katowice', regionLabel: 'Katowice · ~690 km', distanceKm: 690, countryCode: 'PL', lat: 50.2649, lng: 19.0238 }),
      makeEvent({ id: 'pl-gdn-party', titel: 'Gdansk Social', kategorie: 'party', region: 'gdansk', regionLabel: 'Gdańsk · ~660 km', distanceKm: 660, countryCode: 'PL', lat: 54.352, lng: 18.6466 }),
    ];

    const context = buildEventDetailRenderContext(events);
    const htmlEn = renderStaticEventDetailHtml(events[2], events, { locale: 'en', context });
    expect(htmlEn).toContain('More West Coast Swing dates in &amp; around Kraków');
    expect(htmlEn).toContain('Krakow Workshop');
    expect(htmlEn).toContain('Katowice Social');
    expect(htmlEn).not.toContain('Hannover Social');
    expect(htmlEn).not.toContain('Braunschweig Social');
    expect(htmlEn).not.toContain('~755 km');
    expect(htmlEn).not.toContain('~690 km');
    expect(htmlEn).not.toContain('href="//about/"');
    expect(htmlEn.indexOf('Katowice Social')).toBeLessThan(htmlEn.indexOf('Krakow Class'));

    const htmlDe = renderStaticEventDetailHtml(events[2], events, { locale: 'de', context });
    expect(htmlDe).toContain('Weitere West-Coast-Swing-Termine in &amp; um Kraków');
    expect(htmlDe).not.toContain('Hannover Social');
    expect(htmlDe).not.toContain('Braunschweig Social');
  });

  it('omits the related section for a lone non-WSDC event in another country instead of falling back to Hannover', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'han-party', titel: 'Hannover Social', kategorie: 'party', region: 'hannover', distanceKm: 0, countryCode: 'DE' }),
      makeEvent({ id: 'pt-lisbon', titel: 'Lisbon Social', kategorie: 'party', region: 'lisbon', regionLabel: 'Lisbon', distanceKm: 2050, countryCode: 'PT', lat: 38.7223, lng: -9.1393 }),
    ];

    const context = buildEventDetailRenderContext(events);
    const html = renderStaticEventDetailHtml(events[1], events, { locale: 'en', context });
    expect(html).not.toContain('id="related-heading"');
    expect(html).not.toContain('Hannover Social');
  });

  it('externalizes shared CSS & JS when externalAssets are provided', () => {
    const ev = makeEvent({ id: 'wsdc-ext', wsdc: true, pro: false, countryCode: 'DE' });
    const html = renderStaticEventDetailHtml(ev, [ev], {
      locale: 'de',
      externalAssets: {
        cssHref: '/assets/event-detail.test.css',
        scriptSrc: '/assets/event-detail-de.test.js',
      },
    });

    expect(html).toContain('<link rel="stylesheet" href="/assets/event-detail.test.css" />');
    expect(html).toContain('<script defer src="/assets/event-detail-de.test.js"></script>');
    expect(html).toContain('<body data-wsdc="ja" data-pro="nein">');
    expect(html).not.toContain('.badge-board-ghost');
    expect(html).not.toContain('var shareBtn = document.getElementById');
    expect(html).not.toContain("fetch('/api/board?eventId=");

    const css = getEventDetailSharedCss();
    expect(css).toContain('.badge-board-ghost');
    expect(css).toContain('.site-header');

    const jsDe = getEventDetailSharedScript('hannover', 'de');
    expect(jsDe).toContain('var shareBtn = document.getElementById');
    expect(jsDe).toContain("document.body.getAttribute('data-wsdc')");
    expect(jsDe).toContain("fetch('/api/board?eventId=");
  });
});
