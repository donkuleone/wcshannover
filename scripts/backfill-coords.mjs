#!/usr/bin/env node
/**
 * Holt fehlende Koordinaten (`lat`/`lng`, Spalten T/U) für aktive Events in D1
 * schonend über das API-Key-freie Nominatim-Geocoding (max. 1 Request / 1,1 s) nach
 * und schreibt sie über die Cloudflare D1 Admin-API zurück.
 *
 * Nutzung:
 *   node scripts/backfill-coords.mjs --dry-run
 *   ADMIN_API_TOKEN=... node scripts/backfill-coords.mjs
 *
 * PowerShell:
 *   $env:ADMIN_API_TOKEN = "..."
 *   node scripts/backfill-coords.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

const API_BASE = 'https://sugarpush.dance/api/admin';
const DRY_RUN = process.argv.includes('--dry-run');
const USER_AGENT = 'WCS-Hannover-SugarPush-Geocoder/1.0 (https://sugarpush.dance/)';
const SLEEP_MS = 1150;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function buildQueryCandidates(ev) {
  const candidates = [];
  const ort = String(ev.ort || '').trim();
  const label = String(ev.regionLabel || '')
    .replace(/·\s*~?\s*[\d.,]+\s*km/gi, '')
    .replace(/\([A-Z]{2}\)/g, '')
    .trim();
  const cc = String(ev.countryCode || '').trim().toUpperCase();

  if (ort) {
    candidates.push(ort);
    // Häufig scheitert Nominatim an vorangestellten Venue-/Saalnamen -> ab erstem Komma versuchen
    const parts = ort.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      candidates.push(parts.slice(1).join(', '));
    }
    if (parts.length >= 3) {
      candidates.push(parts.slice(2).join(', '));
    }
  }
  if (label) {
    candidates.push(cc ? `${label}, ${cc}` : label);
  }
  return [...new Set(candidates.filter(Boolean))];
}

async function geocodeNominatim(query) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const lat = Number(rows[0].lat);
  const lng = Number(rows[0].lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    lat: Math.round(lat * 100000) / 100000,
    lng: Math.round(lng * 100000) / 100000,
    displayName: rows[0].display_name,
  };
}

async function geocodeEvent(ev, cache) {
  for (const query of buildQueryCandidates(ev)) {
    const key = query.toLowerCase();
    if (cache.has(key)) {
      const hit = cache.get(key);
      if (hit) return { ...hit, query };
      continue;
    }
    await sleep(SLEEP_MS);
    const result = await geocodeNominatim(query);
    cache.set(key, result);
    if (result) return { ...result, query };
  }
  return null;
}

async function main() {
  if (DRY_RUN) {
    const localPath = path.resolve(process.cwd(), 'public/data/events.json');
    const data = JSON.parse(fs.readFileSync(localPath, 'utf8'));
    const missing = (data.events || []).filter(
      (e) =>
        ['aktiv', 'manuell'].includes(String(e.status || '').toLowerCase()) &&
        (e.lat === null || e.lat === undefined || e.lng === null || e.lng === undefined),
    );
    console.log(`Dry-run: ${missing.length} aktive Events ohne lat/lng in events.json`);
    for (const ev of missing.slice(0, 10)) {
      console.log(`- ${ev.id} | ${ev.countryCode || '??'} | ${ev.ort || ev.regionLabel}`);
    }
    if (missing.length > 10) console.log(`... (+${missing.length - 10} weitere)`);
    return;
  }

  const token = process.env.ADMIN_API_TOKEN;
  if (!token) {
    console.error('Fehler: ADMIN_API_TOKEN ist nicht gesetzt.');
    console.error('PowerShell: $env:ADMIN_API_TOKEN = "..."; node scripts/backfill-coords.mjs');
    process.exit(1);
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  let runId = null;
  try {
    const runRes = await fetch(`${API_BASE}/runs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ source: 'qa_enrichment' }),
    });
    if (runRes.ok) {
      const runData = await runRes.json();
      runId = runData.runId || runData.id || null;
      console.log(`Run-Analytics gestartet: ${runId}`);
    }
  } catch (err) {
    console.warn('Hinweis: Run-Start fehlgeschlagen:', err.message);
  }

  const allEvents = [];
  let offset = 0;
  const limit = 500;
  while (true) {
    const res = await fetch(`${API_BASE}/events?limit=${limit}&offset=${offset}`, { headers });
    if (!res.ok) throw new Error(`GET /api/admin/events fehlgeschlagen: HTTP ${res.status}`);
    const page = (await res.json()).events || [];
    allEvents.push(...page);
    if (page.length < limit) break;
    offset += limit;
  }

  const missing = allEvents.filter(
    (e) =>
      ['aktiv', 'manuell'].includes(String(e.status || '').toLowerCase()) &&
      (e.lat === null || e.lat === undefined || e.lng === null || e.lng === undefined),
  );
  console.log(`D1-Events geladen: ${allEvents.length} | Ohne Koordinaten: ${missing.length}`);

  const cache = new Map();
  let updated = 0;
  let failed = 0;

  for (const ev of missing) {
    const geo = await geocodeEvent(ev, cache);
    if (!geo) {
      console.warn(`✗ Kein Treffer: ${ev.id} (${ev.ort || ev.regionLabel})`);
      failed++;
      continue;
    }

    const reqHeaders = runId ? { ...headers, 'X-Run-Id': String(runId) } : headers;
    const putRes = await fetch(`${API_BASE}/events`, {
      method: 'PUT',
      headers: reqHeaders,
      body: JSON.stringify({ ...ev, lat: geo.lat, lng: geo.lng }),
    });
    if (!putRes.ok) {
      console.error(`✗ PUT Fehler bei ${ev.id}: HTTP ${putRes.status}`);
      failed++;
      continue;
    }
    console.log(`✓ ${ev.id} -> ${geo.lat}, ${geo.lng} (${geo.query})`);
    updated++;
  }

  if (runId) {
    await fetch(`${API_BASE}/runs/${encodeURIComponent(runId)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        status: 'ok',
        summary: `Koordinaten-Backfill: ${updated} aktualisiert, ${failed} ohne Treffer.`,
      }),
    });
  }

  console.log(`\nFertig: ${updated} aktualisiert, ${failed} ohne Treffer.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
