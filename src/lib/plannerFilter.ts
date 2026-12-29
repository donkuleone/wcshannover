import { ACTIVE_BRAND, type BrandId } from '../brands/index.ts';
import {
  REGIONAL_RADIUS_KM,
  eventMatchesWsdcRegion,
  eventOccursOnDate,
  isProEvent,
  isRegionalEvent,
  type FilterState,
} from './filter.ts';
import {
  CITY_COORDS,
  HANNOVER_COORDS,
  calculateHaversineKm,
  cleanRegionLabel,
  formatCityDisplayName,
  getContinentLabel,
  getContinentShortLabel,
  isDachCountryCode,
  isPlNeighborCountryCode,
  normalizeKey,
  resolveContinentCode,
  resolveEventCountryCode,
  type ContinentCode,
} from './geo.ts';
import { getCountryName, type PublicLocale } from './i18n.ts';
import { isFrenchSpeakingLocalEvent } from './localeScope.ts';
import type { WcsEvent } from './types.ts';

export type PlannerCategory = 'party' | 'kurs' | 'workshop' | 'sonstiges';

export const ALL_PLANNER_CATEGORIES: readonly PlannerCategory[] = [
  'party',
  'kurs',
  'workshop',
  'sonstiges',
];

/** Standard-Preset „Keine Kurse“: Partys, Workshops (inkl. Festivals) und Sonstiges. */
export const NO_KURS_CATEGORIES: readonly PlannerCategory[] = ['party', 'workshop', 'sonstiges'];

export function isNoKursCategories(categories: readonly PlannerCategory[]): boolean {
  return (
    categories.length === NO_KURS_CATEGORIES.length &&
    NO_KURS_CATEGORIES.every((c) => categories.includes(c))
  );
}

export function arePlannerCategoriesEqual(
  a: readonly PlannerCategory[],
  b: readonly PlannerCategory[],
): boolean {
  if (a.length !== b.length) return false;
  return a.every((cat, i) => cat === b[i]);
}

/** Radius für die Einstellung „Lokal“ (gewählte Stadt + direktes Umland in km Luftlinie). */
export const LOCAL_RADIUS_KM = 15;
export const REGIONAL_RADIUS_MIN_KM = 15;
export const REGIONAL_RADIUS_MAX_KM = 300;
export const REGIONAL_RADIUS_STEP_KM = 5;

export type AreaScopeKey =
  | 'de'
  | 'dach'
  | 'fr-zone'
  | 'pl-neighbors'
  | 'eu'
  | `country:${string}`
  | `continent:${ContinentCode}`;

export type PlannerRegionalScope =
  | 'off'
  | 'local'
  | '50'
  | '100'
  | 'region'
  | '300'
  | 'country'
  | 'all'
  | AreaScopeKey
  | `${number}`;
export type PlannerProScope = 'off' | 'region' | 'country' | 'continent' | AreaScopeKey | 'all';
export type PlannerWsdcScope = 'off' | 'region' | 'country' | 'continent' | AreaScopeKey | 'all';

export interface PlannerFilterState {
  /** Leer = Alle Kategorien; NO_KURS_CATEGORIES = Keine Kurse (Default); sonst Mehrfachauswahl. */
  categories: PlannerCategory[];
  /** Bezugs-Standort für Regional-Umkreis (leer '' = kein Standort gewählt, z. B. Sugar Push Start). */
  homeCity: string;
  /** Reguläre Events & Socials (nicht-Pro/nicht-WSDC): Aus, Lokal (+15 km), 50/100 km, Region (≤ 175 km), 300 km, AreaScopeKey/Land oder Alle. */
  regionalScope: PlannerRegionalScope;
  /** Pro-Events (Spalte W pro = ja): Aus, Region (≤ 175 km ab Standort), AreaScopeKey (DE/DACH/Zone FR/PL+/Land/Kontinent) oder Alle (weltweit). */
  proScope: PlannerProScope;
  /** WSDC-Festivals: Aus, Region (≤ 175 km ab Standort), AreaScopeKey (DE/DACH/Zone FR/PL+/Land/Kontinent) oder Alle (weltweit). */
  wsdcScope: PlannerWsdcScope;
  /** Einheitlicher Länderfilter ('all' oder ISO-2 Code wie 'DE', 'FR', 'US'). */
  country: string;
  /**
   * @deprecated Altlast (unsichtbarer Städtefilter ohne eigenes UI-Control in `PlannerFilterBar`).
   * In neuem Code nicht mehr setzen – stattdessen `homeCity` + `regionalScope` (z. B. `'local'`) verwenden.
   * Bleibt vorerst für bestehende Deep-Links/Legacy-Ansichten kompatibel.
   */
  city: string;
  /**
   * @deprecated Altlast (unsichtbarer globaler Umkreisfilter ohne eigenes UI-Control in `PlannerFilterBar`).
   * In neuem Code nicht mehr setzen – stattdessen `homeCity` + `regionalScope`/`proScope`/`wsdcScope` verwenden.
   * Bleibt vorerst für bestehende Deep-Links (`?radius=`) kompatibel.
   */
  maxRadius: number | null;
  /** Veranstalter-Filter ('all' oder exakter Name). */
  club: string;
  /** Volltextsuche. */
  search: string;
  /** Ausgewählter Kalendertag (YYYY-MM-DD oder null). */
  selectedDate: string | null;
}

export const DEFAULT_PLANNER_FILTER: PlannerFilterState = {
  categories: [...NO_KURS_CATEGORIES],
  homeCity: ACTIVE_BRAND.id === 'sugarpush' ? '' : 'hannover',
  regionalScope: ACTIVE_BRAND.id === 'sugarpush' ? 'off' : 'local',
  proScope: ACTIVE_BRAND.id === 'sugarpush' ? 'all' : 'region',
  wsdcScope: ACTIVE_BRAND.id === 'sugarpush' ? 'all' : 'region',
  country: 'all',
  city: 'all',
  maxRadius: null,
  club: 'all',
  search: '',
  selectedDate: null,
};

/**
 * Liefert den verbindlichen Startfilter pro Brand und öffentlicher Sprache.
 * Hannover bleibt fest auf `hannover` (auch auf `/en/`). Sugar Push startet ehrlich
 * ohne vorab geratene Stadt (`homeCity: ''`).
 */
export function getDefaultPlannerFilterForBrand(
  brandId: BrandId,
  publicLocale: PublicLocale,
): PlannerFilterState {
  if (brandId === 'hannover') {
    return {
      categories: [...NO_KURS_CATEGORIES],
      homeCity: 'hannover',
      regionalScope: 'local',
      proScope: 'region',
      wsdcScope: 'region',
      country: 'all',
      city: 'all',
      maxRadius: null,
      club: 'all',
      search: '',
      selectedDate: null,
    };
  }
  if (publicLocale === 'de') {
    return {
      categories: [...NO_KURS_CATEGORIES],
      homeCity: '',
      regionalScope: 'de',
      proScope: 'de',
      wsdcScope: 'de',
      country: 'all',
      city: 'all',
      maxRadius: null,
      club: 'all',
      search: '',
      selectedDate: null,
    };
  }
  if (publicLocale === 'fr') {
    return {
      categories: [...NO_KURS_CATEGORIES],
      homeCity: '',
      regionalScope: 'country:FR',
      proScope: 'country:FR',
      wsdcScope: 'country:FR',
      country: 'all',
      city: 'all',
      maxRadius: null,
      club: 'all',
      search: '',
      selectedDate: null,
    };
  }
  if (publicLocale === 'pl') {
    return {
      categories: [...NO_KURS_CATEGORIES],
      homeCity: '',
      regionalScope: 'country:PL',
      proScope: 'country:PL',
      wsdcScope: 'country:PL',
      country: 'all',
      city: 'all',
      maxRadius: null,
      club: 'all',
      search: '',
      selectedDate: null,
    };
  }
  return {
    categories: [...NO_KURS_CATEGORIES],
    homeCity: '',
    regionalScope: 'off',
    proScope: 'all',
    wsdcScope: 'all',
    country: 'all',
    city: 'all',
    maxRadius: null,
    club: 'all',
    search: '',
    selectedDate: null,
  };
}

/** Standard-WSDC-Scope für `/wsdc/` pro Brand & Sprache. */
export function getWsdcDefaultScopeForBrand(
  brandId: BrandId,
  publicLocale: PublicLocale,
): PlannerWsdcScope {
  if (brandId === 'hannover' || publicLocale === 'de') return 'dach';
  if (publicLocale === 'fr') return 'country:FR';
  if (publicLocale === 'pl') return 'country:PL';
  return 'all';
}

/** localStorage-Key für den zuletzt aktiv gewählten Bezugs-Standort im Filter (pro Origin/Brand). */
export const HOME_CITY_STORAGE_KEY = 'wcs-home-city-v1';

/**
 * Liefert den lokalisierten localStorage-Key:
 * - `wcs-hannover.de`: ein gemeinsamer Key (`wcs-home-city-v1`).
 * - `sugarpush.dance`: sprachspezifischer Key (`wcs-home-city-v1:<locale>`), damit eine
 *   Stadtwahl auf `/de/` weder `/fr/` noch `/pl/` oder `/` EN überschreibt.
 */
export function getHomeCityStorageKey(
  brandId: BrandId = ACTIVE_BRAND.id,
  publicLocale?: PublicLocale,
): string {
  if (brandId === 'sugarpush' && publicLocale) {
    return `${HOME_CITY_STORAGE_KEY}:${publicLocale}`;
  }
  return HOME_CITY_STORAGE_KEY;
}

export function readStoredHomeCity(
  storage?: Pick<Storage, 'getItem'>,
  storageKey: string = HOME_CITY_STORAGE_KEY,
): string | null {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return null;
    const raw = store.getItem(storageKey);
    const normalized = raw ? normalizeKey(raw) : '';
    return normalized || null;
  } catch {
    return null;
  }
}

export function writeStoredHomeCity(
  homeCity: string,
  storage?: Pick<Storage, 'setItem' | 'removeItem'>,
  storageKey: string = HOME_CITY_STORAGE_KEY,
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return;
    const normalized = normalizeKey(homeCity || '');
    if (normalized) {
      store.setItem(storageKey, normalized);
    } else {
      store.removeItem(storageKey);
    }
  } catch {
    // Ignore storage quota / privacy errors gracefully.
  }
}

export function clearStoredHomeCity(
  storage?: Pick<Storage, 'removeItem'>,
  storageKey: string = HOME_CITY_STORAGE_KEY,
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return;
    store.removeItem(storageKey);
  } catch {
    // Ignore storage errors gracefully.
  }
}

export interface PlannerHomeCityOption {
  key: string;
  label: string;
  coords: readonly [number, number];
}

export interface PlannerCityOption {
  key: string;
  label: string;
  count: number;
}

export interface PlannerCategoryCounts {
  all: number;
  noKurs: number;
  party: number;
  kurs: number;
  workshop: number;
  sonstiges: number;
}

/**
 * Schaltet eine Kategorie in der Mehrfachauswahl um:
 * - Klick auf 'all' -> Alle Kategorien (`[]`).
 * - Klick auf 'no-kurs' -> Keine Kurse (`['party', 'workshop', 'sonstiges']`).
 * - Von einem Preset (`[]` oder `NO_KURS_CATEGORIES`) auf z. B. 'party' oder 'kurs' -> `[target]`.
 * - Weiterer Klick auf 'kurs' -> `['party', 'kurs']`.
 * - Nochmaliger Klick auf 'kurs' -> `['party']`.
 * - Abwählen der letzten aktiven Kategorie oder Auswählen aller 4 -> zurück auf `[]` (Alle).
 */
export function togglePlannerCategory(
  current: readonly PlannerCategory[],
  target: PlannerCategory | 'all' | 'no-kurs',
): PlannerCategory[] {
  if (target === 'all') return [];
  if (target === 'no-kurs') return [...NO_KURS_CATEGORIES];
  if (current.length === 0 || isNoKursCategories(current)) return [target];

  const exists = current.includes(target);
  const next = exists ? current.filter((c) => c !== target) : [...current, target];

  if (next.length === 0 || next.length >= ALL_PLANNER_CATEGORIES.length) {
    return [];
  }
  return ALL_PLANNER_CATEGORIES.filter((c) => next.includes(c));
}

interface PlannerEventMeta {
  countryKey?: string;
  cityKey?: string;
  coords?: readonly [number, number] | null;
  searchHaystack?: string;
  lastDistCacheKey?: string;
  lastDistKm?: number | null;
}

const plannerEventMetaCache = new WeakMap<object, PlannerEventMeta>();

function getOrCreateEventMeta(ev: object): PlannerEventMeta {
  let meta = plannerEventMetaCache.get(ev);
  if (!meta) {
    meta = {};
    plannerEventMetaCache.set(ev, meta);
  }
  return meta;
}

function getEventCountryKey(
  ev: Pick<WcsEvent, 'countryCode' | 'region' | 'regionLabel' | 'ort'>,
): string {
  const meta = getOrCreateEventMeta(ev);
  if (meta.countryKey !== undefined) return meta.countryKey;
  const cc = resolveEventCountryCode(ev).toUpperCase();
  const result = cc === 'UK' ? 'GB' : /^[A-Z]{2}$/.test(cc) && cc !== 'EU' ? cc : '';
  meta.countryKey = result;
  return result;
}

function getEventCityKey(ev: Pick<WcsEvent, 'region' | 'ort'>): string {
  const meta = getOrCreateEventMeta(ev);
  if (meta.cityKey !== undefined) return meta.cityKey;
  const result = normalizeKey(ev.region || ev.ort || '');
  meta.cityKey = result;
  return result;
}

function getEventCoords(
  ev: Partial<Pick<WcsEvent, 'lat' | 'lng' | 'region' | 'ort'>>,
): readonly [number, number] | null {
  const meta = getOrCreateEventMeta(ev);
  if (meta.coords !== undefined) return meta.coords;
  let result: readonly [number, number] | null;
  if (typeof ev.lat === 'number' && typeof ev.lng === 'number' && Number.isFinite(ev.lat) && Number.isFinite(ev.lng)) {
    result = [ev.lat, ev.lng];
  } else {
    const key = normalizeKey(ev.region || ev.ort || '');
    result = CITY_COORDS[key] ?? null;
  }
  meta.coords = result;
  return result;
}

/**
 * Ermittelt die Koordinaten für einen gewählten Bezugs-Standort (z. B. 'hannover', 'braunschweig').
 */
export function resolveHomeCityCoords(
  homeCity: string,
  events?: readonly WcsEvent[],
): readonly [number, number] {
  const key = normalizeKey(homeCity || 'hannover');
  if (CITY_COORDS[key]) return CITY_COORDS[key];
  if (events) {
    const match = events.find(
      (ev) =>
        getEventCityKey(ev) === key &&
        typeof ev.lat === 'number' &&
        typeof ev.lng === 'number',
    );
    if (match && match.lat !== null && match.lng !== null) {
      return [match.lat, match.lng];
    }
  }
  return HANNOVER_COORDS;
}

/**
 * Liefert alle wählbaren Standorte im Regional-Filter (auf wcs-hannover.de Hannover zuerst,
 * dann alphabetisch alle Städte aus dem Event-Bestand mit bekannten Koordinaten).
 */
export function getPlannerHomeCityOptions(
  events: readonly WcsEvent[],
): PlannerHomeCityOption[] {
  const map = new Map<string, PlannerHomeCityOption>();
  map.set('hannover', {
    key: 'hannover',
    label: 'Hannover',
    coords: HANNOVER_COORDS,
  });

  for (const ev of events) {
    const key = getEventCityKey(ev);
    if (!key || map.has(key)) continue;
    const coords = CITY_COORDS[key] ?? getEventCoords(ev);
    if (!coords) continue;
    map.set(key, {
      key,
      label: formatCityDisplayName(key, ev.regionLabel),
      coords,
    });
  }

  return Array.from(map.values()).sort((a, b) => {
    if (ACTIVE_BRAND.id !== 'sugarpush') {
      if (a.key === 'hannover') return -1;
      if (b.key === 'hannover') return 1;
    }
    return a.label.localeCompare(b.label, 'de');
  });
}

/**
 * Berechnet die Entfernung eines Events (in km) relativ zum gewählten Bezugs-Standort.
 */
export function getEventDistanceFromHomeKm(
  ev: Pick<WcsEvent, 'distanceKm'> & Partial<Pick<WcsEvent, 'lat' | 'lng' | 'region' | 'ort'>>,
  homeCity: string,
  homeCoords: readonly [number, number],
  normalizedHomeOverride?: string,
): number | null {
  const normalizedHome = normalizedHomeOverride ?? normalizeKey(homeCity || '');
  if (!normalizedHome) return null;
  const cacheKey = `${normalizedHome}:${homeCoords[0]},${homeCoords[1]}`;
  const meta = getOrCreateEventMeta(ev);
  if (meta.lastDistCacheKey === cacheKey) {
    return meta.lastDistKm ?? null;
  }

  const eventCityKey = getEventCityKey(ev as Pick<WcsEvent, 'region' | 'ort'>);
  let result: number | null;
  if (eventCityKey && eventCityKey === normalizedHome) {
    result = 0;
  } else if (normalizedHome === 'hannover' && ev.distanceKm !== null && ev.distanceKm !== undefined) {
    result = ev.distanceKm;
  } else {
    const evCoords = getEventCoords(ev);
    result = !evCoords
      ? normalizedHome === 'hannover'
        ? ev.distanceKm
        : null
      : Math.round(calculateHaversineKm(homeCoords, evCoords));
  }

  meta.lastDistCacheKey = cacheKey;
  meta.lastDistKm = result;
  return result;
}

/**
 * Erzeugt eine Event-Liste mit aktualisierten `distanceKm` relativ zum gewählten Standort
 * (ohne `regionLabel` mit Entfernungen zu überschreiben und ohne Originaldaten zu mutieren).
 */
export function withHomeCityDistances(
  events: readonly WcsEvent[],
  homeCity: string,
  homeCoords: readonly [number, number],
): WcsEvent[] {
  const normalizedHome = normalizeKey(homeCity || '');
  if (!normalizedHome) {
    return events.map((ev) => ({
      ...ev,
      distanceKm: null,
      regionLabel: cleanRegionLabel(ev.regionLabel) || formatCityDisplayName(ev.region, ev.regionLabel),
    }));
  }
  if (normalizedHome === 'hannover') return [...events];
  return events.map((ev) => ({
    ...ev,
    distanceKm: getEventDistanceFromHomeKm(ev, normalizedHome, homeCoords),
    regionLabel: cleanRegionLabel(ev.regionLabel) || formatCityDisplayName(ev.region, ev.regionLabel),
  }));
}

const VALID_CONTINENT_CODES = new Set<ContinentCode>(['eu', 'na', 'sa', 'oc', 'as', 'af']);

/**
 * Normalisiert einen Bereichs-Schlüssel auf seine kanonische `AreaScopeKey`-Form
 * (`'de'`, `'dach'`, `'fr-zone'`, `'pl-neighbors'`, `'eu'`, `'country:FR'`, `'continent:na'`, ...).
 */
export function canonicalizeAreaScope(raw: string | null | undefined): AreaScopeKey | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'de' || lower === 'country:de') return 'de';
  if (lower === 'dach') return 'dach';
  if (lower === 'fr-zone') return 'fr-zone';
  if (lower === 'pl-neighbors') return 'pl-neighbors';
  if (lower === 'eu' || lower === 'continent:eu') return 'eu';
  if (lower.startsWith('continent:')) {
    const code = lower.slice('continent:'.length) as ContinentCode;
    return VALID_CONTINENT_CODES.has(code) ? `continent:${code}` : null;
  }
  if (lower.startsWith('country:')) {
    const isoRaw = lower.slice('country:'.length).toUpperCase();
    const iso = isoRaw === 'UK' ? 'GB' : isoRaw;
    if (!/^[A-Z]{2}$/.test(iso) || iso === 'EU') return null;
    if (iso === 'DE') return 'de';
    return `country:${iso}`;
  }
  return null;
}

export function isAreaScope(scope: string): scope is AreaScopeKey {
  return canonicalizeAreaScope(scope) !== null;
}

export function eventMatchesAreaScope(
  ev: Partial<
    Pick<WcsEvent, 'countryCode' | 'region' | 'regionLabel' | 'ort' | 'sourceLang' | 'wsdc' | 'pro'>
  >,
  scope: AreaScopeKey,
): boolean {
  const canonical = canonicalizeAreaScope(scope);
  if (!canonical) return false;
  if (canonical === 'fr-zone') return isFrenchSpeakingLocalEvent(ev);
  const cc = normalizeIso2(resolveEventCountryCode(ev)) ?? '';
  if (canonical === 'de') return cc === 'DE';
  if (canonical === 'dach') return isDachCountryCode(cc);
  if (canonical === 'pl-neighbors') return isPlNeighborCountryCode(cc);
  if (canonical === 'eu') return resolveContinentCode(cc) === 'eu';
  if (canonical.startsWith('continent:')) {
    const targetCont = canonical.slice('continent:'.length) as ContinentCode;
    return resolveContinentCode(cc) === targetCont;
  }
  if (canonical.startsWith('country:')) {
    return cc === canonical.slice('country:'.length);
  }
  return false;
}

export function getAreaScopeShortLabel(scope: AreaScopeKey, locale: PublicLocale = 'de'): string {
  const canonical = canonicalizeAreaScope(scope) ?? scope;
  if (canonical === 'de') return 'DE';
  if (canonical === 'dach') return 'DACH';
  if (canonical === 'fr-zone') return locale === 'pl' ? 'Strefa FR' : 'Zone FR';
  if (canonical === 'pl-neighbors') return 'PL+';
  if (canonical === 'eu') return getContinentShortLabel('eu', locale);
  if (canonical.startsWith('continent:')) {
    const code = canonical.slice('continent:'.length) as ContinentCode;
    return getContinentShortLabel(code, locale);
  }
  if (canonical.startsWith('country:')) {
    return canonical.slice('country:'.length);
  }
  return String(scope);
}

export function getAreaScopeFullLabel(scope: AreaScopeKey, locale: PublicLocale = 'de'): string {
  const canonical = canonicalizeAreaScope(scope) ?? scope;
  if (canonical === 'de') return `${getCountryName('DE', locale)} (DE)`;
  if (canonical === 'dach') return 'DACH (DE·AT·CH)';
  if (canonical === 'fr-zone') {
    return locale === 'pl'
      ? 'Strefa FR (FR·CH·BE)'
      : locale === 'en'
        ? 'FR Zone (FR·CH·BE)'
        : 'Zone FR (FR·CH·BE)';
  }
  if (canonical === 'pl-neighbors') {
    if (locale === 'pl') return 'PL + sąsiedzi';
    if (locale === 'fr') return 'PL + voisins';
    if (locale === 'en') return 'PL + neighbors';
    return 'PL + Nachbarn';
  }
  if (canonical === 'eu') return getContinentLabel('eu', locale);
  if (canonical.startsWith('continent:')) {
    const code = canonical.slice('continent:'.length) as ContinentCode;
    return getContinentLabel(code, locale);
  }
  if (canonical.startsWith('country:')) {
    const cc = canonical.slice('country:'.length);
    return `${getCountryName(cc, locale)} (${cc})`;
  }
  return String(scope);
}

export interface AreaPickerOption {
  value: AreaScopeKey;
  label: string;
  shortLabel: string;
  count: number;
}

export interface AreaPickerGroups {
  quick: AreaPickerOption[];
  continents: AreaPickerOption[];
  countries: AreaPickerOption[];
}

/**
 * Gruppiert verfügbare Bereiche (Schnellwahl / Kontinente / Länder) mit Live-Zählern
 * in einem einzelnen O(N)-Durchlauf für das Split-Pill-Popover (Vorschlag 2).
 */
export function getPlannerAreaPickerGroups(
  events: readonly WcsEvent[],
  kind: 'regional' | 'pro' | 'wsdc',
  options: {
    pubLocale: PublicLocale;
    homeCountryCode: string | null;
    brandId: BrandId;
    activeScope?: AreaScopeKey | null;
  },
): AreaPickerGroups {
  const { pubLocale, homeCountryCode, brandId, activeScope } = options;
  const normalizedActive = activeScope ? canonicalizeAreaScope(activeScope) : null;

  const countryCounts = new Map<string, number>();
  const continentCounts = new Map<ContinentCode, number>();
  let dachCount = 0;
  let frZoneCount = 0;
  let plNeighborsCount = 0;

  for (const ev of events) {
    if (kind === 'wsdc' && !ev.wsdc) continue;
    if (kind === 'pro' && !isProEvent(ev)) continue;
    if (kind === 'regional' && (ev.wsdc || isProEvent(ev))) continue;

    const cc = getEventCountryKey(ev);
    if (cc) {
      countryCounts.set(cc, (countryCounts.get(cc) ?? 0) + 1);
      const cont = resolveContinentCode(cc);
      if (cont) {
        continentCounts.set(cont, (continentCounts.get(cont) ?? 0) + 1);
      }
      if (isDachCountryCode(cc)) dachCount += 1;
      if (isPlNeighborCountryCode(cc)) plNeighborsCount += 1;
    }
    if (isFrenchSpeakingLocalEvent(ev)) frZoneCount += 1;
  }

  const getCountForScope = (scope: AreaScopeKey): number => {
    if (scope === 'de') return countryCounts.get('DE') ?? 0;
    if (scope === 'dach') return dachCount;
    if (scope === 'fr-zone') return frZoneCount;
    if (scope === 'pl-neighbors') return plNeighborsCount;
    if (scope === 'eu') return continentCounts.get('eu') ?? 0;
    if (scope.startsWith('continent:')) {
      return continentCounts.get(scope.slice('continent:'.length) as ContinentCode) ?? 0;
    }
    if (scope.startsWith('country:')) {
      return countryCounts.get(scope.slice('country:'.length)) ?? 0;
    }
    return 0;
  };

  const quickKeys: AreaScopeKey[] = [];
  const pushQuick = (k: AreaScopeKey | null) => {
    if (k && !quickKeys.includes(k)) quickKeys.push(k);
  };

  if (homeCountryCode) {
    pushQuick(canonicalizeAreaScope(`country:${homeCountryCode}`));
  }
  if (brandId === 'hannover' || pubLocale === 'de') {
    pushQuick('de');
    pushQuick('dach');
    pushQuick('country:AT');
    pushQuick('country:CH');
  } else if (pubLocale === 'fr') {
    pushQuick('country:FR');
    pushQuick('fr-zone');
    pushQuick('country:CH');
    pushQuick('country:BE');
  } else if (pubLocale === 'pl') {
    pushQuick('country:PL');
    pushQuick('pl-neighbors');
    pushQuick('de');
  }

  const quick: AreaPickerOption[] = quickKeys.map((value) => ({
    value,
    label: getAreaScopeFullLabel(value, pubLocale),
    shortLabel: getAreaScopeShortLabel(value, pubLocale),
    count: getCountForScope(value),
  }));

  const quickCountryCodes = new Set<string>();
  for (const k of quickKeys) {
    if (k === 'de') quickCountryCodes.add('DE');
    else if (k.startsWith('country:')) quickCountryCodes.add(k.slice('country:'.length));
  }

  const allContinents: readonly AreaScopeKey[] = [
    'eu',
    'continent:na',
    'continent:as',
    'continent:oc',
    'continent:sa',
    'continent:af',
  ];
  const continents: AreaPickerOption[] = allContinents
    .map((value) => ({
      value,
      label: getAreaScopeFullLabel(value, pubLocale),
      shortLabel: getAreaScopeShortLabel(value, pubLocale),
      count: getCountForScope(value),
    }))
    .filter((item) => item.count > 0 || item.value === normalizedActive)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, pubLocale));

  const countryKeys = new Set<string>(countryCounts.keys());
  if (normalizedActive && normalizedActive.startsWith('country:')) {
    countryKeys.add(normalizedActive.slice('country:'.length));
  }
  if (normalizedActive === 'de') {
    countryKeys.add('DE');
  }

  const countries: AreaPickerOption[] = [];
  for (const cc of countryKeys) {
    if (quickCountryCodes.has(cc)) continue;
    const value = canonicalizeAreaScope(`country:${cc}`);
    if (!value) continue;
    countries.push({
      value,
      label: getAreaScopeFullLabel(value, pubLocale),
      shortLabel: getAreaScopeShortLabel(value, pubLocale),
      count: getCountForScope(value),
    });
  }
  countries.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, pubLocale));

  return { quick, continents, countries };
}

function eventMatchesRegionalScope(
  ev: Pick<WcsEvent, 'wsdc' | 'distanceKm'> &
    Partial<Pick<WcsEvent, 'lat' | 'lng' | 'region' | 'regionLabel' | 'ort' | 'countryCode' | 'sourceLang' | 'pro'>>,
  scope: PlannerRegionalScope,
  homeCity: string,
  homeCoords: readonly [number, number],
  normalizedHomeOverride?: string,
  homeCountryCodeOverride?: string | null,
): boolean {
  if (scope === 'off') return false;
  if (ev.wsdc) return false;
  if (scope === 'all') return true;
  if (isAreaScope(scope)) {
    return eventMatchesAreaScope(ev, scope);
  }
  if (scope === 'country') {
    const resolvedHomeCountry =
      homeCountryCodeOverride !== undefined
        ? homeCountryCodeOverride
        : resolveHomeCityCountryCode(homeCity);
    if (!resolvedHomeCountry) return false;
    return normalizeIso2(resolveEventCountryCode(ev)) === resolvedHomeCountry;
  }

  const normalizedHome = normalizedHomeOverride ?? normalizeKey(homeCity || '');
  if (!normalizedHome) return false;
  const distKm = getEventDistanceFromHomeKm(ev, homeCity, homeCoords, normalizedHome);

  if (scope === 'region') {
    if (distKm === null) {
      return normalizedHome === 'hannover' && isRegionalEvent(ev);
    }
    return distKm <= REGIONAL_RADIUS_KM;
  }

  if (scope === 'local') {
    if (distKm === 0 || getEventCityKey(ev as Pick<WcsEvent, 'region' | 'ort'>) === normalizedHome) {
      return true;
    }
    return distKm !== null && distKm <= LOCAL_RADIUS_KM;
  }

  const maxKm = Number(scope);
  return distKm !== null && distKm <= maxKm;
}

const FALLBACK_CITY_COUNTRY: Readonly<Record<string, string>> = {
  hannover: 'DE',
  hildesheim: 'DE',
  braunschweig: 'DE',
  garbsen: 'DE',
  hameln: 'DE',
  hamburg: 'DE',
  berlin: 'DE',
  muenchen: 'DE',
  koeln: 'DE',
  frankfurt: 'DE',
  stuttgart: 'DE',
  duesseldorf: 'DE',
  dresden: 'DE',
  leipzig: 'DE',
  wien: 'AT',
  graz: 'AT',
  zuerich: 'CH',
  basel: 'CH',
  bern: 'CH',
  genf: 'CH',
  geneve: 'CH',
  paris: 'FR',
  lyon: 'FR',
  toulouse: 'FR',
  bordeaux: 'FR',
  nantes: 'FR',
  lille: 'FR',
  london: 'GB',
  amsterdam: 'NL',
  bruessel: 'BE',
  bruxelles: 'BE',
  stockholm: 'SE',
  oslo: 'NO',
  helsinki: 'FI',
  madrid: 'ES',
  barcelona: 'ES',
  rom: 'IT',
  mailand: 'IT',
  warschau: 'PL',
  warsaw: 'PL',
  krakow: 'PL',
  poznan: 'PL',
  wroclaw: 'PL',
  gdansk: 'PL',
  budapest: 'HU',
  sydney: 'AU',
  melbourne: 'AU',
  austin: 'US',
  boston: 'US',
  seattle: 'US',
  toronto: 'CA',
  vancouver: 'CA',
};

function normalizeIso2(code: string | null | undefined): string | null {
  const cc = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return null;
  return cc === 'UK' ? 'GB' : cc;
}

/**
 * Leitet den ISO-2-Ländercode (UK → GB) des gewählten Standorts (`homeCity`) ab.
 * Bevorzugt echte Event-Einträge (Match auf `region` oder `ort`) und nutzt eine kleine Fallback-Tabelle.
 */
export function resolveHomeCityCountryCode(
  homeCity: string,
  events?: readonly (Pick<WcsEvent, 'countryCode'> &
    Partial<Pick<WcsEvent, 'region' | 'regionLabel' | 'ort'>>)[],
): string | null {
  const normalizedHome = normalizeKey(homeCity || '');
  if (!normalizedHome) return null;

  if (events) {
    for (const ev of events) {
      const regionKey = ev.region ? normalizeKey(ev.region) : '';
      const ortKey = ev.ort ? normalizeKey(ev.ort) : '';
      if (regionKey === normalizedHome || ortKey === normalizedHome) {
        const resolved = normalizeIso2(resolveEventCountryCode(ev));
        if (resolved) return resolved;
      }
    }
  }

  return FALLBACK_CITY_COUNTRY[normalizedHome] ?? null;
}

function eventMatchesProOrWsdcScope(
  ev: Pick<WcsEvent, 'wsdc' | 'pro' | 'distanceKm' | 'countryCode'> &
    Partial<Pick<WcsEvent, 'lat' | 'lng' | 'region' | 'regionLabel' | 'ort' | 'sourceLang'>>,
  scope: PlannerProScope | PlannerWsdcScope,
  homeCity: string,
  resolvedCoords: readonly [number, number],
  normalizedHome: string,
  homeCountryCode: string | null,
): boolean {
  if (scope === 'off') return false;
  if (scope === 'all') return true;
  if (isAreaScope(scope)) {
    return eventMatchesAreaScope(ev, scope);
  }
  if (scope === 'region') {
    if (!normalizedHome) return false;
    const distKm = getEventDistanceFromHomeKm(ev, homeCity, resolvedCoords, normalizedHome);
    return distKm !== null && distKm <= REGIONAL_RADIUS_KM;
  }
  if (scope === 'country') {
    if (!homeCountryCode) return false;
    return normalizeIso2(resolveEventCountryCode(ev)) === homeCountryCode;
  }
  if (scope === 'continent') {
    const homeContinent = resolveContinentCode(homeCountryCode);
    if (!homeContinent) return false;
    return resolveContinentCode(resolveEventCountryCode(ev)) === homeContinent;
  }
  return eventMatchesWsdcRegion(ev, scope);
}

export function eventMatchesPlannerSources(
  ev: Pick<WcsEvent, 'wsdc' | 'pro' | 'distanceKm' | 'countryCode'> &
    Partial<Pick<WcsEvent, 'lat' | 'lng' | 'region' | 'regionLabel' | 'ort' | 'sourceLang'>>,
  state: Pick<PlannerFilterState, 'homeCity' | 'regionalScope' | 'proScope' | 'wsdcScope'>,
  homeCoords?: readonly [number, number],
  normalizedHomeOverride?: string,
  homeCountryCodeOverride?: string | null,
): boolean {
  const normalizedHome = normalizedHomeOverride ?? normalizeKey(state.homeCity || '');
  const resolvedCoords = homeCoords ?? (normalizedHome ? resolveHomeCityCoords(state.homeCity) : HANNOVER_COORDS);
  const resolvedHomeCountry =
    homeCountryCodeOverride !== undefined
      ? homeCountryCodeOverride
      : resolveHomeCityCountryCode(state.homeCity);

  if (ev.wsdc) {
    return eventMatchesProOrWsdcScope(
      ev,
      state.wsdcScope,
      state.homeCity,
      resolvedCoords,
      normalizedHome,
      resolvedHomeCountry,
    );
  }
  if (isProEvent(ev)) {
    return eventMatchesProOrWsdcScope(
      ev,
      state.proScope,
      state.homeCity,
      resolvedCoords,
      normalizedHome,
      resolvedHomeCountry,
    );
  }
  return eventMatchesRegionalScope(
    ev,
    state.regionalScope,
    state.homeCity,
    resolvedCoords,
    normalizedHome,
    resolvedHomeCountry,
  );
}

export function eventMatchesSinglePlannerCategory(
  ev: Pick<WcsEvent, 'kategorie' | 'inklParty'>,
  cat: PlannerCategory,
): boolean {
  if (cat === 'party') {
    return ev.kategorie === 'party' || ev.inklParty === 'offen';
  }
  if (cat === 'workshop') {
    return ev.kategorie === 'workshop' || ev.kategorie === 'festival';
  }
  return ev.kategorie === cat;
}

export function eventMatchesPlannerCategories(
  ev: Pick<WcsEvent, 'kategorie' | 'inklParty'>,
  categories: readonly PlannerCategory[],
): boolean {
  if (categories.length === 0) return true;
  return categories.some((cat) => eventMatchesSinglePlannerCategory(ev, cat));
}

function eventMatchesCategoriesForPlanner(
  ev: Pick<WcsEvent, 'wsdc' | 'pro' | 'kategorie' | 'inklParty'>,
  categories: readonly PlannerCategory[],
): boolean {
  // Option B: Aktiv eingeschaltete WSDC- und Pro-Events bleiben unabhängig vom Kategorie-Filter sichtbar.
  if (ev.wsdc || isProEvent(ev)) return true;
  return eventMatchesPlannerCategories(ev, categories);
}

function eventMatchesPlannerSearch(ev: WcsEvent, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const meta = getOrCreateEventMeta(ev);
  if (meta.searchHaystack === undefined) {
    meta.searchHaystack = [
      ev.titel,
      ev.ort,
      ev.veranstalter,
      ev.regionLabel,
      ev.beschreibung,
      ev.mitgliedschaft ?? '',
      ev.trainer ?? '',
      ev.ticketStatus ?? '',
      ev.anmeldungModus ?? '',
      ev.locationDetails ?? '',
      ev.highlight ?? '',
    ]
      .join(' ')
      .toLowerCase();
  }
  return meta.searchHaystack.includes(normalizedQuery);
}

function eventMatchesGlobalRadius(
  ev: Pick<WcsEvent, 'distanceKm'> & Partial<Pick<WcsEvent, 'lat' | 'lng' | 'region' | 'ort'>>,
  maxRadius: number | null,
  homeCity: string,
  homeCoords: readonly [number, number],
  normalizedHomeOverride?: string,
): boolean {
  if (maxRadius === null) return true;
  const distKm = getEventDistanceFromHomeKm(ev, homeCity, homeCoords, normalizedHomeOverride);
  if (distKm === null) return false;
  return distKm <= maxRadius;
}

/**
 * Filtert Events anhand der Kombi-Planer-Filter (Standort + Quellen-Union, Mehrfach-Kategorien,
 * gemeinsamer Städtefilter, globaler Umkreis, Veranstalter, Suche & optional Tag).
 */
const VALID_CONTINENT_KEYS = new Set(['eu', 'na', 'sa', 'oc', 'as', 'af']);

export function parseContinentFilterKey(value: string): string | null {
  const lower = value.trim().toLowerCase();
  if (!lower.startsWith('continent:')) return null;
  const code = lower.slice('continent:'.length);
  return VALID_CONTINENT_KEYS.has(code) ? code : null;
}

export function eventMatchesCountryOrContinent(
  ev: Pick<WcsEvent, 'countryCode' | 'region' | 'regionLabel' | 'ort'>,
  filterValue: string,
): boolean {
  if (!filterValue || filterValue === 'all') return true;
  const contCode = parseContinentFilterKey(filterValue);
  if (contCode) {
    return resolveContinentCode(getEventCountryKey(ev)) === contCode;
  }
  return getEventCountryKey(ev) === filterValue;
}

export function filterPlannerEvents(
  events: readonly WcsEvent[],
  state: PlannerFilterState,
  options?: { ignoreDate?: boolean },
): WcsEvent[] {
  const ignoreDate = options?.ignoreDate ?? false;
  const homeCoords = resolveHomeCityCoords(state.homeCity, events);
  const normalizedHome = normalizeKey(state.homeCity || '');
  const homeCountryCode = resolveHomeCityCountryCode(state.homeCity, events);
  const normalizedQuery = state.search.trim().toLowerCase();
  return events.filter((ev) => {
    if (!eventMatchesPlannerSources(ev, state, homeCoords, normalizedHome, homeCountryCode)) return false;
    if (!eventMatchesCategoriesForPlanner(ev, state.categories)) return false;
    if (!eventMatchesCountryOrContinent(ev, state.country)) return false;
    if (state.city !== 'all' && getEventCityKey(ev) !== state.city) return false;
    if (!eventMatchesGlobalRadius(ev, state.maxRadius, state.homeCity, homeCoords, normalizedHome)) return false;
    if (state.club !== 'all' && ev.veranstalter !== state.club) return false;
    if (normalizedQuery && !eventMatchesPlannerSearch(ev, normalizedQuery)) return false;
    if (!ignoreDate && state.selectedDate && !eventOccursOnDate(ev, state.selectedDate)) {
      return false;
    }
    return true;
  });
}

/**
 * Liefert die verfügbaren Kontinente/Großregionen (nur wenn ≥ 2 Kontinente im Pool liegen)
 * für die gruppierte Anzeige oben im Länder-Dropdown (`key: 'continent:eu'`, …).
 */
export function getPlannerRegionOptions(
  events: readonly WcsEvent[],
  state: PlannerFilterState,
  locale: PublicLocale = 'de',
): PlannerCityOption[] {
  const homeCoords = resolveHomeCityCoords(state.homeCity, events);
  const normalizedHome = normalizeKey(state.homeCity || '');
  const homeCountryCode = resolveHomeCityCountryCode(state.homeCity, events);
  const normalizedQuery = state.search.trim().toLowerCase();
  const map = new Map<string, PlannerCityOption>();
  for (const ev of events) {
    if (!eventMatchesPlannerSources(ev, state, homeCoords, normalizedHome, homeCountryCode)) continue;
    if (!eventMatchesCategoriesForPlanner(ev, state.categories)) continue;
    if (!eventMatchesGlobalRadius(ev, state.maxRadius, state.homeCity, homeCoords, normalizedHome)) continue;
    if (state.club !== 'all' && ev.veranstalter !== state.club) continue;
    if (normalizedQuery && !eventMatchesPlannerSearch(ev, normalizedQuery)) continue;

    const cc = getEventCountryKey(ev);
    const cont = resolveContinentCode(cc);
    if (!cont) continue;
    const key = `continent:${cont}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, { key, label: getContinentLabel(cont, locale), count: 1 });
    }
  }
  if (map.size < 2 && !parseContinentFilterKey(state.country)) {
    return [];
  }
  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label, locale),
  );
}

/**
 * Liefert die verfügbaren Länder für das Länder-Dropdown auf Basis aller
 * aktuell aktivierten Quellen und übrigen Filter (ohne `country` und `city`).
 */
export function getPlannerCountryOptions(
  events: readonly WcsEvent[],
  state: PlannerFilterState,
  locale: PublicLocale = 'de',
): PlannerCityOption[] {
  const homeCoords = resolveHomeCityCoords(state.homeCity, events);
  const normalizedHome = normalizeKey(state.homeCity || '');
  const homeCountryCode = resolveHomeCityCountryCode(state.homeCity, events);
  const normalizedQuery = state.search.trim().toLowerCase();
  const map = new Map<string, PlannerCityOption>();
  for (const ev of events) {
    if (!eventMatchesPlannerSources(ev, state, homeCoords, normalizedHome, homeCountryCode)) continue;
    if (!eventMatchesCategoriesForPlanner(ev, state.categories)) continue;
    if (!eventMatchesGlobalRadius(ev, state.maxRadius, state.homeCity, homeCoords, normalizedHome)) continue;
    if (state.club !== 'all' && ev.veranstalter !== state.club) continue;
    if (normalizedQuery && !eventMatchesPlannerSearch(ev, normalizedQuery)) continue;

    const cc = getEventCountryKey(ev);
    if (!cc) continue;
    const existing = map.get(cc);
    if (existing) {
      existing.count += 1;
    } else {
      const label = getCountryName(cc, locale) || cc;
      map.set(cc, { key: cc, label, count: 1 });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label, locale),
  );
}

/**
 * Liefert die verfügbaren Städte für das gemeinsame Städte-Dropdown auf Basis aller
 * aktuell aktivierten Quellen (Regional / Pro / WSDC) und übrigen Filter (ohne `city`).
 */
export function getPlannerCityOptions(
  events: readonly WcsEvent[],
  state: PlannerFilterState,
): PlannerCityOption[] {
  const homeCoords = resolveHomeCityCoords(state.homeCity, events);
  const homeKey = normalizeKey(state.homeCity || '');
  const homeCountryCode = resolveHomeCityCountryCode(state.homeCity, events);
  const normalizedQuery = state.search.trim().toLowerCase();
  const map = new Map<string, PlannerCityOption>();
  for (const ev of events) {
    if (!eventMatchesPlannerSources(ev, state, homeCoords, homeKey, homeCountryCode)) continue;
    if (!eventMatchesCategoriesForPlanner(ev, state.categories)) continue;
    if (!eventMatchesCountryOrContinent(ev, state.country)) continue;
    if (!eventMatchesGlobalRadius(ev, state.maxRadius, state.homeCity, homeCoords, homeKey)) continue;
    if (state.club !== 'all' && ev.veranstalter !== state.club) continue;
    if (normalizedQuery && !eventMatchesPlannerSearch(ev, normalizedQuery)) continue;

    const key = getEventCityKey(ev);
    if (!key) continue;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, {
        key,
        label: formatCityDisplayName(key, ev.regionLabel),
        count: 1,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (homeKey && a.key === homeKey) return -1;
    if (homeKey && b.key === homeKey) return 1;
    return a.label.localeCompare(b.label, 'de');
  });
}

/**
 * Liefert die verfügbaren Veranstalter auf Basis der aktuellen Auswahl (ohne `club`).
 */
export function getPlannerClubOptions(
  events: readonly WcsEvent[],
  state: PlannerFilterState,
): string[] {
  const homeCoords = resolveHomeCityCoords(state.homeCity, events);
  const normalizedHome = normalizeKey(state.homeCity || '');
  const homeCountryCode = resolveHomeCityCountryCode(state.homeCity, events);
  const normalizedQuery = state.search.trim().toLowerCase();
  const set = new Set<string>();
  for (const ev of events) {
    if (!ev.veranstalter) continue;
    if (!eventMatchesPlannerSources(ev, state, homeCoords, normalizedHome, homeCountryCode)) continue;
    if (!eventMatchesCategoriesForPlanner(ev, state.categories)) continue;
    if (!eventMatchesCountryOrContinent(ev, state.country)) continue;
    if (state.city !== 'all' && getEventCityKey(ev) !== state.city) continue;
    if (!eventMatchesGlobalRadius(ev, state.maxRadius, state.homeCity, homeCoords, normalizedHome)) continue;
    if (normalizedQuery && !eventMatchesPlannerSearch(ev, normalizedQuery)) continue;
    set.add(ev.veranstalter);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'de'));
}

/**
 * Berechnet Live-Zähler je Kategorie für reguläre Events (nicht-WSDC/nicht-Pro),
 * da WSDC- und Pro-Events über die Quellen-Zeile unabhängig von Kategorien gesteuert werden.
 */
export function getPlannerCategoryCounts(
  events: readonly WcsEvent[],
  state: PlannerFilterState,
): PlannerCategoryCounts {
  const homeCoords = resolveHomeCityCoords(state.homeCity, events);
  const normalizedHome = normalizeKey(state.homeCity || '');
  const homeCountryCode = resolveHomeCityCountryCode(state.homeCity, events);
  const normalizedQuery = state.search.trim().toLowerCase();
  let all = 0;
  let noKurs = 0;
  let party = 0;
  let kurs = 0;
  let workshop = 0;
  let sonstiges = 0;

  for (const ev of events) {
    if (ev.wsdc || isProEvent(ev)) continue;
    if (!eventMatchesPlannerSources(ev, state, homeCoords, normalizedHome, homeCountryCode)) continue;
    if (!eventMatchesCountryOrContinent(ev, state.country)) continue;
    if (state.city !== 'all' && getEventCityKey(ev) !== state.city) continue;
    if (!eventMatchesGlobalRadius(ev, state.maxRadius, state.homeCity, homeCoords, normalizedHome)) continue;
    if (state.club !== 'all' && ev.veranstalter !== state.club) continue;
    if (normalizedQuery && !eventMatchesPlannerSearch(ev, normalizedQuery)) continue;

    all += 1;
    const isParty = ev.kategorie === 'party' || ev.inklParty === 'offen';
    const isKurs = ev.kategorie === 'kurs';
    const isWorkshop = ev.kategorie === 'workshop' || ev.kategorie === 'festival';
    const isSonstiges = ev.kategorie === 'sonstiges';

    if (isParty) party += 1;
    if (isKurs) kurs += 1;
    if (isWorkshop) workshop += 1;
    if (isSonstiges) sonstiges += 1;
    if (isParty || isWorkshop || isSonstiges) noKurs += 1;
  }

  return { all, noKurs, party, kurs, workshop, sonstiges };
}

/**
 * Adapter für `EventMap`, die intern weiterhin `FilterState` liest.
 */
export function getRegionalScopeMaxKm(scope: PlannerRegionalScope): number | null {
  switch (scope) {
    case 'local':
      return LOCAL_RADIUS_KM;
    case '50':
      return 50;
    case '100':
      return 100;
    case 'region':
      return REGIONAL_RADIUS_KM;
    case '300':
      return 300;
    case 'off':
    case 'country':
    case 'all':
      return null;
    default: {
      if (/^\d+$/.test(scope)) {
        const km = Number(scope);
        return Number.isFinite(km) && km > 0 ? km : null;
      }
      return null;
    }
  }
}

/**
 * Normalisiert einen per Slider gewählten km-Wert auf die passende Preset-Stufe
 * oder einen eigenen numerischen Radius-String (15–300 km).
 */
export function normalizeRegionalScopeFromKm(km: number): PlannerRegionalScope {
  const clamped = Math.max(
    REGIONAL_RADIUS_MIN_KM,
    Math.min(REGIONAL_RADIUS_MAX_KM, Math.round(km / REGIONAL_RADIUS_STEP_KM) * REGIONAL_RADIUS_STEP_KM),
  );
  if (clamped === LOCAL_RADIUS_KM) return 'local';
  if (clamped === 50) return '50';
  if (clamped === 100) return '100';
  if (clamped === REGIONAL_RADIUS_KM) return 'region';
  if (clamped === 300) return '300';
  return `${clamped}` as PlannerRegionalScope;
}

/**
 * Auto-Sync (Übergangslösung für `regionalScope` vs. `maxRadius`):
 * Wählt jemand einen größeren globalen Umkreis als der aktive `regionalScope` zulässt,
 * wird `regionalScope` automatisch auf `'all'` angehoben (außer bei `'off'`).
 */
export function resolveRegionalScopeForRadius(
  currentScope: PlannerRegionalScope,
  nextMaxRadius: number | null,
): PlannerRegionalScope {
  if (nextMaxRadius === null || currentScope === 'off' || currentScope === 'all') {
    return currentScope;
  }
  const currentMaxKm = getRegionalScopeMaxKm(currentScope);
  if (currentMaxKm !== null && nextMaxRadius > currentMaxKm) {
    return 'all';
  }
  return currentScope;
}

export function toLegacyMapFilterState(state: PlannerFilterState): FilterState {
  const hasRegional = state.regionalScope !== 'off';
  const wsdcMode: FilterState['wsdcMode'] =
    state.wsdcScope === 'off'
      ? 'off'
      : !hasRegional && state.proScope === 'off'
        ? 'only'
        : 'include';
  const proWorkshopMode: FilterState['proWorkshopMode'] =
    state.proScope === 'off'
      ? 'off'
      : !hasRegional && state.wsdcScope === 'off'
        ? 'only'
        : 'include';
  const wsdcRegion: FilterState['wsdcRegion'] =
    state.wsdcScope === 'de' || state.wsdcScope === 'dach' || state.wsdcScope === 'eu' || state.wsdcScope === 'all'
      ? state.wsdcScope
      : state.wsdcScope === 'off' || state.wsdcScope === 'region'
        ? 'de'
        : 'all';
  const regionalRadius = getRegionalScopeMaxKm(state.regionalScope);
  const maxRadius = state.maxRadius !== null ? state.maxRadius : regionalRadius;

  return {
    city: state.city,
    wsdcCity: 'all',
    proWorkshopCity: 'all',
    category: state.categories.length === 1 ? state.categories[0] : 'all',
    wsdcMode,
    wsdcRegion,
    proWorkshopMode,
    maxRadius,
    club: state.club,
    search: state.search,
    selectedDate: state.selectedDate,
  };
}

function isPlannerCategory(val: string): val is PlannerCategory {
  return (ALL_PLANNER_CATEGORIES as readonly string[]).includes(val);
}

/**
 * Liest den Kombi-Planer-Filterzustand aus einem URL-Query-String (inkl. Abwärtskompatibilität
 * für bisherige Deep-Links wie `?wsdc=only&wsdcRegion=dach`, `?pro=only` oder `?reg=20`).
 */
export function readPlannerFilterFromSearch(
  search: string,
  fallback: Partial<PlannerFilterState> = {},
): PlannerFilterState {
  const base: PlannerFilterState = { ...DEFAULT_PLANNER_FILTER, ...fallback };
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  const rawCats = (params.get('cats') || params.get('cat') || '').trim().toLowerCase();
  let categories: PlannerCategory[];
  if (!rawCats) {
    categories = [...base.categories];
  } else if (rawCats === 'all') {
    categories = [];
  } else if (rawCats === 'no-kurs') {
    categories = [...NO_KURS_CATEGORIES];
  } else {
    const parsedCats = rawCats
      .split(',')
      .map((s) => s.trim())
      .filter(isPlannerCategory);
    categories =
      parsedCats.length > 0 && parsedCats.length < ALL_PLANNER_CATEGORIES.length
        ? ALL_PLANNER_CATEGORIES.filter((c) => parsedCats.includes(c))
        : parsedCats.length >= ALL_PLANNER_CATEGORIES.length
          ? []
          : [...base.categories];
  }

  const rawHome = params.has('home') ? (params.get('home') || '').trim() : null;
  const homeCity =
    rawHome !== null
      ? rawHome === '' || rawHome.toLowerCase() === 'none'
        ? ''
        : normalizeKey(rawHome)
      : base.homeCity;

  let regionalScope: PlannerRegionalScope = base.regionalScope;
  let proScope: PlannerProScope = base.proScope;
  let wsdcScope: PlannerWsdcScope = base.wsdcScope;

  const rawReg = (params.get('reg') || '').trim();
  const rawRegLower = rawReg.toLowerCase();
  const parsedRegArea = canonicalizeAreaScope(rawReg);
  if (rawRegLower === 'off' || rawRegLower === '0' || rawRegLower === 'false') {
    regionalScope = 'off';
  } else if (parsedRegArea) {
    regionalScope = parsedRegArea;
  } else if (
    rawRegLower === 'local' ||
    rawRegLower === '50' ||
    rawRegLower === '100' ||
    rawRegLower === 'region' ||
    rawRegLower === '300' ||
    rawRegLower === 'country' ||
    rawRegLower === 'all'
  ) {
    regionalScope = rawRegLower;
  } else if (rawRegLower === '20') {
    regionalScope = 'local';
  } else if (rawRegLower === '1' || rawRegLower === 'true') {
    regionalScope = 'all';
  } else if (/^\d+$/.test(rawRegLower)) {
    const parsedKm = Number(rawRegLower);
    if (parsedKm >= REGIONAL_RADIUS_MIN_KM && parsedKm <= REGIONAL_RADIUS_MAX_KM) {
      regionalScope = normalizeRegionalScopeFromKm(parsedKm);
    }
  }

  const rawPro = (params.get('pro') || '').trim();
  const rawProLower = rawPro.toLowerCase();
  const parsedProArea = canonicalizeAreaScope(rawPro);
  if (rawProLower === 'off' || rawProLower === '0' || rawProLower === 'false') {
    proScope = 'off';
  } else if (parsedProArea) {
    proScope = parsedProArea;
  } else if (
    rawProLower === 'region' ||
    rawProLower === 'country' ||
    rawProLower === 'continent' ||
    rawProLower === 'all'
  ) {
    proScope = rawProLower;
  } else if (rawProLower === '1' || rawProLower === 'true' || rawProLower === 'include') {
    proScope = 'de';
  } else if (rawProLower === 'only') {
    proScope = 'de';
    if (!rawReg) regionalScope = 'off';
    if (params.get('wsdc') === null) wsdcScope = 'off';
  }

  const rawWsdc = (params.get('wsdc') || '').trim();
  const rawWsdcLower = rawWsdc.toLowerCase();
  const rawWsdcRegion = (params.get('wsdcRegion') || params.get('region') || '').trim();
  const parsedWsdcArea = canonicalizeAreaScope(rawWsdc);
  if (rawWsdcLower === 'off' || rawWsdcLower === '0') {
    wsdcScope = 'off';
  } else if (parsedWsdcArea) {
    wsdcScope = parsedWsdcArea;
  } else if (
    rawWsdcLower === 'region' ||
    rawWsdcLower === 'country' ||
    rawWsdcLower === 'continent' ||
    rawWsdcLower === 'all'
  ) {
    wsdcScope = rawWsdcLower;
  } else if (rawWsdcLower === 'only' || rawWsdcLower === 'include') {
    const parsedLegacyRegion = canonicalizeAreaScope(rawWsdcRegion);
    wsdcScope =
      rawWsdcRegion.toLowerCase() === 'all'
        ? 'all'
        : parsedLegacyRegion ?? 'de';
    if (rawWsdcLower === 'only') {
      if (!rawReg) regionalScope = 'off';
      if (params.get('pro') === null) proScope = 'off';
    }
  }

  const rawCountryRaw = (params.get('country') || '').trim();
  const parsedCont = parseContinentFilterKey(rawCountryRaw);
  const rawCountry = rawCountryRaw.toUpperCase();
  const normalizedCountry = rawCountry === 'UK' ? 'GB' : rawCountry;
  const country = parsedCont
    ? `continent:${parsedCont}`
    : normalizedCountry && /^[A-Z]{2}$/.test(normalizedCountry)
      ? normalizedCountry
      : base.country;

  const rawCity = (params.get('city') || '').trim();
  const city = rawCity ? normalizeKey(rawCity) : base.city;
  if (rawCity && city && city !== 'all' && city !== homeCity && !rawReg) {
    regionalScope = 'all';
  }

  const rawRadius = params.get('radius');
  const maxRadius =
    rawRadius !== null && rawRadius !== '' && Number.isFinite(Number(rawRadius))
      ? Number(rawRadius)
      : base.maxRadius;

  const club = (params.get('club') || '').trim() || base.club;
  const q = (params.get('q') || '').trim();
  const rawDate = (params.get('date') || '').trim();
  const selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : base.selectedDate;

  return {
    categories,
    homeCity,
    regionalScope,
    proScope,
    wsdcScope,
    country: country || 'all',
    city: city || 'all',
    maxRadius,
    club,
    search: q,
    selectedDate,
  };
}

/**
 * Liest den Kombi-Planer-Filterzustand aus der URL, wobei ein expliziter `?home=`-Parameter
 * immer Vorrang vor dem in `localStorage` gespeicherten Bezugs-Standort hat (ohne diesen zu überschreiben).
 */
export function readPlannerFilterWithStoredHome(
  search: string,
  fallback: Partial<PlannerFilterState> = {},
  storage?: Pick<Storage, 'getItem'>,
  storageKey: string = HOME_CITY_STORAGE_KEY,
): PlannerFilterState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const hasExplicitHome = params.has('home');
  if (hasExplicitHome) {
    return readPlannerFilterFromSearch(search, fallback);
  }
  const storedHome = readStoredHomeCity(storage, storageKey);
  if (!storedHome) {
    return readPlannerFilterFromSearch(search, fallback);
  }
  return readPlannerFilterFromSearch(search, { ...fallback, homeCity: storedHome });
}

/**
 * Serialisiert den Kombi-Planer-Filterzustand in kompakte URL-Query-Parameter.
 */
export function buildPlannerFilterSearch(
  state: PlannerFilterState,
  defaults: PlannerFilterState = DEFAULT_PLANNER_FILTER,
): string {
  const params = new URLSearchParams();
  if (!arePlannerCategoriesEqual(state.categories, defaults.categories)) {
    if (state.categories.length === 0) {
      params.set('cats', 'all');
    } else if (isNoKursCategories(state.categories)) {
      params.set('cats', 'no-kurs');
    } else {
      params.set('cats', state.categories.join(','));
    }
  }
  if (state.homeCity !== defaults.homeCity) {
    params.set('home', state.homeCity || 'none');
  }
  if (state.regionalScope !== defaults.regionalScope) {
    params.set('reg', state.regionalScope);
  }
  if (state.proScope !== defaults.proScope) {
    params.set('pro', state.proScope);
  }
  if (state.wsdcScope !== defaults.wsdcScope) {
    params.set('wsdc', state.wsdcScope);
  }
  if (state.country !== 'all') {
    params.set('country', state.country);
  }
  if (state.city !== 'all') {
    params.set('city', state.city);
  }
  if (state.maxRadius !== null) {
    params.set('radius', String(state.maxRadius));
  }
  if (state.club !== 'all') {
    params.set('club', state.club);
  }
  if (state.search.trim()) {
    params.set('q', state.search.trim());
  }
  if (state.selectedDate) {
    params.set('date', state.selectedDate);
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}
