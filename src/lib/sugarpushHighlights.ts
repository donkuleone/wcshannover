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
export const SUGARPUSH_WSDC_WINDOW_DAYS = 90;
export const SUGARPUSH_MIN_CURATED_EVENTS = 12;
export const SUGARPUSH_NEAREST_CITY_MAX_KM = 120;
export const SUGARPUSH_USER_LOCATION_STORAGE_KEY = 'sugarpush_user_location_v1';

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

export function getEventPoint(ev: WcsEvent): readonly [number, number] | null {
  if (typeof ev.lat === 'number' && Number.isFinite(ev.lat) && typeof ev.lng === 'number' && Number.isFinite(ev.lng)) {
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

export function computeSugarPushHighlightBuckets(
  events: readonly WcsEvent[],
  userLocation: StoredUserLocation | null,
  options?: {
    todayIso?: string;
    windowDays?: number;
    minCurated?: number;
    radiusKm?: number;
  },
): SugarPushHighlightBuckets {
  const todayIso = options?.todayIso ?? getTodayIso();
  const windowDays = options?.windowDays ?? SUGARPUSH_WSDC_WINDOW_DAYS;
  const minCurated = options?.minCurated ?? SUGARPUSH_MIN_CURATED_EVENTS;
  const radiusKm = options?.radiusKm ?? SUGARPUSH_NEAR_ME_RADIUS_KM;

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
  const nearMe: WcsEvent[] = [];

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
      if (dist !== null && dist <= radiusKm) {
        nearMe.push({ ...ev, distanceKm: dist });
      }
    }
  }

  return {
    wsdcEu: sliceUpcomingWindow(wsdcEuAll, todayIso, windowDays, minCurated),
    wsdcGlobal: sliceUpcomingWindow(wsdcGlobalAll, todayIso, windowDays, minCurated),
    pro: sliceUpcomingWindow(proAll, todayIso, windowDays, minCurated),
    nearMe,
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
