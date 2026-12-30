export type UmamiEventData = Record<string, string | number | boolean>;

export const UMAMI_SCRIPT_SRC = 'https://cloud.umami.is/script.js';
export const READ_ENGAGEMENT_EVENT_NAME = 'Lese-Engagement';
export const READ_ENGAGEMENT_VISIBLE_MS = 15_000;
export const READ_ENGAGEMENT_SCROLL_MIN_MS = 5_000;
export const READ_ENGAGEMENT_SCROLL_RATIO = 0.5;

const MAX_QUEUE_SIZE = 20;
const FLUSH_INTERVAL_MS = 250;
const MAX_FLUSH_ATTEMPTS = 40; // 10s max retry window (stops cleanly if ad-blocker blocks Umami)

interface QueuedUmamiEvent {
  eventName: string;
  eventData?: UmamiEventData;
}

export interface UmamiScriptTagOptions {
  websiteId: string;
  domains: string;
  excludeHash?: boolean;
  performance?: boolean;
}

declare global {
  interface Window {
    umami?: {
      track: (eventName: string, eventData?: UmamiEventData) => void;
    };
  }
}

let eventQueue: QueuedUmamiEvent[] = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;
let flushAttempts = 0;
let engagementInitialized = false;

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const PRODUCTION_BRANCH = 'main';

function readNodeEnv(): Record<string, string | undefined> | undefined {
  return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
}

/**
 * Prüft zur Build-Zeit, ob Umami-Skripte eingebunden werden sollen.
 * Auf Cloudflare-Preview-Builds (`CF_PAGES_BRANCH` gesetzt und ungleich `main`)
 * werden weder das Umami-Skript noch das Lese-Engagement-Inline-Skript ausgegeben.
 * Browser-sicher: falls `process` nicht existiert, wird `true` zurückgegeben
 * (dort schützt weiterhin `data-domains`).
 */
export function isUmamiEnabledForBuild(
  env: Record<string, string | undefined> | undefined = readNodeEnv(),
): boolean {
  const branch = env?.CF_PAGES_BRANCH?.trim();
  if (!branch) return true;
  return branch === PRODUCTION_BRANCH;
}

/**
 * Zentrale Erzeugung des Umami-Script-Tags (Single Source of Truth für beide Brands).
 * - `data-exclude-hash="true"` verhindert das Mitsenden von Token-Hashes (z. B. `#edit=` / `#verify=` auf `/melden/`).
 * - `data-performance="true"` misst Core Web Vitals (LCP, INP, CLS, FCP, TTFB) echter Besucher:innen.
 * - Auf Preview-Builds (`CF_PAGES_BRANCH !== 'main'`) wird kein Tag ausgegeben.
 */
export function buildUmamiScriptTag({
  websiteId,
  domains,
  excludeHash = true,
  performance = true,
}: UmamiScriptTagOptions): string {
  if (!isUmamiEnabledForBuild()) return '';
  const cleanWebsiteId = websiteId.trim();
  const cleanDomains = domains.trim();
  if (!cleanWebsiteId) return '';

  const attrs = [
    'defer',
    `src="${UMAMI_SCRIPT_SRC}"`,
    `data-website-id="${escapeAttr(cleanWebsiteId)}"`,
    cleanDomains ? `data-domains="${escapeAttr(cleanDomains)}"` : '',
    excludeHash ? 'data-exclude-hash="true"' : '',
    performance ? 'data-performance="true"' : '',
  ].filter(Boolean);

  return `<script ${attrs.join(' ')}></script>`;
}

/**
 * Schlankes Inline-Script für statische HTML-Seiten (Event-Detailseiten & Landingpages):
 * Sendet höchstens 1× pro Seitenaufruf `Lese-Engagement` bei echter Lesezeit (≥ 15 s sichtbar)
 * oder Scroll-Tiefe (≥ 50 % nach ≥ 5 s sichtbar), damit reine Leser:innen nicht pauschal als
 * Bounce mit 0 s Verweildauer gezählt werden.
 * Auf Preview-Builds (`CF_PAGES_BRANCH !== 'main'`) wird kein Skript ausgegeben.
 */
export function buildInlineReadEngagementScript(bereich: string): string {
  if (!isUmamiEnabledForBuild()) return '';
  const safeBereich = JSON.stringify(bereich).replace(/</g, '\\u003c');
  return `<script>
    (function () {
      var fired = false;
      var visibleMs = 0;
      var visibleSince = document.visibilityState === 'visible' ? Date.now() : 0;
      var timer = null;

      function currentVisibleMs() {
        return visibleMs + (visibleSince ? Math.max(0, Date.now() - visibleSince) : 0);
      }

      function cleanup() {
        if (timer) { clearTimeout(timer); timer = null; }
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('scroll', onScroll);
      }

      function send(trigger, tries) {
        if (window.umami && typeof window.umami.track === 'function') {
          try {
            window.umami.track(${JSON.stringify(READ_ENGAGEMENT_EVENT_NAME)}, {
              bereich: ${safeBereich},
              trigger: trigger,
            });
          } catch (err) {}
          return;
        }
        if (tries > 0) {
          setTimeout(function () { send(trigger, tries - 1); }, 300);
        }
      }

      function fire(trigger) {
        if (fired) return;
        fired = true;
        cleanup();
        send(trigger, 15);
      }

      function schedule() {
        if (fired || timer || !visibleSince) return;
        var remaining = ${READ_ENGAGEMENT_VISIBLE_MS} - visibleMs;
        if (remaining <= 0) {
          fire('zeit_15s');
          return;
        }
        timer = setTimeout(function () {
          timer = null;
          if (document.visibilityState === 'visible') {
            fire('zeit_15s');
          }
        }, remaining);
      }

      function onVisibility() {
        if (fired) return;
        if (document.visibilityState === 'visible') {
          visibleSince = Date.now();
          schedule();
        } else if (visibleSince) {
          visibleMs += Math.max(0, Date.now() - visibleSince);
          visibleSince = 0;
          if (timer) { clearTimeout(timer); timer = null; }
        }
      }

      function onScroll() {
        if (fired || document.visibilityState !== 'visible') return;
        if (currentVisibleMs() < ${READ_ENGAGEMENT_SCROLL_MIN_MS}) return;
        var doc = document.documentElement;
        var scrollable = Math.max(0, doc.scrollHeight - window.innerHeight);
        if (scrollable <= 0) return;
        var ratio = (window.scrollY || doc.scrollTop || 0) / scrollable;
        if (ratio >= ${READ_ENGAGEMENT_SCROLL_RATIO}) {
          fire('scroll_50');
        }
      }

      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('scroll', onScroll, { passive: true });
      schedule();
    })();
  </script>`;
}

function sendNow(eventName: string, eventData?: UmamiEventData): boolean {
  if (typeof window === 'undefined' || typeof window.umami?.track !== 'function') {
    return false;
  }
  if (eventData && Object.keys(eventData).length > 0) {
    window.umami.track(eventName, eventData);
  } else {
    window.umami.track(eventName);
  }
  return true;
}

function stopFlushTimer(): void {
  if (flushTimer !== null) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  flushAttempts = 0;
}

/**
 * Sendet gepufferte Events, sobald `window.umami.track` bereitsteht.
 */
export function flushUmamiQueue(): number {
  if (typeof window === 'undefined' || typeof window.umami?.track !== 'function') {
    return 0;
  }
  if (eventQueue.length === 0) {
    stopFlushTimer();
    return 0;
  }

  const pending = eventQueue;
  eventQueue = [];
  let sent = 0;
  for (const item of pending) {
    try {
      if (sendNow(item.eventName, item.eventData)) {
        sent += 1;
      }
    } catch {
      // Never block UI interactions if analytics fails
    }
  }
  stopFlushTimer();
  return sent;
}

function ensureFlushTimer(): void {
  if (flushTimer !== null || typeof window === 'undefined') return;
  flushAttempts = 0;
  flushTimer = setInterval(() => {
    flushAttempts += 1;
    if (typeof window.umami?.track === 'function') {
      flushUmamiQueue();
      return;
    }
    if (flushAttempts >= MAX_FLUSH_ATTEMPTS) {
      // Tracker was likely blocked or disabled: discard queue cleanly
      eventQueue = [];
      stopFlushTimer();
    }
  }, FLUSH_INTERVAL_MS);
}

/**
 * Datensparsames Umami-Tracking (cookie-frei).
 * Puffert frühe Events kurzzeitig, falls das `defer`-Skript noch lädt.
 * Dokumentierte Event-Namen gemäß GEMINI.md.
 */
export function trackUmamiEvent(eventName: string, eventData?: UmamiEventData): void {
  try {
    if (typeof window === 'undefined') return;
    if (typeof window.umami?.track === 'function') {
      flushUmamiQueue();
      sendNow(eventName, eventData);
      return;
    }
    if (eventQueue.length >= MAX_QUEUE_SIZE) {
      eventQueue.shift();
    }
    eventQueue.push({ eventName, eventData });
    ensureFlushTimer();
  } catch {
    // Never block UI interactions if analytics is blocked
  }
}

export function derivePageEngagementArea(pathname: string): string {
  const clean = pathname.replace(/^\/(de|en|fr|pl)(?=\/|$)/i, '') || '/';
  if (clean === '/' || clean === '/index.html') return 'Startseite';
  if (
    clean.startsWith('/events') ||
    clean.startsWith('/evenements') ||
    clean.startsWith('/wydarzenia')
  ) {
    return 'Event-Liste';
  }
  if (
    clean.startsWith('/kalender') ||
    clean.startsWith('/calendar') ||
    clean.startsWith('/calendrier') ||
    clean.startsWith('/kalendarz')
  ) {
    return 'Kalender';
  }
  if (
    clean.startsWith('/karte') ||
    clean.startsWith('/map') && !clean.startsWith('/mapa-swiata') ||
    clean.startsWith('/carte') && !clean.startsWith('/carte-du-monde')
  ) {
    return 'Karte';
  }
  if (
    clean.startsWith('/world-map') ||
    clean.startsWith('/weltkarte') ||
    clean.startsWith('/carte-du-monde') ||
    clean.startsWith('/mapa-swiata')
  ) {
    return 'Weltkarte';
  }
  if (clean.startsWith('/planer') || clean.startsWith('/planner')) return 'Planer';
  if (clean.startsWith('/wsdc')) return 'WSDC';
  if (clean.startsWith('/pros')) return 'Pros';
  if (clean.startsWith('/insights')) return 'Insights';
  if (clean.startsWith('/veranstalter')) return 'Veranstalter';
  if (
    clean.startsWith('/for-organizers') ||
    clean.startsWith('/pour-organisateurs') ||
    clean.startsWith('/dla-organizatorow')
  ) {
    return 'Für Veranstalter';
  }
  if (
    clean.startsWith('/swap-board') ||
    clean.startsWith('/ticket-swap') ||
    clean.startsWith('/partner-search')
  ) {
    return 'Pinnwand-Landing';
  }
  if (clean.startsWith('/netzwerk') || clean.startsWith('/network')) return 'Netzwerk';
  if (clean.startsWith('/bpm')) return 'BPM';
  if (clean.startsWith('/melden') || clean.startsWith('/submit')) return 'Melden';
  if (clean.startsWith('/about') || clean.startsWith('/a-propos') || clean.startsWith('/o-nas')) {
    return 'Über';
  }
  return 'Sonstiges';
}

/**
 * Initialisiert einmaliges Lese-Engagement-Tracking pro Seitenaufruf (max. 1 Event):
 * - `zeit_15s`: Tab war mind. 15 s aktiv sichtbar
 * - `scroll_50`: mind. 50 % gescrollt nach mind. 5 s aktiver Sichtbarkeit
 * Auf `/admin/` wird nichts gesendet.
 */
export function initReadEngagementTracking(explicitArea?: string): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  const pathname = window.location?.pathname || '/';
  if (/^\/admin(\/|$)/i.test(pathname)) {
    return () => {};
  }
  if (engagementInitialized) {
    return () => {};
  }
  engagementInitialized = true;

  const bereich = explicitArea || derivePageEngagementArea(pathname);
  let fired = false;
  let visibleMs = 0;
  let visibleSince = document.visibilityState === 'visible' ? Date.now() : 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const currentVisibleMs = () => visibleMs + (visibleSince ? Math.max(0, Date.now() - visibleSince) : 0);

  const cleanup = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('scroll', onScroll);
  };

  const fire = (trigger: 'zeit_15s' | 'scroll_50') => {
    if (fired) return;
    fired = true;
    cleanup();
    trackUmamiEvent(READ_ENGAGEMENT_EVENT_NAME, { bereich, trigger });
  };

  const schedule = () => {
    if (fired || timer !== null || !visibleSince) return;
    const remaining = READ_ENGAGEMENT_VISIBLE_MS - visibleMs;
    if (remaining <= 0) {
      fire('zeit_15s');
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      if (document.visibilityState === 'visible') {
        fire('zeit_15s');
      }
    }, remaining);
  };

  const onVisibilityChange = () => {
    if (fired) return;
    if (document.visibilityState === 'visible') {
      visibleSince = Date.now();
      schedule();
    } else if (visibleSince) {
      visibleMs += Math.max(0, Date.now() - visibleSince);
      visibleSince = 0;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    }
  };

  const onScroll = () => {
    if (fired || document.visibilityState !== 'visible') return;
    if (currentVisibleMs() < READ_ENGAGEMENT_SCROLL_MIN_MS) return;
    const doc = document.documentElement;
    const scrollable = Math.max(0, doc.scrollHeight - window.innerHeight);
    if (scrollable <= 0) return;
    const ratio = (window.scrollY || doc.scrollTop || 0) / scrollable;
    if (ratio >= READ_ENGAGEMENT_SCROLL_RATIO) {
      fire('scroll_50');
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('scroll', onScroll, { passive: true });
  schedule();

  return cleanup;
}

/**
 * Nur für automatisierte Tests: setzt internen Queue- und Engagement-Zustand zurück.
 */
export function _resetAnalyticsForTests(): void {
  eventQueue = [];
  stopFlushTimer();
  engagementInitialized = false;
}
