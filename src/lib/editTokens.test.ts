import { describe, expect, it } from 'vitest';
import {
  buildEditEventUrl,
  buildEventEditDiff,
  computeEditTokenExpiry,
  extractEditableEventFields,
  generateEditToken,
  hashEditToken,
  isPlausibleEditToken,
  normalizeQuickAction,
} from './editTokens.ts';

describe('editTokens', () => {
  it('generates URL-safe tokens and deterministic SHA-256 hashes', async () => {
    const t1 = generateEditToken();
    const t2 = generateEditToken();
    expect(t1).not.toBe(t2);
    expect(isPlausibleEditToken(t1)).toBe(true);
    expect(isPlausibleEditToken('short')).toBe(false);

    const h1 = await hashEditToken(t1);
    const h1Again = await hashEditToken(t1);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).toBe(h1Again);
  });

  it('builds hash-fragment edit URLs to avoid Referer/log leaks', () => {
    const url = buildEditEventUrl('https://www.wcs-hannover.de/', 'abc_DEF-123');
    expect(url).toBe('https://www.wcs-hannover.de/melden/#edit=abc_DEF-123');
  });

  it('computes sensible expiry windows for recurring, dated, and undated events', () => {
    const now = new Date('2026-12-01T12:00:00Z');
    const recurring = computeEditTokenExpiry({
      datum: '2026-12-05',
      wiederholung: 'Dienstags',
      now,
    });
    expect(recurring.startsWith('2027-12-01')).toBe(true);

    const futureEvent = computeEditTokenExpiry({
      datum: '2027-03-01',
      endDatum: '2027-03-03',
      now,
    });
    expect(futureEvent.startsWith('2027-03-17')).toBe(true);

    const nearEvent = computeEditTokenExpiry({
      datum: '2026-12-02',
      now,
    });
    expect(nearEvent.startsWith('2026-12-31')).toBe(true);
  });

  it('whitelists only submitter-editable fields and computes diffs', () => {
    const row = {
      id: 'ev-1',
      titel: 'WCS Social',
      datum: '2027-01-10',
      end_datum: '2027-01-10',
      uhrzeit: '20:00',
      kategorie: 'party',
      wsdc: 'ja',
      pro: 'ja',
      lat: 52.37,
    };
    const snap = extractEditableEventFields(row);
    expect('wsdc' in snap).toBe(false);
    expect('lat' in snap).toBe(false);
    expect(snap.endDatum).toBe('2027-01-10');

    const diffs = buildEventEditDiff(snap, {
      ...snap,
      uhrzeit: '20:30',
      ticket_status: 'Ausverkauft',
    });
    expect(diffs).toEqual([
      { field: 'uhrzeit', label: 'Uhrzeit', before: '20:00', after: '20:30' },
      { field: 'ticket_status', label: 'Ticket-Status', before: '', after: 'Ausverkauft' },
    ]);
  });

  it('normalizes quick actions safely', () => {
    expect(normalizeQuickAction('sold_out')).toBe('sold_out');
    expect(normalizeQuickAction('UNKNOWN')).toBe('none');
  });
});
