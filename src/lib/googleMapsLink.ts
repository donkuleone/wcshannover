/**
 * Erkennung, SSRF-sichere Host-Prüfung und Parsing von Google-Maps-Links
 * (ohne API-Key; optionales Reverse-Geocoding über Nominatim erfolgt separat).
 */

import { normalizeKey } from './geo.ts';

export interface ParsedGoogleMapsUrl {
  originalUrl: string;
  name: string;
  query: string;
  lat: number | null;
  lng: number | null;
}

export interface NominatimReverseResponse {
  name?: string;
  display_name?: string;
  address?: {
    amenity?: string;
    building?: string;
    shop?: string;
    leisure?: string;
    tourism?: string;
    road?: string;
    pedestrian?: string;
    footway?: string;
    house_number?: string;
    postcode?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    city_district?: string;
    suburb?: string;
    state?: string;
    country_code?: string;
  };
}

export interface ResolvedGoogleMapsLocation {
  ok: true;
  originalUrl: string;
  resolvedUrl: string;
  name: string;
  address: string;
  city: string;
  countryCode: string;
  lat: number | null;
  lng: number | null;
  source: 'nominatim' | 'url' | 'query';
}

const GOOGLE_MAPS_SHORT_HOSTS = new Set(['maps.app.goo.gl']);
const GOOGLE_DOMAIN_RE = /^(?:www\.|maps\.)?google\.[a-z]{2,}(?:\.[a-z]{2,})?$/i;

function isValidCoordPair(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function decodeMapsSegment(raw: string): string {
  const spaced = raw.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(spaced).replace(/\s+/g, ' ').trim();
  } catch {
    return spaced.replace(/\s+/g, ' ').trim();
  }
}

export function extractFirstUrl(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  const match = trimmed.match(/https?:\/\/[^\s<>'"]+/i);
  return match ? match[0].replace(/[),.;]+$/, '') : null;
}

/**
 * Prüft streng, ob eine URL auf einen erlaubten Google-Maps-Host zeigt
 * (wird sowohl clientseitig als auch für SSRF-Schutz auf jedem Redirect-Hop genutzt).
 */
export function isAllowedGoogleMapsUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  if (GOOGLE_MAPS_SHORT_HOSTS.has(host)) {
    return path.length > 1;
  }
  if (host === 'goo.gl') {
    return path.startsWith('/maps/');
  }
  if (host === 'maps.google.com' || (host.startsWith('maps.google.') && GOOGLE_DOMAIN_RE.test(host))) {
    return true;
  }
  if (GOOGLE_DOMAIN_RE.test(host)) {
    return path === '/maps' || path.startsWith('/maps/');
  }
  return false;
}

export function isShortGoogleMapsUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();
  return GOOGLE_MAPS_SHORT_HOSTS.has(host) || (host === 'goo.gl' && path.startsWith('/maps/'));
}

export function isGoogleMapsUrl(value: string): boolean {
  const candidate = extractFirstUrl(value);
  if (!candidate) return false;
  return isAllowedGoogleMapsUrl(candidate);
}

/**
 * Parst Ortsname, Such-Query und Koordinaten direkt aus einer langen Google-Maps-URL.
 * Bevorzugt `!3d<lat>!4d<lng>` (exakter Pin) vor `@<lat>,<lng>` (Karten-Ausschnitt).
 */
export function parseGoogleMapsUrl(rawUrl: string): ParsedGoogleMapsUrl {
  const trimmed = rawUrl.trim();
  const result: ParsedGoogleMapsUrl = {
    originalUrl: trimmed,
    name: '',
    query: '',
    lat: null,
    lng: null,
  };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return result;
  }

  const decodedFull = (() => {
    try {
      return decodeURIComponent(trimmed);
    } catch {
      return trimmed;
    }
  })();

  // 1) Exakte Pin-Koordinaten (!3d<lat>!4d<lng>)
  const pinMatches = [...decodedFull.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  if (pinMatches.length > 0) {
    const lastPin = pinMatches[pinMatches.length - 1];
    const lat = Number.parseFloat(lastPin[1]);
    const lng = Number.parseFloat(lastPin[2]);
    if (isValidCoordPair(lat, lng)) {
      result.lat = roundCoord(lat);
      result.lng = roundCoord(lng);
    }
  }

  // 2) Fallback: Viewport-Koordinaten (@<lat>,<lng>)
  if (result.lat === null || result.lng === null) {
    const atMatch = decodedFull.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:[,/]|$)/);
    if (atMatch) {
      const lat = Number.parseFloat(atMatch[1]);
      const lng = Number.parseFloat(atMatch[2]);
      if (isValidCoordPair(lat, lng)) {
        result.lat = roundCoord(lat);
        result.lng = roundCoord(lng);
      }
    }
  }

  // 3) Ortsname aus /maps/place/<Name>/...
  const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
  if (placeMatch && placeMatch[1]) {
    const candidate = decodeMapsSegment(placeMatch[1]);
    if (candidate && !/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(candidate)) {
      result.name = candidate;
    }
  }

  // 4) Such-/Query-Parameter (q, query, destination)
  const rawQuery =
    parsed.searchParams.get('query') ||
    parsed.searchParams.get('q') ||
    parsed.searchParams.get('destination') ||
    '';
  if (rawQuery) {
    const cleaned = decodeMapsSegment(rawQuery);
    const coordOnly = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (coordOnly) {
      const lat = Number.parseFloat(coordOnly[1]);
      const lng = Number.parseFloat(coordOnly[2]);
      if (isValidCoordPair(lat, lng) && (result.lat === null || result.lng === null)) {
        result.lat = roundCoord(lat);
        result.lng = roundCoord(lng);
      }
    } else {
      result.query = cleaned;
    }
  }

  // Falls /maps/search/<Query>/... ohne ?query=
  if (!result.name && !result.query) {
    const searchMatch = parsed.pathname.match(/\/maps\/search\/([^/]+)/i);
    if (searchMatch && searchMatch[1]) {
      const cleaned = decodeMapsSegment(searchMatch[1]);
      if (cleaned && !/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(cleaned)) {
        result.query = cleaned;
      }
    }
  }

  return result;
}

/**
 * Formatiert eine Nominatim-Reverse-Geocoding-Antwort zu einer kompakten Adresse
 * (optional vorangestellt mit dem Ortsnamen aus der Google-Maps-URL).
 */
export function formatNominatimLocation(
  data: NominatimReverseResponse,
  preferredName = '',
): { address: string; city: string; countryCode: string; name: string } {
  const addr = data.address || {};
  const city = (
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    ''
  ).trim();
  const countryCode = (addr.country_code || '').trim().toUpperCase();
  const street = (addr.road || addr.pedestrian || addr.footway || '').trim();
  const houseNumber = (addr.house_number || '').trim();
  const postcode = (addr.postcode || '').trim();
  const streetLine = [street, houseNumber].filter(Boolean).join(' ').trim();
  const cityLine = [postcode, city].filter(Boolean).join(' ').trim();

  const resolvedName = (
    preferredName ||
    data.name ||
    addr.amenity ||
    addr.leisure ||
    addr.building ||
    addr.tourism ||
    addr.shop ||
    ''
  ).trim();

  const parts: string[] = [];
  if (resolvedName) {
    parts.push(resolvedName);
  }
  const normalizedName = normalizeKey(resolvedName);
  if (streetLine && (!normalizedName || !normalizedName.includes(normalizeKey(streetLine)))) {
    parts.push(streetLine);
  }
  const normalizedCityLine = normalizeKey(cityLine);
  const hasPostcodeAlready = postcode ? resolvedName.includes(postcode) : false;
  if (
    cityLine &&
    (!normalizedName ||
      (!normalizedName.includes(normalizedCityLine) && (streetLine || !hasPostcodeAlready)))
  ) {
    parts.push(cityLine);
  } else if (city && !streetLine && parts.length === 0) {
    parts.push(city);
  }

  const address = parts.join(', ').trim() || (data.display_name || '').split(',').slice(0, 3).join(',').trim();

  return {
    address,
    city,
    countryCode,
    name: resolvedName,
  };
}

/**
 * Sucht den passenden Key in einer Städteliste (exakt normalisiert).
 */
export function matchCityOptionKey(
  cityName: string,
  options: Array<{ key: string; label: string }>,
): string | null {
  const target = normalizeKey(cityName);
  if (!target) return null;
  for (const option of options) {
    if (option.key === 'sonstige') continue;
    if (normalizeKey(option.label) === target || normalizeKey(option.key) === target) {
      return option.key;
    }
  }
  return null;
}

/**
 * Baut einen kompakten, nutzerfreundlichen Adresseintrag rein aus geparsten URL-Daten
 * (Fallback, wenn Nominatim nicht erreichbar ist).
 */
export function formatFallbackLocationFromParsed(parsed: ParsedGoogleMapsUrl): string {
  if (parsed.name) return parsed.name;
  if (parsed.query) return parsed.query;
  if (parsed.lat !== null && parsed.lng !== null) {
    return `${parsed.lat}, ${parsed.lng}`;
  }
  return '';
}
