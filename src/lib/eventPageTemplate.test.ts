import { describe, expect, it } from 'vitest';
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
    ];

    const context = buildEventDetailRenderContext(events);

    for (const target of [
      events[0], // regional parent
      events[1], // regional child
      events[4], // overregional pro
      events[7], // wsdc DE
      events[10], // wsdc FR
    ]) {
      const htmlUnindexed = renderStaticEventDetailHtml(target, events, { locale: 'de' });
      const htmlIndexed = renderStaticEventDetailHtml(target, events, { locale: 'de', context });
      expect(htmlIndexed).toBe(htmlUnindexed);
    }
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
