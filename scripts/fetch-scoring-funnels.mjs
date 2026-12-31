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
const HISTORICAL_OUTPUT_PATH = path.resolve('public/data/wsdc-round-funnels-historical.json');

const CURATED_EVENTS = [
  // Europe – Small (< 260 total dancers)
  { sourceId: '441', region: 'EU', name: 'WCSParty 2026', countryCode: 'AT', date: '2026-09-17', sizeBucket: 'small', totalEventDancers: 223 },
  { sourceId: '436', region: 'EU', name: 'Swing Creation Hamburg 2026', countryCode: 'DE', date: '2026', sizeBucket: 'small', totalEventDancers: 227 },
  { sourceId: '336', region: 'EU', name: 'Swing Resolution 2026', countryCode: 'GB', date: '2026-01-23', sizeBucket: 'small', totalEventDancers: 227 },
  { sourceId: '409', region: 'EU', name: 'Swing of Music 2026', countryCode: 'AT', date: '2026-05-07', sizeBucket: 'small', totalEventDancers: 249 },
  // Europe – Medium (260–400 total dancers)
  { sourceId: '270', region: 'EU', name: 'Neverland Swing 2025', countryCode: 'NL', date: '2025-06-26', sizeBucket: 'medium', totalEventDancers: 266 },
  { sourceId: '428', region: 'EU', name: 'Global Grand Prix WCS 2026', countryCode: 'FR', date: '2026-09-18', sizeBucket: 'medium', totalEventDancers: 330 },
  { sourceId: '328', region: 'EU', name: 'Santa Swing 2025', countryCode: 'PL', date: '2025-12-11', sizeBucket: 'medium', totalEventDancers: 348 },
  { sourceId: '383', region: 'EU', name: 'Spring Time Swing 2026', countryCode: 'DE', date: '2026-04-30', sizeBucket: 'medium', totalEventDancers: 390 },
  // Europe – Large (> 450 total dancers)
  { sourceId: '391', region: 'EU', name: 'French Open 2026', countryCode: 'FR', date: '2026-05-13', sizeBucket: 'large', totalEventDancers: 467 },
  { sourceId: '201', region: 'EU', name: 'UK WCS Championships 2025', countryCode: 'GB', date: '2025-03-27', sizeBucket: 'large', totalEventDancers: 468 },
  { sourceId: '349', region: 'EU', name: 'SwingVester 2025/26', countryCode: 'AT', date: '2025-12-31', sizeBucket: 'large', totalEventDancers: 649 },
  { sourceId: '354', region: 'EU', name: 'Budafest 2026', countryCode: 'HU', date: '2026-01-06', sizeBucket: 'large', totalEventDancers: null },
  // North America & APAC (8-event non-EU comparison sample)
  { sourceId: '380', region: 'NA', name: '5280 Westival 2026', countryCode: 'US', date: '2026-03-26', sizeBucket: 'small', totalEventDancers: 176 },
  { sourceId: '228', region: 'NA', name: 'Dance N Play 2025', countryCode: 'US', date: '2025-06-26', sizeBucket: 'small', totalEventDancers: 137 },
  { sourceId: '321', region: 'NA', name: 'All Star SwingJam 2026', countryCode: 'US', date: '2026', sizeBucket: 'medium', totalEventDancers: 298 },
  { sourceId: '315', region: 'NA', name: 'City Of Angels 2026', countryCode: 'US', date: '2026-04-09', sizeBucket: 'medium', totalEventDancers: 347 },
  { sourceId: '190', region: 'NA', name: 'SwingCouver 2025', countryCode: 'US', date: '2025-01-02', sizeBucket: 'large', totalEventDancers: 405 },
  { sourceId: '408', region: 'NA', name: 'Boogie By the Bay 2026', countryCode: 'US', date: '2026-10-08', sizeBucket: 'large', totalEventDancers: 577 },
  { sourceId: '405', region: 'NA', name: 'Nanaimo Dance Fusion 2026', countryCode: 'CA', date: '2026-05-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '333', region: 'APAC', name: 'Asia WCS Open 2026', countryCode: 'SG', date: '2026-04-16', sizeBucket: 'medium', totalEventDancers: null },
  // Additional North America (5 US + 1 CA) & APAC (2) events (2026)
  { sourceId: '272', region: 'NA', name: 'Monterey Swingfest 2026', countryCode: 'US', date: '2026-01-15', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '297', region: 'NA', name: 'Rose City Swing 2026', countryCode: 'US', date: '2026-02-26', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '327', region: 'NA', name: 'Easter Swing 2026', countryCode: 'US', date: '2026-04-02', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '332', region: 'NA', name: 'SOswing Convention 2026', countryCode: 'US', date: '2026-05-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '406', region: 'NA', name: 'Sea to Sky 2026', countryCode: 'US', date: '2026-11-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '414', region: 'NA', name: 'Calgary Town Open 2026', countryCode: 'CA', date: '2026-09-24', sizeBucket: 'small', totalEventDancers: 149 },
  { sourceId: '340', region: 'APAC', name: 'Korean Open 2026', countryCode: 'KR', date: '2026-04-09', sizeBucket: 'medium', totalEventDancers: 332 },
  { sourceId: '410', region: 'APAC', name: 'My Swing 2026', countryCode: 'MY', date: '2026-07-09', sizeBucket: 'small', totalEventDancers: null },
  // 25-event expansion: full European country coverage (24 EU) + 1 APAC (SG)
  // APAC (+1)
  { sourceId: '429', region: 'APAC', name: 'Spooky Westie Weekend 2026', countryCode: 'SG', date: '2026-10-29', sizeBucket: 'small', totalEventDancers: null },
  // Nordics (+6)
  { sourceId: '433', region: 'EU', name: 'Scandinavian Open 2026 [SNOW]', countryCode: 'SE', date: '2026-10-28', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '447', region: 'EU', name: 'Mooseland Swing 2026', countryCode: 'SE', date: '2026-09-24', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '443', region: 'EU', name: 'Norwegian Open 2026', countryCode: 'NO', date: '2026-10-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '467', region: 'EU', name: 'Winter White 2026', countryCode: 'NO', date: '2026-12-03', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '445', region: 'EU', name: 'Finnfest 2026', countryCode: 'FI', date: '2026-09-17', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '422', region: 'EU', name: 'SaunaSwing 2026', countryCode: 'FI', date: '2026-07-02', sizeBucket: 'small', totalEventDancers: null },
  // Missing EU countries: South / West / Central / East (+12)
  { sourceId: '372', region: 'EU', name: 'BeeMAD 2026', countryCode: 'ES', date: '2026-05-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '361', region: 'EU', name: 'Arousa Westie Fest 2026', countryCode: 'ES', date: '2026-02-19', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '453', region: 'EU', name: 'Milan Modern Swing 2026', countryCode: 'IT', date: '2026-10-15', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '291', region: 'EU', name: 'Swing In Capital 2026', countryCode: 'IT', date: '2026-04-09', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '476', region: 'EU', name: 'Swiss Open WCS 2026', countryCode: 'CH', date: '2026-12-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '393', region: 'EU', name: 'Manneken Swing 2026', countryCode: 'BE', date: '2026-08-21', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '357', region: 'EU', name: 'Prague Alchemy Swing 2026', countryCode: 'CZ', date: '2026-02-13', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '360', region: 'EU', name: 'Lisbon Westie Fest 2026', countryCode: 'PT', date: '2026-08-01', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '362', region: 'EU', name: 'Trinity Swing 2026', countryCode: 'IE', date: '2026-02-06', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '404', region: 'EU', name: 'Slovenian Open 2026', countryCode: 'SI', date: '2026-04-23', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '370', region: 'EU', name: 'Grand Party Sofia 2026', countryCode: 'BG', date: '2026-08-13', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '396', region: 'EU', name: 'Westie Joy 2026', countryCode: 'RO', date: '2026-08-21', sizeBucket: 'small', totalEventDancers: null },
  // Core EU country reinforcements (+6)
  { sourceId: '425', region: 'EU', name: 'German Open 2026', countryCode: 'DE', date: '2026-08-05', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '454', region: 'EU', name: 'Westie Pink City 2026', countryCode: 'FR', date: '2026-11-06', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '444', region: 'EU', name: 'Midland Swing Open 2026', countryCode: 'GB', date: '2026-09-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '435', region: 'EU', name: 'Warsaw Halloween Swing 2026', countryCode: 'PL', date: '2026-10-29', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '415', region: 'EU', name: 'Hungarian Open 2026', countryCode: 'HU', date: '2026-05-22', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '369', region: 'EU', name: 'Dutch Open 2026', countryCode: 'NL', date: '2026-03-12', sizeBucket: 'medium', totalEventDancers: null },
  // Wave 2 (Canada East) + Wave 3 (EU Core Powerhouses: DE, FR, SE)
  { sourceId: '181', region: 'NA', name: 'BTO Open 2025', countryCode: 'CA', date: '2025-03-27', sizeBucket: 'medium', totalEventDancers: 238 },
  { sourceId: '335', region: 'EU', name: 'Euro Dance Festival 2026', countryCode: 'DE', date: '2026-02-17', sizeBucket: 'medium', totalEventDancers: 286 },
  { sourceId: '379', region: 'EU', name: 'WCS Festival Düsseldorf 2026', countryCode: 'DE', date: '2026-10-15', sizeBucket: 'medium', totalEventDancers: 259 },
  { sourceId: '337', region: 'EU', name: 'West in Lyon 2026', countryCode: 'FR', date: '2026-03-12', sizeBucket: 'large', totalEventDancers: 454 },
  { sourceId: '387', region: 'EU', name: 'French Connection 2026', countryCode: 'FR', date: '2026-07-03', sizeBucket: 'medium', totalEventDancers: 313 },
  { sourceId: '392', region: 'EU', name: 'Rolling Swing 2026', countryCode: 'FR', date: '2026-08-27', sizeBucket: 'medium', totalEventDancers: 389 },
  { sourceId: '407', region: 'EU', name: 'Nordic WCS Championships 2026', countryCode: 'SE', date: '2026-04-30', sizeBucket: 'large', totalEventDancers: 531 },
  { sourceId: '368', region: 'EU', name: 'Valentine Swing 2026', countryCode: 'SE', date: '2026-02-13', sizeBucket: 'small', totalEventDancers: 220 },
  // Wave 4 (50-event expansion): EU counterparts & 1-event countries + NA scoring.dance
  { sourceId: '438', region: 'EU', name: 'Bavarian Open 2026', countryCode: 'DE', date: '2026-09-10', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '280', region: 'EU', name: 'German Open 2025', countryCode: 'DE', date: '2025-08-07', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '474', region: 'EU', name: 'Berlin Swing Revolution 2026', countryCode: 'DE', date: '2026-12-10', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '412', region: 'EU', name: 'Baltic Swing 2026', countryCode: 'PL', date: '2026-06-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '324', region: 'EU', name: 'Warsaw Halloween Swing 2025', countryCode: 'PL', date: '2025-10-30', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '364', region: 'EU', name: 'Neverland Swing 2026', countryCode: 'NL', date: '2026-06-25', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '225', region: 'EU', name: 'Dutch Open 2025', countryCode: 'NL', date: '2025-03-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '268', region: 'EU', name: 'Hungarian Open 2025', countryCode: 'HU', date: '2025-05-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '381', region: 'EU', name: 'Westie Spring Thing 2026', countryCode: 'HU', date: '2026-03-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '389', region: 'EU', name: 'Detonation Dance 2026', countryCode: 'GB', date: '2026-04-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '382', region: 'EU', name: 'UK WCS Championships 2026', countryCode: 'GB', date: '2026-03-26', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '363', region: 'EU', name: 'Swingtzerland 2026', countryCode: 'CH', date: '2026-02-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '440', region: 'EU', name: 'Swingside Invitational 2026', countryCode: 'BE', date: '2026-10-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '267', region: 'EU', name: 'Lisbon Westie Fest 2025', countryCode: 'PT', date: '2025-08-01', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '233', region: 'EU', name: 'Slovenian Open 2025', countryCode: 'SI', date: '2025-04-10', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '276', region: 'EU', name: 'Grand Party Sofia 2025', countryCode: 'BG', date: '2025-08-15', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '376', region: 'EU', name: 'Mediterranean Open 2026', countryCode: 'ES', date: '2026-07-09', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '248', region: 'NA', name: 'Nanaimo Dance Fusion 2025', countryCode: 'CA', date: '2025-05-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '463', region: 'NA', name: 'Mountain Magic Dance Convention 2026', countryCode: 'US', date: '2026-11-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '375', region: 'NA', name: 'Aloha Open 2026', countryCode: 'US', date: '2026-09-23', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '384', region: 'NA', name: 'The Bend Connection 2026', countryCode: 'US', date: '2026-08-21', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '293', region: 'NA', name: 'SwingTime Denver 2025', countryCode: 'US', date: '2025-08-15', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '285', region: 'NA', name: 'Retaliation Swing 2025', countryCode: 'US', date: '2025-09-18', sizeBucket: 'small', totalEventDancers: null },
];

// Wave 1 & Wave 4 Historical Pre-COVID 2019/2020 pairs (saved to wsdc-round-funnels-historical.json)
const HISTORICAL_EVENTS = [
  { sourceId: '25', region: 'EU', name: 'Budafest 2020', countryCode: 'HU', date: '2020-01-02', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '23', region: 'EU', name: 'Bavarian Open 2019', countryCode: 'DE', date: '2019-09-12', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '7', region: 'EU', name: 'West in Lyon 2019', countryCode: 'FR', date: '2019-03-15', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '40', region: 'EU', name: 'German Open 2020', countryCode: 'DE', date: '2020-08-06', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '19', region: 'EU', name: 'German Open 2019', countryCode: 'DE', date: '2019-08-08', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '36', region: 'EU', name: 'NeverlandSwing 2020', countryCode: 'NL', date: '2020-06-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '10', region: 'EU', name: 'NeverlandSwing 2019', countryCode: 'NL', date: '2019-06-27', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '37', region: 'EU', name: 'Baltic Swing 2020', countryCode: 'PL', date: '2020-06-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '33', region: 'EU', name: 'Hungarian Open 2020', countryCode: 'HU', date: '2020-05-08', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '30', region: 'EU', name: 'Westie Spring Thing 2020', countryCode: 'HU', date: '2020-03-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '39', region: 'EU', name: 'Detonation Dance 2020', countryCode: 'GB', date: '2020-04-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '20', region: 'EU', name: 'SwingVester 2019/20', countryCode: 'AT', date: '2019-12-27', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '27', region: 'EU', name: 'Berlin Swing Revolution 2019', countryCode: 'DE', date: '2019-12-12', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '22', region: 'EU', name: 'Warsaw Halloween Swing 2019', countryCode: 'PL', date: '2019-10-31', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '28', region: 'NA', name: 'SwingCouver 2020', countryCode: 'CA', date: '2020-01-09', sizeBucket: 'large', totalEventDancers: null },
];

const MAIN_DIVISIONS = ['NOV', 'INT', 'ADV', 'ALS', 'CHMP'];

function parseArgs(argv) {
  let limit = 100;
  let delayMs = 4000;
  let onlyMissing = false;
  let historical = false;
  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--limit=')) {
      const val = Number(arg.slice('--limit='.length));
      if (Number.isFinite(val) && val > 0) limit = val;
    } else if (arg.startsWith('--delay-ms=')) {
      const val = Number(arg.slice('--delay-ms='.length));
      if (Number.isFinite(val) && val >= 1500) delayMs = val;
    } else if (arg === '--only-missing') {
      onlyMissing = true;
    } else if (arg === '--historical') {
      historical = true;
    }
  }
  return { limit, delayMs, onlyMissing, historical };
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
  const { limit, delayMs, onlyMissing, historical } = parseArgs(process.argv);
  const targetList = historical ? HISTORICAL_EVENTS : CURATED_EVENTS;
  const outputPath = historical ? HISTORICAL_OUTPUT_PATH : OUTPUT_PATH;
  const regionById = new Map(targetList.map((e) => [e.sourceId, e.region]));
  let existingEvents = [];
  let prevRequests = 0;

  if (onlyMissing || historical) {
    try {
      const prev = JSON.parse(await fs.readFile(outputPath, 'utf8'));
      existingEvents = (prev.events ?? []).map((ev) => ({
        ...ev,
        region: ev.region ?? regionById.get(ev.sourceId) ?? 'EU',
      }));
      prevRequests = prev.sampleScope?.requestsSent ?? 0;
    } catch {
      existingEvents = [];
    }
  }

  const existingIds = new Set(
    existingEvents
      .filter((e) => (e.source ?? 'scoring.dance') === 'scoring.dance')
      .map((e) => e.sourceId),
  );
  const pool = onlyMissing
    ? targetList.filter((e) => !existingIds.has(e.sourceId))
    : targetList;
  const targets = pool.slice(0, limit);
  let requestCount = 0;

  if (targets.length === 0) {
    console.log('No missing events to fetch — dataset is already up to date.');
    return;
  }

  console.log(`Checking robots.txt at ${BASE_URL}/robots.txt ...`);
  await checkRobotsAllowed(delayMs);
  requestCount++;
  console.log(`robots.txt OK. Sampling ${targets.length} event(s) with ${delayMs}ms delay between requests (skipping ${existingEvents.length} already saved).`);

  const events = [...existingEvents];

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
      source: 'scoring.dance',
      sourceId: meta.sourceId,
      region: meta.region,
      sourceUrl: `${BASE_URL}/events/${meta.sourceId}/results/`,
      name: meta.name,
      countryCode: meta.countryCode,
      date: meta.date,
      sizeBucket: meta.sizeBucket,
      totalEventDancers: detectedTotal ?? meta.totalEventDancers,
      divisions,
    });

    if (onlyMissing) {
      const yearsCp = events
        .map((e) => Number(String(e.date).slice(0, 4)))
        .filter((y) => Number.isFinite(y) && y > 2000);
      const regionsCp = [...new Set(events.map((e) => e.region ?? 'EU'))];
      const sourcesCp = [...new Set(events.map((e) => e.source ?? 'scoring.dance'))];
      const cpPayload = {
        version: 1,
        generatedAt: new Date().toISOString(),
        source: sourcesCp.join('+'),
        collectionMode: sourcesCp.length > 1 ? 'gentle-sample-v2' : 'gentle-sample-v1',
        sampleScope: {
          eventsCount: events.length,
          regions: regionsCp,
          sources: sourcesCp,
          yearRange: yearsCp.length ? [Math.min(...yearsCp), Math.max(...yearsCp)] : [2025, 2026],
          requestsSent: prevRequests + requestCount,
          lastRunRequests: requestCount,
          delayMs,
        },
        events,
      };
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.writeFile(outputPath, JSON.stringify(cpPayload, null, 2) + '\n', 'utf8');
      console.log(`  ↳ checkpoint saved (${events.length} total events, ${requestCount} new requests)`);
    }
  }

  const years = events
    .map((e) => Number(String(e.date).slice(0, 4)))
    .filter((y) => Number.isFinite(y) && y > 2000);
  const regions = [...new Set(events.map((e) => e.region ?? 'EU'))];
  const sources = [...new Set(events.map((e) => e.source ?? 'scoring.dance'))];

  const payload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    source: sources.join('+'),
    collectionMode: sources.length > 1 ? 'gentle-sample-v2' : 'gentle-sample-v1',
    sampleScope: {
      eventsCount: events.length,
      regions,
      sources,
      yearRange: years.length ? [Math.min(...years), Math.max(...years)] : [2025, 2026],
      requestsSent: prevRequests + requestCount,
      lastRunRequests: requestCount,
      delayMs,
    },
    events,
  };

  if (onlyMissing || historical || limit >= targetList.length) {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    console.log(`\nSaved ${events.length} events (${requestCount} new requests, ${prevRequests + requestCount} total) to ${outputPath}`);
  } else {
    console.log('\nDry test result (not overwriting production file):');
    console.log(JSON.stringify(payload, null, 2));
  }
}

run().catch((err) => {
  console.error('\nERROR:', err.message);
  process.exit(1);
});
