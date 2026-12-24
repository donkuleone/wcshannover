#!/usr/bin/env node
/**
 * Vergleicht aktive WSDC-Events aus der offiziellen Registry-API
 * (https://points.worldsdc.com/api/events) mit public/data/events.json.
 *
 * Aufruf:
 *   node scripts/diff-wsdc-events.mjs
 *   node scripts/diff-wsdc-events.mjs --scope=eu
 *   node scripts/diff-wsdc-events.mjs --scope=global
 *   node scripts/diff-wsdc-events.mjs --scope=all --json
 *   node scripts/diff-wsdc-events.mjs --fast   # nur die letzten 10 API-Seiten prüfen (Standard: alle)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EVENTS_PATH = path.join(ROOT, 'public', 'data', 'events.json');
const WSDC_API = 'https://points.worldsdc.com/api/events';

/** Exakt dieselbe Europa-Liste wie in prompts/update_wsdc_global.txt / update_wsdc_pro.txt. */
const EU_COUNTRY_CODES = new Set([
  'DE', 'AT', 'CH', 'FR', 'GB', 'NL', 'BE', 'PL', 'CZ', 'HU',
  'SE', 'NO', 'FI', 'DK', 'IE', 'ES', 'PT', 'IT', 'SI', 'BG',
  'RO', 'GR', 'HR', 'EE', 'LV', 'LT', 'LU', 'SK', 'IS', 'UA',
]);

const COUNTRY_NAME_TO_ISO = {
  'germany': 'DE',
  'deutschland': 'DE',
  'austria': 'AT',
  'switzerland': 'CH',
  'france': 'FR',
  'united kingdom': 'GB',
  'uk': 'GB',
  'england': 'GB',
  'scotland': 'GB',
  'wales': 'GB',
  'northern ireland': 'GB',
  'netherlands': 'NL',
  'the netherlands': 'NL',
  'belgium': 'BE',
  'poland': 'PL',
  'czech republic': 'CZ',
  'czechia': 'CZ',
  'hungary': 'HU',
  'sweden': 'SE',
  'norway': 'NO',
  'finland': 'FI',
  'denmark': 'DK',
  'ireland': 'IE',
  'spain': 'ES',
  'portugal': 'PT',
  'italy': 'IT',
  'slovenia': 'SI',
  'bulgaria': 'BG',
  'romania': 'RO',
  'greece': 'GR',
  'croatia': 'HR',
  'estonia': 'EE',
  'latvia': 'LV',
  'lithuania': 'LT',
  'luxembourg': 'LU',
  'slovakia': 'SK',
  'iceland': 'IS',
  'ukraine': 'UA',
  'russia': 'RU',
  'russian federation': 'RU',
  'united states': 'US',
  'united states of america': 'US',
  'usa': 'US',
  'canada': 'CA',
  'australia': 'AU',
  'new zealand': 'NZ',
  'brazil': 'BR',
  'japan': 'JP',
  'south korea': 'KR',
  'korea': 'KR',
  'singapore': 'SG',
  'taiwan': 'TW',
  'malaysia': 'MY',
  'israel': 'IL',
  'south africa': 'ZA',
  'mexico': 'MX',
  'argentina': 'AR',
  'chile': 'CL',
  'colombia': 'CO',
  'china': 'CN',
  'hong kong': 'HK',
  'thailand': 'TH',
  'indonesia': 'ID',
  'philippines': 'PH',
  'india': 'IN',
  'turkey': 'TR',
  'türkiye': 'TR',
  'united arab emirates': 'AE',
  'kazakhstan': 'KZ',
  'belarus': 'BY',
};

function parseArgs(argv) {
  let scope = 'all';
  let json = false;
  let full = true;
  let todayIso = new Date().toISOString().slice(0, 10);

  for (const arg of argv) {
    if (arg.startsWith('--scope=')) {
      scope = arg.slice('--scope='.length).trim().toLowerCase();
    } else if (arg === '--json') {
      json = true;
    } else if (arg === '--full') {
      full = true;
    } else if (arg === '--fast') {
      full = false;
    } else if (arg.startsWith('--today=')) {
      todayIso = arg.slice('--today='.length).trim();
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/diff-wsdc-events.mjs [--scope=all|eu|global] [--json] [--fast] [--today=YYYY-MM-DD]');
      process.exit(0);
    }
  }

  if (!['all', 'eu', 'global'].includes(scope)) {
    throw new Error(`Ungültiger --scope Wert: "${scope}". Erlaubt: all, eu, global.`);
  }
  return { scope, json, full, todayIso };
}

function isoDate(raw) {
  if (!raw) return '';
  const m = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

function resolveCountryCode(record) {
  const raw = String(record.country || '').trim();
  if (/^[A-Za-z]{2}$/.test(raw)) {
    const cc = raw.toUpperCase();
    return cc === 'UK' ? 'GB' : cc;
  }
  const key = raw.toLowerCase();
  if (COUNTRY_NAME_TO_ISO[key]) return COUNTRY_NAME_TO_ISO[key];

  const loc = String(record.location || '').toLowerCase();
  for (const [name, code] of Object.entries(COUNTRY_NAME_TO_ISO)) {
    if (name.length >= 4 && loc.endsWith(name)) return code;
  }
  return '';
}

function normalizeTitle(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/\([^)]*wsdc[^)]*\)/gi, ' ')
    .replace(/\bwsdc\b/gi, ' ')
    .replace(/\b(registry|trial)\s+event\b/gi, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeUrlHostPath(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const withProto = /^https?:\/\//i.test(s) ? s : `https://${s}`;
    const u = new URL(withProto);
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    const p = u.pathname.replace(/\/+$/, '').toLowerCase();
    return `${host}${p}`;
  } catch {
    return '';
  }
}

function dayDiff(dateA, dateB) {
  if (!dateA || !dateB) return Number.POSITIVE_INFINITY;
  const a = Date.parse(`${dateA}T00:00:00Z`);
  const b = Date.parse(`${dateB}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return Number.POSITIVE_INFINITY;
  return Math.abs(Math.round((a - b) / 86_400_000));
}

function inScope(countryCode, scope) {
  if (scope === 'all') return true;
  const isEu = EU_COUNTRY_CODES.has(countryCode === 'UK' ? 'GB' : countryCode);
  return scope === 'eu' ? isEu : !isEu;
}

function matchesEvent(apiRec, localEv) {
  const dateDelta = dayDiff(apiRec.startDate, localEv.datum);
  if (dateDelta > 14) return false;

  const apiName = normalizeTitle(apiRec.name);
  const apiAlias = normalizeTitle(apiRec.alias);
  const localTitle = normalizeTitle(localEv.titel);

  if (apiName && localTitle && (apiName === localTitle || localTitle.includes(apiName) || apiName.includes(localTitle))) {
    return true;
  }
  if (apiAlias && localTitle && (apiAlias === localTitle || localTitle.includes(apiAlias) || apiAlias.includes(localTitle))) {
    return true;
  }

  const apiUrl = normalizeUrlHostPath(apiRec.url);
  const localUrl = normalizeUrlHostPath(localEv.website);
  if (apiUrl && localUrl && apiUrl === localUrl && dateDelta <= 10) {
    return true;
  }

  return false;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'wcs-hannover-diff-script/1.0' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} beim Abruf von ${url}`);
  }
  return res.json();
}

async function fetchWsdcRecords(full) {
  const first = await fetchJson(`${WSDC_API}?p=1`);
  const total = Number(first?.meta?.total || 0);
  const perPage = Number(first?.meta?.pp || 100);
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const startPage = full ? 1 : Math.max(1, totalPages - 9);
  const pagesToFetch = [];
  for (let p = startPage; p <= totalPages; p += 1) {
    if (p === 1 && first.records) continue;
    pagesToFetch.push(p);
  }

  const records = startPage === 1 && Array.isArray(first.records) ? [...first.records] : [];
  const CONCURRENCY = 6;
  for (let i = 0; i < pagesToFetch.length; i += CONCURRENCY) {
    const batch = pagesToFetch.slice(i, i + CONCURRENCY);
    const results = await Promise.all(batch.map((p) => fetchJson(`${WSDC_API}?p=${p}`)));
    for (const data of results) {
      if (Array.isArray(data?.records)) {
        records.push(...data.records);
      }
    }
  }

  return { total, totalPages, scannedPages: totalPages - startPage + 1, records };
}

function loadLocalWsdcEvents(todayIso) {
  const raw = JSON.parse(fs.readFileSync(EVENTS_PATH, 'utf8'));
  const list = Array.isArray(raw) ? raw : (raw.events || []);
  return list
    .filter((ev) => Boolean(ev.wsdc) && String(ev.status || '').toLowerCase() !== 'archiv')
    .filter((ev) => {
      const end = ev.endDatum || ev.datum || '';
      return end >= todayIso;
    })
    .map((ev) => ({
      id: ev.id,
      titel: ev.titel,
      datum: ev.datum,
      endDatum: ev.endDatum || ev.datum,
      countryCode: String(ev.countryCode || '').toUpperCase(),
      website: ev.website || '',
      status: ev.status || 'aktiv',
      trainer: ev.trainer || '',
    }));
}

async function main() {
  const { scope, json, full, todayIso } = parseArgs(process.argv.slice(2));
  const [{ total, totalPages, scannedPages, records }, localEvents] = await Promise.all([
    fetchWsdcRecords(full),
    Promise.resolve(loadLocalWsdcEvents(todayIso)),
  ]);

  const upcomingApi = records
    .map((r) => ({
      name: String(r.event_name || '').trim(),
      alias: String(r.event_name_alias || '').trim(),
      startDate: isoDate(r.start_date),
      endDate: isoDate(r.end_date) || isoDate(r.start_date),
      status: String(r.event_status || '').trim(),
      type: String(r.event_type || '').trim(),
      location: String(r.location || '').trim(),
      country: String(r.country || '').trim(),
      countryCode: resolveCountryCode(r),
      url: String(r.url || '').trim(),
      hotelUrl: String(r.hotel_url || '').trim(),
    }))
    .filter((r) => r.endDate >= todayIso && r.status.toLowerCase() === 'active');

  const scopedApi = upcomingApi.filter((r) => inScope(r.countryCode, scope));
  const scopedLocal = localEvents.filter((ev) => inScope(ev.countryCode, scope));

  const matchedLocalIds = new Set();
  const missingInLocal = [];

  for (const apiRec of scopedApi) {
    const match = scopedLocal.find((ev) => matchesEvent(apiRec, ev));
    if (match) {
      matchedLocalIds.add(match.id);
    } else {
      missingInLocal.push(apiRec);
    }
  }

  // Auch gegen *alle* lokalen Events prüfen (falls z. B. Länder-Zuordnung abweicht).
  const notInActiveApi = scopedLocal.filter((ev) => !matchedLocalIds.has(ev.id) && !upcomingApi.some((r) => matchesEvent(r, ev)));

  missingInLocal.sort((a, b) => a.startDate.localeCompare(b.startDate));
  notInActiveApi.sort((a, b) => String(a.datum).localeCompare(String(b.datum)));

  const summary = {
    todayIso,
    scope,
    apiTotalRecords: total,
    apiTotalPages: totalPages,
    apiScannedPages: scannedPages,
    apiActiveUpcoming: scopedApi.length,
    localWsdcUpcoming: scopedLocal.length,
    missingCount: missingInLocal.length,
    notInActiveApiCount: notInActiveApi.length,
    missingInLocal,
    notInActiveApi,
  };

  if (json) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  console.log(`WSDC-Diff (scope=${scope}, today=${todayIso})`);
  console.log(`API: ${scannedPages}/${totalPages} Seiten gescannt (${total} Gesamt-Records) → ${scopedApi.length} aktive kommende Events`);
  console.log(`Lokal (public/data/events.json): ${scopedLocal.length} kommende wsdc=true Events`);
  console.log('');

  console.log(`Fehlend in events.json: ${missingInLocal.length}`);
  for (const r of missingInLocal) {
    console.log(`  + ${r.startDate}..${r.endDate} | ${r.name} | ${r.location || r.country} (${r.countryCode || '?'}) | ${r.type || 'WSDC'} | ${r.url || '-'}`);
  }
  console.log('');

  console.log(`In events.json, aber nicht mehr aktiv in API: ${notInActiveApi.length}`);
  for (const ev of notInActiveApi) {
    console.log(`  ? ${ev.datum}..${ev.endDatum} | ${ev.titel} (${ev.countryCode || '?'}) | id=${ev.id} | status=${ev.status}`);
  }
}

main().catch((err) => {
  console.error('Fehler:', err instanceof Error ? err.message : err);
  process.exit(1);
});
