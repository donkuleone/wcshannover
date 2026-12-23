import { describe, expect, it } from 'vitest';
import { countLiveAttention, countProRequests } from './adminAttention.ts';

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
});
