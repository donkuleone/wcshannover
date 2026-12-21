import { describe, expect, it } from 'vitest';
import type { WcsEvent } from './types.ts';
import {
  WATCHLIST_STORAGE_KEY,
  buildWatchlistShareUrl,
  buildWatchlistShortShareUrl,
  isValidWatchlistShareCode,
  mergeWatchlistIds,
  normalizeWatchlistIds,
  readSavedParamFromSearch,
  readWatchlistIds,
  resolveWatchlistEvents,
  toggleWatchlistId,
  writeWatchlistIds,
} from './watchlist.ts';

function makeEvent(id: string, titel = id): WcsEvent {
  return {
    id,
    status: 'aktiv',
    datum: '2027-02-10',
    endDatum: '',
    uhrzeit: '20:00 – 23:00 Uhr',
    titel,
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover',
    ort: 'Hannover',
    veranstalter: 'Test',
    preis: '',
    quelle: '',
    website: '',
    anmeldung: '',
    beschreibung: '',
    hinzugefuegt_am: '',
    wsdc: false,
    pro: false,
    inklParty: '',
    parentId: '',
    mitgliedschaft: '',
    mitgliedschaftQuelle: '',
    hotelUrl: '',
    trainer: '',
    ticketStatus: '',
    videoUrl: '',
    anmeldungModus: '',
    locationDetails: '',
    highlight: '',
    countryCode: 'DE',
    lat: 52.3759,
    lng: 9.732,
    wiederholung: '',
    distanceKm: 0,
  };
}

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('watchlist helpers', () => {
  it('normalizes, trims, and deduplicates IDs', () => {
    expect(normalizeWatchlistIds([' ev-1 ', '', 'ev-2', 'ev-1', 42, 'x'.repeat(101)])).toEqual([
      'ev-1',
      'ev-2',
    ]);
  });

  it('persists and reads IDs from storage and removes key when empty', () => {
    const store = createMemoryStorage();
    expect(readWatchlistIds(store)).toEqual([]);

    writeWatchlistIds(['ev-a', 'ev-b', 'ev-a'], store);
    expect(store.getItem(WATCHLIST_STORAGE_KEY)).toBe('["ev-a","ev-b"]');
    expect(readWatchlistIds(store)).toEqual(['ev-a', 'ev-b']);

    writeWatchlistIds([], store);
    expect(store.getItem(WATCHLIST_STORAGE_KEY)).toBeNull();
    expect(readWatchlistIds(store)).toEqual([]);
  });

  it('toggles and merges IDs without duplicates', () => {
    const addRes = toggleWatchlistId(['ev-1'], 'ev-2');
    expect(addRes).toEqual({ nextIds: ['ev-1', 'ev-2'], added: true });

    const rmRes = toggleWatchlistId(addRes.nextIds, 'ev-1');
    expect(rmRes).toEqual({ nextIds: ['ev-2'], added: false });

    const mergeRes = mergeWatchlistIds(['ev-1', 'ev-2'], ['ev-2', 'ev-3', 'ev-4']);
    expect(mergeRes).toEqual({ nextIds: ['ev-1', 'ev-2', 'ev-3', 'ev-4'], addedCount: 2 });
  });

  it('parses ?saved=mine, legacy ?saved=id1,id2 and short ?s=<code> parameters', () => {
    expect(readSavedParamFromSearch('')).toEqual({ mode: 'off', sharedIds: [] });
    expect(readSavedParamFromSearch('?saved=mine')).toEqual({ mode: 'mine', sharedIds: [] });
    expect(readSavedParamFromSearch('?saved=ev-1,ev-2,ev-1')).toEqual({
      mode: 'shared',
      sharedIds: ['ev-1', 'ev-2'],
    });
    expect(readSavedParamFromSearch('?s=a2b3c4d5')).toEqual({
      mode: 'shared',
      sharedIds: [],
      sharedCode: 'a2b3c4d5',
    });
    expect(readSavedParamFromSearch('?s=bad!code')).toEqual({ mode: 'off', sharedIds: [] });
  });

  it('validates share codes and builds short shareable URLs', () => {
    expect(isValidWatchlistShareCode('a2b3c4d5')).toBe(true);
    expect(isValidWatchlistShareCode('abc')).toBe(false);
    expect(isValidWatchlistShareCode('invalid/code')).toBe(false);

    expect(
      buildWatchlistShortShareUrl('a2b3c4d5', {
        origin: 'https://www.wcs-hannover.de',
        pathname: '/planer/',
        view: 'timeline',
      }),
    ).toBe('https://www.wcs-hannover.de/planer/?s=a2b3c4d5');

    expect(
      buildWatchlistShortShareUrl('a2b3c4d5', {
        origin: 'https://sugarpush.dance',
        pathname: '/planer/',
        view: 'calendar',
      }),
    ).toBe('https://sugarpush.dance/planer/?view=calendar&s=a2b3c4d5');
  });

  it('builds clean shareable URLs for /planer/', () => {
    expect(
      buildWatchlistShareUrl(['ev-wsdc-budafest-jan27', 'ev-hh-party'], {
        origin: 'https://www.wcs-hannover.de',
        pathname: '/planer/',
        view: 'timeline',
      }),
    ).toBe('https://www.wcs-hannover.de/planer/?saved=ev-wsdc-budafest-jan27%2Cev-hh-party');

    expect(
      buildWatchlistShareUrl(['ev-1'], {
        origin: 'https://www.wcs-hannover.de',
        pathname: '/planer/',
        view: 'map',
      }),
    ).toBe('https://www.wcs-hannover.de/planer/?view=map&saved=ev-1');
  });

  it('resolves active events in canonical order and counts expired IDs', () => {
    const all = [makeEvent('ev-1'), makeEvent('ev-2'), makeEvent('ev-3')];
    const resolved = resolveWatchlistEvents(all, ['ev-3', 'ev-expired', 'ev-1']);
    expect(resolved.events.map((e) => e.id)).toEqual(['ev-1', 'ev-3']);
    expect(resolved.missingCount).toBe(1);
  });
});
