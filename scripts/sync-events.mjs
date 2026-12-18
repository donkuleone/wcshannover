#!/usr/bin/env node
/**
 * WCS Hannover v2 – Daten-Sync- & Geocoding-Pipeline
 *
 * Lädt Veranstaltungszeilen aus Google Apps Script (oder einer lokalen JSON/CSV-Datei),
 * wendet alle Filter- & Normalisierungsregeln an, geocodet neue Adressen EINMALIG
 * über Nominatim (1,1 s Rate-Limit) in data/geocode-cache.json und schreibt die
 * fertig aufbereitete public/data/events.json.
 *
 * Aufruf:
 *   node scripts/sync-events.mjs
 *   node scripts/sync-events.mjs --input /pfad/staging_rows.json
 *   node scripts/sync-events.mjs --no-geocode
 *   node scripts/sync-events.mjs --dry-run
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CITY_COORDS,
  HANNOVER_COORDS,
  calculateHaversineKm,
  formatCityDisplayName,
  getAddressLookupKey,
  isCoordPlausibleForRegion,
} from '../src/lib/geo.ts';
import { getTodayIso, parseRowsToEvents } from '../src/lib/events.ts';
import {
  diffEvents,
  formatCommitMessage,
  formatMarkdownSummary,
  formatOneLineSummary,
  formatPlainTextReport,
} from '../src/lib/diff.ts';
import { buildSitemapXml } from '../src/lib/seo.ts';
import { computeDatasetStats } from '../src/lib/stats.ts';
import {
  buildStatsHistorySnapshot,
  upsertStatsHistorySnapshot,
} from '../src/lib/statsHistory.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_CACHE_PATH = path.join(ROOT_DIR, 'data', 'geocode-cache.json');
const DEFAULT_OUTPUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');
const DEFAULT_HISTORY_PATH = path.join(ROOT_DIR, 'public', 'data', 'stats-history.json');

const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbydXDLN5lzdJGtC9PARLYXIBQxnrPwWcIrkj4caauq8JKeaV2DmIJYcVH_F5yWmVEA6/exec';

const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_USER_AGENT = 'wcs-hannover-sync/2.0 (https://www.wcs-hannover.de/)';
const NOMINATIM_DELAY_MS = 1150;

function resolveSyncSource() {
  const eventName = String(process.env.GITHUB_EVENT_NAME || '').trim();
  if (eventName === 'schedule') return 'GitHub-Sync (4h-Cron)';
  if (eventName === 'repository_dispatch') return 'GitHub-Sync (Sheet-Menü)';
  if (eventName === 'workflow_dispatch') return 'GitHub-Sync (Manuell/Automation)';
  if (eventName) return `GitHub-Sync (${eventName})`;
  return 'Lokal';
}

function resolveRunUrl() {
  const server = String(process.env.GITHUB_SERVER_URL || '').trim();
  const repo = String(process.env.GITHUB_REPOSITORY || '').trim();
  const runId = String(process.env.GITHUB_RUN_ID || '').trim();
  if (server && repo && runId) {
    return `${server}/${repo}/actions/runs/${runId}`;
  }
  return '';
}

function parseArgs(argv) {
  const args = {
    input: null,
    url: process.env.EVENTS_SOURCE_URL || DEFAULT_APPS_SCRIPT_URL,
    cachePath: DEFAULT_CACHE_PATH,
    outputPath: DEFAULT_OUTPUT_PATH,
    reportOut: process.env.SYNC_REPORT_PATH || null,
    commitMsgOut: process.env.SYNC_COMMIT_MSG_PATH || null,
    noGeocode: false,
    dryRun: false,
    maxNewGeocodes: 40,
  };

  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--input' && argv[i + 1]) {
      args.input = path.resolve(argv[++i]);
    } else if (flag === '--url' && argv[i + 1]) {
      args.url = argv[++i];
    } else if (flag === '--output' && argv[i + 1]) {
      args.outputPath = path.resolve(argv[++i]);
    } else if (flag === '--cache' && argv[i + 1]) {
      args.cachePath = path.resolve(argv[++i]);
    } else if (flag === '--report-out' && argv[i + 1]) {
      args.reportOut = path.resolve(argv[++i]);
    } else if (flag === '--commit-msg-out' && argv[i + 1]) {
      args.commitMsgOut = path.resolve(argv[++i]);
    } else if (flag === '--no-geocode') {
      args.noGeocode = true;
    } else if (flag === '--dry-run') {
      args.dryRun = true;
    } else if (flag === '--max-geocodes' && argv[i + 1]) {
      args.maxNewGeocodes = Math.max(0, parseInt(argv[++i], 10) || 0);
    }
  }
  return args;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readJsonIfExists(filePath, fallback) {
  try {
    const content = await fs.readFile(filePath, 'utf8');
    return JSON.parse(content);
  } catch {
    return fallback;
  }
}

async function fetchRawRows(args) {
  if (args.input) {
    const rawText = await fs.readFile(args.input, 'utf8');
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.rows)) return parsed.rows;
    if (parsed && Array.isArray(parsed.values)) return parsed.values;
    throw new Error(`Unerwartetes JSON-Format in ${args.input}`);
  }

  console.log(`→ Lade Events aus Apps Script API ...`);
  const res = await fetch(args.url, {
    headers: { Accept: 'application/json' },
    redirect: 'follow',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} beim Abruf von ${args.url}`);
  }
  const json = await res.json();
  if (!json || !Array.isArray(json.rows)) {
    throw new Error('Apps Script Antwort enthält kein rows-Array.');
  }
  return json.rows;
}

function buildNominatimQuery(ev) {
  const rawOrt = String(ev.ort || '').trim();
  const cityName = formatCityDisplayName(ev.region, ev.regionLabel);
  if (!rawOrt) return cityName;

  // Klammerzusätze wie "(Am Alten Flughafen, Hofeingang...)" oder "(Nordstadt)" entfernen
  const withoutParens = rawOrt.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

  // Falls mehrere kommagetrennte Teile vorhanden sind (z. B. "TanzCentrum Kressler, Havelser Straße 3, 30823 Garbsen"),
  // den vorangestellten Veranstaltungsnamen abschneiden und ab Straße + Hausnummer suchen
  const parts = withoutParens
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  let cleaned = withoutParens;
  if (parts.length >= 2) {
    const streetIdx = parts.findIndex((part) => /\d/.test(part) && !/^(\d+\.\s*og|\d+\.\s*etage|saal\s*\d+)/i.test(part));
    if (streetIdx > 0) {
      cleaned = parts.slice(streetIdx).join(', ');
    }
  }

  // Hausnummern-Bereiche (z. B. "26–27" oder "63/64") für Nominatim auf erste Nummer vereinfachen
  cleaned = cleaned.replace(/(\d+)\s*[–\-/]\s*\d+/g, '$1').replace(/\s+,/g, ',').trim();

  // Falls Stadt noch nicht enthalten ist (und keine 5-stellige PLZ mit Stadt), Stadt ergänzen
  const hasPlzAndCity = /\b\d{5}\s+[A-Za-zÄÖÜäöüß]/.test(cleaned);
  if (!hasPlzAndCity && !cleaned.toLowerCase().includes(cityName.toLowerCase())) {
    return `${cleaned}, ${cityName}`;
  }
  return cleaned;
}

async function geocodeAddress(query, countryCode) {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    limit: '1',
    addressdetails: '0',
  });
  if (countryCode && /^[A-Z]{2}$/.test(countryCode) && countryCode !== 'EU') {
    params.set('countrycodes', countryCode.toLowerCase());
  }

  const res = await fetch(`${NOMINATIM_ENDPOINT}?${params.toString()}`, {
    headers: {
      'User-Agent': NOMINATIM_USER_AGENT,
      'Accept-Language': 'de,en',
    },
  });
  if (!res.ok) {
    console.warn(`  ⚠ Nominatim HTTP ${res.status} für "${query}" (wird nicht als Miss gecacht)`);
    return { status: 'error' };
  }
  const results = await res.json();
  if (!Array.isArray(results) || results.length === 0) return { status: 'miss' };

  const lat = Number(results[0].lat);
  const lng = Number(results[0].lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { status: 'miss' };
  return { status: 'hit', lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

async function enrichEventsWithCoords(events, cache, options) {
  let cacheChanged = false;
  let nominatimCalls = 0;

  for (const ev of events) {
    // 1. Explizite Koordinaten aus dem Google Sheet (Phase 3 Spalten T/U) haben Vorrang,
    //    sofern sie plausibel zur angegebenen Stadt passen (Schutz vor Spaltenversatz)
    if (ev.lat !== null && ev.lng !== null) {
      if (isCoordPlausibleForRegion([ev.lat, ev.lng], ev.region)) {
        ev.coordSource = 'sheet';
        if (ev.distanceKm === null) {
          ev.distanceKm = calculateHaversineKm(HANNOVER_COORDS, [ev.lat, ev.lng]);
        }
        continue;
      }
      console.warn(
        `  ⚠ Ignoriere unplausible Sheet-Koordinaten (${ev.lat}, ${ev.lng}) für "${ev.titel}" (${ev.region})`,
      );
      ev.lat = null;
      ev.lng = null;
    }

    // 2. Exakte Adresse über dauerhaften Geocode-Cache (oder einmalig Nominatim)
    const lookupKey = getAddressLookupKey(ev.ort, ev.region);
    if (lookupKey) {
      if (
        cache[lookupKey] &&
        Number.isFinite(cache[lookupKey].lat) &&
        Number.isFinite(cache[lookupKey].lng) &&
        isCoordPlausibleForRegion([cache[lookupKey].lat, cache[lookupKey].lng], ev.region)
      ) {
        ev.lat = cache[lookupKey].lat;
        ev.lng = cache[lookupKey].lng;
        ev.coordSource = 'nominatim';
        if (ev.distanceKm === null) {
          ev.distanceKm = calculateHaversineKm(HANNOVER_COORDS, [ev.lat, ev.lng]);
        }
        continue;
      }

      if (!options.noGeocode && nominatimCalls < options.maxNewGeocodes && !(lookupKey in cache)) {
        if (nominatimCalls > 0) {
          await sleep(NOMINATIM_DELAY_MS);
        }
        const query = buildNominatimQuery(ev);
        nominatimCalls += 1;
        console.log(`  ⌖ Nominatim [${nominatimCalls}]: ${query}`);
        try {
          const result = await geocodeAddress(query, ev.countryCode);
          if (result.status === 'hit' && isCoordPlausibleForRegion([result.lat, result.lng], ev.region)) {
            cache[lookupKey] = {
              lat: result.lat,
              lng: result.lng,
              query,
              updatedAt: new Date().toISOString().slice(0, 10),
            };
            ev.lat = result.lat;
            ev.lng = result.lng;
            ev.coordSource = 'nominatim';
            if (ev.distanceKm === null) {
              ev.distanceKm = calculateHaversineKm(HANNOVER_COORDS, [ev.lat, ev.lng]);
            }
            cacheChanged = true;
            continue;
          } else if (result.status === 'hit' || result.status === 'miss') {
            if (result.status === 'hit') {
              console.warn(
                `  ⚠ Nominatim-Treffer (${result.lat}, ${result.lng}) unplausibel für "${query}" (${ev.region}) – verwende Stadt-Fallback`,
              );
            }
            // Echten Miss / unplausiblen Treffer merken, damit er nicht alle 4 h erneut angefragt wird (HTTP-Fehler werden NICHT gecacht)
            cache[lookupKey] = {
              lat: null,
              lng: null,
              query,
              updatedAt: new Date().toISOString().slice(0, 10),
            };
            cacheChanged = true;
          }
        } catch (err) {
          console.warn(`  ⚠ Nominatim Fehler für "${query}": ${err.message}`);
        }
      }
    }

    // 3. Kuratierter Stadt-Fallback aus CITY_COORDS (103 Sofort-Städte)
    const fallback = CITY_COORDS[ev.region];
    if (fallback) {
      ev.lat = fallback[0];
      ev.lng = fallback[1];
      ev.coordSource = 'city-fallback';
      if (ev.distanceKm === null) {
        ev.distanceKm = calculateHaversineKm(HANNOVER_COORDS, fallback);
      }
    }
  }

  return { cacheChanged, nominatimCalls };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const todayIso = getTodayIso();
  const timestampIso = new Date().toISOString();

  const previousPayload = await readJsonIfExists(args.outputPath, null);
  const previousEvents = Array.isArray(previousPayload?.events) ? previousPayload.events : [];

  const rawRows = await fetchRawRows(args);
  const events = parseRowsToEvents(rawRows, { todayIso });

  const geocodeCache = await readJsonIfExists(args.cachePath, {});
  const { cacheChanged, nominatimCalls } = await enrichEventsWithCoords(events, geocodeCache, {
    noGeocode: args.noGeocode,
    maxNewGeocodes: args.maxNewGeocodes,
  });

  const regionalCount = events.filter((ev) => !ev.wsdc).length;
  const wsdcCount = events.filter((ev) => ev.wsdc).length;
  const proCount = events.filter((ev) => !ev.wsdc && ev.pro).length;

  const diff = diffEvents(previousEvents, events, todayIso);
  const eventsSerializedChanged =
    !previousPayload ||
    previousPayload.schemaVersion !== 2 ||
    JSON.stringify(previousEvents) !== JSON.stringify(events);

  const meta = {
    timestampIso,
    todayIso,
    source: resolveSyncSource(),
    totalCount: events.length,
    regionalCount,
    wsdcCount,
    nominatimCalls,
    runUrl: resolveRunUrl(),
  };

  const oneLineSummary = formatOneLineSummary(diff, meta);
  const commitMessage = formatCommitMessage(diff, meta);
  const markdownSummary = formatMarkdownSummary(diff, meta);
  const plainTextReport = formatPlainTextReport(diff, meta);

  const report = {
    status: diff.hasChanges ? 'ok' : 'keine_aenderungen',
    hasChanges: diff.hasChanges,
    eventsSerializedChanged,
    cacheChanged,
    source: meta.source,
    timestampIso,
    todayIso,
    runUrl: meta.runUrl,
    counts: {
      total: events.length,
      regional: regionalCount,
      wsdc: wsdcCount,
      pro: proCount,
      added: diff.added.length,
      updated: diff.updated.length,
      removed: diff.removed.length,
      removedExpired: diff.removedExpired.length,
      removedOther: diff.removedOther.length,
      nominatimCalls,
    },
    oneLineSummary,
    commitMessage,
    markdownSummary,
    plainTextReport,
  };

  console.log(
    `✓ Sync fertig: ${events.length} aktive Termine (${regionalCount} regional, ${wsdcCount} WSDC, ${proCount} Pro-Events) · ${nominatimCalls} neue Nominatim-Abfragen`,
  );
  console.log(`→ Diff: ${oneLineSummary}`);

  if (args.reportOut) {
    await fs.mkdir(path.dirname(args.reportOut), { recursive: true });
    await fs.writeFile(args.reportOut, JSON.stringify(report, null, 2) + '\n', 'utf8');
  }

  if (args.commitMsgOut) {
    await fs.mkdir(path.dirname(args.commitMsgOut), { recursive: true });
    await fs.writeFile(args.commitMsgOut, commitMessage, 'utf8');
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, `${markdownSummary}\n`, 'utf8');
  }

  if (args.dryRun) {
    console.log('ℹ Dry-Run aktiv – keine Dateien geschrieben.');
    return;
  }

  if (eventsSerializedChanged) {
    const payload = {
      schemaVersion: 2,
      generatedAt: timestampIso,
      todayIso,
      count: events.length,
      regionalCount,
      wsdcCount,
      proCount,
      events,
    };
    await fs.mkdir(path.dirname(args.outputPath), { recursive: true });
    await fs.writeFile(args.outputPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    console.log(`→ Geschrieben: ${path.relative(ROOT_DIR, args.outputPath)}`);

    const sitemapPath = path.join(ROOT_DIR, 'public', 'sitemap.xml');
    try {
      const sitemapPrev = await fs.readFile(sitemapPath, 'utf8').catch(() => '');
      const updatedSitemap = buildSitemapXml(events, todayIso);
      if (updatedSitemap !== sitemapPrev) {
        await fs.writeFile(sitemapPath, updatedSitemap, 'utf8');
        console.log(`→ Sitemap aktualisiert: public/sitemap.xml (lastmod=${todayIso})`);
      }
    } catch {
      /* sitemap.xml optional */
    }
  } else {
    console.log(`→ Unverändert: ${path.relative(ROOT_DIR, args.outputPath)} (keine Änderungen)`);
  }

  // Täglichen Statistik-Snapshot in public/data/stats-history.json fortschreiben (nur bei Standard-Output)
  if (path.resolve(args.outputPath) === path.resolve(DEFAULT_OUTPUT_PATH)) {
    try {
      const existingHistoryRaw = await fs.readFile(DEFAULT_HISTORY_PATH, 'utf8').catch(() => '');
      const existingHistory = existingHistoryRaw ? JSON.parse(existingHistoryRaw) : null;
      const stats = computeDatasetStats(events, { generatedAt: timestampIso, todayIso });
      const snapshot = buildStatsHistorySnapshot(stats, todayIso);
      const { payload: nextHistory, changed: historyChanged } = upsertStatsHistorySnapshot(
        existingHistory,
        snapshot,
        timestampIso,
      );
      if (historyChanged || !existingHistoryRaw) {
        await fs.mkdir(path.dirname(DEFAULT_HISTORY_PATH), { recursive: true });
        await fs.writeFile(
          DEFAULT_HISTORY_PATH,
          JSON.stringify(nextHistory, null, 2) + '\n',
          'utf8',
        );
        console.log(
          `→ Statistik-Historie aktualisiert: ${path.relative(ROOT_DIR, DEFAULT_HISTORY_PATH)} (${nextHistory.snapshots.length} Tage)`,
        );
      }
    } catch (err) {
      console.warn(
        '⚠ Konnte stats-history.json nicht aktualisieren:',
        err instanceof Error ? err.message : err,
      );
    }
  }

  if (cacheChanged || !(await fs.stat(args.cachePath).catch(() => null))) {
    const sortedCache = Object.fromEntries(
      Object.keys(geocodeCache)
        .sort()
        .map((k) => [k, geocodeCache[k]]),
    );
    await fs.mkdir(path.dirname(args.cachePath), { recursive: true });
    await fs.writeFile(args.cachePath, JSON.stringify(sortedCache, null, 2) + '\n', 'utf8');
    console.log(
      `→ Cache aktualisiert: ${path.relative(ROOT_DIR, args.cachePath)} (${Object.keys(sortedCache).length} Einträge)`,
    );
  }
}

main().catch((err) => {
  console.error('✗ Sync fehlgeschlagen:', err);
  process.exit(1);
});
