/**
 * Hilfsfunktionen für Phase 3: Geschützte Admin-API (/api/admin/*) & /admin/-Oberfläche.
 * Fail-Closed: Ohne gültigen Cloudflare-Access-Header (oder optionalen ADMIN_API_TOKEN)
 * wird jeder Admin-Zugriff mit 401 Unauthorized abgewiesen.
 */
import { mapD1RowToApiEvent, mapEventToD1Row, type D1EventRow } from './d1.ts';
import { cleanRegionLabel } from './geo.ts';
import { computeEventSlug, isValidEventSlug } from './seo.ts';
import type { EventCategory } from './types.ts';
import {
  COURSE_ENTRIES,
  COURSE_FORMATS,
  COURSE_LEVELS,
  COURSE_PARTNERS,
  COURSE_VERIFY_STATUSES,
  COURSE_WEEKDAYS,
  normalizeCourseEnumList,
  normalizeCourseLanguages,
  normalizeCourseTime,
  normalizeVerifyDate,
} from './courseFields.ts';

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

export const ALLOWED_INKL_PARTY = new Set(['offen', 'teilnehmer']);

const GENERIC_TICKET_STATUS_PLACEHOLDERS = new Set([
  'verfügbar',
  'verfuegbar',
  'offen',
  'open',
  'available',
]);

/** Normalisiert `inklParty` auf die erlaubten Werte (`offen`, `teilnehmer` oder leer). */
export function normalizeInklParty(raw: unknown): string {
  const val = String(raw ?? '').trim().toLowerCase();
  return ALLOWED_INKL_PARTY.has(val) ? val : '';
}

/** Bereinigt generische Platzhalter wie `verfügbar`/`offen` in `ticketStatus`, erhält Freitext. */
export function normalizeTicketStatus(raw: unknown): string {
  const val = String(raw ?? '').trim();
  if (!val) return '';
  return GENERIC_TICKET_STATUS_PLACEHOLDERS.has(val.toLowerCase()) ? '' : val;
}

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

/** Konfiguration zur Prüfung von Cloudflare-Access-JWTs (pro Pages-Projekt/Domain). */
export interface AccessVerifyConfig {
  /** Team-Domain, z. B. `mein-team.cloudflareaccess.com`. */
  teamDomain: string;
  /** Erlaubte Audience-Tags (AUD) der Access-Apps dieser Domain. */
  audiences: string[];
}

export interface AccessVerifyDeps {
  fetchImpl?: typeof fetch;
  nowMs?: number;
}

interface JwkEntry {
  kid?: string;
  kty?: string;
  [key: string]: unknown;
}

const JWKS_TTL_MS = 60 * 60 * 1000;
const JWKS_MIN_REFETCH_MS = 60 * 1000;
const jwksCache = new Map<string, { keys: JwkEntry[]; fetchedAt: number }>();

/** Nur für Tests: leert den In-Memory-Cache der Access-Schlüssel. */
export function clearAccessJwksCache(): void {
  jwksCache.clear();
}

/**
 * Baut die Access-Konfiguration aus den Umgebungsvariablen
 * `CF_ACCESS_TEAM_DOMAIN` und `CF_ACCESS_AUD` (mehrere AUD per Komma).
 * Ohne vollständige Konfiguration → `null` (Access-Login wird dann abgelehnt, fail-closed).
 */
export function parseAccessConfig(
  teamDomain?: string,
  audience?: string,
): AccessVerifyConfig | null {
  const team = (teamDomain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '');
  const audiences = (audience || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) || audiences.length === 0) {
    return null;
  }
  return { teamDomain: team, audiences };
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function parseJsonSegment(segment: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(new TextDecoder().decode(base64UrlToBytes(segment)));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function loadJwks(
  teamDomain: string,
  fetchImpl: typeof fetch,
  nowMs: number,
  forceRefresh: boolean,
): Promise<JwkEntry[]> {
  const cached = jwksCache.get(teamDomain);
  if (
    cached &&
    !(forceRefresh && nowMs - cached.fetchedAt > JWKS_MIN_REFETCH_MS) &&
    nowMs - cached.fetchedAt < JWKS_TTL_MS
  ) {
    return cached.keys;
  }
  try {
    const res = await fetchImpl(`https://${teamDomain}/cdn-cgi/access/certs`);
    if (!res.ok) return cached?.keys ?? [];
    const body = (await res.json()) as { keys?: JwkEntry[] };
    const keys = Array.isArray(body.keys) ? body.keys : [];
    jwksCache.set(teamDomain, { keys, fetchedAt: nowMs });
    return keys;
  } catch {
    return cached?.keys ?? [];
  }
}

/**
 * Verifiziert ein Cloudflare-Access-JWT vollständig:
 * RS256-Signatur (JWKS der Team-Domain), Aussteller, Audience, Ablauf und E-Mail.
 */
export async function verifyAccessJwt(
  jwt: string,
  config: AccessVerifyConfig,
  deps: AccessVerifyDeps = {},
): Promise<{ email: string } | null> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const nowMs = deps.nowMs ?? Date.now();

  const segments = jwt.split('.');
  if (segments.length !== 3) return null;
  const header = parseJsonSegment(segments[0]);
  const payload = parseJsonSegment(segments[1]);
  if (!header || !payload) return null;
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return null;

  const exp = Number(payload.exp);
  if (!Number.isFinite(exp) || exp * 1000 <= nowMs) return null;
  if (payload.nbf !== undefined) {
    const nbf = Number(payload.nbf);
    if (!Number.isFinite(nbf) || nbf * 1000 > nowMs + 60_000) return null;
  }
  if (payload.iss !== `https://${config.teamDomain}`) return null;

  const tokenAudiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!tokenAudiences.some((aud) => typeof aud === 'string' && config.audiences.includes(aud))) {
    return null;
  }

  const email = typeof payload.email === 'string' ? payload.email.trim() : '';
  if (!email) return null;

  let keys = await loadJwks(config.teamDomain, fetchImpl, nowMs, false);
  let jwk = keys.find((key) => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk) {
    keys = await loadJwks(config.teamDomain, fetchImpl, nowMs, true);
    jwk = keys.find((key) => key.kid === header.kid && key.kty === 'RSA');
  }
  if (!jwk) return null;

  try {
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk as JsonWebKey,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      base64UrlToBytes(segments[2]),
      new TextEncoder().encode(`${segments[0]}.${segments[1]}`),
    );
    return valid ? { email } : null;
  } catch {
    return null;
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Prüft die Berechtigung eines Admin-Requests (strikt fail-closed).
 * - Cloudflare Access: Das JWT (`Cf-Access-Jwt-Assertion` oder Cookie `CF_Authorization`)
 *   wird kryptografisch geprüft (Signatur, Aussteller, Audience, Ablauf). Die E-Mail stammt
 *   ausschließlich aus dem verifizierten Token – nie aus frei setzbaren Headern.
 *   Ohne `access`-Konfiguration (CF_ACCESS_TEAM_DOMAIN/CF_ACCESS_AUD) wird Access abgelehnt.
 * - Optional: `Authorization: Bearer <ADMIN_API_TOKEN>` für Automations/CLI.
 */
export async function checkAdminAccess(
  headers: Headers,
  adminApiToken?: string,
  access: AccessVerifyConfig | null = null,
  deps: AccessVerifyDeps = {},
): Promise<AdminIdentity> {
  const jwt =
    (headers.get('Cf-Access-Jwt-Assertion') || '').trim() ||
    extractCookieValue(headers.get('Cookie'), 'CF_Authorization');
  if (jwt && access) {
    const verified = await verifyAccessJwt(jwt, access, deps);
    if (verified) {
      return { authorized: true, email: verified.email, method: 'cloudflare-access' };
    }
  }

  const configuredToken = (adminApiToken || '').trim();
  const authHeader = (headers.get('Authorization') || '').trim();
  if (configuredToken && authHeader.startsWith('Bearer ')) {
    const provided = authHeader.slice('Bearer '.length).trim();
    if (provided && constantTimeEqual(provided, configuredToken)) {
      return { authorized: true, email: 'api-token@automation', method: 'bearer-token' };
    }
  }

  return { authorized: false, email: '', method: 'none' };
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
 * Automations legen Events nur nach Live-Prüfung an (prompts/sheet_rules.md §1/§2c). Vergessen sie
 * `lastVerifiedAt`, setzt die API es bei einer **Neuanlage mit Lauf-ID** (`X-Run-Id`) automatisch auf
 * das heutige Datum + `verifyStatus = "ok"`. Manuelle Admin-Einträge (ohne Lauf-ID), Updates (PUT)
 * und bereits gesetzte Werte bleiben unberührt.
 */
export function applyAutoVerification(
  row: D1EventRow,
  options: { isCreate: boolean; runId: string | null; today?: string },
): D1EventRow {
  if (!options.isCreate || !options.runId) return row;
  if (String(row.last_verified_at ?? '').trim()) return row;
  return {
    ...row,
    last_verified_at: options.today ?? new Date().toISOString().slice(0, 10),
    verify_status: String(row.verify_status ?? '').trim() || 'ok',
  };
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

  const rawCategory = String(raw.kategorie ?? '').trim().toLowerCase();
  if (!rawCategory) {
    return { ok: false, error: 'Feld "kategorie" ist erforderlich.' };
  }
  const kategorie = ALLOWED_EVENT_CATEGORIES.has(rawCategory) ? rawCategory : '';
  if (!kategorie) {
    return {
      ok: false,
      error: `Ungültige kategorie "${rawCategory}". Erlaubt: ${[...ALLOWED_EVENT_CATEGORIES].join(', ')}.`,
    };
  }

  const ort = String(raw.ort ?? '').trim();
  const wiederholung = String(raw.wiederholung ?? '').trim();
  if (status !== 'archiv') {
    if (!ort) {
      return { ok: false, error: 'Feld "ort" ist erforderlich (mindestens Stadt).' };
    }
    if (!datum && !wiederholung) {
      return {
        ok: false,
        error: 'Feld "datum" ist erforderlich (oder eine Wiederholung angeben).',
      };
    }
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
    regionLabel: cleanRegionLabel(String(raw.regionLabel ?? raw.region_label ?? '')),
    countryCode: String(raw.countryCode ?? raw.country_code ?? '').trim(),
    inklParty: normalizeInklParty(raw.inklParty ?? raw.inkl_party),
    parentId: String(raw.parentId ?? raw.parent_id ?? '').trim(),
    mitgliedschaftQuelle: String(raw.mitgliedschaftQuelle ?? raw.mitgliedschaft_quelle ?? '').trim(),
    hotelUrl: String(raw.hotelUrl ?? raw.hotel_url ?? '').trim(),
    ticketStatus: normalizeTicketStatus(raw.ticketStatus ?? raw.ticket_status),
    videoUrl: String(raw.videoUrl ?? raw.video_url ?? '').trim(),
    anmeldungModus: String(raw.anmeldungModus ?? raw.anmeldung_modus ?? '').trim(),
    locationDetails: String(raw.locationDetails ?? raw.location_details ?? '').trim(),
    coordSource: String(raw.coordSource ?? raw.coord_source ?? '').trim(),
    courseWeekday: normalizeCourseEnumList(raw.courseWeekday ?? raw.course_weekday, COURSE_WEEKDAYS),
    courseStartTime: normalizeCourseTime(raw.courseStartTime ?? raw.course_start_time),
    courseEndTime: normalizeCourseTime(raw.courseEndTime ?? raw.course_end_time),
    courseLevel: normalizeCourseEnumList(raw.courseLevel ?? raw.course_level, COURSE_LEVELS),
    courseFormat: normalizeCourseEnumList(raw.courseFormat ?? raw.course_format, COURSE_FORMATS),
    courseEntry: normalizeCourseEnumList(raw.courseEntry ?? raw.course_entry, COURSE_ENTRIES),
    coursePartner: normalizeCourseEnumList(raw.coursePartner ?? raw.course_partner, COURSE_PARTNERS),
    courseLanguage: normalizeCourseLanguages(raw.courseLanguage ?? raw.course_language),
    lastVerifiedAt: normalizeVerifyDate(raw.lastVerifiedAt ?? raw.last_verified_at),
    verifyStatus: normalizeCourseEnumList(raw.verifyStatus ?? raw.verify_status, COURSE_VERIFY_STATUSES),
    sourceLang: normalizeCourseLanguages(raw.sourceLang ?? raw.source_lang).split(',')[0] || '',
    slug: (() => {
      const s = String(raw.slug ?? '').trim().toLowerCase();
      return s;
    })(),
    distanceKm: raw.distanceKm ?? raw.distance_km ?? null,
    hinzugefuegt_am: String(raw.hinzugefuegt_am ?? new Date().toISOString().slice(0, 10)).trim(),
  });

  if (row.slug && !isValidEventSlug(row.slug)) {
    return {
      ok: false,
      error: 'Feld "slug" enthält ungültige Zeichen (erlaubt: a-z, 0-9, Bindestrich, 5–141 Zeichen).',
    };
  }

  return { ok: true, row };
}

/**
 * Bestimmt den stabilen Event-Slug für Create/Update-Operationen in D1:
 * - Bestehendes Event ohne explizite Slug-Änderung: bestehenden `slug` (oder vor dem Edit
 *   berechneten Live-Slug als Backfill) einfrieren, damit Datums-/Orts-/Titel-Edits keine 404s erzeugen.
 * - Bestehendes Event mit gültigem neuen `explicitSlugInput`: überschreiben + Redirect-Satz zurückgeben.
 * - Neues Event: expliziten gültigen Slug übernehmen oder einmalig aus `computeEventSlug()` einfrieren.
 */
export function resolveStableEventSlugForUpsert(
  existingRow: Record<string, unknown> | null,
  nextRow: D1EventRow,
  explicitSlugInput = '',
): {
  slug: string;
  forceSlugUpdate: boolean;
  redirect: { oldSlug: string; newSlug: string; eventId: string } | null;
} {
  const requestedSlug = String(explicitSlugInput || '').trim().toLowerCase();
  const hasValidRequested = Boolean(requestedSlug && isValidEventSlug(requestedSlug));

  if (existingRow) {
    const existingSlugRaw = String(existingRow.slug ?? '').trim().toLowerCase();
    const prevSlug =
      existingSlugRaw && isValidEventSlug(existingSlugRaw)
        ? existingSlugRaw
        : computeEventSlug(
            (() => {
              const apiEv = mapD1RowToApiEvent(existingRow);
              return {
                id: apiEv.id,
                datum: apiEv.datum,
                titel: apiEv.titel,
                region: apiEv.region,
                regionLabel: apiEv.regionLabel,
                kategorie: (apiEv.kategorie || 'sonstiges') as EventCategory,
              };
            })(),
          );

    if (hasValidRequested && requestedSlug !== prevSlug) {
      return {
        slug: requestedSlug,
        forceSlugUpdate: true,
        redirect: { oldSlug: prevSlug, newSlug: requestedSlug, eventId: nextRow.id },
      };
    }

    return {
      slug: prevSlug,
      forceSlugUpdate: false,
      redirect: null,
    };
  }

  const initialSlug = hasValidRequested
    ? requestedSlug
    : computeEventSlug({
        id: nextRow.id,
        datum: nextRow.datum,
        titel: nextRow.titel,
        region: nextRow.region,
        regionLabel: nextRow.region_label,
        kategorie: (nextRow.kategorie || 'sonstiges') as EventCategory,
      });

  return {
    slug: initialSlug,
    forceSlugUpdate: false,
    redirect: null,
  };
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
