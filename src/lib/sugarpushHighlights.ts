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

export const SUGARPUSH_NEAR_ME_RADIUS_KM = 200;
export const SUGARPUSH_NEAR_ME_COURSE_RADIUS_KM = 75;
export const SUGARPUSH_NEAR_ME_WINDOW_DAYS = 30;
export const SUGARPUSH_NEAR_ME_MIN_EVENTS = 6;
export const SUGARPUSH_NEAR_ME_MAX_EVENTS = 12;
export const SUGARPUSH_NEAR_ME_MAX_COURSES = 3;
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

function compareByDistanceThenDate(a: WcsEvent, b: WcsEvent): number {
  const da = typeof a.distanceKm === 'number' ? a.distanceKm : Infinity;
  const db = typeof b.distanceKm === 'number' ? b.distanceKm : Infinity;
  if (da !== db) return da - db;
  return compareByDateThenTitle(a, b);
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
  maxCount?: number,
): WcsEvent[] {
  const cutoffIso = addDaysIso(todayIso, windowDays);
  const inWindow = sortedEvents.filter((ev) => ev.datum && ev.datum <= cutoffIso);
  const picked =
    inWindow.length >= minCount ? inWindow : sortedEvents.slice(0, Math.max(minCount, inWindow.length));
  return typeof maxCount === 'number' ? picked.slice(0, maxCount) : picked;
}

function curateNearMeEvents(
  sortedEvents: readonly WcsEvent[],
  todayIso: string,
  windowDays: number,
  minCount: number,
  maxCount: number,
  maxCourses = SUGARPUSH_NEAR_ME_MAX_COURSES,
): WcsEvent[] {
  const cutoffIso = addDaysIso(todayIso, windowDays);
  const inWindow = sortedEvents.filter((ev) => ev.datum && ev.datum <= cutoffIso);
  const pool = inWindow.length >= minCount ? inWindow : sortedEvents;

  const nonCourses = pool.filter((ev) => ev.kategorie !== 'kurs');
  const courses = pool.filter((ev) => ev.kategorie === 'kurs');

  // Kurse nach Entfernung priorisieren (nähere zuerst, dann Datum).
  const beginnerCourses = courses
    .filter((ev) => isBeginnerCourse(ev))
    .sort(compareByDistanceThenDate);
  const higherLevelCourses = courses
    .filter((ev) => !isBeginnerCourse(ev))
    .sort(compareByDistanceThenDate);

  // Maximal 3 Kurse: höchstens 1 Anfängerkurs (den nächstgelegenen),
  // die übrigen Kurs-Slots mit höheren Levels (nächstgelegene zuerst).
  const selectedCourses: WcsEvent[] = [];
  if (beginnerCourses.length > 0 && maxCourses > 0) {
    selectedCourses.push(beginnerCourses[0]);
  }
  for (const ev of higherLevelCourses) {
    if (selectedCourses.length >= maxCourses) break;
    selectedCourses.push(ev);
  }

  const remainingSlots = Math.max(0, maxCount - selectedCourses.length);
  const selectedNonCourses = nonCourses.slice(0, remainingSlots);

  // Wenn durch das Kurs-Limit noch Slots frei sind, mit weiteren Nicht-Kursen
  // aus dem Gesamtbestand auffüllen (falls pool === inWindow war).
  if (selectedNonCourses.length + selectedCourses.length < minCount && pool === inWindow) {
    const pickedIds = new Set(selectedNonCourses.map((ev) => ev.id));
    const extraNonCourses = sortedEvents.filter(
      (ev) => ev.kategorie !== 'kurs' && !pickedIds.has(ev.id),
    );
    for (const ev of extraNonCourses) {
      if (selectedNonCourses.length + selectedCourses.length >= Math.min(minCount, maxCount)) break;
      selectedNonCourses.push(ev);
    }
  }

  selectedNonCourses.sort(compareByDateThenTitle);

  // Platzierung: Kurse frühestens auf Platz 2 (Index 1) und möglichst
  // niemals zwei Kurse direkt hintereinander (N, C, N, C, N, C, ...).
  const result: WcsEvent[] = [];
  let nonCourseIdx = 0;
  let courseIdx = 0;

  while (nonCourseIdx < selectedNonCourses.length || courseIdx < selectedCourses.length) {
    const lastWasCourse = result.length > 0 && result[result.length - 1].kategorie === 'kurs';
    const canPlaceCourse =
      courseIdx < selectedCourses.length &&
      (result.length > 0 || nonCourseIdx >= selectedNonCourses.length) &&
      (!lastWasCourse || nonCourseIdx >= selectedNonCourses.length);

    if (canPlaceCourse) {
      result.push(selectedCourses[courseIdx++]);
    } else if (nonCourseIdx < selectedNonCourses.length) {
      result.push(selectedNonCourses[nonCourseIdx++]);
    } else if (courseIdx < selectedCourses.length) {
      result.push(selectedCourses[courseIdx++]);
    }
  }

  return result;
}

export function computeSugarPushHighlightBuckets(
  events: readonly WcsEvent[],
  userLocation: StoredUserLocation | null,
  options?: {
    todayIso?: string;
    windowDays?: number;
    minCurated?: number;
    radiusKm?: number;
    courseRadiusKm?: number;
    nearMeWindowDays?: number;
    minNearMe?: number;
    maxNearMe?: number;
    maxNearMeCourses?: number;
  },
): SugarPushHighlightBuckets {
  const todayIso = options?.todayIso ?? getTodayIso();
  const windowDays = options?.windowDays ?? SUGARPUSH_WSDC_WINDOW_DAYS;
  const minCurated = options?.minCurated ?? SUGARPUSH_MIN_CURATED_EVENTS;
  const radiusKm = options?.radiusKm ?? SUGARPUSH_NEAR_ME_RADIUS_KM;
  const courseRadiusKm = options?.courseRadiusKm ?? SUGARPUSH_NEAR_ME_COURSE_RADIUS_KM;
  const nearMeWindowDays = options?.nearMeWindowDays ?? SUGARPUSH_NEAR_ME_WINDOW_DAYS;
  const minNearMe = options?.minNearMe ?? SUGARPUSH_NEAR_ME_MIN_EVENTS;
  const maxNearMe = options?.maxNearMe ?? SUGARPUSH_NEAR_ME_MAX_EVENTS;
  const maxNearMeCourses = options?.maxNearMeCourses ?? SUGARPUSH_NEAR_ME_MAX_COURSES;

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
  const nearMeAll: WcsEvent[] = [];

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
      const maxAllowedDist = ev.kategorie === 'kurs' ? Math.min(radiusKm, courseRadiusKm) : radiusKm;
      if (dist !== null && dist <= maxAllowedDist) {
        nearMeAll.push({ ...ev, distanceKm: dist });
      }
    }
  }

  return {
    wsdcEu: sliceUpcomingWindow(wsdcEuAll, todayIso, windowDays, minCurated),
    wsdcGlobal: sliceUpcomingWindow(wsdcGlobalAll, todayIso, windowDays, minCurated),
    pro: sliceUpcomingWindow(proAll, todayIso, windowDays, minCurated),
    nearMe: userLocation
      ? curateNearMeEvents(nearMeAll, todayIso, nearMeWindowDays, minNearMe, maxNearMe, maxNearMeCourses)
      : [],
    nearMeTotalCount: userLocation ? nearMeAll.length : 0,
    nearMeRadiusKm: radiusKm,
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
