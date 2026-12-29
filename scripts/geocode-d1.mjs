#!/usr/bin/env node
/**
 * WCS Hannover & Sugar Push – Geokodierung fehlender Koordinaten & Distanzen in Cloudflare D1
 *
 * Prüft aktive Events in D1 (oder per Admin-API / lokaler JSON), ergänzt fehlende
 * `lat`/`lng`/`coord_source` sowie `distance_km` (Luftlinie ab Hannover):
 *   1. Vorhandene gültige `lat`/`lng` behalten, ggf. nur `distance_km` nachberechnen.
 *   2. Dauerhaften Cache `data/geocode-cache.json` prüfen (0 ms, keine API-Calls).
 *   3. Nominatim abfragen (User-Agent + 1,1 s Rate-Limit, max. `--max-calls` pro Lauf).
 *   4. Fallback auf kuratierte `CITY_COORDS` (`coord_source = 'city-fallback'`).
 *
 * Aufruf:
 *   node scripts/geocode-d1.mjs --max-calls 40
 *   node scripts/geocode-d1.mjs --all --via-admin-api
 *   node scripts/geocode-d1.mjs --input public/data/events.json --dry-run --max-calls 5
 *
 * Env-Vars (D1-Modus, Standard in GitHub Actions):
 *   CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID
 * Env-Vars (`--via-admin-api`-Modus):
 *   ADMIN_API_TOKEN (optional: ADMIN_API_BASE_URL, Default: https://sugarpush.dance)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildGeocodeCacheKey,
  buildNominatimQueries,
  computeHannoverDistanceKm,
  isValidCoordPair,
  needsGeocoding,
  resolveCityFallbackCoords,
  roundCoord,
} from '../src/lib/geocode.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_CACHE_PATH = path.join(ROOT_DIR, 'data', 'geocode-cache.json');
const NOMINATIM_USER_AGENT =
  'wcs-hannover.de / sugarpush.dance geocoder (https://www.wcs-hannover.de)';
const DEFAULT_DELAY_MS = 1100;
const DEFAULT_MAX_CALLS = 40;
const DEFAULT_ADMIN_BASE = 'https://sugarpush.dance';

function parseArgs(argv) {
  const args = {
    input: null,
    cachePath: DEFAULT_CACHE_PATH,
    statsOut: null,
    maxCalls: DEFAULT_MAX_CALLS,
    delayMs: DEFAULT_DELAY_MS,
    dryRun: false,
    viaAdminApi: false,
    retryNegative: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--input' && argv[i + 1]) {
      args.input = path.resolve(argv[++i]);
    } else if (token === '--cache' && argv[i + 1]) {
      args.cachePath = path.resolve(argv[++i]);
    } else if (token === '--stats-out' && argv[i + 1]) {
      args.statsOut = path.resolve(argv[++i]);
    } else if (token === '--max-calls' && argv[i + 1]) {
      const n = Number(argv[++i]);
      args.maxCalls = Number.isFinite(n) && n >= 0 ? Math.floor(n) : DEFAULT_MAX_CALLS;
    } else if (token === '--all') {
      args.maxCalls = Number.POSITIVE_INFINITY;
    } else if (token === '--delay-ms' && argv[i + 1]) {
      const n = Number(argv[++i]);
      args.delayMs = Number.isFinite(n) && n >= 1000 ? Math.floor(n) : DEFAULT_DELAY_MS;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    } else if (token === '--via-admin-api') {
      args.viaAdminApi = true;
    } else if (token === '--retry-negative') {
      args.retryNegative = true;
    }
  }
  return args;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

async function loadCache(cachePath) {
  try {
    const raw = await fs.readFile(cachePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (err) {
    if (err?.code === 'ENOENT') return {};
    throw err;
  }
}

async function saveCache(cachePath, cache) {
  const sorted = {};
  for (const key of Object.keys(cache).sort((a, b) => a.localeCompare(b))) {
    sorted[key] = cache[key];
  }
  await fs.mkdir(path.dirname(cachePath), { recursive: true });
  await fs.writeFile(cachePath, JSON.stringify(sorted, null, 2) + '\n', 'utf8');
}

async function executeD1Query({ accountId, databaseId, apiToken, sql, params = [] }) {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    const msg =
      payload?.errors?.map((e) => e.message).join('; ') || `Cloudflare D1 API HTTP ${response.status}`;
    throw new Error(msg);
  }
  return payload.result?.[0]?.results || [];
}

async function fetchEventsFromD1(env) {
  const rows = await executeD1Query({
    ...env,
    sql: `SELECT id, status, region, region_label, ort, country_code, lat, lng, coord_source, distance_km
          FROM events
          WHERE status = 'aktiv'
            AND (lat IS NULL OR lng IS NULL OR (lat = 0 AND lng = 0) OR distance_km IS NULL OR distance_km < 0)
          ORDER BY datum ASC, id ASC;`,
  });
  return rows.map((r) => ({
    id: r.id,
    status: r.status,
    region: r.region || '',
    regionLabel: r.region_label || '',
    ort: r.ort || '',
    countryCode: r.country_code || '',
    lat: r.lat === null || r.lat === undefined ? null : Number(r.lat),
    lng: r.lng === null || r.lng === undefined ? null : Number(r.lng),
    coordSource: r.coord_source || '',
    distanceKm: r.distance_km === null || r.distance_km === undefined ? null : Number(r.distance_km),
  }));
}

async function updateEventInD1(env, id, { lat, lng, coordSource, distanceKm }) {
  await executeD1Query({
    ...env,
    sql: `UPDATE events
          SET lat = ?, lng = ?, coord_source = ?, distance_km = ?
          WHERE id = ?;`,
    params: [lat, lng, coordSource, distanceKm, id],
  });
}

async function fetchEventsFromAdminApi(baseUrl, token) {
  const events = [];
  const limit = 200;
  let offset = 0;
  while (true) {
    const url = `${baseUrl}/api/admin/events?status=aktiv&skipCount=1&limit=${limit}&offset=${offset}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || `Admin API GET HTTP ${res.status}`);
    }
    const batch = Array.isArray(data.events) ? data.events : [];
    events.push(...batch);
    if (batch.length < limit || (typeof data.total === 'number' && events.length >= data.total)) {
      break;
    }
    offset += batch.length;
  }
  return events;
}

async function startAdminRun(baseUrl, token) {
  try {
    const res = await fetch(`${baseUrl}/api/admin/runs`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ source: 'qa_enrichment' }),
    });
    const data = await res.json().catch(() => null);
    return res.ok && data?.ok && data?.runId ? data.runId : null;
  } catch {
    return null;
  }
}

async function finishAdminRun(baseUrl, token, runId, summary, status = 'ok') {
  if (!runId) return;
  try {
    await fetch(`${baseUrl}/api/admin/runs/${encodeURIComponent(runId)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status, summary }),
    });
  } catch {
    // Run-Log-Abschluss ist best effort
  }
}

async function updateEventViaAdminApi(baseUrl, token, runId, existingEvent, patch) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
  if (runId) headers['X-Run-Id'] = runId;
  const body = {
    ...existingEvent,
    lat: patch.lat,
    lng: patch.lng,
    coordSource: patch.coordSource,
    distanceKm: patch.distanceKm,
  };
  const res = await fetch(`${baseUrl}/api/admin/events`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Admin API PUT HTTP ${res.status} for ${existingEvent.id}`);
  }
}

let lastNominatimAt = 0;

async function queryNominatim(query, delayMs, countryCode = '') {
  const now = Date.now();
  const wait = lastNominatimAt + delayMs - now;
  if (lastNominatimAt > 0 && wait > 0) {
    await sleep(wait);
  }
  lastNominatimAt = Date.now();

  const cc = String(countryCode || '').trim().toLowerCase();
  const ccParam = /^[a-z]{2}$/.test(cc) ? `&countrycodes=${encodeURIComponent(cc)}` : '';
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1${ccParam}&q=${encodeURIComponent(
    query,
  )}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': NOMINATIM_USER_AGENT,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`Nominatim HTTP ${res.status} für "${query}"`);
  }
  const results = await res.json();
  if (!Array.isArray(results) || results.length === 0) return null;
  const lat = Number.parseFloat(results[0].lat);
  const lng = Number.parseFloat(results[0].lon);
  if (!isValidCoordPair(lat, lng)) return null;
  return { lat: roundCoord(lat), lng: roundCoord(lng) };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const d1Env = {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID || '',
    apiToken: process.env.CLOUDFLARE_API_TOKEN || '',
    databaseId: process.env.CLOUDFLARE_D1_DATABASE_ID || '',
  };
  const adminToken = process.env.ADMIN_API_TOKEN || '';
  const adminBaseUrl = (process.env.ADMIN_API_BASE_URL || DEFAULT_ADMIN_BASE).replace(/\/+$/, '');

  let mode = 'd1';
  let events = [];

  if (args.input) {
    mode = 'input';
    const raw = JSON.parse(await fs.readFile(args.input, 'utf8'));
    events = Array.isArray(raw?.events) ? raw.events : Array.isArray(raw) ? raw : [];
    console.log(`ℹ Input-Modus: ${events.length} Events aus ${path.relative(ROOT_DIR, args.input)}`);
  } else if (args.viaAdminApi) {
    mode = 'admin-api';
    if (!adminToken) {
      throw new Error('ADMIN_API_TOKEN fehlt für --via-admin-api.');
    }
    events = await fetchEventsFromAdminApi(adminBaseUrl, adminToken);
    console.log(`✓ ${events.length} aktive Events über Admin-API geladen.`);
  } else {
    if (!d1Env.accountId || !d1Env.apiToken || !d1Env.databaseId) {
      throw new Error(
        'CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN oder CLOUDFLARE_D1_DATABASE_ID fehlt.',
      );
    }
    events = await fetchEventsFromD1(d1Env);
    console.log(`✓ ${events.length} aktive Events aus Cloudflare D1 geladen.`);
  }

  const candidates = events.filter((ev) => needsGeocoding(ev));
  console.log(`→ ${candidates.length} Events benötigen Koordinaten oder Distanzberechnung.`);

  const cache = await loadCache(args.cachePath);
  let cacheDirty = false;
  let nominatimCalls = 0;
  let nominatimSinceSave = 0;
  let updated = 0;
  let distanceOnly = 0;
  let cacheHits = 0;
  let cityFallbacks = 0;
  let failed = 0;
  let skippedByLimit = 0;

  let runId = null;
  if (mode === 'admin-api' && !args.dryRun && candidates.length > 0) {
    runId = await startAdminRun(adminBaseUrl, adminToken);
  }

  const persistUpdate = async (ev, patch) => {
    if (args.dryRun || mode === 'input') {
      console.log(
        `  [dry-run] ${ev.id}: lat=${patch.lat}, lng=${patch.lng}, dist=${patch.distanceKm} km (${patch.coordSource})`,
      );
      return;
    }
    if (mode === 'admin-api') {
      await updateEventViaAdminApi(adminBaseUrl, adminToken, runId, ev, patch);
    } else {
      await updateEventInD1(d1Env, ev.id, patch);
    }
  };

  for (const ev of candidates) {
    // Fall 1: Koordinaten bereits vorhanden, nur distanceKm fehlt
    if (isValidCoordPair(ev.lat, ev.lng)) {
      const patch = {
        lat: roundCoord(ev.lat),
        lng: roundCoord(ev.lng),
        coordSource: ev.coordSource || 'existing',
        distanceKm: computeHannoverDistanceKm(ev.lat, ev.lng),
      };
      await persistUpdate(ev, patch);
      distanceOnly += 1;
      updated += 1;
      continue;
    }

    const cacheKey = buildGeocodeCacheKey(ev.region, ev.ort);
    const cached = cache[cacheKey];
    let resolved = null;

    if (cached && isValidCoordPair(cached.lat, cached.lng)) {
      resolved = {
        lat: roundCoord(cached.lat),
        lng: roundCoord(cached.lng),
        coordSource: 'nominatim',
        distanceKm: computeHannoverDistanceKm(cached.lat, cached.lng),
      };
      cacheHits += 1;
    } else if (!cached || args.retryNegative) {
      if (nominatimCalls >= args.maxCalls) {
        skippedByLimit += 1;
        continue;
      }

      const queries = buildNominatimQueries(ev);
      let found = null;
      let usedQuery = queries[0] || '';
      let hadNetworkError = false;

      for (const query of queries) {
        if (nominatimCalls >= args.maxCalls) {
          skippedByLimit += 1;
          break;
        }
        usedQuery = query;
        nominatimCalls += 1;
        nominatimSinceSave += 1;
        try {
          const hit = await queryNominatim(query, args.delayMs, ev.countryCode);
          if (hit) {
            found = hit;
            break;
          }
        } catch (err) {
          hadNetworkError = true;
          console.warn(`  ⚠ Nominatim-Fehler für ${ev.id} ("${query}"): ${err.message}`);
          break;
        }
      }

      if (found) {
        cache[cacheKey] = {
          lat: found.lat,
          lng: found.lng,
          query: usedQuery,
          updatedAt: todayIso(),
        };
        cacheDirty = true;
        resolved = {
          lat: found.lat,
          lng: found.lng,
          coordSource: 'nominatim',
          distanceKm: computeHannoverDistanceKm(found.lat, found.lng),
        };
      } else if (!hadNetworkError && nominatimCalls < args.maxCalls) {
        cache[cacheKey] = {
          lat: null,
          lng: null,
          query: usedQuery,
          updatedAt: todayIso(),
        };
        cacheDirty = true;
      }

      if (cacheDirty && !args.dryRun && nominatimSinceSave >= 20) {
        await saveCache(args.cachePath, cache);
        nominatimSinceSave = 0;
        cacheDirty = false;
      }
    }

    // Fallback: kuratierte CITY_COORDS
    if (!resolved) {
      const cityFallback = resolveCityFallbackCoords(ev);
      if (cityFallback) {
        resolved = cityFallback;
        cityFallbacks += 1;
      }
    }

    if (resolved) {
      await persistUpdate(ev, resolved);
      updated += 1;
      if (!args.dryRun) {
        console.log(
          `  ✓ ${ev.id}: ${resolved.lat}, ${resolved.lng} (~${resolved.distanceKm} km, ${resolved.coordSource})`,
        );
      }
    } else {
      failed += 1;
      console.warn(`  ✗ ${ev.id}: keine Koordinaten gefunden (region="${ev.region}", ort="${ev.ort}")`);
    }
  }

  if (cacheDirty && !args.dryRun) {
    await saveCache(args.cachePath, cache);
  }

  const summary =
    `Geocoding: ${updated} aktualisiert (${distanceOnly} nur Distanz, ${cacheHits} Cache, ${nominatimCalls} Nominatim-Calls, ${cityFallbacks} City-Fallback, ${failed} offen, ${skippedByLimit} durch Limit verschoben)`;
  console.log(`→ ${summary}`);

  if (mode === 'admin-api' && runId) {
    await finishAdminRun(adminBaseUrl, adminToken, runId, summary, failed > 0 && updated === 0 ? 'fehler' : 'ok');
  }

  if (args.statsOut) {
    await fs.mkdir(path.dirname(args.statsOut), { recursive: true });
    await fs.writeFile(
      args.statsOut,
      JSON.stringify(
        {
          totalCandidates: candidates.length,
          updated,
          distanceOnly,
          cacheHits,
          nominatimCalls,
          cityFallbacks,
          failed,
          skippedByLimit,
        },
        null,
        2,
      ) + '\n',
      'utf8',
    );
  }
}

main().catch((err) => {
  console.error('✗ Geocoding fehlgeschlagen:', err);
  process.exit(1);
});
