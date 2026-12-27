import { describe, expect, it, vi } from 'vitest';
import {
  __resetTranslationsCacheForTests,
  applyEventTranslation,
  buildTranslationBatchPrompt,
  computeTranslationSourceHash,
  loadTranslationsForLocale,
  parseTranslationBatchResponse,
  resolveAutoTranslationPlan,
} from './translations.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'ev-test-1',
    status: 'aktiv',
    datum: '2026-12-20',
    endDatum: '',
    uhrzeit: '20:00',
    titel: 'Test WCS Party',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Hannover',
    veranstalter: 'Test Club',
    preis: 'Siehe Veranstalterseite',
    quelle: 'https://example.com',
    beschreibung: 'Deutsche Beschreibung.',
    hinzugefuegt_am: '2026-12-19',
    wsdc: false,
    pro: false,
    highlight: 'Deutsches Highlight',
    mitgliedschaft: '20 €/Monat',
    website: '',
    anmeldung: '',
    wiederholung: '',
    lat: null,
    lng: null,
    ...overrides,
  };
}

describe('translations helpers', () => {
  it('computes deterministic SHA-256 source hash regardless of whitespace', async () => {
    const h1 = await computeTranslationSourceHash({
      beschreibung: ' Hallo ',
      highlight: 'Toll',
      mitgliedschaft: '',
      preis: '10 €',
    });
    const h2 = await computeTranslationSourceHash({
      beschreibung: 'Hallo',
      highlight: 'Toll',
      preis: '10 €',
    });
    const h3 = await computeTranslationSourceHash({
      beschreibung: 'Hallo Welt',
      highlight: 'Toll',
      preis: '10 €',
    });
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).not.toBe(h3);
  });

  it('auto-detects missing target language or missing fields', () => {
    const deToEn = resolveAutoTranslationPlan(
      { beschreibung: 'Hallo', highlight: 'Top' },
      {},
      'auto',
    );
    expect(deToEn.direction).toBe('de-to-en');
    expect(deToEn.sourceFields).toEqual({ beschreibung: 'Hallo', highlight: 'Top' });

    const enToDe = resolveAutoTranslationPlan(
      {},
      { beschreibung: 'Hello', preis: 'Free' },
      'auto',
    );
    expect(enToDe.direction).toBe('en-to-de');
    expect(enToDe.sourceFields).toEqual({ beschreibung: 'Hello', preis: 'Free' });

    const partialFill = resolveAutoTranslationPlan(
      { beschreibung: 'Hallo', highlight: 'Top' },
      { beschreibung: 'Hello' },
      'auto',
    );
    expect(partialFill.direction).toBe('de-to-en');
    expect(partialFill.sourceFields).toEqual({ highlight: 'Top' });

    const empty = resolveAutoTranslationPlan({}, {}, 'auto');
    expect(empty.direction).toBeNull();
  });

  it('builds prompt and parses JSON response including code fences', () => {
    const prompt = buildTranslationBatchPrompt({
      sourceLang: 'de',
      targetLang: 'en',
      items: [{ id: 'ev-1', titel: 'Swiss Open', fields: { preis: 'Siehe Veranstalterseite' } }],
    });
    expect(prompt).toContain('German to English');
    expect(prompt).toContain('ev-1');

    const parsed = parseTranslationBatchResponse(
      '```json\n{"ev-1":{"preis":"See organizer website","unknown":"ignored"}}\n```',
      ['ev-1', 'ev-2'],
    );
    expect(parsed).toEqual({
      'ev-1': { preis: 'See organizer website' },
    });
  });

  it('applies EN translation without mutating original event', () => {
    const original = makeEvent();
    const { event, hasTranslatedDescription } = applyEventTranslation(original, {
      beschreibung: 'English description.',
      preis: 'See organizer website',
    });
    expect(hasTranslatedDescription).toBe(true);
    expect(event.beschreibung).toBe('English description.');
    expect(event.preis).toBe('See organizer website');
    expect(event.highlight).toBe('Deutsches Highlight');
    expect(original.beschreibung).toBe('Deutsche Beschreibung.');
  });

  it('fetches translations-<lang>.json per target locale (de/en/fr/pl) and caches it', async () => {
    __resetTranslationsCacheForTests();
    const fetchMock = vi.fn().mockImplementation(async (url: string) => ({
      ok: true,
      json: async () => ({
        schemaVersion: 1,
        lang: url.includes('-de.') ? 'de' : 'en',
        generatedAt: '2026-12-19T12:00:00Z',
        count: 1,
        translations: {
          'ev-1': { beschreibung: url.includes('-de.') ? 'Hallo' : 'Hi' },
        },
      }),
    }));

    const deRes = await loadTranslationsForLocale('de', fetchMock as unknown as typeof fetch);
    expect(deRes).toEqual({ 'ev-1': { beschreibung: 'Hallo' } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenLastCalledWith('/data/translations-de.json');

    const enRes = await loadTranslationsForLocale('en', fetchMock as unknown as typeof fetch);
    expect(enRes).toEqual({ 'ev-1': { beschreibung: 'Hi' } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith('/data/translations-en.json');

    // Zweiter Aufruf nutzt Cache
    const enRes2 = await loadTranslationsForLocale('en', fetchMock as unknown as typeof fetch);
    expect(enRes2).toEqual({ 'ev-1': { beschreibung: 'Hi' } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
