import { describe, expect, it } from 'vitest';
import { computeVisiblePillCount, getPillRowBudget, sortHeroCities } from './pillLayout.ts';

describe('pillLayout', () => {
  it('Zeilenbudget nach Breite', () => {
    expect(getPillRowBudget(375)).toBe(2);
    expect(getPillRowBudget(1024)).toBe(3);
    expect(getPillRowBudget(1280)).toBe(5);
  });

  it('sortiert Kern-Orte fest, Rest alphabetisch', () => {
    const r = sortHeroCities([
      { key: 'zeven', label: 'Zeven' },
      { key: 'garbsen', label: 'Garbsen' },
      { key: 'bremen', label: 'Bremen' },
      { key: 'hannover', label: 'Hannover' },
      { key: 'ahlem', label: 'Ahlem' },
    ]).map((c) => c.key);
    expect(r).toEqual(['hannover', 'garbsen', 'ahlem', 'bremen', 'zeven']);
  });

  it('zeigt alle, wenn sie passen (kein Toggle)', () => {
    const n = computeVisiblePillCount({
      firstWidth: 50, widths: [50, 50], toggleWidth: 80, containerWidth: 400, gap: 6, maxRows: 2,
    });
    expect(n).toBe(2);
  });

  it('kürzt und lässt Platz für den Toggle', () => {
    const n = computeVisiblePillCount({
      firstWidth: 100, widths: Array(10).fill(100), toggleWidth: 100, containerWidth: 320, gap: 6, maxRows: 2,
    });
    // 3 pro Zeile → 6 Plätze: Alle + 4 Orte + Toggle
    expect(n).toBe(4);
  });

  it('respektiert minVisible', () => {
    const n = computeVisiblePillCount({
      firstWidth: 100, widths: Array(10).fill(100), toggleWidth: 100, containerWidth: 120, gap: 6, maxRows: 1, minVisible: 3,
    });
    expect(n).toBe(3);
  });
});
