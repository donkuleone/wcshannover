/**
 * Reine Hilfsfunktionen für automatische 301-Redirects bei geänderten Event-Slugs
 * (D1 Migration 036: `events.slug` + `event_slug_redirects`).
 */
import { isValidEventSlug } from './seo.ts';

export interface EventSlugRedirectRow {
  oldSlug: string;
  newSlug: string;
  eventId?: string;
}

export interface EventSlugRedirectsPayload {
  schemaVersion: 1;
  generatedAt: string;
  count: number;
  redirects: EventSlugRedirectRow[];
}

export const DEFAULT_MAX_EVENT_SLUG_REDIRECTS = 400;

/**
 * Normalisiert, flacht Redirect-Ketten ab (`A -> B -> C` => `A -> C`),
 * schützt vor Zyklen und entfernt veraltete/aktive Konflikte.
 */
export function resolveEventSlugRedirects(
  rows: readonly EventSlugRedirectRow[],
  activeSlugs: ReadonlySet<string>,
  maxEntries: number = DEFAULT_MAX_EVENT_SLUG_REDIRECTS,
): EventSlugRedirectRow[] {
  const map = new Map<string, EventSlugRedirectRow>();

  for (const row of rows) {
    const oldSlug = String(row.oldSlug || '').trim().toLowerCase();
    const newSlug = String(row.newSlug || '').trim().toLowerCase();
    if (!isValidEventSlug(oldSlug) || !isValidEventSlug(newSlug)) continue;
    if (oldSlug === newSlug) continue;
    // Erster (aktuellster) Eintrag gewinnt bei doppeltem oldSlug.
    if (!map.has(oldSlug)) {
      const entry: EventSlugRedirectRow = { oldSlug, newSlug };
      if (row.eventId && String(row.eventId).trim()) {
        entry.eventId = String(row.eventId).trim();
      }
      map.set(oldSlug, entry);
    }
  }

  const resolved: EventSlugRedirectRow[] = [];
  for (const [oldSlug, entry] of map.entries()) {
    // Keine Umleitung von einem derzeit aktiven Event-Slug
    if (activeSlugs.has(oldSlug)) continue;

    // Transitive Ketten auflösen und Zyklen sicher abbrechen
    let target = entry.newSlug;
    const visited = new Set<string>([oldSlug]);
    let cycleDetected = false;
    while (map.has(target)) {
      if (visited.has(target)) {
        cycleDetected = true;
        break;
      }
      visited.add(target);
      target = map.get(target)!.newSlug;
    }

    if (cycleDetected) continue;
    if (oldSlug === target) continue;
    // Automatisch ausdünnen, wenn das Ziel-Event nicht mehr aktiv ist
    if (!activeSlugs.has(target)) continue;

    const item: EventSlugRedirectRow = { oldSlug, newSlug: target };
    if (entry.eventId) item.eventId = entry.eventId;
    resolved.push(item);
  }

  resolved.sort((a, b) => a.oldSlug.localeCompare(b.oldSlug));
  return resolved.slice(0, Math.max(0, maxEntries));
}

export function buildBrandEventRedirectLines(
  entries: readonly EventSlugRedirectRow[],
  options: {
    brandId: 'hannover' | 'sugarpush';
    existingFileExists: (relPath: string) => boolean;
    existingRedirectSources: ReadonlySet<string>;
  },
): string[] {
  const prefixes = options.brandId === 'sugarpush' ? ['', '/de', '/fr', '/pl'] : ['', '/en'];
  const lines: string[] = [];
  const emitted = new Set<string>();

  for (const entry of entries) {
    const oldSlug = String(entry.oldSlug || '').trim().toLowerCase();
    const newSlug = String(entry.newSlug || '').trim().toLowerCase();
    if (!isValidEventSlug(oldSlug) || !isValidEventSlug(newSlug) || oldSlug === newSlug) continue;

    for (const prefix of prefixes) {
      const src = `${prefix}/events/${oldSlug}/`;
      const dst = `${prefix}/events/${newSlug}/`;
      if (options.existingRedirectSources.has(src) || emitted.has(src)) continue;
      if (options.existingFileExists(`${src}index.html`)) continue;
      if (!options.existingFileExists(`${dst}index.html`)) continue;
      emitted.add(src);
      lines.push(`${src} ${dst} 301`);
    }
  }

  return lines;
}
