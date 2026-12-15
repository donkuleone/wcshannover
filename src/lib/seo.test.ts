import { describe, expect, it } from 'vitest';
import {
  buildEventSlug,
  buildEventStartDateIso,
  buildSingleDanceEventJsonLd,
  buildSitemapXml,
  getBerlinOffsetForDate,
  getEventDetailPath,
  isIndexableRegionalEvent,
  parseOfferFromPrice,
} from './seo.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    status: 'aktiv',
    id: 'ev-101',
    datum: '2026-12-19',
    endDatum: '',
    uhrzeit: '19:30 – 23:30 Uhr',
    titel: 'WCS Weihnachts-Party Hannover',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover · 0 km',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Tanzschule Beispiel, Lister Meile 10, 30161 Hannover',
    veranstalter: 'WCS Hannover',
    preis: '10 €',
    quelle: 'https://example.com/quelle',
    beschreibung: 'Gemütliche West Coast Swing Party in Hannover.',
    hinzugefuegt_am: '2026-12-01',
    wsdc: false,
    website: 'https://example.com/party',
    anmeldung: 'https://example.com/register',
    wiederholung: '',
    lat: 52.38,
    lng: 9.74,
    ...overrides,
  };
}

describe('seo helpers (Paket 2)', () => {
  it('indexes only dated regional events and excludes WSDC and undated events', () => {
    expect(isIndexableRegionalEvent(makeEvent())).toBe(true);
    expect(isIndexableRegionalEvent(makeEvent({ wsdc: true }))).toBe(false);
    expect(isIndexableRegionalEvent(makeEvent({ datum: '' }))).toBe(false);
    expect(getEventDetailPath(makeEvent({ wsdc: true }))).toBeNull();
  });

  it('builds deterministic German URL-safe slugs without colliding on identical titles', () => {
    const slugA = buildEventSlug(makeEvent({ id: 'ev-1', titel: 'Übungsabend & Party Grüße' }));
    const slugB = buildEventSlug(makeEvent({ id: 'ev-2', titel: 'Übungsabend & Party Grüße' }));
    expect(slugA).toMatch(/^2026-12-19-uebungsabend-party-gruesse-hannover-[a-z0-9]+$/);
    expect(slugA).not.toBe(slugB);
  });

  it('computes accurate Europe/Berlin DST offsets and ISO startDate with time', () => {
    expect(getBerlinOffsetForDate('2026-12-19')).toBe('+01:00');
    expect(getBerlinOffsetForDate('2026-07-15')).toBe('+02:00');
    expect(buildEventStartDateIso('2026-12-19', '19:30 – 23:00 Uhr')).toBe(
      '2026-12-19T19:30:00+01:00',
    );
    expect(buildEventStartDateIso('2026-07-15', 'ab 9:00 Uhr')).toBe('2026-07-15T09:00:00+02:00');
    expect(buildEventStartDateIso('2026-12-19', '')).toBe('2026-12-19');
  });

  it('parses structured Offers for free and Euro-priced events', () => {
    expect(parseOfferFromPrice('Eintritt frei', 'https://wcs-hannover.de/')).toMatchObject({
      '@type': 'Offer',
      price: 0,
      priceCurrency: 'EUR',
    });
    expect(parseOfferFromPrice('12,50 € pro Person', 'https://wcs-hannover.de/')).toMatchObject({
      '@type': 'Offer',
      price: 12.5,
      priceCurrency: 'EUR',
    });
    expect(parseOfferFromPrice('auf Anfrage', 'https://wcs-hannover.de/')).toBeNull();
  });

  it('generates full DanceEvent JSON-LD with GeoCoordinates, Offers, and canonical detail URL', () => {
    const ev = makeEvent();
    const ld = buildSingleDanceEventJsonLd(ev, { includeContext: true });
    expect(ld['@type']).toBe('DanceEvent');
    expect(ld.startDate).toBe('2026-12-19T19:30:00+01:00');
    expect(String(ld.url)).toMatch(/^https:\/\/www\.wcs-hannover\.de\/events\/2026-12-19-/);
    expect(ld.offers).toMatchObject({ price: 10, priceCurrency: 'EUR' });
    const location = ld.location as Record<string, unknown>;
    expect(location.geo).toEqual({
      '@type': 'GeoCoordinates',
      latitude: 52.38,
      longitude: 9.74,
    });
  });

  it('generates sitemap.xml containing core pages + regional dated events only (no WSDC)', () => {
    const xml = buildSitemapXml(
      [
        makeEvent({ id: 'reg-1' }),
        makeEvent({ id: 'wsdc-1', wsdc: true, titel: 'German Open' }),
        makeEvent({ id: 'undated-1', datum: '' }),
      ],
      '2026-12-15',
    );
    expect(xml).toContain('https://www.wcs-hannover.de/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/karte/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/kalender/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/bpm/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/events/2026-12-19-');
    expect(xml).not.toContain('german-open');
  });
});
