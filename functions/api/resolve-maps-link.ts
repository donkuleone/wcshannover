/**
 * POST /api/resolve-maps-link
 * Löst Google-Maps-Kurzlinks (maps.app.goo.gl, goo.gl/maps/...) SSRF-sicher serverseitig auf,
 * extrahiert Ortsname & Koordinaten und reichert sie optional über OpenStreetMap Nominatim
 * (ohne API-Key) mit Straße, PLZ, Stadt und Ländercode an.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import {
  extractFirstUrl,
  formatFallbackLocationFromParsed,
  formatNominatimLocation,
  isAllowedGoogleMapsUrl,
  isShortGoogleMapsUrl,
  parseGoogleMapsUrl,
  type NominatimReverseResponse,
  type ResolvedGoogleMapsLocation,
} from '../../src/lib/googleMapsLink.ts';
import { jsonResponse, type PagesFunctionContext } from './_types.ts';

const MAX_REDIRECT_HOPS = 5;
const FETCH_TIMEOUT_MS = 4_000;
const MAX_URL_LENGTH = 2_000;
const NOMINATIM_USER_AGENT = 'wcs-hannover.de / sugarpush.dance Maps-Link-Resolver';

const CORS_HEADERS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function resolveShortMapsUrl(startUrl: string): Promise<string> {
  let currentUrl = startUrl;
  for (let hop = 0; hop < MAX_REDIRECT_HOPS; hop++) {
    if (!isAllowedGoogleMapsUrl(currentUrl)) {
      throw new Error('Weiterleitungsziel ist kein erlaubter Google-Maps-Link.');
    }
    const res = await fetchWithTimeout(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': NOMINATIM_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      },
    });

    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location) {
      const nextUrl = new URL(location, currentUrl).toString();
      if (!isAllowedGoogleMapsUrl(nextUrl)) {
        // Manche Kurzlinks leiten kurz auf consent.google.com/?continue=<maps-url> weiter.
        try {
          const consentParsed = new URL(nextUrl);
          const continueUrl = consentParsed.searchParams.get('continue');
          if (continueUrl && isAllowedGoogleMapsUrl(continueUrl)) {
            currentUrl = continueUrl;
            continue;
          }
        } catch {
          // fall through
        }
        throw new Error('Weiterleitungsziel ist kein erlaubter Google-Maps-Link.');
      }
      currentUrl = nextUrl;
      if (!isShortGoogleMapsUrl(currentUrl)) {
        return currentUrl;
      }
      continue;
    }

    return currentUrl;
  }
  return currentUrl;
}

async function reverseGeocodeNominatim(
  lat: number,
  lng: number,
): Promise<NominatimReverseResponse | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    String(lat),
  )}&lon=${encodeURIComponent(String(lng))}&accept-language=de`;
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'GET',
        headers: {
          'User-Agent': NOMINATIM_USER_AGENT,
          Accept: 'application/json',
        },
      },
      3_500,
    );
    if (!res.ok) return null;
    return (await res.json()) as NominatimReverseResponse;
  } catch {
    return null;
  }
}

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS(context.request.headers.get('Origin')) });
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = CORS_HEADERS(context.request.headers.get('Origin'));

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const rawInput = String(body.url ?? '').trim();
  if (!rawInput || rawInput.length > MAX_URL_LENGTH) {
    return jsonResponse({ ok: false, error: 'Bitte gib einen gültigen Google-Maps-Link an.' }, 400, corsHeaders);
  }

  const originalUrl = extractFirstUrl(rawInput);
  if (!originalUrl || !isAllowedGoogleMapsUrl(originalUrl)) {
    return jsonResponse(
      { ok: false, error: 'Die URL ist kein unterstützter Google-Maps-Link.' },
      400,
      corsHeaders,
    );
  }

  try {
    const resolvedUrl = isShortGoogleMapsUrl(originalUrl)
      ? await resolveShortMapsUrl(originalUrl)
      : originalUrl;

    const parsed = parseGoogleMapsUrl(resolvedUrl);
    let name = parsed.name;
    let address = formatFallbackLocationFromParsed(parsed);
    let city = '';
    let countryCode = '';
    let source: ResolvedGoogleMapsLocation['source'] = parsed.name ? 'url' : 'query';

    if (parsed.lat !== null && parsed.lng !== null) {
      const nominatim = await reverseGeocodeNominatim(parsed.lat, parsed.lng);
      if (nominatim) {
        const formatted = formatNominatimLocation(nominatim, parsed.name);
        if (formatted.address) {
          address = formatted.address;
          name = formatted.name || name;
          city = formatted.city;
          countryCode = formatted.countryCode;
          source = 'nominatim';
        }
      }
    }

    if (!address && parsed.lat === null) {
      return jsonResponse(
        {
          ok: false,
          error: 'Aus diesem Google-Maps-Link konnten keine Adressdaten ausgelesen werden.',
        },
        422,
        corsHeaders,
      );
    }

    const result: ResolvedGoogleMapsLocation = {
      ok: true,
      originalUrl,
      resolvedUrl,
      name,
      address,
      city,
      countryCode,
      lat: parsed.lat,
      lng: parsed.lng,
      source,
    };

    return jsonResponse(result, 200, corsHeaders, 'public, max-age=3600');
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Google-Maps-Link konnte nicht aufgelöst werden.',
      },
      502,
      corsHeaders,
    );
  }
}
