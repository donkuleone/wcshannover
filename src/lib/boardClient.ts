/**
 * Schlanker Browser-Client zum einmaligen Laden der Pinnwand-Zählwerte (`/api/board?counts=1`).
 * Fällt bei Offline-/Local-Dev-Umgebungen still auf `{}` zurück (0 Rauschen, kein Fehler).
 */
import type { BoardEventCounts } from './board.ts';

let cachedPromise: Promise<Record<string, BoardEventCounts>> | null = null;
let cachedValue: Record<string, BoardEventCounts> | null = null;

export function getCachedBoardCounts(): Record<string, BoardEventCounts> | null {
  return cachedValue;
}

export function fetchBoardCountsOnce(): Promise<Record<string, BoardEventCounts>> {
  if (cachedValue !== null) return Promise.resolve(cachedValue);
  if (cachedPromise !== null) return cachedPromise;
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return Promise.resolve({});
  }

  cachedPromise = fetch('/api/board?counts=1', {
    headers: { Accept: 'application/json' },
  })
    .then((res) => {
      if (!res.ok) return null;
      return res.json() as Promise<{ ok?: boolean; counts?: Record<string, BoardEventCounts> }>;
    })
    .then((payload) => {
      const counts =
        payload && typeof payload === 'object' && payload.ok && payload.counts
          ? payload.counts
          : {};
      cachedValue = counts;
      return counts;
    })
    .catch(() => {
      cachedValue = {};
      return {};
    });

  return cachedPromise;
}

/** Nur für Unit-Tests. */
export function resetBoardCountsCache(): void {
  cachedPromise = null;
  cachedValue = null;
}
