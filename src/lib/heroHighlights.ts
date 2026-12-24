import { calculateHaversineKm, CITY_COORDS } from './geo.ts';

/**
 * Pure Hilfsfunktionen für das 1er-/2er-Layout und
 * seitenweise Blättern in den Regionalen Hero-Highlights.
 */

/** Minimale Viewport-Breite (px, Tailwind `xl`), ab der die Highlights im 3-Spalten-Band 2 Events nebeneinander zeigen. */
export const DUAL_HIGHLIGHT_MIN_VIEWPORT_WIDTH = 1280;

export type HighlightItemsPerPage = 1 | 2;

/**
 * Entscheidet anhand der Viewport-Breite und Event-Anzahl,
 * ob 1 oder 2 Highlights gleichzeitig angezeigt werden.
 */
export function computeHighlightItemsPerPage(
  viewportWidth: number,
  totalEvents: number,
): HighlightItemsPerPage {
  if (
    totalEvents >= 2 &&
    Number.isFinite(viewportWidth) &&
    viewportWidth >= DUAL_HIGHLIGHT_MIN_VIEWPORT_WIDTH
  ) {
    return 2;
  }
  return 1;
}

/** Anzahl der Blätter-Seiten für eine gegebene Event-Anzahl und Seitengröße. */
export function getHighlightPageCount(
  totalEvents: number,
  itemsPerPage: HighlightItemsPerPage,
): number {
  if (totalEvents <= 0) return 0;
  return Math.ceil(totalEvents / itemsPerPage);
}

/**
 * Normalisiert einen Startindex auf einen gültigen Seitenanfang
 * (bei `itemsPerPage === 2` immer ein Vielfaches von 2).
 */
export function normalizeHighlightStartIndex(
  index: number,
  totalEvents: number,
  itemsPerPage: HighlightItemsPerPage,
): number {
  if (totalEvents <= 0) return 0;
  const clamped = Math.max(0, Math.min(Math.floor(index), totalEvents - 1));
  if (itemsPerPage === 2) {
    return Math.floor(clamped / 2) * 2;
  }
  return clamped;
}

/**
 * Blättert seitenweise vor (+1) oder zurück (-1) mit sauberem Wrap-Around.
 */
export function stepHighlightIndex(
  currentIndex: number,
  dir: -1 | 1,
  totalEvents: number,
  itemsPerPage: HighlightItemsPerPage,
): number {
  const pageCount = getHighlightPageCount(totalEvents, itemsPerPage);
  if (pageCount <= 1) return 0;
  const normalized = normalizeHighlightStartIndex(currentIndex, totalEvents, itemsPerPage);
  const currentPage = Math.floor(normalized / itemsPerPage);
  const nextPage = (currentPage + dir + pageCount) % pageCount;
  return nextPage * itemsPerPage;
}

/**
 * Liefert den normalisierten Startindex und die aktuell sichtbaren 1–2 Events.
 */
export function getVisibleHighlightEvents<T>(
  events: readonly T[],
  index: number,
  itemsPerPage: HighlightItemsPerPage,
): { startIndex: number; items: T[] } {
  const startIndex = normalizeHighlightStartIndex(index, events.length, itemsPerPage);
  return {
    startIndex,
    items: events.slice(startIndex, startIndex + itemsPerPage),
  };
}

/**
 * Formatiert den Zähler in der Highlights-Kopfzeile:
 * z. B. „1/12“ (einzelnes Event) oder „1–2/12“ (zwei Events).
 */
export function formatHighlightCounter(
  startIndex: number,
  visibleCount: number,
  totalEvents: number,
): string {
  if (totalEvents <= 0 || visibleCount <= 0) return `0/${Math.max(0, totalEvents)}`;
  const from = startIndex + 1;
  const to = Math.min(totalEvents, startIndex + visibleCount);
  return to > from ? `${from}–${to}/${totalEvents}` : `${from}/${totalEvents}`;
}

/**
 * Findet die früheste Party aus dem restlichen Regionalbestand,
 * sofern sie vor der frühesten Party der gewählten Stadt stattfindet
 * (oder die gewählte Stadt aktuell gar keine datierte Party hat).
 */
export function findRegionalFallbackParty<
  T extends { region: string; kategorie: string; datum: string },
>(regionalEvents: readonly T[], selectedCity: string): T | null {
  if (!selectedCity || selectedCity === 'all' || regionalEvents.length === 0) {
    return null;
  }

  let earliestCityParty: T | null = null;
  let earliestRegionalParty: T | null = null;

  for (const ev of regionalEvents) {
    if (ev.kategorie !== 'party' || !ev.datum) continue;
    if (ev.region === selectedCity) {
      if (!earliestCityParty || ev.datum < earliestCityParty.datum) {
        earliestCityParty = ev;
      }
    } else if (!earliestRegionalParty || ev.datum < earliestRegionalParty.datum) {
      earliestRegionalParty = ev;
    }
  }

  if (!earliestRegionalParty) return null;
  if (!earliestCityParty || earliestRegionalParty.datum < earliestCityParty.datum) {
    return earliestRegionalParty;
  }
  return null;
}

/**
 * Berechnet die Luftlinie (km, gerundet) von der gewählten Stadt zum Ziel-Event.
 * Fällt niemals auf die statische Hannover-Distanz zurück, wenn eine andere Stadt aktiv ist.
 */
export function computeCityToEventDistanceKm(
  selectedCity: string,
  target: { region: string; lat: number | null; lng: number | null; distanceKm: number | null },
  regionalEvents: readonly { region: string; lat: number | null; lng: number | null }[],
): number | null {
  const cityKey = (selectedCity || '').trim().toLowerCase();
  if (!cityKey || cityKey === 'all') return target.distanceKm ?? null;

  let origin: readonly [number, number] | null = CITY_COORDS[cityKey] ?? null;
  if (!origin) {
    const sample = regionalEvents.find(
      (ev) =>
        ev.region === selectedCity &&
        typeof ev.lat === 'number' &&
        typeof ev.lng === 'number' &&
        Number.isFinite(ev.lat) &&
        Number.isFinite(ev.lng),
    );
    if (sample && sample.lat !== null && sample.lng !== null) {
      origin = [sample.lat, sample.lng];
    }
  }

  let dest: readonly [number, number] | null =
    typeof target.lat === 'number' &&
    typeof target.lng === 'number' &&
    Number.isFinite(target.lat) &&
    Number.isFinite(target.lng)
      ? [target.lat, target.lng]
      : (CITY_COORDS[(target.region || '').trim().toLowerCase()] ?? null);

  if (origin && dest) {
    return Math.round(calculateHaversineKm(origin, dest));
  }
  return cityKey === 'hannover' ? (target.distanceKm ?? null) : null;
}
