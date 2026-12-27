/**
 * Gemeinsame Typen, Hashing, Prompt-Builder und Helfer für Event-Übersetzungen (DE <-> EN).
 * Läuft identisch in Node 22, Cloudflare Workers/Pages Functions und im Browser.
 */

import type { WcsEvent } from './types.ts';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export const TRANSLATABLE_EVENT_FIELDS = [
  'beschreibung',
  'highlight',
  'mitgliedschaft',
  'preis',
] as const;

export type TranslatableEventField = (typeof TRANSLATABLE_EVENT_FIELDS)[number];

export type TranslationLang = 'de' | 'en' | 'fr' | 'pl';
export const TRANSLATION_TARGET_LANGS = ['de', 'en', 'fr', 'pl'] as const;
export type TranslationTargetLang = (typeof TRANSLATION_TARGET_LANGS)[number];

export interface EventTranslationFields {
  beschreibung?: string;
  highlight?: string;
  mitgliedschaft?: string;
  preis?: string;
}

export interface EventTranslationRecord extends Required<EventTranslationFields> {
  event_id: string;
  lang: TranslationLang;
  source_hash: string;
  is_manual: boolean;
  provider: string;
  updated_at: string;
}

export interface TranslationsPayload {
  schemaVersion: number;
  lang: TranslationLang;
  generatedAt: string;
  count: number;
  translations: Record<string, EventTranslationFields>;
}

export type TranslationDirection = 'auto' | 'de-to-en' | 'en-to-de';

export interface TranslationBatchItem {
  id: string;
  titel?: string;
  fields: EventTranslationFields;
}

export function cleanTranslationFields(
  input?: Record<string, unknown> | EventTranslationFields | null,
): EventTranslationFields {
  const src = (input || {}) as Record<string, unknown>;
  const out: EventTranslationFields = {};
  for (const field of TRANSLATABLE_EVENT_FIELDS) {
    const val = typeof src[field] === 'string' ? src[field].trim() : '';
    if (val) out[field] = val;
  }
  return out;
}

export function hasAnyTranslationText(
  fields?: EventTranslationFields | null,
): boolean {
  if (!fields) return false;
  return TRANSLATABLE_EVENT_FIELDS.some((field) => Boolean(String(fields[field] || '').trim()));
}

/**
 * Erstellt eine kanonische Zeichenkette aus den deutschen Ausgangsfeldern
 * und berechnet deren SHA-256-Hash (Hex) via Web Crypto API.
 */
export async function computeTranslationSourceHash(
  fields: EventTranslationFields,
): Promise<string> {
  const canonical = JSON.stringify({
    beschreibung: String(fields.beschreibung || '').trim(),
    highlight: String(fields.highlight || '').trim(),
    mitgliedschaft: String(fields.mitgliedschaft || '').trim(),
    preis: String(fields.preis || '').trim(),
  });
  const bytes = new TextEncoder().encode(canonical);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Erkennt automatisch die Übersetzungsrichtung und welche Felder fehlend sind.
 */
export function resolveAutoTranslationPlan(
  deRaw: EventTranslationFields,
  enRaw: EventTranslationFields,
  requestedDirection: TranslationDirection = 'auto',
): {
  direction: 'de-to-en' | 'en-to-de' | null;
  sourceFields: EventTranslationFields;
  targetLang: TranslationLang | null;
  sourceLang: TranslationLang | null;
} {
  const de = cleanTranslationFields(deRaw);
  const en = cleanTranslationFields(enRaw);

  if (requestedDirection === 'de-to-en') {
    if (!hasAnyTranslationText(de)) {
      return { direction: null, sourceFields: {}, sourceLang: null, targetLang: null };
    }
    return { direction: 'de-to-en', sourceFields: de, sourceLang: 'de', targetLang: 'en' };
  }

  if (requestedDirection === 'en-to-de') {
    if (!hasAnyTranslationText(en)) {
      return { direction: null, sourceFields: {}, sourceLang: null, targetLang: null };
    }
    return { direction: 'en-to-de', sourceFields: en, sourceLang: 'en', targetLang: 'de' };
  }

  // auto-Modus: fehlende Sprache oder fehlende Einzelfelder automatisch erkennen
  const missingInEn: EventTranslationFields = {};
  const missingInDe: EventTranslationFields = {};
  for (const field of TRANSLATABLE_EVENT_FIELDS) {
    if (de[field] && !en[field]) missingInEn[field] = de[field];
    if (en[field] && !de[field]) missingInDe[field] = en[field];
  }

  if (Object.keys(missingInEn).length > 0) {
    return { direction: 'de-to-en', sourceFields: missingInEn, sourceLang: 'de', targetLang: 'en' };
  }
  if (Object.keys(missingInDe).length > 0) {
    return { direction: 'en-to-de', sourceFields: missingInDe, sourceLang: 'en', targetLang: 'de' };
  }
  // Falls beide komplett gefüllt sind, übersetzen wir DE -> EN (typischer Admin-Refresh)
  if (hasAnyTranslationText(de)) {
    return { direction: 'de-to-en', sourceFields: de, sourceLang: 'de', targetLang: 'en' };
  }
  if (hasAnyTranslationText(en)) {
    return { direction: 'en-to-de', sourceFields: en, sourceLang: 'en', targetLang: 'de' };
  }
  return { direction: null, sourceFields: {}, sourceLang: null, targetLang: null };
}

const TRANSLATION_LANG_LABELS: Record<TranslationLang, string> = {
  de: 'German',
  en: 'English',
  fr: 'French',
  pl: 'Polish',
};

/**
 * Baut den System-/User-Prompt für Gemini zur fachgerechten WCS-Übersetzung.
 */
export function buildTranslationBatchPrompt(params: {
  sourceLang: TranslationLang;
  targetLang: TranslationLang;
  items: TranslationBatchItem[];
}): string {
  const fromLabel = TRANSLATION_LANG_LABELS[params.sourceLang] || 'German';
  const toLabel = TRANSLATION_LANG_LABELS[params.targetLang] || 'English';

  const payload = params.items.map((item) => ({
    id: item.id,
    title: item.titel || '',
    fields: item.fields,
  }));

  return [
    `You are translating event metadata for a West Coast Swing (WCS) dance calendar from ${fromLabel} to ${toLabel}.`,
    'Rules:',
    '- Return ONLY valid JSON: an object mapping each "id" to an object containing ONLY the translated keys from "fields".',
    '- Preserve paragraph breaks (\\n\\n) and formatting faithfully.',
    '- Keep proper nouns, venue names, street addresses, hotel names, trainer names, URLs, times, numbers, currencies (€, CHF, £, $), and transit line numbers (e.g. U-Bahn U3, S1, Tram 4) accurate.',
    '- Use authentic West Coast Swing terminology: Jack & Jill (J&J), Strictly, Social, Leader, Follower, Novice, Intermediate, Advanced, All-Star, Champion, WSDC, Pro-Event, Early Bird.',
    '- Keep tone natural, concise, informative, and free of marketing fluff.',
    params.targetLang === 'en'
      ? '- Example for preis: "Siehe Veranstalterseite" -> "See organizer website", "Eintritt frei" -> "Free admission", "Abendkasse" -> "At the door".'
      : '- Example for preis: "See organizer website" -> "Siehe Veranstalterseite", "Free admission" -> "Eintritt frei", "At the door" -> "Abendkasse".',
    '',
    'Input JSON:',
    JSON.stringify(payload),
  ].join('\n');
}

/**
 * Extrahiert eine Übersetzungs-Map aus einer Gemini-JSON-Antwort (inkl. Code-Fence-Fallback).
 */
export function parseTranslationBatchResponse(
  rawText: string,
  expectedIds: string[],
): Record<string, EventTranslationFields> | null {
  const trimmed = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!trimmed) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

  const obj = parsed as Record<string, unknown>;
  const result: Record<string, EventTranslationFields> = {};
  for (const id of expectedIds) {
    const entry = obj[id];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const cleaned = cleanTranslationFields(entry as Record<string, unknown>);
    if (Object.keys(cleaned).length > 0) {
      result[id] = cleaned;
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

/**
 * Wendet eine vorhandene EN-Übersetzung auf ein Event an, ohne das Originalobjekt zu mutieren.
 */
export function applyEventTranslation(
  event: WcsEvent,
  translation?: EventTranslationFields | null,
): { event: WcsEvent; hasTranslatedDescription: boolean } {
  if (!translation) {
    return { event, hasTranslatedDescription: false };
  }
  const hasTranslatedDescription = Boolean(String(translation.beschreibung || '').trim());
  return {
    event: {
      ...event,
      beschreibung: translation.beschreibung || event.beschreibung,
      highlight: translation.highlight || event.highlight,
      mitgliedschaft: translation.mitgliedschaft || event.mitgliedschaft,
      preis: translation.preis || event.preis,
      beschreibungTranslated: hasTranslatedDescription ? true : event.beschreibungTranslated,
    },
    hasTranslatedDescription,
  };
}

const translationsPromises = new Map<
  TranslationTargetLang,
  Promise<Record<string, EventTranslationFields>>
>();
const translationsCaches = new Map<TranslationTargetLang, Record<string, EventTranslationFields>>();

const courseTranslationsPromises = new Map<
  TranslationTargetLang,
  Promise<Record<string, EventTranslationFields>>
>();
const courseTranslationsCaches = new Map<
  TranslationTargetLang,
  Record<string, EventTranslationFields>
>();

function isTargetTranslationLang(locale: string): locale is TranslationTargetLang {
  return (TRANSLATION_TARGET_LANGS as readonly string[]).includes(locale);
}

/**
 * Lädt /data/translations-<lang>.json ausschließlich im jeweiligen Zielsprach-Modus (en, fr, pl)
 * und cached die Antwort pro Sprache im Speicher. Auf deutschen Seiten entsteht kein Request.
 */
export async function loadTranslationsForLocale(
  locale: TranslationLang,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, EventTranslationFields>> {
  if (!isTargetTranslationLang(locale)) return {};
  const cached = translationsCaches.get(locale);
  if (cached) return cached;
  let pending = translationsPromises.get(locale);
  if (!pending) {
    pending = fetchImpl(`/data/translations-${locale}.json`)
      .then(async (res) => {
        if (!res.ok) return {};
        const data = (await res.json()) as Partial<TranslationsPayload>;
        const map =
          data && data.translations && typeof data.translations === 'object'
            ? data.translations
            : {};
        translationsCaches.set(locale, map);
        return map;
      })
      .catch(() => {
        translationsPromises.delete(locale);
        return {};
      });
    translationsPromises.set(locale, pending);
  }
  return pending;
}

/**
 * Lädt /data/courses-translations-<lang>.json ausschließlich im jeweiligen Zielsprach-Modus
 * und cached die Antwort pro Sprache im Speicher. Auf deutschen Seiten entsteht kein Request.
 */
export async function loadCourseTranslationsForLocale(
  locale: TranslationLang,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, EventTranslationFields>> {
  if (!isTargetTranslationLang(locale)) return {};
  const cached = courseTranslationsCaches.get(locale);
  if (cached) return cached;
  let pending = courseTranslationsPromises.get(locale);
  if (!pending) {
    pending = fetchImpl(`/data/courses-translations-${locale}.json`)
      .then(async (res) => {
        if (!res.ok) return {};
        const data = (await res.json()) as Partial<TranslationsPayload>;
        const map =
          data && data.translations && typeof data.translations === 'object'
            ? data.translations
            : {};
        courseTranslationsCaches.set(locale, map);
        return map;
      })
      .catch(() => {
        courseTranslationsPromises.delete(locale);
        return {};
      });
    courseTranslationsPromises.set(locale, pending);
  }
  return pending;
}

/**
 * Test-Hilfe zum Zurücksetzen der In-Memory-Caches.
 */
export function __resetTranslationsCacheForTests(): void {
  translationsPromises.clear();
  translationsCaches.clear();
  courseTranslationsPromises.clear();
  courseTranslationsCaches.clear();
}

/**
 * Wandelt eine D1-Zeile aus event_translations in ein typisiertes Record-Objekt um.
 */
export function mapD1RowToTranslationRecord(
  row: Record<string, unknown>,
): EventTranslationRecord {
  return {
    event_id: String(row.event_id || '').trim(),
    lang: 'en',
    beschreibung: String(row.beschreibung || ''),
    highlight: String(row.highlight || ''),
    mitgliedschaft: String(row.mitgliedschaft || ''),
    preis: String(row.preis || ''),
    source_hash: String(row.source_hash || ''),
    is_manual: Number(row.is_manual || 0) === 1 || row.is_manual === true,
    provider: String(row.provider || ''),
    updated_at: String(row.updated_at || ''),
  };
}
