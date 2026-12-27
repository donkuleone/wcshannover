import { validateFlyerImageInput } from './urlExtract.ts';

export const MAX_SUBMISSION_FLYER_BYTES = 700 * 1024; // 700 KB nach Browser-Komprimierung

export interface NormalizedSubmissionFlyer {
  mimeType: string;
  base64: string;
  sizeBytes: number;
}

import { isAllowedGoogleMapsUrl } from './googleMapsLink.ts';

export const ALLOWED_WHATSAPP_STATUSES = new Set(['offen', 'eingeladen', 'erledigt']);
export type WhatsappRequestStatus = 'offen' | 'eingeladen' | 'erledigt';

export interface WhatsappRequestRecord {
  id: string;
  status: WhatsappRequestStatus;
  name: string;
  phone: string;
  clubLevel: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface NormalizedEventSubmission {
  id: string;
  titel: string;
  datum: string;
  endDatum: string;
  ort: string;
  veranstalter: string;
  payload: Record<string, unknown>;
  flyer?: NormalizedSubmissionFlyer;
}

export interface NormalizedWhatsappRequest {
  id: string;
  name: string;
  phone: string;
  clubLevel: string;
  note: string;
}

function cleanSingle(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanMulti(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, maxLen);
}

export function generateSubmissionId(prefix: 'sub' | 'wa' | 'CHG'): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${ts}-${rand}`;
}

export function validateWhatsappStatus(value: unknown): WhatsappRequestStatus | null {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (normalized === 'offen' || normalized === 'eingeladen' || normalized === 'erledigt') {
    return normalized;
  }
  return null;
}

const ALLOWED_SUBMISSION_MODES = new Set(['social', 'kurs', 'workshop', 'detailed', 'link']);
const ALLOWED_CATEGORIES = new Set(['party', 'kurs', 'workshop', 'festival', 'sonstiges']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type SourceBrand = 'hannover' | 'sugarpush';

export function isValidEmailAddress(value: string): boolean {
  return EMAIL_RE.test(value) && value.length <= 160;
}

export function normalizeSourceBrand(value: unknown, origin?: string | null): SourceBrand {
  const normalized = cleanSingle(value, 30).toLowerCase();
  if (normalized === 'sugarpush' || normalized === 'sugarpush.dance') return 'sugarpush';
  if (normalized === 'hannover' || normalized === 'wcs-hannover.de') return 'hannover';
  const orig = String(origin || '').toLowerCase();
  if (orig.includes('sugarpush.dance')) return 'sugarpush';
  return 'hannover';
}

export type SubmissionLocale = 'de' | 'en';

/** Sprache der Melder:in (Seitensprache beim Absenden); Fallback: Brand-Standard (Sugar Push EN, Hannover DE). */
export function normalizeSubmissionLocale(value: unknown, sourceBrand: SourceBrand): SubmissionLocale {
  const normalized = cleanSingle(value, 5).toLowerCase();
  if (normalized === 'de' || normalized === 'en') return normalized;
  return sourceBrand === 'sugarpush' ? 'en' : 'de';
}

function extractUrlHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export function todayBerlinIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(now);
}

/**
 * Prüft Datumsformat, Reihenfolge (`endDatum >= datum`) und verhindert Termine in der Vergangenheit.
 * Wiederkehrende Angebote (`wiederholung`) dürfen ein früheres Startdatum haben, solange kein
 * vergangenes `endDatum` gesetzt ist (konsistent zur Sichtbarkeitsregel in GEMINI.md).
 */
export function validateEventDateRange(params: {
  datum: string;
  endDatum: string;
  wiederholung?: string;
  today?: string;
  isEdit?: boolean;
  beforeDatum?: string;
  beforeEndDatum?: string;
}): string | null {
  const datum = String(params.datum || '').trim();
  const endDatum = String(params.endDatum || '').trim();
  if (datum && !/^\d{4}-\d{2}-\d{2}$/.test(datum)) {
    return 'Ungültiges Datumsformat (erwartet YYYY-MM-DD).';
  }
  if (endDatum && !/^\d{4}-\d{2}-\d{2}$/.test(endDatum)) {
    return 'Ungültiges Enddatum (erwartet YYYY-MM-DD).';
  }
  if (datum && endDatum && endDatum < datum) {
    return 'Das Enddatum darf nicht vor dem Startdatum liegen.';
  }
  const today = params.today || todayBerlinIso();
  const recurring = Boolean(String(params.wiederholung || '').trim());

  if (params.isEdit) {
    const beforeDatum = String(params.beforeDatum || '').trim();
    const beforeEndDatum = String(params.beforeEndDatum || '').trim();
    const datumChanged = datum !== beforeDatum;
    const endChanged = endDatum !== beforeEndDatum;
    if (!datumChanged && !endChanged) return null;
    if (recurring) {
      if (endChanged && endDatum && endDatum < today) {
        return 'Termine können nicht in die Vergangenheit verschoben werden.';
      }
      return null;
    }
    if ((datumChanged && datum && datum < today) || (endChanged && endDatum && endDatum < today)) {
      return 'Termine können nicht in die Vergangenheit verschoben werden.';
    }
    const effectiveEnd = endDatum || datum;
    if (effectiveEnd && effectiveEnd < today) {
      return 'Termine können nicht in die Vergangenheit verschoben werden.';
    }
    return null;
  }

  if (recurring) {
    if (endDatum && endDatum < today) {
      return 'Termine in der Vergangenheit können nicht angelegt werden.';
    }
    return null;
  }
  const effectiveEnd = endDatum || datum;
  if (effectiveEnd && effectiveEnd < today) {
    return 'Termine in der Vergangenheit können nicht angelegt werden.';
  }
  return null;
}

export function validateEventSubmissionPayload(
  raw: Record<string, unknown>,
  options?: { origin?: string | null; today?: string },
): { ok: true; data: NormalizedEventSubmission } | { ok: false; error: string } {
  const rawMode = cleanSingle(raw.mode, 20).toLowerCase();
  const mode = ALLOWED_SUBMISSION_MODES.has(rawMode) ? rawMode : '';

  const datum = cleanSingle(raw.date ?? raw.datum, 20);
  if (datum && !/^\d{4}-\d{2}-\d{2}$/.test(datum)) {
    return { ok: false, error: 'Ungültiges Datumsformat (erwartet YYYY-MM-DD).' };
  }

  const endDatum = cleanSingle(raw.endDate ?? raw.endDatum, 20);
  if (endDatum && !/^\d{4}-\d{2}-\d{2}$/.test(endDatum)) {
    return { ok: false, error: 'Ungültiges Enddatum (erwartet YYYY-MM-DD).' };
  }

  const submitterEmail = cleanSingle(raw.submitterEmail ?? raw.email, 160).toLowerCase();
  if (submitterEmail && !isValidEmailAddress(submitterEmail)) {
    return {
      ok: false,
      error: 'Bitte gib eine gültige E-Mail-Adresse an oder lasse das Feld leer.',
    };
  }
  const sourceBrand = normalizeSourceBrand(raw.sourceBrand, options?.origin);
  const locale = normalizeSubmissionLocale(raw.locale, sourceBrand);
  const rawPubLocale = cleanSingle(raw.locale, 10).toLowerCase();
  const publicLocale = rawPubLocale === 'fr' || rawPubLocale === 'pl' ? rawPubLocale : undefined;

  const veranstalter = cleanSingle(raw.club ?? raw.veranstalter, 100);
  const ort = cleanSingle(raw.location ?? raw.ort, 180);
  const city = cleanSingle(raw.city ?? raw.region, 60);
  const regionLabel = cleanSingle(raw.regionLabel, 100);
  const uhrzeit = cleanSingle(raw.schedule ?? raw.uhrzeit, 80);
  const wiederholung = cleanSingle(raw.recurrence ?? raw.wiederholung, 80);
  const dateError = validateEventDateRange({
    datum,
    endDatum,
    wiederholung,
    today: options?.today,
  });
  if (dateError) {
    return { ok: false, error: dateError };
  }
  const preis = cleanSingle(raw.price ?? raw.preis, 80);
  const trainer = cleanSingle(raw.trainers ?? raw.trainer, 120);
  const website = cleanSingle(raw.website, 500);
  const anmeldung = cleanSingle(raw.registration ?? raw.anmeldung, 500);
  const quelle = cleanSingle(raw.url ?? raw.quelle, 500);
  const beschreibung = cleanMulti(raw.description ?? raw.beschreibung, 500);
  const level = cleanSingle(raw.level, 80);
  const rawInklParty = cleanSingle(raw.inklParty ?? raw.inkl_party, 20).toLowerCase();
  const inklParty = rawInklParty === 'offen' || rawInklParty === 'teilnehmer' ? rawInklParty : '';
  const anmeldungModus = cleanSingle(raw.anmeldungModus ?? raw.anmeldung_modus, 60);
  const rawMapsUrl = cleanSingle(raw.mapsUrl, 500);
  const mapsUrl = rawMapsUrl && isAllowedGoogleMapsUrl(rawMapsUrl) ? rawMapsUrl : '';
  const rawLat = typeof raw.lat === 'number' ? raw.lat : Number.parseFloat(String(raw.lat ?? ''));
  const rawLng = typeof raw.lng === 'number' ? raw.lng : Number.parseFloat(String(raw.lng ?? ''));
  const hasValidCoords =
    Number.isFinite(rawLat) &&
    Number.isFinite(rawLng) &&
    rawLat >= -90 &&
    rawLat <= 90 &&
    rawLng >= -180 &&
    rawLng <= 180;
  const lat = hasValidCoords ? Math.round(rawLat * 1_000_000) / 1_000_000 : null;
  const lng = hasValidCoords ? Math.round(rawLng * 1_000_000) / 1_000_000 : null;

  let flyer: NormalizedSubmissionFlyer | undefined;
  const rawFlyerDataUrl = raw.flyerDataUrl;
  if (rawFlyerDataUrl !== undefined && rawFlyerDataUrl !== null && String(rawFlyerDataUrl).trim() !== '') {
    const validatedFlyer = validateFlyerImageInput({ dataUrl: rawFlyerDataUrl });
    if (!validatedFlyer.ok) {
      return { ok: false, error: validatedFlyer.error };
    }
    const padding = validatedFlyer.base64.endsWith('==')
      ? 2
      : validatedFlyer.base64.endsWith('=')
        ? 1
        : 0;
    const sizeBytes = Math.floor((validatedFlyer.base64.length * 3) / 4) - padding;
    if (sizeBytes > MAX_SUBMISSION_FLYER_BYTES) {
      return {
        ok: false,
        error: `Der Flyer ist nach der Komprimierung noch zu groß (max. ${Math.round(MAX_SUBMISSION_FLYER_BYTES / 1024)} KB).`,
      };
    }
    flyer = {
      mimeType: validatedFlyer.mimeType,
      base64: validatedFlyer.base64,
      sizeBytes,
    };
  }

  let titel = cleanSingle(raw.title ?? raw.titel, 120);
  if (!titel && mode === 'social') {
    const fallbackPlace = ort || regionLabel;
    titel = fallbackPlace ? cleanSingle(`WCS Social (${fallbackPlace})`, 120) : '';
  } else if (!titel && mode === 'link') {
    const host = extractUrlHostname(quelle || website || anmeldung);
    titel = host ? cleanSingle(`Link-Tipp (${host})`, 120) : flyer ? 'Flyer-Meldung' : '';
  } else if (!titel && flyer) {
    titel = 'Flyer-Meldung';
  }

  if (!titel) {
    return { ok: false, error: 'Bitte gib einen Veranstaltungstitel an.' };
  }

  if (mode !== 'link') {
    if (!ort && !regionLabel) {
      return { ok: false, error: 'Bitte gib einen Ort (mindestens die Stadt) an.' };
    }
    if (!datum && !wiederholung) {
      return { ok: false, error: 'Bitte gib ein Datum oder eine Wiederholung an.' };
    }
  }

  const rawCategory = String(raw.kategorie ?? raw.level ?? '').trim().toLowerCase();
  const defaultCategory = mode === 'social' ? 'party' : mode === 'kurs' ? 'kurs' : 'sonstiges';
  const kategorie = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : defaultCategory;

  const payload: Record<string, unknown> = {
    ...(mode ? { mode } : {}),
    sourceBrand,
    locale,
    ...(publicLocale ? { publicLocale } : {}),
    ...(submitterEmail ? { submitterEmail } : {}),
    ...(flyer ? { hasFlyer: true } : {}),
    titel,
    datum,
    endDatum,
    uhrzeit,
    ...(wiederholung ? { wiederholung } : {}),
    kategorie,
    region: city,
    regionLabel,
    ort,
    ...(mapsUrl ? { mapsUrl } : {}),
    ...(lat !== null && lng !== null ? { lat, lng } : {}),
    veranstalter,
    preis,
    trainer,
    ...(inklParty ? { inkl_party: inklParty } : {}),
    ...(anmeldungModus ? { anmeldung_modus: anmeldungModus } : {}),
    website,
    anmeldung,
    quelle: quelle && quelle !== website && quelle !== anmeldung ? quelle : '',
    beschreibung,
    level,
  };

  return {
    ok: true,
    data: {
      id: generateSubmissionId('sub'),
      titel,
      datum,
      endDatum,
      ort,
      veranstalter,
      payload,
      ...(flyer ? { flyer } : {}),
    },
  };
}

export function validateWhatsappRequestPayload(
  raw: Record<string, unknown>,
): { ok: true; data: NormalizedWhatsappRequest } | { ok: false; error: string } {
  const name = cleanSingle(raw.name, 80);
  const phone = cleanSingle(raw.phone, 30);
  if (!name) {
    return { ok: false, error: 'Bitte gib deinen Namen an.' };
  }
  if (!phone || phone.replace(/\D/g, '').length < 6) {
    return { ok: false, error: 'Bitte gib eine gültige Mobilnummer an.' };
  }

  return {
    ok: true,
    data: {
      id: generateSubmissionId('wa'),
      name,
      phone,
      clubLevel: cleanSingle(raw.club ?? raw.clubLevel, 120),
      note: cleanMulti(raw.note, 500),
    },
  };
}

export function parseWhatsappRequestRow(row: Record<string, unknown>): WhatsappRequestRecord {
  const status = validateWhatsappStatus(row.status) || 'offen';
  return {
    id: String(row.id || ''),
    status,
    name: String(row.name || ''),
    phone: String(row.phone || ''),
    clubLevel: String(row.club_level || ''),
    note: String(row.note || ''),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

export interface NormalizedContactMessage {
  name: string;
  email: string;
  subject: string;
  message: string;
  sourceBrand: 'hannover' | 'sugarpush';
}

export function validateContactMessagePayload(
  raw: Record<string, unknown>,
  options?: { origin?: string | null },
): { ok: true; data: NormalizedContactMessage } | { ok: false; error: string } {
  const name = cleanSingle(raw.name, 80);
  const email = cleanSingle(raw.email, 160).toLowerCase();
  const subject = cleanSingle(raw.subject, 120) || 'Kontaktanfrage über die Webseite';
  const message = cleanMulti(raw.message, 500);

  if (!name || !email || !message) {
    return { ok: false, error: 'Name, E-Mail und Nachricht sind Pflichtfelder.' };
  }
  if (!isValidEmailAddress(email)) {
    return { ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse an.' };
  }

  return {
    ok: true,
    data: {
      name,
      email,
      subject,
      message,
      sourceBrand: normalizeSourceBrand(raw.sourceBrand, options?.origin),
    },
  };
}
