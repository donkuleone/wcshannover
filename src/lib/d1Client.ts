import { getCurrentPublicLocale } from './i18n.ts';
import { isNonDachLocalSocial } from './seo.ts';
import { applyEventTranslation, loadTranslationsForLocale } from './translations.ts';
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

async function applyLocaleTranslations(
  payload: EventsPayload,
  fetchImpl: typeof fetch,
): Promise<EventsPayload> {
  const pubLocale = getCurrentPublicLocale();
  if (pubLocale === 'de') {
    const needsDeTranslation = payload.events.some(
      (ev) => !isNonDachLocalSocial(ev) && (ev.sourceLang || 'de').toLowerCase() !== 'de',
    );
    const needsEnFallback = payload.events.some(
      (ev) => isNonDachLocalSocial(ev) && (ev.sourceLang || '').toLowerCase() !== 'en',
    );
    if (!needsDeTranslation && !needsEnFallback) return payload;
    const [deTranslations, enTranslations] = await Promise.all([
      needsDeTranslation ? loadTranslationsForLocale('de', fetchImpl) : Promise.resolve(null),
      needsEnFallback ? loadTranslationsForLocale('en', fetchImpl) : Promise.resolve(null),
    ]);
    const hasDe = Boolean(deTranslations && Object.keys(deTranslations).length > 0);
    const hasEn = Boolean(enTranslations && Object.keys(enTranslations).length > 0);
    if (!hasDe && !hasEn) return payload;
    return {
      ...payload,
      events: payload.events.map((ev) => {
        if (isNonDachLocalSocial(ev)) {
          if ((ev.sourceLang || '').toLowerCase() === 'en' || !enTranslations || !hasEn) return ev;
          const enTr = enTranslations[ev.id];
          return enTr ? applyEventTranslation(ev, enTr).event : ev;
        }
        if ((ev.sourceLang || 'de').toLowerCase() === 'de' || !deTranslations || !hasDe) return ev;
        const deTr = deTranslations[ev.id];
        return deTr ? applyEventTranslation(ev, deTr).event : ev;
      }),
    };
  }
  if (pubLocale === 'en') {
    const translations = await loadTranslationsForLocale('en', fetchImpl);
    if (!translations || Object.keys(translations).length === 0) return payload;
    return {
      ...payload,
      events: payload.events.map((ev) => applyEventTranslation(ev, translations[ev.id]).event),
    };
  }
  // On FR/PL: prefer native translation JSON → native sourceLang text → EN fallback.
  const [nativeTranslations, enTranslations] = await Promise.all([
    loadTranslationsForLocale(pubLocale, fetchImpl),
    loadTranslationsForLocale('en', fetchImpl),
  ]);
  const hasNative = nativeTranslations && Object.keys(nativeTranslations).length > 0;
  const hasEn = enTranslations && Object.keys(enTranslations).length > 0;
  if (!hasNative && !hasEn) return payload;
  return {
    ...payload,
    events: payload.events.map((ev) => {
      const nativeTr = hasNative ? nativeTranslations[ev.id] : undefined;
      if (nativeTr) return applyEventTranslation(ev, nativeTr).event;
      if ((ev.sourceLang || '').toLowerCase() === pubLocale) return ev;
      const enTr = hasEn ? enTranslations[ev.id] : undefined;
      return enTr ? applyEventTranslation(ev, enTr).event : ev;
    }),
  };
}

/**
 * Zentraler Loader für Kursdaten (`/data/courses.json`).
 * Hinter dieser Funktion lässt sich in Schritt 3 das Länder-Sharding
 * (`courses/<CC>.json` + `courses-summary.json`) kapseln, ohne Aufrufer zu ändern.
 */
export async function loadCoursesPayload(
  fetchImpl: typeof fetch = fetch,
): Promise<EventsPayload | null> {
  try {
    const res = await fetchImpl('/data/courses.json');
    if (!res.ok) return null;
    const payload = (await res.json()) as EventsPayload;
    if (!payload || !Array.isArray(payload.events)) return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * Führt `events.json` und `courses.json` dedupliziert nach `id` zusammen.
 */
export function mergeEventsAndCoursesPayloads(
  eventsPayload: EventsPayload,
  coursesPayload: EventsPayload | null,
): EventsPayload {
  if (!coursesPayload || !Array.isArray(coursesPayload.events) || coursesPayload.events.length === 0) {
    return eventsPayload;
  }
  const seenIds = new Set(eventsPayload.events.map((ev) => ev.id));
  const extraCourses = coursesPayload.events.filter((ev) => !seenIds.has(ev.id));
  if (extraCourses.length === 0) return eventsPayload;
  const mergedEvents = [...eventsPayload.events, ...extraCourses];
  return {
    ...eventsPayload,
    count: mergedEvents.length,
    regionalCount: mergedEvents.filter((ev) => !ev.wsdc).length,
    wsdcCount: mergedEvents.filter((ev) => ev.wsdc).length,
    proCount: mergedEvents.filter((ev) => !ev.wsdc && ev.pro).length,
    events: mergedEvents,
  };
}

async function applyCourseLocaleTranslations(
  payload: EventsPayload | null,
  fetchImpl: typeof fetch,
): Promise<EventsPayload | null> {
  if (!payload) return null;
  const pubLocale = getCurrentPublicLocale();
  if (pubLocale === 'de') {
    const needsDeTranslation = payload.events.some(
      (ev) => !isNonDachLocalSocial(ev) && (ev.sourceLang || 'de').toLowerCase() !== 'de',
    );
    const needsEnFallback = payload.events.some(
      (ev) => isNonDachLocalSocial(ev) && (ev.sourceLang || '').toLowerCase() !== 'en',
    );
    if (!needsDeTranslation && !needsEnFallback) return payload;
    const { loadCourseTranslationsForLocale } = await import('./translations.ts');
    const [deTranslations, enTranslations] = await Promise.all([
      needsDeTranslation ? loadCourseTranslationsForLocale('de', fetchImpl) : Promise.resolve(null),
      needsEnFallback ? loadCourseTranslationsForLocale('en', fetchImpl) : Promise.resolve(null),
    ]);
    const hasDe = Boolean(deTranslations && Object.keys(deTranslations).length > 0);
    const hasEn = Boolean(enTranslations && Object.keys(enTranslations).length > 0);
    if (!hasDe && !hasEn) return payload;
    return {
      ...payload,
      events: payload.events.map((ev) => {
        if (isNonDachLocalSocial(ev)) {
          if ((ev.sourceLang || '').toLowerCase() === 'en' || !enTranslations || !hasEn) return ev;
          const enTr = enTranslations[ev.id];
          return enTr ? applyEventTranslation(ev, enTr).event : ev;
        }
        if ((ev.sourceLang || 'de').toLowerCase() === 'de' || !deTranslations || !hasDe) return ev;
        const deTr = deTranslations[ev.id];
        return deTr ? applyEventTranslation(ev, deTr).event : ev;
      }),
    };
  }
  const { loadCourseTranslationsForLocale } = await import('./translations.ts');
  const enTranslations = await loadCourseTranslationsForLocale('en', fetchImpl);
  if (!enTranslations || Object.keys(enTranslations).length === 0) return payload;
  return {
    ...payload,
    events: payload.events.map((ev) => {
      // Preserve native FR/PL course descriptions instead of overwriting with EN.
      if (pubLocale !== 'en' && (ev.sourceLang || '').toLowerCase() === pubLocale) return ev;
      return applyEventTranslation(ev, enTranslations[ev.id]).event;
    }),
  };
}

/**
 * Lädt `/data/courses.json` samt EN-Übersetzungen (`/data/courses-translations-en.json`, nur im EN-Modus).
 * Ideal für Lazy Loading (Option B), sobald Nutzer:innen Kurse, Suche oder Merkliste aktiv nutzen.
 */
export async function loadCoursesWithTranslations(
  fetchImpl: typeof fetch = fetch,
): Promise<EventsPayload | null> {
  const rawCourses = await loadCoursesPayload(fetchImpl);
  return applyCourseLocaleTranslations(rawCourses, fetchImpl);
}

async function loadStaticEventsAndCourses(
  fetchImpl: typeof fetch,
  includeCourses: boolean,
): Promise<EventsPayload> {
  if (!includeCourses) {
    const eventsRes = await fetchImpl('/data/events.json');
    if (!eventsRes.ok) throw new Error(`HTTP ${eventsRes.status}`);
    const rawEvents = (await eventsRes.json()) as EventsPayload;
    return applyLocaleTranslations(rawEvents, fetchImpl);
  }
  const [eventsRes, coursesPayload] = await Promise.all([
    fetchImpl('/data/events.json'),
    loadCoursesWithTranslations(fetchImpl),
  ]);
  if (!eventsRes.ok) throw new Error(`HTTP ${eventsRes.status}`);
  const rawEvents = (await eventsRes.json()) as EventsPayload;
  const eventsPayload = await applyLocaleTranslations(rawEvents, fetchImpl);
  return mergeEventsAndCoursesPayloads(eventsPayload, coursesPayload);
}

/**
 * Pilot-Loader: Lädt standardmäßig die schnelle statische `/data/events.json`
 * (optional parallel `/data/courses.json`, per `includeCourses: false` für Lazy Load abschaltbar).
 * Mit `?source=d1` liest das Frontend live aus Cloudflare D1 (enthält bereits alle
 * Kategorien inkl. Kurse; Fallback auf statische JSONs falls API nicht erreichbar).
 * Im EN-Modus werden zusätzlich `translations-en.json` (& ggf. `courses-translations-en.json`) geladen.
 */
export async function loadEventsPayloadWithFallback(
  search: string,
  fetchImpl: typeof fetch = fetch,
  apiBaseUrl = D1_API_BASE_URL,
  options: { includeCourses?: boolean } = {},
): Promise<{ payload: EventsPayload; source: 'static-json' | 'cloudflare-d1' | 'fallback-json' }> {
  const includeCourses = options.includeCourses !== false;
  if (shouldUseD1Source(search)) {
    try {
      const payload = await fetchEventsPayloadFromD1(apiBaseUrl, fetchImpl);
      return { payload: await applyLocaleTranslations(payload, fetchImpl), source: 'cloudflare-d1' };
    } catch {
      const payload = await loadStaticEventsAndCourses(fetchImpl, includeCourses);
      return { payload, source: 'fallback-json' };
    }
  }

  const payload = await loadStaticEventsAndCourses(fetchImpl, includeCourses);
  return { payload, source: 'static-json' };
}
