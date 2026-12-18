import type { EventsPayload, WcsEvent } from './types.ts';

export const D1_API_BASE_URL = 'https://sugarpush.dance';
const D1_PAGE_SIZE = 500;
const D1_REQUEST_TIMEOUT_MS = 4500;

export interface D1HealthStatus {
  ok: boolean;
  source: string;
  eventCount: number;
  lastSyncAt: string;
  sourceGeneratedAt: string;
}

export function shouldUseD1Source(search: string): boolean {
  try {
    const params = new URLSearchParams(search);
    return (params.get('source') || '').toLowerCase() === 'd1';
  } catch {
    return false;
  }
}

async function fetchJsonWithTimeout<T>(
  url: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = D1_REQUEST_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ruft GET /api/health auf Cloudflare D1 ab (leichtgewichtiger Status-Check).
 * Gibt bei Netzwerk-/Timeout-Fehlern sauber null zurück.
 */
export async function fetchD1Health(
  apiBaseUrl = D1_API_BASE_URL,
  fetchImpl: typeof fetch = fetch,
): Promise<D1HealthStatus | null> {
  try {
    const data = await fetchJsonWithTimeout<{
      ok?: boolean;
      source?: string;
      eventCount?: number;
      meta?: Record<string, string>;
    }>(`${apiBaseUrl}/api/health`, fetchImpl);

    if (!data?.ok) return null;
    return {
      ok: true,
      source: data.source || 'cloudflare-d1',
      eventCount: Number(data.eventCount ?? 0),
      lastSyncAt: String(data.meta?.last_sync_at || ''),
      sourceGeneratedAt: String(data.meta?.source_generated_at || ''),
    };
  } catch {
    return null;
  }
}

/**
 * Lädt alle aktiven Events paginiert über die Cloudflare-D1-API
 * und liefert sie im bekannten EventsPayload-Format zurück.
 */
export async function fetchEventsPayloadFromD1(
  apiBaseUrl = D1_API_BASE_URL,
  fetchImpl: typeof fetch = fetch,
): Promise<EventsPayload> {
  const events: WcsEvent[] = [];
  let offset = 0;
  let total = Infinity;

  while (offset < total) {
    const url = `${apiBaseUrl}/api/events?limit=${D1_PAGE_SIZE}&offset=${offset}`;
    const page = await fetchJsonWithTimeout<{
      ok?: boolean;
      total?: number;
      count?: number;
      events?: WcsEvent[];
    }>(url, fetchImpl);

    if (!page?.ok || !Array.isArray(page.events)) {
      throw new Error('Ungültige Antwort von Cloudflare D1 API');
    }

    events.push(...page.events);
    total = Number(page.total ?? events.length);
    if (page.events.length === 0) break;
    offset += page.events.length;
  }

  return {
    generatedAt: new Date().toISOString(),
    todayIso: new Date().toISOString().slice(0, 10),
    count: events.length,
    events,
  } as EventsPayload;
}

/**
 * Pilot-Loader: Lädt standardmäßig weiterhin die schnelle, statische /data/events.json.
 * Mit `?source=d1` liest das Frontend live aus Cloudflare D1 (mit automatischem Fallback
 * auf /data/events.json, falls die API nicht erreichbar ist).
 */
export async function loadEventsPayloadWithFallback(
  search: string,
  fetchImpl: typeof fetch = fetch,
  apiBaseUrl = D1_API_BASE_URL,
): Promise<{ payload: EventsPayload; source: 'static-json' | 'cloudflare-d1' | 'fallback-json' }> {
  if (shouldUseD1Source(search)) {
    try {
      const payload = await fetchEventsPayloadFromD1(apiBaseUrl, fetchImpl);
      return { payload, source: 'cloudflare-d1' };
    } catch {
      const res = await fetchImpl('/data/events.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = (await res.json()) as EventsPayload;
      return { payload, source: 'fallback-json' };
    }
  }

  const res = await fetchImpl('/data/events.json');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const payload = (await res.json()) as EventsPayload;
  return { payload, source: 'static-json' };
}
