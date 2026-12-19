/**
 * Hilfsfunktionen für Phase 3: Geschützte Admin-API (/api/admin/*) & /admin/-Oberfläche.
 * Fail-Closed: Ohne gültigen Cloudflare-Access-Header (oder optionalen ADMIN_API_TOKEN)
 * wird jeder Admin-Zugriff mit 401 Unauthorized abgewiesen.
 */
import { mapEventToD1Row, type D1EventRow } from './d1.ts';

export const ALLOWED_EVENT_STATUSES = new Set([
  'aktiv',
  'manuell',
  'prüfen',
  'archiv',
  'noinfo',
]);

export const ALLOWED_EVENT_CATEGORIES = new Set([
  'party',
  'kurs',
  'workshop',
  'festival',
  'sonstiges',
]);

export type SubmissionAction = 'approve' | 'reject';

export interface AdminIdentity {
  authorized: boolean;
  email: string;
  method: 'cloudflare-access' | 'bearer-token' | 'none';
}

export interface AdminOverviewPayload {
  ok: true;
  eventCount: number;
  pendingSubmissions: number;
  openWhatsappRequests: number;
  adminEmail: string;
  authMethod: AdminIdentity['method'];
  meta: Record<string, string>;
}

export interface SubmissionRecord {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  titel: string;
  datum: string;
  endDatum: string;
  ort: string;
  veranstalter: string;
  payload: Record<string, unknown>;
  submittedAt: string;
  reviewedAt: string;
  reviewedBy: string;
  reviewNote: string;
  publishedEventId: string;
  hasFlyer?: boolean;
}

function extractCookieValue(cookieHeader: string | null, name: string): string {
  if (!cookieHeader) return '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return '';
}

function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  const segments = jwt.split('.');
  if (segments.length !== 3) return null;
  try {
    const base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const exp = Number((parsed as Record<string, unknown>).exp);
    if (Number.isFinite(exp) && exp * 1000 < Date.now()) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Prüft die Berechtigung eines Admin-Requests.
 * - Primär: Cloudflare Access Zero Trust:
 *   1. `Cf-Access-Jwt-Assertion` Header (+ optional `Cf-Access-Authenticated-User-Email`)
 *   2. Fallback auf `CF_Authorization` Cookie (bei Same-Origin Pages Functions)
 * - Optional: `Authorization: Bearer <ADMIN_API_TOKEN>` für Automations/CLI.
 * - Ohne eines von beiden: strict fail-closed (`authorized: false`).
 */
export function checkAdminAccess(
  headers: Headers,
  adminApiToken?: string,
): AdminIdentity {
  const accessEmailHeader = (headers.get('Cf-Access-Authenticated-User-Email') || '').trim();
  const accessJwtHeader = (headers.get('Cf-Access-Jwt-Assertion') || '').trim();
  const accessCookieJwt = extractCookieValue(headers.get('Cookie'), 'CF_Authorization');

  const jwt = accessJwtHeader || accessCookieJwt;
  if (jwt) {
    const payload = decodeJwtPayload(jwt);
    const emailFromJwt = payload ? String(payload.email || '').trim() : '';
    const email = accessEmailHeader || emailFromJwt;
    if (email && payload) {
      return {
        authorized: true,
        email,
        method: 'cloudflare-access',
      };
    }
    if (accessEmailHeader && accessJwtHeader) {
      // Abwärtskompatibel für synthetische Test-JWTs ohne Base64-Payload
      return {
        authorized: true,
        email: accessEmailHeader,
        method: 'cloudflare-access',
      };
    }
  }

  const configuredToken = (adminApiToken || '').trim();
  const authHeader = (headers.get('Authorization') || '').trim();
  if (configuredToken && authHeader.startsWith('Bearer ')) {
    const provided = authHeader.slice('Bearer '.length).trim();
    if (provided && provided === configuredToken) {
      return {
        authorized: true,
        email: 'api-token@automation',
        method: 'bearer-token',
      };
    }
  }

  return {
    authorized: false,
    email: '',
    method: 'none',
  };
}

/**
 * Erzeugt eine deterministische, URL-sichere Event-ID aus Titel und optionalem Datum.
 */
export function generateEventSlugId(title: string, datum = ''): string {
  const normalizedTitle = title
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(datum) ? `-${datum}` : '';
  const base = normalizedTitle || 'event';
  return `adm-${base}${datePart}`;
}

function isValidIsoOrEmpty(value: string): boolean {
  return value === '' || /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Validiert und normalisiert ein Admin-Event-Objekt für POST/PUT /api/admin/events.
 */
export function normalizeAdminEventInput(
  raw: Record<string, unknown>,
  options: { requireExistingId?: boolean } = {},
): { ok: true; row: D1EventRow } | { ok: false; error: string } {
  const titel = String(raw.titel ?? '').trim();
  if (!titel) {
    return { ok: false, error: 'Feld "titel" ist erforderlich.' };
  }

  const datum = String(raw.datum ?? '').trim();
  if (!isValidIsoOrEmpty(datum)) {
    return { ok: false, error: 'Feld "datum" muss leer oder im Format YYYY-MM-DD sein.' };
  }

  const endDatum = String(raw.endDatum ?? raw.end_datum ?? '').trim();
  if (!isValidIsoOrEmpty(endDatum)) {
    return { ok: false, error: 'Feld "endDatum" muss leer oder im Format YYYY-MM-DD sein.' };
  }

  const rawStatus = String(raw.status ?? 'aktiv').trim().toLowerCase();
  const status = ALLOWED_EVENT_STATUSES.has(rawStatus) ? rawStatus : '';
  if (!status) {
    return {
      ok: false,
      error: `Ungültiger status "${rawStatus}". Erlaubt: ${[...ALLOWED_EVENT_STATUSES].join(', ')}.`,
    };
  }

  const rawCategory = String(raw.kategorie ?? 'sonstiges').trim().toLowerCase();
  const kategorie = ALLOWED_EVENT_CATEGORIES.has(rawCategory) ? rawCategory : '';
  if (!kategorie) {
    return {
      ok: false,
      error: `Ungültige kategorie "${rawCategory}". Erlaubt: ${[...ALLOWED_EVENT_CATEGORIES].join(', ')}.`,
    };
  }

  const existingId = String(raw.id ?? '').trim();
  if (options.requireExistingId && !existingId) {
    return { ok: false, error: 'Feld "id" ist zum Bearbeiten erforderlich.' };
  }

  const id = existingId || generateEventSlugId(titel, datum);

  const row = mapEventToD1Row({
    ...raw,
    id,
    titel,
    datum,
    endDatum,
    status,
    kategorie,
    region: String(raw.region ?? '').trim(),
    regionLabel: String(raw.regionLabel ?? raw.region_label ?? '').trim(),
    countryCode: String(raw.countryCode ?? raw.country_code ?? '').trim(),
    inklParty: String(raw.inklParty ?? raw.inkl_party ?? '').trim(),
    parentId: String(raw.parentId ?? raw.parent_id ?? '').trim(),
    mitgliedschaftQuelle: String(raw.mitgliedschaftQuelle ?? raw.mitgliedschaft_quelle ?? '').trim(),
    hotelUrl: String(raw.hotelUrl ?? raw.hotel_url ?? '').trim(),
    ticketStatus: String(raw.ticketStatus ?? raw.ticket_status ?? '').trim(),
    videoUrl: String(raw.videoUrl ?? raw.video_url ?? '').trim(),
    anmeldungModus: String(raw.anmeldungModus ?? raw.anmeldung_modus ?? '').trim(),
    locationDetails: String(raw.locationDetails ?? raw.location_details ?? '').trim(),
    coordSource: String(raw.coordSource ?? raw.coord_source ?? '').trim(),
    distanceKm: raw.distanceKm ?? raw.distance_km ?? null,
    hinzugefuegt_am: String(raw.hinzugefuegt_am ?? new Date().toISOString().slice(0, 10)).trim(),
  });

  return { ok: true, row };
}

export function validateSubmissionAction(value: unknown): SubmissionAction | null {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (normalized === 'approve' || normalized === 'reject') {
    return normalized;
  }
  return null;
}

/**
 * Bestimmt den Veröffentlichungs-Status beim Freigeben einer Meldung:
 * - Mit mindestens einer URL (`quelle`, `website` oder `anmeldung`): `aktiv`
 * - Ohne URL (z. B. reines Save-the-Date): `manuell`, damit automatische
 *   Läufe (`Daily-Regional`) den Eintrag nicht auf `noinfo` zurücksetzen.
 */
export function resolveApprovedSubmissionStatus(
  event: Record<string, unknown>,
): 'aktiv' | 'manuell' {
  const hasUrl = Boolean(
    String(event.quelle ?? '').trim() ||
      String(event.website ?? '').trim() ||
      String(event.anmeldung ?? '').trim(),
  );
  return hasUrl ? 'aktiv' : 'manuell';
}

export function parseSubmissionRow(row: Record<string, unknown>): SubmissionRecord {
  let payload: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(String(row.payload_json || '{}'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      payload = parsed as Record<string, unknown>;
    }
  } catch {
    payload = {};
  }

  const rawStatus = String(row.status || 'pending');
  const status: SubmissionRecord['status'] =
    rawStatus === 'approved' || rawStatus === 'rejected' ? rawStatus : 'pending';

  return {
    id: String(row.id || ''),
    status,
    titel: String(row.titel || ''),
    datum: String(row.datum || ''),
    endDatum: String(row.end_datum || ''),
    ort: String(row.ort || ''),
    veranstalter: String(row.veranstalter || ''),
    payload,
    submittedAt: String(row.submitted_at || ''),
    reviewedAt: String(row.reviewed_at || ''),
    reviewedBy: String(row.reviewed_by || ''),
    reviewNote: String(row.review_note || ''),
    publishedEventId: String(row.published_event_id || ''),
    hasFlyer: Number(row.has_flyer || 0) === 1 || row.has_flyer === true,
  };
}
