import { SITE_CONFIG } from './config.ts';
import type { WcsEvent } from './types.ts';

export const WATCHLIST_STORAGE_KEY = 'wcs-saved-events-v1';
export const WATCHLIST_CHANGE_EVENT = 'wcs-watchlist-change';

export type WatchlistViewMode = 'off' | 'mine' | 'shared';

export interface ParsedSavedParam {
  mode: WatchlistViewMode;
  sharedIds: string[];
  sharedCode?: string;
}

const MAX_EVENT_ID_LENGTH = 100;
const MAX_WATCHLIST_ITEMS = 120;
const WATCHLIST_SHARE_CODE_RE = /^[a-zA-Z0-9_-]{4,16}$/;

/**
 * Prüft, ob ein Kurzcode für geteilte Merklisten (`/planer/?s=<code>`) gültig formatiert ist.
 */
export function isValidWatchlistShareCode(raw: unknown): raw is string {
  return typeof raw === 'string' && WATCHLIST_SHARE_CODE_RE.test(raw.trim());
}

function getSafeStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Bereinigt eine Liste von Event-IDs (Trimmen, Deduplizieren, Schutz vor Leer-/Überlängenwerten).
 */
export function normalizeWatchlistIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim();
    if (!cleaned || cleaned.length > MAX_EVENT_ID_LENGTH) continue;
    if (seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
    if (result.length >= MAX_WATCHLIST_ITEMS) break;
  }
  return result;
}

/**
 * Liest die lokal gespeicherten Event-IDs aus localStorage.
 */
export function readWatchlistIds(storage?: Storage | null): string[] {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return normalizeWatchlistIds(parsed);
  } catch {
    return [];
  }
}

/**
 * Speichert die bereinigte Liste in localStorage und benachrichtigt andere Komponenten im selben Tab.
 */
export function writeWatchlistIds(ids: readonly string[], storage?: Storage | null): string[] {
  const normalized = normalizeWatchlistIds([...ids]);
  const store = getSafeStorage(storage);
  if (store) {
    try {
      if (normalized.length === 0) {
        store.removeItem(WATCHLIST_STORAGE_KEY);
      } else {
        store.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(normalized));
      }
    } catch {
      // Ignorieren, falls Private-Mode / Storage-Quota greift
    }
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(WATCHLIST_CHANGE_EVENT, { detail: normalized }));
    } catch {
      // Ignorieren in minimalen Test-Umgebungen
    }
  }
  return normalized;
}

/**
 * Fügt eine Event-ID zur Merkliste hinzu oder entfernt sie wieder.
 */
export function toggleWatchlistId(
  currentIds: readonly string[],
  eventId: string,
): { nextIds: string[]; added: boolean } {
  const cleaned = String(eventId || '').trim();
  const base = normalizeWatchlistIds([...currentIds]);
  if (!cleaned || cleaned.length > MAX_EVENT_ID_LENGTH) {
    return { nextIds: base, added: false };
  }
  if (base.includes(cleaned)) {
    return {
      nextIds: base.filter((id) => id !== cleaned),
      added: false,
    };
  }
  return {
    nextIds: normalizeWatchlistIds([...base, cleaned]),
    added: true,
  };
}

/**
 * Führt eine geteilte Merkliste ohne Duplikate in die eigene Merkliste zusammen.
 */
export function mergeWatchlistIds(
  existingIds: readonly string[],
  incomingIds: readonly string[],
): { nextIds: string[]; addedCount: number } {
  const base = normalizeWatchlistIds([...existingIds]);
  const existingSet = new Set(base);
  const toAdd = normalizeWatchlistIds([...incomingIds]).filter((id) => !existingSet.has(id));
  const nextIds = normalizeWatchlistIds([...base, ...toAdd]);
  return {
    nextIds,
    addedCount: Math.max(0, nextIds.length - base.length),
  };
}

/**
 * Parst die URL-Parameter `?s=<code>` und `?saved=...`:
 * - `?s=<code>` -> `mode: 'shared'` mit `sharedCode` (Kurzlink aus D1)
 * - `?saved=mine` -> `mode: 'mine'` (öffnet eigene lokale Merkliste)
 * - `?saved=id1,id2,...` -> `mode: 'shared'` mit den enthaltenen Event-IDs (Legacy-Fallback)
 * - sonst -> `mode: 'off'`
 */
export function readSavedParamFromSearch(search: string): ParsedSavedParam {
  const params = new URLSearchParams(search || '');
  const shortCode = (params.get('s') || '').trim();
  if (isValidWatchlistShareCode(shortCode)) {
    return { mode: 'shared', sharedIds: [], sharedCode: shortCode };
  }
  const raw = (params.get('saved') || '').trim();
  if (!raw) {
    return { mode: 'off', sharedIds: [] };
  }
  if (raw.toLowerCase() === 'mine') {
    return { mode: 'mine', sharedIds: [] };
  }
  const sharedIds = normalizeWatchlistIds(raw.split(','));
  if (sharedIds.length === 0) {
    return { mode: 'off', sharedIds: [] };
  }
  return { mode: 'shared', sharedIds };
}

/**
 * Erzeugt eine kurze teilbare URL für eine in D1 gespeicherte Merkliste (`/planer/?s=<code>`).
 */
export function buildWatchlistShortShareUrl(
  code: string,
  options?: {
    origin?: string;
    pathname?: string;
    view?: 'list' | 'timeline' | 'calendar' | 'map';
  },
): string {
  const origin = (
    options?.origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : SITE_CONFIG.canonicalUrl)
  ).replace(/\/$/, '');
  const pathname = options?.pathname || '/planer/';
  const params = new URLSearchParams();
  if (options?.view && !(pathname === '/planer/' && options.view === 'timeline')) {
    params.set('view', options.view);
  }
  params.set('s', code.trim());
  const qs = params.toString();
  return `${origin}${pathname}${qs ? `?${qs}` : ''}`;
}

/**
 * Legt eine geteilte Merkliste in D1 an (bzw. dedupliziert bestehende Kombinationen)
 * und gibt den Kurzcode zurück. Bei Netzwerk-/API-Fehlern wird `null` geliefert,
 * sodass das UI nahtlos auf den langen Fallback-Link zurückfallen kann.
 */
export async function createSharedWatchlistCode(ids: readonly string[]): Promise<string | null> {
  const normalized = normalizeWatchlistIds([...ids]);
  if (normalized.length === 0) return null;
  try {
    const res = await fetch('/api/watchlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: normalized }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; code?: string };
    if (data?.ok && isValidWatchlistShareCode(data.code)) {
      return data.code.trim();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Lädt die Event-IDs einer geteilten Kurzlink-Merkliste aus D1.
 */
export async function fetchSharedWatchlistIds(code: string): Promise<string[] | null> {
  if (!isValidWatchlistShareCode(code)) return null;
  try {
    const res = await fetch(`/api/watchlist?code=${encodeURIComponent(code.trim())}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; ids?: unknown };
    if (!data?.ok) return null;
    return normalizeWatchlistIds(data.ids);
  } catch {
    return null;
  }
}

/**
 * Erzeugt eine teilbare Wunschlisten-URL für die übergebenen Event-IDs.
 * Standardziel ist der Event-Planer (`/planer/`) in der Jahres-Timeline-Ansicht.
 */
export function buildWatchlistShareUrl(
  ids: readonly string[],
  options?: {
    origin?: string;
    pathname?: string;
    view?: 'list' | 'timeline' | 'calendar' | 'map';
  },
): string {
  const normalized = normalizeWatchlistIds([...ids]);
  const origin = (
    options?.origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : SITE_CONFIG.canonicalUrl)
  ).replace(/\/$/, '');
  const pathname = options?.pathname || '/planer/';
  const params = new URLSearchParams();
  if (options?.view && !(pathname === '/planer/' && options.view === 'timeline')) {
    params.set('view', options.view);
  }
  if (normalized.length > 0) {
    params.set('saved', normalized.join(','));
  }
  const qs = params.toString();
  return `${origin}${pathname}${qs ? `?${qs}` : ''}`;
}

/**
 * Löst gespeicherte Event-IDs gegen die aktuell geladenen Events auf (behält die
 * kanonische chronologische Sortierung bei und zählt abgelaufene/fehlende IDs).
 */
export function resolveWatchlistEvents(
  allEvents: readonly WcsEvent[],
  ids: readonly string[],
): { events: WcsEvent[]; missingCount: number } {
  const normalized = normalizeWatchlistIds([...ids]);
  if (normalized.length === 0) {
    return { events: [], missingCount: 0 };
  }
  const idSet = new Set(normalized);
  const events = allEvents.filter((ev) => idSet.has(ev.id));
  const foundSet = new Set(events.map((ev) => ev.id));
  let missingCount = 0;
  for (const id of normalized) {
    if (!foundSet.has(id)) missingCount += 1;
  }
  return { events, missingCount };
}
