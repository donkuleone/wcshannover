/**
 * Gemeinsame Helfer für anonymes Embed-Tracking (`embed_stats_daily`).
 * Bewusst datensparsam: keine Cookies, keine IPs, keine Pfade/Query-Parameter,
 * nur aggregierte Tageszähler pro (Tag, Event-ID, Hostname).
 */

export const ENSURE_EMBED_STATS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS embed_stats_daily (
  day TEXT NOT NULL,
  event_id TEXT NOT NULL,
  embed_host TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  last_mode TEXT NOT NULL DEFAULT 'unknown',
  last_seen_at TEXT NOT NULL,
  PRIMARY KEY (day, event_id, embed_host)
);`;

export const ENSURE_EMBED_STATS_INDEXES_SQL = [
  `CREATE INDEX IF NOT EXISTS idx_embed_stats_daily_host ON embed_stats_daily (embed_host, day DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_embed_stats_daily_event ON embed_stats_daily (event_id, day DESC);`,
];

/** Darstellungsformen (Varianten) des Embeds, getrennt gezählt – ein Host kann mehrere gleichzeitig nutzen. */
export const ENSURE_EMBED_VARIANT_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS embed_stats_variant_daily (
  day TEXT NOT NULL,
  event_id TEXT NOT NULL,
  embed_host TEXT NOT NULL,
  variant TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  last_seen_at TEXT NOT NULL,
  PRIMARY KEY (day, event_id, embed_host, variant)
);`;

export type EmbedVariant = 'board' | 'nudge' | 'nudge:tickets' | 'nudge:partners';

/** Leitet aus dem gemeldeten Modus die Darstellungsform ab (`webcomponent`/`loader`/`unknown` → `board`). */
export function embedVariantFromMode(mode: string): EmbedVariant {
  return mode === 'nudge' || mode === 'nudge:tickets' || mode === 'nudge:partners' ? mode : 'board';
}

export interface EmbedVariantDailyRow {
  day: string;
  event_id: string;
  embed_host: string;
  variant: string;
  views: number;
  clicks: number;
}

export interface EmbedVariantStat {
  variant: string;
  views30d: number;
  clicks30d: number;
}

export const UNKNOWN_EMBED_HOST = '(unknown)';

export type EmbedPingKind = 'view' | 'click';
export type EmbedMode =
  | 'webcomponent'
  | 'loader'
  | 'nudge'
  | 'nudge:tickets'
  | 'nudge:partners'
  | 'unknown';

export interface ParsedEmbedPing {
  kind: EmbedPingKind;
  eventId: string;
  mode: EmbedMode;
  embedHost: string;
}

export interface EmbedStatsDailyRow {
  day: string;
  event_id: string;
  embed_host: string;
  views: number;
  clicks: number;
  last_mode: string;
  last_seen_at: string;
  event_title?: string | null;
}

export interface EmbedStatsEntry {
  embedHost: string;
  eventId: string;
  eventTitle: string | null;
  viewsTotal: number;
  views7d: number;
  views30d: number;
  clicksTotal: number;
  clicks30d: number;
  lastMode: string;
  lastSeenAt: string;
  isInternal: boolean;
  /** Nutzung je Darstellungsform (30 Tage), absteigend nach Views. */
  variants: EmbedVariantStat[];
}

export interface EmbedStatsSummary {
  /** Externe Nutzung je Darstellungsform (30 Tage, ohne eigene Domains). */
  variantTotals: EmbedVariantStat[];
  views7d: number;
  views30d: number;
  viewsTotal: number;
  clicks30d: number;
  clicksTotal: number;
  externalHosts: number;
  externalEvents: number;
  internalViews30d: number;
  entries: EmbedStatsEntry[];
}

const EVENT_ID_RE = /^[A-Za-z0-9_.:-]{1,120}$/;

/** Extrahiert nur den kleingeschriebenen Hostnamen (ohne Protokoll, Pfad, Port oder Query). */
export function normalizeEmbedHost(rawHeaderValue: string | null | undefined): string {
  const value = String(rawHeaderValue || '').trim();
  if (!value || value === 'null') return UNKNOWN_EMBED_HOST;
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (!host || host.length > 253) return UNKNOWN_EMBED_HOST;
    return host;
  } catch {
    const cleaned = value.toLowerCase().replace(/^www\./, '').replace(/:\d+$/, '').replace(/\.$/, '');
    if (/^[a-z0-9.-]{1,253}$/.test(cleaned) && cleaned.includes('.')) {
      return cleaned;
    }
    return UNKNOWN_EMBED_HOST;
  }
}

/** Wählt bevorzugt den Origin-Header, sonst Referer. */
export function extractEmbedHostFromHeaders(headers: Headers): string {
  const originHost = normalizeEmbedHost(headers.get('Origin'));
  if (originHost !== UNKNOWN_EMBED_HOST) return originHost;
  return normalizeEmbedHost(headers.get('Referer'));
}

/** Markiert eigene Domains, lokale Entwicklung & Vorschau-Deployments als intern. */
export function isOwnOrLocalEmbedHost(host: string): boolean {
  const h = String(host || '').toLowerCase().trim();
  if (!h || h === UNKNOWN_EMBED_HOST) return false;
  if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
  if (h === 'sugarpush.dance' || h.endsWith('.sugarpush.dance')) return true;
  if (h === 'wcs-hannover.de' || h.endsWith('.wcs-hannover.de')) return true;
  if (h.endsWith('.wcshannover.pages.dev') || h === 'wcshannover.pages.dev') return true;
  if (h.endsWith('.sugarpush.pages.dev') || h === 'sugarpush.pages.dev') return true;
  return false;
}

/** Validiert den JSON-Body von `POST /api/embed-ping`. */
export function validateEmbedPing(
  rawBody: Record<string, unknown>,
  headers: Headers,
): { ok: true; data: ParsedEmbedPing } | { ok: false; error: string } {
  const kindRaw = String(rawBody.kind ?? rawBody.type ?? 'view').trim().toLowerCase();
  const kind: EmbedPingKind | null = kindRaw === 'view' || kindRaw === 'click' ? kindRaw : null;
  if (!kind) {
    return { ok: false, error: 'Invalid kind (expected view or click).' };
  }

  const eventId = String(rawBody.eventId ?? '').trim();
  if (!eventId || !EVENT_ID_RE.test(eventId)) {
    return { ok: false, error: 'Missing or invalid eventId.' };
  }

  const modeRaw = String(rawBody.mode ?? 'unknown').trim().toLowerCase();
  const mode: EmbedMode =
    modeRaw === 'webcomponent' ||
    modeRaw === 'loader' ||
    modeRaw === 'nudge' ||
    modeRaw === 'nudge:tickets' ||
    modeRaw === 'nudge:partners'
      ? modeRaw
      : 'unknown';

  const embedHost = extractEmbedHostFromHeaders(headers);
  return {
    ok: true,
    data: {
      kind,
      eventId,
      mode,
      embedHost,
    },
  };
}

/** Hängt UTM-Parameter an eine Event-URL an und erhält bestehende Query-Parameter & Hash (`#board`). */
export function buildEmbedEventUrlWithUtm(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (!parsed.searchParams.has('utm_source')) {
      parsed.searchParams.set('utm_source', 'embed');
    }
    if (!parsed.searchParams.has('utm_medium')) {
      parsed.searchParams.set('utm_medium', 'board');
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

function getIsoDaysAgo(todayIso: string, days: number): string {
  const base = new Date(`${todayIso}T00:00:00.000Z`);
  if (Number.isNaN(base.getTime())) return todayIso;
  base.setUTCDate(base.getUTCDate() - days);
  return base.toISOString().slice(0, 10);
}

/** Verdichtet Tageszeilen in Kennzahlen + eine Tabelle nach `(embedHost, eventId)`. */
export function summarizeEmbedStats(
  rows: EmbedStatsDailyRow[],
  todayIso: string = new Date().toISOString().slice(0, 10),
  variantRows: EmbedVariantDailyRow[] = [],
): EmbedStatsSummary {
  const cutoff7d = getIsoDaysAgo(todayIso, 6);
  const cutoff30d = getIsoDaysAgo(todayIso, 29);

  const grouped = new Map<string, EmbedStatsEntry>();
  let views7d = 0;
  let views30d = 0;
  let viewsTotal = 0;
  let clicks30d = 0;
  let clicksTotal = 0;
  let internalViews30d = 0;
  const externalHostSet = new Set<string>();
  const externalEventSet = new Set<string>();

  for (const row of rows) {
    const host = (row.embed_host || UNKNOWN_EMBED_HOST).toLowerCase();
    const eventId = row.event_id || '';
    if (!eventId) continue;
    const views = Number(row.views || 0);
    const clicks = Number(row.clicks || 0);
    const isInternal = isOwnOrLocalEmbedHost(host);
    const in7d = row.day >= cutoff7d;
    const in30d = row.day >= cutoff30d;

    const key = `${host}\0${eventId}`;
    let entry = grouped.get(key);
    if (!entry) {
      entry = {
        embedHost: host,
        eventId,
        eventTitle: row.event_title ?? null,
        viewsTotal: 0,
        views7d: 0,
        views30d: 0,
        clicksTotal: 0,
        clicks30d: 0,
        lastMode: row.last_mode || 'unknown',
        lastSeenAt: row.last_seen_at || `${row.day}T00:00:00.000Z`,
        isInternal,
        variants: [],
      };
      grouped.set(key, entry);
    }

    entry.viewsTotal += views;
    entry.clicksTotal += clicks;
    if (in7d) entry.views7d += views;
    if (in30d) {
      entry.views30d += views;
      entry.clicks30d += clicks;
    }
    if (!entry.eventTitle && row.event_title) {
      entry.eventTitle = row.event_title;
    }
    if ((row.last_seen_at || '') >= entry.lastSeenAt) {
      entry.lastSeenAt = row.last_seen_at || entry.lastSeenAt;
      entry.lastMode = row.last_mode || entry.lastMode;
    }

    if (isInternal) {
      if (in30d) internalViews30d += views;
    } else {
      viewsTotal += views;
      clicksTotal += clicks;
      if (in7d) views7d += views;
      if (in30d) {
        views30d += views;
        clicks30d += clicks;
      }
      if (host !== UNKNOWN_EMBED_HOST) externalHostSet.add(host);
      externalEventSet.add(eventId);
    }
  }

  const totals = new Map<string, EmbedVariantStat>();
  const cutoffVariant30d = getIsoDaysAgo(todayIso, 29);
  for (const row of variantRows) {
    if (row.day < cutoffVariant30d) continue;
    const host = (row.embed_host || UNKNOWN_EMBED_HOST).toLowerCase();
    const entry = grouped.get(`${host}\0${row.event_id}`);
    const views = Number(row.views || 0);
    const clicks = Number(row.clicks || 0);
    if (entry) {
      let v = entry.variants.find((x) => x.variant === row.variant);
      if (!v) {
        v = { variant: row.variant, views30d: 0, clicks30d: 0 };
        entry.variants.push(v);
      }
      v.views30d += views;
      v.clicks30d += clicks;
    }
    if (!isOwnOrLocalEmbedHost(host)) {
      let t = totals.get(row.variant);
      if (!t) {
        t = { variant: row.variant, views30d: 0, clicks30d: 0 };
        totals.set(row.variant, t);
      }
      t.views30d += views;
      t.clicks30d += clicks;
    }
  }
  const byViews = (a: EmbedVariantStat, b: EmbedVariantStat) => b.views30d - a.views30d;
  for (const e of grouped.values()) e.variants.sort(byViews);

  const entries = Array.from(grouped.values()).sort((a, b) => {
    if (a.isInternal !== b.isInternal) return a.isInternal ? 1 : -1;
    if (b.views30d !== a.views30d) return b.views30d - a.views30d;
    if (b.viewsTotal !== a.viewsTotal) return b.viewsTotal - a.viewsTotal;
    return b.lastSeenAt.localeCompare(a.lastSeenAt);
  });

  return {
    variantTotals: Array.from(totals.values()).sort(byViews),
    views7d,
    views30d,
    viewsTotal,
    clicks30d,
    clicksTotal,
    externalHosts: externalHostSet.size,
    externalEvents: externalEventSet.size,
    internalViews30d,
    entries,
  };
}
