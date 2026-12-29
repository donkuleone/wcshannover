import { afterEach, describe, expect, it, vi } from 'vitest';
import { withEdgeCache } from '../../functions/api/_edgeCache.ts';
import type { PagesFunctionContext } from '../../functions/api/_types.ts';

function makeContext(
  url: string,
  options: { method?: string; headers?: Record<string, string>; waitUntil?: (p: Promise<unknown>) => void } = {},
): PagesFunctionContext {
  return {
    request: new Request(url, {
      method: options.method ?? 'GET',
      headers: options.headers,
    }),
    env: {},
    params: {},
    waitUntil: options.waitUntil,
  };
}

describe('withEdgeCache', () => {
  const originalCaches = (globalThis as { caches?: unknown }).caches;

  afterEach(() => {
    if (originalCaches === undefined) {
      delete (globalThis as { caches?: unknown }).caches;
    } else {
      (globalThis as { caches?: unknown }).caches = originalCaches;
    }
  });

  it('falls through to producer when caches.default is unavailable', async () => {
    delete (globalThis as { caches?: unknown }).caches;
    const producer = vi.fn(async () => new Response('ok', { status: 200 }));
    const res = await withEdgeCache(
      makeContext('https://sugarpush.dance/api/events'),
      { ttlSeconds: 60 },
      producer,
    );
    expect(producer).toHaveBeenCalledTimes(1);
    expect(await res.text()).toBe('ok');
  });

  it('caches 200 GET responses and reapplies fresh per-origin CORS headers on HIT', async () => {
    const store = new Map<string, Response>();
    const fakeCache = {
      match: vi.fn(async (req: Request) => {
        const hit = store.get(req.url);
        return hit ? hit.clone() : undefined;
      }),
      put: vi.fn(async (req: Request, res: Response) => {
        store.set(req.url, res.clone());
      }),
    };
    (globalThis as { caches?: unknown }).caches = { default: fakeCache };

    const producer = vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': 'https://sugarpush.dance',
          },
        }),
    );

    const miss = await withEdgeCache(
      makeContext('https://sugarpush.dance/api/events?limit=10'),
      {
        ttlSeconds: 300,
        corsHeaders: {
          'Access-Control-Allow-Origin': 'https://sugarpush.dance',
          Vary: 'Origin',
        },
      },
      producer,
    );
    expect(miss.headers.get('X-Edge-Cache')).toBe('MISS');
    expect(producer).toHaveBeenCalledTimes(1);
    expect(fakeCache.put).toHaveBeenCalledTimes(1);

    const hit = await withEdgeCache(
      makeContext('https://sugarpush.dance/api/events?limit=10'),
      {
        ttlSeconds: 300,
        corsHeaders: {
          'Access-Control-Allow-Origin': 'https://www.wcs-hannover.de',
          Vary: 'Origin',
        },
      },
      producer,
    );
    expect(hit.headers.get('X-Edge-Cache')).toBe('HIT');
    expect(hit.headers.get('Access-Control-Allow-Origin')).toBe('https://www.wcs-hannover.de');
    expect(hit.headers.get('Vary')).toBe('Origin');
    expect(producer).toHaveBeenCalledTimes(1);
    expect(await hit.json()).toEqual({ ok: true });
  });

  it('bypasses cache on Authorization header, explicit bypass, or non-200 responses', async () => {
    const fakeCache = {
      match: vi.fn(async () => undefined),
      put: vi.fn(async () => {}),
    };
    (globalThis as { caches?: unknown }).caches = { default: fakeCache };
    const producer = vi.fn(async () => new Response('secret', { status: 200 }));

    await withEdgeCache(
      makeContext('https://sugarpush.dance/api/events', {
        headers: { Authorization: 'Bearer token' },
      }),
      { ttlSeconds: 300 },
      producer,
    );
    expect(fakeCache.match).not.toHaveBeenCalled();

    await withEdgeCache(
      makeContext('https://sugarpush.dance/api/board?eventId=1&_=123'),
      { ttlSeconds: 60, bypass: true },
      producer,
    );
    expect(fakeCache.match).not.toHaveBeenCalled();

    const errProducer = vi.fn(async () => new Response('error', { status: 500 }));
    await withEdgeCache(
      makeContext('https://sugarpush.dance/api/health'),
      { ttlSeconds: 60 },
      errProducer,
    );
    expect(fakeCache.put).not.toHaveBeenCalled();
  });
});
