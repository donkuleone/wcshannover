import { describe, expect, it } from 'vitest';
import {
  HANNOVER_BRAND_CONFIG,
  SUGARPUSH_BRAND_CONFIG,
  resolveBrandId,
} from './index.ts';
import { buildSitemapXml, getEventCanonicalUrl, isIndexableEventPage } from '../lib/seo.ts';
import type { WcsEvent } from '../lib/types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'test-1',
    status: 'aktiv',
    datum: '2027-03-14',
    endDatum: '',
    uhrzeit: '20:00',
    titel: 'WCS Social Test',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover',
    ort: 'Tanzschule Hannover',
    veranstalter: 'Test Club',
    preis: '10 €',
    quelle: 'https://example.com',
    beschreibung: 'Test description',
    hinzugefuegt_am: '2026-12-01',
    wsdc: false,
    pro: false,
    inklParty: '',
    parentId: '',
    mitgliedschaft: '',
    mitgliedschaftQuelle: '',
    hotelUrl: '',
    trainer: '',
    ticketStatus: '',
    videoUrl: '',
    anmeldungModus: '',
    locationDetails: '',
    highlight: '',
    website: 'https://example.com',
    anmeldung: '',
    wiederholung: '',
    countryCode: 'DE',
    lat: 52.3759,
    lng: 9.732,
    distanceKm: 2,
    ...overrides,
  };
}

describe('Multi-Brand configuration & symmetric split-indexing', () => {
  it('resolves brand IDs safely with hannover as default', () => {
    expect(resolveBrandId(undefined)).toBe('hannover');
    expect(resolveBrandId('')).toBe('hannover');
    expect(resolveBrandId('hannover')).toBe('hannover');
    expect(resolveBrandId('sugarpush')).toBe('sugarpush');
    expect(resolveBrandId('SUGARPUSH')).toBe('sugarpush');
    expect(resolveBrandId('hub')).toBe('sugarpush');
    expect(resolveBrandId('unknown')).toBe('hannover');
  });

  it('separates domains & features across brands', () => {
    expect(HANNOVER_BRAND_CONFIG.domain).toBe('www.wcs-hannover.de');
    expect(SUGARPUSH_BRAND_CONFIG.domain).toBe('sugarpush.dance');
    expect(SUGARPUSH_BRAND_CONFIG.canonicalUrl).toBe('https://sugarpush.dance/');
    expect(SUGARPUSH_BRAND_CONFIG.umamiWebsiteId).toBe('f29703f1-a41b-40f1-88f1-f707d50a1d36');
    expect(HANNOVER_BRAND_CONFIG.features.whatsappJoin).toBe(true);
    expect(SUGARPUSH_BRAND_CONFIG.features.whatsappJoin).toBe(false);
    expect(SUGARPUSH_BRAND_CONFIG.features.hannoverHistory).toBe(false);
    expect(SUGARPUSH_BRAND_CONFIG.features.organizersDirectory).toBe(false);
    expect(HANNOVER_BRAND_CONFIG.features.tournamentInsights).toBe(false);
    expect(SUGARPUSH_BRAND_CONFIG.features.tournamentInsights).toBe(true);
    expect(HANNOVER_BRAND_CONFIG.teaserVideo?.src).toMatch(
      /^https:\/\/media\.sugarpush\.dance\/hannover\/videos\/.*\.mp4$/,
    );
    expect(HANNOVER_BRAND_CONFIG.teaserVideo?.poster).toMatch(/\.webp$/);
    expect(HANNOVER_BRAND_CONFIG.teaserVideo?.subtitlesEn).toMatch(/\.en\.vtt$/);
    expect(SUGARPUSH_BRAND_CONFIG.teaserVideo?.src).toMatch(
      /^https:\/\/media\.sugarpush\.dance\/sugarpush\/videos\/.*\.mp4$/,
    );
    expect(SUGARPUSH_BRAND_CONFIG.teaserVideo?.poster).toMatch(/\.webp$/);
    expect(SUGARPUSH_BRAND_CONFIG.teaserVideo?.variants?.en?.subtitles?.en).toMatch(/\.en\.vtt$/);
    expect(SUGARPUSH_BRAND_CONFIG.teaserVideo?.variants?.de?.subtitles?.de).toMatch(/\.de\.vtt$/);
    expect(SUGARPUSH_BRAND_CONFIG.teaserVideo?.variants?.en?.subtitles?.fr).toMatch(/\.fr\.vtt$/);
    expect(SUGARPUSH_BRAND_CONFIG.teaserVideo?.variants?.en?.subtitles?.pl).toMatch(/\.pl\.vtt$/);
  });

  it('applies symmetric split-indexing and Cross-Domain-Canonical on sugarpush', () => {
    const regionalHannover = makeEvent({
      id: 'reg-1',
      region: 'hannover',
      distanceKm: 5,
      wsdc: false,
    });
    const euSocial = makeEvent({
      id: 'eu-1',
      region: 'wien',
      regionLabel: 'Wien (AT)',
      countryCode: 'AT',
      distanceKm: 650,
      wsdc: false,
    });
    const wsdcEu = makeEvent({
      id: 'wsdc-1',
      region: 'paris',
      regionLabel: 'Paris (FR)',
      countryCode: 'FR',
      distanceKm: 750,
      wsdc: true,
      kategorie: 'festival',
    });

    // Hannover: regional & DACH WSDC indexable; EU WSDC not in sitemap
    expect(isIndexableEventPage(regionalHannover, HANNOVER_BRAND_CONFIG)).toBe(true);
    expect(isIndexableEventPage(wsdcEu, HANNOVER_BRAND_CONFIG)).toBe(false);

    // Sugar Push: regional non-WSDC points Cross-Domain-Canonical to wcs-hannover.de & stays out of sitemap
    expect(isIndexableEventPage(regionalHannover, SUGARPUSH_BRAND_CONFIG)).toBe(false);
    expect(getEventCanonicalUrl(regionalHannover, SUGARPUSH_BRAND_CONFIG, 'de')).toMatch(
      /^https:\/\/www\.wcs-hannover\.de\/events\//,
    );
    expect(getEventCanonicalUrl(regionalHannover, SUGARPUSH_BRAND_CONFIG, 'en')).toMatch(
      /^https:\/\/www\.wcs-hannover\.de\/en\/events\//,
    );

    // Sugar Push: EU socials & WSDC events are self-canonical (EN root /events/, DE /de/events/) & in sugarpush sitemap
    expect(isIndexableEventPage(euSocial, SUGARPUSH_BRAND_CONFIG)).toBe(true);
    expect(isIndexableEventPage(wsdcEu, SUGARPUSH_BRAND_CONFIG)).toBe(true);
    expect(getEventCanonicalUrl(wsdcEu, SUGARPUSH_BRAND_CONFIG, 'en')).toMatch(
      /^https:\/\/sugarpush\.dance\/events\//,
    );
    expect(getEventCanonicalUrl(wsdcEu, SUGARPUSH_BRAND_CONFIG, 'de')).toMatch(
      /^https:\/\/sugarpush\.dance\/de\/events\//,
    );
  });

  it('generates sugarpush sitemap without hannover-only /veranstalter/ or regional non-WSDC events', () => {
    const regional = makeEvent({ id: 'reg-1', titel: 'Hannover Social', distanceKm: 5 });
    const wsdc = makeEvent({
      id: 'wsdc-1',
      titel: 'French Open WCS',
      region: 'paris',
      regionLabel: 'Paris (FR)',
      countryCode: 'FR',
      distanceKm: 750,
      wsdc: true,
      kategorie: 'festival',
    });

    const xml = buildSitemapXml([regional, wsdc], '2026-12-18', SUGARPUSH_BRAND_CONFIG);
    expect(xml).toContain('https://sugarpush.dance/');
    expect(xml).toContain('https://sugarpush.dance/de/');
    expect(xml).not.toContain('https://sugarpush.dance/en/');
    expect(xml).toContain('https://sugarpush.dance/events/');
    expect(xml).toContain('https://sugarpush.dance/de/events/');
    expect(xml).not.toContain('/veranstalter/');
    expect(xml).not.toContain('hannover-social');
    expect(xml).toContain('french-open-wcs');
    expect(xml).not.toContain('wcs-hannover.de');
  });
});
