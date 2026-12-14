import { describe, expect, it } from 'vitest';
import {
  CITY_COORDS,
  HANNOVER_COORDS,
  calculateHaversineKm,
  detectEventCountryCode,
  extractDistanceKm,
  formatCityDisplayName,
  getAddressLookupKey,
  normalizeKey,
} from './geo.ts';

describe('geo utilities', () => {
  it('normalizes German umlauts and punctuation into stable keys', () => {
    expect(normalizeKey('Göttingen')).toBe('goettingen');
    expect(normalizeKey('Köln')).toBe('koeln');
    expect(normalizeKey('Wolfenbüttel')).toBe('wolfenbuettel');
    expect(normalizeKey('Bad Oeynhausen')).toBe('badoeynhausen');
  });

  it('keeps all 103 curated CITY_COORDS entries', () => {
    expect(Object.keys(CITY_COORDS).length).toBeGreaterThanOrEqual(103);
    expect(CITY_COORDS.hannover).toEqual(HANNOVER_COORDS);
  });

  it('calculates plausible Haversine distances from Hannover', () => {
    expect(calculateHaversineKm(HANNOVER_COORDS, HANNOVER_COORDS)).toBe(0);
    const toHamburg = calculateHaversineKm(HANNOVER_COORDS, CITY_COORDS.hamburg);
    expect(toHamburg).toBeGreaterThan(120);
    expect(toHamburg).toBeLessThan(150);
    const toBerlin = calculateHaversineKm(HANNOVER_COORDS, CITY_COORDS.berlin);
    expect(toBerlin).toBeGreaterThan(230);
    expect(toBerlin).toBeLessThan(270);
  });

  it('extracts distance from label, explicit coords, or CITY_COORDS fallback', () => {
    expect(extractDistanceKm('hannover', 'Hannover · 0 km')).toBe(0);
    expect(extractDistanceKm('bielefeld', 'Bielefeld · ~100 km')).toBe(100);
    expect(extractDistanceKm('berlin', 'Berlin')).toBeGreaterThan(200);
    expect(extractDistanceKm('custom', 'Custom', { lat: 52.3759, lng: 9.732 })).toBe(0);
  });

  it('detects country codes from explicit column, label, venue, and city fallbacks', () => {
    expect(detectEventCountryCode('wien', 'Wien', 'Wien', 'AT')).toBe('AT');
    expect(detectEventCountryCode('krakow', 'Kraków (PL) · ~820 km', 'Kraków')).toBe('PL');
    expect(detectEventCountryCode('zuerich', 'Zürich', 'Zürich')).toBe('CH');
    expect(detectEventCountryCode('paris', 'Paris', 'Paris (France)')).toBe('FR');
    expect(detectEventCountryCode('hannover', 'Hannover · 0 km', 'Hannover')).toBe('DE');
  });

  it('formats display names and builds geocode keys only for concrete street addresses', () => {
    expect(formatCityDisplayName('neustadt', '')).toBe('Neustadt a. Rbge.');
    expect(getAddressLookupKey('Berlin', 'berlin')).toBeNull();
    expect(
      getAddressLookupKey('Bootshaus 84, Roesebeckstraße 1, 30449 Hannover', 'hannover'),
    ).toBe('hannover|bootshaus 84, roesebeckstraße 1, 30449 hannover');
  });
});
