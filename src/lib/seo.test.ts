import { describe, expect, it } from 'vitest';
import {
  buildEventSlug,
  buildEventStartDateIso,
  buildSingleDanceEventJsonLd,
  buildSingleEventDetailJsonLd,
  buildSitemapXml,
  getBerlinOffsetForDate,
  getEventDetailPath,
  isDatedRegionalEvent,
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
  it('indexes all active regional offerings (dated & ongoing) and excludes WSDC events', () => {
    expect(isIndexableRegionalEvent(makeEvent())).toBe(true);
    expect(isIndexableRegionalEvent(makeEvent({ datum: '', kategorie: 'kurs' }))).toBe(true);
    expect(isDatedRegionalEvent(makeEvent({ datum: '', kategorie: 'kurs' }))).toBe(false);
    expect(isIndexableRegionalEvent(makeEvent({ wsdc: true }))).toBe(false);
    expect(getEventDetailPath(makeEvent({ wsdc: true }))).toBeNull();
  });

  it('builds deterministic German URL-safe slugs for dated, ongoing courses, and recurring socials', () => {
    const slugA = buildEventSlug(makeEvent({ id: 'ev-1', titel: 'Übungsabend & Party Grüße' }));
    const slugB = buildEventSlug(makeEvent({ id: 'ev-2', titel: 'Übungsabend & Party Grüße' }));
    expect(slugA).toMatch(/^2026-12-19-uebungsabend-party-gruesse-hannover-[a-z0-9]+$/);
    expect(slugA).not.toBe(slugB);

    const courseSlug = buildEventSlug(
      makeEvent({ id: 'k-1', datum: '', kategorie: 'kurs', titel: 'WCS Level 1 (Fortlaufend)' }),
    );
    expect(courseSlug).toMatch(/^kurs-wcs-level-1-fortlaufend-hannover-[a-z0-9]+$/);

    const socialSlug = buildEventSlug(
      makeEvent({ id: 's-1', datum: '', kategorie: 'party', titel: 'Weekly Social' }),
    );
    expect(socialSlug).toMatch(/^laufend-weekly-social-hannover-[a-z0-9]+$/);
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

  it('generates DanceEvent for dated events, Course for ongoing courses, and EventSeries for recurring socials', () => {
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

    const courseLd = buildSingleEventDetailJsonLd(
      makeEvent({ id: 'k-1', datum: '', kategorie: 'kurs', titel: 'WCS Kurs Fortlaufend' }),
    );
    expect(courseLd['@type']).toBe('Course');
    expect(courseLd.startDate).toBeUndefined();
    expect((courseLd.hasCourseInstance as Record<string, unknown>)['@type']).toBe('CourseInstance');

    const seriesLd = buildSingleEventDetailJsonLd(
      makeEvent({ id: 's-1', datum: '', kategorie: 'party', titel: 'WCS Practice Lounge' }),
    );
    expect(seriesLd['@type']).toBe('EventSeries');
    expect(seriesLd.startDate).toBeUndefined();
  });

  it('generates sitemap.xml containing core pages + all regional offerings (dated & ongoing, no WSDC)', () => {
    const xml = buildSitemapXml(
      [
        makeEvent({ id: 'reg-1' }),
        makeEvent({ id: 'wsdc-1', wsdc: true, titel: 'German Open' }),
        makeEvent({ id: 'undated-1', datum: '', kategorie: 'kurs', titel: 'WCS Fortlaufend' }),
      ],
      '2026-12-15',
    );
    expect(xml).toContain('https://www.wcs-hannover.de/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/karte/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/kalender/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/bpm/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/events/2026-12-19-');
    expect(xml).toContain('https://www.wcs-hannover.de/events/kurs-wcs-fortlaufend-');
    expect(xml).not.toContain('german-open');
  });
});
