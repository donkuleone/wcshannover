import { describe, expect, it, vi } from 'vitest';
import {
  fetchD1Health,
  fetchEventsPayloadFromD1,
  loadCoursesWithTranslations,
  loadEventsPayloadWithFallback,
  shouldUseD1Source,
} from './d1Client';

describe('Cloudflare D1 client pilot helper', () => {
  it('detects ?source=d1 query flag', () => {
    expect(shouldUseD1Source('')).toBe(false);
    expect(shouldUseD1Source('?foo=bar')).toBe(false);
    expect(shouldUseD1Source('?source=d1')).toBe(true);
    expect(shouldUseD1Source('?region=hannover&source=D1')).toBe(true);
  });

  it('parses /api/health responses and returns null on error', async () => {
    const okFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          source: 'cloudflare-d1',
          eventCount: 531,
          meta: {
            last_sync_at: '2026-12-18T22:39:32.762Z',
            source_generated_at: '2026-12-18T22:00:03.190Z',
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const health = await fetchD1Health('https://sugarpush.dance', okFetch);
    expect(health).toEqual({
      ok: true,
      source: 'cloudflare-d1',
      eventCount: 531,
      lastSyncAt: '2026-12-18T22:39:32.762Z',
      sourceGeneratedAt: '2026-12-18T22:00:03.190Z',
    });

    const failFetch = vi.fn(async () => new Response('boom', { status: 503 })) as unknown as typeof fetch;
    expect(await fetchD1Health('https://sugarpush.dance', failFetch)).toBeNull();
  });

  it('paginates /api/events across multiple pages', async () => {
    const mockFetch = vi.fn(async (url: string) => {
      if (url.includes('offset=0')) {
        return new Response(
          JSON.stringify({
            ok: true,
            total: 2,
            count: 1,
            events: [{ id: 'e1', titel: 'Event 1' }],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          ok: true,
          total: 2,
          count: 1,
          events: [{ id: 'e2', titel: 'Event 2' }],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const payload = await fetchEventsPayloadFromD1('https://sugarpush.dance', mockFetch);
    expect(payload.count).toBe(2);
    expect(payload.events.map((e) => e.id)).toEqual(['e1', 'e2']);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('loads static JSON by default and falls back if ?source=d1 fails', async () => {
    const staticFetch = vi.fn(async (url: string) => {
      expect(url).toBe('/data/events.json');
      return new Response(JSON.stringify({ count: 1, events: [{ id: 'static-1' }] }), {
        status: 200,
      });
    }) as unknown as typeof fetch;

    const defaultRes = await loadEventsPayloadWithFallback('', staticFetch);
    expect(defaultRes.source).toBe('static-json');
    expect(defaultRes.payload.events[0].id).toBe('static-1');

    const fallbackFetch = vi.fn(async (url: string) => {
      if (url.startsWith('https://sugarpush.dance/api/events')) {
        return new Response('unavailable', { status: 503 });
      }
      return new Response(JSON.stringify({ count: 1, events: [{ id: 'fallback-1' }] }), {
        status: 200,
      });
    }) as unknown as typeof fetch;

    const fallbackRes = await loadEventsPayloadWithFallback('?source=d1', fallbackFetch);
    expect(fallbackRes.source).toBe('fallback-json');
    expect(fallbackRes.payload.events[0].id).toBe('fallback-1');
  });

  it('applies EN fallback for non-DACH socials and DE translation for non-DE DACH events on DE locale', async () => {
    const mockFetch = vi.fn(async (url: string) => {
      if (url === '/data/events.json') {
        return new Response(
          JSON.stringify({
            count: 4,
            events: [
              {
                id: 'pl-social-test-1',
                wsdc: false,
                pro: false,
                countryCode: 'PL',
                sourceLang: 'pl',
                beschreibung: 'Polski opis wydarzenia.',
              },
              {
                id: 'ch-romandie-test-1',
                wsdc: false,
                pro: false,
                countryCode: 'CH',
                sourceLang: 'fr',
                beschreibung: 'Description française.',
              },
              {
                id: 'pl-wsdc-test-1',
                wsdc: true,
                pro: false,
                countryCode: 'PL',
                sourceLang: 'de',
                beschreibung: 'Deutscher WSDC-Text.',
              },
              {
                id: 'de-social-test-1',
                wsdc: false,
                pro: false,
                countryCode: 'DE',
                sourceLang: 'de',
                beschreibung: 'Deutscher Social-Text.',
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url === '/data/translations-en.json') {
        return new Response(
          JSON.stringify({
            locale: 'en',
            translations: {
              'pl-social-test-1': { beschreibung: 'English event description.' },
              'pl-wsdc-test-1': { beschreibung: 'English WSDC text.' },
              'de-social-test-1': { beschreibung: 'English social text.' },
            },
          }),
          { status: 200 },
        );
      }
      if (url === '/data/translations-de.json') {
        return new Response(
          JSON.stringify({
            locale: 'de',
            translations: {
              'ch-romandie-test-1': { beschreibung: 'Deutsche Beschreibung (Romandie).' },
            },
          }),
          { status: 200 },
        );
      }
      return new Response('not found', { status: 404 });
    }) as unknown as typeof fetch;

    const res = await loadEventsPayloadWithFallback('', mockFetch);
    const byId = Object.fromEntries(res.payload.events.map((e) => [e.id, e]));
    expect(byId['pl-social-test-1'].beschreibung).toBe('English event description.');
    expect(byId['ch-romandie-test-1'].beschreibung).toBe('Deutsche Beschreibung (Romandie).');
    expect(byId['pl-wsdc-test-1'].beschreibung).toBe('Deutscher WSDC-Text.');
    expect(byId['de-social-test-1'].beschreibung).toBe('Deutscher Social-Text.');
  });

  it('applies DE course translations for Romandie and EN fallback for non-DACH courses on DE locale', async () => {
    const mockFetch = vi.fn(async (url: string) => {
      if (url === '/data/courses.json') {
        return new Response(
          JSON.stringify({
            count: 3,
            events: [
              {
                id: 'pl-course-1',
                kategorie: 'kurs',
                wsdc: false,
                pro: false,
                countryCode: 'PL',
                sourceLang: 'pl',
                beschreibung: 'Polski kurs.',
              },
              {
                id: 'ch-course-1',
                kategorie: 'kurs',
                wsdc: false,
                pro: false,
                countryCode: 'CH',
                sourceLang: 'fr',
                beschreibung: 'Cours français.',
              },
              {
                id: 'de-course-1',
                kategorie: 'kurs',
                wsdc: false,
                pro: false,
                countryCode: 'DE',
                sourceLang: 'de',
                beschreibung: 'Deutscher Kurs.',
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url === '/data/courses-translations-en.json') {
        return new Response(
          JSON.stringify({
            locale: 'en',
            translations: { 'pl-course-1': { beschreibung: 'Polish course in English.' } },
          }),
          { status: 200 },
        );
      }
      if (url === '/data/courses-translations-de.json') {
        return new Response(
          JSON.stringify({
            locale: 'de',
            translations: { 'ch-course-1': { beschreibung: 'Romandie-Kurs auf Deutsch.' } },
          }),
          { status: 200 },
        );
      }
      return new Response('not found', { status: 404 });
    }) as unknown as typeof fetch;

    const res = await loadCoursesWithTranslations(mockFetch);
    const byId = Object.fromEntries((res?.events ?? []).map((e) => [e.id, e]));
    expect(byId['pl-course-1'].beschreibung).toBe('Polish course in English.');
    expect(byId['ch-course-1'].beschreibung).toBe('Romandie-Kurs auf Deutsch.');
    expect(byId['de-course-1'].beschreibung).toBe('Deutscher Kurs.');
  });
});
