/** Kern-Orte der regionalen Highlights in fester Reihenfolge (Rest alphabetisch). */
export const HERO_CORE_CITY_KEYS = [
  'hannover',
  'hildesheim',
  'braunschweig',
  'hameln',
  'garbsen',
  'gehrden',
] as const;

/** Zeilenbudget der Städte-Pills je Viewport-Breite (xl: schmale linke Steuer-Spalte im 3-Spalten-Band). */
export function getPillRowBudget(viewportWidth: number): number {
  if (viewportWidth >= 1280) return 5;
  return viewportWidth >= 1024 ? 3 : 2;
}

/** Sortiert: Kern-Orte in fester Reihenfolge, danach alle übrigen alphabetisch (DE). */
export function sortHeroCities<T extends { key: string; label: string }>(cities: T[]): T[] {
  const core = HERO_CORE_CITY_KEYS as readonly string[];
  return [...cities].sort((a, b) => {
    const ia = core.indexOf(a.key);
    const ib = core.indexOf(b.key);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.label.localeCompare(b.label, 'de');
  });
}

/**
 * Wie viele der Pills (nach „Alle“) passen in `maxRows` Zeilen?
 * Passen alle, wird kein Toggle benötigt (Rückgabe = widths.length).
 * Sonst bleibt in der letzten Zeile Platz für den Toggle-Button.
 * Mindestens `minVisible` (Kern-Orte) bleiben immer sichtbar.
 */
export function computeVisiblePillCount(opts: {
  firstWidth: number;
  widths: number[];
  toggleWidth: number;
  containerWidth: number;
  gap: number;
  maxRows: number;
  minVisible?: number;
}): number {
  const { firstWidth, widths, toggleWidth, containerWidth, gap, maxRows } = opts;
  const minVisible = Math.min(opts.minVisible ?? 0, widths.length);

  const layout = (items: number[]): number => {
    let rows = 1;
    let x = 0;
    for (const w of items) {
      const need = x === 0 ? w : x + gap + w;
      if (need > containerWidth && x > 0) {
        rows += 1;
        x = w;
      } else {
        x = need;
      }
    }
    return rows;
  };

  if (layout([firstWidth, ...widths]) <= maxRows) return widths.length;
  for (let n = widths.length - 1; n > minVisible; n--) {
    if (layout([firstWidth, ...widths.slice(0, n), toggleWidth]) <= maxRows) return n;
  }
  return minVisible;
}
