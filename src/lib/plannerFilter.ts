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
  formatCityDisplayName,
  normalizeKey,
} from './geo.ts';
import type { WcsEvent } from './types.ts';

export type PlannerCategory = 'party' | 'kurs' | 'workshop' | 'sonstiges';

export const ALL_PLANNER_CATEGORIES: readonly PlannerCategory[] = [
  'party',
  'kurs',
  'workshop',
  'sonstiges',
];

export type PlannerRegionalScope = 'off' | 'local' | '20' | '50' | '100' | 'all';
export type PlannerProScope = 'off' | 'region' | 'de';
export type PlannerWsdcScope = 'off' | 'region' | 'de' | 'dach' | 'eu';

export interface PlannerFilterState {
  /** Leer = Alle Kategorien; sonst Mehrfachauswahl einzelner Kategorien. */
  categories: PlannerCategory[];
  /** Bezugs-Standort für Regional-Umkreis (Lokal / 20 / 50 / 100 km) & Region-Filter. */
  homeCity: string;
  /** Reguläre regionale Events (nicht-Pro/nicht-WSDC): Aus, Lokal, 20/50/100 km oder Alle (≤ 175 km). */
  regionalScope: PlannerRegionalScope;
  /** Pro-Events (Spalte W pro = ja): Aus, Region (≤ 175 km ab Standort) oder DE-weit. */
  proScope: PlannerProScope;
  /** WSDC-Festivals: Aus, Region (≤ 175 km ab Standort), DE, DACH oder Europa. */
  wsdcScope: PlannerWsdcScope;
  /** Einheitlicher Städtefilter (Dropdown) über alle aktiven Quellen. */
  city: string;
  /** Globaler Umkreisfilter über den gesamten Ergebnissatz ab gewähltem Standort (km oder null). */
  maxRadius: number | null;
  /** Veranstalter-Filter ('all' oder exakter Name). */
  club: string;
  /** Volltextsuche. */
  search: string;
  /** Ausgewählter Kalendertag (YYYY-MM-DD oder null). */
  selectedDate: string | null;
}

export const DEFAULT_PLANNER_FILTER: PlannerFilterState = {
  categories: [],
  homeCity: 'hannover',
  regionalScope: '20',
  proScope: 'region',
  wsdcScope: 'region',
  city: 'all',
  maxRadius: null,
  club: 'all',
  search: '',
  selectedDate: null,
};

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
  party: number;
  kurs: number;
  workshop: number;
  sonstiges: number;
}

/**
 * Schaltet eine Kategorie in der Mehrfachauswahl um:
 * - Klick auf 'all' -> Alle Kategorien (`[]`).
 * - Von Alle Kategorien (`[]`) auf z. B. 'party' -> `['party']`.
 * - Weiterer Klick auf 'kurs' -> `['party', 'kurs']`.
 * - Nochmaliger Klick auf 'kurs' -> `['party']`.
 * - Abwählen der letzten aktiven Kategorie oder Auswählen aller 4 -> zurück auf `[]` (Alle).
 */
export function togglePlannerCategory(
  current: readonly PlannerCategory[],
  target: PlannerCategory | 'all',
): PlannerCategory[] {
  if (target === 'all') return [];
  if (current.length === 0) return [target];

  const exists = current.includes(target);
  const next = exists ? current.filter((c) => c !== target) : [...current, target];

  if (next.length === 0 || next.length >= ALL_PLANNER_CATEGORIES.length) {
    return [];
  }
  return ALL_PLANNER_CATEGORIES.filter((c) => next.includes(c));
}

function getEventCityKey(ev: Pick<WcsEvent, 'region' | 'ort'>): string {
  return normalizeKey(ev.region || ev.ort || '');
}

function getEventCoords(
  ev: Partial<Pick<WcsEvent, 'lat' | 'lng' | 'region' | 'ort'>>,
): readonly [number, number] | null {
  if (typeof ev.lat === 'number' && typeof ev.lng === 'number' && Number.isFinite(ev.lat) && Number.isFinite(ev.lng)) {
    return [ev.lat, ev.lng];
  }
  const key = normalizeKey(ev.region || ev.ort || '');
  return CITY_COORDS[key] ?? null;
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
 * Liefert alle wählbaren Standorte im Regional-Filter (Hannover zuerst, dann alphabetisch
 * alle regionalen Städte mit bekannten Koordinaten).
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
    if (!isRegionalEvent(ev)) continue;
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
    if (a.key === 'hannover') return -1;
    if (b.key === 'hannover') return 1;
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
): number | null {
  const normalizedHome = normalizeKey(homeCity || 'hannover');
  const eventCityKey = normalizeKey(ev.region || ev.ort || '');
  if (eventCityKey && eventCityKey === normalizedHome) return 0;

  if (normalizedHome === 'hannover' && ev.distanceKm !== null && ev.distanceKm !== undefined) {
    return ev.distanceKm;
  }

  const evCoords = getEventCoords(ev);
  if (!evCoords) return normalizedHome === 'hannover' ? ev.distanceKm : null;
  return Math.round(calculateHaversineKm(homeCoords, evCoords));
}

export const HOME_CITY_STORAGE_KEY = 'wcs-home-city';

/**
 * Liest den zuletzt gewählten Referenz-Standort aus dem localStorage (null bei Default/Fehler).
 */
export function readStoredHomeCity(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(HOME_CITY_STORAGE_KEY);
    const key = normalizeKey(raw || '');
    return key && key !== 'hannover' ? key : null;
  } catch {
    return null;
  }
}

/**
 * Speichert den gewählten Referenz-Standort im localStorage (entfernt den Eintrag bei Default 'hannover').
 */
export function saveStoredHomeCity(homeCity: string): void {
  if (typeof window === 'undefined') return;
  try {
    const key = normalizeKey(homeCity || 'hannover');
    if (!key || key === 'hannover') {
      window.localStorage.removeItem(HOME_CITY_STORAGE_KEY);
    } else {
      window.localStorage.setItem(HOME_CITY_STORAGE_KEY, key);
    }
  } catch {
    // Privater Modus oder blockierter Storage
  }
}

/**
 * Ermittelt den lesbaren Anzeigenamen für einen gewählten Bezugs-Standort (z. B. 'Braunschweig').
 */
export function resolveHomeCityLabel(
  homeCity: string,
  events?: readonly WcsEvent[],
): string {
  const key = normalizeKey(homeCity || 'hannover');
  if (!key || key === 'hannover') return 'Hannover';
  if (events) {
    const match = events.find((ev) => getEventCityKey(ev) === key);
    if (match) {
      return formatCityDisplayName(key, match.regionLabel);
    }
  }
  return formatCityDisplayName(key, '');
}

/**
 * Formatiert eine Luftlinien-Entfernung passend zum Sheet-Stil ('0 km', '~12 km', '~55 km').
 */
export function formatDistanceForRegionLabel(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return '0 km';
  if (distanceKm < 20) return `~${Math.round(distanceKm)} km`;
  const rounded = Math.round(distanceKm / 5) * 5;
  return `~${rounded} km`;
}

/**
 * Formatiert das `regionLabel` eines Events dynamisch relativ zum gewählten Bezugs-Standort.
 * Für den Standard-Standort 'hannover' wird unverändert `ev.regionLabel` zurückgegeben.
 */
export function formatRegionLabelForHome(
  ev: Pick<WcsEvent, 'region' | 'regionLabel' | 'distanceKm'> &
    Partial<Pick<WcsEvent, 'lat' | 'lng' | 'ort'>>,
  homeCity: string,
  homeCoords: readonly [number, number],
): string {
  const normalizedHome = normalizeKey(homeCity || 'hannover');
  if (normalizedHome === 'hannover') return ev.regionLabel;

  const rawPrefix = String(ev.regionLabel || '').split('·')[0].trim();
  const cityPrefix = rawPrefix || formatCityDisplayName(ev.region, ev.regionLabel);
  if (!cityPrefix) return ev.regionLabel;

  const distKm = getEventDistanceFromHomeKm(ev, normalizedHome, homeCoords);
  if (distKm === null) return cityPrefix;
  return `${cityPrefix} · ${formatDistanceForRegionLabel(distKm)}`;
}

/**
 * Erzeugt eine Event-Liste mit aktualisierten `distanceKm` relativ zum gewählten Standort
 * (für Entfernungsanzeigen in der Timeline, ohne Originaldaten zu mutieren).
 */
export function withHomeCityDistances(
  events: readonly WcsEvent[],
  homeCity: string,
  homeCoords: readonly [number, number],
): WcsEvent[] {
  const normalizedHome = normalizeKey(homeCity || 'hannover');
  if (normalizedHome === 'hannover') return [...events];
  return events.map((ev) => ({
    ...ev,
    distanceKm: getEventDistanceFromHomeKm(ev, normalizedHome, homeCoords),
  }));
}

function eventMatchesRegionalScope(
  ev: Pick<WcsEvent, 'wsdc' | 'distanceKm'> & Partial<Pick<WcsEvent, 'lat' | 'lng' | 'region' | 'ort'>>,
  scope: PlannerRegionalScope,
  homeCity: string,
  homeCoords: readonly [number, number],
): boolean {
  if (scope === 'off') return false;
  if (!isRegionalEvent(ev)) return false;
  if (scope === 'all') return true;

  const distKm = getEventDistanceFromHomeKm(ev, homeCity, homeCoords);
  if (scope === 'local') {
    const normalizedHome = normalizeKey(homeCity || 'hannover');
    return distKm === 0 || normalizeKey(ev.region || ev.ort || '') === normalizedHome;
  }
  const maxKm = Number(scope);
  return distKm !== null && distKm <= maxKm;
}

export function eventMatchesPlannerSources(
  ev: Pick<WcsEvent, 'wsdc' | 'pro' | 'distanceKm' | 'countryCode'> &
    Partial<Pick<WcsEvent, 'lat' | 'lng' | 'region' | 'regionLabel' | 'ort'>>,
  state: Pick<PlannerFilterState, 'homeCity' | 'regionalScope' | 'proScope' | 'wsdcScope'>,
  homeCoords?: readonly [number, number],
): boolean {
  const resolvedCoords = homeCoords ?? resolveHomeCityCoords(state.homeCity);

  if (ev.wsdc) {
    if (state.wsdcScope === 'off') return false;
    if (state.wsdcScope === 'region') {
      const distKm = getEventDistanceFromHomeKm(ev, state.homeCity, resolvedCoords);
      return distKm !== null && distKm <= REGIONAL_RADIUS_KM;
    }
    return eventMatchesWsdcRegion(ev, state.wsdcScope);
  }
  if (isProEvent(ev)) {
    if (state.proScope === 'off') return false;
    if (state.proScope === 'region') {
      const distKm = getEventDistanceFromHomeKm(ev, state.homeCity, resolvedCoords);
      return distKm !== null && distKm <= REGIONAL_RADIUS_KM;
    }
    return true;
  }
  return eventMatchesRegionalScope(ev, state.regionalScope, state.homeCity, resolvedCoords);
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

function eventMatchesPlannerSearch(ev: WcsEvent, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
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
  return haystack.includes(q);
}

function eventMatchesGlobalRadius(
  ev: Pick<WcsEvent, 'distanceKm'> & Partial<Pick<WcsEvent, 'lat' | 'lng' | 'region' | 'ort'>>,
  maxRadius: number | null,
  homeCity: string,
  homeCoords: readonly [number, number],
): boolean {
  if (maxRadius === null) return true;
  const distKm = getEventDistanceFromHomeKm(ev, homeCity, homeCoords);
  if (distKm === null) return false;
  return distKm <= maxRadius;
}

/**
 * Filtert Events anhand der Kombi-Planer-Filter (Standort + Quellen-Union, Mehrfach-Kategorien,
 * gemeinsamer Städtefilter, globaler Umkreis, Veranstalter, Suche & optional Tag).
 */
export function filterPlannerEvents(
  events: readonly WcsEvent[],
  state: PlannerFilterState,
  options?: { ignoreDate?: boolean },
): WcsEvent[] {
  const ignoreDate = options?.ignoreDate ?? false;
  const homeCoords = resolveHomeCityCoords(state.homeCity, events);
  return events.filter((ev) => {
    if (!eventMatchesPlannerSources(ev, state, homeCoords)) return false;
    if (!eventMatchesPlannerCategories(ev, state.categories)) return false;
    if (state.city !== 'all' && getEventCityKey(ev) !== state.city) return false;
    if (!eventMatchesGlobalRadius(ev, state.maxRadius, state.homeCity, homeCoords)) return false;
    if (state.club !== 'all' && ev.veranstalter !== state.club) return false;
    if (!eventMatchesPlannerSearch(ev, state.search)) return false;
    if (!ignoreDate && state.selectedDate && !eventOccursOnDate(ev, state.selectedDate)) {
      return false;
    }
    return true;
  });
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
  const homeKey = normalizeKey(state.homeCity || 'hannover');
  const map = new Map<string, PlannerCityOption>();
  for (const ev of events) {
    if (!eventMatchesPlannerSources(ev, state, homeCoords)) continue;
    if (!eventMatchesPlannerCategories(ev, state.categories)) continue;
    if (!eventMatchesGlobalRadius(ev, state.maxRadius, state.homeCity, homeCoords)) continue;
    if (state.club !== 'all' && ev.veranstalter !== state.club) continue;
    if (!eventMatchesPlannerSearch(ev, state.search)) continue;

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
    if (a.key === homeKey) return -1;
    if (b.key === homeKey) return 1;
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
  const set = new Set<string>();
  for (const ev of events) {
    if (!ev.veranstalter) continue;
    if (!eventMatchesPlannerSources(ev, state, homeCoords)) continue;
    if (!eventMatchesPlannerCategories(ev, state.categories)) continue;
    if (state.city !== 'all' && getEventCityKey(ev) !== state.city) continue;
    if (!eventMatchesGlobalRadius(ev, state.maxRadius, state.homeCity, homeCoords)) continue;
    if (!eventMatchesPlannerSearch(ev, state.search)) continue;
    set.add(ev.veranstalter);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'de'));
}

/**
 * Berechnet Live-Zähler je Kategorie (bei aktuellen Quellen/Ort/Umkreis/Veranstalter/Suche).
 */
export function getPlannerCategoryCounts(
  events: readonly WcsEvent[],
  state: PlannerFilterState,
): PlannerCategoryCounts {
  const homeCoords = resolveHomeCityCoords(state.homeCity, events);
  const base = events.filter((ev) => {
    if (!eventMatchesPlannerSources(ev, state, homeCoords)) return false;
    if (state.city !== 'all' && getEventCityKey(ev) !== state.city) return false;
    if (!eventMatchesGlobalRadius(ev, state.maxRadius, state.homeCity, homeCoords)) return false;
    if (state.club !== 'all' && ev.veranstalter !== state.club) return false;
    if (!eventMatchesPlannerSearch(ev, state.search)) return false;
    return true;
  });

  return {
    all: base.length,
    party: base.filter((ev) => eventMatchesSinglePlannerCategory(ev, 'party')).length,
    kurs: base.filter((ev) => eventMatchesSinglePlannerCategory(ev, 'kurs')).length,
    workshop: base.filter((ev) => eventMatchesSinglePlannerCategory(ev, 'workshop')).length,
    sonstiges: base.filter((ev) => eventMatchesSinglePlannerCategory(ev, 'sonstiges')).length,
  };
}

/**
 * Adapter für `EventMap`, die intern weiterhin `FilterState` liest.
 */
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
    state.wsdcScope === 'dach' || state.wsdcScope === 'eu' ? state.wsdcScope : 'de';
  const regionalRadius =
    state.regionalScope === '20' ||
    state.regionalScope === '50' ||
    state.regionalScope === '100'
      ? Number(state.regionalScope)
      : null;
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
 * für bisherige Deep-Links wie `?wsdc=only&wsdcRegion=dach` oder `?pro=only`).
 */
export function readPlannerFilterFromSearch(
  search: string,
  fallback: Partial<PlannerFilterState> = {},
): PlannerFilterState {
  const base: PlannerFilterState = { ...DEFAULT_PLANNER_FILTER, ...fallback };
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  const rawCats = params.get('cats') || params.get('cat') || '';
  const parsedCats = rawCats
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(isPlannerCategory);
  const categories =
    parsedCats.length > 0 && parsedCats.length < ALL_PLANNER_CATEGORIES.length
      ? ALL_PLANNER_CATEGORIES.filter((c) => parsedCats.includes(c))
      : base.categories;

  const rawHome = (params.get('home') || '').trim();
  const homeCity = rawHome ? normalizeKey(rawHome) : base.homeCity;

  let regionalScope: PlannerRegionalScope = base.regionalScope;
  let proScope: PlannerProScope = base.proScope;
  let wsdcScope: PlannerWsdcScope = base.wsdcScope;

  const rawReg = (params.get('reg') || '').toLowerCase();
  if (rawReg === 'off' || rawReg === '0' || rawReg === 'false') {
    regionalScope = 'off';
  } else if (
    rawReg === 'local' ||
    rawReg === '20' ||
    rawReg === '50' ||
    rawReg === '100' ||
    rawReg === 'all'
  ) {
    regionalScope = rawReg;
  } else if (rawReg === '1' || rawReg === 'true') {
    regionalScope = 'all';
  }

  const rawPro = (params.get('pro') || '').toLowerCase();
  if (rawPro === 'off' || rawPro === '0' || rawPro === 'false') {
    proScope = 'off';
  } else if (rawPro === 'region') {
    proScope = 'region';
  } else if (rawPro === 'de' || rawPro === '1' || rawPro === 'true' || rawPro === 'include') {
    proScope = 'de';
  } else if (rawPro === 'only') {
    proScope = 'de';
    if (!rawReg) regionalScope = 'off';
    if (params.get('wsdc') === null) wsdcScope = 'off';
  }

  const rawWsdc = (params.get('wsdc') || '').toLowerCase();
  const rawWsdcRegion = (params.get('wsdcRegion') || params.get('region') || '').toLowerCase();
  if (
    rawWsdc === 'off' ||
    rawWsdc === 'region' ||
    rawWsdc === 'de' ||
    rawWsdc === 'dach' ||
    rawWsdc === 'eu'
  ) {
    wsdcScope = rawWsdc;
  } else if (rawWsdc === '0') {
    wsdcScope = 'off';
  } else if (rawWsdc === 'only' || rawWsdc === 'include') {
    wsdcScope =
      rawWsdcRegion === 'de' || rawWsdcRegion === 'dach' || rawWsdcRegion === 'eu'
        ? rawWsdcRegion
        : 'de';
    if (rawWsdc === 'only') {
      if (!rawReg) regionalScope = 'off';
      if (params.get('pro') === null) proScope = 'off';
    }
  }

  const rawCity = (params.get('city') || '').trim();
  const city = rawCity ? normalizeKey(rawCity) : base.city;
  if (rawCity && city && city !== 'all' && city !== (homeCity || 'hannover') && !rawReg) {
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
    homeCity: homeCity || 'hannover',
    regionalScope,
    proScope,
    wsdcScope,
    city: city || 'all',
    maxRadius,
    club,
    search: q,
    selectedDate,
  };
}

/**
 * Serialisiert den Kombi-Planer-Filterzustand in kompakte URL-Query-Parameter.
 */
export function buildPlannerFilterSearch(
  state: PlannerFilterState,
  defaults: PlannerFilterState = DEFAULT_PLANNER_FILTER,
): string {
  const params = new URLSearchParams();
  if (state.categories.length > 0) {
    params.set('cats', state.categories.join(','));
  }
  if (state.homeCity !== defaults.homeCity) {
    params.set('home', state.homeCity);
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
