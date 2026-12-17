import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import {
  WATCHLIST_CHANGE_EVENT,
  WATCHLIST_STORAGE_KEY,
  mergeWatchlistIds,
  readWatchlistIds,
  toggleWatchlistId,
  writeWatchlistIds,
} from './watchlist.ts';

export interface WatchlistHook {
  savedIds: string[];
  savedIdSet: ReadonlySet<string>;
  isSaved: (eventId: string) => boolean;
  toggleSaved: (eventId: string) => boolean;
  mergeSaved: (incomingIds: readonly string[]) => number;
  clearSaved: () => void;
}

/**
 * Reaktiver Preact-Hook für die lokale Merkliste inkl. Synchronisation über Tabs
 * und Komponenten im selben Tab.
 */
export function useWatchlist(): WatchlistHook {
  const [savedIds, setSavedIds] = useState<string[]>(() => readWatchlistIds());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromStorage = () => {
      setSavedIds(readWatchlistIds());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === WATCHLIST_STORAGE_KEY) {
        syncFromStorage();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener(WATCHLIST_CHANGE_EVENT, syncFromStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(WATCHLIST_CHANGE_EVENT, syncFromStorage);
    };
  }, []);

  const savedIdSet = useMemo(() => new Set(savedIds), [savedIds]);

  const isSaved = useCallback((eventId: string) => savedIdSet.has(eventId), [savedIdSet]);

  const toggleSaved = useCallback((eventId: string): boolean => {
    const current = readWatchlistIds();
    const { nextIds, added } = toggleWatchlistId(current, eventId);
    const written = writeWatchlistIds(nextIds);
    setSavedIds(written);
    return added;
  }, []);

  const mergeSaved = useCallback((incomingIds: readonly string[]): number => {
    const current = readWatchlistIds();
    const { nextIds, addedCount } = mergeWatchlistIds(current, incomingIds);
    const written = writeWatchlistIds(nextIds);
    setSavedIds(written);
    return addedCount;
  }, []);

  const clearSaved = useCallback(() => {
    writeWatchlistIds([]);
    setSavedIds([]);
  }, []);

  return {
    savedIds,
    savedIdSet,
    isSaved,
    toggleSaved,
    mergeSaved,
    clearSaved,
  };
}
