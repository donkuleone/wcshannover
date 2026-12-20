import { describe, expect, it } from 'vitest';
import {
  buildVerifySubmissionUrl,
  evaluateAutoPublish,
  findLikelyDuplicate,
  isLikelyDuplicate,
  normalizeCompareText,
} from './heroPublish.ts';

describe('heroPublish', () => {
  it('detects likely duplicates on the same day (title similarity or same place)', () => {
    const base = { datum: '2027-03-05', titel: 'WCS Social Hannover', ort: 'Tanzschule Kressler' };
    expect(isLikelyDuplicate(base, { ...base })).toBe(true);
    expect(isLikelyDuplicate(base, { datum: '2027-03-05', titel: 'Hannover WCS-Social!', ort: 'x' })).toBe(true);
    expect(isLikelyDuplicate(base, { datum: '2027-03-12', titel: 'WCS Social Hannover', ort: 'Tanzschule Kressler' })).toBe(false);
    expect(
      isLikelyDuplicate(
        { datum: '2027-03-05', titel: 'Friday Night Swing Special', ort: 'Tanzschule Kressler' },
        { datum: '2027-03-05', titel: 'Friday Night Swing', ort: 'tanzschule kressler' },
      ),
    ).toBe(true);
    expect(isLikelyDuplicate(base, { datum: '2027-03-05', titel: 'Salsa Congress Berlin', ort: 'Berlin' })).toBe(false);
    expect(isLikelyDuplicate({ datum: '', titel: 'A', ort: '' }, { datum: '', titel: 'A', ort: '' })).toBe(false);
    expect(findLikelyDuplicate(base, [{ ...base, id: 'e1' }])?.id).toBe('e1');
    expect(findLikelyDuplicate(base, [])).toBeNull();
    expect(normalizeCompareText('Müller-Tanz ÄÖ!')).toBe('mueller tanz aeoe');
  });

  it('decides about auto publishing: hero required, never for blocked/suspicious/duplicate/over limit', () => {
    const ok = { isHero: true, isBlocked: false, suspicious: false, duplicate: false, publishedLast24h: 0 };
    expect(evaluateAutoPublish(ok)).toEqual({ ok: true });
    expect(evaluateAutoPublish({ ...ok, isHero: false })).toEqual({ ok: false, reason: 'not_hero' });
    expect(evaluateAutoPublish({ ...ok, isBlocked: true })).toEqual({ ok: false, reason: 'blocked' });
    expect(evaluateAutoPublish({ ...ok, suspicious: true })).toEqual({ ok: false, reason: 'suspicious' });
    expect(evaluateAutoPublish({ ...ok, duplicate: true })).toEqual({ ok: false, reason: 'duplicate' });
    expect(evaluateAutoPublish({ ...ok, publishedLast24h: 10 })).toEqual({ ok: false, reason: 'limit' });
    expect(evaluateAutoPublish({ ...ok, publishedLast24h: 10, limit: 20 })).toEqual({ ok: true });
  });

  it('builds language/brand-specific verification links with a hash fragment', () => {
    expect(buildVerifySubmissionUrl('https://www.wcs-hannover.de/', 'hannover', 'de', 'tok_1')).toBe(
      'https://www.wcs-hannover.de/melden/#verify=tok_1',
    );
    expect(buildVerifySubmissionUrl('https://www.wcs-hannover.de', 'hannover', 'en', 'tok_1')).toBe(
      'https://www.wcs-hannover.de/en/submit/#verify=tok_1',
    );
    expect(buildVerifySubmissionUrl('https://sugarpush.dance', 'sugarpush', 'en', 't')).toBe(
      'https://sugarpush.dance/submit/#verify=t',
    );
    expect(buildVerifySubmissionUrl('https://sugarpush.dance', 'sugarpush', 'de', 't')).toBe(
      'https://sugarpush.dance/de/melden/#verify=t',
    );
  });
});
