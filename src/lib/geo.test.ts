import { describe, expect, it } from 'vitest';
import {
  CITY_COORDS,
  HANNOVER_COORDS,
  calculateHaversineKm,
  cleanRegionLabel,
  detectEventCountryCode,
  extractDistanceKm,
  formatCityDisplayName,
  getAddressLookupKey,
  isCoordPlausibleForRegion,
  isDachCountryCode,
  normalizeKey,
  resolveEventCountryCode,
} from './geo.ts';

describe('geo utilities', () => {
  it('normalizes German umlauts and punctuation into stable keys', () => {
    expect(normalizeKey('Göttingen')).toBe('goettingen');
    expect(normalizeKey('Köln')).toBe('koeln');
    expect(normalizeKey('Wolfenbüttel')).toBe('wolfenbuettel');
    expect(normalizeKey('Bad Oeynhausen')).toBe('badoeynhausen');
  });

  it('keeps all 104 curated CITY_COORDS entries', () => {
    expect(Object.keys(CITY_COORDS).length).toBeGreaterThanOrEqual(104);
    expect(CITY_COORDS.hannover).toEqual(HANNOVER_COORDS);
    expect(CITY_COORDS.stade).toBeDefined();
  });

  it('calculates plausible Haversine distances from Hannover', () => {
    expect(calculateHaversineKm(HANNOVER_COORDS, HANNOVER_COORDS)).toBe(0);
    const toHamburg = calculateHaversineKm(HANNOVER_COORDS, CITY_COORDS.hamburg);
    expect(toHamburg).toBeGreaterThan(120);
    expect(toHamburg).toBeLessThan(150);
    const toStade = calculateHaversineKm(HANNOVER_COORDS, CITY_COORDS.stade);
    expect(toStade).toBeGreaterThan(130);
    expect(toStade).toBeLessThan(145);
    const toBerlin = calculateHaversineKm(HANNOVER_COORDS, CITY_COORDS.berlin);
    expect(toBerlin).toBeGreaterThan(230);
    expect(toBerlin).toBeLessThan(270);
  });

  it('extracts distance from hannover, explicit coords, or CITY_COORDS fallback (ignoring label km)', () => {
    expect(extractDistanceKm('hannover', 'Hannover')).toBe(0);
    // Label-km wird bewusst ignoriert; Berechnung läuft über CITY_COORDS bzw. Koordinaten
    expect(extractDistanceKm('bielefeld', 'Bielefeld · ~999 km')).toBe(
      calculateHaversineKm(HANNOVER_COORDS, CITY_COORDS.bielefeld),
    );
    expect(extractDistanceKm('berlin', 'Berlin')).toBeGreaterThan(200);
    expect(extractDistanceKm('custom', 'Custom', { lat: 52.3759, lng: 9.732 })).toBe(0);
    expect(extractDistanceKm('unknowncity', 'Unknown · ~123 km')).toBeNull();
  });

  it('detects country codes from explicit column, label, venue, and city fallbacks', () => {
    expect(detectEventCountryCode('wien', 'Wien', 'Wien', 'AT')).toBe('AT');
    expect(detectEventCountryCode('krakow', 'Kraków (PL) · ~820 km', 'Kraków')).toBe('PL');
    expect(detectEventCountryCode('zuerich', 'Zürich', 'Zürich')).toBe('CH');
    expect(detectEventCountryCode('paris', 'Paris', 'Paris (France)')).toBe('FR');
    expect(detectEventCountryCode('hannover', 'Hannover · 0 km', 'Hannover')).toBe('DE');
    // Ein pauschales 'DE' aus Spalte S darf eindeutige Auslandshinweise nicht überschreiben
    expect(detectEventCountryCode('geneva', 'Genf (CH) · ~835 km', 'Genf (Schweiz)', 'DE')).toBe('CH');
    expect(detectEventCountryCode('london', 'London (UK) · ~890 km', 'London (Vereinigtes Königreich)', 'DE')).toBe('UK');
    expect(isDachCountryCode('DE')).toBe(true);
    expect(isDachCountryCode('AT')).toBe(true);
    expect(isDachCountryCode('CH')).toBe(true);
    expect(isDachCountryCode('UK')).toBe(false);
    expect(
      resolveEventCountryCode({
        region: 'wels',
        regionLabel: 'Wels (AT) · ~675 km',
        ort: 'Wels (Österreich)',
        countryCode: 'DE',
      }),
    ).toBe('AT');
  });

  it('formats display names and builds geocode keys only for concrete street addresses', () => {
    expect(formatCityDisplayName('neustadt', '')).toBe('Neustadt a. Rbge.');
    expect(getAddressLookupKey('Berlin', 'berlin')).toBeNull();
    expect(
      getAddressLookupKey('Bootshaus 84, Roesebeckstraße 1, 30449 Hannover', 'hannover'),
    ).toBe('hannover|bootshaus 84, roesebeckstraße 1, 30449 hannover');
  });

  it('validates coordinate plausibility against CITY_COORDS to catch shifted sheet rows', () => {
    // Rust (Europa-Park) mit echten Rust-Koordinaten -> plausibel
    expect(isCoordPlausibleForRegion([48.266, 7.722], 'rust')).toBe(true);
    // Rust mit verschobenen Braunschweig-Koordinaten -> unplausibel
    expect(isCoordPlausibleForRegion([52.249799, 10.530656], 'rust')).toBe(false);
    // Bonn mit verschobenen Neustadt-Koordinaten -> unplausibel
    expect(isCoordPlausibleForRegion([52.504725, 9.458315], 'bonn')).toBe(false);
    // Unbekannte Stadt außerhalb CITY_COORDS -> wird nicht fälschlich abgelehnt
    expect(isCoordPlausibleForRegion([49.5, 8.5], 'unbekannterort')).toBe(true);
  });

  it('cleans legacy km distances and ISO-2 country suffixes from regionLabel', () => {
    expect(cleanRegionLabel('Stuttgart · ~400 km')).toBe('Stuttgart');
    expect(cleanRegionLabel('Budapest (HU) · ~860 km')).toBe('Budapest');
    expect(cleanRegionLabel('St. Louis (US)')).toBe('St. Louis');
    expect(cleanRegionLabel('Ahrensburg (~150 km)')).toBe('Ahrensburg');
    expect(cleanRegionLabel('Hamburg')).toBe('Hamburg');
    expect(cleanRegionLabel('Hannover · 0 km')).toBe('Hannover');
    expect(cleanRegionLabel('')).toBe('');
    expect(cleanRegionLabel(null)).toBe('');
  });
});
