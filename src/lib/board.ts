/**
 * Kernlogik für die einheitliche Pinnwand („Waitlist & Tickets“ / „Warteliste & Tickets“).
 *
 * - Vereint Ticketweitergabe (`ticket`, inkl. Couple-Ticket-Teil) und
 *   Anmeldepartner-Suche (`pairup`) in einem Modul (`board_type`).
 * - Reine Web-Crypto-API (kompatibel mit Cloudflare Pages Functions & Node/Vitest).
 * - Login-frei per Double-Opt-In + persönlichem Magic-Link (nur SHA-256-Hash in D1).
 * - Heimat: `sugarpush.dance`; auf `wcs-hannover.de` nur stiller Zähl-Chip bei > 0 Einträgen.
 */

import {
  escapeHtml,
  renderMailBulletList,
  renderMailButtonGroup,
  renderMailLayout,
  renderMailNoteBox,
  renderMailParagraph,
  safeMailHref,
} from './mailHtml.ts';
import {
  BOARD_AVATAR_MOTIFS,
  BOARD_AVATAR_MOTIF_COUNT,
  BOARD_AVATAR_POOLS,
  BOARD_AVATAR_POOL_SVGS,
  getBoardAvatarPool,
} from './boardAvatars.ts';

export {
  BOARD_AVATAR_MOTIFS,
  BOARD_AVATAR_MOTIF_COUNT,
  BOARD_AVATAR_POOLS,
  BOARD_AVATAR_POOL_SVGS,
  getBoardAvatarPool,
};
export type { BoardAvatarMotif, BoardAvatarPool } from './boardAvatars.ts';

export type BoardType = 'ticket' | 'pairup';
export type BoardDirection = 'offer' | 'seek';
export type BoardTicketKind = '' | 'single' | 'couple_part' | 'couple_both' | 'party' | (string & {});
export type BoardSingleTicketKind = 'couple_part' | 'couple_both' | 'single' | 'party';
export type BoardRole = '' | 'leader' | 'follower' | 'any';
export type BoardStatus = 'pending' | 'active' | 'paused' | 'done' | 'reported' | 'removed';
export type BoardManageAction = 'edit' | 'keep' | 'delete' | 'done' | 'pause' | 'resume' | 'remove';
export type BoardLocale = 'de' | 'en';

/**
 * Gemeinsame Auswahl-Optionen für alle Pinnwand-Composer-Modale
 * (Event-Detailseite in `boardEmbed.ts` + Pinnwand-Landingpage in `BoardPostModal.tsx`).
 * Single Source of Truth – Änderungen immer in beiden Modalen mitprüfen!
 */
/** WSDC-Skill-Level in aufsteigender Reihenfolge (Schreibweise wie in den offiziellen WSDC Registry Event Rules: „All Star“ ohne Bindestrich). */
export const WSDC_LEVELS = ['Newcomer', 'Novice', 'Intermediate', 'Advanced', 'All Star', 'Champion'] as const;
export const BOARD_TICKET_KIND_OPTIONS = [
  'couple_part',
  'couple_both',
  'single',
  'party',
] as const satisfies readonly BoardSingleTicketKind[];
export const BOARD_TICKET_KIND_SINGLE_OPTIONS = [
  'couple_part',
  'single',
  'party',
] as const satisfies readonly Exclude<BoardSingleTicketKind, 'couple_both'>[];

export function normalizeBoardTicketKinds(raw: unknown): BoardSingleTicketKind[] {
  const tokens: string[] = Array.isArray(raw)
    ? raw.map((item) => String(item || '').trim().toLowerCase())
    : String(raw || '')
        .split(',')
        .map((item) => item.trim().toLowerCase());
  const set = new Set(tokens);
  return BOARD_TICKET_KIND_OPTIONS.filter((opt) => set.has(opt));
}

export function serializeBoardTicketKinds(raw: unknown): BoardTicketKind {
  return normalizeBoardTicketKinds(raw).join(',') as BoardTicketKind;
}

export const BOARD_ROLE_OPTIONS = ['leader', 'follower', 'any'] as const satisfies readonly Exclude<BoardRole, ''>[];
export const BOARD_PAIRUP_PURPOSE_OPTIONS = ['registration', 'strictly', 'hangout'] as const;
export type BoardPairupPurpose = (typeof BOARD_PAIRUP_PURPOSE_OPTIONS)[number];

export const BOARD_PAIRUP_PURPOSE_LABELS: Record<BoardLocale, Record<BoardPairupPurpose, string>> = {
  de: {
    registration: 'Anmeldung',
    strictly: 'Strictly',
    hangout: 'Social & Anschluss',
  },
  en: {
    registration: 'Registration',
    strictly: 'Strictly',
    hangout: 'Social & hangout',
  },
};

export const BOARD_PAIRUP_PURPOSE_PHRASES: Record<BoardLocale, Record<string, string>> = {
  de: {
    registration: 'für die Event-Anmeldung',
    strictly: 'für Strictly',
    hangout: 'zum Social-Tanzen & Abhängen',
    'registration,strictly': 'für Anmeldung & Strictly',
    'registration,hangout': 'für Anmeldung & entspanntes Abhängen',
    'strictly,hangout': 'für Strictly & gemeinsame Social-Runden',
    'registration,strictly,hangout': 'für Anmeldung, Strictly & gemeinsames Abhängen',
  },
  en: {
    registration: 'to register together',
    strictly: 'for Strictly',
    hangout: 'to dance & hang out',
    'registration,strictly': 'for registration & Strictly',
    'registration,hangout': 'for registration & hanging out',
    'strictly,hangout': 'for Strictly & social dancing',
    'registration,strictly,hangout': 'for registration, Strictly & hanging out',
  },
};

export function normalizeBoardPairupPurposes(raw: unknown): BoardPairupPurpose[] {
  const tokens: string[] = Array.isArray(raw)
    ? raw.map((item) => String(item || '').trim().toLowerCase())
    : String(raw || '')
        .split(',')
        .map((item) => item.trim().toLowerCase());
  const set = new Set(tokens);
  return BOARD_PAIRUP_PURPOSE_OPTIONS.filter((opt) => set.has(opt));
}

export function serializeBoardPairupPurposes(purposes: readonly BoardPairupPurpose[]): string {
  return normalizeBoardPairupPurposes(purposes).join(',');
}

export function formatBoardPairupPurposeLabel(purpose: BoardPairupPurpose, locale: BoardLocale): string {
  return BOARD_PAIRUP_PURPOSE_LABELS[locale][purpose];
}

export function formatBoardPairupPurposePhrase(
  purposes: readonly BoardPairupPurpose[] | undefined,
  locale: BoardLocale,
): string {
  const key = serializeBoardPairupPurposes(purposes || []);
  return key ? BOARD_PAIRUP_PURPOSE_PHRASES[locale][key] || '' : '';
}

export const BOARD_CURRENCY_OPTIONS = [
  'EUR',
  'GBP',
  'USD',
  'CHF',
  'PLN',
  'SEK',
  'NOK',
  'DKK',
  'CZK',
  'HUF',
] as const;
export type BoardCurrency = (typeof BOARD_CURRENCY_OPTIONS)[number];

export const BOARD_DISPLAY_NAME_MAX_LENGTH = 24;

/**
 * Kuratierte WCS-Wortlisten für den optionalen Fantasienamen-Generator (24 × 24 = 576 Kombinationen).
 * Bewusst ohne Rollenbegriffe (Leader/Follower/Switch), damit nichts mit dem Rollen-Badge kollidiert.
 */
export const BOARD_ALIAS_ADJECTIVES = [
  'Smooth', 'Groovy', 'Velvet', 'Crisp', 'Playful', 'Elastic',
  'Mellow', 'Silky', 'Steady', 'Jazzy', 'Sassy', 'Breezy',
  'Cosmic', 'Midnight', 'Bluesy', 'Funky', 'Sharp', 'Chill',
  'Golden', 'Silver', 'Liquid', 'Dynamic', 'Electric', 'Social',
] as const;

export const BOARD_ALIAS_NOUNS = [
  'Whip', 'Anchor', 'Push', 'Pass', 'Tuck', 'Spin',
  'Glide', 'Slot', 'Stretch', 'Swivel', 'Triple', 'Coaster',
  'Frame', 'Break', 'Groove', 'Pulse', 'Rhythm', 'Bounce',
  'Flow', 'Slide', 'Twist', 'Roll', 'Swing', 'Spark',
] as const;

export function generateBoardAlias(exclude = ''): string {
  const prev = String(exclude || '').trim().toLowerCase();
  for (let i = 0; i < 8; i += 1) {
    const adj = BOARD_ALIAS_ADJECTIVES[Math.floor(Math.random() * BOARD_ALIAS_ADJECTIVES.length)];
    const noun = BOARD_ALIAS_NOUNS[Math.floor(Math.random() * BOARD_ALIAS_NOUNS.length)];
    const candidate = `${adj} ${noun}`;
    if (candidate.toLowerCase() !== prev) return candidate;
  }
  return `${BOARD_ALIAS_ADJECTIVES[0]} ${BOARD_ALIAS_NOUNS[0]}`;
}

export function validateBoardDisplayName(
  raw: unknown,
  locale: BoardLocale,
): { ok: true; value: string } | { ok: false; error: string } {
  const cleaned = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (cleaned.length < 2) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please enter a short name or alias (at least 2 characters).'
          : 'Bitte gib deinen Vornamen oder einen kurzen Alias an (mind. 2 Zeichen).',
    };
  }
  if (cleaned.length > BOARD_DISPLAY_NAME_MAX_LENGTH) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? `Please keep your name or alias under ${BOARD_DISPLAY_NAME_MAX_LENGTH} characters.`
          : `Bitte halte deinen Namen oder Alias unter ${BOARD_DISPLAY_NAME_MAX_LENGTH} Zeichen.`,
    };
  }
  const digitCount = (cleaned.match(/\d/g) || []).length;
  const hasForbiddenContact =
    cleaned.includes('@') ||
    /https?:\/\/|www\./i.test(cleaned) ||
    /\b[a-z0-9-]+\.(?:de|com|net|org|eu|io|dance|me|info|co)\b/i.test(cleaned) ||
    digitCount >= 5;
  if (hasForbiddenContact) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please use only a first name or alias (no email, phone number, or links).'
          : 'Bitte gib nur deinen Vornamen oder einen kurzen Alias an (keine Telefonnummer, E-Mail oder Links).',
    };
  }
  return { ok: true, value: cleaned };
}

export interface BoardPostPublic {
  id: string;
  eventId: string;
  boardType: BoardType;
  direction: BoardDirection;
  ticketKind: BoardTicketKind;
  role: BoardRole;
  level: string;
  pairupPurposes?: BoardPairupPurpose[];
  price: string;
  note: string;
  displayName: string;
  summaryVariant?: number | null;
  summaryDe?: string;
  summaryEn?: string;
  createdAt: string;
}

export interface BoardEventCounts {
  tickets: number;
  pairup: number;
}

export interface BoardPostInput {
  eventId: string;
  eventTitle: string;
  eventSlugPath: string;
  eventEndDate: string;
  boardType: BoardType;
  direction: BoardDirection;
  ticketKind: BoardTicketKind;
  role: BoardRole;
  level: string;
  pairupPurposes?: BoardPairupPurpose[];
  price: string;
  note: string;
  displayName: string;
  summaryVariant?: number | null;
  email: string;
  emailNormalized: string;
  locale: BoardLocale;
}

export interface BoardMessageInput {
  postId: string;
  senderName: string;
  senderEmail: string;
  message: string;
  locale: BoardLocale;
}

export const ENSURE_BOARD_POSTS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS board_posts (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  board_type TEXT NOT NULL CHECK (board_type IN ('ticket', 'pairup')),
  direction TEXT NOT NULL CHECK (direction IN ('offer', 'seek')),
  ticket_kind TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT '',
  pairup_purposes TEXT NOT NULL DEFAULT '',
  price TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL,
  summary_variant INTEGER,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'paused', 'done', 'reported', 'removed')),
  confirm_token_hash TEXT,
  manage_token_hash TEXT,
  event_end_date TEXT NOT NULL DEFAULT '',
  report_count INTEGER NOT NULL DEFAULT 0,
  last_report_reason TEXT NOT NULL DEFAULT '',
  last_reported_at TEXT,
  message_count INTEGER NOT NULL DEFAULT 0,
  last_message_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  confirmed_at TEXT,
  closed_at TEXT,
  last_confirmed_at TEXT,
  last_reminded_at TEXT,
  reminder_count INTEGER NOT NULL DEFAULT 0
);`;

export const ENSURE_BOARD_POSTS_INDEXES_SQL = [
  'CREATE INDEX IF NOT EXISTS idx_board_posts_event_status ON board_posts (event_id, status);',
  'CREATE INDEX IF NOT EXISTS idx_board_posts_status_created ON board_posts (status, created_at);',
  'CREATE INDEX IF NOT EXISTS idx_board_posts_confirm_token ON board_posts (confirm_token_hash);',
  'CREATE INDEX IF NOT EXISTS idx_board_posts_manage_token ON board_posts (manage_token_hash);',
] as const;

export const ENSURE_BOARD_RATE_LIMITS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS board_rate_limits (
  bucket_key TEXT NOT NULL,
  window_key TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (bucket_key, window_key)
);`;

export const ENSURE_BOARD_STATS_MONTHLY_TABLE_SQL = `CREATE TABLE IF NOT EXISTS board_stats_monthly (
  month TEXT NOT NULL,
  board_type TEXT NOT NULL,
  direction TEXT NOT NULL,
  outcome TEXT NOT NULL,
  post_count INTEGER NOT NULL DEFAULT 0,
  report_count INTEGER NOT NULL DEFAULT 0,
  message_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (month, board_type, direction, outcome)
);`;

export const ENSURE_BOARD_STATS_EVENT_TABLE_SQL = `CREATE TABLE IF NOT EXISTS board_stats_event (
  event_id TEXT NOT NULL,
  board_type TEXT NOT NULL,
  direction TEXT NOT NULL,
  post_count INTEGER NOT NULL DEFAULT 0,
  done_count INTEGER NOT NULL DEFAULT 0,
  report_count INTEGER NOT NULL DEFAULT 0,
  message_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (event_id, board_type, direction)
);`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;

export function normalizeBoardLocale(value: unknown): BoardLocale {
  return String(value || '').trim().toLowerCase() === 'de' ? 'de' : 'en';
}

export function normalizeBoardEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function isValidBoardToken(raw: string): boolean {
  return TOKEN_RE.test(String(raw || '').trim());
}

export function generateBoardToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function generateBoardPostId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `bp_${hex}`;
}

export async function hashBoardToken(rawToken: string): Promise<string> {
  const cleaned = String(rawToken || '').trim();
  const data = new TextEncoder().encode(cleaned);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Leitet deterministisch einen Verwaltungs-Token via HMAC-SHA-256 ab,
 * damit sowohl die Verwaltungs-Mail als auch spätere Relay-Mails dieselben
 * sicheren Action-Links enthalten können, ohne Klartext-Tokens in D1 zu speichern.
 */
export async function deriveBoardManageToken(postId: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`board-manage:${postId}`));
  const bytes = new Uint8Array(sig);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function cleanText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function isBoardPostExpired(eventEndDate: string, todayIso: string): boolean {
  const end = String(eventEndDate || '').trim();
  if (!DATE_RE.test(end)) return false;
  return end < todayIso;
}

const CURRENCY_SYMBOLS: Partial<Record<BoardCurrency, string>> = {
  EUR: '€',
  GBP: '£',
  USD: '$',
};

export function normalizeBoardCurrency(value: unknown): BoardCurrency {
  const upper = String(value ?? '').trim().toUpperCase();
  if ((BOARD_CURRENCY_OPTIONS as readonly string[]).includes(upper)) {
    return upper as BoardCurrency;
  }
  return 'EUR';
}

export function formatBoardPrice(amount: number, currency: BoardCurrency): string {
  const formattedNumber = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  const symbol = CURRENCY_SYMBOLS[currency];
  return symbol ? `${formattedNumber} ${symbol}` : `${formattedNumber} ${currency}`;
}

export function parseAndFormatBoardPrice(
  rawAmount: unknown,
  rawCurrency: unknown,
  locale: BoardLocale,
  required = false,
): { ok: true; price: string; currency: BoardCurrency } | { ok: false; error: string } {
  const rawCurrStr = String(rawCurrency ?? '').trim().toUpperCase();
  if (rawCurrStr && !(BOARD_CURRENCY_OPTIONS as readonly string[]).includes(rawCurrStr)) {
    return {
      ok: false,
      error: locale === 'en' ? 'Please choose a supported currency.' : 'Bitte wähle eine unterstützte Währung.',
    };
  }
  const currency: BoardCurrency = rawCurrStr ? (rawCurrStr as BoardCurrency) : 'EUR';

  const trimmed = String(rawAmount ?? '').trim();
  if (!trimmed) {
    if (required) {
      return {
        ok: false,
        error:
          locale === 'en'
            ? 'Please enter a whole-number price (e.g. 120 or 0).'
            : 'Bitte gib einen ganzzahligen Preis ein (z. B. 120 oder 0).',
      };
    }
    return { ok: true, price: '', currency };
  }

  if (!/^[0-9]+$/.test(trimmed)) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please enter the price as a whole number without decimals (e.g. 0 or 120).'
          : 'Bitte gib den Preis als ganze Zahl ohne Komma oder Punkt ein (z. B. 0 oder 120).',
    };
  }

  const num = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(num) || num < 0 || num > 99999) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please enter a valid price between 0 and 99,999.'
          : 'Bitte gib einen gültigen Preis zwischen 0 und 99.999 ein.',
    };
  }

  return { ok: true, price: formatBoardPrice(num, currency), currency };
}

export function parseStoredBoardPrice(price: string): { amount: string; currency: BoardCurrency } {
  const raw = String(price || '').trim();
  if (!raw) return { amount: '', currency: 'EUR' };

  const upper = raw.toUpperCase();
  let currency: BoardCurrency = 'EUR';
  if (raw.includes('£') || /\bGBP\b/.test(upper)) {
    currency = 'GBP';
  } else if (raw.includes('$') || /\bUSD\b/.test(upper)) {
    currency = 'USD';
  } else {
    for (const code of BOARD_CURRENCY_OPTIONS) {
      if (new RegExp(`\\b${code}\\b`).test(upper)) {
        currency = code;
        break;
      }
    }
  }

  const numMatch = raw.match(/\d+(?:[.,]\d{1,2})?/);
  const amount = numMatch ? numMatch[0].replace(',', '.') : '';
  return { amount, currency };
}

/**
 * Formatiert einen gespeicherten Preisstring für die Anzeige.
 * Enthält ein älterer D1-Eintrag nur eine nackte Zahl (z. B. `"90"`),
 * wird die Standardwährung `EUR` (`"90 €"`) ergänzt; vorhandene Währungen bleiben unverändert.
 */
export function formatStoredBoardPriceDisplay(price: string): string {
  const raw = String(price || '').trim();
  if (!raw) return '';
  if (/^\d+(?:[.,]\d{1,2})?$/.test(raw)) {
    const num = Number.parseFloat(raw.replace(',', '.'));
    if (Number.isFinite(num)) return formatBoardPrice(num, 'EUR');
  }
  return raw;
}

/**
 * Extrahiert einen sinnvollen Ganzzahl-Vorschlagspreis + Währung aus dem Event-Feld `preis`
 * (z. B. „185 £ Full Pass …“, „3.990 Ft“, „7 € (Mitglieder 5 €)“, „Kostenlos“, „8,50€“ → „9“ EUR).
 * Liefert `null` bei unbestimmten Angaben („Siehe Veranstalterseite“, „Spende“, leer).
 */
export function extractDefaultBoardPrice(
  rawPreis: unknown,
): { amount: string; currency: BoardCurrency } | null {
  const raw = String(rawPreis ?? '').trim();
  if (!raw) return null;

  // Datumsteile (z. B. „29.12.2026“ oder „ab 21.12.“) entfernen, damit keine Tage als Preis erkannt werden.
  const withoutDates = raw.replace(/\b\d{1,2}\.\d{1,2}\.(?:\d{2,4})?\b/g, ' ');

  if (/^(kostenlos|gratis|free|eintritt\s+frei)\b/i.test(withoutDates)) {
    return { amount: '0', currency: 'EUR' };
  }

  // Wenn gar keine Ziffer vorhanden ist (z. B. „Siehe Veranstalterseite“, „Spende“): leer lassen.
  if (!/\d/.test(withoutDates)) return null;

  // Währung erkennen (Standard EUR, falls nur € oder keine eindeutige Währung gefunden).
  let currency: BoardCurrency = 'EUR';
  const upper = withoutDates.toUpperCase();
  if (withoutDates.includes('£') || /\bGBP\b/.test(upper)) {
    currency = 'GBP';
  } else if (withoutDates.includes('$') || /\bUSD\b/.test(upper)) {
    currency = 'USD';
  } else if (/\bCHF\b/.test(upper) || /\bFR\./.test(upper)) {
    currency = 'CHF';
  } else if (/\bSEK\b/.test(upper)) {
    currency = 'SEK';
  } else if (/\bNOK\b/.test(upper)) {
    currency = 'NOK';
  } else if (/\bDKK\b/.test(upper)) {
    currency = 'DKK';
  } else if (/\bCZK\b/.test(upper) || /KČ/.test(upper)) {
    currency = 'CZK';
  } else if (/\bHUF\b/.test(upper) || /\bFT\b/.test(upper)) {
    currency = 'HUF';
  } else if (/\bPLN\b/.test(upper) || /ZŁ/.test(upper)) {
    currency = 'PLN';
  } else if (!withoutDates.includes('€') && !/\bEUR\b/.test(upper)) {
    return null;
  }

  // Erste sinnvolle Preis-Zahl extrahieren:
  // - Tausenderpunkt (z. B. 3.990 / 10.000)
  // - Dezimalzahl (z. B. 8,50 → gerundet auf ganze Zahl 9)
  // - Ganze Zahl (z. B. 145)
  const numMatch = withoutDates.match(/(?:^|[^\d])(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d{1,2})?)(?=[^\d]|$)/);
  if (!numMatch) return null;

  const token = numMatch[1];
  let numericValue: number;
  if (/^\d{1,3}(?:\.\d{3})+$/.test(token)) {
    numericValue = Number.parseInt(token.replace(/\./g, ''), 10);
  } else {
    numericValue = Math.round(Number(token.replace(',', '.')));
  }

  if (!Number.isFinite(numericValue) || numericValue < 0 || numericValue > 99999) {
    return null;
  }
  return { amount: String(numericValue), currency };
}

export const BOARD_SUMMARY_VARIANT_COUNT = 20;

export function normalizeBoardSummaryVariant(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isInteger(n) || n < 0 || n >= BOARD_SUMMARY_VARIANT_COUNT) return null;
  return n;
}

export interface BoardPostEditInput {
  boardType: BoardType;
  direction: BoardDirection;
  ticketKind: BoardTicketKind;
  role: BoardRole;
  level: string;
  pairupPurposes?: BoardPairupPurpose[];
  price: string;
  displayName: string;
  summaryVariant?: number | null;
}

export function validateNewBoardPost(
  raw: Record<string, unknown>,
): { ok: true; data: BoardPostInput } | { ok: false; error: string } {
  const locale = normalizeBoardLocale(raw.locale);
  const eventId = cleanText(raw.eventId, 120);
  if (!eventId || !/^[A-Za-z0-9_.:-]+$/.test(eventId)) {
    return {
      ok: false,
      error: locale === 'en' ? 'Missing or invalid event ID.' : 'Event-ID fehlt oder ist ungültig.',
    };
  }

  const eventTitle = cleanText(raw.eventTitle, 140) || eventId;
  const rawSlugPath = cleanText(raw.eventSlugPath, 240);
  const eventSlugPath = rawSlugPath.startsWith('/') ? rawSlugPath : '';
  const rawEndDate = cleanText(raw.eventEndDate, 20);
  const eventEndDate = DATE_RE.test(rawEndDate) ? rawEndDate : '';

  const boardTypeRaw = cleanText(raw.boardType, 16).toLowerCase();
  if (boardTypeRaw !== 'ticket' && boardTypeRaw !== 'pairup') {
    return {
      ok: false,
      error: locale === 'en' ? 'Invalid board category.' : 'Ungültiger Pinnwand-Typ.',
    };
  }
  const boardType: BoardType = boardTypeRaw;

  const directionRaw = cleanText(raw.direction, 16).toLowerCase();
  if (directionRaw !== 'offer' && directionRaw !== 'seek') {
    return {
      ok: false,
      error: locale === 'en' ? 'Please choose offer or request.' : 'Bitte wähle Angebot oder Gesuch.',
    };
  }
  const direction: BoardDirection = directionRaw;

  let ticketKind: BoardTicketKind = '';
  if (boardType === 'ticket') {
    const kinds = normalizeBoardTicketKinds(raw.ticketKinds ?? raw.ticketKind);
    if (kinds.length === 0) {
      return {
        ok: false,
        error: locale === 'en' ? 'Please choose a ticket type.' : 'Bitte wähle eine Ticket-Art.',
      };
    }
    if (direction === 'offer' && kinds.length > 1) {
      return {
        ok: false,
        error:
          locale === 'en'
            ? 'For an offer, please choose one specific ticket type.'
            : 'Bei einem Angebot wähle bitte genau eine konkrete Ticket-Art.',
      };
    }
    ticketKind = kinds.join(',') as BoardTicketKind;
  }

  const rawRole = cleanText(raw.role, 16).toLowerCase();
  let role: BoardRole;
  if (rawRole === 'leader' || rawRole === 'follower' || rawRole === 'any') {
    role = rawRole;
  } else {
    return {
      ok: false,
      error: locale === 'en' ? 'Please choose a role.' : 'Bitte wähle eine Rolle.',
    };
  }

  const rawLevel = cleanText(raw.level, 48);
  const level =
    boardType === 'pairup' && (WSDC_LEVELS as readonly string[]).includes(rawLevel) ? rawLevel : '';

  let price = '';
  if (boardType === 'ticket') {
    const parsedPrice = parseAndFormatBoardPrice(
      raw.priceAmount !== undefined ? raw.priceAmount : raw.price,
      raw.currency,
      locale,
      true,
    );
    if (!parsedPrice.ok) {
      return { ok: false, error: parsedPrice.error };
    }
    price = parsedPrice.price;
  }

  // Freitextfeld `note` ist bewusst entfernt (Datenschutz & DE/EN-Konsistenz).
  const note = '';

  const parsedName = validateBoardDisplayName(raw.displayName, locale);
  if (!parsedName.ok) {
    return { ok: false, error: parsedName.error };
  }
  const displayName = parsedName.value;

  const email = cleanText(raw.email, 160);
  const emailNormalized = normalizeBoardEmail(email);
  if (!EMAIL_RE.test(emailNormalized)) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please enter a valid email address.'
          : 'Bitte gib eine gültige E-Mail-Adresse an.',
    };
  }

  const rawPurposes = boardType === 'pairup' ? normalizeBoardPairupPurposes(raw.pairupPurposes) : [];
  const pairupPurposes: BoardPairupPurpose[] =
    boardType === 'pairup' ? (rawPurposes.length > 0 ? rawPurposes : ['registration']) : [];
  const summaryVariant = normalizeBoardSummaryVariant(raw.summaryVariant);

  return {
    ok: true,
    data: {
      eventId,
      eventTitle,
      eventSlugPath,
      eventEndDate,
      boardType,
      direction,
      ticketKind,
      role,
      level,
      pairupPurposes,
      price,
      note,
      displayName,
      summaryVariant,
      email,
      emailNormalized,
      locale,
    },
  };
}

export function validateEditBoardPost(
  raw: Record<string, unknown>,
): { ok: true; data: BoardPostEditInput } | { ok: false; error: string } {
  const locale = normalizeBoardLocale(raw.locale);
  const boardTypeRaw = cleanText(raw.boardType, 16).toLowerCase();
  if (boardTypeRaw !== 'ticket' && boardTypeRaw !== 'pairup') {
    return {
      ok: false,
      error: locale === 'en' ? 'Invalid board category.' : 'Ungültiger Pinnwand-Typ.',
    };
  }
  const boardType: BoardType = boardTypeRaw;

  const directionRaw = cleanText(raw.direction, 16).toLowerCase();
  if (directionRaw !== 'offer' && directionRaw !== 'seek') {
    return {
      ok: false,
      error: locale === 'en' ? 'Please choose offer or request.' : 'Bitte wähle Angebot oder Gesuch.',
    };
  }
  const direction: BoardDirection = directionRaw;

  let ticketKind: BoardTicketKind = '';
  if (boardType === 'ticket') {
    const kinds = normalizeBoardTicketKinds(raw.ticketKinds ?? raw.ticketKind);
    if (kinds.length === 0) {
      return {
        ok: false,
        error: locale === 'en' ? 'Please choose a ticket type.' : 'Bitte wähle eine Ticket-Art.',
      };
    }
    if (direction === 'offer' && kinds.length > 1) {
      return {
        ok: false,
        error:
          locale === 'en'
            ? 'For an offer, please choose one specific ticket type.'
            : 'Bei einem Angebot wähle bitte genau eine konkrete Ticket-Art.',
      };
    }
    ticketKind = kinds.join(',') as BoardTicketKind;
  }

  const rawRole = cleanText(raw.role, 16).toLowerCase();
  let role: BoardRole;
  if (rawRole === 'leader' || rawRole === 'follower' || rawRole === 'any') {
    role = rawRole;
  } else {
    return {
      ok: false,
      error: locale === 'en' ? 'Please choose a role.' : 'Bitte wähle eine Rolle.',
    };
  }

  const rawLevel = cleanText(raw.level, 48);
  const level =
    boardType === 'pairup' && (WSDC_LEVELS as readonly string[]).includes(rawLevel) ? rawLevel : '';

  let price = '';
  if (boardType === 'ticket') {
    const parsedPrice = parseAndFormatBoardPrice(
      raw.priceAmount !== undefined ? raw.priceAmount : raw.price,
      raw.currency,
      locale,
      true,
    );
    if (!parsedPrice.ok) {
      return { ok: false, error: parsedPrice.error };
    }
    price = parsedPrice.price;
  }

  const parsedName = validateBoardDisplayName(raw.displayName, locale);
  if (!parsedName.ok) {
    return { ok: false, error: parsedName.error };
  }
  const displayName = parsedName.value;

  const rawPurposes = boardType === 'pairup' ? normalizeBoardPairupPurposes(raw.pairupPurposes) : [];
  const pairupPurposes: BoardPairupPurpose[] =
    boardType === 'pairup' ? (rawPurposes.length > 0 ? rawPurposes : ['registration']) : [];
  const summaryVariant = normalizeBoardSummaryVariant(raw.summaryVariant);

  return {
    ok: true,
    data: { boardType, direction, ticketKind, role, level, pairupPurposes, price, displayName, summaryVariant },
  };
}

export function validateBoardMessage(
  raw: Record<string, unknown>,
): { ok: true; data: BoardMessageInput } | { ok: false; error: string } {
  const locale = normalizeBoardLocale(raw.locale);
  const postId = cleanText(raw.postId, 40);
  if (!/^bp_[0-9a-f]{16}$/.test(postId)) {
    return {
      ok: false,
      error: locale === 'en' ? 'Invalid board post.' : 'Ungültiger Pinnwand-Eintrag.',
    };
  }

  const senderName = cleanText(raw.senderName, 48);
  if (senderName.length < 2) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please enter your name (at least 2 characters).'
          : 'Bitte gib deinen Namen an (mind. 2 Zeichen).',
    };
  }

  const senderEmail = normalizeBoardEmail(cleanText(raw.senderEmail, 160));
  if (!EMAIL_RE.test(senderEmail)) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please enter a valid email address.'
          : 'Bitte gib eine gültige E-Mail-Adresse an.',
    };
  }

  const message = cleanText(raw.message, 900);
  if (message.length < 8) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please write a short message (at least 8 characters).'
          : 'Bitte schreibe eine kurze Nachricht (mind. 8 Zeichen).',
    };
  }

  return {
    ok: true,
    data: { postId, senderName, senderEmail, message, locale },
  };
}

export function formatBoardCountChipText(
  counts: BoardEventCounts,
  locale: BoardLocale,
): string {
  const parts: string[] = [];
  if (counts.tickets > 0) {
    const label =
      counts.tickets === 1
        ? 'Ticket'
        : 'Tickets';
    parts.push(`${counts.tickets} ${label}`);
  }
  if (counts.pairup > 0) {
    const label = locale === 'en' ? 'Pair Up' : 'Partner';
    parts.push(`${counts.pairup} ${label}`);
  }
  if (parts.length === 0) return '';
  return parts.join(' · ');
}

export function getBoardPostBadgeLabel(
  post: Pick<BoardPostPublic, 'boardType' | 'direction' | 'ticketKind' | 'role'>,
  locale: BoardLocale,
): string {
  const roleLabel =
    post.role === 'leader'
      ? 'Leader'
      : post.role === 'follower'
        ? 'Follower'
        : locale === 'en'
          ? 'Any role'
          : 'Egal';

  if (post.boardType === 'ticket') {
    if (post.ticketKind === 'couple_both') {
      if (post.direction === 'offer') {
        return locale === 'en'
          ? 'Couple pass offer · both spots'
          : 'Couple-Ticket Angebot · beide Plätze';
      }
      return locale === 'en'
        ? 'Couple pass request · both spots'
        : 'Couple-Ticket Gesuch · beide Plätze';
    }
    if (post.ticketKind === 'couple_part') {
      if (post.direction === 'offer') {
        return locale === 'en'
          ? `Couple pass offer · ${roleLabel}`
          : `Couple-Ticket Angebot · ${roleLabel}`;
      }
      return locale === 'en'
        ? `Couple pass request · ${roleLabel}`
        : `Couple-Ticket Gesuch · ${roleLabel}`;
    }
    if (post.direction === 'offer') {
      return locale === 'en'
        ? `Ticket offer · ${roleLabel}`
        : `Ticket-Angebot · ${roleLabel}`;
    }
    return locale === 'en'
      ? `Ticket request · ${roleLabel}`
      : `Ticket-Gesuch · ${roleLabel}`;
  }

  if (post.direction === 'offer') {
    return locale === 'en'
      ? `Offering as ${roleLabel}`
      : `Biete mich als ${roleLabel} an`;
  }
  return locale === 'en'
    ? `Looking for ${roleLabel}`
    : `Suche ${roleLabel}`;
}

/**
 * Je 20 WCS-freundliche Satzvorlagen pro Kategorie, Richtung und Sprache (160 insgesamt).
 * Single Source of Truth für Preact (`BoardLandingPage`) und das Event-Seiten-Embed (`boardEmbed.ts`).
 */
export const BOARD_SUMMARY_TEMPLATES: Record<
  BoardLocale,
  Record<BoardType, Record<BoardDirection, readonly string[]>>
> = {
  de: {
    ticket: {
      offer: [
        '{name} gibt {noun}{role}{price} ab.',
        '{name} lässt {noun}{role}{price} weiterziehen.',
        'Frisch aus dem Sugar Push: {name} bietet {noun}{role}{price} an.',
        '{name} hat {noun}{role}{price} übrig und freut sich auf Ablöse.',
        '{name} reicht {noun}{role}{price} an die nächste Tanzfläche weiter.',
        '{name} tauscht die eigenen Pläne und gibt {noun}{role}{price} frei.',
        'Gute Nachrichten: {name} verkauft {noun}{role}{price}.',
        '{name} hat {noun}{role}{price} abzugeben – wer springt ein?',
        '{name} macht Platz im Kalender und bietet {noun}{role}{price} an.',
        '{name} sucht ein neues Zuhause für {noun}{role}{price}.',
        '{name} lässt den Spot nicht verfallen: {noun}{role}{price} verfügbar.',
        'Gerade frei geworden: {name} bietet {noun}{role}{price} an.',
        '{name} hat noch {noun}{role}{price} im Angebot.',
        '{name} übergibt {noun}{role}{price} in gute Tanzschuhe.',
        'Kurzfristig frei: {name} gibt {noun}{role}{price} ab.',
        '{name} schickt {noun}{role}{price} zurück in den Slot.',
        'Wer zuerst schreibt, tanzt: {name} bietet {noun}{role}{price} an.',
        '{name} möchte {noun}{role}{price} weitergeben.',
        '{name} hat {noun}{role}{price} abzugeben – ab auf die Fläche damit!',
        'Aus dem eigenen Bestand: {name} bietet {noun}{role}{price} an.',
      ],
      seek: [
        '{name} sucht {noun}{role}{price}.',
        '{name} hält die Augen offen nach {noun}{role}{price}.',
        '{name} würde für {noun}{role}{price} glatt die Tanzschuhe polieren.',
        '{name} fahndet nach {noun}{role}{price} – Hinweise willkommen.',
        '{name} möchte auf die Fläche und sucht {noun}{role}{price}.',
        '{name} hofft noch auf {noun}{role}{price}.',
        '{name} hat die Tasche schon halb gepackt und sucht {noun}{role}{price}.',
        '{name} würde sich riesig über {noun}{role}{price} freuen.',
        '{name} hat noch Platz im Kalender für {noun}{role}{price}.',
        '{name} sucht dringend noch {noun}{role}{price}.',
        '{name} will nicht nur zuschauen und sucht {noun}{role}{price}.',
        '{name} hält im Slot Ausschau nach {noun}{role}{price}.',
        '{name} hat FOMO und sucht {noun}{role}{price}.',
        '{name} fragt in die Runde nach {noun}{role}{price}.',
        '{name} möchte noch mitmischen – gesucht wird {noun}{role}{price}.',
        '{name} sucht {noun}{role}{price} für ein unvergessliches Wochenende.',
        '{name} wartet auf einen Glückstreffer: {noun}{role}{price} gesucht.',
        '{name} hat die Musik schon im Ohr und sucht {noun}{role}{price}.',
        '{name} nimmt dir {noun}{role}{price} gerne ab.',
        '{name} ist bereit einzuspringen – gesucht: {noun}{role}{price}.',
      ],
    },
    pairup: {
      offer: [
        '{name} bietet sich als {role} an.',
        '{name} ist startklar als {role}.',
        '{name} hätte noch einen freien Slot als {role}.',
        '{name} scharrt schon mit den Tanzschuhen – verfügbar als {role}.',
        '{name} steht als {role} bereit für den nächsten Anchor.',
        '{name} bringt gute Laune mit und tanzt als {role}.',
        '{name} ist noch zu haben – als {role}.',
        '{name} freut sich über eine gemeinsame Anmeldung als {role}.',
        '{name} wartet mit geschnürten Schuhen als {role}.',
        '{name} hat Energie für viele Runden als {role}.',
        '{name} meldet sich einsatzbereit als {role}.',
        '{name} steht für die nächste Connection als {role} bereit.',
        '{name} hat noch Kapazität im Slot – als {role}.',
        '{name} würde gerne als {role} mit dir an den Start gehen.',
        '{name} ist flexibel, motiviert und verfügbar als {role}.',
        '{name} gibt den Takt (oder folgt ihm) als {role}.',
        '{name} wäre am Start als {role}.',
        '{name} bringt Zeit, Lust und Rollen-Power als {role} mit.',
        '{name} sucht jemanden, der noch eine:n {role} braucht.',
        '{name} sagt „Yes“ zur Tanzfläche – verfügbar als {role}.',
      ],
      seek: [
        '{name} sucht eine:n Partner:in ({role}).',
        '{name} sucht jemanden zum Swingen ({role}).',
        '{name} braucht noch Verstärkung am anderen Ende des Slots ({role}).',
        '{name} sucht eine:n {role} für gemeinsame Runden.',
        '{name} vermisst noch die passende Connection ({role}).',
        '{name} möchte nicht solo an den Start – gesucht: {role}.',
        '{name} braucht noch jemanden zum Anmelden ({role}).',
        '{name} sucht den perfekten Gegenpart ({role}).',
        '{name} hat die Tanzschuhe bereit, es fehlt nur noch: {role}.',
        '{name} sucht eine:n {role} für entspannte West-Coast-Swing-Runden.',
        '{name} hält Ausschau nach einer:m {role}.',
        '{name} findet: Zu zweit swingt es sich besser – gesucht: {role}.',
        '{name} möchte den Slot füllen und sucht: {role}.',
        '{name} sucht noch das fehlende Puzzleteil ({role}).',
        '{name} freut sich auf eine Nachricht von einer:m {role}.',
        '{name} sucht Verstärkung für die Fläche ({role}).',
        '{name} hätte gerne eine:n {role} an der Seite.',
        '{name} sucht jemanden, der die Rolle {role} übernimmt.',
        '{name} tanzt lieber im Duo – gesucht wird: {role}.',
        '{name} sucht eine:n motivierte:n {role} für dieses Event.',
      ],
    },
  },
  en: {
    ticket: {
      offer: [
        '{name} is offering {noun}{role}{price}.',
        '{name} is passing on {noun}{role}{price}.',
        '{name} has {noun}{role}{price} looking for a new dance home.',
        'Fresh off the slot: {name} is offering {noun}{role}{price}.',
        '{name} is letting go of {noun}{role}{price}.',
        'Change of plans – {name} is selling {noun}{role}{price}.',
        'Good news: {name} has {noun}{role}{price} available.',
        '{name} is handing off {noun}{role}{price} to the next dancer.',
        'Just opened up: {name} is offering {noun}{role}{price}.',
        '{name} doesn’t want this spot to go to waste: {noun}{role}{price}.',
        '{name} has {noun}{role}{price} up for grabs.',
        '{name} is clearing the calendar and offering {noun}{role}{price}.',
        '{name} is sending {noun}{role}{price} back onto the dance floor.',
        'Ready to transfer: {name} has {noun}{role}{price}.',
        '{name} would love to pass on {noun}{role}{price}.',
        'One less FOMO problem: {name} is offering {noun}{role}{price}.',
        '{name} is putting {noun}{role}{price} back into rotation.',
        'Up for adoption: {name} has {noun}{role}{price}.',
        '{name} is ready to part with {noun}{role}{price}.',
        'Grab your dance shoes – {name} is offering {noun}{role}{price}.',
      ],
      seek: [
        '{name} is looking for {noun}{role}{price}.',
        '{name} is on the hunt for {noun}{role}{price}.',
        '{name} has dance shoes ready and needs {noun}{role}{price}.',
        '{name} is hoping to snag {noun}{role}{price}.',
        '{name} wants in on the fun and is seeking {noun}{role}{price}.',
        '{name} has a bag half-packed and needs {noun}{role}{price}.',
        '{name} would be thrilled to take {noun}{role}{price}.',
        '{name} is keeping an eye out for {noun}{role}{price}.',
        '{name} still has room in the calendar for {noun}{role}{price}.',
        '{name} refuses to sit this one out and wants {noun}{role}{price}.',
        '{name} is fighting FOMO and looking for {noun}{role}{price}.',
        '{name} is asking around for {noun}{role}{price}.',
        '{name} is ready to step in for {noun}{role}{price}.',
        '{name} is crossing fingers for {noun}{role}{price}.',
        '{name} hears the music calling and needs {noun}{role}{price}.',
        '{name} is gladly taking {noun}{role}{price} off your hands.',
        '{name} wants to hit the floor – seeking {noun}{role}{price}.',
        '{name} is watching the slot for {noun}{role}{price}.',
        '{name} would love to adopt {noun}{role}{price}.',
        '{name} is just one message away from {noun}{role}{price}.',
      ],
    },
    pairup: {
      offer: [
        '{name} is available as {role}.',
        '{name} is ready to hit the floor as {role}.',
        '{name} has an open slot as {role}.',
        '{name} has dance shoes laced up and is free as {role}.',
        '{name} is ready to anchor up as {role}.',
        '{name} brings good vibes and dances as {role}.',
        '{name} is up for grabs as {role}.',
        '{name} would love to team up as {role}.',
        '{name} is warmed up and available as {role}.',
        '{name} has plenty of energy for social rounds as {role}.',
        '{name} is reporting for duty as {role}.',
        '{name} is ready for a smooth connection as {role}.',
        '{name} has room in the slot as {role}.',
        '{name} is happy to partner up as {role}.',
        '{name} is all set and ready to register as {role}.',
        '{name} is looking to fill someone’s partner spot as {role}.',
        '{name} is bringing groove and availability as {role}.',
        '{name} is in and ready as {role}.',
        '{name} says yes to the dance floor as {role}.',
        '{name} is open to pairing up as {role}.',
      ],
      seek: [
        '{name} is looking for {role}.',
        '{name} is looking for someone to swing with ({role}).',
        '{name} needs backup at the other end of the slot ({role}).',
        '{name} is searching for a {role} to team up with.',
        '{name} is missing the other half of the connection ({role}).',
        '{name} doesn’t want to register solo – seeking {role}.',
        '{name} needs a partner in crime ({role}).',
        '{name} is looking for the right counterpart ({role}).',
        '{name} has dance shoes ready – just missing {role}.',
        '{name} wants to partner up with a {role}.',
        '{name} is keeping an eye out for {role}.',
        '{name} thinks swinging is better in pairs – seeking {role}.',
        '{name} is trying to fill the slot and needs {role}.',
        '{name} is looking for the missing puzzle piece ({role}).',
        '{name} would love to hear from a {role}.',
        '{name} needs floor backup ({role}).',
        '{name} wants a {role} on the roster.',
        '{name} is searching for someone to dance {role}.',
        '{name} prefers dancing as a duo – looking for {role}.',
        '{name} is hoping to match with a {role} for this event.',
      ],
    },
  },
};

export function hashBoardSummaryIndex(seed: string, modulo: number): number {
  if (modulo <= 1) return 0;
  let h = 2166136261;
  const s = String(seed || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % modulo;
}

/**
 * Erzeugt eine freundliche, abwechslungsreiche 1-Satz-Kurzbeschreibung rein aus den strukturierten Feldern
 * (ohne Freitext, 100 % zweisprachig DE/EN, deterministisch über `post.id` gehasht).
 */
export function formatBoardPostSummary(
  post: Partial<Pick<BoardPostPublic, 'id' | 'summaryVariant' | 'pairupPurposes'>> &
    Pick<
      BoardPostPublic,
      'displayName' | 'boardType' | 'direction' | 'ticketKind' | 'role' | 'level' | 'price'
    >,
  locale: BoardLocale,
): string {
  const name = String(post.displayName || '').trim() || (locale === 'en' ? 'Someone' : 'Jemand');
  const price = formatStoredBoardPriceDisplay(post.price);
  const level = String(post.level || '').trim();
  const roleWord =
    post.role === 'leader'
      ? 'Leader'
      : post.role === 'follower'
        ? 'Follower'
        : locale === 'en'
          ? 'Switch / any role'
          : 'Switch / egal';

  const pool = BOARD_SUMMARY_TEMPLATES[locale][post.boardType][post.direction];
  const explicitIdx = normalizeBoardSummaryVariant(post.summaryVariant);
  const seed =
    String(post.id || '').trim() ||
    [post.displayName, post.boardType, post.direction, post.ticketKind, post.role, post.level, post.price].join('|');
  const idx = explicitIdx !== null && explicitIdx < pool.length ? explicitIdx : hashBoardSummaryIndex(seed, pool.length);
  const template = pool[idx] || pool[0];

  if (post.boardType === 'ticket') {
    const kinds = normalizeBoardTicketKinds(post.ticketKind);
    const kindKey = kinds.join(',');
    const isSoleCoupleBoth = kindKey === 'couple_both';
    const hasSpecificRole =
      !isSoleCoupleBoth && (post.role === 'leader' || post.role === 'follower');
    const pricePart = price
      ? post.direction === 'seek'
        ? locale === 'en'
          ? ` up to ${price}`
          : ` bis ${price}`
        : locale === 'en'
          ? ` for ${price}`
          : ` für ${price}`
      : '';
    const formatTicketItem = (k: BoardSingleTicketKind): string => {
      if (locale === 'en') {
        if (k === 'couple_both') return 'a full couple pass (both spots)';
        if (k === 'couple_part') return hasSpecificRole ? `1 ${roleWord} spot of a couple pass` : '1 spot of a couple pass';
        if (k === 'party') return hasSpecificRole ? `a ${roleWord} party pass` : 'a party pass';
        return hasSpecificRole ? `a ${roleWord} ticket` : 'a ticket';
      }
      if (k === 'couple_both') return 'ein komplettes Couple-Ticket (beide Plätze)';
      if (k === 'couple_part') return hasSpecificRole ? `1 ${roleWord}-Platz eines Couple-Tickets` : '1 Platz eines Couple-Tickets';
      if (k === 'party') return hasSpecificRole ? `1 ${roleWord} Party Pass` : '1 Party Pass';
      return hasSpecificRole ? `1 ${roleWord}-Ticket` : '1 Ticket';
    };
    const joinOr = (items: string[]): string => {
      if (items.length <= 1) return items[0] || '';
      if (items.length === 2) return locale === 'en' ? `${items[0]} or ${items[1]}` : `${items[0]} oder ${items[1]}`;
      return locale === 'en'
        ? `${items.slice(0, -1).join(', ')}, or ${items[items.length - 1]}`
        : `${items.slice(0, -1).join(', ')} oder ${items[items.length - 1]}`;
    };
    let noun: string;
    if (kinds.length === 0) {
      noun = formatTicketItem('single');
    } else if (kinds.length === 1) {
      noun = formatTicketItem(kinds[0]);
    } else if (kinds.length === 4) {
      noun =
        locale === 'en'
          ? hasSpecificRole
            ? `any matching ${roleWord} ticket (Full, Couple spot, Both spots, or Party Pass)`
            : 'any matching ticket (Full, Couple spot, Both spots, or Party Pass)'
          : hasSpecificRole
            ? `1 passendes ${roleWord}-Ticket (Full, Couple-Platz, beide Plätze oder Party Pass)`
            : '1 passendes Ticket (Full, Couple-Platz, beide Plätze oder Party Pass)';
    } else if (kindKey === 'couple_part,single,party') {
      noun =
        locale === 'en'
          ? hasSpecificRole
            ? `any matching ${roleWord} ticket (Full, Couple spot, or Party Pass)`
            : 'any matching ticket (Full, Couple spot, or Party Pass)'
          : hasSpecificRole
            ? `1 passendes ${roleWord}-Ticket (Full, Couple-Platz oder Party Pass)`
            : '1 passendes Ticket (Full, Couple-Platz oder Party Pass)';
    } else {
      const displayOrder: BoardSingleTicketKind[] = ['single', 'couple_part', 'couple_both', 'party'];
      const ordered = displayOrder.filter((k) => kinds.includes(k));
      noun = joinOr(ordered.map(formatTicketItem));
    }
    return template
      .replace(/\{name\}/g, name)
      .replace(/\{noun\}/g, noun)
      .replace(/\{role\}/g, '')
      .replace(/\{price\}/g, pricePart)
      .replace(/\{level\}/g, '');
  }

  const purposes = normalizeBoardPairupPurposes(post.pairupPurposes);
  const placeLevelOnStrictly = Boolean(level && purposes.includes('strictly'));
  const roleWithLevel = level && !placeLevelOnStrictly ? `${level} ${roleWord}` : roleWord;
  const rendered = template
    .replace(/\{name\}/g, name)
    .replace(/\{noun\}/g, '')
    .replace(/\{role\}/g, roleWithLevel)
    .replace(/\{price\}/g, '')
    .replace(/\{level\}/g, '');
  const rawPurposePhrase = formatBoardPairupPurposePhrase(post.pairupPurposes, locale);
  const purposePhrase =
    placeLevelOnStrictly && rawPurposePhrase
      ? rawPurposePhrase.replace(/\bStrictly\b/, `${level} Strictly`)
      : rawPurposePhrase;
  if (!purposePhrase) return rendered;
  return rendered.endsWith('.') ? `${rendered.slice(0, -1)} ${purposePhrase}.` : `${rendered} ${purposePhrase}`;
}

export interface BoardAvatarPalette {
  bg: string;
  accent: string;
  fg: string;
}

export const BOARD_AVATAR_PALETTES: readonly BoardAvatarPalette[] = [
  { bg: '#0f766e', accent: '#5eead4', fg: '#ffffff' }, // teal
  { bg: '#be185d', accent: '#f9a8d4', fg: '#ffffff' }, // rose/pink
  { bg: '#1e3a8a', accent: '#93c5fd', fg: '#ffffff' }, // indigo/navy
  { bg: '#7c2d12', accent: '#fdba74', fg: '#ffffff' }, // warm terracotta
  { bg: '#4c1d95', accent: '#c4b5fd', fg: '#ffffff' }, // violet
  { bg: '#065f46', accent: '#6ee7b7', fg: '#ffffff' }, // emerald
];

export type BoardAvatarPattern = 'dots' | 'waves' | 'slot' | 'stripes' | 'sparks';
export type BoardAvatarBadgeKind = 'ticket' | 'strictly' | 'hangout' | 'registration';

export function getBoardAvatarInitials(displayName: string): string {
  const cleaned = String(displayName || '')
    .trim()
    .replace(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ');
  if (!cleaned) return 'SW';
  const parts = cleaned.split(/[\s-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  const single = parts[0] || cleaned;
  return single.slice(0, 2).toUpperCase();
}

export function getBoardAvatarBadgeKind(
  post: Pick<BoardPostPublic, 'boardType' | 'pairupPurposes'>,
): BoardAvatarBadgeKind {
  if (post.boardType === 'ticket') return 'ticket';
  const purposes = normalizeBoardPairupPurposes(post.pairupPurposes);
  if (purposes.includes('strictly')) return 'strictly';
  if (purposes.includes('hangout')) return 'hangout';
  return 'registration';
}

const BOARD_AVATAR_PATTERNS: readonly BoardAvatarPattern[] = ['dots', 'waves', 'slot', 'stripes', 'sparks'];

function renderAvatarPatternSvg(pattern: BoardAvatarPattern, accent: string): string {
  switch (pattern) {
    case 'dots':
      return `<circle cx="9" cy="10" r="2.2" fill="${accent}" opacity="0.24"/><circle cx="31" cy="12" r="1.6" fill="${accent}" opacity="0.2"/><circle cx="11" cy="30" r="1.8" fill="${accent}" opacity="0.2"/>`;
    case 'waves':
      return `<path d="M-2 13Q8 8 18 13T42 13" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.22"/><path d="M-2 29Q8 24 18 29T42 29" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.18"/>`;
    case 'slot':
      return `<line x1="2" y1="30" x2="38" y2="30" stroke="${accent}" stroke-width="1.3" opacity="0.24"/><line x1="2" y1="10" x2="38" y2="10" stroke="${accent}" stroke-width="1.1" opacity="0.16"/>`;
    case 'stripes':
      return `<path d="M-4 16L16 -4M6 44L44 6M-4 32L32 -4" stroke="${accent}" stroke-width="1.8" opacity="0.16"/>`;
    case 'sparks':
      return `<path d="M9 7l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="${accent}" opacity="0.28"/><path d="M30 8l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z" fill="${accent}" opacity="0.22"/>`;
  }
}

function renderAvatarBadgeSvg(kind: BoardAvatarBadgeKind, bg: string): string {
  const badgeCircle = `<circle cx="32" cy="32" r="7.5" fill="#ffffff" stroke="${bg}" stroke-width="1.5"/>`;
  if (kind === 'ticket') {
    return `${badgeCircle}<path d="M27.8 30.2h8.4v1.3a.8.8 0 0 0 0 1.6v1.3h-8.4v-1.3a.8.8 0 0 0 0-1.6z" fill="${bg}"/>`;
  }
  if (kind === 'strictly') {
    return `${badgeCircle}<path d="M32 27.6l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z" fill="${bg}"/>`;
  }
  if (kind === 'hangout') {
    return `${badgeCircle}<path d="M33.6 28.2v5.1a1.5 1.5 0 1 1-1.1-1.45v-2.8l-2.4.7v4.1a1.5 1.5 0 1 1-1.1-1.45v-3.5l4.6-1.3z" fill="${bg}"/>`;
  }
  return `${badgeCircle}<path d="M29 32.3l2 2 4.2-4.4" fill="none" stroke="${bg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
}

/**
 * Erzeugt einen deterministischen, offline-fähigen Inline-SVG-Avatar mit einem
 * von 100 kuratierten, thematisch passenden Motiven, dezenter Hintergrund-Musterung
 * und Kontext-Eck-Badge.
 */
export function renderBoardAvatarSvg(
  post: Partial<
    Pick<
      BoardPostPublic,
      'id' | 'displayName' | 'boardType' | 'ticketKind' | 'pairupPurposes' | 'summaryVariant'
    >
  >,
): string {
  const seed = String(post.id || '').trim() || String(post.displayName || '').trim() || 'board';
  const palette = BOARD_AVATAR_PALETTES[hashBoardSummaryIndex(seed, BOARD_AVATAR_PALETTES.length)];
  const pattern = BOARD_AVATAR_PATTERNS[hashBoardSummaryIndex(`${seed}:pat`, BOARD_AVATAR_PATTERNS.length)];
  const clipId = `ba-${hashBoardSummaryIndex(`${seed}:clip`, 999999)}`;
  const poolKey = getBoardAvatarPool({
    boardType: post.boardType === 'ticket' ? 'ticket' : 'pairup',
    ticketKind: post.ticketKind,
    pairupPurposes: post.pairupPurposes,
  });
  const pool = BOARD_AVATAR_POOLS[poolKey];
  const variantSeed =
    typeof post.summaryVariant === 'number' && Number.isInteger(post.summaryVariant)
      ? `${seed}:m:${post.summaryVariant}`
      : `${seed}:m`;
  const motif = pool[hashBoardSummaryIndex(variantSeed, pool.length)] || pool[0];
  const motifSvg = motif.svg.replace(/\{\{A\}\}/g, palette.accent);
  const badgeKind = getBoardAvatarBadgeKind({
    boardType: post.boardType === 'ticket' ? 'ticket' : 'pairup',
    pairupPurposes: post.pairupPurposes,
  });

  return `<svg class="board-avatar-svg" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" focusable="false" data-avatar-motif="${motif.id}"><defs><clipPath id="${clipId}"><circle cx="20" cy="20" r="19"/></clipPath></defs><g clip-path="url(#${clipId})"><rect width="40" height="40" fill="${palette.bg}"/>${renderAvatarPatternSvg(pattern, palette.accent)}<g transform="translate(8.4 7.8) scale(0.95)" fill="none" stroke="${palette.fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" color="${palette.fg}">${motifSvg}</g></g>${renderAvatarBadgeSvg(badgeKind, palette.bg)}</svg>`;
}

export function buildBoardActionUrl(
  baseUrl: string,
  eventSlugPath: string,
  kind: 'confirm' | 'manage',
  rawToken: string,
  action?: BoardManageAction,
): string {
  const cleanBase = String(baseUrl || 'https://sugarpush.dance').replace(/\/+$/g, '');
  const cleanPath = eventSlugPath && eventSlugPath.startsWith('/') ? eventSlugPath : '/';
  const hashKey = kind === 'confirm' ? 'board-confirm' : 'board-manage';
  const suffix = kind === 'manage' && action ? `&do=${encodeURIComponent(action)}` : '';
  return `${cleanBase}${cleanPath}#${hashKey}=${encodeURIComponent(rawToken)}${suffix}`;
}

export interface BoardManageLinks {
  manageUrl: string;
  editUrl: string;
  doneUrl: string;
  keepUrl: string;
  deleteUrl: string;
}

export function buildBoardManageLinks(
  baseUrl: string,
  eventSlugPath: string,
  manageToken: string,
): BoardManageLinks {
  const editUrl = buildBoardActionUrl(baseUrl, eventSlugPath, 'manage', manageToken, 'edit');
  return {
    manageUrl: editUrl,
    editUrl,
    doneUrl: buildBoardActionUrl(baseUrl, eventSlugPath, 'manage', manageToken, 'done'),
    keepUrl: buildBoardActionUrl(baseUrl, eventSlugPath, 'manage', manageToken, 'keep'),
    deleteUrl: buildBoardActionUrl(baseUrl, eventSlugPath, 'manage', manageToken, 'delete'),
  };
}

export function buildBoardConfirmEmail(params: {
  locale: BoardLocale;
  mailLocale?: 'de' | 'en' | 'fr' | 'pl';
  displayName: string;
  eventTitle: string;
  badgeLabel: string;
  summary?: string;
  details?: readonly string[];
  confirmUrl: string;
}): { subject: string; text: string; html: string } {
  const { displayName, eventTitle, badgeLabel, confirmUrl } = params;
  const mailLocale = params.mailLocale ?? params.locale;
  const previewText = (params.summary || '').trim() || badgeLabel;
  const detailItems = (params.details || []).map((d) => String(d || '').trim()).filter(Boolean);
  if (mailLocale === 'fr') {
    return {
      subject: `Merci de confirmer votre annonce – ${eventTitle}`,
      text: [
        `Bonjour ${displayName},`,
        '',
        `vous avez créé une nouvelle annonce sur le tableau Sugar Push pour « ${eventTitle} » :`,
        '',
        previewText,
        ...(detailItems.length > 0 ? ['', 'Détails de votre annonce :', ...detailItems.map((item) => `• ${item}`)] : []),
        '',
        'Cliquez ici pour confirmer et publier immédiatement votre annonce :',
        confirmUrl,
        '',
        'Votre adresse e-mail reste totalement confidentielle.',
        'Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail.',
        '',
        '– sugarpush.dance',
      ].join('\n'),
      html: renderMailLayout({
        brandName: 'Sugar Push',
        accentColor: '#0d9488',
        lang: 'fr',
        bodyHtml: [
          renderMailParagraph(`Bonjour ${displayName},`),
          renderMailParagraph(
            `vous avez créé une nouvelle annonce sur le tableau Sugar Push pour « ${eventTitle} » :`,
          ),
          renderMailNoteBox(badgeLabel, previewText),
          ...(detailItems.length > 0 ? [renderMailBulletList(detailItems)] : []),
          renderMailButtonGroup(
            '',
            [{ label: 'Confirmer et publier l’annonce', url: confirmUrl, variant: 'primary' }],
            '#0d9488',
          ),
          renderMailParagraph('Votre adresse e-mail reste totalement confidentielle.', true),
          renderMailParagraph('Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail.', true),
        ].join(''),
        footerText: 'Sugar Push · sugarpush.dance',
      }),
    };
  }
  if (mailLocale === 'pl') {
    return {
      subject: `Potwierdź swoje ogłoszenie – ${eventTitle}`,
      text: [
        `Cześć ${displayName},`,
        '',
        `dodano nowe ogłoszenie na tablicy Sugar Push dla „${eventTitle}”:`,
        '',
        previewText,
        ...(detailItems.length > 0 ? ['', 'Szczegóły ogłoszenia:', ...detailItems.map((item) => `• ${item}`)] : []),
        '',
        'Kliknij tutaj, aby potwierdzić i od razu opublikować ogłoszenie:',
        confirmUrl,
        '',
        'Twój adres e-mail pozostaje całkowicie prywatny.',
        'Jeśli to nie Ty, po prostu zignoruj tę wiadomość.',
        '',
        '– sugarpush.dance',
      ].join('\n'),
      html: renderMailLayout({
        brandName: 'Sugar Push',
        accentColor: '#0d9488',
        lang: 'pl',
        bodyHtml: [
          renderMailParagraph(`Cześć ${displayName},`),
          renderMailParagraph(
            `dodano nowe ogłoszenie na tablicy Sugar Push dla „${eventTitle}”:`,
          ),
          renderMailNoteBox(badgeLabel, previewText),
          ...(detailItems.length > 0 ? [renderMailBulletList(detailItems)] : []),
          renderMailButtonGroup(
            '',
            [{ label: 'Potwierdź i opublikuj ogłoszenie', url: confirmUrl, variant: 'primary' }],
            '#0d9488',
          ),
          renderMailParagraph('Twój adres e-mail pozostaje całkowicie prywatny.', true),
          renderMailParagraph('Jeśli to nie Ty, po prostu zignoruj tę wiadomość.', true),
        ].join(''),
        footerText: 'Sugar Push · sugarpush.dance',
      }),
    };
  }
  if (mailLocale === 'de') {
    return {
      subject: `Bitte bestätige deinen Pinnwand-Eintrag – ${eventTitle}`,
      text: [
        `Hi ${displayName},`,
        '',
        `du hast einen neuen Eintrag auf der Sugar-Push-Pinnwand für „${eventTitle}“ erstellt:`,
        '',
        previewText,
        ...(detailItems.length > 0 ? ['', 'Details deines Eintrags:', ...detailItems.map((item) => `• ${item}`)] : []),
        '',
        'Klicke hier, um deinen Eintrag zu bestätigen und sofort sichtbar zu machen:',
        confirmUrl,
        '',
        'Deine E-Mail-Adresse bleibt dabei vollständig privat.',
        'Falls du das nicht warst, ignoriere diese Mail einfach.',
        '',
        '– sugarpush.dance',
      ].join('\n'),
      html: renderMailLayout({
        brandName: 'Sugar Push',
        accentColor: '#4f46e5',
        lang: 'de',
        bodyHtml: [
          renderMailParagraph(`Hi ${displayName},`),
          renderMailParagraph(
            `du hast einen neuen Eintrag auf der Sugar-Push-Pinnwand für „${eventTitle}“ erstellt:`,
          ),
          renderMailNoteBox(badgeLabel, previewText),
          ...(detailItems.length > 0 ? [renderMailBulletList(detailItems)] : []),
          renderMailButtonGroup(
            '',
            [{ label: 'Eintrag bestätigen & veröffentlichen', url: confirmUrl, variant: 'primary' }],
            '#4f46e5',
          ),
          renderMailParagraph('Deine E-Mail-Adresse bleibt dabei vollständig privat.', true),
          renderMailParagraph('Falls du das nicht warst, ignoriere diese Mail einfach.', true),
        ].join(''),
        footerText: 'Sugar Push · sugarpush.dance',
      }),
    };
  }
  return {
    subject: `Please confirm your board post – ${eventTitle}`,
    text: [
      `Hi ${displayName},`,
      '',
      `you submitted a new post to the Sugar Push board for "${eventTitle}":`,
      '',
      previewText,
      ...(detailItems.length > 0 ? ['', 'Post details:', ...detailItems.map((item) => `• ${item}`)] : []),
      '',
      'Click here to confirm and publish your post right away:',
      confirmUrl,
      '',
      'Your email address stays completely private.',
      'If this was not you, simply ignore this email.',
      '',
      '– sugarpush.dance',
    ].join('\n'),
    html: renderMailLayout({
      brandName: 'Sugar Push',
      accentColor: '#4f46e5',
      lang: 'en',
      bodyHtml: [
        renderMailParagraph(`Hi ${displayName},`),
        renderMailParagraph(
          `you submitted a new post to the Sugar Push board for "${eventTitle}":`,
        ),
        renderMailNoteBox(badgeLabel, previewText),
        ...(detailItems.length > 0 ? [renderMailBulletList(detailItems)] : []),
        renderMailButtonGroup(
          '',
          [{ label: 'Confirm & publish post', url: confirmUrl, variant: 'primary' }],
          '#4f46e5',
        ),
        renderMailParagraph('Your email address stays completely private.', true),
        renderMailParagraph('If this was not you, simply ignore this email.', true),
      ].join(''),
      footerText: 'Sugar Push · sugarpush.dance',
    }),
  };
}

export function buildBoardPostEmailDetails(
  post: {
    displayName: string;
    boardType: BoardType;
    direction: BoardDirection;
    ticketKind: BoardTicketKind;
    role: BoardRole;
    level?: string;
    pairupPurposes?: readonly BoardPairupPurpose[];
    price?: string;
  },
  locale: BoardLocale,
): string[] {
  const isDe = locale === 'de';
  const roleLabel =
    post.role === 'leader'
      ? 'Leader'
      : post.role === 'follower'
        ? 'Follower'
        : isDe
          ? 'Switch / Egal'
          : 'Switch / Any';
  const details: string[] = [
    `${isDe ? 'Anzeigename' : 'Alias'}: ${post.displayName}`,
    `${isDe ? 'Kategorie' : 'Category'}: ${
      post.boardType === 'ticket'
        ? `Ticket (${post.direction === 'offer' ? (isDe ? 'Angebot' : 'Offer') : isDe ? 'Gesuch' : 'Request'})`
        : `${isDe ? 'Partner:in' : 'Partner'} (${post.direction === 'offer' ? (isDe ? 'Angebot' : 'Offer') : isDe ? 'Gesuch' : 'Request'})`
    }`,
    `${
      post.direction === 'offer'
        ? isDe
          ? 'Biete Rolle'
          : 'Offer role'
        : isDe
          ? 'Suche Rolle'
          : 'Seek role'
    }: ${roleLabel}`,
  ];
  if (post.boardType === 'ticket') {
    const ticketLabels = normalizeBoardTicketKinds(post.ticketKind).map((k) =>
      k === 'couple_part'
        ? isDe
          ? 'Couple-Ticket (1 Teil frei)'
          : 'Couple pass (1 spot free)'
        : k === 'couple_both'
          ? isDe
            ? 'Couple-Ticket (beide Plätze)'
            : 'Couple pass (both spots)'
          : k === 'single'
            ? isDe
              ? 'Einzelticket / Full Pass'
              : 'Single / Full Pass'
            : 'Party Pass',
    );
    if (ticketLabels.length > 0) {
      details.push(`${isDe ? 'Ticket-Art' : 'Ticket type'}: ${ticketLabels.join(', ')}`);
    }
    const formattedPrice = formatStoredBoardPriceDisplay(post.price ?? '');
    if (formattedPrice) {
      details.push(
        `${post.direction === 'seek' ? (isDe ? 'Max. Budget' : 'Max budget') : isDe ? 'Preis' : 'Price'}: ${formattedPrice}`,
      );
    }
  } else {
    details.push(
      `${isDe ? 'WSDC-Level' : 'WSDC level'}: ${post.level || (isDe ? 'Keine Angabe' : 'Not specified')}`,
    );
    const purposes = normalizeBoardPairupPurposes(post.pairupPurposes);
    if (purposes.length > 0) {
      details.push(
        `${isDe ? 'Zweck' : 'Purpose'}: ${purposes.map((p) => formatBoardPairupPurposeLabel(p, locale)).join(', ')}`,
      );
    }
  }
  return details;
}

export interface BoardManageEmailMatch {
  summary: string;
  /** Kompakte Badges, die erklären, warum der Eintrag gematcht hat (z. B. Zweck / Ticket-Art / Level-Hinweis). */
  badges?: readonly string[];
  /** Direktlink, um nur zum Eintrag zu springen (`#board-post=<id>`). */
  viewUrl?: string;
  /** Direktlink, um direkt das Nachrichtenfenster zu öffnen (`#board-reply=<id>`). */
  replyUrl?: string;
}

function renderManageEmailMatchHtml(
  items: readonly BoardManageEmailMatch[],
  locale: BoardLocale,
): string {
  const viewLabel = locale === 'de' ? 'Zum Eintrag' : 'View post';
  const replyLabel = locale === 'de' ? 'Nachricht schreiben' : 'Send message';
  const rows = items
    .map((m) => {
      const badgeHtml =
        m.badges && m.badges.length > 0
          ? `<div style="margin-bottom:4px;">${m.badges
              .map(
                (b) =>
                  `<span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#eef2ff;color:#3730a3;font-size:11px;font-weight:600;margin-right:6px;margin-bottom:3px;">${escapeHtml(b)}</span>`,
              )
              .join('')}</div>`
          : '';
      const links: string[] = [];
      if (m.viewUrl) {
        links.push(
          `<a href="${safeMailHref(m.viewUrl)}" style="color:#4f46e5;text-decoration:underline;font-weight:600;margin-right:12px;">${escapeHtml(viewLabel)}</a>`,
        );
      }
      if (m.replyUrl) {
        links.push(
          `<a href="${safeMailHref(m.replyUrl)}" style="color:#4f46e5;text-decoration:underline;font-weight:600;">${escapeHtml(replyLabel)}</a>`,
        );
      }
      return `<li style="margin:0 0 12px 0;line-height:1.45;">${badgeHtml}${escapeHtml(m.summary)}${
        links.length > 0 ? `<div style="margin-top:4px;font-size:13px;">${links.join('')}</div>` : ''
      }</li>`;
    })
    .join('');
  return `<ul style="margin:8px 0 16px 0;padding-left:20px;color:#1f2937;font-size:14px;">${rows}</ul>`;
}

export function buildBoardManageEmail(params: {
  locale: BoardLocale;
  displayName: string;
  eventTitle: string;
  badgeLabel: string;
  summary?: string;
  details?: readonly string[];
  manageUrl: string;
  manageLinks?: BoardManageLinks;
  matches?: readonly BoardManageEmailMatch[];
  boardUrl?: string;
}): { subject: string; text: string; html: string } {
  const { locale, displayName, eventTitle, badgeLabel, manageUrl, manageLinks, boardUrl } = params;
  const previewText = (params.summary || '').trim();
  const detailItems = (params.details || []).map((d) => String(d || '').trim()).filter(Boolean);
  const matchItems: BoardManageEmailMatch[] = (params.matches || [])
    .map((m) => ({
      summary: String(m?.summary || '').trim(),
      badges: (m?.badges || []).map((b) => String(b || '').trim()).filter(Boolean),
      viewUrl: m?.viewUrl ? String(m.viewUrl).trim() : undefined,
      replyUrl: m?.replyUrl ? String(m.replyUrl).trim() : undefined,
    }))
    .filter((m) => Boolean(m.summary))
    .slice(0, BOARD_LIVE_MATCH_MAX_RESULTS);
  const hasMatches = matchItems.length > 0;
  const hasRichMatchLayout = matchItems.some((m) => Boolean(m.viewUrl || m.replyUrl || (m.badges && m.badges.length > 0)));
  if (locale === 'de') {
    const actions = manageLinks
      ? [
          { label: 'Als vergeben / erledigt markieren', url: manageLinks.doneUrl, variant: 'primary' as const },
          { label: 'Eintrag bearbeiten', url: manageLinks.editUrl || manageUrl, variant: 'secondary' as const },
          { label: 'Endgültig löschen', url: manageLinks.deleteUrl, variant: 'danger' as const },
        ]
      : [{ label: 'Eintrag bearbeiten', url: manageUrl, variant: 'primary' as const }];
    const matchIntroDe =
      matchItems.length === 1
        ? 'Gute Nachricht: Zu deinem Eintrag passt schon 1 bestehender Eintrag auf der Pinnwand:'
        : `Gute Nachricht: Zu deinem Eintrag passen schon ${matchItems.length} bestehende Einträge auf der Pinnwand:`;
    const matchTextDe = matchItems.flatMap((m) => [
      `• ${m.summary}`,
      ...(m.badges && m.badges.length > 0 ? [`  Match-Kriterien: ${m.badges.join(' · ')}`] : []),
      ...(m.viewUrl ? [`  Zum Eintrag: ${m.viewUrl}`] : []),
      ...(m.replyUrl ? [`  Nachricht schreiben: ${m.replyUrl}`] : []),
    ]);
    return {
      subject: `Dein Pinnwand-Eintrag ist live – ${eventTitle}`,
      text: [
        `Hi ${displayName},`,
        '',
        `dein Eintrag (${badgeLabel}) für „${eventTitle}“ ist jetzt auf sugarpush.dance sichtbar.`,
        ...(previewText ? ['', previewText] : []),
        ...(detailItems.length > 0 ? ['', 'Details deines Eintrags:', ...detailItems.map((item) => `• ${item}`)] : []),
        ...(hasMatches
          ? [
              '',
              matchIntroDe,
              ...matchTextDe,
              ...(boardUrl ? [`Zur Event-Pinnwand: ${boardUrl}`] : []),
            ]
          : []),
        '',
        ...(manageLinks
          ? [
              'Speichere dir diese persönlichen Links, um deinen Eintrag jederzeit zu verwalten:',
              `• Als vergeben / erledigt markieren: ${manageLinks.doneUrl}`,
              `• Eintrag bearbeiten: ${manageLinks.editUrl || manageUrl}`,
              `• Endgültig löschen: ${manageLinks.deleteUrl}`,
            ]
          : [
              'Speichere dir diesen persönlichen Link, um deinen Eintrag jederzeit zu bearbeiten oder zu löschen:',
              manageUrl,
            ]),
        '',
        'Wichtig bei Ticketweitergabe: Zahlung und Namensänderung laufen privat direkt mit der anderen Person bzw. dem Veranstalter.',
        '',
        '– sugarpush.dance',
      ].join('\n'),
      html: renderMailLayout({
        brandName: 'Sugar Push',
        accentColor: '#4f46e5',
        lang: 'de',
        bodyHtml: [
          renderMailParagraph(`Hi ${displayName},`),
          renderMailParagraph(
            `dein Eintrag (${badgeLabel}) für „${eventTitle}“ ist jetzt auf sugarpush.dance sichtbar.`,
          ),
          ...(previewText ? [renderMailNoteBox(badgeLabel, previewText)] : []),
          ...(detailItems.length > 0 ? [renderMailBulletList(detailItems)] : []),
          ...(hasMatches
            ? [
                renderMailParagraph(matchIntroDe),
                hasRichMatchLayout
                  ? renderManageEmailMatchHtml(matchItems, 'de')
                  : renderMailBulletList(matchItems.map((m) => m.summary)),
                ...(boardUrl
                  ? [
                      renderMailButtonGroup(
                        '',
                        [{ label: 'Alle Einträge auf der Pinnwand ansehen', url: boardUrl, variant: 'secondary' as const }],
                        '#4f46e5',
                      ),
                    ]
                  : []),
              ]
            : []),
          renderMailButtonGroup(
            'Speichere dir diese Mail, um deinen Eintrag jederzeit zu verwalten:',
            actions,
            '#4f46e5',
          ),
          renderMailParagraph(
            'Wichtig bei Ticketweitergabe: Zahlung und Namensänderung laufen privat direkt mit der anderen Person bzw. dem Veranstalter.',
            true,
          ),
        ].join(''),
        footerText: 'Sugar Push · sugarpush.dance',
      }),
    };
  }
  const actionsEn = manageLinks
    ? [
        { label: 'Mark as taken / done', url: manageLinks.doneUrl, variant: 'primary' as const },
        { label: 'Edit post', url: manageLinks.editUrl || manageUrl, variant: 'secondary' as const },
        { label: 'Delete permanently', url: manageLinks.deleteUrl, variant: 'danger' as const },
      ]
    : [{ label: 'Edit post', url: manageUrl, variant: 'primary' as const }];
  const matchIntroEn =
    matchItems.length === 1
      ? 'Good news: 1 existing post on the board already matches yours:'
      : `Good news: ${matchItems.length} existing posts on the board already match yours:`;
  const matchTextEn = matchItems.flatMap((m) => [
    `• ${m.summary}`,
    ...(m.badges && m.badges.length > 0 ? [`  Matched on: ${m.badges.join(' · ')}`] : []),
    ...(m.viewUrl ? [`  View post: ${m.viewUrl}`] : []),
    ...(m.replyUrl ? [`  Send message: ${m.replyUrl}`] : []),
  ]);
  return {
    subject: `Your board post is live – ${eventTitle}`,
    text: [
      `Hi ${displayName},`,
      '',
      `your post (${badgeLabel}) for "${eventTitle}" is now live on sugarpush.dance.`,
      ...(previewText ? ['', previewText] : []),
      ...(detailItems.length > 0 ? ['', 'Post details:', ...detailItems.map((item) => `• ${item}`)] : []),
      ...(hasMatches
        ? [
            '',
            matchIntroEn,
            ...matchTextEn,
            ...(boardUrl ? [`Open event board: ${boardUrl}`] : []),
          ]
        : []),
      '',
      ...(manageLinks
        ? [
            'Keep these personal links to manage your post anytime:',
            `• Mark as taken / done: ${manageLinks.doneUrl}`,
            `• Edit post: ${manageLinks.editUrl || manageUrl}`,
            `• Delete permanently: ${manageLinks.deleteUrl}`,
          ]
        : [
            'Keep this personal link to edit or permanently delete your post anytime:',
            manageUrl,
          ]),
      '',
      'Ticket reminder: payment and name transfer always happen privately outside the platform.',
      '',
      '– sugarpush.dance',
    ].join('\n'),
    html: renderMailLayout({
      brandName: 'Sugar Push',
      accentColor: '#4f46e5',
      lang: 'en',
      bodyHtml: [
        renderMailParagraph(`Hi ${displayName},`),
        renderMailParagraph(
          `your post (${badgeLabel}) for "${eventTitle}" is now live on sugarpush.dance.`,
        ),
        ...(previewText ? [renderMailNoteBox(badgeLabel, previewText)] : []),
        ...(detailItems.length > 0 ? [renderMailBulletList(detailItems)] : []),
        ...(hasMatches
          ? [
              renderMailParagraph(matchIntroEn),
              hasRichMatchLayout
                ? renderManageEmailMatchHtml(matchItems, 'en')
                : renderMailBulletList(matchItems.map((m) => m.summary)),
              ...(boardUrl
                ? [
                    renderMailButtonGroup(
                      '',
                      [{ label: 'View all posts on the board', url: boardUrl, variant: 'secondary' as const }],
                      '#4f46e5',
                    ),
                  ]
                : []),
            ]
          : []),
        renderMailButtonGroup(
          'Keep this email to manage your post anytime:',
          actionsEn,
          '#4f46e5',
        ),
        renderMailParagraph(
          'Ticket reminder: payment and name transfer always happen privately outside the platform.',
          true,
        ),
      ].join(''),
      footerText: 'Sugar Push · sugarpush.dance',
    }),
  };
}

/** Ab dieser Anzahl erfolgreich zugestellter Anfragen erhält die Ersteller:in einen dezenten Erledigt-Hinweis in der Weiterleitungs-Mail. */
export const BOARD_MESSAGE_NUDGE_THRESHOLD = 3;

export function buildBoardMessageEmail(params: {
  locale: BoardLocale;
  posterName: string;
  eventTitle: string;
  badgeLabel: string;
  senderName: string;
  senderEmail: string;
  message: string;
  isTicket: boolean;
  manageLinks?: BoardManageLinks;
  messageCount?: number;
}): { subject: string; text: string; html: string } {
  const {
    locale,
    posterName,
    eventTitle,
    badgeLabel,
    senderName,
    senderEmail,
    message,
    isTicket,
    manageLinks,
    messageCount,
  } = params;
  const nudgeCount =
    typeof messageCount === 'number' && Number.isFinite(messageCount) && messageCount >= BOARD_MESSAGE_NUDGE_THRESHOLD
      ? Math.floor(messageCount)
      : 0;
  if (locale === 'de') {
    const nudgeText = nudgeCount
      ? `Du hast schon ${nudgeCount} Anfragen zu diesem Eintrag erhalten. Falls es geklappt hat oder du genug Antworten hast, markiere ihn gern mit einem Klick als erledigt – dann bekommst du keine weiteren Nachrichten mehr.`
      : '';
    return {
      subject: `Neue Nachricht zu deinem Pinnwand-Eintrag – ${eventTitle}`,
      text: [
        `Hi ${posterName},`,
        '',
        `${senderName} hat auf deinen Eintrag (${badgeLabel}) für „${eventTitle}“ geantwortet:`,
        '',
        message,
        '',
        `Du kannst direkt auf diese Mail antworten (${senderEmail}).`,
        '',
        ...(nudgeText ? [nudgeText, ''] : []),
        ...(manageLinks
          ? [
              'Deinen Eintrag direkt verwalten:',
              `• Als vergeben / erledigt markieren: ${manageLinks.doneUrl}`,
              `• Eintrag bearbeiten: ${manageLinks.editUrl || manageLinks.manageUrl}`,
              `• Endgültig löschen: ${manageLinks.deleteUrl}`,
            ]
          : [
              'Schon vergeben oder genug Anfragen? Suche in deinem Postfach nach „Dein Pinnwand-Eintrag ist live“, um den Eintrag zu schließen.',
            ]),
        ...(isTicket
          ? [
              '',
              'Hinweis: Prüfe Zahlungsweg & Namensänderung immer direkt beim Veranstalter. Max. Originalpreis. Keine Haftung / kein Treuhandservice über sugarpush.dance.',
            ]
          : []),
        '',
        '– sugarpush.dance',
      ].join('\n'),
      html: renderMailLayout({
        brandName: 'Sugar Push',
        accentColor: '#4f46e5',
        lang: 'de',
        bodyHtml: [
          renderMailParagraph(`Hi ${posterName},`),
          renderMailParagraph(
            `${senderName} hat auf deinen Eintrag (${badgeLabel}) für „${eventTitle}“ geantwortet:`,
          ),
          renderMailNoteBox(`${senderName} (${senderEmail})`, message),
          renderMailParagraph(`Du kannst direkt auf diese Mail antworten (${senderEmail}).`),
          ...(nudgeText ? [renderMailParagraph(nudgeText)] : []),
          ...(manageLinks
            ? [
                renderMailButtonGroup(
                  'Deinen Eintrag direkt verwalten:',
                  [
                    { label: 'Als vergeben / erledigt markieren', url: manageLinks.doneUrl, variant: 'primary' },
                    { label: 'Eintrag bearbeiten', url: manageLinks.editUrl || manageLinks.manageUrl, variant: 'secondary' },
                    { label: 'Endgültig löschen', url: manageLinks.deleteUrl, variant: 'danger' },
                  ],
                  '#4f46e5',
                ),
              ]
            : [
                renderMailParagraph(
                  'Schon vergeben oder genug Anfragen? Suche in deinem Postfach nach „Dein Pinnwand-Eintrag ist live“, um den Eintrag zu schließen.',
                  true,
                ),
              ]),
          ...(isTicket
            ? [
                renderMailParagraph(
                  'Hinweis: Prüfe Zahlungsweg & Namensänderung immer direkt beim Veranstalter. Max. Originalpreis. Keine Haftung / kein Treuhandservice über sugarpush.dance.',
                  true,
                ),
              ]
            : []),
        ].join(''),
        footerText: 'Sugar Push · sugarpush.dance',
      }),
    };
  }
  const nudgeText = nudgeCount
    ? `You've already received ${nudgeCount} inquiries for this post. If it worked out or you have enough replies, feel free to mark it as done in one click so you won't receive further messages.`
    : '';
  return {
    subject: `New reply to your board post – ${eventTitle}`,
    text: [
      `Hi ${posterName},`,
      '',
      `${senderName} replied to your post (${badgeLabel}) for "${eventTitle}":`,
      '',
      message,
      '',
      `Simply reply to this email to answer directly (${senderEmail}).`,
      '',
      ...(nudgeText ? [nudgeText, ''] : []),
      ...(manageLinks
        ? [
            'Manage your post directly:',
            `• Mark as taken / done: ${manageLinks.doneUrl}`,
            `• Edit post: ${manageLinks.editUrl || manageLinks.manageUrl}`,
            `• Delete permanently: ${manageLinks.deleteUrl}`,
          ]
        : [
            'Already taken or enough inquiries? Search your inbox for "Your board post is live" to close your post.',
          ]),
      ...(isTicket
        ? [
            '',
            'Safety reminder: verify payment and name transfer directly with the organizer. Max. face value. sugarpush.dance handles no payments and assumes no liability.',
          ]
        : []),
      '',
      '– sugarpush.dance',
    ].join('\n'),
    html: renderMailLayout({
      brandName: 'Sugar Push',
      accentColor: '#4f46e5',
      lang: 'en',
      bodyHtml: [
        renderMailParagraph(`Hi ${posterName},`),
        renderMailParagraph(
          `${senderName} replied to your post (${badgeLabel}) for "${eventTitle}":`,
        ),
        renderMailNoteBox(`${senderName} (${senderEmail})`, message),
        renderMailParagraph(`Simply reply to this email to answer directly (${senderEmail}).`),
        ...(nudgeText ? [renderMailParagraph(nudgeText)] : []),
        ...(manageLinks
          ? [
              renderMailButtonGroup(
                'Manage your post directly:',
                [
                  { label: 'Mark as taken / done', url: manageLinks.doneUrl, variant: 'primary' },
                  { label: 'Edit post', url: manageLinks.editUrl || manageLinks.manageUrl, variant: 'secondary' },
                  { label: 'Delete permanently', url: manageLinks.deleteUrl, variant: 'danger' },
                ],
                '#4f46e5',
              ),
            ]
          : [
              renderMailParagraph(
                'Already taken or enough inquiries? Search your inbox for "Your board post is live" to close your post.',
                true,
              ),
            ]),
        ...(isTicket
          ? [
              renderMailParagraph(
                'Safety reminder: verify payment and name transfer directly with the organizer. Max. face value. sugarpush.dance handles no payments and assumes no liability.',
                true,
              ),
            ]
          : []),
      ].join(''),
      footerText: 'Sugar Push · sugarpush.dance',
    }),
  };
}

export function buildBoardExpiredEmail(params: {
  locale: BoardLocale;
  displayName: string;
  eventTitle: string;
  badgeLabel: string;
  eventBoardUrl: string;
  ttlDays?: number;
}): { subject: string; text: string; html: string } {
  const { locale, displayName, eventTitle, badgeLabel, eventBoardUrl } = params;
  const ttlDays =
    Number.isFinite(params.ttlDays) && (params.ttlDays as number) >= 1
      ? Math.round(params.ttlDays as number)
      : 30;

  if (locale === 'de') {
    return {
      subject: `Dein Pinnwand-Eintrag wurde nach ${ttlDays} Tagen automatisch gelöscht – ${eventTitle}`,
      text: [
        `Hi ${displayName},`,
        '',
        `dein Pinnwand-Eintrag (${badgeLabel}) für „${eventTitle}“ ist jetzt seit ${ttlDays} Tagen online und hatte kein festes Enddatum.`,
        '',
        `Aus Datenschutzgründen speichern wir Pinnwand-Einträge ohne festes Enddatum maximal ${ttlDays} Tage lang – so müssen wir deine E-Mail-Adresse nicht dauerhaft aufbewahren. Deshalb haben wir deinen Eintrag und deine E-Mail-Adresse soeben automatisch und endgültig gelöscht.`,
        '',
        'Du suchst weiterhin? Dann kannst du jederzeit in wenigen Sekunden einen neuen Eintrag erstellen:',
        eventBoardUrl,
        '',
        'Vielen Dank, dass du die Community-Pinnwand genutzt hast!',
        '',
        '– sugarpush.dance',
      ].join('\n'),
      html: renderMailLayout({
        brandName: 'Sugar Push',
        accentColor: '#4f46e5',
        lang: 'de',
        bodyHtml: [
          renderMailParagraph(`Hi ${displayName},`),
          renderMailParagraph(
            `dein Pinnwand-Eintrag (${badgeLabel}) für „${eventTitle}“ ist jetzt seit ${ttlDays} Tagen online und hatte kein festes Enddatum.`,
          ),
          renderMailNoteBox(
            'Datenschutz-Hinweis',
            `Wir speichern Pinnwand-Einträge ohne festes Enddatum maximal ${ttlDays} Tage lang – so müssen wir deine E-Mail-Adresse nicht dauerhaft aufbewahren. Deshalb haben wir deinen Eintrag und deine E-Mail-Adresse soeben automatisch und endgültig gelöscht.`,
          ),
          renderMailButtonGroup(
            'Du suchst weiterhin? Dann kannst du jederzeit in wenigen Sekunden einen neuen Eintrag erstellen:',
            [{ label: 'Neuen Eintrag erstellen', url: eventBoardUrl, variant: 'primary' }],
            '#4f46e5',
          ),
          renderMailParagraph('Vielen Dank, dass du die Community-Pinnwand genutzt hast!', true),
        ].join(''),
        footerText: 'Sugar Push · sugarpush.dance',
      }),
    };
  }

  return {
    subject: `Your board post was automatically deleted after ${ttlDays} days – ${eventTitle}`,
    text: [
      `Hi ${displayName},`,
      '',
      `your board post (${badgeLabel}) for "${eventTitle}" has now been live for ${ttlDays} days without a fixed end date.`,
      '',
      `For privacy reasons, we keep board posts without a fixed end date for a maximum of ${ttlDays} days so we don't have to store your email address permanently. We have therefore automatically and permanently deleted your post along with your email address.`,
      '',
      'Still looking? You can create a fresh post in just a few seconds anytime:',
      eventBoardUrl,
      '',
      'Thanks for using the community board!',
      '',
      '– sugarpush.dance',
    ].join('\n'),
    html: renderMailLayout({
      brandName: 'Sugar Push',
      accentColor: '#4f46e5',
      lang: 'en',
      bodyHtml: [
        renderMailParagraph(`Hi ${displayName},`),
        renderMailParagraph(
          `your board post (${badgeLabel}) for "${eventTitle}" has now been live for ${ttlDays} days without a fixed end date.`,
        ),
        renderMailNoteBox(
          'Privacy notice',
          `We keep board posts without a fixed end date for a maximum of ${ttlDays} days so we don't have to store your email address permanently. We have therefore automatically and permanently deleted your post along with your email address.`,
        ),
        renderMailButtonGroup(
          'Still looking? You can create a fresh post in just a few seconds anytime:',
          [{ label: 'Create a new post', url: eventBoardUrl, variant: 'primary' }],
          '#4f46e5',
        ),
        renderMailParagraph('Thanks for using the community board!', true),
      ].join(''),
      footerText: 'Sugar Push · sugarpush.dance',
    }),
  };
}

/**
 * Formatiert das Alter eines Pinnwand-Eintrags kompakt und zweisprachig (DE/EN),
 * z. B. „gerade eben“ / „vor 3 Std.“ / „vor 5 Tagen“ bzw. „just now“ / „3h ago“ / „5d ago“.
 */
export function formatBoardPostAge(
  createdAt: string,
  locale: BoardLocale,
  nowMs: number = Date.now(),
): string {
  const raw = String(createdAt || '').trim();
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(raw)
    ? `${raw.replace(' ', 'T')}Z`
    : raw;
  const ts = Date.parse(normalized);
  if (!Number.isFinite(ts)) return '';
  const diffMs = Math.max(0, nowMs - ts);
  const diffHours = Math.floor(diffMs / 3_600_000);
  if (diffHours < 1) {
    return locale === 'en' ? 'just now' : 'gerade eben';
  }
  if (diffHours < 24) {
    return locale === 'en' ? `${diffHours}h ago` : `vor ${diffHours} Std.`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (locale === 'en') {
    return `${diffDays}d ago`;
  }
  return diffDays === 1 ? 'vor 1 Tag' : `vor ${diffDays} Tagen`;
}

export function buildBoardReminderEmail(params: {
  locale: BoardLocale;
  displayName: string;
  eventTitle: string;
  badgeLabel: string;
  daysLive: number;
  hasEndDate: boolean;
  ttlDays?: number;
  manageLinks: BoardManageLinks;
}): { subject: string; text: string; html: string } {
  const { locale, displayName, eventTitle, badgeLabel, hasEndDate, manageLinks } = params;
  const daysLive = Math.max(1, Math.round(params.daysLive || 1));
  const ttlDays =
    Number.isFinite(params.ttlDays) && (params.ttlDays as number) >= 1
      ? Math.round(params.ttlDays as number)
      : 30;

  if (locale === 'de') {
    const expiryHint = hasEndDate
      ? 'Falls du nichts unternimmst, löschen wir deinen Eintrag automatisch nach dem Event, damit deine E-Mail-Adresse nicht dauerhaft gespeichert bleibt.'
      : `Falls du nichts unternimmst, löschen wir Einträge ohne festes Enddatum automatisch nach ${ttlDays} Tagen, damit deine E-Mail-Adresse nicht dauerhaft gespeichert bleibt. Mit „Ja, noch aktuell“ startet der ${ttlDays}-Tage-Timer neu.`;
    return {
      subject: `Ist dein Pinnwand-Eintrag noch aktuell? – ${eventTitle}`,
      text: [
        `Hi ${displayName},`,
        '',
        `dein Pinnwand-Eintrag (${badgeLabel}) für „${eventTitle}“ ist jetzt seit ${daysLive} Tagen online.`,
        '',
        'Manchmal klappt es ja schneller als gedacht – deshalb die kurze Frage: Soll dein Eintrag noch auf der Pinnwand bleiben?',
        '',
        `• Ja, noch aktuell: ${manageLinks.keepUrl}`,
        `• Als vergeben / erledigt markieren: ${manageLinks.doneUrl}`,
        `• Bearbeiten: ${manageLinks.editUrl}`,
        `• Endgültig löschen: ${manageLinks.deleteUrl}`,
        '',
        expiryHint,
        '',
        '– sugarpush.dance',
      ].join('\n'),
      html: renderMailLayout({
        brandName: 'Sugar Push',
        accentColor: '#4f46e5',
        lang: 'de',
        bodyHtml: [
          renderMailParagraph(`Hi ${displayName},`),
          renderMailParagraph(
            `dein Pinnwand-Eintrag (${badgeLabel}) für „${eventTitle}“ ist jetzt seit ${daysLive} Tagen online.`,
          ),
          renderMailParagraph(
            'Manchmal klappt es ja schneller als gedacht – deshalb die kurze Frage: Soll dein Eintrag noch auf der Pinnwand bleiben?',
          ),
          renderMailButtonGroup(
            'Wähle kurz aus:',
            [
              { label: 'Ja, noch aktuell', url: manageLinks.keepUrl, variant: 'primary' },
              { label: 'Als vergeben / erledigt markieren', url: manageLinks.doneUrl, variant: 'secondary' },
              { label: 'Bearbeiten', url: manageLinks.editUrl, variant: 'secondary' },
              { label: 'Endgültig löschen', url: manageLinks.deleteUrl, variant: 'danger' },
            ],
            '#4f46e5',
          ),
          renderMailParagraph(expiryHint, true),
        ].join(''),
        footerText: 'Sugar Push · sugarpush.dance',
      }),
    };
  }

  const expiryHintEn = hasEndDate
    ? 'If you take no action, your post will be automatically deleted right after the event so your email address is never stored permanently.'
    : `If you take no action, posts without a fixed end date are automatically deleted after ${ttlDays} days so your email address is never stored permanently. Clicking "Yes, still active" resets the ${ttlDays}-day timer.`;

  return {
    subject: `Is your board post still active? – ${eventTitle}`,
    text: [
      `Hi ${displayName},`,
      '',
      `your board post (${badgeLabel}) for "${eventTitle}" has been live for ${daysLive} days.`,
      '',
      'Sometimes things work out faster than expected – so just a quick check: should your post stay on the board?',
      '',
      `• Yes, still active: ${manageLinks.keepUrl}`,
      `• Mark as taken / done: ${manageLinks.doneUrl}`,
      `• Edit post: ${manageLinks.editUrl}`,
      `• Delete permanently: ${manageLinks.deleteUrl}`,
      '',
      expiryHintEn,
      '',
      '– sugarpush.dance',
    ].join('\n'),
    html: renderMailLayout({
      brandName: 'Sugar Push',
      accentColor: '#4f46e5',
      lang: 'en',
      bodyHtml: [
        renderMailParagraph(`Hi ${displayName},`),
        renderMailParagraph(
          `your board post (${badgeLabel}) for "${eventTitle}" has been live for ${daysLive} days.`,
        ),
        renderMailParagraph(
          'Sometimes things work out faster than expected – so just a quick check: should your post stay on the board?',
        ),
        renderMailButtonGroup(
          'Pick an option:',
          [
            { label: 'Yes, still active', url: manageLinks.keepUrl, variant: 'primary' },
            { label: 'Mark as taken / done', url: manageLinks.doneUrl, variant: 'secondary' },
            { label: 'Edit post', url: manageLinks.editUrl, variant: 'secondary' },
            { label: 'Delete permanently', url: manageLinks.deleteUrl, variant: 'danger' },
          ],
          '#4f46e5',
        ),
        renderMailParagraph(expiryHintEn, true),
      ].join(''),
      footerText: 'Sugar Push · sugarpush.dance',
    }),
  };
}

/** Obergrenze für Live-Matching-Vorschläge im Erstell-Dialog (Stufe 1, Variante A). */
export const BOARD_LIVE_MATCH_MAX_RESULTS = 3;

export interface BoardMatchDraft {
  eventId: string;
  boardType: '' | BoardType;
  direction: '' | BoardDirection;
  ticketKind?: BoardTicketKind;
  role: BoardRole;
  level?: string;
  pairupPurposes?: readonly BoardPairupPurpose[];
  excludePostId?: string;
}

export type BoardLevelMatchKind = 'exact' | 'newcomer_in_novice' | 'unspecified' | 'incompatible';

export interface BoardMatchResult {
  post: BoardPostPublic;
  /** Anzahl übereinstimmender Zwecke (`pairup`) bzw. Ticket-Arten (`ticket`). */
  overlapCount: number;
  /** Anzahl der im Entwurf gewählten Zwecke bzw. Ticket-Arten. */
  draftCount: number;
  /** Gemeinsame Zwecke bei `pairup` (für Match-Badges in UI & E-Mail). */
  sharedPurposes?: BoardPairupPurpose[];
  /** Gemeinsame Ticket-Arten bei `ticket` (für Match-Badges in UI & E-Mail). */
  sharedTicketKinds?: BoardSingleTicketKind[];
  /** Abstand der WSDC-Level (0 = identisch, null = mind. einmal nicht angegeben). */
  levelDistance: number | null;
  /** WSDC-Level-Bewertung für `pairup` (`null` bei `ticket`). */
  levelMatch: BoardLevelMatchKind | null;
}

function getWsdcLevelIndex(level: string | undefined): number | null {
  const cleaned = (level || '').trim().toLowerCase();
  if (!cleaned) return null;
  const idx = WSDC_LEVELS.findIndex((lvl) => lvl.toLowerCase() === cleaned);
  return idx >= 0 ? idx : null;
}

function getLevelMatchRank(kind: BoardLevelMatchKind | null): number {
  if (kind === null || kind === 'exact') return 0;
  if (kind === 'newcomer_in_novice') return 1;
  if (kind === 'unspecified') return 2;
  return 3;
}

/**
 * Bewertet die WSDC-Level-Kompatibilität für `pairup`-Matches (siehe `docs/pinnwand-fachkonzept.md` §9.3).
 * - Identische Level → `'exact'` (höchste Priorität).
 * - `offer = Newcomer` & `seek = Novice` → `'newcomer_in_novice'` (erlaubt, aber niederpriorisiert;
 *   umgekehrt darf ein Novice nicht mehr in Newcomer starten).
 * - Mindestens eine Seite ohne Angabe → `'unspecified'` (kein harter Ausschluss).
 * - Alle anderen Kombinationen → `'incompatible'` (bei reinem `strictly`-Match Ausschluss).
 */
export function evaluatePairupLevelMatch(
  seekLevel: string | undefined,
  offerLevel: string | undefined,
): BoardLevelMatchKind {
  const seekIdx = getWsdcLevelIndex(seekLevel);
  const offerIdx = getWsdcLevelIndex(offerLevel);
  if (seekIdx === null || offerIdx === null) return 'unspecified';
  if (seekIdx === offerIdx) return 'exact';
  if (offerIdx === 0 && seekIdx === 1) return 'newcomer_in_novice';
  return 'incompatible';
}

/**
 * Findet passende aktive Gegenstücke für einen Pinnwand-Entwurf (Single Source of Truth).
 *
 * Regeln (siehe `docs/pinnwand-fachkonzept.md` §9):
 * - Erst ab vollständiger Grundauswahl (`eventId`, `boardType`, `direction`, `role` sowie
 *   mind. 1 Ticket-Art bei `ticket` bzw. mind. 1 Zweck bei `pairup`).
 * - Selbes Event, selbe Kategorie, gegensätzliche Richtung (`offer` ↔ `seek`).
 * - Rolle kompatibel (`draft.role === post.role`, oder eine Seite ist `any`).
 * - Preis/Budget wird bewusst **nicht** berücksichtigt.
 * - WSDC-Level (`pairup`): harter Ausschluss **nur**, wenn `strictly` der einzige gemeinsame Zweck ist
 *   (`registration` und `hangout` bleiben unabhängig vom Level). `offer = Newcomer` darf in
 *   `seek = Novice` starten (niederpriorisiert), umgekehrt gesperrt.
 * - Sortierung: meiste Überschneidungen zuerst, danach Level-Match-Rang (`exact` → `newcomer_in_novice`
 *   → `unspecified` → `incompatible`), danach Level-Abstand (`pairup`), danach FIFO (`createdAt ASC`).
 * - Ergebnis ist auf höchstens `maxResults` (Standard `3`) begrenzt.
 */
export function findMatchingBoardPosts(
  draft: BoardMatchDraft,
  existingPosts: readonly BoardPostPublic[],
  maxResults = BOARD_LIVE_MATCH_MAX_RESULTS,
): BoardMatchResult[] {
  const eventId = (draft.eventId || '').trim();
  if (!eventId || !draft.boardType || !draft.direction || !draft.role) return [];
  const cap = Math.max(0, Math.min(Math.floor(maxResults), BOARD_LIVE_MATCH_MAX_RESULTS));
  if (cap === 0) return [];

  const isTicket = draft.boardType === 'ticket';
  const draftKinds = isTicket ? normalizeBoardTicketKinds(draft.ticketKind || '') : [];
  const draftPurposes = !isTicket ? normalizeBoardPairupPurposes(draft.pairupPurposes) : [];
  if (isTicket && draftKinds.length === 0) return [];
  if (!isTicket && draftPurposes.length === 0) return [];

  const draftLevelIdx = !isTicket ? getWsdcLevelIndex(draft.level) : null;
  const results: BoardMatchResult[] = [];

  for (const post of existingPosts) {
    if (!post || post.eventId !== eventId) continue;
    if (draft.excludePostId && post.id === draft.excludePostId) continue;
    if (post.boardType !== draft.boardType) continue;
    if (post.direction === draft.direction) continue;

    // Rolle: sowohl bei `ticket` als auch bei `pairup` beschreibt `role` die gesuchte/angebotene Zielrolle.
    // `seek + leader` sucht einen Leader → passt zu `offer + leader` (und `any`).
    const postRole = post.role || 'any';
    const roleMatches = draft.role === 'any' || postRole === 'any' || draft.role === postRole;
    if (!roleMatches) continue;

    let overlapCount = 0;
    let draftCount = 0;
    let levelDistance: number | null = null;
    let levelMatch: BoardLevelMatchKind | null = null;
    let sharedPurposes: BoardPairupPurpose[] | undefined;
    let sharedTicketKinds: BoardSingleTicketKind[] | undefined;

    if (isTicket) {
      const postKinds = normalizeBoardTicketKinds(post.ticketKind || '');
      sharedTicketKinds = draftKinds.filter((k) => postKinds.includes(k));
      draftCount = draftKinds.length;
      overlapCount = sharedTicketKinds.length;
      if (overlapCount === 0) continue;
    } else {
      const postPurposes = normalizeBoardPairupPurposes(post.pairupPurposes);
      sharedPurposes = draftPurposes.filter((p) => postPurposes.includes(p));
      draftCount = draftPurposes.length;
      overlapCount = sharedPurposes.length;
      if (overlapCount === 0) continue;

      const seekLevel = draft.direction === 'seek' ? draft.level : post.level;
      const offerLevel = draft.direction === 'offer' ? draft.level : post.level;
      levelMatch = evaluatePairupLevelMatch(seekLevel, offerLevel);
      const isStrictlyOnly = sharedPurposes.length === 1 && sharedPurposes[0] === 'strictly';
      if (isStrictlyOnly && levelMatch === 'incompatible') continue;

      const postLevelIdx = getWsdcLevelIndex(post.level);
      if (draftLevelIdx !== null && postLevelIdx !== null) {
        levelDistance = Math.abs(draftLevelIdx - postLevelIdx);
      }
    }

    results.push({ post, overlapCount, draftCount, sharedPurposes, sharedTicketKinds, levelDistance, levelMatch });
  }

  results.sort((a, b) => {
    if (b.overlapCount !== a.overlapCount) return b.overlapCount - a.overlapCount;
    const rankDiff = getLevelMatchRank(a.levelMatch) - getLevelMatchRank(b.levelMatch);
    if (rankDiff !== 0) return rankDiff;
    if (a.levelDistance !== b.levelDistance) {
      if (a.levelDistance === null) return 1;
      if (b.levelDistance === null) return -1;
      return a.levelDistance - b.levelDistance;
    }
    return String(a.post.createdAt || '').localeCompare(String(b.post.createdAt || ''));
  });

  return results.slice(0, cap);
}
