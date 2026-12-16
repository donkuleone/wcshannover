import { describe, expect, it } from 'vitest';
import {
  diffEvents,
  formatCommitMessage,
  formatMarkdownSummary,
  formatOneLineSummary,
  formatPlainTextReport,
} from './diff.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'ev-1',
    status: 'aktiv',
    datum: '2026-07-10',
    endDatum: '',
    uhrzeit: '20:00 – 00:00 Uhr',
    titel: 'Hannover Social',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover · 0 km',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Tanzschule Test, Hannover',
    veranstalter: 'WCS Hannover',
    preis: '10 €',
    quelle: 'https://example.org/social',
    beschreibung: 'Monatliche Party.',
    hinzugefuegt_am: '2026-05-01',
    wsdc: false,
    pro: false,
    website: 'https://example.org',
    anmeldung: '',
    wiederholung: '',
    lat: 52.3759,
    lng: 9.732,
    coordSource: 'nominatim',
    ...overrides,
  };
}

describe('diffEvents', () => {
  it('detects added, updated, expired, and removed events accurately', () => {
    const prev = [
      makeEvent({ id: 'ev-keep' }),
      makeEvent({ id: 'ev-update', titel: 'WCS Workshop', preis: '20 €', website: '' }),
      makeEvent({ id: 'ev-expired', titel: 'Alte Party', datum: '2026-06-01' }),
      makeEvent({ id: 'ev-deactivated', titel: 'Abgesagt', datum: '2026-08-15' }),
    ];

    const next = [
      makeEvent({ id: 'ev-keep', coordSource: 'sheet', hinzugefuegt_am: '2026-06-15' }),
      makeEvent({
        id: 'ev-update',
        titel: 'WCS Workshop',
        preis: '25 €',
        website: 'https://workshop.example.org',
      }),
      makeEvent({ id: 'ev-new', titel: 'German Open', wsdc: true, kategorie: 'festival', datum: '2026-10-02', endDatum: '2026-10-04' }),
    ];

    const diff = diffEvents(prev, next, '2026-06-15');

    expect(diff.hasChanges).toBe(true);
    expect(diff.added.map((e) => e.id)).toEqual(['ev-new']);
    expect(diff.updated).toHaveLength(1);
    expect(diff.updated[0].id).toBe('ev-update');
    expect(diff.updated[0].changedFields).toEqual(['Preis', 'Website']);
    expect(diff.removedExpired.map((e) => e.id)).toEqual(['ev-expired']);
    expect(diff.removedOther.map((e) => e.id)).toEqual(['ev-deactivated']);
    expect(diff.removed).toHaveLength(2);
    expect(diff.totalChanges).toBe(4);
  });

  it('ignores non-content metadata like coordSource and hinzugefuegt_am', () => {
    const prev = [makeEvent({ id: 'ev-1', coordSource: 'city-fallback', hinzugefuegt_am: '2026-01-01' })];
    const next = [makeEvent({ id: 'ev-1', coordSource: 'nominatim', hinzugefuegt_am: '2026-06-01' })];

    const diff = diffEvents(prev, next, '2026-06-15');
    expect(diff.hasChanges).toBe(false);
    expect(diff.totalChanges).toBe(0);
  });

  it('formats commit message, one-line summary, markdown summary, and plain text report', () => {
    const prev = [makeEvent({ id: 'ev-1', preis: '10 €' })];
    const next = [
      makeEvent({ id: 'ev-1', preis: '12 €' }),
      makeEvent({ id: 'ev-2', titel: 'Summer Swing', datum: '2026-08-20' }),
    ];

    const diff = diffEvents(prev, next, '2026-06-15');
    const meta = {
      timestampIso: '2026-06-15T05:05:00Z',
      todayIso: '2026-06-15',
      source: 'GitHub-Sync (Manuell)',
      totalCount: 2,
      regionalCount: 2,
      wsdcCount: 0,
      nominatimCalls: 1,
    };

    const commitMsg = formatCommitMessage(diff, meta);
    expect(commitMsg).toContain('chore(data): +1 neu, ~1 geändert (2 aktiv)');
    expect(commitMsg).toContain('Summer Swing');
    expect(commitMsg).toContain('[Preis]');

    const oneLine = formatOneLineSummary(diff, meta);
    expect(oneLine).toContain('+1 neu (Summer Swing)');
    expect(oneLine).toContain('~1 geändert (Hannover Social: Preis)');

    const md = formatMarkdownSummary(diff, meta);
    expect(md).toContain('## WCS Hannover Event-Sync');
    expect(md).toContain('### Neu (1)');
    expect(md).toContain('### Geändert (1)');

    const text = formatPlainTextReport(diff, meta);
    expect(text).toContain('NEU (1):');
    expect(text).toContain('GEÄNDERT (1):');
    expect(text).toContain('"10 €" → "12 €"');
  });
});
