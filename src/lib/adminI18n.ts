/**
 * Zweisprachiges Admin-UI (DE/EN) für beide Brands.
 *
 * Konzept: Der **deutsche Quelltext ist der Schlüssel** – `ta('Zurücknehmen')`. Für Englisch liefert
 * `ADMIN_EN` (src/lib/adminI18n.en.ts) die Übersetzung; fehlt sie, erscheint der deutsche Text
 * (ein Test stellt sicher, dass keine Übersetzung fehlt). Platzhalter: `ta('{n} Events', { n: 3 })`.
 *
 * Die Sprache hängt NICHT an der URL (Cloudflare Access schützt nur `/admin/`), sondern an
 * `?lang=de|en` → `localStorage` → Browser-Sprache → Brand-Standard (Sugar Push: EN, Hannover: DE).
 */
import {
  ADMIN_EN,
  ADMIN_EN_EXTRA,
  ADMIN_RISK_EN,
  ADMIN_RISK_PATTERNS,
  ADMIN_SERVER_EN,
  ADMIN_SERVER_PATTERNS,
} from './adminI18n.en.ts';
import {
  detectPreferredBrowserLocale,
  getCurrentLocale,
  getDefaultLocale,
  setLocaleOverride,
  type Locale,
} from './i18n.ts';

export const ADMIN_LOCALE_STORAGE_KEY = 'wcs-admin-locale';

function isLocale(value: unknown): value is Locale {
  return value === 'de' || value === 'en';
}

/** Ermittelt die Start-Sprache des Admin-UI. */
export function resolveInitialAdminLocale(): Locale {
  if (typeof window === 'undefined') return getDefaultLocale();
  try {
    const fromQuery = new URLSearchParams(window.location.search).get('lang')?.toLowerCase();
    if (isLocale(fromQuery)) return fromQuery;
  } catch {
    // ignorieren
  }
  try {
    const stored = window.localStorage.getItem(ADMIN_LOCALE_STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // ignorieren (z. B. privater Modus)
  }
  const preferred =
    typeof navigator !== 'undefined' ? detectPreferredBrowserLocale(navigator.languages) : null;
  return preferred ?? getDefaultLocale();
}

/** Setzt die Sprache global (Header/Footer/`ta`), speichert sie und aktualisiert `<html lang>`. */
export function applyAdminLocale(locale: Locale, persist = true): void {
  setLocaleOverride(locale);
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
  if (persist && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ADMIN_LOCALE_STORAGE_KEY, locale);
    } catch {
      // ignorieren
    }
  }
}

export function fillParams(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{([A-Za-z_$][\w$]*)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Übersetzt einen deutschen Admin-Text in die aktuelle Sprache (Fallback: Deutsch). */
export function ta(text: string, params?: Record<string, string | number>): string {
  const translated = getCurrentLocale() === 'en' ? (ADMIN_EN[text] ?? ADMIN_EN_EXTRA[text] ?? text) : text;
  return fillParams(translated, params);
}

/** Für Tests: Übersetzung ohne Locale-Zustand. */
export function translateAdmin(text: string, locale: Locale, params?: Record<string, string | number>): string {
  return fillParams(locale === 'en' ? (ADMIN_EN[text] ?? ADMIN_EN_EXTRA[text] ?? text) : text, params);
}

function translateWith(text: string, table: Record<string, string>, patterns: Array<[RegExp, string]>): string {
  if (table[text]) return table[text];
  for (const [re, replacement] of patterns) {
    if (re.test(text)) return text.replace(re, replacement);
  }
  return text;
}

/** Übersetzt Meldungen der Admin-API (deutsche Servertexte) für die Anzeige im Admin-UI. */
export function translateServerMessage(text: string, locale: Locale = getCurrentLocale()): string {
  return locale === 'en' ? translateWith(text, ADMIN_SERVER_EN, ADMIN_SERVER_PATTERNS) : text;
}

/** Übersetzt Gründe der Phishing-Heuristik für die Anzeige im Admin-UI. */
export function translateRiskReason(text: string, locale: Locale = getCurrentLocale()): string {
  return locale === 'en' ? translateWith(text, ADMIN_RISK_EN, ADMIN_RISK_PATTERNS) : text;
}
