import { describe, expect, it } from 'vitest';
import { computeWordDiff, shouldUseWordDiff } from './wordDiff.ts';

describe('wordDiff', () => {
  it('returns single same segment when texts match', () => {
    expect(computeWordDiff('Hallo Welt', 'Hallo Welt')).toEqual([
      { type: 'same', value: 'Hallo Welt' },
    ]);
  });

  it('highlights only changed word inside a long sentence', () => {
    const before = 'Einlass ab 20:00 Uhr, Workshop startet um 20:30 Uhr mit Anna.';
    const after = 'Einlass ab 19:30 Uhr, Workshop startet um 20:30 Uhr mit Anna.';
    const diff = computeWordDiff(before, after);

    expect(diff).toEqual([
      { type: 'same', value: 'Einlass ab ' },
      { type: 'removed', value: '20:00' },
      { type: 'added', value: '19:30' },
      { type: 'same', value: ' Uhr, Workshop startet um 20:30 Uhr mit Anna.' },
    ]);
  });

  it('handles pure additions and removals cleanly', () => {
    expect(computeWordDiff('', 'Neu')).toEqual([{ type: 'added', value: 'Neu' }]);
    expect(computeWordDiff('Alt', '')).toEqual([{ type: 'removed', value: 'Alt' }]);
  });

  it('detects when word diff should be used', () => {
    expect(shouldUseWordDiff('19:00', '20:00')).toBe(false);
    expect(shouldUseWordDiff('10 €', '12 €')).toBe(false);
    expect(shouldUseWordDiff('Erste Zeile\nZweite Zeile', 'Erste Zeile\nDritte Zeile')).toBe(true);
    expect(
      shouldUseWordDiff(
        'Das ist ein etwas längerer Beschreibungstext für das Event.',
        'Das ist ein etwas längerer geänderter Beschreibungstext für das Event.',
      ),
    ).toBe(true);
  });
});
