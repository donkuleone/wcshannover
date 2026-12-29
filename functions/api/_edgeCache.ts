/**
 * Schlanker Cloudflare Edge-Cache-Helfer (`caches.default`) für öffentliche GET-Endpunkte.
 *
 * - Reduziert D1-`rows_read` bei Bots, Kalender-Clients & wiederholten Erstbesuchen.
 * - CORS-Header (`Access-Control-Allow-Origin`, `Vary: Origin`) werden pro Request frisch
 *   auf die gecachte Antwort gelegt, damit wcs-hannover.de & sugarpush.dance denselben
 *   Edge-Cache-Eintrag teilen können.
 * - Fällt außerhalb von Cloudflare Workers (z. B. Node/Vitest) still auf `producer()` zurück.
 */
import type { PagesFunctionContext } from './_types.ts';

export interface EdgeCacheOptions {
  ttlSeconds: number;
  corsHeaders?: Record<string, string>;
  cacheKeyUrl?: string;
  bypass?: boolean;
}

function getDefaultEdgeCache(): Cache | null {
  const cachesObj = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
  return cachesObj?.default ?? null;
}

function applyCorsHeaders(base: Headers, corsHeaders?: Record<string, string>): Headers {
  const headers = new Headers(base);
  if (corsHeaders) {
    for (const [k, v] of Object.entries(corsHeaders)) {
      headers.set(k, v);
    }
  }
  return headers;
}

export async function withEdgeCache(
  context: PagesFunctionContext,
  options: EdgeCacheOptions,
  producer: () => Promise<Response>,
): Promise<Response> {
  const edgeCache = getDefaultEdgeCache();
  const hasAuth =
    Boolean(context.request.headers.get('Authorization')) ||
    Boolean(context.request.headers.get('CF-Access-Jwt-Assertion'));

  if (!edgeCache || context.request.method !== 'GET' || options.bypass || hasAuth || options.ttlSeconds <= 0) {
    return producer();
  }

  const cacheKey = new Request(options.cacheKeyUrl || context.request.url, { method: 'GET' });

  try {
    const cached = await edgeCache.match(cacheKey);
    if (cached) {
      const headers = applyCorsHeaders(cached.headers, options.corsHeaders);
      headers.set('X-Edge-Cache', 'HIT');
      return new Response(cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers,
      });
    }
  } catch {
    // Cache-Lesefehler dürfen den Endpunkt nie blockieren
  }

  const response = await producer();
  if (response.status !== 200) {
    return response;
  }

  try {
    const bodyClone = response.clone();
    const cacheHeaders = new Headers();
    const contentType = response.headers.get('Content-Type');
    if (contentType) cacheHeaders.set('Content-Type', contentType);
    const contentDisposition = response.headers.get('Content-Disposition');
    if (contentDisposition) cacheHeaders.set('Content-Disposition', contentDisposition);
    cacheHeaders.set(
      'Cache-Control',
      `public, max-age=${options.ttlSeconds}, s-maxage=${options.ttlSeconds}`,
    );

    const toStore = new Response(bodyClone.body, {
      status: 200,
      headers: cacheHeaders,
    });

    const putTask = edgeCache.put(cacheKey, toStore).catch(() => {});
    if (typeof context.waitUntil === 'function') {
      context.waitUntil(putTask);
    } else {
      await putTask;
    }
  } catch {
    // Cache-Schreibfehler dürfen die Antwort nie blockieren
  }

  const finalHeaders = new Headers(response.headers);
  finalHeaders.set('X-Edge-Cache', 'MISS');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: finalHeaders,
  });
}
