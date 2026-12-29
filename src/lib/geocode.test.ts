import { describe, expect, it } from 'vitest';
import {
  buildGeocodeCacheKey,
  buildNominatimQueries,
  computeHannoverDistanceKm,
  extractCleanCityLabel,
  isValidCoordPair,
  needsGeocoding,
  resolveCityFallbackCoords,
} from './geocode.ts';

describe('geocode helpers', () => {
  it('detects missing coordinates or distanceKm', () => {
    expect(needsGeocoding({ lat: null, lng: null, distanceKm: null })).toBe(true);
    expect(needsGeocoding({ lat: 52.37, lng: 9.73, distanceKm: null })).toBe(true);
    expect(needsGeocoding({ lat: 52.37, lng: 9.73, distanceKm: 0 })).toBe(false);
    expect(needsGeocoding({ lat: 0, lng: 0, distanceKm: 10 })).toBe(true);
  });

  it('validates coordinate pairs', () => {
    expect(isValidCoordPair(44.8378, -0.5792)).toBe(true);
    expect(isValidCoordPair(0, 0)).toBe(false);
    expect(isValidCoordPair(99, 10)).toBe(false);
    expect(isValidCoordPair(null, 10)).toBe(false);
  });

  it('builds normalized cache keys matching geocode-cache.json format', () => {
    expect(
      buildGeocodeCacheKey('Aachen', 'Dance Fusion Aachen,  Adalbertsteinweg 208, 52066 Aachen'),
    ).toBe('aachen|dance fusion aachen, adalbertsteinweg 208, 52066 aachen');
  });

  it('strips km suffix and country code from regionLabel', () => {
    expect(extractCleanCityLabel('bordeaux', 'Bordeaux (FR) · ~1.130 km')).toBe('Bordeaux');
    expect(extractCleanCityLabel('toulouse', 'Toulouse (FR) · ~1.150 km')).toBe('Toulouse');
    expect(extractCleanCityLabel('hannover', 'Hannover')).toBe('Hannover');
  });

  it('builds progressive Nominatim queries dropping venue prefix on fallback', () => {
    const queries = buildNominatimQueries({
      region: 'bordeaux',
      regionLabel: 'Bordeaux (FR) · ~1.130 km',
      countryCode: 'FR',
      ort: 'Maison des Habitants de Mérignac Arlac, 6 place de la Chapelle Sainte-Bernadette, 33700 Mérignac',
    });
    expect(queries[0]).toContain('Maison des Habitants');
    expect(queries[0]).toContain('Bordeaux');
    expect(queries[0]).toContain('(FR)');
    expect(queries.some((q) => q.startsWith('6 place de la Chapelle'))).toBe(true);
    expect(queries[queries.length - 1]).toBe('Bordeaux (FR)');
  });

  it('resolves city fallback coordinates including bordeaux and computes Hannover distance', () => {
    const bordeaux = resolveCityFallbackCoords({ region: 'bordeaux' });
    expect(bordeaux).not.toBeNull();
    expect(bordeaux?.coordSource).toBe('city-fallback');
    expect(bordeaux?.distanceKm).toBeGreaterThan(1000);
    expect(bordeaux?.distanceKm).toBeLessThan(1250);

    const hannover = resolveCityFallbackCoords({ region: 'hannover' });
    expect(hannover?.distanceKm).toBe(0);
    expect(computeHannoverDistanceKm(43.6047, 1.4442)).toBeGreaterThan(1100);
  });

  it('never drops the city name on 5-part US addresses ending in USA', () => {
    const queries = buildNominatimQueries({
      region: 'tacoma',
      regionLabel: 'Tacoma',
      countryCode: 'US',
      ort: 'Studio 6 Ballroom, 2608 6th Ave, Tacoma, WA 98406, USA',
    });
    expect(queries.some((q) => /^WA\b/i.test(q))).toBe(false);
    expect(queries.every((q) => q.toLowerCase().includes('tacoma'))).toBe(true);
  });
});
