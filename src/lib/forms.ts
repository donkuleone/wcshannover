import { ACTIVE_BRAND } from '../brands/index.ts';
import { isValidHttpUrl } from './events.ts';
import { normalizeKey } from './geo.ts';
import type { EventCategory, WcsEvent } from './types.ts';
import { localizeError } from './publicErrors.ts';

export interface WebAppResponse {
  ok: boolean;
  message?: string;
  error?: string;
  /** Community Hero: Meldung wird nach Klick auf den Mail-Link direkt veröffentlicht. */
  needsEmailConfirmation?: boolean;
}

export const MAX_FORM_PAYLOAD_BYTES = 16_384;
export const MAX_FLYER_FORM_PAYLOAD_BYTES = 1_100_000;

export const FORM_LIMITS = {
  eventTitle: 120,
  eventClub: 100,
  eventSchedule: 80,
  eventCity: 60,
  eventLocation: 180,
  eventPrice: 80,
  eventTrainers: 120,
  eventUrl: 500,
  eventDescription: 500,
  eventEmail: 160,
  waName: 80,
  waPhone: 30,
  waClub: 120,
  waNote: 500,
  contactName: 80,
  contactEmail: 160,
  contactSubject: 120,
  contactMessage: 500,
} as const;

export function sanitizeSingleLine(value: string, maxLength: number): string {
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLength);
}

export function sanitizeMultiLine(value: string, maxLength: number): string {
  return value.replace(/\r\n?/g, '\n').trim().slice(0, maxLength);
}

/**
 * Löst öffentliche API-Pfade umgebungsabhängig auf:
 * - optionales `VITE_API_BASE` überschreibt die Basis-URL explizit
 * - auf `*.pages.dev` sowie `sugarpush.dance` / `www.sugarpush.dance` relativer Pfad (`/api/...`),
 *   damit PR-Previews gegen ihre eigene Preview-D1 statt gegen Produktion laufen
 * - sonst (z. B. `wcs-hannover.de`, lokal ohne Proxy) Fallback auf `https://sugarpush.dance`
 */
export function resolveApiEndpoint(
  path: string,
  hostname?: string,
  apiBaseOverride?: string,
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const envOverride =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: { VITE_API_BASE?: string } }).env?.VITE_API_BASE
      : undefined;
  const override = String(apiBaseOverride ?? envOverride ?? '')
    .trim()
    .replace(/\/+$/, '');
  if (override) {
    return `${override}${normalizedPath}`;
  }
  const host = (
    hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')
  )
    .trim()
    .toLowerCase();
  if (host.endsWith('.pages.dev') || host === 'sugarpush.dance' || host === 'www.sugarpush.dance') {
    return normalizedPath;
  }
  return `https://sugarpush.dance${normalizedPath}`;
}

export const D1_SUBMIT_ENDPOINT = 'https://sugarpush.dance/api/submit';
export const D1_RESOLVE_MAPS_ENDPOINT = 'https://sugarpush.dance/api/resolve-maps-link';
export const D1_EXTRACT_FLYER_ENDPOINT = 'https://sugarpush.dance/api/extract-flyer';
export const D1_EXTRACT_URL_ENDPOINT = 'https://sugarpush.dance/api/extract-url';

/**
 * Sendet Formular-Payloads direkt an Cloudflare D1 / Resend (`/api/submit`)
 * ohne stillen Fallback (klare Fehlermeldung bei Problemen).
 */
export async function postToWebApp(payload: Record<string, unknown>): Promise<WebAppResponse> {
  const body = JSON.stringify(payload);
  const byteLength = new TextEncoder().encode(body).length;
  const maxBytes =
    typeof payload.flyerDataUrl === 'string' && payload.flyerDataUrl.length > 0
      ? MAX_FLYER_FORM_PAYLOAD_BYTES
      : MAX_FORM_PAYLOAD_BYTES;
  if (byteLength > maxBytes) {
    throw new Error(localizeError('Die Eingabe ist insgesamt zu lang. Bitte kürze deine Angaben.'));
  }

  const res = await fetch(resolveApiEndpoint('/api/submit'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body,
    redirect: 'follow',
  });

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => null)) as WebAppResponse | null;
    throw new Error(
      localizeError(errPayload?.error || `Server-Antwort HTTP ${res.status} – bitte erneut versuchen.`),
    );
  }

  const data = (await res.json()) as WebAppResponse;
  if (!data || !data.ok) {
    throw new Error(localizeError(data?.error || 'Die Anfrage konnte nicht verarbeitet werden.'));
  }
  return data;
}

export type SubmitModalMode =
  | 'choose'
  | 'social'
  | 'kurs'
  | 'workshop'
  | 'detailed'
  | 'link'
  | 'change';

const SUBMIT_MODE_ALIASES: Record<string, Exclude<SubmitModalMode, 'choose'>> = {
  link: 'link',
  url: 'link',
  social: 'social',
  party: 'social',
  kurs: 'kurs',
  class: 'kurs',
  workshop: 'workshop',
  festival: 'workshop',
  detailed: 'detailed',
  full: 'detailed',
  detail: 'detailed',
  details: 'detailed',
  ausfuehrlich: 'detailed',
  sonstiges: 'detailed',
  change: 'change',
  aenderung: 'change',
  update: 'change',
  edit: 'change',
};

export type ConcreteSubmitMode = Exclude<SubmitModalMode, 'choose'>;

const SUBMIT_MODE_SLUGS: Record<'de' | 'en', Record<ConcreteSubmitMode, string>> = {
  de: {
    link: 'link',
    social: 'social',
    kurs: 'kurs',
    workshop: 'workshop',
    detailed: 'detail',
    change: 'aenderung',
  },
  en: {
    link: 'link',
    social: 'social',
    kurs: 'class',
    workshop: 'workshop',
    detailed: 'details',
    change: 'change',
  },
};

export function getSubmitModeSlug(mode: ConcreteSubmitMode, locale: 'de' | 'en' = 'de'): string {
  return SUBMIT_MODE_SLUGS[locale][mode];
}

export function buildSubmitModePath(
  basePath: string,
  mode: SubmitModalMode,
  locale: 'de' | 'en' = 'de',
): string {
  const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
  if (mode === 'choose') return normalizedBase;
  return `${normalizedBase}${getSubmitModeSlug(mode, locale)}/`;
}

function resolveSubmitMode(raw: string | null): SubmitModalMode {
  const key = String(raw ?? '').trim().toLowerCase();
  return SUBMIT_MODE_ALIASES[key] || 'choose';
}

function resolveSubmitModeFromPathname(pathname: string): SubmitModalMode {
  const match = pathname.match(/^\/(?:(?:de|en)\/)?(?:melden|submit)\/([^/?#]+)\/?$/i);
  if (!match) return 'choose';
  return resolveSubmitMode(match[1]);
}

export function parseSubmitDeepLink(
  search: string,
  hash = '',
  pathname = '',
): { open: boolean; mode: SubmitModalMode } {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  if (params.has('melden')) {
    return { open: true, mode: resolveSubmitMode(params.get('melden')) };
  }
  if (params.has('submit')) {
    return { open: true, mode: resolveSubmitMode(params.get('submit')) };
  }
  if (params.has('mode')) {
    return { open: false, mode: resolveSubmitMode(params.get('mode')) };
  }

  const normalizedHash = hash.replace(/^#/, '').trim();
  if (normalizedHash) {
    const [rawKey, rawValue = ''] = normalizedHash.split('=');
    const key = rawKey.toLowerCase();
    if (key === 'melden' || key === 'submit') {
      return { open: true, mode: resolveSubmitMode(rawValue) };
    }
  }

  const pathMode = resolveSubmitModeFromPathname(pathname);
  if (pathMode !== 'choose') {
    return { open: false, mode: pathMode };
  }

  return { open: false, mode: 'choose' };
}

export function clearSubmitDeepLink(): void {
  if (typeof window === 'undefined') return;
  const parsed = parseSubmitDeepLink(window.location.search, window.location.hash);
  if (!parsed.open) return;

  const url = new URL(window.location.href);
  url.searchParams.delete('melden');
  url.searchParams.delete('submit');
  const hashKey = url.hash.replace(/^#/, '').split('=')[0].trim().toLowerCase();
  if (hashKey === 'melden' || hashKey === 'submit') {
    url.hash = '';
  }
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

export function supportsSubmitPreview(mode: SubmitModalMode): boolean {
  return mode !== 'choose' && mode !== 'link';
}

export interface SubmitPreviewFormInput {
  mode: SubmitModalMode;
  title: string;
  club: string;
  level: string;
  schedule: string;
  recurrence: string;
  customRecurrence: string;
  ongoing: boolean;
  date: string;
  endDate: string;
  city: string;
  customCity: string;
  regionLabel: string;
  location: string;
  price: string;
  trainers: string;
  registrationMode: string;
  openParty: boolean;
  website: string;
  registration: string;
  url: string;
  description: string;
  placeholders: {
    title: string;
    organizer: string;
    location: string;
    schedule: string;
  };
}

const VALID_PREVIEW_CATEGORIES = new Set<EventCategory>([
  'party',
  'kurs',
  'workshop',
  'festival',
  'sonstiges',
]);

export function buildPreviewEventFromFormState(input: SubmitPreviewFormInput): WcsEvent {
  const { mode } = input;
  const cleanTitle = sanitizeSingleLine(input.title, FORM_LIMITS.eventTitle);
  const cleanClub = sanitizeSingleLine(input.club, FORM_LIMITS.eventClub);
  const cleanSchedule = sanitizeSingleLine(input.schedule, FORM_LIMITS.eventSchedule);
  const cleanCustomCity = sanitizeSingleLine(input.customCity, FORM_LIMITS.eventCity);
  const cleanLocation = sanitizeSingleLine(input.location, FORM_LIMITS.eventLocation);
  const cleanDescription = sanitizeMultiLine(input.description, FORM_LIMITS.eventDescription);
  const cleanPrice =
    mode === 'social' ? '' : sanitizeSingleLine(input.price, FORM_LIMITS.eventPrice);
  const cleanTrainers =
    mode === 'social' ? '' : sanitizeSingleLine(input.trainers, FORM_LIMITS.eventTrainers);
  const cleanWebsite =
    mode === 'social' ? '' : sanitizeSingleLine(input.website, FORM_LIMITS.eventUrl);
  const cleanRegistration =
    mode === 'social' ? '' : sanitizeSingleLine(input.registration, FORM_LIMITS.eventUrl);
  const cleanSourceUrl =
    mode === 'detailed' ? sanitizeSingleLine(input.url, FORM_LIMITS.eventUrl) : '';

  const isCustomCity = input.city === 'sonstige';
  const fallbackCity = ACTIVE_BRAND.id === 'sugarpush' ? 'sonstige' : 'hannover';
  const fallbackCityLabel = ACTIVE_BRAND.id === 'sugarpush' ? '' : 'Hannover';
  const region = isCustomCity
    ? (normalizeKey(cleanCustomCity) || 'sonstige').slice(0, FORM_LIMITS.eventCity)
    : input.city || fallbackCity;
  const regionLabel = isCustomCity
    ? cleanCustomCity || fallbackCityLabel
    : input.regionLabel || fallbackCityLabel;

  const rawCategory =
    mode === 'social' ? 'party' : mode === 'kurs' ? 'kurs' : input.level;
  const kategorie: EventCategory = VALID_PREVIEW_CATEGORIES.has(rawCategory as EventCategory)
    ? (rawCategory as EventCategory)
    : 'sonstiges';

  const rawRecurrence =
    mode === 'kurs'
      ? sanitizeSingleLine(
          input.recurrence === 'custom' ? input.customRecurrence : input.recurrence,
          80,
        )
      : '';

  const validEndDate =
    !(mode === 'kurs' && input.ongoing) &&
    mode !== 'social' &&
    input.date &&
    input.endDate &&
    input.endDate > input.date
      ? input.endDate
      : '';

  const safeWebsite = isValidHttpUrl(cleanWebsite) ? cleanWebsite : '';
  const safeRegistration = isValidHttpUrl(cleanRegistration) ? cleanRegistration : '';
  const safeSource = isValidHttpUrl(cleanSourceUrl) ? cleanSourceUrl : '';

  return {
    id: 'preview-event',
    status: 'aktiv',
    datum: input.date || '',
    endDatum: validEndDate,
    uhrzeit: cleanSchedule || input.placeholders.schedule,
    titel: cleanTitle || input.placeholders.title,
    kategorie,
    region,
    regionLabel,
    distanceKm: null,
    countryCode: 'DE',
    ort: cleanLocation || input.placeholders.location,
    veranstalter: cleanClub || (mode === 'social' ? '' : input.placeholders.organizer),
    preis: cleanPrice,
    quelle: safeSource,
    beschreibung: cleanDescription,
    hinzugefuegt_am: '',
    wsdc: false,
    pro: false,
    inklParty: input.openParty && mode === 'workshop' ? 'offen' : '',
    trainer: cleanTrainers || undefined,
    anmeldungModus:
      input.registrationMode && (mode === 'workshop' || mode === 'detailed')
        ? input.registrationMode
        : undefined,
    website: safeWebsite,
    anmeldung: safeRegistration,
    wiederholung: rawRecurrence,
    lat: null,
    lng: null,
  };
}

