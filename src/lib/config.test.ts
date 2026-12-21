import { describe, expect, it } from 'vitest';
import {
  CATEGORY_COLORS,
  LOGO_FILE_ID,
  LOGO_URL_CANDIDATES,
  NAV_ITEMS,
  SITE_CONFIG,
  STORAGE_KEYS,
} from './config';

describe('site configuration invariants (GEMINI.md)', () => {
  it('preserves canonical domain and fixed resource IDs', () => {
    expect(SITE_CONFIG.canonicalUrl).toBe('https://www.wcs-hannover.de/');
    expect(SITE_CONFIG.spotifyPlaylistId).toBe('2zIRu8PJjS73QEYPZwy9LO');
    expect(SITE_CONFIG.umamiWebsiteId).toBe('966cde02-2075-4589-9dbb-56fde42b4f52');
    expect(LOGO_FILE_ID).toBe('1IJL3oubfPS54iuk1KyBRGfUN5qKGZAjP');
  });

  it('uses local repo logo first with multi-stage Google Drive fallback URLs', () => {
    expect(LOGO_URL_CANDIDATES.length).toBeGreaterThanOrEqual(4);
    expect(LOGO_URL_CANDIDATES[0]).toBe('/logo-hannover.jpg');
    expect(LOGO_URL_CANDIDATES[1]).toBe(
      'https://lh3.googleusercontent.com/d/1IJL3oubfPS54iuk1KyBRGfUN5qKGZAjP',
    );
  });

  it('preserves localStorage keys', () => {
    expect(STORAGE_KEYS).toEqual({
      theme: 'wcs-theme',
      geocodeCache: 'wcs-geocode-cache-v1',
    });
  });

  it('preserves exact navigation order', () => {
    expect(NAV_ITEMS.map((i) => i.label)).toEqual([
      'Veranstaltungen',
      'Geschichte',
      'Impressum & Kontakt',
      'Shop',
    ]);
  });

  it('keeps category, WSDC & DE-Pro palette colors consistent', () => {
    expect(CATEGORY_COLORS).toEqual({
      party: '#E83E8C',
      kurs: '#0ea5e9',
      workshop: '#f59e0b',
      festival: '#4f46e5',
      sonstiges: '#10b981',
      wsdc: '#7c3aed',
      proWorkshop: '#0d9488',
    });
  });
});
