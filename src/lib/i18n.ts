/**
 * Leichtgewichtiges, TypeScript-abgesichertes i18n-Modul (DE/EN) für wcs-hannover.de.
 * Single Source of Truth für Locale-Erkennung, /en/-Routen-Mapping, UI-Texte
 * sowie deterministisches Mapping strukturierter Google-Sheet-Felder.
 */

export type Locale = 'de' | 'en';

export type RouteKey =
  | 'home'
  | 'planer'
  | 'events'
  | 'kalender'
  | 'karte'
  | 'wsdc'
  | 'bpm'
  | 'veranstalter'
  | 'netzwerk'
  | 'stats';

export interface RouteMapping {
  key: RouteKey;
  de: string;
  en: string | null;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

/**
 * Zentrale Routen-Tabelle (DE <-> EN) inklusive lokalisierter englischer Slugs
 * gemäß Design Doc Mehrsprachigkeit (DE/EN).
 */
export const ROUTE_MAPPINGS: readonly RouteMapping[] = [
  { key: 'home', de: '/', en: '/en/', changefreq: 'daily', priority: '1.0' },
  { key: 'planer', de: '/planer/', en: '/en/planner/', changefreq: 'daily', priority: '0.95' },
  { key: 'events', de: '/events/', en: '/en/events/', changefreq: 'daily', priority: '0.9' },
  { key: 'kalender', de: '/kalender/', en: '/en/calendar/', changefreq: 'daily', priority: '0.9' },
  { key: 'karte', de: '/karte/', en: '/en/map/', changefreq: 'daily', priority: '0.9' },
  { key: 'wsdc', de: '/wsdc/', en: '/en/wsdc/', changefreq: 'daily', priority: '0.9' },
  { key: 'bpm', de: '/bpm/', en: '/en/bpm/', changefreq: 'monthly', priority: '0.8' },
  { key: 'veranstalter', de: '/veranstalter/', en: null, changefreq: 'weekly', priority: '0.85' },
  { key: 'netzwerk', de: '/netzwerk/', en: null, changefreq: 'monthly', priority: '0.7' },
  { key: 'stats', de: '/stats/', en: null, changefreq: 'weekly', priority: '0.5' },
] as const;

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
 * Ermittelt die aktive Sprache deterministisch aus dem URL-Pfad.
 * `/en` oder `/en/...` -> `'en'`, alle anderen Pfade -> `'de'`.
 */
export function getLocaleFromPath(pathname: string): Locale {
  const norm = normalizePathname(pathname);
  return norm === '/en/' || norm.startsWith('/en/') ? 'en' : 'de';
}

/**
 * Liefert die aktuelle Sprache im Browser (aus `window.location.pathname`,
 * Fallback `document.documentElement.lang`, Standard `'de'`).
 */
export function getCurrentLocale(): Locale {
  if (typeof window !== 'undefined' && window.location?.pathname) {
    return getLocaleFromPath(window.location.pathname);
  }
  if (typeof document !== 'undefined') {
    const lang = (document.documentElement?.lang || '').toLowerCase();
    if (lang.startsWith('en')) return 'en';
  }
  return 'de';
}

/**
 * Gibt den lokalisierten Pfad für einen bekannten Routen-Schlüssel zurück.
 * Für rein deutsche Seiten (`en === null`) wird der deutsche Pfad zurückgegeben.
 */
export function getLocalizedRoute(key: RouteKey, locale: Locale): string {
  const found = ROUTE_MAPPINGS.find((r) => r.key === key);
  if (!found) return locale === 'en' ? '/en/' : '/';
  if (locale === 'en' && found.en) return found.en;
  return found.de;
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
): string {
  const norm = normalizePathname(pathname);
  const current = getLocaleFromPath(norm);
  if (current === targetLocale) {
    return `${norm}${search}${hash}`;
  }

  for (const route of ROUTE_MAPPINGS) {
    if (targetLocale === 'en' && norm === route.de) {
      const target = route.en ?? '/en/';
      return `${target}${route.en ? search : ''}${route.en ? hash : ''}`;
    }
    if (targetLocale === 'de' && route.en && norm === route.en) {
      return `${route.de}${search}${hash}`;
    }
  }

  // Fallback für rein deutsche Detail- oder Sonderseiten (z. B. /events/<slug>/)
  return targetLocale === 'en' ? '/en/' : '/';
}

export function getBcp47Locale(locale: Locale): string {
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

export function getCountryName(countryCode: string, locale: Locale = 'de'): string {
  const raw = String(countryCode || '').trim().toUpperCase();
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
  'nav.planner.events.sub': 'Filterbare Liste (Regional, Pro & WSDC)',
  'nav.planner.kalender.label': 'Monatskalender',
  'nav.planner.kalender.sub': 'Großes Monatsraster & Kalender-Export',
  'nav.planner.karte.label': 'Event-Karte',
  'nav.planner.karte.sub': 'Interaktive Karte & Umkreissuche',
  'nav.planner.wsdc.label': 'WSDC & Pro-Events',
  'nav.planner.wsdc.sub': 'Festivals in DE, DACH & Europa',
  'nav.events': 'Veranstaltungen',
  'nav.history': 'Geschichte',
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
  'footer.tool.veranstalter': 'Anbieter & Konditionen',
  'footer.tool.bpm': 'BPM-Zähler',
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
  'filter.regional.100': '100 km',
  'filter.regional.100Title': 'Bis 100 km Luftlinie ab gewähltem Standort',
  'filter.regional.region': 'Region',
  'filter.regional.regionTitle': 'Bis 175 km Luftlinie ab gewähltem Standort',
  'filter.regional.all': 'Alle',
  'filter.regional.allTitle': 'Alle regulären Events & Socials (ohne Entfernungs-Limit)',
  'filter.proLabel': 'Pro-Events',
  'filter.pro.off': 'Aus',
  'filter.pro.region': 'Region',
  'filter.pro.de': 'DE',
  'filter.wsdcLabel': 'WSDC',
  'filter.wsdc.off': 'Aus',
  'filter.wsdc.region': 'Region',
  'filter.wsdc.de': 'DE',
  'filter.wsdc.dach': 'DACH',
  'filter.wsdc.eu': 'Europa',
  'filter.wsdc.all': 'Alle',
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
  'card.category.party': 'Party',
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
  'map.legend.party': 'Party',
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
    'Direkt aktuelle West-Coast-Swing-Songs aus Hannover anhören und das Tempo testen.',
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
  'nav.planner.events.sub': 'Filterable list (Local, Pro & WSDC)',
  'nav.planner.kalender.label': 'Month Calendar',
  'nav.planner.kalender.sub': 'Monthly grid & calendar export',
  'nav.planner.karte.label': 'Event Map',
  'nav.planner.karte.sub': 'Interactive map & radius search',
  'nav.planner.wsdc.label': 'WSDC & Pro Events',
  'nav.planner.wsdc.sub': 'Festivals in Germany, DACH & Europe',
  'nav.events': 'Events',
  'nav.history': 'Community',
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
  'footer.tool.veranstalter': 'Clubs & Schools (DE)',
  'footer.tool.bpm': 'BPM Counter',
  'footer.tool.netzwerk': 'Scene & Network (DE)',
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
  'common.detailsOpen': 'Open event details (DE)',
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
  'filter.noCoursesTitle': 'Parties, workshops and other events without regular weekly classes',
  'filter.cat.party': 'Parties',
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
  'filter.regional.100': '100 km',
  'filter.regional.100Title': 'Within 100 km air distance from selected location',
  'filter.regional.region': 'Region',
  'filter.regional.regionTitle': 'Within 175 km air distance from selected location',
  'filter.regional.all': 'All',
  'filter.regional.allTitle': 'All regular events & socials across Europe (no distance limit)',
  'filter.proLabel': 'Pro Events',
  'filter.pro.off': 'Off',
  'filter.pro.region': 'Region',
  'filter.pro.de': 'DE',
  'filter.wsdcLabel': 'WSDC',
  'filter.wsdc.off': 'Off',
  'filter.wsdc.region': 'Region',
  'filter.wsdc.de': 'DE',
  'filter.wsdc.dach': 'DACH',
  'filter.wsdc.eu': 'Europe',
  'filter.wsdc.all': 'All',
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
  'card.pros': 'Pros:',
  'card.trainers': 'Instructors:',
  'card.trainerYoutubeTitle': 'Search {name} (West Coast Swing) videos on YouTube',
  'card.registration': 'Registration:',
  'card.location': 'Venue:',
  'card.eventHotel': 'Event hotel',
  'card.membership': 'Membership:',
  'card.partOf': 'Part of:',
  'card.relatedParty': 'Related party:',
  'card.relatedParties': 'Related parties:',
  'card.organizerCompare': 'Compare membership terms (DE)',
  'card.sessionBadge': 'Session {index}/{total}',
  'card.sessionsCount': '{count} sessions',
  'card.distanceApprox': 'approx. {km}',
  'card.category.party': 'Party',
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
  'map.legend.party': 'Party',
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
    'Listen to current West Coast Swing tracks curated by the Hannover community and test their tempo.',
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
};

/**
 * TypeScript-abgesicherte Übersetzungsfunktion mit optionaler Platzhalter-Ersetzung (`{key}`).
 */
export function t(
  key: TranslationKey,
  locale: Locale = getCurrentLocale(),
  vars?: Record<string, string | number>,
): string {
  const dict = locale === 'en' ? EN_DICT : DE_DICT;
  let value: string = dict[key] ?? DE_DICT[key];
  if (vars) {
    for (const [varKey, varVal] of Object.entries(vars)) {
      value = value.replace(new RegExp(`\\{${varKey}\\}`, 'g'), String(varVal));
    }
  }
  return value;
}
