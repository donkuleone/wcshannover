/**
 * Hilfsfunktionen für Magic-Edit-Links (Veranstalter- & Orga-Team-Self-Service ohne Login).
 * Reine Web-Crypto-API (kompatibel mit Cloudflare Pages Functions & Node/Vitest).
 */

import type { FieldsRisk } from './urlRisk.ts';

export const ENSURE_EDIT_TOKENS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS event_edit_tokens (
  token_hash TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL DEFAULT '',
  published_event_id TEXT NOT NULL,
  source_brand TEXT NOT NULL DEFAULT 'hannover',
  token_version INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  last_used_at TEXT
);`;

export const ENSURE_EDIT_TOKENS_INDEX_SQL = `CREATE INDEX IF NOT EXISTS idx_event_edit_tokens_event
  ON event_edit_tokens (published_event_id);`;

export type EditQuickAction =
  | 'none'
  | 'sold_out'
  | 'waitlist'
  | 'cancelled'
  | 'postponed'
  | 'delete_request';

export const ALLOWED_QUICK_ACTIONS = new Set<EditQuickAction>([
  'none',
  'sold_out',
  'waitlist',
  'cancelled',
  'postponed',
  'delete_request',
]);

export function normalizeQuickAction(value: unknown): EditQuickAction {
  const s = String(value || '').trim().toLowerCase() as EditQuickAction;
  return ALLOWED_QUICK_ACTIONS.has(s) ? s : 'none';
}

export const QUICK_ACTION_LABELS: Record<EditQuickAction, string> = {
  none: 'Normale Aktualisierung',
  sold_out: 'Ausverkauft',
  waitlist: 'Warteliste',
  cancelled: 'Event abgesagt',
  postponed: 'Termin verschoben',
  delete_request: 'Entfernen beantragen',
};

/**
 * Editierbare Felder für Melder:innen / Orga-Teams (strikte Whitelist).
 * Interne/redaktionelle Felder wie `wsdc`, `pro`, Koordinaten, `status` oder
 * `event_translations` sind bewusst ausgeschlossen.
 */
export const EDITABLE_EVENT_FIELDS = [
  'titel',
  'datum',
  'endDatum',
  'uhrzeit',
  'wiederholung',
  'kategorie',
  'ort',
  'veranstalter',
  'preis',
  'ticket_status',
  'anmeldung_modus',
  'inkl_party',
  'trainer',
  'website',
  'anmeldung',
  'hotel_url',
  'video_url',
  'location_details',
  'beschreibung',
] as const;

export type EditableEventField = (typeof EDITABLE_EVENT_FIELDS)[number];

export const EDITABLE_FIELD_LABELS: Record<EditableEventField, string> = {
  titel: 'Titel',
  datum: 'Datum',
  endDatum: 'Enddatum',
  uhrzeit: 'Uhrzeit',
  wiederholung: 'Wiederholung',
  kategorie: 'Kategorie',
  ort: 'Ort',
  veranstalter: 'Veranstalter',
  preis: 'Preis',
  ticket_status: 'Ticket-Status',
  anmeldung_modus: 'Anmeldemodus',
  inkl_party: 'Inkl. Party',
  trainer: 'Trainer*innen',
  website: 'Website',
  anmeldung: 'Anmeldung',
  hotel_url: 'Event-Hotel',
  video_url: 'Video-Link',
  location_details: 'Location-Details',
  beschreibung: 'Beschreibung',
};

export interface EditableEventSnapshot {
  id: string;
  titel: string;
  datum: string;
  endDatum: string;
  uhrzeit: string;
  wiederholung: string;
  kategorie: string;
  ort: string;
  veranstalter: string;
  preis: string;
  ticket_status: string;
  anmeldung_modus: string;
  inkl_party: string;
  trainer: string;
  website: string;
  anmeldung: string;
  hotel_url: string;
  video_url: string;
  location_details: string;
  beschreibung: string;
}

export interface EventDiffEntry {
  field: EditableEventField;
  label: string;
  before: string;
  after: string;
  /** Phishing-Heuristik (`src/lib/urlRisk.ts`) für den neuen Wert, nur gesetzt bei Auffälligkeiten. */
  risk?: FieldsRisk;
}

/**
 * Leitet deterministisch einen Magic-Edit-Token per HMAC-SHA-256 ab (Base64URL, 43 Zeichen).
 * Durch `version` erzeugt `rotate` trotz deterministischer Ableitung immer einen neuen Token,
 * während derselbe aktive Link für Folge-Mails und Admin-Abrufe jederzeit neu erzeugt werden kann.
 * In D1 wird weiterhin ausschließlich der SHA-256-Hash (`hashEditToken`) gespeichert.
 */
export async function deriveEventEditToken(
  eventId: string,
  version: number,
  secret: string,
): Promise<string> {
  const cleanEventId = String(eventId || '').trim();
  const cleanVersion = Math.max(1, Math.floor(Number(version) || 1));
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    enc.encode(`event-edit:${cleanEventId}:v${cleanVersion}`),
  );
  const bytes = new Uint8Array(sig);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Berechnet den SHA-256-Hex-Hash eines Klartext-Tokens für die Speicherung in D1.
 */
export async function hashEditToken(rawToken: string): Promise<string> {
  const cleaned = String(rawToken || '').trim();
  const data = new TextEncoder().encode(cleaned);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Grobe Vorprüfung, ob ein Token formal gültig sein könnte (verhindert unnötige DB-Lookups).
 */
export function isPlausibleEditToken(rawToken: string): boolean {
  const cleaned = String(rawToken || '').trim();
  return /^[A-Za-z0-9_-]{32,128}$/.test(cleaned);
}

/**
 * Berechnet das Ablaufdatum für einen Magic-Edit-Token:
 * - Wiederkehrende Angebote (`wiederholung`): 12 Monate ab jetzt
 * - Einmal-/Mehrtages-Events: max(endDatum/datum + 14 Tage, jetzt + 30 Tage)
 * - Ohne gültiges Datum: 180 Tage ab jetzt
 */
export function computeEditTokenExpiry(params: {
  datum?: string;
  endDatum?: string;
  wiederholung?: string;
  now?: Date;
}): string {
  const now = params.now ? new Date(params.now.getTime()) : new Date();
  const recurring = String(params.wiederholung || '').trim();
  if (recurring) {
    now.setUTCDate(now.getUTCDate() + 365);
    return now.toISOString();
  }

  const targetDateStr = String(params.endDatum || params.datum || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(targetDateStr)) {
    const target = new Date(`${targetDateStr}T23:59:59Z`);
    if (!Number.isNaN(target.getTime())) {
      target.setUTCDate(target.getUTCDate() + 14);
      const minExpiry = new Date(now.getTime());
      minExpiry.setUTCDate(minExpiry.getUTCDate() + 30);
      return (target.getTime() > minExpiry.getTime() ? target : minExpiry).toISOString();
    }
  }

  now.setUTCDate(now.getUTCDate() + 180);
  return now.toISOString();
}

export interface EditQuickActionLinks {
  editUrl: string;
  soldOutUrl: string;
  waitlistUrl: string;
  cancelledUrl: string;
}

/**
 * Baut den teilbaren Bearbeitungs-Link mit Hash-Fragment (#edit=...),
 * damit der Token nicht in Server-Logs oder Referer-Headern landet.
 * Optional mit vorausgewählter Schnell-Aktion (&action=sold_out|waitlist|cancelled|…).
 */
export function buildEditEventUrl(
  baseUrl: string,
  rawToken: string,
  action?: EditQuickAction,
): string {
  const cleanBase = String(baseUrl || '').replace(/\/+$/g, '');
  const base = `${cleanBase}/melden/#edit=${encodeURIComponent(rawToken)}`;
  if (action && action !== 'none') {
    return `${base}&action=${encodeURIComponent(action)}`;
  }
  return base;
}

/**
 * Erzeugt den Bearbeitungs-Link samt vorausgefüllten Schnell-Aktionen für E-Mails.
 * Alle Links öffnen das Formular zur Bestätigung (kein mutierender GET gegen Mail-Scanner).
 */
export function buildEditQuickActionLinks(
  baseUrl: string,
  rawToken: string,
): EditQuickActionLinks {
  return {
    editUrl: buildEditEventUrl(baseUrl, rawToken),
    soldOutUrl: buildEditEventUrl(baseUrl, rawToken, 'sold_out'),
    waitlistUrl: buildEditEventUrl(baseUrl, rawToken, 'waitlist'),
    cancelledUrl: buildEditEventUrl(baseUrl, rawToken, 'cancelled'),
  };
}

/**
 * Extrahiert nur die melder-editierbaren Felder aus einer D1-`events`-Zeile.
 */
export function extractEditableEventFields(row: Record<string, unknown>): EditableEventSnapshot {
  const get = (camel: string, snake?: string): string => {
    const v = row[camel] ?? (snake ? row[snake] : undefined);
    return v == null ? '' : String(v).trim();
  };

  return {
    id: get('id'),
    titel: get('titel'),
    datum: get('datum'),
    endDatum: get('endDatum', 'end_datum'),
    uhrzeit: get('uhrzeit'),
    wiederholung: get('wiederholung'),
    kategorie: get('kategorie') || 'party',
    ort: get('ort'),
    veranstalter: get('veranstalter'),
    preis: get('preis'),
    ticket_status: get('ticket_status'),
    anmeldung_modus: get('anmeldung_modus'),
    inkl_party: get('inkl_party'),
    trainer: get('trainer'),
    website: get('website'),
    anmeldung: get('anmeldung'),
    hotel_url: get('hotel_url'),
    video_url: get('video_url'),
    location_details: get('location_details'),
    beschreibung: get('beschreibung'),
  };
}

/**
 * Berechnet ein Vorher/Nachher-Diff zwischen aktuellem Event und Änderungsvorschlag.
 */
export function buildEventEditDiff(
  beforeSnapshot: Partial<Record<EditableEventField, unknown>>,
  afterSnapshot: Partial<Record<EditableEventField, unknown>>,
): EventDiffEntry[] {
  const diffs: EventDiffEntry[] = [];
  for (const field of EDITABLE_EVENT_FIELDS) {
    const before = beforeSnapshot[field] == null ? '' : String(beforeSnapshot[field]).trim();
    const after = afterSnapshot[field] == null ? '' : String(afterSnapshot[field]).trim();
    if (before !== after) {
      diffs.push({
        field,
        label: EDITABLE_FIELD_LABELS[field],
        before,
        after,
      });
    }
  }
  return diffs;
}
