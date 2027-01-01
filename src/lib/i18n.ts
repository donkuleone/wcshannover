/**
 * Leichtgewichtiges, TypeScript-abgesichertes i18n-Modul (DE/EN) für wcs-hannover.de.
 * Single Source of Truth für Locale-Erkennung, /en/-Routen-Mapping, UI-Texte
 * sowie deterministisches Mapping strukturierter Event-Felder.
 */

import { ACTIVE_BRAND, type BrandId } from '../brands/index.ts';
import { FR_DICT } from './i18n.fr.ts';
import { PL_DICT } from './i18n.pl.ts';

export type Locale = 'de' | 'en';
export type PublicLocale = 'de' | 'en' | 'fr' | 'pl';

export type RouteKey =
  | 'home'
  | 'planer'
  | 'events'
  | 'kalender'
  | 'karte'
  | 'wsdc'
  | 'worldMap'
  | 'pros'
  | 'insights'
  | 'wsdcProgression'
  | 'noviceDivision'
  | 'bpm'
  | 'melden'
  | 'veranstalter'
  | 'netzwerk'
  | 'about'
  | 'forOrganizers'
  | 'swapBoard'
  | 'ticketSwap'
  | 'partnerSearch'
  | 'stats';

export interface RouteMapping {
  key: RouteKey;
  de: string;
  en: string | null;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

export function getDefaultLocale(brandId: BrandId = ACTIVE_BRAND.id): Locale {
  return brandId === 'sugarpush' ? 'en' : 'de';
}

/**
 * Zentrale Routen-Tabellen (DE <-> EN) inklusive lokalisierter englischer Slugs.
 * Hannover: `/` = DE, `/en/` = EN
 * Sugar Push: `/` = EN, `/de/` = DE
 */
const ROUTE_MAPPINGS_HANNOVER: readonly RouteMapping[] = [
  { key: 'home', de: '/', en: '/en/', changefreq: 'daily', priority: '1.0' },
  { key: 'events', de: '/events/', en: '/en/events/', changefreq: 'daily', priority: '0.95' },
  { key: 'planer', de: '/events/', en: '/en/events/', changefreq: 'daily', priority: '0.95' },
  { key: 'kalender', de: '/kalender/', en: '/en/calendar/', changefreq: 'daily', priority: '0.9' },
  { key: 'karte', de: '/karte/', en: '/en/map/', changefreq: 'daily', priority: '0.9' },
  { key: 'wsdc', de: '/wsdc/', en: '/en/wsdc/', changefreq: 'daily', priority: '0.9' },
  { key: 'pros', de: '/pros/', en: '/en/pros/', changefreq: 'weekly', priority: '0.8' },
  { key: 'bpm', de: '/bpm/', en: '/en/bpm/', changefreq: 'monthly', priority: '0.8' },
  { key: 'melden', de: '/melden/', en: '/en/submit/', changefreq: 'monthly', priority: '0.7' },
  { key: 'veranstalter', de: '/veranstalter/', en: null, changefreq: 'weekly', priority: '0.85' },
  { key: 'netzwerk', de: '/netzwerk/', en: '/en/network/', changefreq: 'monthly', priority: '0.7' },
  { key: 'about', de: '/about/', en: '/en/about/', changefreq: 'monthly', priority: '0.6' },
  { key: 'stats', de: '/stats/', en: null, changefreq: 'weekly', priority: '0.5' },
] as const;

const ROUTE_MAPPINGS_SUGARPUSH: readonly RouteMapping[] = [
  { key: 'home', de: '/de/', en: '/', changefreq: 'daily', priority: '1.0' },
  { key: 'events', de: '/de/events/', en: '/events/', changefreq: 'daily', priority: '0.95' },
  { key: 'planer', de: '/de/events/', en: '/events/', changefreq: 'daily', priority: '0.95' },
  { key: 'kalender', de: '/de/kalender/', en: '/calendar/', changefreq: 'daily', priority: '0.9' },
  { key: 'karte', de: '/de/karte/', en: '/map/', changefreq: 'daily', priority: '0.9' },
  { key: 'wsdc', de: '/de/wsdc/', en: '/wsdc/', changefreq: 'daily', priority: '0.9' },
  { key: 'worldMap', de: '/de/weltkarte/', en: '/world-map/', changefreq: 'daily', priority: '0.9' },
  { key: 'pros', de: '/de/pros/', en: '/pros/', changefreq: 'weekly', priority: '0.85' },
  { key: 'insights', de: '/de/insights/', en: '/insights/', changefreq: 'weekly', priority: '0.8' },
  { key: 'wsdcProgression', de: '/de/insights/wsdc-progression/', en: '/insights/wsdc-progression/', changefreq: 'weekly', priority: '0.8' },
  { key: 'noviceDivision', de: '/de/insights/novice-division/', en: '/insights/novice-division/', changefreq: 'weekly', priority: '0.85' },
  { key: 'bpm', de: '/de/bpm/', en: '/bpm/', changefreq: 'monthly', priority: '0.8' },
  { key: 'melden', de: '/de/melden/', en: '/submit/', changefreq: 'monthly', priority: '0.7' },
  { key: 'veranstalter', de: '/veranstalter/', en: null, changefreq: 'weekly', priority: '0.85' },
  { key: 'netzwerk', de: '/de/netzwerk/', en: '/network/', changefreq: 'monthly', priority: '0.7' },
  { key: 'about', de: '/de/ueber-uns/', en: '/about/', changefreq: 'monthly', priority: '0.7' },
  { key: 'forOrganizers', de: '/de/fuer-veranstalter/', en: '/for-organizers/', changefreq: 'monthly', priority: '0.7' },
  { key: 'swapBoard', de: '/de/pinnwand/', en: '/swap-board/', changefreq: 'weekly', priority: '0.8' },
  { key: 'ticketSwap', de: '/de/ticket-tausch/', en: '/ticket-swap/', changefreq: 'weekly', priority: '0.8' },
  { key: 'partnerSearch', de: '/de/partnersuche/', en: '/partner-search/', changefreq: 'weekly', priority: '0.8' },
  { key: 'stats', de: '/stats/', en: null, changefreq: 'weekly', priority: '0.5' },
] as const;

export function getRouteMappings(brandId: BrandId = ACTIVE_BRAND.id): readonly RouteMapping[] {
  return brandId === 'sugarpush' ? ROUTE_MAPPINGS_SUGARPUSH : ROUTE_MAPPINGS_HANNOVER;
}

export const ROUTE_MAPPINGS: readonly RouteMapping[] = getRouteMappings();

export const BILINGUAL_ROUTES = ROUTE_MAPPINGS.filter(
  (r): r is RouteMapping & { en: string } => r.en !== null,
);

function normalizePathname(pathname: string): string {
  const clean = String(pathname || '/').split('?')[0].split('#')[0].trim();
  if (!clean || clean === '/') return '/';
  const withLeading = clean.startsWith('/') ? clean : `/${clean}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

/**
 * Prüft, ob ein Pfad eine statische Event-Detailseite ist.
 * Hannover: `/events/<slug>/` (DE) und `/en/events/<slug>/` (EN).
 * Sugar Push: `/events/<slug>/` (EN) und `/de/events/<slug>/` (DE).
 * (Die Übersichtsseiten `/events/`, `/en/events/` und `/de/events/` selbst liefern `null`.)
 */
function matchEventDetailSlug(
  pathname: string,
  brandId: BrandId = ACTIVE_BRAND.id,
): { slug: string; locale: Locale } | null {
  const norm = normalizePathname(pathname);
  if (brandId === 'sugarpush') {
    const deMatch = /^\/de\/events\/([^/]+)\/$/.exec(norm);
    if (deMatch) return { slug: deMatch[1], locale: 'de' };
    const enMatch = /^\/events\/([^/]+)\/$/.exec(norm);
    if (enMatch) return { slug: enMatch[1], locale: 'en' };
    return null;
  }
  const enMatch = /^\/en\/events\/([^/]+)\/$/.exec(norm);
  if (enMatch) return { slug: enMatch[1], locale: 'en' };
  const deMatch = /^\/events\/([^/]+)\/$/.exec(norm);
  if (deMatch) return { slug: deMatch[1], locale: 'de' };
  return null;
}

/**
 * Ermittelt die aktive Sprache deterministisch aus dem URL-Pfad.
 * Hannover: `/en` oder `/en/...` -> `'en'`, sonst `'de'`.
 * Sugar Push: `/de` oder `/de/...` -> `'de'`, sonst `'en'`.
 */
export function getLocaleFromPath(
  pathname: string,
  brandId: BrandId = ACTIVE_BRAND.id,
): Locale {
  const detailMatch = matchEventDetailSlug(pathname, brandId);
  if (detailMatch) return detailMatch.locale;
  const norm = normalizePathname(pathname);
  if (brandId === 'sugarpush') {
    return norm === '/de/' || norm.startsWith('/de/') ? 'de' : 'en';
  }
  return norm === '/en/' || norm.startsWith('/en/') ? 'en' : 'de';
}

/**
 * Ermittelt die öffentliche UI-Sprache inkl. `fr` und `pl` auf `sugarpush.dance`.
 * Auf `wcs-hannover.de` liefert die Funktion immer `'de' | 'en'`.
 */
export function getPublicLocaleFromPath(
  pathname: string,
  brandId: BrandId = ACTIVE_BRAND.id,
): PublicLocale {
  if (brandId === 'sugarpush') {
    const norm = normalizePathname(pathname);
    if (norm === '/fr/' || norm.startsWith('/fr/')) return 'fr';
    if (norm === '/pl/' || norm.startsWith('/pl/')) return 'pl';
    if (norm === '/de/' || norm.startsWith('/de/')) return 'de';
    return 'en';
  }
  return getLocaleFromPath(pathname, brandId);
}

let localeOverride: Locale | null = null;

/**
 * Erzwingt eine Sprache unabhängig vom URL-Pfad (genutzt vom Admin-UI, das nur unter `/admin/` erreichbar ist
 * und deshalb keine `/en/`-Route besitzt). `null` hebt die Erzwingung auf.
 */
export function setLocaleOverride(locale: Locale | null): void {
  localeOverride = locale;
}

/**
 * Liefert die aktuelle öffentliche Sprache im Browser (inkl. `'fr' | 'pl'` auf `sugarpush.dance`).
 */
export function getCurrentPublicLocale(): PublicLocale {
  if (localeOverride) return localeOverride;
  if (typeof window !== 'undefined' && window.location?.pathname) {
    return getPublicLocaleFromPath(window.location.pathname);
  }
  if (typeof document !== 'undefined') {
    const lang = (document.documentElement?.lang || '').toLowerCase();
    if (ACTIVE_BRAND.id === 'sugarpush') {
      if (lang.startsWith('fr')) return 'fr';
      if (lang.startsWith('pl')) return 'pl';
    }
    if (lang.startsWith('en')) return 'en';
    if (lang.startsWith('de')) return 'de';
  }
  return getDefaultLocale();
}

/**
 * Liefert die aktuelle Sprache im Browser (aus `window.location.pathname`,
 * Fallback `document.documentElement.lang`, Standard je nach aktivem Brand).
 */
export function getCurrentLocale(): Locale {
  if (localeOverride) return localeOverride;
  if (typeof window !== 'undefined' && window.location?.pathname) {
    return getLocaleFromPath(window.location.pathname);
  }
  if (typeof document !== 'undefined') {
    const lang = (document.documentElement?.lang || '').toLowerCase();
    if (lang.startsWith('en')) return 'en';
    if (lang.startsWith('de')) return 'de';
  }
  return getDefaultLocale();
}

/**
 * Gibt den lokalisierten Pfad für einen bekannten Routen-Schlüssel zurück.
 * Für rein deutsche Seiten (`en === null`) wird der deutsche Pfad zurückgegeben.
 */
export function getLocalizedRoute(
  key: RouteKey,
  locale: Locale,
  brandId: BrandId = ACTIVE_BRAND.id,
): string {
  if (
    localeOverride === null &&
    brandId === 'sugarpush' &&
    locale === 'en' &&
    typeof window !== 'undefined'
  ) {
    const pub = getPublicLocaleFromPath(window.location.pathname, brandId);
    if (pub === 'fr' || pub === 'pl') {
      const ml = SUGARPUSH_MULTILANG_ROUTE_SLUGS[key]?.[pub];
      if (ml) return ml;
    }
  }
  const mappings = getRouteMappings(brandId);
  const found = mappings.find((r) => r.key === key);
  const fallbackHome = brandId === 'sugarpush' ? (locale === 'de' ? '/de/' : '/') : locale === 'en' ? '/en/' : '/';
  if (!found) return fallbackHome;
  if (locale === 'en' && found.en) return found.en;
  return found.de;
}

/**
 * Prüft, ob für den aktuellen Pfad eine echte zweisprachige Gegenseite existiert
 * (z. B. true für `/events/<slug>/` & `/en/events/<slug>/`, false für `/stats/` oder `/veranstalter/`).
 */
export function hasAlternateLocaleRoute(
  pathname: string,
  brandId: BrandId = ACTIVE_BRAND.id,
): boolean {
  if (matchEventDetailSlug(pathname, brandId)) return true;
  const norm = normalizePathname(pathname);
  const mappings = getRouteMappings(brandId);
  return mappings.some(
    (route) => route.en !== null && (norm === route.de || norm === route.en),
  );
}

/**
 * Berechnet die passende Ziel-URL beim Sprachwechsel (DE <-> EN)
 * für den aktuellen Pfad. Behält Query-String und Hash optional bei.
 */
export function getAlternateLocalePath(
  pathname: string,
  targetLocale: Locale,
  search = '',
  hash = '',
  brandId: BrandId = ACTIVE_BRAND.id,
): string {
  const norm = normalizePathname(pathname);
  const proMatch = norm.match(
    brandId === 'sugarpush'
      ? /^\/(de\/)?pros\/([^/]+)\/$/
      : /^\/(en\/)?pros\/([^/]+)\/$/,
  );
  if (proMatch && proMatch[2]) {
    const proLocale: Locale =
      brandId === 'sugarpush'
        ? proMatch[1]
          ? 'de'
          : 'en'
        : proMatch[1]
          ? 'en'
          : 'de';
    if (proLocale === targetLocale) {
      return `${norm}${search}${hash}`;
    }
    const targetPath =
      brandId === 'sugarpush'
        ? targetLocale === 'de'
          ? `/de/pros/${proMatch[2]}/`
          : `/pros/${proMatch[2]}/`
        : targetLocale === 'en'
          ? `/en/pros/${proMatch[2]}/`
          : `/pros/${proMatch[2]}/`;
    return `${targetPath}${search}${hash}`;
  }
  const detailMatch = matchEventDetailSlug(norm, brandId);
  if (detailMatch) {
    if (detailMatch.locale === targetLocale) {
      return `${norm}${search}${hash}`;
    }
    const targetPath =
      brandId === 'sugarpush'
        ? targetLocale === 'de'
          ? `/de/events/${detailMatch.slug}/`
          : `/events/${detailMatch.slug}/`
        : targetLocale === 'en'
          ? `/en/events/${detailMatch.slug}/`
          : `/events/${detailMatch.slug}/`;
    return `${targetPath}${search}${hash}`;
  }
  const current = getLocaleFromPath(norm, brandId);
  if (current === targetLocale) {
    return `${norm}${search}${hash}`;
  }

  const mappings = getRouteMappings(brandId);
  for (const route of mappings) {
    if (targetLocale === 'en' && norm === route.de) {
      const target = route.en ?? (brandId === 'sugarpush' ? '/' : '/en/');
      return `${target}${route.en ? search : ''}${route.en ? hash : ''}`;
    }
    if (targetLocale === 'de' && route.en && norm === route.en) {
      return `${route.de}${search}${hash}`;
    }
  }

  // Fallback für einsprachige Detail- oder Sonderseiten (z. B. /events/<slug>/)
  if (brandId === 'sugarpush') {
    return targetLocale === 'de' ? '/de/' : '/';
  }
  return targetLocale === 'en' ? '/en/' : '/';
}

/**
 * Ermittelt die erste unterstützte Sprache (`de` oder `en`) aus den
 * Browser-Präferenzen (`navigator.languages`). Gibt `null` zurück, wenn
 * keine unterstützte Sprache angegeben ist (z. B. `fr`, `es`, `pl`).
 */
export function detectPreferredBrowserLocale(languages?: readonly string[]): Locale | null {
  const list =
    languages ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []
      : []);
  for (const entry of list) {
    const lower = String(entry || '').trim().toLowerCase();
    if (lower.startsWith('de')) return 'de';
    if (lower.startsWith('en')) return 'en';
  }
  return null;
}

export function getBcp47Locale(locale: PublicLocale): string {
  if (locale === 'fr') return 'fr-FR';
  if (locale === 'pl') return 'pl-PL';
  return locale === 'en' ? 'en-GB' : 'de-DE';
}

export const MONTH_NAMES: Record<Locale, readonly string[]> = {
  de: [
    'Januar',
    'Februar',
    'März',
    'April',
    'Mai',
    'Juni',
    'Juli',
    'August',
    'September',
    'Oktober',
    'November',
    'Dezember',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
};

export const MONTH_SHORT: Record<Locale, readonly string[]> = {
  de: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

export const WEEKDAY_SHORT: Record<Locale, readonly string[]> = {
  de: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export const WEEKDAY_SHORT_DOT: Record<Locale, readonly string[]> = {
  de: ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export const DAY_HEADERS_MON_FIRST: Record<Locale, readonly string[]> = {
  de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};

const MONTH_NAMES_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
] as const;
const MONTH_NAMES_PL = [
  'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
  'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień',
] as const;
const MONTH_SHORT_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'] as const;
const MONTH_SHORT_PL = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'] as const;
const WEEKDAY_SHORT_FR = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'] as const;
const WEEKDAY_SHORT_PL = ['ndz.', 'pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.'] as const;

export function getMonthNames(locale: PublicLocale): readonly string[] {
  if (locale === 'fr') return MONTH_NAMES_FR;
  if (locale === 'pl') return MONTH_NAMES_PL;
  return MONTH_NAMES[locale];
}

export function getMonthShortNames(locale: PublicLocale): readonly string[] {
  if (locale === 'fr') return MONTH_SHORT_FR;
  if (locale === 'pl') return MONTH_SHORT_PL;
  return MONTH_SHORT[locale];
}

export function getWeekdayShortNames(locale: PublicLocale): readonly string[] {
  if (locale === 'fr') return WEEKDAY_SHORT_FR;
  if (locale === 'pl') return WEEKDAY_SHORT_PL;
  return WEEKDAY_SHORT[locale];
}

const COUNTRY_NAMES_DE: Record<string, string> = {
  DE: 'Deutschland',
  AT: 'Österreich',
  CH: 'Schweiz',
  FR: 'Frankreich',
  GB: 'Vereinigtes Königreich',
  UK: 'Vereinigtes Königreich',
  NL: 'Niederlande',
  BE: 'Belgien',
  PL: 'Polen',
  CZ: 'Tschechien',
  HU: 'Ungarn',
  SE: 'Schweden',
  NO: 'Norwegen',
  FI: 'Finnland',
  DK: 'Dänemark',
  IE: 'Irland',
  ES: 'Spanien',
  PT: 'Portugal',
  IT: 'Italien',
  SI: 'Slowenien',
  BG: 'Bulgarien',
  LU: 'Luxemburg',
  SK: 'Slowakei',
  HR: 'Kroatien',
  RO: 'Rumänien',
  GR: 'Griechenland',
  EE: 'Estland',
  LV: 'Lettland',
  LT: 'Litauen',
  EU: 'Europa',
  US: 'USA',
  CA: 'Kanada',
  AU: 'Australien',
  NZ: 'Neuseeland',
  BR: 'Brasilien',
  JP: 'Japan',
  KR: 'Südkorea',
  SG: 'Singapur',
  TW: 'Taiwan',
  IL: 'Israel',
  RU: 'Russland',
  MX: 'Mexiko',
  ZA: 'Südafrika',
  AR: 'Argentinien',
  CL: 'Chile',
  MY: 'Malaysia',
  TH: 'Thailand',
  IN: 'Indien',
  CN: 'China',
  HK: 'Hongkong',
};

const COUNTRY_NAMES_EN: Record<string, string> = {
  DE: 'Germany',
  AT: 'Austria',
  CH: 'Switzerland',
  FR: 'France',
  GB: 'United Kingdom',
  UK: 'United Kingdom',
  NL: 'Netherlands',
  BE: 'Belgium',
  PL: 'Poland',
  CZ: 'Czechia',
  HU: 'Hungary',
  SE: 'Sweden',
  NO: 'Norway',
  FI: 'Finland',
  DK: 'Denmark',
  IE: 'Ireland',
  ES: 'Spain',
  PT: 'Portugal',
  IT: 'Italy',
  SI: 'Slovenia',
  BG: 'Bulgaria',
  LU: 'Luxembourg',
  SK: 'Slovakia',
  HR: 'Croatia',
  RO: 'Romania',
  GR: 'Greece',
  EE: 'Estonia',
  LV: 'Latvia',
  LT: 'Lithuania',
  EU: 'Europe',
  US: 'USA',
  CA: 'Canada',
  AU: 'Australia',
  NZ: 'New Zealand',
  BR: 'Brazil',
  JP: 'Japan',
  KR: 'South Korea',
  SG: 'Singapore',
  TW: 'Taiwan',
  IL: 'Israel',
  RU: 'Russia',
  MX: 'Mexico',
  ZA: 'South Africa',
  AR: 'Argentina',
  CL: 'Chile',
  MY: 'Malaysia',
  TH: 'Thailand',
  IN: 'India',
  CN: 'China',
  HK: 'Hong Kong',
};

const COUNTRY_NAMES_FR: Record<string, string> = {
  DE: 'Allemagne',
  AT: 'Autriche',
  CH: 'Suisse',
  FR: 'France',
  BE: 'Belgique',
  LU: 'Luxembourg',
  NL: 'Pays-Bas',
  PL: 'Pologne',
  CZ: 'Tchéquie',
  SK: 'Slovaquie',
  HU: 'Hongrie',
  LT: 'Lituanie',
  LV: 'Lettonie',
  EE: 'Estonie',
  GB: 'Royaume-Uni',
  UK: 'Royaume-Uni',
  IE: 'Irlande',
  SE: 'Suède',
  NO: 'Norvège',
  FI: 'Finlande',
  DK: 'Danemark',
  ES: 'Espagne',
  PT: 'Portugal',
  IT: 'Italie',
  SI: 'Slovénie',
  HR: 'Croatie',
  BG: 'Bulgarie',
  RO: 'Roumanie',
  GR: 'Grèce',
  UA: 'Ukraine',
  BY: 'Biélorussie',
  RU: 'Russie',
  TR: 'Turquie',
  IL: 'Israël',
  US: 'États-Unis',
  CA: 'Canada',
  MX: 'Mexique',
  BR: 'Brésil',
  AR: 'Argentine',
  AU: 'Australie',
  NZ: 'Nouvelle-Zélande',
  JP: 'Japon',
  KR: 'Corée du Sud',
  CN: 'Chine',
  TW: 'Taïwan',
  SG: 'Singapour',
  HK: 'Hong Kong',
  ZA: 'Afrique du Sud',
};

const COUNTRY_NAMES_PL: Record<string, string> = {
  DE: 'Niemcy',
  AT: 'Austria',
  CH: 'Szwajcaria',
  FR: 'Francja',
  BE: 'Belgia',
  LU: 'Luksemburg',
  NL: 'Holandia',
  PL: 'Polska',
  CZ: 'Czechy',
  SK: 'Słowacja',
  HU: 'Węgry',
  LT: 'Litwa',
  LV: 'Łotwa',
  EE: 'Estonia',
  GB: 'Wielka Brytania',
  UK: 'Wielka Brytania',
  IE: 'Irlandia',
  SE: 'Szwecja',
  NO: 'Norwegia',
  FI: 'Finlandia',
  DK: 'Dania',
  ES: 'Hiszpania',
  PT: 'Portugalia',
  IT: 'Włochy',
  SI: 'Słowenia',
  HR: 'Chorwacja',
  BG: 'Bułgaria',
  RO: 'Rumunia',
  GR: 'Grecja',
  UA: 'Ukraina',
  BY: 'Białoruś',
  RU: 'Rosja',
  TR: 'Turcja',
  IL: 'Izrael',
  US: 'USA',
  CA: 'Kanada',
  MX: 'Meksyk',
  BR: 'Brazylia',
  AR: 'Argentyna',
  AU: 'Australia',
  NZ: 'Nowa Zelandia',
  JP: 'Japonia',
  KR: 'Korea Południowa',
  CN: 'Chiny',
  TW: 'Tajwan',
  SG: 'Singapur',
  HK: 'Hongkong',
  ZA: 'RPA',
};

export function getCountryName(countryCode: string, locale: PublicLocale = 'de'): string {
  const raw = String(countryCode || '').trim().toUpperCase();
  if (locale === 'fr') {
    return COUNTRY_NAMES_FR[raw] || COUNTRY_NAMES_EN[raw] || raw || 'Europe';
  }
  if (locale === 'pl') {
    return COUNTRY_NAMES_PL[raw] || COUNTRY_NAMES_EN[raw] || raw || 'Europa';
  }
  const dict = locale === 'en' ? COUNTRY_NAMES_EN : COUNTRY_NAMES_DE;
  return dict[raw] || raw || (locale === 'en' ? 'Europe' : 'Europa');
}

/**
 * Übersetzt häufige deutsche Wiederholungsangaben (Spalte V `wiederholung`)
 * deterministisch ins Englische.
 */
export function translateRecurrence(raw: string | undefined, locale: Locale): string {
  const text = String(raw || '').trim();
  if (!text || locale === 'de') return text;

  const weekdaysEn: Record<string, string> = {
    montag: 'Monday',
    montags: 'Mondays',
    dienstag: 'Tuesday',
    dienstags: 'Tuesdays',
    mittwoch: 'Wednesday',
    mittwochs: 'Wednesdays',
    donnerstag: 'Thursday',
    donnerstags: 'Thursdays',
    freitag: 'Friday',
    freitags: 'Fridays',
    samstag: 'Saturday',
    samstags: 'Saturdays',
    sonntag: 'Sunday',
    sonntags: 'Sundays',
  };

  const lower = text.toLowerCase();
  if (weekdaysEn[lower]) return weekdaysEn[lower];

  // "Jeden 1. Freitag im Monat" / "Jeden 1. und 3. Samstag im Monat"
  const ordinal = (n: string) => {
    if (n === '1') return '1st';
    if (n === '2') return '2nd';
    if (n === '3') return '3rd';
    return `${n}th`;
  };

  let out = text
    .replace(/\bJeden\s+(\d)\.\s+und\s+(\d)\.\s+(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)\s+im\s+Monat\b/gi, (_, n1: string, n2: string, day: string) => {
      const enDay = weekdaysEn[day.toLowerCase()] ?? day;
      return `Every ${ordinal(n1)} & ${ordinal(n2)} ${enDay} of the month`;
    })
    .replace(/\bJeden\s+(\d)\.\s+(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)\s+im\s+Monat\b/gi, (_, n1: string, day: string) => {
      const enDay = weekdaysEn[day.toLowerCase()] ?? day;
      return `Every ${ordinal(n1)} ${enDay} of the month`;
    })
    .replace(/\bJeden\s+letzten\s+(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)\s+im\s+Monat\b/gi, (_, day: string) => {
      const enDay = weekdaysEn[day.toLowerCase()] ?? day;
      return `Last ${enDay} of the month`;
    })
    .replace(/\bJeden\s+(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)\b/gi, (_, day: string) => {
      const enDay = weekdaysEn[day.toLowerCase()] ?? day;
      return `Every ${enDay}`;
    })
    .replace(/\bAlle\s+2\s+Wochen\b/gi, 'Every 2 weeks')
    .replace(/\bWöchentlich\b/gi, 'Weekly')
    .replace(/\bMonatlich\b/gi, 'Monthly')
    .replace(/\b14-tägig\b/gi, 'Bi-weekly');

  for (const [deWord, enWord] of Object.entries(weekdaysEn)) {
    out = out.replace(new RegExp(`\\b${deWord}\\b`, 'gi'), enWord);
  }

  return out;
}

/**
 * Übersetzt strukturierte Anmeldemodi (Spalte AF `anmeldung_modus`) ins Englische.
 */
export function translateRegistrationMode(raw: string | undefined, locale: Locale): string {
  const text = String(raw || '').trim();
  if (!text || locale === 'de') return text;
  const lower = text.toLowerCase();
  if (lower.includes('ohne partner')) return 'No partner required';
  if (lower.includes('paarweise')) return 'Partner registration required';
  if (lower.includes('solo') && lower.includes('paar')) return 'Solo & couple';
  return text;
}

const LOCATION_TAG_EN: Record<string, string> = {
  parkett: 'Hardwood floor',
  schwingboden: 'Sprung floor',
  tanzboden: 'Dance floor',
  'parkplätze': 'Parking',
  parkplatz: 'Parking',
  'kostenlose parkplätze': 'Free parking',
  klimaanlage: 'Air conditioning',
  klimatisiert: 'Air-conditioned',
  bar: 'Bar',
  barrierefrei: 'Wheelchair accessible',
  garderobe: 'Cloakroom',
  'öpnv-anbindung': 'Public transit',
  'öpnv': 'Public transit',
  'gute öpnv-anbindung': 'Good public transit',
  'direkt am bahnhof': 'Near train station',
  'getränke': 'Drinks available',
  'bistro': 'Bistro',
};

/**
 * Übersetzt häufige Location-Detail-Chips (Spalte AG `location_details`) ins Englische.
 */
export function translateLocationDetailTag(tag: string, locale: Locale): string {
  const clean = String(tag || '').trim();
  if (!clean || locale === 'de') return clean;
  return LOCATION_TAG_EN[clean.toLowerCase()] ?? clean;
}

const DE_DICT = {
  // Navigation & Header
  'nav.ariaMain': 'Hauptnavigation',
  'nav.planner': 'Event-Planer',
  'nav.plannerViewsAria': 'Event-Planer Ansichten',
  'nav.planner.planer.label': 'Event-Planer',
  'nav.planner.planer.sub': 'Jahres-Timeline & Überschneidungs-Check',
  'nav.planner.events.label': 'Alle Events & Termine',
  'nav.planner.events.sub': 'Jahres-Timeline, Filter & Überschneidungs-Check',
  'nav.planner.kalender.label': 'Monatskalender',
  'nav.planner.kalender.sub': 'Großes Monatsraster & Kalender-Export',
  'nav.planner.karte.label': 'Event-Karte',
  'nav.planner.karte.sub': 'Interaktive Karte & Umkreissuche',
  'nav.planner.wsdc.label': 'WSDC & Pro-Events',
  'nav.planner.wsdc.sub': 'Festivals in DE, DACH & Europa',
  'nav.planner.worldMap.label': 'WCS-Weltkarte',
  'nav.planner.worldMap.sub': 'Globale Karte mit Multi-Select-Filtern',
  'nav.planner.pros.label': 'Pro- & Trainer-Radar',
  'nav.planner.pros.sub': 'Workshops & Profile nach Gast-Pro',
  'nav.events': 'Veranstaltungen',
  'nav.history': 'Geschichte',
  'nav.about': 'Über uns',
  'nav.imprint': 'Impressum & Kontakt',
  'nav.shop': 'Shop',
  'nav.submitEvent': 'Veranstaltung melden',
  'nav.submitEventMobile': '+ Veranstaltung melden',
  'nav.bpmTitle': 'BPM-Zähler (Tap-Tempo) öffnen',
  'nav.bpmAria': 'BPM-Zähler öffnen',
  'nav.bpmMobile': 'BPM-Zähler (Tap-Tempo)',
  'nav.themeToLight': 'Zum Hellmodus wechseln',
  'nav.themeToDark': 'Zum Dunkelmodus wechseln',
  'nav.menuOpen': 'Menü öffnen',
  'nav.langSwitchAria': 'Sprache wechseln',
  'nav.langSwitchToEn': 'Switch to English',
  'nav.langSwitchToDe': 'Auf Deutsch wechseln',

  // Footer
  'footer.ariaNav': 'Footer-Navigation',
  'footer.toHome': 'Zur Startseite',
  'footer.scrollTop': 'Nach oben scrollen',
  'footer.toolsHeading': 'Planung & Werkzeuge:',
  'footer.tool.planer': 'Event-Planer',
  'footer.tool.events': 'Alle Events',
  'footer.tool.kalender': 'Monatskalender',
  'footer.tool.karte': 'Event-Karte',
  'footer.tool.wsdc': 'WSDC-Übersicht',
  'footer.tool.worldMap': 'WCS-Weltkarte',
  'footer.tool.pros': 'Pro- & Trainer-Radar',
  'footer.tool.insights': 'Daten-Insights',
  'footer.tool.veranstalter': 'Anbieter & Konditionen',
  'footer.tool.bpm': 'BPM-Zähler',
  'footer.tool.swapBoard': 'Tickets & Partner',
  'footer.tool.netzwerk': 'Szene & Netzwerk',
  'footer.deOnlyHint': '(DE)',

  // Common
  'common.home': 'Startseite',
  'common.close': 'Schließen',
  'common.reset': 'Zurücksetzen',
  'common.resetFilters': 'Filter zurücksetzen',
  'common.loading': 'Veranstaltungen werden geladen …',
  'common.loadError': 'Daten konnten nicht geladen werden:',
  'common.unknownError': 'Unbekannter Fehler',
  'common.today': 'Heute',
  'common.all': 'Alle',
  'common.off': 'Aus',
  'common.more': 'Mehr anzeigen',
  'common.less': 'Weniger anzeigen',
  'common.details': 'Details',
  'common.detailsOpen': 'Event-Detailseite öffnen',
  'common.source': 'Quelle',
  'common.sources': 'Quellen',
  'common.website': 'Website',
  'common.googleMaps': 'Google Maps',
  'common.route': 'Route',
  'common.addToCalendar': 'Zum Kalender',
  'common.showOnMap': 'Auf Karte zeigen',
  'common.mapShort': 'Karte',
  'common.share': 'Teilen',
  'common.copied': 'Link kopiert!',
  'common.subscribeCalendar': 'Kalender abonnieren',
  'common.whatsappDigest': 'WhatsApp-Text',
  'common.csvExport': 'CSV-Export',
  'common.copyLink': 'Filter-Link kopieren',
  'common.linkCopied': 'Link kopiert',

  // Planner Views & Meta
  'planner.view.list': 'Liste',
  'planner.view.timeline': 'Timeline',
  'planner.view.calendar': 'Kalender',
  'planner.view.map': 'Karte',
  'planner.view.aria': 'Planer-Ansicht wechseln',
  'planner.meta.list.breadcrumb': 'Events & Termine',
  'planner.meta.list.heading': 'West Coast Swing Events & Termine',
  'planner.meta.list.desc':
    'Plane dein West-Coast-Swing-Jahr von lokalen Partys bis zu internationalen WSDC-Festivals – kompakt gefiltert und auf einen Blick vergleichbar.',
  'planner.meta.timeline.breadcrumb': 'Event-Planer',
  'planner.meta.timeline.heading': 'West Coast Swing Event-Planer',
  'planner.meta.timeline.desc':
    'Plane dein West-Coast-Swing-Jahr von lokalen Partys bis zu internationalen WSDC-Festivals – entlang der Jahres-Timeline mit direktem Überschneidungs-Check.',
  'planner.meta.calendar.breadcrumb': 'Monatskalender',
  'planner.meta.calendar.heading': 'West Coast Swing Monatskalender & Terminplanung',
  'planner.meta.calendar.desc':
    'Plane dein West-Coast-Swing-Jahr von lokalen Partys bis zu internationalen WSDC-Festivals – Monat für Monat im klaren Terminraster.',
  'planner.meta.map.breadcrumb': 'Event-Karte',
  'planner.meta.map.heading': 'West Coast Swing Event-Karte & Umkreisplanung',
  'planner.meta.map.desc':
    'Plane dein West-Coast-Swing-Jahr von lokalen Partys bis zu internationalen WSDC-Festivals – auf der Event-Karte nach Entfernung, Umkreis und Route.',
  'planner.resultsCountSingle': '{count} Veranstaltung',
  'planner.resultsCountPlural': '{count} Veranstaltungen',
  'planner.activeDatePrefix': 'Datum:',
  'planner.clearDateFilter': 'Datumsfilter entfernen',
  'planner.emptyTitle': 'Keine passenden Veranstaltungen gefunden',
  'planner.emptyBody':
    'Passe deine Filter oder den gewählten Umkreis an – oder setze die Auswahl mit einem Klick zurück.',

  // PlannerFilterBar
  'filter.categories': 'Kategorien',
  'filter.categoriesAria': 'Kategorien filtern (Mehrfachauswahl)',
  'filter.allCategories': 'Alle Kategorien',
  'filter.noCourses': 'Keine Kurse',
  'filter.noCoursesTitle': 'Partys, Workshops und Sonstiges ohne regelmäßige Kurse',
  'filter.cat.party': 'Partys',
  'filter.cat.kurs': 'Kurse',
  'filter.cat.workshop': 'Workshops',
  'filter.cat.sonstiges': 'Sonstiges',
  'filter.homeCityLabel': 'Mein Standort',
  'filter.homeCityAria': 'Heimatstadt für Umkreissuche auswählen',
  'filter.locateMe': 'Standort ermitteln',
  'filter.locating': 'Orte …',
  'filter.regionalLabel': 'Regional',
  'filter.regional.off': 'Aus',
  'filter.regional.offTitle': 'Reguläre Events & Socials ausblenden',
  'filter.regional.local': 'Lokal',
  'filter.regional.localTitle': 'Gewählte Stadt + 15 km Luftlinie',
  'filter.regional.50': '50 km',
  'filter.regional.50Title': 'Bis 50 km Luftlinie ab gewähltem Standort',
  'filter.regional.75': '75 km',
  'filter.regional.75Title': 'Bis 75 km Luftlinie ab gewähltem Standort',
  'filter.regional.100': '100 km',
  'filter.regional.100Title': 'Bis 100 km Luftlinie ab gewähltem Standort',
  'filter.regional.region': 'Region',
  'filter.regional.regionTitle': 'Bis 175 km Luftlinie ab gewähltem Standort',
  'filter.regional.300': '300 km',
  'filter.regional.300Title': 'Bis 300 km Luftlinie ab gewähltem Standort',
  'filter.regional.all': 'Alle',
  'filter.regional.allTitle': 'Alle regulären Events & Socials (ohne Entfernungs-Limit)',
  'filter.proLabel': 'Pro-Events',
  'filter.pro.off': 'Aus',
  'filter.pro.region': 'Region',
  'filter.pro.de': 'DE',
  'filter.pro.dach': 'DACH',
  'filter.pro.eu': 'Europa',
  'filter.pro.all': 'Welt',
  'filter.wsdcLabel': 'WSDC',
  'filter.wsdc.off': 'Aus',
  'filter.wsdc.region': 'Region',
  'filter.wsdc.de': 'DE',
  'filter.wsdc.dach': 'DACH',
  'filter.wsdc.eu': 'Europa',
  'filter.wsdc.all': 'Welt',
  'filter.noSourceWarning':
    'Aktuell ist keine Event-Quelle aktiv. Wähle oben mindestens Regional, Pro-Events oder WSDC.',
  'filter.cityLabel': 'Stadt',
  'filter.allCities': 'Alle Städte',
  'filter.radiusLabel': 'Max. Entfernung',
  'filter.anyRadius': 'Beliebig',
  'filter.radiusUpTo': 'bis {km} km',
  'filter.clubLabel': 'Veranstalter',
  'filter.allClubs': 'Alle Veranstalter',
  'filter.searchPlaceholder': 'Suche nach Event, Ort, Trainer:in …',
  'filter.searchClear': 'Suche leeren',
  'filter.comboboxNoResults': 'Keine Treffer',

  // EventCard
  'card.germanDescHint': '',
  'card.highlight': 'Besonderheit:',
  'card.hero': '🦸 Hero',
  'card.heroTooltip': 'Dieses Event wird von einem Community Hero betreut – Änderungen gehen direkt live.',
  'card.pros': 'Pros:',
  'card.trainers': 'Trainer:innen:',
  'card.trainerYoutubeTitle': 'Videos von {name} (West Coast Swing) auf YouTube suchen',
  'card.registration': 'Anmeldung:',
  'card.location': 'Location:',
  'card.eventHotel': 'Event-Hotel',
  'card.membership': 'Mitgliedschaft:',
  'card.partOf': 'Teil von:',
  'card.relatedParty': 'Zugehörige Party:',
  'card.relatedParties': 'Zugehörige Partys:',
  'card.organizerCompare': 'Konditionen vergleichen',
  'card.sessionBadge': 'Termin {index}/{total}',
  'card.sessionsCount': '{count} Termine',
  'card.distanceApprox': 'ca. {km}',
  'card.category.party': 'Social',
  'card.category.kurs': 'Kurs',
  'card.category.workshop': 'Workshop',
  'card.category.festival': 'Festival',
  'card.category.sonstiges': 'Sonstiges',
  'card.badge.wsdc': '★ WSDC-Festival',
  'card.badge.wsdcShort': '★ WSDC',
  'card.badge.pro': '★ Pro-Event',

  // YearTimeline
  'timeline.yearAll': 'Alle Jahre',
  'timeline.monthAll': 'Alle Monate',
  'timeline.onlyConflicts': 'Nur Überschneidungen',
  'timeline.includeRecurring': 'Wöchentliche Kurse',
  'timeline.conflictWeekend': 'Überschneidung am selben Wochenende',
  'timeline.conflictDay': 'Überschneidung am selben Tag',
  'timeline.conflictCount': '{count} Überschneidungen',
  'timeline.conflictMonths': 'in {count} Monaten',
  'timeline.emptyTitle': 'Keine datierten Events in dieser Auswahl',
  'timeline.emptyBody':
    'Passe Jahr, Monat oder Quellen-Filter an – oder schalte wöchentliche Kurse ein.',
  'timeline.hiddenRecurringHint':
    '{count} wöchentliche Kursserien ausgeblendet (über „Wöchentliche Kurse“ einblendbar).',
  'timeline.hiddenUndatedHint':
    '{count} fortlaufende Angebote ohne Startdatum (in der Listenansicht sichtbar).',
  'timeline.eventsInMonth': '{count} Termine',
  'timeline.eventInMonth': '1 Termin',
  'timeline.monthly': 'Monatlich',
  'timeline.weekly': 'Wöchentlich',
  'timeline.session': 'Termin {index}/{total}',

  // MonthCalendar
  'calendar.title': 'Monatskalender',
  'calendar.prevMonth': 'Vorheriger Monat',
  'calendar.nextMonth': 'Nächster Monat',
  'calendar.today': 'Heute',
  'calendar.fullscreenOpen': 'Vollbild öffnen',
  'calendar.fullscreenClose': 'Vollbild schließen',
  'calendar.openFullPage': 'Großer Kalender ↗',
  'calendar.dayDetailsEmpty': 'Keine Termine an diesem Tag.',
  'calendar.applyToList': 'In Liste filtern',
  'calendar.selectedDayTitle': 'Termine am {date}',
  'calendar.moreEvents': '+{count} weitere',
  'calendar.eventsCount': '{count} Termine',
  'calendar.eventCount': '1 Termin',

  // EventMap
  'map.title': 'Event-Karte',
  'map.fullscreenOpen': 'Vollbild öffnen',
  'map.fullscreenClose': 'Vollbild schließen',
  'map.openFullPage': 'Große Karte ↗',
  'map.fitBounds': 'Alle Treffer zeigen',
  'map.eventsOnMap': '{count} Events auf der Karte',
  'map.popupEventSingle': 'Termin',
  'map.popupEventPlural': 'Termine',
  'map.popupFromHannover': 'ca. {km} ab Hannover',
  'map.legend.wsdc': 'WSDC',
  'map.legend.pro': 'Pro-Event',
  'map.legend.party': 'Social',
  'map.legend.kurs': 'Kurs',
  'map.legend.workshop': 'Workshop',

  // CalendarExportMenu & SubscribeModal
  'calExport.google': 'Google Kalender',
  'calExport.ics': 'Apple / Outlook (.ics)',
  'calSubscribe.title': 'Kalender abonnieren (.ics)',
  'calSubscribe.subtitle':
    'Abonniere automatisch aktualisierte West-Coast-Swing-Kalender direkt in Apple Kalender, Google Kalender oder Outlook.',
  'calSubscribe.copyUrl': 'Feed-URL kopieren',
  'calSubscribe.copied': 'Kopiert!',
  'calSubscribe.openWebcal': 'In Kalender-App öffnen',

  // BPM Page & Counter
  'bpm.breadcrumb': 'BPM-Zähler',
  'bpm.heading': 'West Coast Swing BPM-Zähler',
  'bpm.lead':
    'Miss das Tempo jedes Songs in Sekunden per Touch, Mausklick oder Leertaste – inklusive direkter Einordnung in die typischen West-Coast-Swing-Tempo-Zonen.',
  'bpm.zonesEyebrow': 'Orientierung für Training & Party',
  'bpm.zonesHeading': 'Typische WCS-Tempo-Zonen',
  'bpm.zone.slow.title': 'Langsam / Blues',
  'bpm.zone.slow.desc': 'Gefühlvoll, viel Raum für Styling, Delays und musikalische Pausen.',
  'bpm.zone.mid.title': 'Wohlfühl-Tempo',
  'bpm.zone.mid.desc': 'Der klassische Sweet-Spot für Social Dancing, Kurse und Workshops.',
  'bpm.zone.upbeat.title': 'Upbeat / Pop',
  'bpm.zone.upbeat.desc': 'Schwungvoll und dynamisch – ideal für knackige Anker und kürzere Schritte.',
  'bpm.zone.fast.title': 'Schnell / Hustle-Zone',
  'bpm.zone.fast.desc': 'Hohes Tempo für kleine Schritte, kompakte Slots und viel Energie.',
  'bpm.tapButton': 'Im Takt tippen',
  'bpm.tapSub': 'Klick, Touch oder Leertaste',
  'bpm.tapsCount': '{count} Taps',
  'bpm.reset': 'Zurücksetzen',
  'bpm.readyHint': 'Tippe mindestens 2× im Takt der Musik …',
  'bpm.card.musicEyebrow': 'Musik & Training',
  'bpm.card.musicTitle': 'Community Spotify-Playlist ↗',
  'bpm.card.musicDesc':
    'Direkt aktuelle West-Coast-Swing-Songs anhören und das Tempo testen.',
  'bpm.card.plannerEyebrow': 'Termin- & Reiseplanung',
  'bpm.card.plannerTitle': 'Event-Planer →',
  'bpm.card.plannerDesc':
    'Jahres-Timeline, Liste, Monatskalender & Event-Karte per Tab umschalten.',
  'bpm.card.orgsEyebrow': 'Regionaler Vergleich',
  'bpm.card.orgsTitle': 'Anbieter & Konditionen →',
  'bpm.card.orgsDesc':
    'Vereine & Tanzschulen rund um Hannover inkl. Mitgliedschaften im Überblick.',

  // Homepage Hero & Sections (EN-friendly & DE exact)
  'home.heroBadge': 'Hannover, Deutschland & Europa',
  'home.heroTitle': 'West Coast Swing Hannover & Region',
  'home.heroLead':
    'Alle West Coast Swing Partys, Kurse, Workshops, Pro-Events und WSDC-Festivals in Hannover, Deutschland und Europa – live gepflegt mit Event-Planer, Kalender und Karte.',
  'home.ctaPlanner': 'Zum Event-Planer',
  'home.ctaWsdc': 'WSDC-Übersicht',
  'home.ctaWhatsApp': 'WhatsApp-Gruppe',
  'home.ctaSubmit': 'Event melden',
  'home.eventsHeading': 'Veranstaltungen & Termine',
  'home.eventsSub':
    'Filtere nach Kategorie, Stadt, Umkreis, Pro-Events oder WSDC-Festivals in ganz Europa.',
  'home.noticeTitle': 'Hinweis zu Terminen & Quellen',
  'home.noticeBody':
    'Alle Termine werden redaktionell recherchiert und laufend aktualisiert. Bitte prüfe vor der Anreise kurz die offizielle Veranstalter-Website auf kurzfristige Änderungen.',
  'home.sidebar.calendar': 'Kalender',
  'home.sidebar.map': 'Karte',

  // HistorySection (Was ist West Coast Swing?)
  'history.eyebrow': 'Der Tanz & seine Wurzeln',
  'history.heading': 'Was ist West Coast Swing?',
  'history.lead':
    'West Coast Swing (WCS) ist ein moderner, geschmeidiger Paartanz auf einer gedachten Linie (dem „Slot“). Er lebt von kreativer Improvisation, direkter Musikalität und einem entspannten Miteinander auf der Tanzfläche.',
  'history.card1.title': 'Wurzeln im Lindy Hop',
  'history.card1.body':
    'Entstanden in den 1930er- und 1940er-Jahren an der US-amerikanischen Westküste aus dem Lindy Hop (geprägt u. a. durch Dean Collins und Skippy Blair), entwickelte sich WCS von einem Swing-Tanz zu einem extrem vielseitigen Social Dance – seit 1988 sogar offizieller Staatstanz Kaliforniens.',
  'history.card2.title': 'Dialog statt starrer Choreo',
  'history.card2.body':
    'Im West Coast Swing gibt es keine auswendig gelernten Folgen. Leader und Follower gestalten den Tanz gemeinsam als Gespräch zur Musik – inklusive freier Rollenwahl (All-Skate / Switch) und häufigem Partnerwechsel auf Partys.',
  'history.card3.title': 'Moderne Musik & Improvisation',
  'history.card3.body':
    'Getanzt wird zu fast allem im 4/4-Takt: aktueller Pop, R&B, Funk, Soul, Blues, Acoustic-Cover oder moderner Swing. Hör direkt in unsere Community-Playlist rein:',
  'history.spotifyOpen': 'In Spotify öffnen ↗',
  'history.spotifyConsent': 'Beim Laden des Players wird eine Verbindung zu Spotify aufgebaut.',
  'history.spotifyLoadBtn': 'Spotify-Player laden',
  'history.bpmBtn': 'Song-Tempo messen (BPM-Zähler)',

  // CommunitySongPlayer
  'song.errorEmpty': 'Aktuell keine Songs in der Playlist verfügbar.',
  'song.errorLoad': 'Playlist konnte gerade nicht geladen werden.',
  'song.errorPreview': 'Vorschau konnte nicht abgespielt werden.',
  'song.openSpotifyPlaylist': 'Playlist in Spotify öffnen ↗',
  'song.pause': 'Pausieren',
  'song.play': 'Abspielen',
  'song.badge': '🎲 Zufälliger Community-Song · Hörprobe',
  'song.next': 'Nächster',
  'song.spotifyTitle': 'Diesen Song in der Community-Playlist auf Spotify öffnen',
  'song.closeAria': 'Community-Song-Player schließen',

  // ImpressumSection (Impressum, Datenschutz & Kontakt)
  'imprint.eyebrow': 'Rechtliches & Transparenz',
  'imprint.heading': 'Impressum & Kontakt',
  'imprint.legalTitle':
    'Angaben & redaktionell Verantwortlicher gemäß § 5 DDG und § 18 Abs. 2 MStV',
  'imprint.country': 'Deutschland',
  'imprint.liabilityTitle': 'Haftung für Veranstaltungsinhalte & Links',
  'imprint.liabilityBody':
    'Alle Termine, Kurse und Workshops werden sorgfältig aus öffentlichen Vereins-, Tanzschul- und Community-Ankündigungen zusammengetragen. Alle Angaben erfolgen ohne Gewähr – verbindlich sind stets die Informationen auf den verlinkten Seiten der jeweiligen Veranstalter.',
  'imprint.privacyTitle': 'Datenschutz',
  'imprint.privacyFormsLabel': 'Formulare & Kontaktanfragen:',
  'imprint.privacyFormsBody':
    'Wenn du freiwillig ein Formular absendest (Veranstaltung melden, WhatsApp-Beitritt oder Kontaktformular), werden deine eingegebenen Daten ausschließlich zur Bearbeitung deiner Anfrage verarbeitet. Die technische Übermittlung und Speicherung erfolgt über Dienste der Google Ireland Limited.',
  'imprint.privacyFormsBodyNoWhatsApp':
    'Wenn du freiwillig ein Formular absendest (Veranstaltung melden oder Kontaktformular), werden deine eingegebenen Daten ausschließlich zur Bearbeitung deiner Anfrage verarbeitet. Die technische Übermittlung und Speicherung erfolgt über Dienste der Google Ireland Limited.',
  'imprint.privacyUmamiLabel': 'Zugriffsstatistiken (Umami):',
  'imprint.privacyUmamiBodyPre': 'Zur datensparsamen Reichweitenmessung nutzt diese Webseite ',
  'imprint.privacyUmamiBodyMid': '. Dabei werden ',
  'imprint.privacyUmamiNoCookies': 'keine Cookies',
  'imprint.privacyUmamiBodyPost':
    ' gesetzt und keine personenbezogenen Nutzerprofile erstellt; es werden lediglich anonymisierte, aggregierte Nutzungsdaten (z. B. Seitenaufrufe, Gerätetyp und verweisende Webseite) erfasst.',
  'imprint.privacyCloudflareLabel': 'Zugriffsstatistiken (Cloudflare Web Analytics):',
  'imprint.privacyCloudflareBodyMid': ' (Cloudflare, Inc.). Dabei werden ',
  'imprint.privacyMapsLabel': 'Interaktive Karte & Google Maps:',
  'imprint.privacyMapsBody':
    'Zur Anzeige der interaktiven Veranstaltungskarte werden Kartenkacheln über OpenStreetMap geladen. Über die Schaltflächen „Google Maps“ bzw. „Route“ verlässt du diese Webseite und wechselst direkt zum externen Dienst Google Maps.',
  'imprint.privacyResultsLabel': 'Statistische Auswertungen aus öffentlichen Turnierergebnissen:',
  'imprint.privacyResultsBody':
    'Für statistische Inhalte und Funktionen auf dieser Website werten wir öffentlich zugängliche Wettbewerbsergebnisse von Drittplattformen aus, zum Beispiel eepro.com und scoring.dance. Die Daten verarbeiten wir nur kurz und automatisiert, um daraus zusammengefasste Kennzahlen zu berechnen, etwa Durchschnittswerte oder Verteilungen. Einzelne Datensätze speichern wir dabei nicht, und schon gar keine Namen. Veröffentlicht werden nur Kennzahlen, die keine Rückschlüsse auf einzelne Personen zulassen. Rechtsgrundlage ist unser berechtigtes Interesse an statistischen Informationen für die West-Coast-Swing-Community (Art. 6 Abs. 1 lit. f DSGVO in Verbindung mit Art. 89 DSGVO). Wenn du dieser Verarbeitung widersprechen möchtest, genügt eine kurze Nachricht über unser Kontaktformular.',
  'imprint.legalNoticeEn': '',
  'imprint.contactTitle': 'Direkte Nachricht senden',
  'imprint.contactSub':
    'Fragen, Korrekturen zu einem Termin oder Anregungen zur Seite? Schreib uns gerne direkt.',
  'imprint.contactName': 'Dein Name *',
  'imprint.contactEmail': 'Deine E-Mail-Adresse *',
  'imprint.contactSubject': 'Betreff',
  'imprint.contactSubjectPlaceholder': 'z. B. Termin-Korrektur oder Frage',
  'imprint.contactMessage': 'Nachricht *',
  'imprint.contactSubmit': 'Nachricht absenden',
  'imprint.contactSubmitting': 'Wird gesendet...',
  'imprint.contactSuccess': 'Vielen Dank! Deine Nachricht wurde erfolgreich versendet.',
  'imprint.contactErrorWithMsg': 'Senden fehlgeschlagen: {msg}',
  'imprint.contactErrorFallback': 'Senden fehlgeschlagen. Bitte versuche es später erneut.',

  // MeldenPage (Standalone /melden/ & /en/submit/)
  'melden.breadcrumb': 'Veranstaltung melden',
  'melden.heading': 'West Coast Swing Event oder Kurs melden',
  'melden.lead':
    'Wähle einfach den passenden Weg: in 10 Sekunden einen Link teilen, schnell ein Social ankündigen oder alle Details für den Kalender eintragen.',

  // SubmitEventModal
  'submit.title': 'Veranstaltung oder Kurs melden',
  'submit.subtitle':
    'Dein Vorschlag wird geprüft und anschließend im Live-Kalender freigeschaltet.',
  'submit.chooseSubtitle': 'Was möchtest du eintragen? Wähle den passenden Weg:',
  'submit.backToChooser': '← Andere Meldeart wählen',
  'submit.switchToDetailed': 'Mehr Details vorhanden? Ausführlich melden →',
  'submit.copyLink': 'Link kopieren',
  'submit.linkCopied': '✓ Kopiert',
  'submit.tab.form': 'Formular',
  'submit.tab.preview': 'Vorschau',
  'submit.preview.modeDetail': 'Detail',
  'submit.preview.modeCard': 'Liste',
  'submit.preview.banner': 'Vorschau – deine Meldung ist noch nicht abgesendet.',
  'submit.preview.loading': 'Vorschau wird geladen…',
  'submit.preview.error': 'Die Vorschau konnte gerade nicht erstellt werden.',
  'submit.preview.placeholderTitle': 'Titel deiner Veranstaltung',
  'submit.preview.placeholderOrganizer': 'Veranstalter',
  'submit.preview.placeholderLocation': 'Adresse oder Tanzschule',
  'submit.preview.placeholderSchedule': 'z. B. 19:30 – 23:00 Uhr',
  'submit.preview.openLinksHint': 'Links und Teilen-Aktionen sind in der Vorschau deaktiviert.',
  'submit.mode.social.title': 'Social / Party',
  'submit.mode.social.badge': 'Schnellmeldung · 20 Sek.',
  'submit.mode.social.desc': 'Erst nur Datum, Uhrzeit & Ort bekannt? Perfekt als Save the Date.',
  'submit.mode.kurs.title': 'Regelmäßiger Kurs',
  'submit.mode.kurs.badge': 'Wöchentlich / Rhythmus',
  'submit.mode.kurs.desc': 'Wochentag, Startdatum – befristet oder fortlaufend.',
  'submit.mode.workshop.title': 'Workshop / Festival',
  'submit.mode.workshop.badge': 'Ein- oder mehrtägig',
  'submit.mode.workshop.desc': 'Start- & Enddatum, Trainer*innen und ggf. offene Party.',
  'submit.mode.detailed.title': 'Ausführlich / Sonstiges',
  'submit.mode.detailed.badge': 'Alle Felder',
  'submit.mode.detailed.desc': 'Ideal, wenn es keine eigene Website oder Online-Infos gibt.',
  'submit.mode.link.title': 'Link oder Flyer teilen',
  'submit.mode.link.badge': '10 Sek. · URL oder Bild per Drag & Drop',
  'submit.mode.link.desc':
    'Event online entdeckt oder als WhatsApp-/Story-Flyer bekommen? URL einfügen oder Bild hochladen – wir tragen die Details nach.',
  'submit.section.basics': 'Eckdaten',
  'submit.section.venue': 'Ort, Preis & Rahmen',
  'submit.section.details': 'Beschreibung & optionale Links',
  'submit.section.detailsHint': 'Links sind optional – ideal, wenn keine Website existiert.',
  'submit.evTitle': 'Titel der Veranstaltung / des Kurses *',
  'submit.evTitleOptional': 'Titel (optional)',
  'submit.evTitlePlaceholder': 'z. B. WCS Social Dance',
  'submit.evTitleSocialPlaceholder': 'Leer lassen → „WCS Social (<Ort>)“',
  'submit.evTitleLinkPlaceholder': 'z. B. Sommer-Party in Hannover',
  'submit.evClub': 'Verein / Tanzschule / Organisator *',
  'submit.evClubOptional': 'Verein / Veranstalter (optional)',
  'submit.evClubPlaceholder': 'z. B. SPOKUSA e.V.',
  'submit.evCategory': 'Kategorie',
  'submit.cat.party': 'Party / Social',
  'submit.cat.kurs': 'Kurs',
  'submit.cat.workshop': 'Workshop',
  'submit.cat.festival': 'Festival / Weekender',
  'submit.cat.sonstiges': 'Sonstiges',
  'submit.evSchedule': 'Uhrzeit / Rhythmus *',
  'submit.evScheduleTime': 'Uhrzeit *',
  'submit.evSchedulePlaceholder': 'z. B. 20:00 – 00:00 Uhr oder dienstags 19:30',
  'submit.evScheduleTimePlaceholder': 'z. B. 20:00 Uhr oder 19:30 – 23:30 Uhr',
  'submit.evRecurrence': 'Wochentag / Rhythmus *',
  'submit.evRecurrenceOther': 'Sonstiger Rhythmus...',
  'submit.evCustomRecurrence': 'Rhythmus angeben *',
  'submit.evCustomRecurrencePlaceholder': 'z. B. Jeden 1. Mittwoch im Monat',
  'submit.weekday.mon': 'Montags',
  'submit.weekday.tue': 'Dienstags',
  'submit.weekday.wed': 'Mittwochs',
  'submit.weekday.thu': 'Donnerstags',
  'submit.weekday.fri': 'Freitags',
  'submit.weekday.sat': 'Samstags',
  'submit.weekday.sun': 'Sonntags',
  'submit.evOngoing': 'Fortlaufend (kein Enddatum)',
  'submit.evDate': 'Startdatum (leer bei laufendem Kurs)',
  'submit.evDateRequired': 'Datum *',
  'submit.evStartDateRequired': 'Startdatum *',
  'submit.evStartDateOptional': 'Startdatum (optional)',
  'submit.evEndDate': 'Enddatum (optional, Mehrtages-Event)',
  'submit.evEndDateCourse': 'Enddatum (optional, bei befristetem Kurs)',
  'submit.evCity': 'Stadt *',
  'submit.evCityOther': 'Sonstige Stadt...',
  'submit.evCityAddNew': '+ Neue Stadt',
  'submit.evCityBackToList': '← Aus Liste',
  'submit.evCustomCity': 'Stadtname *',
  'submit.evCustomCityPlaceholder': 'z. B. Lüneburg oder Paderborn',
  'submit.evLocation': 'Adresse',
  'submit.evLocationRequired': 'Adresse *',
  'submit.evLocationPlaceholder': 'z. B. Straße, PLZ, Stadt oder Google-Maps-Link',
  'submit.evMapsResolving': 'Löse Google-Maps-Link auf …',
  'submit.evMapsResolved': 'Aus Google Maps erkannt: {address}',
  'submit.evMapsOriginalSaved': 'Original-Link wird für die Prüfung mitgespeichert.',
  'submit.evMapsCityAutoSelected': 'Stadt automatisch auf {city} gesetzt.',
  'submit.evMapsUndo': 'Rückgängig',
  'submit.evMapsError': 'Google-Maps-Link konnte nicht automatisch aufgelöst werden – der Link wird für die Prüfung mitgespeichert.',
  'submit.evPrice': 'Preis / Eintritt',
  'submit.evPricePlaceholder': 'z. B. 10 € oder Vereinsmitgliedschaft',
  'submit.evTrainers': 'Trainer*innen / DJs (optional)',
  'submit.evRegistrationMode': 'Anmeldung (optional)',
  'submit.regMode.none': 'Keine Angabe',
  'submit.regMode.soloOk': 'Ohne Partner möglich',
  'submit.regMode.couple': 'Paarweise Anmeldung',
  'submit.regMode.both': 'Solo & Paar',
  'submit.evOpenParty': 'Inklusive offener Party (auch ohne Workshop-Ticket besuchbar)',
  'submit.evWebsite': 'Website-Link (optional)',
  'submit.evRegistration': 'Anmelde- / Ticket-Link (optional)',
  'submit.evUrl': 'Weitere Quelle (z. B. Facebook-Post, optional)',
  'submit.evUrlRequired': 'Link zur Veranstaltung *',
  'submit.evDescription': 'Kurzbeschreibung',
  'submit.evNoteOptional': 'Kurze Notiz (optional)',
  'submit.evNoteSocialPlaceholder': 'z. B. Save the Date, Preis & weitere Infos folgen.',
  'submit.evNoteLinkPlaceholder': 'Optional: kurzer Hinweis, was man auf der Seite findet.',
  'submit.evEmail': 'Deine E-Mail für Rückmeldung (optional)',
  'submit.evEmailPlaceholder': 'name@beispiel.de',
  'submit.evEmailHint':
    'Nur für die Info zu Freigabe oder Ablehnung – wird nicht veröffentlicht.',
  'submit.submitBtn': 'Zur Prüfung einreichen',
  'submit.submittingBtn': 'Wird gesendet...',
  'submit.success':
    'Vielen Dank! Dein Vorschlag wurde gespeichert (Status „prüfen“) und wird bald freigeschaltet.',
  'submit.successHero':
    'Danke, Community Hero! \ud83e\uddb8 Wir haben dir eine E-Mail geschickt \u2013 sobald du dort auf den Best\u00e4tigungs-Link klickst, geht dein Event sofort live.',
  'submit.errorWithMsg': 'Fehler beim Senden: {msg}',
  'submit.errorFallback': 'Fehler beim Senden. Bitte versuche es später erneut.',

  // WhatsAppModal
  'whatsapp.title': 'WhatsApp-Community beitreten',
  'whatsapp.subtitle':
    'Zum Schutz vor Spam erfolgt die Aufnahme manuell durch die Community-Admins.',
  'whatsapp.name': 'Dein Name *',
  'whatsapp.phone': 'Mobilnummer (für WhatsApp) *',
  'whatsapp.phonePlaceholder': 'z. B. +49 170 1234567',
  'whatsapp.club': 'Verein / Tanzschule / Erfahrung (optional)',
  'whatsapp.clubPlaceholder': 'z. B. Einsteiger oder SPOKUSA',
  'whatsapp.note': 'Kurze Nachricht (optional)',
  'whatsapp.submitBtn': 'Beitrittsanfrage absenden',
  'whatsapp.submittingBtn': 'Wird gesendet...',
  'whatsapp.success':
    'Anfrage eingegangen! Ein Admin fügt dich zeitnah zur WhatsApp-Community hinzu.',
  'whatsapp.errorWithMsg': 'Senden fehlgeschlagen: {msg}',
  'whatsapp.errorFallback': 'Senden fehlgeschlagen. Bitte versuche es später erneut.',

  // SearchableCityCombobox
  'combobox.searchPlaceholder': 'Stadt suchen...',
  'combobox.emptyText': 'Keine passende Stadt gefunden.',

  // NetzwerkPage (Szene & Netzwerk)
  'network.breadcrumb': 'Szene & Netzwerk',
  'network.heading': 'Szene, Partner & weiterführende Links',
  'network.lead':
    'Kuratierte Empfehlungen rund um West Coast Swing, die Swing-Tanzszene in Hannover und nützliche deutschsprachige Anlaufstellen für Tänzerinnen und Tänzer.',
  'network.topicsAria': 'Schwerpunkte',
  'network.visitWebsite': 'Website besuchen',
  'network.ctaHeading': 'Regionale Tanzschulen, Vereine & weitere Empfehlungen',
  'network.ctaBody':
    'Alle West-Coast-Swing-Vereine und Tanzschulen in Hannover & Region findest du gebündelt in unserer Anbieter-Übersicht. Kennst du eine weitere hilfreiche Szene-Seite? Schreib uns gern über das Kontaktformular.',
  'network.ctaOrganizers': 'Anbieter & Konditionen →',
  'network.ctaSuggest': 'Seite vorschlagen →',
} as const;

export type TranslationKey = keyof typeof DE_DICT;

const EN_DICT: Record<TranslationKey, string> = {
  // Navigation & Header
  'nav.ariaMain': 'Main navigation',
  'nav.planner': 'Event Planner',
  'nav.plannerViewsAria': 'Event Planner views',
  'nav.planner.planer.label': 'Event Planner',
  'nav.planner.planer.sub': 'Year timeline & weekend conflict check',
  'nav.planner.events.label': 'All Events & Dates',
  'nav.planner.events.sub': 'Year timeline, filters & conflict check',
  'nav.planner.kalender.label': 'Month Calendar',
  'nav.planner.kalender.sub': 'Monthly grid & calendar export',
  'nav.planner.karte.label': 'Event Map',
  'nav.planner.karte.sub': 'Interactive map & radius search',
  'nav.planner.wsdc.label': 'WSDC & Pro Events',
  'nav.planner.wsdc.sub': 'Festivals in Germany, DACH & Europe',
  'nav.planner.worldMap.label': 'WCS World Map',
  'nav.planner.worldMap.sub': 'Global map with multi-select filters',
  'nav.planner.pros.label': 'Pro & Teacher Radar',
  'nav.planner.pros.sub': 'Workshops & profiles by guest pro',
  'nav.events': 'Events',
  'nav.history': 'History',
  'nav.about': 'About',
  'nav.imprint': 'Contact & Imprint',
  'nav.shop': 'Shop',
  'nav.submitEvent': 'Submit event',
  'nav.submitEventMobile': '+ Submit event',
  'nav.bpmTitle': 'Open BPM Counter (Tap Tempo)',
  'nav.bpmAria': 'Open BPM Counter',
  'nav.bpmMobile': 'BPM Counter (Tap Tempo)',
  'nav.themeToLight': 'Switch to light mode',
  'nav.themeToDark': 'Switch to dark mode',
  'nav.menuOpen': 'Open menu',
  'nav.langSwitchAria': 'Switch language',
  'nav.langSwitchToEn': 'Switch to English',
  'nav.langSwitchToDe': 'Auf Deutsch wechseln',

  // Footer
  'footer.ariaNav': 'Footer navigation',
  'footer.toHome': 'Back to homepage',
  'footer.scrollTop': 'Scroll to top',
  'footer.toolsHeading': 'Planning & Tools:',
  'footer.tool.planer': 'Event Planner',
  'footer.tool.events': 'All Events',
  'footer.tool.kalender': 'Month Calendar',
  'footer.tool.karte': 'Event Map',
  'footer.tool.wsdc': 'WSDC Overview',
  'footer.tool.worldMap': 'WCS World Map',
  'footer.tool.pros': 'Pro & Teacher Radar',
  'footer.tool.insights': 'WCS Insights',
  'footer.tool.veranstalter': 'Clubs & Schools (DE)',
  'footer.tool.bpm': 'BPM Counter',
  'footer.tool.swapBoard': 'Tickets & Partners',
  'footer.tool.netzwerk': 'Scene & Network',
  'footer.deOnlyHint': '(DE)',

  // Common
  'common.home': 'Home',
  'common.close': 'Close',
  'common.reset': 'Reset',
  'common.resetFilters': 'Reset filters',
  'common.loading': 'Loading events …',
  'common.loadError': 'Could not load event data:',
  'common.unknownError': 'Unknown error',
  'common.today': 'Today',
  'common.all': 'All',
  'common.off': 'Off',
  'common.more': 'Show more',
  'common.less': 'Show less',
  'common.details': 'Details',
  'common.detailsOpen': 'Open event details',
  'common.source': 'Source',
  'common.sources': 'Sources',
  'common.website': 'Website',
  'common.googleMaps': 'Google Maps',
  'common.route': 'Directions',
  'common.addToCalendar': 'Add to calendar',
  'common.showOnMap': 'Show on map',
  'common.mapShort': 'Map',
  'common.share': 'Share',
  'common.copied': 'Link copied!',
  'common.subscribeCalendar': 'Subscribe to calendar',
  'common.whatsappDigest': 'WhatsApp text',
  'common.csvExport': 'CSV export',
  'common.copyLink': 'Copy filter link',
  'common.linkCopied': 'Link copied',

  // Planner Views & Meta
  'planner.view.list': 'List',
  'planner.view.timeline': 'Timeline',
  'planner.view.calendar': 'Calendar',
  'planner.view.map': 'Map',
  'planner.view.aria': 'Switch planner view',
  'planner.meta.list.breadcrumb': 'Events & Dates',
  'planner.meta.list.heading': 'West Coast Swing Events & Socials',
  'planner.meta.list.desc':
    'Plan your West Coast Swing year from local socials to international WSDC festivals – cleanly filtered and easy to compare.',
  'planner.meta.timeline.breadcrumb': 'Event Planner',
  'planner.meta.timeline.heading': 'West Coast Swing Event Planner',
  'planner.meta.timeline.desc':
    'Plan your West Coast Swing year from local socials to international WSDC festivals – along the annual timeline with automatic overlap detection.',
  'planner.meta.calendar.breadcrumb': 'Month Calendar',
  'planner.meta.calendar.heading': 'West Coast Swing Month Calendar',
  'planner.meta.calendar.desc':
    'Plan your West Coast Swing year from local socials to international WSDC festivals – month by month in a clear calendar grid.',
  'planner.meta.map.breadcrumb': 'Event Map',
  'planner.meta.map.heading': 'West Coast Swing Event Map & Radius Search',
  'planner.meta.map.desc':
    'Plan your West Coast Swing year from local socials to international WSDC festivals – explore by distance, radius, and route on the map.',
  'planner.resultsCountSingle': '{count} event',
  'planner.resultsCountPlural': '{count} events',
  'planner.activeDatePrefix': 'Date:',
  'planner.clearDateFilter': 'Clear date filter',
  'planner.emptyTitle': 'No matching events found',
  'planner.emptyBody':
    'Adjust your filters or distance radius – or reset the selection with one click.',

  // PlannerFilterBar
  'filter.categories': 'Categories',
  'filter.categoriesAria': 'Filter categories (multi-select)',
  'filter.allCategories': 'All categories',
  'filter.noCourses': 'No classes',
  'filter.noCoursesTitle': 'Socials, workshops and other events without regular weekly classes',
  'filter.cat.party': 'Socials',
  'filter.cat.kurs': 'Classes',
  'filter.cat.workshop': 'Workshops',
  'filter.cat.sonstiges': 'Other',
  'filter.homeCityLabel': 'My location',
  'filter.homeCityAria': 'Select home city for distance calculation',
  'filter.locateMe': 'Use my location',
  'filter.locating': 'Locating …',
  'filter.regionalLabel': 'Regional',
  'filter.regional.off': 'Off',
  'filter.regional.offTitle': 'Hide regular events & socials',
  'filter.regional.local': 'Local',
  'filter.regional.localTitle': 'Selected city + 15 km air distance',
  'filter.regional.50': '50 km',
  'filter.regional.50Title': 'Within 50 km air distance from selected location',
  'filter.regional.75': '75 km',
  'filter.regional.75Title': 'Within 75 km air distance from selected location',
  'filter.regional.100': '100 km',
  'filter.regional.100Title': 'Within 100 km air distance from selected location',
  'filter.regional.region': 'Region',
  'filter.regional.regionTitle': 'Within 175 km air distance from selected location',
  'filter.regional.300': '300 km',
  'filter.regional.300Title': 'Within 300 km air distance from selected location',
  'filter.regional.all': 'All',
  'filter.regional.allTitle': 'All regular events & socials across Europe (no distance limit)',
  'filter.proLabel': 'Pro Events',
  'filter.pro.off': 'Off',
  'filter.pro.region': 'Region',
  'filter.pro.de': 'DE',
  'filter.pro.dach': 'DACH',
  'filter.pro.eu': 'Europe',
  'filter.pro.all': 'World',
  'filter.wsdcLabel': 'WSDC',
  'filter.wsdc.off': 'Off',
  'filter.wsdc.region': 'Region',
  'filter.wsdc.de': 'DE',
  'filter.wsdc.dach': 'DACH',
  'filter.wsdc.eu': 'Europe',
  'filter.wsdc.all': 'World',
  'filter.noSourceWarning':
    'No event source is currently active. Enable at least Regional, Pro Events, or WSDC above.',
  'filter.cityLabel': 'City',
  'filter.allCities': 'All cities',
  'filter.radiusLabel': 'Max. distance',
  'filter.anyRadius': 'Any',
  'filter.radiusUpTo': 'up to {km} km',
  'filter.clubLabel': 'Organizer',
  'filter.allClubs': 'All organizers',
  'filter.searchPlaceholder': 'Search event, city, pro …',
  'filter.searchClear': 'Clear search',
  'filter.comboboxNoResults': 'No matches',

  // EventCard
  'card.germanDescHint': 'Description currently in German',
  'card.highlight': 'Highlight:',
  'card.hero': '🦸 Hero',
  'card.heroTooltip': 'This event is run by a Community Hero – changes go live right away.',
  'card.pros': 'Pros:',
  'card.trainers': 'Instructors:',
  'card.trainerYoutubeTitle': 'Search {name} (West Coast Swing) videos on YouTube',
  'card.registration': 'Registration:',
  'card.location': 'Venue:',
  'card.eventHotel': 'Event hotel',
  'card.membership': 'Membership:',
  'card.partOf': 'Part of:',
  'card.relatedParty': 'Related social:',
  'card.relatedParties': 'Related socials:',
  'card.organizerCompare': 'Compare membership terms (DE)',
  'card.sessionBadge': 'Session {index}/{total}',
  'card.sessionsCount': '{count} sessions',
  'card.distanceApprox': 'approx. {km}',
  'card.category.party': 'Social',
  'card.category.kurs': 'Class',
  'card.category.workshop': 'Workshop',
  'card.category.festival': 'Festival',
  'card.category.sonstiges': 'Other',
  'card.badge.wsdc': '★ WSDC Festival',
  'card.badge.wsdcShort': '★ WSDC',
  'card.badge.pro': '★ Pro Event',

  // YearTimeline
  'timeline.yearAll': 'All years',
  'timeline.monthAll': 'All months',
  'timeline.onlyConflicts': 'Overlaps only',
  'timeline.includeRecurring': 'Weekly classes',
  'timeline.conflictWeekend': 'Same-weekend overlap',
  'timeline.conflictDay': 'Same-day overlap',
  'timeline.conflictCount': '{count} overlaps',
  'timeline.conflictMonths': 'in {count} months',
  'timeline.emptyTitle': 'No dated events in this selection',
  'timeline.emptyBody':
    'Adjust year, month, or source filters – or enable weekly classes.',
  'timeline.hiddenRecurringHint':
    '{count} weekly class series hidden (toggle "Weekly classes" to show).',
  'timeline.hiddenUndatedHint':
    '{count} ongoing listings without a start date (visible in List view).',
  'timeline.eventsInMonth': '{count} events',
  'timeline.eventInMonth': '1 event',
  'timeline.monthly': 'Monthly',
  'timeline.weekly': 'Weekly',
  'timeline.session': 'Session {index}/{total}',

  // MonthCalendar
  'calendar.title': 'Month Calendar',
  'calendar.prevMonth': 'Previous month',
  'calendar.nextMonth': 'Next month',
  'calendar.today': 'Today',
  'calendar.fullscreenOpen': 'Open fullscreen',
  'calendar.fullscreenClose': 'Close fullscreen',
  'calendar.openFullPage': 'Full calendar ↗',
  'calendar.dayDetailsEmpty': 'No events on this day.',
  'calendar.applyToList': 'Filter in list',
  'calendar.selectedDayTitle': 'Events on {date}',
  'calendar.moreEvents': '+{count} more',
  'calendar.eventsCount': '{count} events',
  'calendar.eventCount': '1 event',

  // EventMap
  'map.title': 'Event Map',
  'map.fullscreenOpen': 'Open fullscreen',
  'map.fullscreenClose': 'Close fullscreen',
  'map.openFullPage': 'Full map ↗',
  'map.fitBounds': 'Fit all matches',
  'map.eventsOnMap': '{count} events on the map',
  'map.popupEventSingle': 'event',
  'map.popupEventPlural': 'events',
  'map.popupFromHannover': 'approx. {km} from Hannover',
  'map.legend.wsdc': 'WSDC',
  'map.legend.pro': 'Pro Event',
  'map.legend.party': 'Social',
  'map.legend.kurs': 'Class',
  'map.legend.workshop': 'Workshop',

  // CalendarExportMenu & SubscribeModal
  'calExport.google': 'Google Calendar',
  'calExport.ics': 'Apple / Outlook (.ics)',
  'calSubscribe.title': 'Subscribe to calendar (.ics)',
  'calSubscribe.subtitle':
    'Subscribe to automatically updated West Coast Swing calendar feeds in Apple Calendar, Google Calendar, or Outlook.',
  'calSubscribe.copyUrl': 'Copy feed URL',
  'calSubscribe.copied': 'Copied!',
  'calSubscribe.openWebcal': 'Open in calendar app',

  // BPM Page & Counter
  'bpm.breadcrumb': 'BPM Counter',
  'bpm.heading': 'West Coast Swing BPM Counter',
  'bpm.lead':
    'Measure the tempo of any song in seconds by tapping, clicking, or pressing Space – with instant West Coast Swing tempo zone feedback.',
  'bpm.zonesEyebrow': 'Guide for practice & socials',
  'bpm.zonesHeading': 'Typical WCS Tempo Zones',
  'bpm.zone.slow.title': 'Slow / Blues',
  'bpm.zone.slow.desc': 'Expressive, plenty of room for styling, delays, and musical pauses.',
  'bpm.zone.mid.title': 'Sweet Spot',
  'bpm.zone.mid.desc': 'The classic comfort zone for social dancing, classes, and workshops.',
  'bpm.zone.upbeat.title': 'Upbeat / Pop',
  'bpm.zone.upbeat.desc': 'Energetic and bouncy – great for crisp anchors and compact footwork.',
  'bpm.zone.fast.title': 'Fast / Hustle Zone',
  'bpm.zone.fast.desc': 'High tempo calling for small steps, tight slots, and high energy.',
  'bpm.tapButton': 'Tap to the beat',
  'bpm.tapSub': 'Click, touch or press Space',
  'bpm.tapsCount': '{count} taps',
  'bpm.reset': 'Reset',
  'bpm.readyHint': 'Tap at least twice to the beat …',
  'bpm.card.musicEyebrow': 'Music & Practice',
  'bpm.card.musicTitle': 'Community Spotify Playlist ↗',
  'bpm.card.musicDesc':
    'Listen to current West Coast Swing tracks and test their tempo right away.',
  'bpm.card.plannerEyebrow': 'Event & Travel Planning',
  'bpm.card.plannerTitle': 'Event Planner →',
  'bpm.card.plannerDesc':
    'Switch between annual timeline, event list, month calendar, and interactive map.',
  'bpm.card.orgsEyebrow': 'Local Scene (Hannover)',
  'bpm.card.orgsTitle': 'Clubs & Dance Schools (DE) →',
  'bpm.card.orgsDesc':
    'Overview of local West Coast Swing clubs and dance schools around Hannover.',

  // Homepage Hero & Sections
  'home.heroBadge': 'Hannover, Germany & Europe',
  'home.heroTitle': 'West Coast Swing Hannover & Region',
  'home.heroLead':
    'All West Coast Swing socials, classes, workshops, pro events, and WSDC festivals in Hannover, Germany, and across Europe – updated live with Event Planner, Calendar, and Map.',
  'home.ctaPlanner': 'Open Event Planner',
  'home.ctaWsdc': 'WSDC Overview',
  'home.ctaWhatsApp': 'WhatsApp Group',
  'home.ctaSubmit': 'Submit Event',
  'home.eventsHeading': 'Events & Socials',
  'home.eventsSub':
    'Filter by category, city, distance, pro workshops, or WSDC festivals across Europe.',
  'home.noticeTitle': 'Note on listings & sources',
  'home.noticeBody':
    'All events are curated and updated regularly. Please double-check the official organizer website before traveling in case of last-minute changes.',
  'home.sidebar.calendar': 'Calendar',
  'home.sidebar.map': 'Map',

  // HistorySection (What is West Coast Swing?)
  'history.eyebrow': 'The dance & its roots',
  'history.heading': 'What is West Coast Swing?',
  'history.lead':
    'West Coast Swing (WCS) is a modern, smooth partner dance danced in a linear slot. It thrives on creative improvisation, direct musicality, and a welcoming social floor.',
  'history.card1.title': 'Roots in Lindy Hop',
  'history.card1.body':
    'Born in the 1930s and 1940s on the US West Coast out of Lindy Hop (shaped by pioneers such as Dean Collins and Skippy Blair), WCS evolved from a swing dance into an extraordinarily versatile social dance – and has been the official state dance of California since 1988.',
  'history.card2.title': 'Conversation over choreography',
  'history.card2.body':
    'In West Coast Swing there are no memorized routines. Leaders and followers shape the dance together as a conversation with the music – including free role choice (all-skate / switch) and frequent partner rotation at socials.',
  'history.card3.title': 'Modern music & improvisation',
  'history.card3.body':
    'You can dance WCS to almost anything in 4/4 time: contemporary pop, R&B, funk, soul, blues, acoustic covers, or modern swing. Listen directly to our community playlist:',
  'history.spotifyOpen': 'Open in Spotify ↗',
  'history.spotifyConsent': 'Loading the player establishes a connection to Spotify.',
  'history.spotifyLoadBtn': 'Load Spotify player',
  'history.bpmBtn': 'Measure song tempo (BPM Counter)',

  // CommunitySongPlayer
  'song.errorEmpty': 'No songs are currently available in the playlist.',
  'song.errorLoad': 'Could not load the playlist right now.',
  'song.errorPreview': 'Could not play the audio preview.',
  'song.openSpotifyPlaylist': 'Open playlist in Spotify ↗',
  'song.pause': 'Pause',
  'song.play': 'Play',
  'song.badge': '🎲 Random community song · Preview',
  'song.next': 'Next',
  'song.spotifyTitle': 'Open this track in the community Spotify playlist',
  'song.closeAria': 'Close community song player',

  // ImpressumSection (Imprint, Privacy & Contact)
  'imprint.eyebrow': 'Legal & Transparency',
  'imprint.heading': 'Imprint & Contact',
  'imprint.legalTitle':
    'Legal notice & editorial responsibility pursuant to § 5 DDG and § 18 (2) MStV (Germany)',
  'imprint.country': 'Germany',
  'imprint.liabilityTitle': 'Liability for event listings & external links',
  'imprint.liabilityBody':
    'All events, classes, and workshops are curated carefully from public club, dance school, and community announcements. All details are provided without guarantee – the official organizer pages linked on each listing are always binding.',
  'imprint.privacyTitle': 'Privacy Policy',
  'imprint.privacyFormsLabel': 'Forms & contact requests:',
  'imprint.privacyFormsBody':
    'When you voluntarily submit a form (event submission, WhatsApp join request, or contact form), the data you enter is processed solely to handle your request. Technical transmission and storage take place via services of Google Ireland Limited.',
  'imprint.privacyFormsBodyNoWhatsApp':
    'When you voluntarily submit a form (event submission or contact form), the data you enter is processed solely to handle your request. Technical transmission and storage take place via services of Google Ireland Limited.',
  'imprint.privacyUmamiLabel': 'Usage analytics (Umami):',
  'imprint.privacyUmamiBodyPre': 'For privacy-friendly reach measurement, this website uses ',
  'imprint.privacyUmamiBodyMid': '. ',
  'imprint.privacyUmamiNoCookies': 'No cookies',
  'imprint.privacyUmamiBodyPost':
    ' are set and no personal user profiles are created; only anonymized, aggregated usage metrics (such as page views, device type, and referrer) are recorded.',
  'imprint.privacyCloudflareLabel': 'Usage analytics (Cloudflare Web Analytics):',
  'imprint.privacyCloudflareBodyMid': ' (by Cloudflare, Inc.). ',
  'imprint.privacyMapsLabel': 'Interactive map & Google Maps:',
  'imprint.privacyMapsBody':
    'Map tiles are loaded via OpenStreetMap to display the interactive event map. Clicking “Google Maps” or “Directions” leaves this website and opens the external Google Maps service directly.',
  'imprint.privacyResultsLabel': 'Statistical analysis of public competition results:',
  'imprint.privacyResultsBody':
    'For statistical content and features on this website, we analyse publicly available competition results from third-party platforms such as eepro.com and scoring.dance. The data is processed only briefly and automatically to calculate aggregated figures, such as averages or distributions. We do not store individual records, and certainly no names. We only publish figures that cannot be traced back to individual people. The legal basis is our legitimate interest in providing statistical information to the West Coast Swing community (Art. 6(1)(f) GDPR in conjunction with Art. 89 GDPR). If you want to object to this processing, a short message via our contact form is enough.',
  'imprint.legalNoticeEn':
    'Note: This English summary is provided for convenience; the German version is legally binding.',
  'imprint.contactTitle': 'Send a direct message',
  'imprint.contactSub':
    'Questions, corrections to an event listing, or suggestions for the site? Feel free to write to us directly.',
  'imprint.contactName': 'Your name *',
  'imprint.contactEmail': 'Your email address *',
  'imprint.contactSubject': 'Subject',
  'imprint.contactSubjectPlaceholder': 'e.g. Event correction or question',
  'imprint.contactMessage': 'Message *',
  'imprint.contactSubmit': 'Send message',
  'imprint.contactSubmitting': 'Sending...',
  'imprint.contactSuccess': 'Thank you! Your message has been sent successfully.',
  'imprint.contactErrorWithMsg': 'Failed to send: {msg}',
  'imprint.contactErrorFallback': 'Failed to send. Please try again later.',

  // MeldenPage (Standalone /melden/ & /en/submit/)
  'melden.breadcrumb': 'Submit an event',
  'melden.heading': 'Submit a West Coast Swing Event or Class',
  'melden.lead':
    'Pick the option that fits best: share a link in 10 seconds, send a quick Save the Date for a social, or enter full details for the calendar.',

  // SubmitEventModal
  'submit.title': 'Submit an event or class',
  'submit.subtitle':
    'Your submission will be reviewed and then published in the live calendar.',
  'submit.chooseSubtitle': 'What would you like to submit? Choose the best option:',
  'submit.backToChooser': '← Choose another type',
  'submit.switchToDetailed': 'Have more details? Use the full form →',
  'submit.copyLink': 'Copy link',
  'submit.linkCopied': '✓ Copied',
  'submit.tab.form': 'Form',
  'submit.tab.preview': 'Preview',
  'submit.preview.modeDetail': 'Detail',
  'submit.preview.modeCard': 'List',
  'submit.preview.banner': 'Preview – your submission has not been sent yet.',
  'submit.preview.loading': 'Loading preview…',
  'submit.preview.error': 'Could not render the preview right now.',
  'submit.preview.placeholderTitle': 'Your event title',
  'submit.preview.placeholderOrganizer': 'Organizer',
  'submit.preview.placeholderLocation': 'Venue or address',
  'submit.preview.placeholderSchedule': 'e.g. 19:30 – 23:00',
  'submit.preview.openLinksHint': 'Links and share actions are disabled in preview mode.',
  'submit.mode.social.title': 'Social / Party',
  'submit.mode.social.badge': 'Quick submit · 20 sec',
  'submit.mode.social.desc': 'Only date, time & venue confirmed so far? Perfect as a Save the Date.',
  'submit.mode.kurs.title': 'Regular Class',
  'submit.mode.kurs.badge': 'Weekly / recurring',
  'submit.mode.kurs.desc': 'Weekday, start date – fixed term or ongoing.',
  'submit.mode.workshop.title': 'Workshop / Festival',
  'submit.mode.workshop.badge': 'Single or multi-day',
  'submit.mode.workshop.desc': 'Start & end date, instructors, and optional open social.',
  'submit.mode.detailed.title': 'Full Form / Other',
  'submit.mode.detailed.badge': 'All fields',
  'submit.mode.detailed.desc': 'Ideal when there is no website or online info available.',
  'submit.mode.link.title': 'Share a link or flyer',
  'submit.mode.link.badge': '10 sec · URL or drag & drop image',
  'submit.mode.link.desc':
    'Found an event online or received a flyer image? Paste the URL or drop the image – we will add the details.',
  'submit.section.basics': 'Basics',
  'submit.section.venue': 'Venue, price & format',
  'submit.section.details': 'Description & optional links',
  'submit.section.detailsHint': 'Links are optional – great if no website exists.',
  'submit.evTitle': 'Event or class title *',
  'submit.evTitleOptional': 'Title (optional)',
  'submit.evTitlePlaceholder': 'e.g. WCS Social Dance',
  'submit.evTitleSocialPlaceholder': 'Leave blank → “WCS Social (<Venue>)”',
  'submit.evTitleLinkPlaceholder': 'e.g. Summer Party in Berlin',
  'submit.evClub': 'Club / dance school / organizer *',
  'submit.evClubOptional': 'Club / organizer (optional)',
  'submit.evClubPlaceholder': 'e.g. SPOKUSA e.V.',
  'submit.evCategory': 'Category',
  'submit.cat.party': 'Party / Social',
  'submit.cat.kurs': 'Class',
  'submit.cat.workshop': 'Workshop',
  'submit.cat.festival': 'Festival / Weekender',
  'submit.cat.sonstiges': 'Other',
  'submit.evSchedule': 'Time / schedule *',
  'submit.evScheduleTime': 'Time *',
  'submit.evSchedulePlaceholder': 'e.g. 20:00 – 00:00 or Tuesdays 19:30',
  'submit.evScheduleTimePlaceholder': 'e.g. 20:00 or 19:30 – 23:30',
  'submit.evRecurrence': 'Weekday / schedule *',
  'submit.evRecurrenceOther': 'Other schedule...',
  'submit.evCustomRecurrence': 'Specify schedule *',
  'submit.evCustomRecurrencePlaceholder': 'e.g. Every 1st Wednesday of the month',
  'submit.weekday.mon': 'Mondays',
  'submit.weekday.tue': 'Tuesdays',
  'submit.weekday.wed': 'Wednesdays',
  'submit.weekday.thu': 'Thursdays',
  'submit.weekday.fri': 'Fridays',
  'submit.weekday.sat': 'Saturdays',
  'submit.weekday.sun': 'Sundays',
  'submit.evOngoing': 'Ongoing (no end date)',
  'submit.evDate': 'Start date (leave blank for ongoing class)',
  'submit.evDateRequired': 'Date *',
  'submit.evStartDateRequired': 'Start date *',
  'submit.evStartDateOptional': 'Start date (optional)',
  'submit.evEndDate': 'End date (optional, multi-day event)',
  'submit.evEndDateCourse': 'End date (optional, for fixed-term class)',
  'submit.evCity': 'City *',
  'submit.evCityOther': 'Other city...',
  'submit.evCityAddNew': '+ New city',
  'submit.evCityBackToList': '← From list',
  'submit.evCustomCity': 'City name *',
  'submit.evCustomCityPlaceholder': 'e.g. Berlin, Amsterdam, or Prague',
  'submit.evLocation': 'Address',
  'submit.evLocationRequired': 'Address *',
  'submit.evLocationPlaceholder': 'e.g. Street, postal code, city, or Google Maps link',
  'submit.evMapsResolving': 'Resolving Google Maps link …',
  'submit.evMapsResolved': 'Detected from Google Maps: {address}',
  'submit.evMapsOriginalSaved': 'Original link is saved for review.',
  'submit.evMapsCityAutoSelected': 'City automatically set to {city}.',
  'submit.evMapsUndo': 'Undo',
  'submit.evMapsError': 'Could not resolve the Google Maps link automatically – it will be saved for review.',
  'submit.evPrice': 'Price / admission',
  'submit.evPricePlaceholder': 'e.g. €10 or club membership',
  'submit.evTrainers': 'Instructors / DJs (optional)',
  'submit.evRegistrationMode': 'Registration (optional)',
  'submit.regMode.none': 'Not specified',
  'submit.regMode.soloOk': 'No partner needed',
  'submit.regMode.couple': 'Partner required',
  'submit.regMode.both': 'Solo & partner',
  'submit.evOpenParty': 'Includes open social (accessible without workshop ticket)',
  'submit.evWebsite': 'Website URL (optional)',
  'submit.evRegistration': 'Registration / ticket URL (optional)',
  'submit.evUrl': 'Additional source (e.g. Facebook post, optional)',
  'submit.evUrlRequired': 'Event link *',
  'submit.evDescription': 'Short description',
  'submit.evNoteOptional': 'Short note (optional)',
  'submit.evNoteSocialPlaceholder': 'e.g. Save the Date, price & more details to follow.',
  'submit.evNoteLinkPlaceholder': 'Optional: brief note about what is on the page.',
  'submit.evEmail': 'Your email for status updates (optional)',
  'submit.evEmailPlaceholder': 'name@example.com',
  'submit.evEmailHint':
    'Only used to notify you about approval or rejection – never published.',
  'submit.submitBtn': 'Submit for review',
  'submit.submittingBtn': 'Sending...',
  'submit.success':
    'Thank you! Your submission has been saved for review and will be published soon.',
  'submit.successHero':
    'Thank you, Community Hero! \ud83e\uddb8 We have sent you an email \u2013 as soon as you click the confirmation link, your event goes live right away.',
  'submit.errorWithMsg': 'Failed to submit: {msg}',
  'submit.errorFallback': 'Failed to submit. Please try again later.',

  // WhatsAppModal
  'whatsapp.title': 'Join the WhatsApp community',
  'whatsapp.subtitle':
    'To prevent spam, community admins add new members manually.',
  'whatsapp.name': 'Your name *',
  'whatsapp.phone': 'Mobile number (for WhatsApp) *',
  'whatsapp.phonePlaceholder': 'e.g. +49 170 1234567',
  'whatsapp.club': 'Club / dance school / experience (optional)',
  'whatsapp.clubPlaceholder': 'e.g. Beginner or SPOKUSA',
  'whatsapp.note': 'Short message (optional)',
  'whatsapp.submitBtn': 'Send join request',
  'whatsapp.submittingBtn': 'Sending...',
  'whatsapp.success':
    'Request received! An admin will add you to the WhatsApp community shortly.',
  'whatsapp.errorWithMsg': 'Failed to send: {msg}',
  'whatsapp.errorFallback': 'Failed to send. Please try again later.',

  // SearchableCityCombobox
  'combobox.searchPlaceholder': 'Search city...',
  'combobox.emptyText': 'No matching city found.',

  // NetzwerkPage (Scene & Network)
  'network.breadcrumb': 'Scene & Network',
  'network.heading': 'Scene, Partners & Useful Links',
  'network.lead':
    'Curated recommendations around West Coast Swing, the Hannover swing dance scene, and helpful German-speaking community portals for dancers.',
  'network.topicsAria': 'Focus areas',
  'network.visitWebsite': 'Visit website',
  'network.ctaHeading': 'Regional dance schools, clubs & further recommendations',
  'network.ctaBody':
    'You can find all West Coast Swing clubs and dance schools in Hannover & Region in our local organizer overview. Know another helpful scene website? Send us a note via the contact form.',
  'network.ctaOrganizers': 'Clubs & Schools (DE) →',
  'network.ctaSuggest': 'Suggest a site →',
};

/**
 * TypeScript-abgesicherte Übersetzungsfunktion mit optionaler Platzhalter-Ersetzung (`{key}`).
 */
export function t(
  key: TranslationKey,
  locale: Locale = getCurrentLocale(),
  vars?: Record<string, string | number>,
): string {
  let value: string;
  if (
    localeOverride === null &&
    ACTIVE_BRAND.id === 'sugarpush' &&
    locale === 'en' &&
    typeof window !== 'undefined'
  ) {
    const pub = getPublicLocaleFromPath(window.location.pathname, 'sugarpush');
    if (pub === 'fr') {
      value = FR_DICT[key] ?? EN_DICT[key] ?? DE_DICT[key];
    } else if (pub === 'pl') {
      value = PL_DICT[key] ?? EN_DICT[key] ?? DE_DICT[key];
    } else {
      value = EN_DICT[key] ?? DE_DICT[key];
    }
  } else {
    const dict = locale === 'en' ? EN_DICT : DE_DICT;
    value = dict[key] ?? DE_DICT[key];
  }
  if (vars) {
    for (const [varKey, varVal] of Object.entries(vars)) {
      value = value.replace(new RegExp(`\\{${varKey}\\}`, 'g'), String(varVal));
    }
  }
  return value;
}

/**
 * Kompakter Inline-Übersetzungshelfer für Komponenten mit bestehenden `locale === 'en' ? … : …`-Texten.
 * Nutzt automatisch die aktive öffentliche Sprache (`de|en|fr|pl`) auf `sugarpush.dance`.
 */
export function pickPublic<T>(
  values: { de: T; en: T; fr?: T; pl?: T },
  locale: PublicLocale = getCurrentLocale(),
): T {
  if (locale === 'fr') return values.fr ?? values.en;
  if (locale === 'pl') return values.pl ?? values.en;
  if (
    localeOverride === null &&
    ACTIVE_BRAND.id === 'sugarpush' &&
    locale === 'en' &&
    typeof window !== 'undefined'
  ) {
    const pub = getPublicLocaleFromPath(window.location.pathname, 'sugarpush');
    if (pub === 'fr') return values.fr ?? values.en;
    if (pub === 'pl') return values.pl ?? values.en;
  }
  return locale === 'de' ? values.de : values.en;
}

/**
 * Berechnet die Ziel-URL beim Wechsel zwischen EN, DE, FR und PL auf `sugarpush.dance`.
 * Unterstützt alle 9 Kernrouten (`SUGARPUSH_MULTILANG_ROUTE_SLUGS`) sowie Event-Detailseiten.
 */
export function getAlternatePublicLocalePath(
  pathname: string,
  targetLocale: PublicLocale,
  search = '',
  hash = '',
  brandId: BrandId = ACTIVE_BRAND.id,
): string {
  if (brandId !== 'sugarpush') {
    return getAlternateLocalePath(pathname, targetLocale === 'de' ? 'de' : 'en', search, hash, brandId);
  }
  const norm = normalizePathname(pathname);

  // Event-Detailseite (/events/<slug>/, /de/events/<slug>/, /fr/events/<slug>/, /pl/events/<slug>/)
  const eventMatch = /^(?:\/(de|fr|pl))?\/events\/([^/]+)\/$/.exec(norm);
  if (eventMatch && eventMatch[2]) {
    const slug = eventMatch[2];
    const targetPath =
      targetLocale === 'en' ? `/events/${slug}/` : `/${targetLocale}/events/${slug}/`;
    return `${targetPath}${search}${hash}`;
  }

  // Pro-Profilseite (/pros/<slug>/, /de/pros/<slug>/, /fr/pros/<slug>/, /pl/pros/<slug>/)
  const proMatch = /^(?:\/(de|fr|pl))?\/pros\/([^/]+)\/$/.exec(norm);
  if (proMatch && proMatch[2]) {
    const slug = proMatch[2];
    const targetPath =
      targetLocale === 'en' ? `/pros/${slug}/` : `/${targetLocale}/pros/${slug}/`;
    return `${targetPath}${search}${hash}`;
  }

  // Prüfen, ob der aktuelle Pfad einer bekannten Kernroute entspricht
  const mappings = getRouteMappings(brandId);
  for (const route of mappings) {
    const ml = SUGARPUSH_MULTILANG_ROUTE_SLUGS[route.key];
    const matchesCurrent =
      norm === route.de ||
      (route.en !== null && norm === route.en) ||
      (ml && (norm === ml.fr || norm === ml.pl));
    if (!matchesCurrent) continue;
    if (targetLocale === 'de') return `${route.de}${search}${hash}`;
    if (targetLocale === 'en') return `${route.en ?? '/'}${search}${hash}`;
    if (ml?.[targetLocale]) return `${ml[targetLocale]}${search}${hash}`;
    return `/${targetLocale}/`;
  }

  if (targetLocale === 'en') return '/';
  return `/${targetLocale}/`;
}

export interface PublicLocaleMeta {
  code: PublicLocale;
  shortLabel: string;
  nativeLabel: string;
  comingSoon?: boolean;
  comingSoonLabel?: string;
}

/**
 * Metadaten aller öffentlichen Zielsprachen (für das Globe-Dropdown auf sugarpush.dance).
 * `fr` und `pl` sind als Vorschau markiert, bis die statischen /fr/- & /pl/-Seiten live sind.
 */
export const PUBLIC_LOCALE_META: Record<PublicLocale, PublicLocaleMeta> = {
  en: { code: 'en', shortLabel: 'EN', nativeLabel: 'English' },
  de: { code: 'de', shortLabel: 'DE', nativeLabel: 'Deutsch' },
  fr: { code: 'fr', shortLabel: 'FR', nativeLabel: 'Français' },
  pl: { code: 'pl', shortLabel: 'PL', nativeLabel: 'Polski' },
};

/**
 * Liefert die aktiven bzw. vorgesehenen UI-Sprachen je Brand:
 * - wcs-hannover.de: weiterhin binär DE | EN
 * - sugarpush.dance: EN, DE + vorgesehene Rollout-Sprachen FR & PL (v5.0.0)
 */
export function getAvailablePublicLocales(
  brandId: BrandId = ACTIVE_BRAND.id,
): readonly PublicLocale[] {
  return brandId === 'sugarpush' ? (['en', 'de', 'fr', 'pl'] as const) : (['de', 'en'] as const);
}

/** Lokalisierte URL-Slugs für die künftigen /fr/- und /pl/-Kernseiten auf sugarpush.dance (v5.0.0). */
export const SUGARPUSH_MULTILANG_ROUTE_SLUGS: Partial<
  Record<RouteKey, { fr: string; pl: string }>
> = {
  home: { fr: '/fr/', pl: '/pl/' },
  events: { fr: '/fr/evenements/', pl: '/pl/wydarzenia/' },
  kalender: { fr: '/fr/calendrier/', pl: '/pl/kalendarz/' },
  karte: { fr: '/fr/carte/', pl: '/pl/mapa/' },
  wsdc: { fr: '/fr/wsdc/', pl: '/pl/wsdc/' },
  worldMap: { fr: '/fr/carte-du-monde/', pl: '/pl/mapa-swiata/' },
  pros: { fr: '/fr/pros/', pl: '/pl/pros/' },
  insights: { fr: '/fr/insights/', pl: '/pl/insights/' },
  wsdcProgression: { fr: '/fr/insights/wsdc-progression/', pl: '/pl/insights/wsdc-progression/' },
  noviceDivision: { fr: '/fr/insights/novice-division/', pl: '/pl/insights/novice-division/' },
  bpm: { fr: '/fr/bpm/', pl: '/pl/bpm/' },
  about: { fr: '/fr/a-propos/', pl: '/pl/o-projekcie/' },
  forOrganizers: { fr: '/fr/pour-les-organisateurs/', pl: '/pl/dla-organizatorow/' },
  swapBoard: { fr: '/fr/tableau/', pl: '/pl/tablica/' },
  ticketSwap: { fr: '/fr/revente-billets/', pl: '/pl/wymiana-biletow/' },
  partnerSearch: { fr: '/fr/recherche-partenaire/', pl: '/pl/szukaj-partnera/' },
};

/**
 * Übersetzungsfunktion für alle öffentlichen UI-Sprachen (DE, EN, FR, PL).
 * Fehlende Keys in FR/PL fallen automatisch auf Englisch (EN_DICT) zurück.
 */
export function tPublic(
  key: string,
  locale: PublicLocale = getCurrentLocale(),
  vars?: Record<string, string | number>,
): string {
  let value: string;
  if (locale === 'fr') {
    value = FR_DICT[key] ?? (EN_DICT as Record<string, string>)[key] ?? (DE_DICT as Record<string, string>)[key] ?? key;
  } else if (locale === 'pl') {
    value = PL_DICT[key] ?? (EN_DICT as Record<string, string>)[key] ?? (DE_DICT as Record<string, string>)[key] ?? key;
  } else if (locale === 'en') {
    value = (EN_DICT as Record<string, string>)[key] ?? (DE_DICT as Record<string, string>)[key] ?? key;
  } else {
    value = (DE_DICT as Record<string, string>)[key] ?? key;
  }
  if (vars) {
    for (const [varKey, varVal] of Object.entries(vars)) {
      value = value.replace(new RegExp(`\\{${varKey}\\}`, 'g'), String(varVal));
    }
  }
  return value;
}

