import {
  CITY_COORDS,
  calculateHaversineKm,
  formatCityDisplayName,
  isEuropeanCountryCode,
  normalizeKey,
  resolveEventCountryCode,
} from './geo.ts';
import type { WcsEvent } from './types.ts';

export type SugarPushHighlightTab = 'wsdc-eu' | 'wsdc-global' | 'pro' | 'near-me';

export const SUGARPUSH_NEAR_ME_RADIUS_KM = 100;
export const SUGARPUSH_NEAR_ME_FALLBACK_RADIUS_KM = 200;
export const SUGARPUSH_NEAR_ME_MIN_EVENTS = 6;
export const SUGARPUSH_NEAR_ME_MAX_EVENTS = 12;
export const SUGARPUSH_WSDC_WINDOW_DAYS = 90;
export const SUGARPUSH_MIN_CURATED_EVENTS = 12;
export const SUGARPUSH_NEAREST_CITY_MAX_KM = 120;
export const SUGARPUSH_USER_LOCATION_STORAGE_KEY = 'sugarpush_user_location_v1';

const BEGINNER_COURSE_RE =
  /anf[äa]nger|beginner|einsteiger|grundkurs|starter|level\s*0|level\s*1|schnupper|neuling/i;

export interface StoredUserLocation {
  lat: number;
  lng: number;
  label?: string;
  updatedAt: number;
}

export interface SugarPushHighlightBuckets {
  wsdcEu: WcsEvent[];
  wsdcGlobal: WcsEvent[];
  pro: WcsEvent[];
  nearMe: WcsEvent[];
  nearMeTotalCount: number;
  nearMeRadiusKm: number;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

function compareByDateThenTitle(a: WcsEvent, b: WcsEvent): number {
  const da = a.datum || '';
  const db = b.datum || '';
  if (da !== db) return da.localeCompare(db);
  return a.titel.localeCompare(b.titel, 'en');
}

export function isBeginnerCourse(ev: Pick<WcsEvent, 'kategorie' | 'titel' | 'beschreibung'>): boolean {
  if (ev.kategorie !== 'kurs') return false;
  return BEGINNER_COURSE_RE.test(ev.titel) || BEGINNER_COURSE_RE.test(ev.beschreibung);
}

export function getEventPoint(ev: WcsEvent): readonly [number, number] | null {
  if (
    typeof ev.lat === 'number' &&
    Number.isFinite(ev.lat) &&
    typeof ev.lng === 'number' &&
    Number.isFinite(ev.lng)
  ) {
    return [ev.lat, ev.lng];
  }
  const key = normalizeKey(ev.region);
  if (key && CITY_COORDS[key]) {
    return CITY_COORDS[key];
  }
  return null;
}

export function getEventDistanceFromPoint(
  ev: WcsEvent,
  origin: readonly [number, number],
): number | null {
  const point = getEventPoint(ev);
  if (!point) return null;
  return calculateHaversineKm(origin, point);
}

export function findNearestCityLabel(
  origin: readonly [number, number],
  events: readonly WcsEvent[],
  maxKm = SUGARPUSH_NEAREST_CITY_MAX_KM,
): string | undefined {
  let bestLabel: string | undefined;
  let bestDist = Infinity;

  for (const [key, coords] of Object.entries(CITY_COORDS)) {
    const dist = calculateHaversineKm(origin, coords);
    if (dist < bestDist) {
      bestDist = dist;
      bestLabel = formatCityDisplayName(key, '');
    }
  }

  for (const ev of events) {
    const point = getEventPoint(ev);
    if (!point) continue;
    const dist = calculateHaversineKm(origin, point);
    if (dist < bestDist) {
      bestDist = dist;
      bestLabel = formatCityDisplayName(ev.region, ev.regionLabel);
    }
  }

  return bestDist <= maxKm ? bestLabel : undefined;
}

function sliceUpcomingWindow(
  sortedEvents: readonly WcsEvent[],
  todayIso: string,
  windowDays: number,
  minCount: number,
): WcsEvent[] {
  const cutoffIso = addDaysIso(todayIso, windowDays);
  const inWindow = sortedEvents.filter((ev) => ev.datum && ev.datum <= cutoffIso);
  if (inWindow.length >= minCount) {
    return inWindow;
  }
  return sortedEvents.slice(0, Math.max(minCount, inWindow.length));
}

function curateNearMeEvents(
  sortedCandidates: readonly WcsEvent[],
  maxCount = SUGARPUSH_NEAR_ME_MAX_EVENTS,
): WcsEvent[] {
  const proWsdc: WcsEvent[] = [];
  const parties: WcsEvent[] = [];
  const courses: WcsEvent[] = [];
  const workshops: WcsEvent[] = [];

  for (const ev of sortedCandidates) {
    if (ev.wsdc || ev.pro) {
      proWsdc.push(ev);
    } else if (ev.kategorie === 'party') {
      parties.push(ev);
    } else if (ev.kategorie === 'kurs') {
      courses.push(ev);
    } else if (ev.kategorie === 'workshop' || ev.kategorie === 'festival') {
      workshops.push(ev);
    }
  }

  // Bei Kursen Anfängerkurse zuerst berücksichtigen, sonst chronologisch
  const prioritizedCourses = [
    ...courses.filter((ev) => isBeginnerCourse(ev)),
    ...courses.filter((ev) => !isBeginnerCourse(ev)),
  ];

  const pickedIds = new Set<string>();
  const picked: WcsEvent[] = [];
  const addFromBucket = (bucket: readonly WcsEvent[], limit: number) => {
    let added = 0;
    for (const ev of bucket) {
      if (picked.length >= maxCount || added >= limit) break;
      if (pickedIds.has(ev.id)) continue;
      pickedIds.add(ev.id);
      picked.push(ev);
      added += 1;
    }
  };

  // Bis zu je 3 pro Kategorie (Party, Kurs, Workshop, Pro/WSDC)
  addFromBucket(proWsdc, 3);
  addFromBucket(parties, 3);
  addFromBucket(prioritizedCourses, 3);
  addFromBucket(workshops, 3);

  // Übrige Slots chronologisch aus allen übrigen Treffern auffüllen
  for (const ev of sortedCandidates) {
    if (picked.length >= maxCount) break;
    if (pickedIds.has(ev.id)) continue;
    pickedIds.add(ev.id);
    picked.push(ev);
  }

  // Spotlight-Reihenfolge:
  // 1. Anfängerkurs (falls vorhanden) an Position 0
  // 2. Prominentestes Event (WSDC/Pro, sonst Festival/Workshop) an Position 1
  const ordered: WcsEvent[] = [];
  const remaining = [...picked].sort(compareByDateThenTitle);

  const beginnerIdx = remaining.findIndex((ev) => isBeginnerCourse(ev));
  if (beginnerIdx >= 0) {
    ordered.push(remaining.splice(beginnerIdx, 1)[0]);
  }

  const prominentIdx =
    remaining.findIndex((ev) => ev.wsdc) >= 0
      ? remaining.findIndex((ev) => ev.wsdc)
      : remaining.findIndex((ev) => ev.pro) >= 0
        ? remaining.findIndex((ev) => ev.pro)
        : remaining.findIndex((ev) => ev.kategorie === 'festival' || ev.kategorie === 'workshop');

  if (prominentIdx >= 0) {
    ordered.push(remaining.splice(prominentIdx, 1)[0]);
  }

  return [...ordered, ...remaining];
}

export function computeSugarPushHighlightBuckets(
  events: readonly WcsEvent[],
  userLocation: StoredUserLocation | null,
  options?: {
    todayIso?: string;
    windowDays?: number;
    minCurated?: number;
    radiusKm?: number;
    fallbackRadiusKm?: number;
    minNearMe?: number;
    maxNearMe?: number;
  },
): SugarPushHighlightBuckets {
  const todayIso = options?.todayIso ?? getTodayIso();
  const windowDays = options?.windowDays ?? SUGARPUSH_WSDC_WINDOW_DAYS;
  const minCurated = options?.minCurated ?? SUGARPUSH_MIN_CURATED_EVENTS;
  const radiusKm = options?.radiusKm ?? SUGARPUSH_NEAR_ME_RADIUS_KM;
  const fallbackRadiusKm = options?.fallbackRadiusKm ?? SUGARPUSH_NEAR_ME_FALLBACK_RADIUS_KM;
  const minNearMe = options?.minNearMe ?? SUGARPUSH_NEAR_ME_MIN_EVENTS;
  const maxNearMe = options?.maxNearMe ?? SUGARPUSH_NEAR_ME_MAX_EVENTS;

  const dated = events
    .filter((ev) => {
      if (!ev.datum) return false;
      const effectiveEnd = ev.endDatum || ev.datum;
      return effectiveEnd >= todayIso;
    })
    .sort(compareByDateThenTitle);

  const wsdcEuAll: WcsEvent[] = [];
  const wsdcGlobalAll: WcsEvent[] = [];
  const proAll: WcsEvent[] = [];
  const nearMePrimary: WcsEvent[] = [];
  const nearMeFallback: WcsEvent[] = [];

  for (const ev of dated) {
    if (ev.wsdc) {
      const cc = resolveEventCountryCode(ev);
      if (isEuropeanCountryCode(cc)) {
        wsdcEuAll.push(ev);
      } else {
        wsdcGlobalAll.push(ev);
      }
    } else if (ev.pro) {
      proAll.push(ev);
    }

    if (userLocation) {
      const dist = getEventDistanceFromPoint(ev, [userLocation.lat, userLocation.lng]);
      if (dist !== null) {
        if (dist <= radiusKm) {
          nearMePrimary.push({ ...ev, distanceKm: dist });
        }
        if (dist <= fallbackRadiusKm) {
          nearMeFallback.push({ ...ev, distanceKm: dist });
        }
      }
    }
  }

  const useFallbackRadius =
    userLocation !== null &&
    nearMePrimary.length < minNearMe &&
    nearMeFallback.length > nearMePrimary.length;
  const activeNearMePool = useFallbackRadius ? nearMeFallback : nearMePrimary;
  const activeNearMeRadiusKm = useFallbackRadius ? fallbackRadiusKm : radiusKm;

  return {
    wsdcEu: sliceUpcomingWindow(wsdcEuAll, todayIso, windowDays, minCurated),
    wsdcGlobal: sliceUpcomingWindow(wsdcGlobalAll, todayIso, windowDays, minCurated),
    pro: sliceUpcomingWindow(proAll, todayIso, windowDays, minCurated),
    nearMe: userLocation ? curateNearMeEvents(activeNearMePool, maxNearMe) : [],
    nearMeTotalCount: userLocation ? activeNearMePool.length : 0,
    nearMeRadiusKm: activeNearMeRadiusKm,
  };
}

export function isValidStoredUserLocation(value: unknown): value is StoredUserLocation {
  if (!value || typeof value !== 'object') return false;
  const rec = value as Record<string, unknown>;
  if (typeof rec.lat !== 'number' || !Number.isFinite(rec.lat)) return false;
  if (typeof rec.lng !== 'number' || !Number.isFinite(rec.lng)) return false;
  if (rec.lat < -90 || rec.lat > 90 || rec.lng < -180 || rec.lng > 180) return false;
  if (rec.label !== undefined && typeof rec.label !== 'string') return false;
  if (typeof rec.updatedAt !== 'number' || !Number.isFinite(rec.updatedAt)) return false;
  return true;
}

export function readStoredUserLocation(): StoredUserLocation | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SUGARPUSH_USER_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidStoredUserLocation(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeStoredUserLocation(loc: StoredUserLocation): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SUGARPUSH_USER_LOCATION_STORAGE_KEY, JSON.stringify(loc));
  } catch {
    // Ignore storage quota/privacy errors gracefully.
  }
}

export function clearStoredUserLocation(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SUGARPUSH_USER_LOCATION_STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully.
  }
}
