#!/usr/bin/env node
/**
 * Meldet alle kanonischen URLs aus der Sitemap nach einem erfolgreichen Deploy
 * per IndexNow (https://api.indexnow.org/indexnow) an alle teilnehmenden
 * Suchmaschinen (Microsoft Bing — inkl. DuckDuckGo, Ecosia, Yahoo &
 * ChatGPT-Suche/Bing-Index — sowie Yandex, Naver, Seznam.cz und Yep).
 *
 * Verwendung:
 *   node scripts/submit-indexnow.mjs [--dry-run] [--skip-verify] [--sitemap <pfad>]
 *                                    [--state-file <pfad>] [--max-urls <n>] [--force-full]
 *
 * Hinweis:
 *   Die öffentliche Verifizierungsdatei liegt unter
 *   `public/<INDEXNOW_KEY>.txt` → `https://www.wcs-hannover.de/<INDEXNOW_KEY>.txt`.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const BRAND_INDEXNOW_DEFAULTS = {
  hannover: {
    host: 'www.wcs-hannover.de',
    key: '5b2b3a9b0ef1213d5ae195af2c9dbd3d',
  },
  sugarpush: {
    host: 'sugarpush.dance',
    key: '8e4c1a7f3b9d2056e1c4a8b7d3f9021e',
  },
};
export const INDEXNOW_HOST = BRAND_INDEXNOW_DEFAULTS.hannover.host;
export const INDEXNOW_KEY = BRAND_INDEXNOW_DEFAULTS.hannover.key;
export const INDEXNOW_KEY_LOCATION = `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`;
export const INDEXNOW_MAX_URLS_PER_BATCH = 10_000;
export const INDEXNOW_DEFAULT_MAX_URLS_PER_RUN = 250;

const VERIFY_ATTEMPTS = 4;
const VERIFY_DELAY_MS = 5_000;
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Extrahiert alle eindeutigen HTTPS-URLs des Ziel-Hosts aus einer XML-Sitemap.
 */
export function extractSitemapUrls(xml, expectedHost = INDEXNOW_HOST) {
  const urls = [];
  const seen = new Set();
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
export function chunkUrls(urls, batchSize = INDEXNOW_MAX_URLS_PER_BATCH) {
  const safeSize = Math.max(1, Math.min(INDEXNOW_MAX_URLS_PER_BATCH, Math.floor(batchSize)));
  const batches = [];
  for (let i = 0; i < urls.length; i += safeSize) {
    batches.push(urls.slice(i, i + safeSize));
  }
  return batches;
}

/**
 * Baut den standardkonformen JSON-Body für die IndexNow-API.
 */
export function buildIndexNowPayload(
  urlList,
  {
    host = INDEXNOW_HOST,
    key = INDEXNOW_KEY,
    keyLocation = `https://${host}/${key}.txt`,
  } = {},
) {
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
export function isIndexNowSuccessStatus(status) {
  return status === 200 || status === 202;
}

/**
 * Vergleicht den vorherigen und aktuellen URL-Bestand einer Sitemap.
 * Für IndexNow werden sowohl neu hinzugekommene als auch entfernte URLs
 * gemeldet (damit Suchmaschinen 404/Gone schneller bereinigen).
 */
export function computeSitemapUrlDiff(previousUrls, currentUrls) {
  const prevSet = new Set(previousUrls);
  const currSet = new Set(currentUrls);

  const added = [];
  let unchangedCount = 0;
  for (const url of currSet) {
    if (prevSet.has(url)) {
      unchangedCount++;
    } else {
      added.push(url);
    }
  }

  const removed = [];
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
}) {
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

/**
 * Liest `--max-urls <n>` oder `INDEXNOW_MAX_URLS` und validiert auf eine
 * positive Ganzzahl. Fällt ohne explizite Angabe auf INDEXNOW_DEFAULT_MAX_URLS_PER_RUN zurück.
 */
export function parseMaxUrlsFlag(args, envValue = '') {
  const flagIdx = args.indexOf('--max-urls');
  const hasFlag = flagIdx >= 0;
  const rawValue = hasFlag ? args[flagIdx + 1] : envValue;
  if (!hasFlag && (rawValue === undefined || String(rawValue).trim() === '')) {
    return INDEXNOW_DEFAULT_MAX_URLS_PER_RUN;
  }
  const trimmed = String(rawValue ?? '').trim();
  const parsed = Number(trimmed);
  if (!/^\d+$/.test(trimmed) || !Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(
      `Ungültiger Wert für --max-urls / INDEXNOW_MAX_URLS: "${trimmed}" (erwartet positive Ganzzahl ≥ 1).`,
    );
  }
  return parsed;
}

async function readStateUrls(stateFilePath) {
  if (!stateFilePath) return null;
  try {
    const raw = await fs.readFile(stateFilePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((u) => typeof u === 'string' && u.length > 0);
    }
    if (parsed && Array.isArray(parsed.urls)) {
      return parsed.urls.filter((u) => typeof u === 'string' && u.length > 0);
    }
    return null;
  } catch {
    return null;
  }
}

async function writeStateUrls(stateFilePath, host, urls) {
  if (!stateFilePath) return;
  await fs.mkdir(path.dirname(stateFilePath), { recursive: true });
  const sorted = [...new Set(urls)].sort();
  const payload = {
    updatedAt: new Date().toISOString(),
    host,
    count: sorted.length,
    urls: sorted,
  };
  await fs.writeFile(stateFilePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

async function setGithubOutput(name, value) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) return;
  try {
    await fs.appendFile(outputPath, `${name}=${value}\n`, 'utf8');
  } catch {
    // Output-Schreibfehler ignorieren
  }
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function resolveSitemapPath(explicitPath) {
  const candidates = explicitPath
    ? [explicitPath]
    : ['dist/sitemap.xml', 'public/sitemap.xml'];

  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // Nächsten Pfad probieren
    }
  }
  throw new Error(`Keine Sitemap gefunden (geprüft: ${candidates.join(', ')}).`);
}

async function verifyKeyLocationLive(keyLocation, expectedKey) {
  for (let attempt = 1; attempt <= VERIFY_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(keyLocation, {
        method: 'GET',
        headers: { 'User-Agent': 'wcs-hannover-indexnow/1.0' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.ok) {
        const body = (await res.text()).trim();
        if (body === expectedKey) {
          console.log(`✓ IndexNow-Key-Datei live erreichbar (${keyLocation}).`);
          return true;
        }
        console.warn(
          `⚠ Versuch ${attempt}/${VERIFY_ATTEMPTS}: Inhalt unter ${keyLocation} weicht vom erwarteten Key ab.`,
        );
      } else {
        console.warn(
          `⚠ Versuch ${attempt}/${VERIFY_ATTEMPTS}: ${keyLocation} antwortete mit HTTP ${res.status}.`,
        );
      }
    } catch (error) {
      console.warn(
        `⚠ Versuch ${attempt}/${VERIFY_ATTEMPTS}: Abruf von ${keyLocation} fehlgeschlagen (${error instanceof Error ? error.message : String(error)}).`,
      );
    }

    if (attempt < VERIFY_ATTEMPTS) {
      await sleep(VERIFY_DELAY_MS);
    }
  }
  return false;
}

async function appendStepSummary(markdown) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;
  try {
    await fs.appendFile(summaryPath, `${markdown}\n`, 'utf8');
  } catch {
    // Summary-Schreibfehler ignorieren
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const skipVerify = args.includes('--skip-verify');
  const forceFull = args.includes('--force-full');
  const sitemapFlagIdx = args.indexOf('--sitemap');
  const explicitSitemap =
    sitemapFlagIdx >= 0 && args[sitemapFlagIdx + 1] ? args[sitemapFlagIdx + 1] : '';
  const stateFlagIdx = args.indexOf('--state-file');
  const stateFilePath =
    stateFlagIdx >= 0 && args[stateFlagIdx + 1] ? args[stateFlagIdx + 1] : '';
  const maxUrlsPerRun = parseMaxUrlsFlag(args, process.env.INDEXNOW_MAX_URLS);

  const brandFlagIdx = args.indexOf('--brand');
  const rawBrand =
    (brandFlagIdx >= 0 && args[brandFlagIdx + 1] ? args[brandFlagIdx + 1] : '') ||
    process.env.VITE_BRAND ||
    'hannover';
  const brandKey = rawBrand.trim().toLowerCase() === 'sugarpush' ? 'sugarpush' : 'hannover';
  const brandDefaults = BRAND_INDEXNOW_DEFAULTS[brandKey];

  const host = String(process.env.INDEXNOW_HOST || '').trim() || brandDefaults.host;
  const key = String(process.env.INDEXNOW_KEY || '').trim() || brandDefaults.key;
  const keyLocation = `https://${host}/${key}.txt`;

  const sitemapPath = await resolveSitemapPath(explicitSitemap);
  const xml = await fs.readFile(sitemapPath, 'utf8');
  const allUrls = extractSitemapUrls(xml, host);

  if (allUrls.length === 0) {
    throw new Error(`Keine gültigen URLs für ${host} in ${sitemapPath} gefunden.`);
  }

  const useState = Boolean(stateFilePath);
  const previousUrls = useState && !forceFull ? await readStateUrls(stateFilePath) : null;
  const plan = planIndexNowSubmission({
    allUrls,
    previousUrls,
    useState,
    forceFull,
    maxUrlsPerRun,
  });

  const modeLabels = {
    full: forceFull ? 'vollständig (--force-full)' : 'vollständig',
    'full-capped': `gedeckelt (max. ${maxUrlsPerRun}, ${plan.deferredCount} zurückgestellt – für Vollversand --force-full nutzen)`,
    init: 'Initialisierung (kein vorheriger State gefunden)',
    'init-seed-only': `State-Neuinitialisierung ohne API-Burst (Cache-Miss bei ${allUrls.length} URLs > Safety-Cap ${maxUrlsPerRun})`,
    noop: `Diff (+0 neu, -0 entfernt, ${plan.unchangedCount} unverändert)`,
    diff: `Diff (+${plan.addedCount} neu, -${plan.removedCount} entfernt, ${plan.unchangedCount} unverändert)`,
    'diff-capped': `Diff gedeckelt (+${plan.addedCount} neu, -${plan.removedCount} entfernt, ${plan.unchangedCount} unverändert; ${plan.urlsToSubmit.length} gesendet, ${plan.deferredCount} für nächsten Deploy zurückgestellt)`,
  };
  const modeLabel = modeLabels[plan.mode];
  const urlsToSubmit = plan.urlsToSubmit;

  if (plan.mode === 'noop') {
    console.log(
      `✓ IndexNow (${host}): Keine neuen oder entfernten URLs seit dem letzten Deploy (${allUrls.length} unverändert) – nichts zu melden.`,
    );
    await setGithubOutput('state_changed', 'false');
    await appendStepSummary(
      [
        `### IndexNow-Benachrichtigung (${host})`,
        `- **Modus:** ${modeLabel}`,
        `- **Ergebnis:** Keine Änderungen – kein API-Aufruf nötig.`,
      ].join('\n'),
    );
    return;
  }

  if (plan.mode === 'init-seed-only') {
    console.warn(
      `⚠ IndexNow (${host}): ${modeLabel}. State wird unter ${stateFilePath} neu gesetzt, ohne alle ${allUrls.length} URLs auf einmal an IndexNow zu senden (für bewussten Vollversand --force-full nutzen).`,
    );
    if (dryRun) {
      console.log(`ℹ Dry-Run aktiv – keine State-Datei geschrieben und kein API-Aufruf ausgelöst.`);
      return;
    }
    await writeStateUrls(stateFilePath, host, plan.nextStateUrls);
    await setGithubOutput('state_changed', 'true');
    console.log(`✓ IndexNow-State neu initialisiert: ${stateFilePath} (${plan.nextStateUrls.length} URLs).`);
    await appendStepSummary(
      [
        `### IndexNow-Benachrichtigung (${host})`,
        `- **Modus:** ${modeLabel}`,
        `- **Safety-Cap:** ${maxUrlsPerRun} URLs/Deploy`,
        `- **Ergebnis:** Kein API-Aufruf – State-Datei neu befüllt (${plan.nextStateUrls.length} URLs).`,
      ].join('\n'),
    );
    return;
  }

  const batches = chunkUrls(urlsToSubmit);
  console.log(
    `ℹ IndexNow (${host}): ${urlsToSubmit.length} URLs [${modeLabel}] aus ${sitemapPath} (${batches.length} Batch${batches.length > 1 ? 'es' : ''}).`,
  );

  if (dryRun) {
    console.log(
      `ℹ Dry-Run aktiv${plan.deferredCount > 0 ? ` (${plan.deferredCount} URLs zurückgestellt)` : ''} – erster Payload-Auszug:`,
    );
    console.log(
      JSON.stringify(
        buildIndexNowPayload(urlsToSubmit.slice(0, 5), { host, key, keyLocation }),
        null,
        2,
      ),
    );
    return;
  }

  if (!skipVerify) {
    const verified = await verifyKeyLocationLive(keyLocation, key);
    if (!verified) {
      const msg = `IndexNow übersprungen: Key-Datei ${keyLocation} ist noch nicht live erreichbar.`;
      console.warn(`⚠ ${msg}`);
      await setGithubOutput('state_changed', 'false');
      await appendStepSummary(`### IndexNow (${host})\n- ⚠ ${msg}\n`);
      return;
    }
  }

  const results = [];
  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    const payload = buildIndexNowPayload(batch, { host, key, keyLocation });

    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'User-Agent': 'wcs-hannover-indexnow/1.0',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const responseText = (await res.text()).trim();
    if (!isIndexNowSuccessStatus(res.status)) {
      throw new Error(
        `IndexNow Batch ${i + 1}/${batches.length} fehlgeschlagen (HTTP ${res.status}): ${responseText || 'keine Antwort'}`,
      );
    }

    results.push(`Batch ${i + 1}: HTTP ${res.status} (${batch.length} URLs)`);
    console.log(`✓ IndexNow Batch ${i + 1}/${batches.length}: HTTP ${res.status} (${batch.length} URLs gemeldet).`);
  }

  if (plan.shouldSaveState && stateFilePath) {
    await writeStateUrls(stateFilePath, host, plan.nextStateUrls);
    await setGithubOutput('state_changed', 'true');
    console.log(`✓ IndexNow-State gespeichert: ${stateFilePath} (${plan.nextStateUrls.length} URLs).`);
  }

  await appendStepSummary(
    [
      `### IndexNow-Benachrichtigung (${host})`,
      `- **Endpoint:** \`${INDEXNOW_ENDPOINT}\` (Bing, DuckDuckGo, Ecosia, Yahoo, ChatGPT-Suche/Bing-Index, Yandex, Naver, Seznam, Yep)`,
      `- **Modus:** ${modeLabel}`,
      `- **Gemeldete URLs:** ${urlsToSubmit.length} von ${allUrls.length} (aus \`${sitemapPath}\`)${plan.deferredCount > 0 ? ` · ${plan.deferredCount} zurückgestellt` : ''}`,
      `- **Ergebnis:** ${results.join(', ')}`,
    ].join('\n'),
  );
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  main().catch(async (error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`✖ IndexNow-Fehler: ${message}`);
    await setGithubOutput('state_changed', 'false');
    await appendStepSummary(`### IndexNow-Benachrichtigung\n- ⚠ Fehler: ${message}\n`);
    process.exitCode = 1;
  });
}
