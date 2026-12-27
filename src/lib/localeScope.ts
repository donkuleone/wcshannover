/**
 * Deterministische Zielsprach-Zuordnung für den mehrsprachigen Länder-Rollout (`v5.0.0`: FR & PL).
 *
 * Leitlinie („Global × Alle Sprachen, Lokal × 2“):
 * - Globale Events (WSDC + Pro) werden in alle aktiven Zielsprachen übersetzt.
 * - Lokale Socials & Kurse werden nur in EN (Brückensprache) + ihrer eigenen Landessprache angelegt.
 * - Für Französisch (`fr`) zählen neben Frankreich (`FR`) auch die französischsprachigen
 *   Städte der Schweiz (Romandie) und Belgiens (Wallonie & Brüssel).
 */
import { isDachCountryCode, resolveEventCountryCode } from './geo.ts';
import type { WcsEvent } from './types.ts';

export type TargetLocaleCode = 'de' | 'en' | 'fr' | 'pl';

/** Französischsprachige Städte der Schweiz (Romandie), normalisiert (klein, ohne Akzente). */
export const ROMANDIE_CITIES: readonly string[] = [
  'geneve',
  'geneva',
  'genf',
  'lausanne',
  'neuchatel',
  'fribourg',
  'vevey',
  'montreux',
  'morges',
  'nyon',
  'yverdon',
  'sion',
  'delemont',
  'la chaux-de-fonds',
  'renens',
  'carouge',
  'meyrin',
];

/** Französischsprachige bzw. zweisprachige Städte in Belgien (Wallonie & Brüssel), normalisiert. */
export const WALLONIE_BRUSSELS_CITIES: readonly string[] = [
  'brussels',
  'bruxelles',
  'brussel',
  'bruessel',
  'liege',
  'luettich',
  'namur',
  'charleroi',
  'mons',
  'louvain-la-neuve',
  'ottignies',
  'tournai',
  'arlon',
  'verviers',
  'nivelles',
  'wavre',
];

function normalizeCityToken(value: unknown): string {
  return String(value || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function matchesCityList(haystackRaw: string, cities: readonly string[]): boolean {
  const haystack = normalizeCityToken(haystackRaw);
  if (!haystack) return false;
  return cities.some((city) => {
    const escaped = city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`);
    return re.test(haystack);
  });
}

type EventScopeInput = Partial<
  Pick<
    WcsEvent,
    'wsdc' | 'pro' | 'countryCode' | 'region' | 'regionLabel' | 'ort' | 'sourceLang'
  >
> & {
  country_code?: string;
  region_label?: string;
  source_lang?: string;
};

function isFlagTrue(val: unknown): boolean {
  return val === true || val === 1 || val === '1' || val === 'ja';
}

function getSourceLang(ev: EventScopeInput): string {
  return String(ev.sourceLang ?? ev.source_lang ?? '')
    .trim()
    .toLowerCase();
}

function getCountryCode(ev: EventScopeInput): string {
  const raw = String(ev.countryCode ?? ev.country_code ?? '').trim().toUpperCase();
  if (raw) return raw;
  return resolveEventCountryCode({
    countryCode: ev.countryCode ?? ev.country_code,
    region: ev.region,
    regionLabel: ev.regionLabel ?? ev.region_label,
    ort: ev.ort,
  });
}

/**
 * Prüft, ob ein Event geografisch oder sprachlich zum französischsprachigen Raum zählt
 * (FR, Romandie in CH, Wallonie/Brüssel in BE, oder explizit `source_lang = 'fr'`).
 */
export function isFrenchSpeakingLocalEvent(ev: EventScopeInput): boolean {
  if (getSourceLang(ev) === 'fr') return true;
  const cc = getCountryCode(ev);
  if (cc === 'FR') return true;
  const locationText = [ev.region, ev.regionLabel ?? ev.region_label, ev.ort]
    .filter(Boolean)
    .join(' ');
  if (cc === 'CH') return matchesCityList(locationText, ROMANDIE_CITIES);
  if (cc === 'BE') return matchesCityList(locationText, WALLONIE_BRUSSELS_CITIES);
  return false;
}

/**
 * Prüft, ob ein Event zum polnischsprachigen Raum zählt (`PL` oder `source_lang = 'pl'`).
 */
export function isPolishSpeakingLocalEvent(ev: EventScopeInput): boolean {
  if (getSourceLang(ev) === 'pl') return true;
  return getCountryCode(ev) === 'PL';
}

/**
 * Entscheidet, ob ein Event gemäß „Global × Alle Sprachen, Lokal × 2“
 * in die angegebene Zielsprache übersetzt werden soll.
 */
export function shouldTranslateEventToTargetLang(
  ev: EventScopeInput,
  targetLang: TargetLocaleCode,
): boolean {
  const src = getSourceLang(ev);
  if (src && src === targetLang) return false;
  if (targetLang === 'en') return true;
  if (isFlagTrue(ev.wsdc) || isFlagTrue(ev.pro)) return true;
  if (targetLang === 'fr') return isFrenchSpeakingLocalEvent(ev);
  if (targetLang === 'pl') return isPolishSpeakingLocalEvent(ev);
  if (targetLang === 'de') {
    const cc = getCountryCode(ev);
    return isDachCountryCode(cc);
  }
  return false;
}

/**
 * Entscheidet, ob für ein Event auf `sugarpush.dance` eine statische `/fr/events/<slug>/`-
 * bzw. `/pl/events/<slug>/`-Detailseite erzeugt und verlinkt wird.
 * Im Unterschied zu `shouldTranslateEventToTargetLang` liefert diese Funktion auch dann `true`,
 * wenn das Event bereits nativ auf Französisch bzw. Polnisch vorliegt (z. B. lokale Kurse in PL/FR).
 */
export function shouldBuildExtraLocaleEventPage(
  ev: EventScopeInput,
  targetLang: 'fr' | 'pl',
): boolean {
  if (isFlagTrue(ev.wsdc) || isFlagTrue(ev.pro)) return true;
  if (targetLang === 'fr') return isFrenchSpeakingLocalEvent(ev);
  return isPolishSpeakingLocalEvent(ev);
}
