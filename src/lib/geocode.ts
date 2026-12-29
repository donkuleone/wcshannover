import {
  CITY_COORDS,
  HANNOVER_COORDS,
  calculateHaversineKm,
  formatCityDisplayName,
  normalizeKey,
} from './geo.ts';

export interface GeocodeCacheEntry {
  lat: number | null;
  lng: number | null;
  query: string;
  updatedAt: string;
}

export interface GeocodeEventInput {
  id?: string;
  region?: string | null;
  regionLabel?: string | null;
  ort?: string | null;
  countryCode?: string | null;
  lat?: number | null;
  lng?: number | null;
  coordSource?: string | null;
  distanceKm?: number | null;
}

export interface GeocodeResolution {
  lat: number;
  lng: number;
  coordSource: 'nominatim' | 'cache' | 'city-fallback' | 'existing';
  distanceKm: number;
  query?: string;
}

export function isValidCoordPair(lat: unknown, lng: unknown): lat is number {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

export function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function computeHannoverDistanceKm(lat: number, lng: number): number {
  return Math.round(calculateHaversineKm(HANNOVER_COORDS, [lat, lng]));
}

export function buildGeocodeCacheKey(region: string | null | undefined, ort: string | null | undefined): string {
  const normRegion = normalizeKey(String(region || ''));
  const normOrt = String(ort || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return `${normRegion}|${normOrt}`;
}

export function needsGeocoding(ev: GeocodeEventInput): boolean {
  const hasCoords = isValidCoordPair(ev.lat, ev.lng);
  const hasDistance =
    typeof ev.distanceKm === 'number' && Number.isFinite(ev.distanceKm) && ev.distanceKm >= 0;
  return !hasCoords || !hasDistance;
}

export function extractCleanCityLabel(region: string | null | undefined, regionLabel: string | null | undefined): string {
  const rawLabel = String(regionLabel || '')
    .replace(/\s*[·•]\s*~?\s*[\d.,]+\s*km\b.*$/i, '')
    .replace(/\s*\(\s*[A-Z]{2,3}\s*\)\s*$/i, '')
    .trim();
  if (rawLabel) return rawLabel;
  const key = normalizeKey(String(region || ''));
  if (!key) return '';
  return formatCityDisplayName(key, String(region || ''));
}

function cleanVenueText(ort: string): string {
  return ort
    .replace(/\s*\([^)]*(?:siehe|tba|tbd|folge|website|ankündigung|wechselnd|info)[^)]*\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildNominatimQueries(ev: GeocodeEventInput): string[] {
  const queries: string[] = [];
  const seen = new Set<string>();
  const add = (q: string) => {
    const clean = q.replace(/\s+/g, ' ').replace(/^[,\s]+|[,\s]+$/g, '').trim();
    if (!clean || clean.length < 3) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    queries.push(clean);
  };

  const cc = String(ev.countryCode || '').trim().toUpperCase();
  const ccSuffix = cc ? ` (${cc})` : '';
  const cityLabel = extractCleanCityLabel(ev.region, ev.regionLabel);
  const rawOrt = cleanVenueText(String(ev.ort || ''));

  const isPlaceholder = /^(tba|tbd|noch offen|siehe website|online|unbekannt|-|–)$/i.test(rawOrt);

  if (rawOrt && !isPlaceholder) {
    // 1. Originaladresse (falls Stadt/Land noch nicht enthalten, ergänzen)
    const lowerOrt = rawOrt.toLowerCase();
    const hasCity = cityLabel && lowerOrt.includes(cityLabel.toLowerCase());
    const hasCC = cc && new RegExp(`\\b${cc}\\b`, 'i').test(rawOrt);
    const full = hasCity
      ? `${rawOrt}${hasCC ? '' : ccSuffix}`
      : `${rawOrt}${cityLabel ? `, ${cityLabel}` : ''}${hasCC ? '' : ccSuffix}`;
    add(full);

    // 2. Falls Komma-getrennt (z. B. "Studio Name, Straße 1, 12345 Stadt"): Venue-Prefix weglassen
    const parts = rawOrt.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const withoutFirst = parts.slice(1).join(', ');
      if (withoutFirst.length >= 5) {
        add(`${withoutFirst}${cc && !new RegExp(`\\b${cc}\\b`, 'i').test(withoutFirst) ? ccSuffix : ''}`);
      }
      // Falls 3+ Teile: bei Länder-Suffix (z. B. "..., Tacoma, WA 98406, USA") die letzten 3 Teile behalten,
      // damit niemals nur "WA 98406, USA" ohne Stadtname abgefragt wird.
      if (parts.length >= 3) {
        const lastPart = parts[parts.length - 1];
        const endsWithCountry = /^(usa|united states|us|canada|ca|australia|au|new zealand|nz|uk|united kingdom|gb|germany|deutschland|france|poland|austria|switzerland|netherlands|iceland)$/i.test(
          lastPart,
        );
        const tailParts = endsWithCountry && parts.length >= 4 ? parts.slice(-3) : parts.slice(-2);
        const tail = tailParts.join(', ');
        const tailHasCity = !cityLabel || tail.toLowerCase().includes(cityLabel.toLowerCase());
        if (tailHasCity) {
          add(`${tail}${cc && !new RegExp(`\\b${cc}\\b`, 'i').test(tail) ? ccSuffix : ''}`);
        }
      }
    }
  }

  // 3. Stadt + Land als letzter Nominatim-Fallback
  if (cityLabel) {
    add(`${cityLabel}${ccSuffix}`);
  }

  return queries;
}

export function resolveCityFallbackCoords(ev: GeocodeEventInput): GeocodeResolution | null {
  const key = normalizeKey(String(ev.region || ''));
  if (!key) return null;
  const coords = CITY_COORDS[key];
  if (!coords) return null;
  const lat = roundCoord(coords[0]);
  const lng = roundCoord(coords[1]);
  return {
    lat,
    lng,
    coordSource: 'city-fallback',
    distanceKm: key === 'hannover' ? 0 : computeHannoverDistanceKm(lat, lng),
  };
}
