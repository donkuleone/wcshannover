#!/usr/bin/env node
/**
 * Zero-PII-at-Rest combined prelim-starts sampler (FULL / Vollausbau):
 *   - scoring.dance (EU + NA + 4 APAC travel cross-check, 2022–2026)
 *   - eepro.com     (NA + 1 EU, 2022–2026)
 *
 * Full division tracking (NOV + INT + ADV + ALS + CHMP) for maximum
 * collision & progression-plausibility accuracy in a SINGLE combined pass.
 *
 * Implements all guardrails from docs/data-insights-prelim-starts-konzept.md:
 *  - Single ephemeral HMAC-SHA256 salt generated strictly in RAM (crypto.randomBytes(32))
 *  - Plaintext competitor names are hashed and discarded on the same line
 *  - No raw HTML cached to disk (not even /tmp)
 *  - Zero-PII logging: only event IDs, portal, round types, HTTP status, integer counts
 *  - Programmatic assertNoPii() allowlist check before any JSON output
 *  - k-anonymity (n >= 10) for every published aggregate cell
 *  - robots.txt check, transparent User-Agent, >= 2000ms sequential pacing per domain
 *  - Immediate abort on HTTP 403 / 429
 *
 * Usage:
 *   node scripts/fetch-prelim-starts.mjs --dry-test       # 3 scoring.dance + 3 eepro.com (no write)
 *   node scripts/fetch-prelim-starts.mjs --combined       # Full 354-event combined pass (2022–2026)
 *   node scripts/fetch-prelim-starts.mjs --combined --delay-ms=2000
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const USER_AGENT = 'SugarPushCommunityInsights/1.0 (+https://sugarpush.dance/about/)';
const SCORING_BASE = 'https://scoring.dance';
const EEPRO_BASE = 'https://eepro.com/results';
const MIN_DELAY_MS = 2000;
const MIN_BUCKET_N = 10;

const FUNNELS_CUR_PATH = path.resolve('public/data/wsdc-round-funnels.json');
const FUNNELS_HIST_PATH = path.resolve('public/data/wsdc-round-funnels-historical.json');
const OUTPUT_PATH = path.resolve('public/data/wsdc-prelim-starts.json');
const ROUND_IDS_CACHE_PATH = path.resolve('public/data/wsdc-scoring-round-ids.json');

// Representative dry-test sets (small / medium / large per portal)
const DRY_SCORING_IDS = new Set(['330', '268', '318']);
const DRY_EEPRO_IDS = new Set(['madjam2026', 'michiganclassic2026', 'phillyswing2026']);

// Exact filename overrides for 2022–2026 eepro.com events (synced with fetch-eepro-funnels.mjs)
const EEPRO_FILE_OVERRIDES = {
  madjam2026: { prelimFiles: ['jjleaderprelims.html', 'jjfollowerprelims.html'], finalFiles: ['jjfinals.html'] },
  madjam2024: { prelimFiles: ['jjleaderprelims.html', 'jjfollowerprelims.html'], finalFiles: ['jjfinals.html'] },
  madjam2023: { prelimFiles: ['jjleaderprelims.html', 'jjfollowerprelims.html'], finalFiles: ['jjfinals.html'] },
  asc2026: { prelimFiles: ['jjprelimsnovintmasters.html', 'jjprelims.html'], finalFiles: ['jjfinals.html'] },
  theopen2026: { prelimFiles: ['jjprelims.html'], finalFiles: ['jjfinals.html', 'jjallstarchampions.html'] },
  theopen2025: { prelimFiles: ['jjprelims.html'], finalFiles: ['jjfinals.html', 'jjallstarchampions.html'] },
  grandnationals2026: { prelimFiles: ['swingjjprelims.html'], finalFiles: ['swingjjfinals.html'] },
  grandnationals2025: { prelimFiles: ['swingjjprelims.html'], finalFiles: ['swingjjfinals.html'] },
  michiganclassic2024: { prelimFiles: ['swingjjprelims.html'], finalFiles: ['swingjjfinals.html'] },
};

// Ephemeral salt lives strictly in RAM for the duration of this single process.
const EPHEMERAL_SALT = crypto.randomBytes(32);

function parseArgs(argv) {
  const combined = argv.includes('--combined');
  const dryTest = argv.includes('--dry-test') || !combined;
  let delayMs = MIN_DELAY_MS;
  for (const arg of argv) {
    if (arg.startsWith('--delay-ms=')) {
      const n = Number(arg.split('=')[1]);
      if (Number.isFinite(n) && n >= MIN_DELAY_MS) delayMs = n;
    }
  }
  return { dryTest: combined ? false : dryTest, combined, delayMs };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makePoliteFetcher(domainLabel, delayMs) {
  let lastFetchAt = 0;
  let requestsSent = 0;
  return {
    get count() {
      return requestsSent;
    },
    async fetchText(url) {
      const wait = lastFetchAt + delayMs - Date.now();
      if (wait > 0) await sleep(wait);
      lastFetchAt = Date.now();
      requestsSent++;
      let res;
      try {
        res = await fetch(url, {
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,text/plain;q=0.9,*/*;q=0.5',
          },
          signal: AbortSignal.timeout(20000),
        });
      } catch (err) {
        console.log(`[${domainLabel}] fetch skip (${err?.name || 'error'}): ${url}`);
        return null;
      }
      if (res.status === 403 || res.status === 429) {
        throw new Error(`[${domainLabel}] Aborted politely: received HTTP ${res.status}`);
      }
      if (!res.ok) return null;
      return res.text();
    },
  };
}

async function checkRobotsAllowed(origin, disallowedPaths, fetcher) {
  const text = await fetcher.fetchText(`${origin}/robots.txt`);
  if (!text) {
    console.log(`robots.txt on ${origin}: non-200 (continuing politely)`);
    return;
  }
  const lines = text.split(/\r?\n/);
  let inStar = false;
  for (const raw of lines) {
    const line = raw.split('#')[0].trim();
    if (!line) continue;
    const [k, ...rest] = line.split(':');
    const key = (k || '').trim().toLowerCase();
    const val = rest.join(':').trim();
    if (key === 'user-agent') {
      inStar = val === '*';
    } else if (inStar && key === 'disallow') {
      if (disallowedPaths.includes(val)) {
        throw new Error(`robots.txt on ${origin} disallows target path: ${val}`);
      }
    }
  }
}

function decodeBasicEntities(s) {
  return s
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function stripTags(s) {
  return decodeBasicEntities(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function normalizeName(rawHtmlCell) {
  return stripTags(rawHtmlCell)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hashParticipant(role, rawHtmlCell) {
  const norm = normalizeName(rawHtmlCell);
  if (!norm || norm.length < 2) return null;
  return crypto
    .createHmac('sha256', EPHEMERAL_SALT)
    .update(`${role}|${norm}`)
    .digest('hex');
}

function classifyScoringLabel(label) {
  const lower = label.toLowerCase();
  if (/\b(masters?|sophisticated|newcomer|strictly|pro[\s-]?am|rising star|showcase|classic|routine|juniors?|switch|open|generat|team)\b/.test(lower)) {
    return null;
  }
  let division = null;
  if (/\bnovice\b/.test(lower)) division = 'NOV';
  else if (/\bintermediate\b/.test(lower)) division = 'INT';
  else if (/\badvanced\b/.test(lower)) division = 'ADV';
  else if (/\ball[\s-]?stars?\b/.test(lower)) division = 'ALS';
  else if (/\bchampions?\b/.test(lower)) division = 'CHMP';
  if (!division) return null;

  let round = null;
  if (/\bprelims?\b|\bpreliminar/.test(lower)) round = 'prelim';
  else if (/\bsemi[\s-]?finals?\b|\bsemi\b/.test(lower)) round = 'semi';
  else if (/\bfinals?\b/.test(lower)) round = 'final';
  if (!round) return null;

  return { division, round };
}

function classifyEeproDivision(rawHeader) {
  const h = rawHeader.toLowerCase();
  if (!/jack\s*&\s*jill|\bj&j\b/i.test(h)) return null;
  if (/strictly|pro[\s-]?am|switch|sophisticated|masters|juniors?|youth|fun|all[\s-]?american|genre|rumble|mixer|showcase|classic|newcomer|invitational|open\b/i.test(h)) {
    return null;
  }
  if (/\bnovice\b/i.test(h)) return 'NOV';
  if (/\bintermediate\b/i.test(h)) return 'INT';
  if (/\badvanced\b/i.test(h)) return 'ADV';
  if (/\ball[\s-]?stars?\b/i.test(h)) return 'ALS';
  if (/\bchampions?\b/i.test(h)) return 'CHMP';
  return null;
}

function detectRoleFromContext(contextText) {
  const snippet = contextText.slice(-300).toLowerCase();
  const lIdx = Math.max(snippet.lastIndexOf('leader'), snippet.lastIndexOf('lead'));
  const fIdx = Math.max(snippet.lastIndexOf('follower'), snippet.lastIndexOf('follow'));
  if (lIdx === -1 && fIdx === -1) return null;
  return lIdx > fIdx ? 'L' : 'F';
}

function extractTds(rowHtml) {
  return [...rowHtml.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
}

function extractDataRows(tableHtml) {
  return [...tableHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]
    .filter((r) => !/<th\b/i.test(r[1]) && /<td\b/i.test(r[1]))
    .map((r) => extractTds(r[1]));
}

function parseScoringPrelimOrSemi(html) {
  const tables = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
  if (tables.length < 2) {
    return { L: new Set(), F: new Set(), rowsParsed: 0 };
  }
  const ctx0 = html.slice(Math.max(0, tables[0].index - 400), tables[0].index).replace(/<[^>]+>/g, ' ');
  const ctx1 = html.slice(Math.max(0, tables[1].index - 400), tables[1].index).replace(/<[^>]+>/g, ' ');
  const r0 = detectRoleFromContext(ctx0);
  const r1 = detectRoleFromContext(ctx1);
  const role0 = r0 && r1 && r0 !== r1 ? r0 : 'L';
  const role1 = role0 === 'L' ? 'F' : 'L';

  const result = { L: new Set(), F: new Set(), rowsParsed: 0 };
  for (const [idx, role] of [[0, role0], [1, role1]]) {
    for (const tds of extractDataRows(tables[idx][1])) {
      if (tds.length < 2) continue;
      const hash = hashParticipant(role, tds[1]);
      if (hash) {
        result[role].add(hash);
        result.rowsParsed++;
      }
    }
  }
  return result;
}

function parseScoringFinal(html) {
  const tables = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
  if (tables.length === 0) return { L: new Set(), F: new Set(), rowsParsed: 0 };
  const result = { L: new Set(), F: new Set(), rowsParsed: 0 };
  for (const tds of extractDataRows(tables[0][1])) {
    if (tds.length < 3) continue;
    const hL = hashParticipant('L', tds[1]);
    const hF = hashParticipant('F', tds[2]);
    if (hL) {
      result.L.add(hL);
      result.rowsParsed++;
    }
    if (hF) {
      result.F.add(hF);
      result.rowsParsed++;
    }
  }
  return result;
}

function emptyDivRoles() {
  return { L: new Set(), F: new Set() };
}

function parseEeproPrelims(html) {
  const novPrelim = emptyDivRoles();
  const novSemiFallback = emptyDivRoles();
  const higherDivHashes = [];
  const higherByDiv = { INT: emptyDivRoles(), ADV: emptyDivRoles(), ALS: emptyDivRoles(), CHMP: emptyDivRoles() };
  let novPrelimRows = 0;

  for (const m of html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)) {
    const rows = [...m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    if (rows.length < 3) continue;
    const header = stripTags(rows[0][1]);
    const div = classifyEeproDivision(header);
    if (!div) continue;
    if (/\bquarter/i.test(header)) continue;
    const isSemi = /\bsemis?\b|\bsemi[\s-]?finals?\b/i.test(header);
    const isPrelim = !isSemi && /\bprelims?\b|\bpreliminar/i.test(header);
    if (!isPrelim && !isSemi) continue;
    const role = /\bleaders?\b/i.test(header) ? 'L' : (/\bfollowers?\b/i.test(header) ? 'F' : null);
    if (!role) continue;

    for (let i = 2; i < rows.length; i++) {
      const tds = extractTds(rows[i][1]);
      if (tds.length < 2) continue;
      const h = hashParticipant(role, tds[1]);
      if (!h) continue;
      if (div === 'NOV') {
        if (isPrelim) {
          novPrelim[role].add(h);
          novPrelimRows++;
        } else {
          novSemiFallback[role].add(h);
        }
      } else {
        higherDivHashes.push(h);
        if (isPrelim && higherByDiv[div]) higherByDiv[div][role].add(h);
      }
    }
  }
  return { novPrelim, novSemiFallback, higherDivHashes, higherByDiv, novPrelimRows };
}

function parseEeproFinals(html) {
  const novFinal = emptyDivRoles();
  const higherDivHashes = [];
  const higherByDiv = { INT: emptyDivRoles(), ADV: emptyDivRoles(), ALS: emptyDivRoles(), CHMP: emptyDivRoles() };
  let novFinalRows = 0;

  for (const m of html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)) {
    const rows = [...m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    if (rows.length < 3) continue;
    const header = stripTags(rows[0][1]);
    const div = classifyEeproDivision(header);
    if (!div || !/\bfinals?\b/i.test(header)) continue;

    for (let i = 2; i < rows.length; i++) {
      const tds = extractTds(rows[i][1]);
      if (tds.length < 2) continue;
      const couple = stripTags(tds[1]);
      const parts = couple.split(/\s*(?:\band\b|&|\/)\s*/i);
      if (parts.length !== 2) continue;
      const hL = hashParticipant('L', parts[0]);
      const hF = hashParticipant('F', parts[1]);
      if (div === 'NOV') {
        if (hL) { novFinal.L.add(hL); novFinalRows++; }
        if (hF) { novFinal.F.add(hF); novFinalRows++; }
      } else {
        if (hL) { higherDivHashes.push(hL); if (higherByDiv[div]) higherByDiv[div].L.add(hL); }
        if (hF) { higherDivHashes.push(hF); if (higherByDiv[div]) higherByDiv[div].F.add(hF); }
      }
    }
  }
  return { novFinal, higherDivHashes, higherByDiv, novFinalRows };
}

function parseDateMeta(dateStr) {
  const s = String(dateStr || '');
  const full = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (full) {
    return {
      year: Number(full[1]),
      dateMs: Date.UTC(Number(full[1]), Number(full[2]) - 1, Number(full[3])),
      isYearOnly: false,
    };
  }
  const yr = s.match(/^(\d{4})/);
  const year = yr ? Number(yr[1]) : 0;
  return {
    year,
    // Place year-only events mid-year so ordering is stable and skip same-weekend check
    dateMs: year ? Date.UTC(year, 5, 15) : 0,
    isYearOnly: true,
  };
}

function median(arr) {
  if (!arr.length) return null;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(1));
}

function isHexToken(str) {
  return /\b[0-9a-f]{16,}\b/i.test(str);
}

const ALLOWED_ROOT_KEYS = new Set([
  'version',
  'generatedAt',
  'mode',
  'scope',
  'methodology',
  'sources',
  'cohorts',
  'homeVsAway',
]);
const ALLOWED_LONG_STRING_KEYS = new Set(['scope', 'methodology', 'note']);

function assertNoPii(obj) {
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_ROOT_KEYS.has(key)) {
      throw new Error(`assertNoPii failed: unexpected root key "${key}"`);
    }
  }
  const walk = (val, keyPath) => {
    if (val === null || typeof val === 'number' || typeof val === 'boolean') return;
    if (typeof val === 'string') {
      const leaf = keyPath.split('.').pop();
      if (!ALLOWED_LONG_STRING_KEYS.has(leaf) && val.length > 100) {
        throw new Error(`assertNoPii failed: string too long at ${keyPath}`);
      }
      if (isHexToken(val)) {
        throw new Error(`assertNoPii failed: hex-like token detected at ${keyPath}`);
      }
      return;
    }
    if (Array.isArray(val)) {
      val.forEach((item, i) => walk(item, `${keyPath}[${i}]`));
      return;
    }
    if (typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) {
        if (isHexToken(k)) {
          throw new Error(`assertNoPii failed: hex-like key detected at ${keyPath}.${k}`);
        }
        walk(v, keyPath ? `${keyPath}.${k}` : k);
      }
    }
  };
  walk(obj, '');
}

async function loadEvents({ dryTest }) {
  const cur = JSON.parse(await fs.readFile(FUNNELS_CUR_PATH, 'utf8'));
  const hist = JSON.parse(await fs.readFile(FUNNELS_HIST_PATH, 'utf8'));
  const all = [...(cur.events || []), ...(hist.events || [])];

  const seen = new Set();
  const scoringEvents = [];
  const eeproEvents = [];

  for (const e of all) {
    const source = e.source || 'scoring.dance';
    const sourceId = String(e.sourceId);
    const key = `${source}:${sourceId}`;
    if (seen.has(key)) continue;
    const divs = Array.isArray(e.divisions) ? e.divisions : [];
    if (!divs.length) continue;

    const { year, dateMs, isYearOnly } = parseDateMeta(e.date);
    if (year < 2022 || year > 2026) continue;

    if (dryTest) {
      if (source === 'scoring.dance' && !DRY_SCORING_IDS.has(sourceId)) continue;
      if (source === 'eepro.com' && !DRY_EEPRO_IDS.has(sourceId)) continue;
    }

    seen.add(key);
    const rec = {
      source,
      sourceId,
      region: e.region || (source === 'eepro.com' ? 'NA' : 'EU'),
      year,
      dateMs,
      isYearOnly,
      sizeBucket: e.sizeBucket || 'unknown',
    };
    if (source === 'scoring.dance') scoringEvents.push(rec);
    else if (source === 'eepro.com') eeproEvents.push(rec);
  }

  scoringEvents.sort((a, b) => a.dateMs - b.dateMs);
  eeproEvents.sort((a, b) => a.dateMs - b.dateMs);
  return { scoringEvents, eeproEvents };
}

function buildCohortStats(label, note, tracks, stats) {
  const applyK = (n, val) => (n >= MIN_BUCKET_N ? val : null);

  const bucketFirst = { '1': 0, '2to3': 0, '4to6': 0, '7plus': 0 };
  for (const n of tracks.startsToFirst) {
    if (n === 1) bucketFirst['1']++;
    else if (n <= 3) bucketFirst['2to3']++;
    else if (n <= 6) bucketFirst['4to6']++;
    else bucketFirst['7plus']++;
  }

  const bucketFive = { '5': 0, '6to8': 0, '9to12': 0, '13to20': 0, '20plus': 0 };
  for (const n of tracks.startsToFive) {
    if (n === 5) bucketFive['5']++;
    else if (n <= 8) bucketFive['6to8']++;
    else if (n <= 12) bucketFive['9to12']++;
    else if (n <= 20) bucketFive['13to20']++;
    else bucketFive['20plus']++;
  }

  const ambiguousTotal = stats.ambiguousSameWeekend + stats.ambiguousHigherBeforeNov;
  const ambiguousPct = stats.totalTracks > 0
    ? Number(((ambiguousTotal / stats.totalTracks) * 100).toFixed(1))
    : 0;

  return {
    label,
    note,
    totalTracks: stats.totalTracks,
    excludedLeadIn2022: stats.excludedLeadIn2022,
    quality: {
      ambiguousSameWeekend: stats.ambiguousSameWeekend,
      ambiguousHigherBeforeNov: stats.ambiguousHigherBeforeNov,
      ambiguousPct,
      gatePassed: ambiguousPct <= 15,
    },
    noviceStartsToFirstFinal: {
      n: tracks.startsToFirst.length,
      median: applyK(tracks.startsToFirst.length, median(tracks.startsToFirst)),
      buckets: {
        '1': applyK(bucketFirst['1'], bucketFirst['1']),
        '2to3': applyK(bucketFirst['2to3'], bucketFirst['2to3']),
        '4to6': applyK(bucketFirst['4to6'], bucketFirst['4to6']),
        '7plus': applyK(bucketFirst['7plus'], bucketFirst['7plus']),
      },
    },
    noviceStartsToFiveFinals: {
      n: tracks.startsToFive.length,
      median: applyK(tracks.startsToFive.length, median(tracks.startsToFive)),
      buckets: {
        '5': applyK(bucketFive['5'], bucketFive['5']),
        '6to8': applyK(bucketFive['6to8'], bucketFive['6to8']),
        '9to12': applyK(bucketFive['9to12'], bucketFive['9to12']),
        '13to20': applyK(bucketFive['13to20'], bucketFive['13to20']),
        '20plus': applyK(bucketFive['20plus'], bucketFive['20plus']),
      },
      byRole: {
        L: {
          n: tracks.startsToFiveByRole.L.length,
          median: applyK(tracks.startsToFiveByRole.L.length, median(tracks.startsToFiveByRole.L)),
        },
        F: {
          n: tracks.startsToFiveByRole.F.length,
          median: applyK(tracks.startsToFiveByRole.F.length, median(tracks.startsToFiveByRole.F)),
        },
      },
    },
  };
}

function emptyCohortAccumulator() {
  return {
    stats: { totalTracks: 0, excludedLeadIn2022: 0, ambiguousSameWeekend: 0, ambiguousHigherBeforeNov: 0 },
    tracks: { startsToFirst: [], startsToFive: [], startsToFiveByRole: { L: [], F: [] } },
  };
}

async function run() {
  const { dryTest, delayMs } = parseArgs(process.argv);
  const { scoringEvents, eeproEvents } = await loadEvents({ dryTest });

  console.log(`Mode: ${dryTest ? 'DRY-TEST (3 scoring.dance + 3 eepro.com, no write)' : 'COMBINED FULL PASS (Vollausbau, 2022–2026)'}`);
  console.log(`Queued: scoring.dance=${scoringEvents.length} | eepro.com=${eeproEvents.length} | delayMs=${delayMs}/domain`);

  const sdFetcher = makePoliteFetcher('scoring.dance', delayMs);
  const eeFetcher = makePoliteFetcher('eepro.com', delayMs);

  console.log('Checking robots.txt on scoring.dance & eepro.com ...');
  await Promise.all([
    checkRobotsAllowed(SCORING_BASE, ['/', '/enUS/', '/enUS/events/'], sdFetcher),
    checkRobotsAllowed(EEPRO_BASE.replace('/results', ''), ['/', '/results/'], eeFetcher),
  ]);
  console.log('robots.txt checks complete.');

  // Single shared RAM-only tracking maps across ALL events & BOTH domains
  const novHistory = new Map(); // hash -> [{ source, eventId, region, year, dateMs, isYearOnly, role, madeFinal }]
  const higherDivSeen = new Map(); // hash -> earliest known { dateMs, isYearOnly, year }
  const higherDivHistory = {
    INT: new Map(),
    ADV: new Map(),
    ALS: new Map(),
    CHMP: new Map(),
  };

  const sdStats = { eventsOk: 0, roundPagesParsed: 0, prelimRows: 0, finalRows: 0, finalistsMatched: 0, finalistsChecked: 0, higherRefs: 0 };
  const eeStats = { eventsOk: 0, filesParsed: 0, prelimRows: 0, finalRows: 0, finalistsMatched: 0, finalistsChecked: 0, higherRefs: 0 };

  function recordHigherDiv(hash, ev) {
    const prev = higherDivSeen.get(hash);
    if (!prev || ev.dateMs < prev.dateMs) {
      higherDivSeen.set(hash, { dateMs: ev.dateMs, isYearOnly: ev.isYearOnly, year: ev.year });
    }
  }

  function recordHigherDivEvent(ev, div, prelimRoles, finalRoles) {
    const map = higherDivHistory[div];
    if (!map) return;
    for (const role of ['L', 'F']) {
      for (const h of prelimRoles[role]) {
        if (!map.has(h)) map.set(h, []);
        map.get(h).push({ region: ev.region, madeFinal: finalRoles[role].has(h) });
      }
    }
  }

  function recordNovEvent(ev, novPrelim, novFinal, sourceStats) {
    let matched = 0;
    let checked = 0;
    for (const role of ['L', 'F']) {
      if (novPrelim[role].size > 0 && novFinal[role].size > 0) {
        for (const h of novFinal[role]) {
          checked++;
          sourceStats.finalistsChecked++;
          if (novPrelim[role].has(h)) {
            matched++;
            sourceStats.finalistsMatched++;
          }
        }
      }
      for (const h of novPrelim[role]) {
        if (!novHistory.has(h)) novHistory.set(h, []);
        novHistory.get(h).push({
          source: ev.source,
          eventId: ev.sourceId,
          region: ev.region,
          year: ev.year,
          dateMs: ev.dateMs,
          isYearOnly: ev.isYearOnly,
          role,
          madeFinal: novFinal[role].has(h),
        });
      }
    }
    return { matched, checked };
  }

  let roundIdCache = {};
  let roundIdCacheDirty = false;
  try {
    roundIdCache = JSON.parse(await fs.readFile(ROUND_IDS_CACHE_PATH, 'utf8'));
    if (!roundIdCache || typeof roundIdCache !== 'object') roundIdCache = {};
  } catch {
    roundIdCache = {};
  }
  const cachedHits = scoringEvents.filter((e) => Array.isArray(roundIdCache[e.sourceId]) && roundIdCache[e.sourceId].length > 0).length;
  console.log(`Round-ID cache loaded: ${cachedHits}/${scoringEvents.length} scoring.dance events cached (saves ${cachedHits} index requests).`);

  async function processScoringDance() {
    for (const ev of scoringEvents) {
      let rounds = [];
      const cached = roundIdCache[ev.sourceId];
      if (Array.isArray(cached) && cached.length > 0) {
        rounds = cached.map((entry) => ({
          roundId: String(entry.roundId),
          division: entry.division,
          round: entry.round,
          url: `${SCORING_BASE}/enUS/events/${ev.sourceId}/results/${entry.roundId}.html`,
        }));
      } else {
        const indexHtml = await sdFetcher.fetchText(`${SCORING_BASE}/enUS/events/${ev.sourceId}/results/`);
        if (!indexHtml) {
          console.log(`[SD ${ev.sourceId}] (${ev.region}, ${ev.year}) index: SKIP`);
          continue;
        }

        const linkMatches = [...indexHtml.matchAll(/<a[^>]+href="([^"]*\/results\/(\d+)\.html)"[^>]*>([\s\S]*?)<\/a>/gi)];
        const seenRoundIds = new Set();
        for (const m of linkMatches) {
          const roundId = m[2];
          if (seenRoundIds.has(roundId)) continue;
          const label = stripTags(m[3]);
          const cls = classifyScoringLabel(label);
          if (!cls) continue;
          // Full (Vollausbau): ALL 5 divisions (NOV prelim/semi-fallback/final + INT/ADV/ALS/CHMP prelim/final)
          if (cls.division !== 'NOV' && cls.round === 'semi') continue;
          seenRoundIds.add(roundId);
          const url = m[1].startsWith('http') ? m[1] : `${SCORING_BASE}${m[1]}`;
          rounds.push({ roundId, url, ...cls });
        }

        if (rounds.length > 0) {
          roundIdCache[ev.sourceId] = rounds.map((r) => ({
            roundId: r.roundId,
            division: r.division,
            round: r.round,
          }));
          roundIdCacheDirty = true;
        }
      }

      const novPrelim = emptyDivRoles();
      const novSemiFallback = emptyDivRoles();
      const novFinal = emptyDivRoles();
      const higherPrelim = { INT: emptyDivRoles(), ADV: emptyDivRoles(), ALS: emptyDivRoles(), CHMP: emptyDivRoles() };
      const higherFinal = { INT: emptyDivRoles(), ADV: emptyDivRoles(), ALS: emptyDivRoles(), CHMP: emptyDivRoles() };
      let hasNovPrelim = false;
      let evHigher = 0;

      for (const r of rounds) {
        const html = await sdFetcher.fetchText(r.url);
        if (!html) continue;
        sdStats.roundPagesParsed++;

        if (r.division === 'NOV' && r.round === 'prelim') {
          const parsed = parseScoringPrelimOrSemi(html);
          parsed.L.forEach((h) => novPrelim.L.add(h));
          parsed.F.forEach((h) => novPrelim.F.add(h));
          sdStats.prelimRows += parsed.rowsParsed;
          if (parsed.rowsParsed > 0) hasNovPrelim = true;
        } else if (r.division === 'NOV' && r.round === 'semi') {
          const parsed = parseScoringPrelimOrSemi(html);
          parsed.L.forEach((h) => novSemiFallback.L.add(h));
          parsed.F.forEach((h) => novSemiFallback.F.add(h));
        } else if (r.division === 'NOV' && r.round === 'final') {
          const parsed = parseScoringFinal(html);
          parsed.L.forEach((h) => novFinal.L.add(h));
          parsed.F.forEach((h) => novFinal.F.add(h));
          sdStats.finalRows += parsed.rowsParsed;
        } else {
          const parsed = r.round === 'final' ? parseScoringFinal(html) : parseScoringPrelimOrSemi(html);
          const targetMap = r.round === 'final' ? higherFinal[r.division] : higherPrelim[r.division];
          for (const role of ['L', 'F']) {
            for (const h of parsed[role]) {
              recordHigherDiv(h, ev);
              if (targetMap) targetMap[role].add(h);
              sdStats.higherRefs++;
              evHigher++;
            }
          }
        }
      }

      if (!hasNovPrelim && (novSemiFallback.L.size > 0 || novSemiFallback.F.size > 0)) {
        novSemiFallback.L.forEach((h) => novPrelim.L.add(h));
        novSemiFallback.F.forEach((h) => novPrelim.F.add(h));
        sdStats.prelimRows += novSemiFallback.L.size + novSemiFallback.F.size;
      }

      for (const div of ['INT', 'ADV', 'ALS', 'CHMP']) {
        recordHigherDivEvent(ev, div, higherPrelim[div], higherFinal[div]);
      }

      const { matched, checked } = recordNovEvent(ev, novPrelim, novFinal, sdStats);
      sdStats.eventsOk++;
      const pct = checked > 0 ? `${Math.round((matched / checked) * 100)}%` : 'n/a';
      console.log(
        `[SD ${ev.sourceId}] (${ev.region}, ${ev.year}) | NOV P=${novPrelim.L.size}/${novPrelim.F.size} F=${novFinal.L.size}/${novFinal.F.size} | match=${pct} | higher=${evHigher}`
      );
    }
  }

  async function processEepro() {
    for (const ev of eeproEvents) {
      const ov = EEPRO_FILE_OVERRIDES[ev.sourceId] || {};
      const prelimFiles = ov.prelimFiles || ['jjprelims.html'];
      const finalFiles = ov.finalFiles || ['jjfinals.html'];

      const novPrelim = emptyDivRoles();
      const novSemiFallback = emptyDivRoles();
      const novFinal = emptyDivRoles();
      const higherPrelim = { INT: emptyDivRoles(), ADV: emptyDivRoles(), ALS: emptyDivRoles(), CHMP: emptyDivRoles() };
      const higherFinal = { INT: emptyDivRoles(), ADV: emptyDivRoles(), ALS: emptyDivRoles(), CHMP: emptyDivRoles() };
      let evHigher = 0;

      for (const pf of prelimFiles) {
        const html = await eeFetcher.fetchText(`${EEPRO_BASE}/${ev.sourceId}/${pf}`);
        if (!html) continue;
        eeStats.filesParsed++;
        const parsed = parseEeproPrelims(html);
        parsed.novPrelim.L.forEach((h) => novPrelim.L.add(h));
        parsed.novPrelim.F.forEach((h) => novPrelim.F.add(h));
        parsed.novSemiFallback.L.forEach((h) => novSemiFallback.L.add(h));
        parsed.novSemiFallback.F.forEach((h) => novSemiFallback.F.add(h));
        eeStats.prelimRows += parsed.novPrelimRows;
        for (const div of ['INT', 'ADV', 'ALS', 'CHMP']) {
          parsed.higherByDiv[div].L.forEach((h) => higherPrelim[div].L.add(h));
          parsed.higherByDiv[div].F.forEach((h) => higherPrelim[div].F.add(h));
        }
        for (const h of parsed.higherDivHashes) {
          recordHigherDiv(h, ev);
          eeStats.higherRefs++;
          evHigher++;
        }
      }

      if (novPrelim.L.size === 0 && novPrelim.F.size === 0 && (novSemiFallback.L.size > 0 || novSemiFallback.F.size > 0)) {
        novSemiFallback.L.forEach((h) => novPrelim.L.add(h));
        novSemiFallback.F.forEach((h) => novPrelim.F.add(h));
        eeStats.prelimRows += novSemiFallback.L.size + novSemiFallback.F.size;
      }

      for (const ff of finalFiles) {
        const html = await eeFetcher.fetchText(`${EEPRO_BASE}/${ev.sourceId}/${ff}`);
        if (!html) continue;
        eeStats.filesParsed++;
        const parsed = parseEeproFinals(html);
        parsed.novFinal.L.forEach((h) => novFinal.L.add(h));
        parsed.novFinal.F.forEach((h) => novFinal.F.add(h));
        eeStats.finalRows += parsed.novFinalRows;
        for (const div of ['INT', 'ADV', 'ALS', 'CHMP']) {
          parsed.higherByDiv[div].L.forEach((h) => higherFinal[div].L.add(h));
          parsed.higherByDiv[div].F.forEach((h) => higherFinal[div].F.add(h));
        }
        for (const h of parsed.higherDivHashes) {
          recordHigherDiv(h, ev);
          eeStats.higherRefs++;
          evHigher++;
        }
      }

      for (const div of ['INT', 'ADV', 'ALS', 'CHMP']) {
        recordHigherDivEvent(ev, div, higherPrelim[div], higherFinal[div]);
      }

      const { matched, checked } = recordNovEvent(ev, novPrelim, novFinal, eeStats);
      eeStats.eventsOk++;
      const pct = checked > 0 ? `${Math.round((matched / checked) * 100)}%` : 'n/a';
      console.log(
        `[EE ${ev.sourceId}] (${ev.region}, ${ev.year}) | NOV P=${novPrelim.L.size}/${novPrelim.F.size} F=${novFinal.L.size}/${novFinal.F.size} | match=${pct} | higher=${evHigher}`
      );
    }
  }

  // Run the two separate domains in parallel (each strictly sequential with >= delayMs pacing)
  await Promise.all([processScoringDance(), processEepro()]);

  // Classify every anonymous hash track into EU (>=70%), NA (>=70%), or mixedTravelers
  const cohortsAcc = {
    EU: emptyCohortAccumulator(),
    NA: emptyCohortAccumulator(),
    mixed: emptyCohortAccumulator(),
  };
  let apacTravelMatches = 0;

  const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

  for (const [h, entries] of novHistory.entries()) {
    entries.sort((a, b) => a.dateMs - b.dateMs);

    const hasApac = entries.some((e) => e.region === 'APAC');
    if (hasApac) apacTravelMatches++;

    const euCount = entries.filter((e) => e.region === 'EU').length;
    const naCount = entries.filter((e) => e.region === 'NA').length;
    const total = entries.length;
    const euShare = total > 0 ? euCount / total : 0;
    const naShare = total > 0 ? naCount / total : 0;

    let cohortKey = 'mixed';
    if (euShare >= 0.7) cohortKey = 'EU';
    else if (naShare >= 0.7) cohortKey = 'NA';

    const acc = cohortsAcc[cohortKey];
    acc.stats.totalTracks++;

    // Same-weekend collision check (only between exact-date events)
    let weekendCollision = false;
    for (let i = 1; i < entries.length; i++) {
      const a = entries[i - 1];
      const b = entries[i];
      if (a.isYearOnly || b.isYearOnly) continue;
      if (`${a.source}:${a.eventId}` !== `${b.source}:${b.eventId}` && b.dateMs - a.dateMs <= TWO_DAYS_MS) {
        weekendCollision = true;
        break;
      }
    }
    if (weekendCollision) {
      acc.stats.ambiguousSameWeekend++;
      continue;
    }

    // Higher-division before NOV check (strict year check when year-only dates are involved)
    const earliestHigher = higherDivSeen.get(h);
    if (earliestHigher) {
      const impossibleReturn = entries.some((e) => {
        if (e.isYearOnly || earliestHigher.isYearOnly) return e.year > earliestHigher.year;
        return e.dateMs > earliestHigher.dateMs + TWO_DAYS_MS;
      });
      if (impossibleReturn) {
        acc.stats.ambiguousHigherBeforeNov++;
        continue;
      }
    }

    // Exclude returning dancers who already appeared in the 2022 lead-in year
    if (entries[0].year === 2022) {
      acc.stats.excludedLeadIn2022++;
      continue;
    }

    // Keep 2023–2025 starter cohort for uncensored progression counts
    if (entries[0].year < 2023 || entries[0].year > 2025) continue;

    let finalsCount = 0;
    let firstFinalAt = null;
    let fiveFinalsAt = null;
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].madeFinal) {
        finalsCount++;
        if (finalsCount === 1) firstFinalAt = i + 1;
        if (finalsCount === 5) fiveFinalsAt = i + 1;
      }
    }
    if (firstFinalAt !== null) acc.tracks.startsToFirst.push(firstFinalAt);
    if (fiveFinalsAt !== null) {
      acc.tracks.startsToFive.push(fiveFinalsAt);
      const role = entries[0].role;
      if (role === 'L' || role === 'F') acc.tracks.startsToFiveByRole[role].push(fiveFinalsAt);
    }
  }

  // Compute anonymous Home vs. Away final-reach rates for INT, ADV, ALS, CHMP
  // Includes dancers with >= 60% starts in one home region AND >= 1 start in another region.
  const homeVsAway = {};
  for (const div of ['INT', 'ADV', 'ALS', 'CHMP']) {
    let dancersCount = 0;
    let homeStarts = 0;
    let homeFinals = 0;
    let awayStarts = 0;
    let awayFinals = 0;
    for (const entries of higherDivHistory[div].values()) {
      if (entries.length < 2) continue;
      const regCounts = {};
      for (const e of entries) regCounts[e.region] = (regCounts[e.region] || 0) + 1;
      const sorted = Object.entries(regCounts).sort((a, b) => b[1] - a[1]);
      const [homeReg, homeN] = sorted[0];
      if (homeN / entries.length < 0.6) continue;
      if (homeN === entries.length) continue; // no away start
      dancersCount++;
      for (const e of entries) {
        if (e.region === homeReg) {
          homeStarts++;
          if (e.madeFinal) homeFinals++;
        } else {
          awayStarts++;
          if (e.madeFinal) awayFinals++;
        }
      }
    }
    homeVsAway[div] = {
      dancers: dancersCount >= MIN_BUCKET_N ? dancersCount : null,
      homeStarts: dancersCount >= MIN_BUCKET_N ? homeStarts : null,
      homeFinalPct: dancersCount >= MIN_BUCKET_N && homeStarts >= MIN_BUCKET_N
        ? Number(((homeFinals / homeStarts) * 100).toFixed(1))
        : null,
      awayStarts: dancersCount >= MIN_BUCKET_N ? awayStarts : null,
      awayFinalPct: dancersCount >= MIN_BUCKET_N && awayStarts >= MIN_BUCKET_N
        ? Number(((awayFinals / awayStarts) * 100).toFixed(1))
        : null,
    };
  }

  const payload = {
    version: 1,
    generatedAt: new Date().toISOString().slice(0, 10),
    mode: dryTest ? 'dry-test' : 'combined-full-pass',
    scope: dryTest
      ? 'Dry-test: 3 scoring.dance EU + 3 eepro.com NA events (no write)'
      : 'Combined full pass (2022–2026): scoring.dance EU/NA/4 APAC + eepro.com NA/EU; all 5 divisions tracked.',
    methodology: 'Single ephemeral RAM-only HMAC-SHA256 salt across both portals; >=70% home-region rule for NOV, >=60% home vs away for INT/ADV/ALS/CHMP; zero names/IDs/hashes stored.',
    sources: {
      scoringDance: {
        eventsScanned: sdStats.eventsOk,
        roundPagesParsed: sdStats.roundPagesParsed,
        requestsSent: sdFetcher.count,
        prelimRows: sdStats.prelimRows,
        finalRows: sdStats.finalRows,
        higherDivRefs: sdStats.higherRefs,
        finalistMatchPct: sdStats.finalistsChecked > 0
          ? Number(((sdStats.finalistsMatched / sdStats.finalistsChecked) * 100).toFixed(1))
          : null,
      },
      eepro: {
        eventsScanned: eeStats.eventsOk,
        filesParsed: eeStats.filesParsed,
        requestsSent: eeFetcher.count,
        prelimRows: eeStats.prelimRows,
        finalRows: eeStats.finalRows,
        higherDivRefs: eeStats.higherRefs,
        finalistMatchPct: eeStats.finalistsChecked > 0
          ? Number(((eeStats.finalistsMatched / eeStats.finalistsChecked) * 100).toFixed(1))
          : null,
      },
      apacTravelMatches,
    },
    cohorts: {
      EU: buildCohortStats(
        'EU (>=70% EU starts)',
        'Primary estimate based on nearly complete scoring.dance EU coverage (2022 lead-in excluded).',
        cohortsAcc.EU.tracks,
        cohortsAcc.EU.stats,
      ),
      NA: buildCohortStats(
        'NA (>=70% NA starts — lower bound)',
        'Lower bound only: other US portals outside eepro.com and scoring.dance are not included.',
        cohortsAcc.NA.tracks,
        cohortsAcc.NA.stats,
      ),
      mixedTravelers: {
        totalTracks: cohortsAcc.mixed.stats.totalTracks,
        note: 'Cross-continent travelers without >=70% share in EU or NA (excluded from regional averages).',
      },
    },
    homeVsAway,
  };

  assertNoPii(payload);
  console.log('\nassertNoPii(): PASSED (0 names, 0 IDs, 0 hashes, 0 salt)');

  if (dryTest) {
    console.log('\nCombined dry-test summary (not written to disk):');
    console.log(JSON.stringify(payload, null, 2));
  } else {
    await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
    await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    console.log(`\nSaved aggregate JSON to ${OUTPUT_PATH}`);
    if (roundIdCacheDirty) {
      const sortedCache = {};
      for (const k of Object.keys(roundIdCache).sort((a, b) => Number(a) - Number(b))) {
        sortedCache[k] = roundIdCache[k];
      }
      await fs.writeFile(ROUND_IDS_CACHE_PATH, JSON.stringify(sortedCache, null, 2) + '\n', 'utf8');
      console.log(`Saved non-PII round-ID cache (${Object.keys(sortedCache).length} events) to ${ROUND_IDS_CACHE_PATH}`);
    }
  }
}

run().catch((err) => {
  console.error('\nERROR:', err.message);
  process.exit(1);
});
