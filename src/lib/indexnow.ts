import { ACTIVE_BRAND } from './config.ts';

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_HOST = ACTIVE_BRAND.domain;
export const INDEXNOW_KEY = ACTIVE_BRAND.indexNowKey;
export const INDEXNOW_KEY_LOCATION = `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`;
export const INDEXNOW_MAX_URLS_PER_BATCH = 10_000;
export const INDEXNOW_DEFAULT_MAX_URLS_PER_RUN = 250;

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

export type IndexNowSubmissionMode =
  | 'full'
  | 'full-capped'
  | 'init'
  | 'init-seed-only'
  | 'diff'
  | 'diff-capped'
  | 'noop';

export interface IndexNowSubmissionPlan {
  mode: IndexNowSubmissionMode;
  urlsToSubmit: string[];
  nextStateUrls: string[];
  shouldSaveState: boolean;
  deferredCount: number;
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
}

export interface PlanIndexNowSubmissionInput {
  allUrls: readonly string[];
  previousUrls: readonly string[] | null;
  useState: boolean;
  forceFull?: boolean;
  maxUrlsPerRun?: number;
}

/**
 * Plant eine IndexNow-Einreichung mit Safety-Cap gegen API-Bursts:
 * - Bei Cache-Miss (`previousUrls === null`) und mehr als `maxUrlsPerRun` URLs
 *   wird der State ohne Massenversand neu initialisiert (`init-seed-only`).
 * - Bei sehr großen Diffs (`> maxUrlsPerRun`) werden neue URLs vor Entfernungen
 *   gemeldet und nur die tatsächlich gesendeten URLs im State fortgeschrieben,
 *   damit verbleibende Änderungen bei Folgedeploys ohne Verlust nachziehen.
 * - `forceFull: true` übersteuert sowohl Diff-Modus als auch Safety-Cap.
 */
export function planIndexNowSubmission({
  allUrls,
  previousUrls,
  useState,
  forceFull = false,
  maxUrlsPerRun = INDEXNOW_DEFAULT_MAX_URLS_PER_RUN,
}: PlanIndexNowSubmissionInput): IndexNowSubmissionPlan {
  const currentUnique = [...new Set(allUrls)];
  const maxUrls =
    Number.isFinite(maxUrlsPerRun) && maxUrlsPerRun >= 1
      ? Math.floor(maxUrlsPerRun)
      : INDEXNOW_DEFAULT_MAX_URLS_PER_RUN;

  if (forceFull) {
    return {
      mode: 'full',
      urlsToSubmit: currentUnique,
      nextStateUrls: currentUnique,
      shouldSaveState: useState,
      deferredCount: 0,
      addedCount: currentUnique.length,
      removedCount: 0,
      unchangedCount: 0,
    };
  }

  if (!useState) {
    if (currentUnique.length <= maxUrls) {
      return {
        mode: 'full',
        urlsToSubmit: currentUnique,
        nextStateUrls: currentUnique,
        shouldSaveState: false,
        deferredCount: 0,
        addedCount: currentUnique.length,
        removedCount: 0,
        unchangedCount: 0,
      };
    }
    return {
      mode: 'full-capped',
      urlsToSubmit: currentUnique.slice(0, maxUrls),
      nextStateUrls: currentUnique,
      shouldSaveState: false,
      deferredCount: currentUnique.length - maxUrls,
      addedCount: currentUnique.length,
      removedCount: 0,
      unchangedCount: 0,
    };
  }

  if (previousUrls === null) {
    if (currentUnique.length <= maxUrls) {
      return {
        mode: 'init',
        urlsToSubmit: currentUnique,
        nextStateUrls: currentUnique,
        shouldSaveState: true,
        deferredCount: 0,
        addedCount: currentUnique.length,
        removedCount: 0,
        unchangedCount: 0,
      };
    }
    return {
      mode: 'init-seed-only',
      urlsToSubmit: [],
      nextStateUrls: currentUnique,
      shouldSaveState: true,
      deferredCount: currentUnique.length,
      addedCount: currentUnique.length,
      removedCount: 0,
      unchangedCount: 0,
    };
  }

  const diff = computeSitemapUrlDiff(previousUrls, currentUnique);
  if (diff.changed.length === 0) {
    return {
      mode: 'noop',
      urlsToSubmit: [],
      nextStateUrls: currentUnique,
      shouldSaveState: false,
      deferredCount: 0,
      addedCount: 0,
      removedCount: 0,
      unchangedCount: diff.unchangedCount,
    };
  }

  if (diff.changed.length <= maxUrls) {
    return {
      mode: 'diff',
      urlsToSubmit: diff.changed,
      nextStateUrls: currentUnique,
      shouldSaveState: true,
      deferredCount: 0,
      addedCount: diff.added.length,
      removedCount: diff.removed.length,
      unchangedCount: diff.unchangedCount,
    };
  }

  const orderedChanged = [...[...diff.added].sort(), ...[...diff.removed].sort()];
  const urlsToSubmit = orderedChanged.slice(0, maxUrls);
  const addedSet = new Set(diff.added);
  const nextSet = new Set(previousUrls);
  for (const url of urlsToSubmit) {
    if (addedSet.has(url)) {
      nextSet.add(url);
    } else {
      nextSet.delete(url);
    }
  }

  return {
    mode: 'diff-capped',
    urlsToSubmit,
    nextStateUrls: [...nextSet],
    shouldSaveState: true,
    deferredCount: diff.changed.length - urlsToSubmit.length,
    addedCount: diff.added.length,
    removedCount: diff.removed.length,
    unchangedCount: diff.unchangedCount,
  };
}
