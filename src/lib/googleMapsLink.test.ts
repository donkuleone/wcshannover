import { describe, expect, it } from 'vitest';
import {
  extractFirstUrl,
  formatFallbackLocationFromParsed,
  formatNominatimLocation,
  isAllowedGoogleMapsUrl,
  isGoogleMapsUrl,
  isShortGoogleMapsUrl,
  matchCityOptionKey,
  parseGoogleMapsUrl,
} from './googleMapsLink.ts';

describe('googleMapsLink', () => {
  it('recognizes allowed Google Maps URLs and rejects unrelated hosts', () => {
    expect(isGoogleMapsUrl('https://maps.app.goo.gl/AbCdEf123456')).toBe(true);
    expect(isGoogleMapsUrl('https://goo.gl/maps/xyz123')).toBe(true);
    expect(
      isGoogleMapsUrl('https://www.google.com/maps/place/Tanzschule/@52.37,9.73,17z'),
    ).toBe(true);
    expect(
      isGoogleMapsUrl('https://www.google.de/maps/search/?api=1&query=Hannover'),
    ).toBe(true);
    expect(isGoogleMapsUrl('https://maps.google.com/?q=52.3712,9.7381')).toBe(true);

    // Rejected hosts / non-maps paths
    expect(isAllowedGoogleMapsUrl('https://evil.example.com/maps/place/Test')).toBe(false);
    expect(isAllowedGoogleMapsUrl('https://www.google.com/search?q=wcs')).toBe(false);
    expect(isAllowedGoogleMapsUrl('https://goo.gl/other123')).toBe(false);
    expect(isAllowedGoogleMapsUrl('javascript:alert(1)')).toBe(false);
    expect(isGoogleMapsUrl('Lister Meile 12, 30161 Hannover')).toBe(false);
  });

  it('distinguishes short links from full URLs', () => {
    expect(isShortGoogleMapsUrl('https://maps.app.goo.gl/AbCd123')).toBe(true);
    expect(isShortGoogleMapsUrl('https://goo.gl/maps/AbCd123')).toBe(true);
    expect(isShortGoogleMapsUrl('https://www.google.com/maps/place/Test/@52.3,9.7,15z')).toBe(
      false,
    );
  });

  it('extracts the first URL from pasted text', () => {
    expect(extractFirstUrl('Schau mal hier https://maps.app.goo.gl/abc123).')).toBe(
      'https://maps.app.goo.gl/abc123',
    );
    expect(extractFirstUrl('Nur Text ohne Link')).toBeNull();
  });

  it('parses place name and prefers !3d/!4d pin coordinates over @ viewport', () => {
    const url =
      'https://www.google.com/maps/place/Tanzschule+Bothe/@52.370000,9.730000,17z/data=!3m1!4b1!4m6!3m5!1s0x47b!8m2!3d52.371234!4d9.738123!16s%2Fg%2F123';
    const parsed = parseGoogleMapsUrl(url);
    expect(parsed.name).toBe('Tanzschule Bothe');
    expect(parsed.lat).toBe(52.371234);
    expect(parsed.lng).toBe(9.738123);
  });

  it('falls back to @lat,lng when no !3d/!4d pin exists', () => {
    const url =
      'https://www.google.de/maps/place/Kulturzentrum+Faust/@52.37715,9.71182,16z';
    const parsed = parseGoogleMapsUrl(url);
    expect(parsed.name).toBe('Kulturzentrum Faust');
    expect(parsed.lat).toBe(52.37715);
    expect(parsed.lng).toBe(9.71182);
  });

  it('parses ?q= coordinates and ?query= place text', () => {
    const coordParsed = parseGoogleMapsUrl('https://maps.google.com/?q=52.3712,9.7381');
    expect(coordParsed.lat).toBe(52.3712);
    expect(coordParsed.lng).toBe(9.7381);
    expect(coordParsed.query).toBe('');

    const textParsed = parseGoogleMapsUrl(
      'https://www.google.com/maps/search/?api=1&query=Pavillon+Hannover',
    );
    expect(textParsed.query).toBe('Pavillon Hannover');
    expect(formatFallbackLocationFromParsed(textParsed)).toBe('Pavillon Hannover');
  });

  it('formats Nominatim reverse response cleanly with preferred place name', () => {
    const formatted = formatNominatimLocation(
      {
        address: {
          road: 'Lister Meile',
          house_number: '12',
          postcode: '30161',
          city: 'Hannover',
          country_code: 'de',
        },
      },
      'Tanzhaus Hannover',
    );
    expect(formatted.address).toBe('Tanzhaus Hannover, Lister Meile 12, 30161 Hannover');
    expect(formatted.city).toBe('Hannover');
    expect(formatted.countryCode).toBe('DE');
  });

  it('matches normalized city option keys', () => {
    const options = [
      { key: 'hannover', label: 'Hannover' },
      { key: 'muenchen', label: 'München' },
      { key: 'sonstige', label: 'Sonstige Stadt...' },
    ];
    expect(matchCityOptionKey('München', options)).toBe('muenchen');
    expect(matchCityOptionKey('Hannover', options)).toBe('hannover');
    expect(matchCityOptionKey('Unbekanntstadt', options)).toBeNull();
  });
});
