import { ACTIVE_BRAND } from './config.ts';

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_HOST = ACTIVE_BRAND.domain;
export const INDEXNOW_KEY = ACTIVE_BRAND.indexNowKey;
export const INDEXNOW_KEY_LOCATION = `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`;
export const INDEXNOW_MAX_URLS_PER_BATCH = 10_000;

export interface IndexNowPayload {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
}

/**
 * Extrahiert alle eindeutigen HTTPS-URLs des Ziel-Hosts aus einer XML-Sitemap.
 */
export function extractSitemapUrls(xml: string, expectedHost = INDEXNOW_HOST): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const locRegex = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;

  for (const match of xml.matchAll(locRegex)) {
    const raw = match[1]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .trim();
    if (!raw) continue;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:') continue;
      if (parsed.host !== expectedHost) continue;
      const normalized = parsed.toString();
      if (!seen.has(normalized)) {
        seen.add(normalized);
        urls.push(normalized);
      }
    } catch {
      // Ungültige URLs still überspringen
    }
  }
  return urls;
}

/**
 * Teilt eine URL-Liste in IndexNow-kompatible Batches (max. 10.000 URLs).
 */
export function chunkUrls(urls: string[], batchSize = INDEXNOW_MAX_URLS_PER_BATCH): string[][] {
  const safeSize = Math.max(1, Math.min(INDEXNOW_MAX_URLS_PER_BATCH, Math.floor(batchSize)));
  const batches: string[][] = [];
  for (let i = 0; i < urls.length; i += safeSize) {
    batches.push(urls.slice(i, i + safeSize));
  }
  return batches;
}

/**
 * Baut den standardkonformen JSON-Body für die IndexNow-API.
 */
export function buildIndexNowPayload(
  urlList: string[],
  options: {
    host?: string;
    key?: string;
    keyLocation?: string;
  } = {},
): IndexNowPayload {
  const host = options.host ?? INDEXNOW_HOST;
  const key = options.key ?? INDEXNOW_KEY;
  const keyLocation = options.keyLocation ?? `https://${host}/${key}.txt`;
  return {
    host,
    key,
    keyLocation,
    urlList,
  };
}

/**
 * IndexNow akzeptiert HTTP 200 (OK) und 202 (Accepted – Key-Prüfung ausstehend).
 */
export function isIndexNowSuccessStatus(status: number): boolean {
  return status === 200 || status === 202;
}

export interface SitemapUrlDiff {
  added: string[];
  removed: string[];
  changed: string[];
  unchangedCount: number;
}

/**
 * Vergleicht den vorherigen und aktuellen URL-Bestand einer Sitemap.
 * Für IndexNow werden sowohl neu hinzugekommene als auch entfernte URLs
 * gemeldet (damit Suchmaschinen 404/Gone schneller bereinigen).
 */
export function computeSitemapUrlDiff(
  previousUrls: readonly string[],
  currentUrls: readonly string[],
): SitemapUrlDiff {
  const prevSet = new Set(previousUrls);
  const currSet = new Set(currentUrls);

  const added: string[] = [];
  let unchangedCount = 0;
  for (const url of currSet) {
    if (prevSet.has(url)) {
      unchangedCount++;
    } else {
      added.push(url);
    }
  }

  const removed: string[] = [];
  for (const url of prevSet) {
    if (!currSet.has(url)) {
      removed.push(url);
    }
  }

  return {
    added,
    removed,
    changed: [...added, ...removed],
    unchangedCount,
  };
}

