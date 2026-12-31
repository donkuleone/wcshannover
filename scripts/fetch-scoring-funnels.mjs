#!/usr/bin/env node
/**
 * Gentle, zero-PII round-funnel sampler for scoring.dance.
 *
 * Strictly obeys:
 *  - robots.txt check before any event request
 *  - Sequential fetching with >= 3.5s delay between requests (default 4000ms)
 *  - Honest User-Agent pointing to sugarpush.dance
 *  - Immediate abort on HTTP 403 / 429 (no retry storms)
 *  - Zero PII: ONLY numeric counts per division/role/round are kept;
 *    competitor names are never printed, logged, or written to disk.
 *
 * Usage:
 *   node scripts/fetch-scoring-funnels.mjs            # all 12 curated EU events
 *   node scripts/fetch-scoring-funnels.mjs --limit=1  # single-event dry test
 *   node scripts/fetch-scoring-funnels.mjs --delay-ms=4500
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const USER_AGENT = 'SugarPushCommunityInsights/1.0 (+https://sugarpush.dance/about/)';
const BASE_URL = 'https://scoring.dance';
const OUTPUT_PATH = path.resolve('public/data/wsdc-round-funnels.json');

const CURATED_EVENTS = [
  // Small (< 260 total dancers)
  { sourceId: '441', name: 'WCSParty 2026', countryCode: 'AT', date: '2026-09-17', sizeBucket: 'small', totalEventDancers: 223 },
  { sourceId: '436', name: 'Swing Creation Hamburg 2026', countryCode: 'DE', date: '2026', sizeBucket: 'small', totalEventDancers: 227 },
  { sourceId: '336', name: 'Swing Resolution 2026', countryCode: 'GB', date: '2026-01-23', sizeBucket: 'small', totalEventDancers: 227 },
  { sourceId: '409', name: 'Swing of Music 2026', countryCode: 'AT', date: '2026-05-07', sizeBucket: 'small', totalEventDancers: 249 },
  // Medium (260–400 total dancers)
  { sourceId: '270', name: 'Neverland Swing 2025', countryCode: 'NL', date: '2025-06-26', sizeBucket: 'medium', totalEventDancers: 266 },
  { sourceId: '428', name: 'Global Grand Prix WCS 2026', countryCode: 'FR', date: '2026-09-18', sizeBucket: 'medium', totalEventDancers: 330 },
  { sourceId: '328', name: 'Santa Swing 2025', countryCode: 'PL', date: '2025-12-11', sizeBucket: 'medium', totalEventDancers: 348 },
  { sourceId: '383', name: 'Spring Time Swing 2026', countryCode: 'DE', date: '2026-04-30', sizeBucket: 'medium', totalEventDancers: 390 },
  // Large (> 450 total dancers)
  { sourceId: '391', name: 'French Open 2026', countryCode: 'FR', date: '2026-05-13', sizeBucket: 'large', totalEventDancers: 467 },
  { sourceId: '201', name: 'UK WCS Championships 2025', countryCode: 'GB', date: '2025-03-27', sizeBucket: 'large', totalEventDancers: 468 },
  { sourceId: '349', name: 'SwingVester 2025/26', countryCode: 'AT', date: '2025-12-31', sizeBucket: 'large', totalEventDancers: 649 },
  { sourceId: '354', name: 'Budafest 2026', countryCode: 'HU', date: '2026-01-06', sizeBucket: 'large', totalEventDancers: null },
];

const MAIN_DIVISIONS = ['NOV', 'INT', 'ADV', 'ALS', 'CHMP'];

function parseArgs(argv) {
  let limit = CURATED_EVENTS.length;
  let delayMs = 4000;
  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--limit=')) {
      const val = Number(arg.slice('--limit='.length));
      if (Number.isFinite(val) && val > 0) limit = Math.min(val, CURATED_EVENTS.length);
    } else if (arg.startsWith('--delay-ms=')) {
      const val = Number(arg.slice('--delay-ms='.length));
      if (Number.isFinite(val) && val >= 3000) delayMs = val;
    }
  }
  return { limit, delayMs };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function politeFetch(url, delayMs, isFirst = false) {
  if (!isFirst) await sleep(delayMs);
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,text/plain;q=0.9,*/*;q=0.5',
    },
  });
  if (res.status === 403 || res.status === 429) {
    throw new Error(`Aborted safely on HTTP ${res.status} for ${url}`);
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.text();
}

async function checkRobotsAllowed(delayMs) {
  const txt = await politeFetch(`${BASE_URL}/robots.txt`, delayMs, true);
  const lines = txt.split(/\r?\n/).map((l) => l.trim());
  let inStar = false;
  for (const line of lines) {
    if (/^user-agent:\s*\*/i.test(line)) {
      inStar = true;
    } else if (/^user-agent:/i.test(line)) {
      inStar = false;
    } else if (inStar && /^disallow:\s*\/events/i.test(line)) {
      throw new Error('robots.txt disallows /events — aborting.');
    } else if (inStar && /^disallow:\s*\/\s*$/i.test(line)) {
      throw new Error('robots.txt disallows all — aborting.');
    }
  }
}

function inferWsdcTier(entrants) {
  if (!Number.isFinite(entrants) || entrants < 5) return null;
  if (entrants <= 10) return 1;
  if (entrants <= 19) return 2;
  if (entrants <= 39) return 3;
  if (entrants <= 79) return 4;
  return 5;
}

function classifyCompLabel(rawLabel) {
  const label = rawLabel.toLowerCase();
  // Keep only main WSDC Jack & Jill divisions (exclude Strictly, Pro-Am, Switch, Sophisticated, Masters, Juniors, Fun, etc.)
  const isJnJ = /jack\s*&?\s*jill|\bj&j\b|\bjnj\b/i.test(label);
  if (!isJnJ) return null;
  if (
    /strictly|pro[\s-]?am|switch|sophisticated|masters|juniors?|youth|fun|all[\s-]?american|genre|rumble|mixer|showcase|classic|newcomer/i.test(
      label,
    )
  ) {
    return null;
  }

  let division = null;
  if (/\bnovice\b/i.test(label)) division = 'NOV';
  else if (/\bintermediate\b/i.test(label)) division = 'INT';
  else if (/\badvanced\b/i.test(label)) division = 'ADV';
  else if (/\ball[\s-]?stars?\b/i.test(label)) division = 'ALS';
  else if (/\bchampions?\b/i.test(label)) division = 'CHMP';
  if (!division) return null;

  let round = null;
  if (/\bprelims?\b|\bpreliminar/i.test(label)) round = 'prelim';
  else if (/\bsemi[\s-]?finals?\b|\bsemi\b/i.test(label)) round = 'semi';
  else if (/\bfinals?\b/i.test(label)) round = 'final';
  if (!round) return null;

  return { division, round };
}

function extractTotalEventDancers(html) {
  const m = html.match(/\b(\d{2,5})\s+dancers\s+started\b/i);
  return m ? Number(m[1]) : null;
}

function parseRoleTableStats(tableHtml) {
  const rows = [...tableHtml.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/gi)];
  let entrants = 0;
  let callbacks = 0;
  let alternates = 0;
  for (let i = 0; i < rows.length; i++) {
    const attrs = rows[i][1] ?? '';
    const inner = rows[i][2] ?? '';
    // Skip header rows containing <th>
    if (/<th\b/i.test(inner)) continue;
    // Count only non-empty data rows (rows with <td>)
    if (!/<td\b/i.test(inner)) continue;
    const cls = ((attrs.match(/class="([^"]+)"/i) || [])[1] ?? '').toLowerCase();
    entrants++;
    if (/\bcallback\b/.test(cls)) callbacks++;
    if (/\balternate\b/.test(cls)) alternates++;
  }
  return { entrants, callbacks, alternates };
}

function detectRoleFromContext(contextText) {
  const snippet = contextText.slice(-300).toLowerCase();
  const lIdx = Math.max(snippet.lastIndexOf('leader'), snippet.lastIndexOf('lead'));
  const fIdx = Math.max(snippet.lastIndexOf('follower'), snippet.lastIndexOf('follow'));
  if (lIdx === -1 && fIdx === -1) return null;
  return lIdx > fIdx ? 'L' : 'F';
}

function parseRoundPage(html, round) {
  const tables = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
  if (tables.length === 0) return null;

  if (round === 'final') {
    const stats = parseRoleTableStats(tables[0][1]);
    return {
      L: { final: stats.entrants },
      F: { final: stats.entrants },
    };
  }

  // Prelim / semi pages normally have 2 tables: table 0 = Leaders, table 1 = Followers.
  // Check preceding context when labels are present, otherwise default to L then F.
  const out = {};
  if (tables.length >= 2) {
    const ctx0 = html.slice(Math.max(0, tables[0].index - 400), tables[0].index).replace(/<[^>]+>/g, ' ');
    const ctx1 = html.slice(Math.max(0, tables[1].index - 400), tables[1].index).replace(/<[^>]+>/g, ' ');
    const r0 = detectRoleFromContext(ctx0);
    const r1 = detectRoleFromContext(ctx1);
    const role0 = r0 && r1 && r0 !== r1 ? r0 : 'L';
    const role1 = role0 === 'L' ? 'F' : 'L';
    out[role0] = parseRoleTableStats(tables[0][1]);
    out[role1] = parseRoleTableStats(tables[1][1]);
    return out;
  }

  // Single table fallback (rare: direct-to-semi or combined display)
  const single = parseRoleTableStats(tables[0][1]);
  out.L = single;
  out.F = single;
  return out;
}

function emptyRoleData() {
  return {
    prelim: null,
    prelimCallbacks: null,
    prelimAlternates: null,
    semi: null,
    semiCallbacks: null,
    semiAlternates: null,
    final: null,
    tier: null,
  };
}

async function run() {
  const { limit, delayMs } = parseArgs(process.argv);
  const targets = CURATED_EVENTS.slice(0, limit);
  let requestCount = 0;

  console.log(`Checking robots.txt at ${BASE_URL}/robots.txt ...`);
  await checkRobotsAllowed(delayMs);
  requestCount++;
  console.log(`robots.txt OK. Sampling ${targets.length} event(s) with ${delayMs}ms delay between requests.`);

  const events = [];

  for (const meta of targets) {
    const sourceUrl = `${BASE_URL}/enUS/events/${meta.sourceId}/results/`;
    console.log(`\n[Event ${meta.sourceId}] ${meta.name} (${meta.countryCode}, ${meta.sizeBucket})`);
    const indexHtml = await politeFetch(sourceUrl, delayMs);
    requestCount++;

    const detectedTotal = extractTotalEventDancers(indexHtml);
    const linkMatches = [...indexHtml.matchAll(/<a[^>]+href="([^"]*\/results\/(\d+)\.html)"[^>]*>([\s\S]*?)<\/a>/gi)];

    // Deduplicate round IDs while preserving clean labels
    const seenRoundIds = new Set();
    const roundsToFetch = [];
    for (const m of linkMatches) {
      const href = m[1];
      const roundId = m[2];
      if (seenRoundIds.has(roundId)) continue;
      const label = m[3].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const cls = classifyCompLabel(label);
      if (!cls) continue;
      seenRoundIds.add(roundId);
      const url = href.startsWith('http') ? href : `${BASE_URL}${href}`;
      roundsToFetch.push({ roundId, url, ...cls });
    }

    const divMap = new Map();
    for (const r of roundsToFetch) {
      const html = await politeFetch(r.url, delayMs);
      requestCount++;
      const parsed = parseRoundPage(html, r.round);
      if (!parsed) continue;

      if (!divMap.has(r.division)) {
        divMap.set(r.division, { L: emptyRoleData(), F: emptyRoleData() });
      }
      const entry = divMap.get(r.division);
      for (const role of ['L', 'F']) {
        const s = parsed[role];
        if (!s) continue;
        if (r.round === 'prelim') {
          entry[role].prelim = s.entrants;
          entry[role].prelimCallbacks = s.callbacks;
          entry[role].prelimAlternates = s.alternates;
        } else if (r.round === 'semi') {
          entry[role].semi = s.entrants;
          entry[role].semiCallbacks = s.callbacks;
          entry[role].semiAlternates = s.alternates;
        } else if (r.round === 'final') {
          entry[role].final = s.final;
        }
      }
      console.log(`  - ${r.division} ${r.round}: OK`);
    }

    const divisions = [];
    for (const divKey of MAIN_DIVISIONS) {
      const roles = divMap.get(divKey);
      if (!roles) continue;
      for (const role of ['L', 'F']) {
        const baseCount = roles[role].prelim ?? roles[role].semi ?? roles[role].final;
        roles[role].tier = inferWsdcTier(baseCount);
      }
      divisions.push({ division: divKey, roles });
    }

    events.push({
      sourceId: meta.sourceId,
      sourceUrl: `${BASE_URL}/events/${meta.sourceId}/results/`,
      name: meta.name,
      countryCode: meta.countryCode,
      date: meta.date,
      sizeBucket: meta.sizeBucket,
      totalEventDancers: detectedTotal ?? meta.totalEventDancers,
      divisions,
    });
  }

  const years = events
    .map((e) => Number(String(e.date).slice(0, 4)))
    .filter((y) => Number.isFinite(y) && y > 2000);

  const payload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    source: 'scoring.dance',
    collectionMode: 'gentle-sample-v1',
    sampleScope: {
      eventsCount: events.length,
      region: 'EU',
      yearRange: years.length ? [Math.min(...years), Math.max(...years)] : [2025, 2026],
      requestsSent: requestCount,
      delayMs,
    },
    events,
  };

  if (limit === CURATED_EVENTS.length) {
    await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
    await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    console.log(`\nSaved ${events.length} events (${requestCount} total requests) to ${OUTPUT_PATH}`);
  } else {
    console.log('\nDry test result (not overwriting production file):');
    console.log(JSON.stringify(payload, null, 2));
  }
}

run().catch((err) => {
  console.error('\nERROR:', err.message);
  process.exit(1);
});
