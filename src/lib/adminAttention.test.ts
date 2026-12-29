import { describe, expect, it } from 'vitest';
import {
  countAutomationAttention,
  countLiveAttention,
  countProRequests,
  recentLiveChanges,
} from './adminAttention.ts';

describe('adminAttention', () => {
  it('zählt offene Pro-Anfragen', () => {
    expect(countProRequests({ counts: { pending: 3 } })).toBe(3);
    expect(countProRequests(null)).toBe(0);
  });
  it('zählt unbestätigte Absagen und Hero-Anträge', () => {
    const activity = {
      items: [
        { payload: { cancellationPending: true } },
        { payload: { cancellationPending: true, confirmedAt: '2026-12-22' } },
        { payload: { cancellationPending: true, revertedAt: '2026-12-22' } },
        { payload: {} },
      ],
    };
    expect(countLiveAttention(activity, { requests: [{}, {}] })).toBe(3);
    expect(countLiveAttention(null, null)).toBe(0);
  });
  it('zählt überfällige Automations plus offenes Prompt-Feedback', () => {
    expect(
      countAutomationAttention(
        { overdue: [{ overdue: true }, { overdue: false }, { overdue: true }] },
        { counts: { open: 3 } },
      ),
    ).toBe(5);
    expect(countAutomationAttention(null, null)).toBe(0);
  });
});

describe('recentLiveChanges', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  it('liefert nur kürzliche, nicht zurückgenommene Änderungen (neueste zuerst)', () => {
    const items = [
      { id: 'a', titel: 'A', submittedAt: '2026-12-21T10:00:00Z' },
      { id: 'b', titel: 'B', submittedAt: '2026-12-22T10:00:00Z' },
      { id: 'c', titel: 'C', submittedAt: '2026-12-22T11:00:00Z', payload: { revertedAt: '2026-12-22T12:00:00Z' } },
      { id: 'd', titel: 'D', submittedAt: '2026-12-01T10:00:00Z' },
    ];
    expect(recentLiveChanges({ items }, now).map((i) => i.id)).toEqual(['b', 'a']);
    expect(recentLiveChanges(null, now)).toEqual([]);
  });
});
