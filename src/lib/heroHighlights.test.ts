import { describe, expect, it } from 'vitest';
import {
  computeCityToEventDistanceKm,
  computeHighlightItemsPerPage,
  DUAL_HIGHLIGHT_MIN_VIEWPORT_WIDTH,
  findRegionalFallbackParty,
  formatHighlightCounter,
  getHighlightPageCount,
  getVisibleHighlightEvents,
  normalizeHighlightStartIndex,
  stepHighlightIndex,
} from './heroHighlights.ts';

describe('heroHighlights helpers', () => {
  it('activates 2-up mode only when viewport width and event count allow it', () => {
    expect(computeHighlightItemsPerPage(DUAL_HIGHLIGHT_MIN_VIEWPORT_WIDTH - 1, 5)).toBe(1);
    expect(computeHighlightItemsPerPage(DUAL_HIGHLIGHT_MIN_VIEWPORT_WIDTH, 1)).toBe(1);
    expect(computeHighlightItemsPerPage(DUAL_HIGHLIGHT_MIN_VIEWPORT_WIDTH, 0)).toBe(1);
    expect(computeHighlightItemsPerPage(DUAL_HIGHLIGHT_MIN_VIEWPORT_WIDTH, 2)).toBe(2);
    expect(computeHighlightItemsPerPage(1440, 12)).toBe(2);
  });

  it('calculates page counts correctly for 1-up and 2-up modes', () => {
    expect(getHighlightPageCount(0, 1)).toBe(0);
    expect(getHighlightPageCount(1, 2)).toBe(1);
    expect(getHighlightPageCount(2, 2)).toBe(1);
    expect(getHighlightPageCount(5, 2)).toBe(3);
    expect(getHighlightPageCount(6, 2)).toBe(3);
  });

  it('normalizes start index to page boundaries in 2-up mode', () => {
    expect(normalizeHighlightStartIndex(0, 5, 2)).toBe(0);
    expect(normalizeHighlightStartIndex(1, 5, 2)).toBe(0);
    expect(normalizeHighlightStartIndex(3, 5, 2)).toBe(2);
    expect(normalizeHighlightStartIndex(4, 5, 2)).toBe(4);
    expect(normalizeHighlightStartIndex(99, 5, 2)).toBe(4);
    expect(normalizeHighlightStartIndex(-3, 5, 2)).toBe(0);
  });

  it('steps page-wise with wrap-around for even and odd totals', () => {
    // 5 Events -> Seitenstarts: 0, 2, 4
    expect(stepHighlightIndex(0, 1, 5, 2)).toBe(2);
    expect(stepHighlightIndex(2, 1, 5, 2)).toBe(4);
    expect(stepHighlightIndex(4, 1, 5, 2)).toBe(0);
    expect(stepHighlightIndex(0, -1, 5, 2)).toBe(4);
    expect(stepHighlightIndex(4, -1, 5, 2)).toBe(2);

    // 6 Events -> Seitenstarts: 0, 2, 4
    expect(stepHighlightIndex(0, -1, 6, 2)).toBe(4);
    expect(stepHighlightIndex(4, 1, 6, 2)).toBe(0);

    // 2 Events im 2er-Modus -> bleibt auf 0 (nur 1 Seite)
    expect(stepHighlightIndex(0, 1, 2, 2)).toBe(0);
    expect(stepHighlightIndex(0, -1, 2, 2)).toBe(0);

    // 1er-Modus
    expect(stepHighlightIndex(0, -1, 5, 1)).toBe(4);
    expect(stepHighlightIndex(4, 1, 5, 1)).toBe(0);
  });

  it('slices visible highlight items cleanly including odd last page', () => {
    const events = ['a', 'b', 'c', 'd', 'e'];
    expect(getVisibleHighlightEvents(events, 0, 2)).toEqual({
      startIndex: 0,
      items: ['a', 'b'],
    });
    expect(getVisibleHighlightEvents(events, 3, 2)).toEqual({
      startIndex: 2,
      items: ['c', 'd'],
    });
    expect(getVisibleHighlightEvents(events, 4, 2)).toEqual({
      startIndex: 4,
      items: ['e'],
    });
  });

  it('formats highlight counters for single and dual pages', () => {
    expect(formatHighlightCounter(0, 1, 12)).toBe('1/12');
    expect(formatHighlightCounter(0, 2, 12)).toBe('1–2/12');
    expect(formatHighlightCounter(2, 2, 12)).toBe('3–4/12');
    expect(formatHighlightCounter(4, 1, 5)).toBe('5/5');
    expect(formatHighlightCounter(0, 0, 0)).toBe('0/0');
  });

  it('returns the earliest regional party only when it precedes the selected city party', () => {
    const sample = [
      { id: 'bs-silvester', region: 'braunschweig', kategorie: 'party', datum: '2026-12-31' },
      { id: 'h-kurs', region: 'hannover', kategorie: 'kurs', datum: '2027-01-11' },
      { id: 'h-party', region: 'hannover', kategorie: 'party', datum: '2027-01-16' },
      { id: 'hh-party', region: 'hamburg', kategorie: 'party', datum: '2027-01-08' },
      { id: 'ga-kurs', region: 'garbsen', kategorie: 'kurs', datum: '2027-01-08' },
    ];

    // Für Hannover liegt Braunschweig (31.12.) vor Hannovers Party (16.01.)
    expect(findRegionalFallbackParty(sample, 'hannover')?.id).toBe('bs-silvester');
    // Für Garbsen (keine eigene Party) ebenfalls Braunschweig (31.12.)
    expect(findRegionalFallbackParty(sample, 'garbsen')?.id).toBe('bs-silvester');
    // Für Braunschweig selbst gibt es keine frühere Party im Umkreis
    expect(findRegionalFallbackParty(sample, 'braunschweig')).toBeNull();
    // Bei "all" kein Fallback nötig
    expect(findRegionalFallbackParty(sample, 'all')).toBeNull();
    // Bei leerem Bestand null
    expect(findRegionalFallbackParty([], 'hannover')).toBeNull();
  });

  it('returns null when regional party is on the same day or later than the selected city party', () => {
    const sample = [
      { id: 'h-party', region: 'hannover', kategorie: 'party', datum: '2027-01-08' },
      { id: 'hh-party', region: 'hamburg', kategorie: 'party', datum: '2027-01-08' },
      { id: 'bs-party', region: 'braunschweig', kategorie: 'party', datum: '2027-01-23' },
    ];
    expect(findRegionalFallbackParty(sample, 'hannover')).toBeNull();
  });

  it('computes dynamic air-line distance from the selected city instead of static Hannover distance', () => {
    const braunschweigParty = {
      region: 'braunschweig',
      lat: 52.2689,
      lng: 10.5268,
      distanceKm: 55,
    };
    const regional = [
      braunschweigParty,
      { region: 'hameln', lat: 52.1044, lng: 9.3606, distanceKm: 40 },
    ];

    const fromHannover = computeCityToEventDistanceKm('hannover', braunschweigParty, regional);
    const fromHameln = computeCityToEventDistanceKm('hameln', braunschweigParty, regional);
    expect(fromHannover).toBeGreaterThanOrEqual(50);
    expect(fromHannover).toBeLessThanOrEqual(65);
    expect(fromHameln).toBeGreaterThanOrEqual(75);
    expect(fromHameln).toBeLessThanOrEqual(90);
    expect(fromHameln).not.toBe(fromHannover);

    // Unbekannte Stadt ohne Koordinaten darf niemals die statische Hannover-Distanz anzeigen
    expect(computeCityToEventDistanceKm('unbekannt', braunschweigParty, regional)).toBeNull();
  });
});

