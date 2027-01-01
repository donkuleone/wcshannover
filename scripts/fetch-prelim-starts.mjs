#!/usr/bin/env node
/**
 * Zero-PII-at-Rest prelim-starts sampler for scoring.dance (EU pilot 2022–2026).
 *
 * Implements all guardrails from docs/data-insights-prelim-starts-konzept.md:
 *  - Ephemeral HMAC-SHA256 salt generated exclusively in RAM (crypto.randomBytes(32))
 *  - Plaintext competitor names are hashed and discarded on the same line
 *  - No raw HTML cached to disk (not even /tmp)
 *  - Zero-PII logging: only event IDs, round types, HTTP status, and integer counts
 *  - Programmatic assertNoPii() allowlist check before any JSON output
 *  - k-anonymity (n >= 10) for published aggregate cells
 *  - robots.txt check, transparent User-Agent, sequential >= 2000ms pacing, abort on 403/429
 *
 * Usage:
 *   node scripts/fetch-prelim-starts.mjs --dry-test       # 3 EU events (small/medium/large)
 *   node scripts/fetch-prelim-starts.mjs --pilot-eu       # Full EU 2022–2026 (scoring.dance)
 *   node scripts/fetch-prelim-starts.mjs --dry-test --delay-ms=2000
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const USER_AGENT = 'SugarPushCommunityInsights/1.0 (+https://sugarpush.dance/about/)';
const BASE_URL = 'https://scoring.dance';
const MIN_DELAY_MS = 2000;
const MIN_BUCKET_N = 10;

const FUNNELS_CUR_PATH = path.resolve('public/data/wsdc-round-funnels.json');
const FUNNELS_HIST_PATH = path.resolve('public/data/wsdc-round-funnels-historical.json');
const OUTPUT_PATH = path.resolve('public/data/wsdc-prelim-starts.json');

// Representative 3-event EU dry-test set (small, medium, large NOV prelim fields)
const DRY_TEST_IDS = new Set(['330', '268', '318']);

// Ephemeral salt lives strictly in RAM for the duration of this single process.
const EPHEMERAL_SALT = crypto.randomBytes(32);

function parseArgs(argv) {
  const dryTest = argv.includes('--dry-test') || !argv.includes('--pilot-eu');
  const pilotEu = argv.includes('--pilot-eu');
  let delayMs = MIN_DELAY_MS;
  for (const arg of argv) {
    if (arg.startsWith('--delay-ms=')) {
      const n = Number(arg.split('=')[1]);
      if (Number.isFinite(n) && n >= MIN_DELAY_MS) delayMs = n;
    }
  }
  return { dryTest: pilotEu ? false : dryTest, pilotEu, delayMs };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function checkRobotsAllowed() {
  const res = await fetch(`${BASE_URL}/robots.txt`, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) {
    throw new Error(`robots.txt check failed with HTTP ${res.status}`);
  }
  const text = await res.text();
  // Verify that User-agent: * does not globally disallow /enUS/events/ or /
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
      if (val === '/' || val === '/enUS/' || val === '/enUS/events/') {
        throw new Error(`robots.txt disallows target path: ${val}`);
      }
    }
  }
}

let lastFetchAt = 0;
async function politeFetch(url, delayMs) {
  const wait = lastFetchAt + delayMs - Date.now();
  if (wait > 0) await sleep(wait);
  lastFetchAt = Date.now();
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (res.status === 403 || res.status === 429) {
    throw new Error(`Aborted politely: received HTTP ${res.status}`);
  }
  if (!res.ok) {
    return null;
  }
  return res.text();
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

function normalizeName(rawHtmlCell) {
  const stripped = decodeBasicEntities(rawHtmlCell.replace(/<[^>]+>/g, ' '));
  return stripped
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
  const h = crypto
    .createHmac('sha256', EPHEMERAL_SALT)
    .update(`${role}|${norm}`)
    .digest('hex');
  return h;
}

function classifyCompLabel(label) {
  const lower = label.toLowerCase();
  // Exclude specialty / non-main Jack & Jill divisions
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

function extractRows(tableHtml) {
  return [...tableHtml.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/gi)]
    .filter((r) => !/<th\b/i.test(r[2]) && /<td\b/i.test(r[2]))
    .map((r) => ({
      cls: ((r[1].match(/class="([^"]+)"/i) || [])[1] || '').toLowerCase(),
      tds: extractTds(r[2]),
    }));
}

function parsePrelimOrSemiHashes(html) {
  const tables = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
  if (tables.length < 2) {
    return { L: new Set(), F: new Set(), rowsParsed: 0, tablesFound: tables.length };
  }
  const ctx0 = html.slice(Math.max(0, tables[0].index - 400), tables[0].index).replace(/<[^>]+>/g, ' ');
  const ctx1 = html.slice(Math.max(0, tables[1].index - 400), tables[1].index).replace(/<[^>]+>/g, ' ');
  const r0 = detectRoleFromContext(ctx0);
  const r1 = detectRoleFromContext(ctx1);
  const role0 = r0 && r1 && r0 !== r1 ? r0 : 'L';
  const role1 = role0 === 'L' ? 'F' : 'L';

  const result = { L: new Set(), F: new Set(), rowsParsed: 0, tablesFound: tables.length };
  for (const [idx, role] of [[0, role0], [1, role1]]) {
    const rows = extractRows(tables[idx][1]);
    for (const row of rows) {
      if (row.tds.length < 2) continue;
      const hash = hashParticipant(role, row.tds[1]);
      if (hash) {
        result[role].add(hash);
        result.rowsParsed++;
      }
    }
  }
  return result;
}

function parseFinalHashes(html) {
  const tables = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
  if (tables.length === 0) {
    return { L: new Set(), F: new Set(), rowsParsed: 0, tablesFound: 0 };
  }
  const result = { L: new Set(), F: new Set(), rowsParsed: 0, tablesFound: tables.length };
  const rows = extractRows(tables[0][1]);
  for (const row of rows) {
    if (row.tds.length < 3) continue;
    const hL = hashParticipant('L', row.tds[1]);
    const hF = hashParticipant('F', row.tds[2]);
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

function median(arr) {
  if (!arr.length) return null;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(1));
}

function parseDateMs(dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
  if (!m) return 0;
  return Date.UTC(Number(m[1]), Number(m[2] || 1) - 1, Number(m[3] || 1));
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
  'cohort',
  'quality',
  'noviceStartsToFirstFinal',
  'noviceStartsToFiveFinals',
]);
const ALLOWED_LONG_STRING_KEYS = new Set(['scope', 'methodology']);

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
      if (!ALLOWED_LONG_STRING_KEYS.has(leaf) && val.length > 80) {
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

async function loadEuEvents({ dryTest }) {
  const cur = JSON.parse(await fs.readFile(FUNNELS_CUR_PATH, 'utf8'));
  const hist = JSON.parse(await fs.readFile(FUNNELS_HIST_PATH, 'utf8'));
  const all = [...(cur.events || []), ...(hist.events || [])];

  const filtered = all
    .filter((e) => {
      if (e.region !== 'EU' || (e.source || 'scoring.dance') !== 'scoring.dance') return false;
      const year = Number(String(e.date || '').slice(0, 4));
      if (year < 2022 || year > 2026) return false;
      if (dryTest) return DRY_TEST_IDS.has(String(e.sourceId));
      return true;
    })
    .sort((a, b) => parseDateMs(a.date) - parseDateMs(b.date));

  // Deduplicate by sourceId
  const seen = new Set();
  const out = [];
  for (const e of filtered) {
    const id = String(e.sourceId);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      sourceId: id,
      date: String(e.date || ''),
      year: Number(String(e.date || '').slice(0, 4)),
      dateMs: parseDateMs(e.date),
      sizeBucket: e.sizeBucket || 'unknown',
    });
  }
  return out;
}

async function run() {
  const { dryTest, delayMs } = parseArgs(process.argv);
  const events = await loadEuEvents({ dryTest });
  if (events.length === 0) {
    throw new Error('No matching EU scoring.dance events found.');
  }

  console.log(`Mode: ${dryTest ? 'DRY-TEST (3 EU events, no write)' : 'PILOT-EU (2022–2026)'}`);
  console.log(`Events queued: ${events.length} | delayMs: ${delayMs}`);
  console.log(`Checking robots.txt at ${BASE_URL}/robots.txt ...`);
  await checkRobotsAllowed();
  console.log('robots.txt OK.');

  // Ephemeral RAM-only tracking maps (hash -> array of event appearances)
  // Zero plaintext names are stored anywhere.
  const novHistory = new Map(); // hash -> [{ eventId, dateMs, year, role, madeFinal }]
  const higherDivSeen = new Map(); // hash -> earliest dateMs seen in INT/ADV/ALS/CHMP

  let requestsSent = 1; // robots.txt
  let eventsOk = 0;
  let totalPrelimRows = 0;
  let totalFinalRows = 0;
  let finalistsMatchedInPrelim = 0;
  let finalistsTotalChecked = 0;
  let roundPagesParsed = 0;

  for (const ev of events) {
    const indexUrl = `${BASE_URL}/enUS/events/${ev.sourceId}/results/`;
    const indexHtml = await politeFetch(indexUrl, delayMs);
    requestsSent++;
    if (!indexHtml) {
      console.log(`[Event ${ev.sourceId}] index: SKIP (non-200)`);
      continue;
    }

    const linkMatches = [...indexHtml.matchAll(/<a[^>]+href="([^"]*\/results\/(\d+)\.html)"[^>]*>([\s\S]*?)<\/a>/gi)];
    const seenRoundIds = new Set();
    const rounds = [];
    for (const m of linkMatches) {
      const roundId = m[2];
      if (seenRoundIds.has(roundId)) continue;
      const label = m[3].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const cls = classifyCompLabel(label);
      if (!cls) continue;
      // We only need NOV (prelim/semi/final) + higher-div (prelim/final) for collision detection
      if (cls.division !== 'NOV' && cls.round === 'semi') continue;
      seenRoundIds.add(roundId);
      const url = m[1].startsWith('http') ? m[1] : `${BASE_URL}${m[1]}`;
      rounds.push({ roundId, url, ...cls });
    }

    const novPrelim = { L: new Set(), F: new Set() };
    const novFinal = { L: new Set(), F: new Set() };
    let hasNovPrelim = false;
    let hasNovFinal = false;
    let evHigherCount = 0;

    for (const r of rounds) {
      const html = await politeFetch(r.url, delayMs);
      requestsSent++;
      if (!html) continue;

      if (r.division === 'NOV' && r.round === 'prelim') {
        const parsed = parsePrelimOrSemiHashes(html);
        parsed.L.forEach((h) => novPrelim.L.add(h));
        parsed.F.forEach((h) => novPrelim.F.add(h));
        totalPrelimRows += parsed.rowsParsed;
        hasNovPrelim = parsed.rowsParsed > 0;
        roundPagesParsed++;
      } else if (r.division === 'NOV' && r.round === 'final') {
        const parsed = parseFinalHashes(html);
        parsed.L.forEach((h) => novFinal.L.add(h));
        parsed.F.forEach((h) => novFinal.F.add(h));
        totalFinalRows += parsed.rowsParsed;
        hasNovFinal = parsed.rowsParsed > 0;
        roundPagesParsed++;
      } else if (r.division === 'NOV' && r.round === 'semi') {
        // Fallback if direct-to-semi or missing prelim link
        const parsed = parsePrelimOrSemiHashes(html);
        if (!hasNovPrelim && parsed.rowsParsed > 0) {
          parsed.L.forEach((h) => novPrelim.L.add(h));
          parsed.F.forEach((h) => novPrelim.F.add(h));
          totalPrelimRows += parsed.rowsParsed;
          hasNovPrelim = true;
        }
        roundPagesParsed++;
      } else if (r.division !== 'NOV') {
        const parsed = r.round === 'final' ? parseFinalHashes(html) : parsePrelimOrSemiHashes(html);
        for (const role of ['L', 'F']) {
          for (const h of parsed[role]) {
            const prev = higherDivSeen.get(h);
            if (prev === undefined || ev.dateMs < prev) {
              higherDivSeen.set(h, ev.dateMs);
            }
            evHigherCount++;
          }
        }
        roundPagesParsed++;
      }
    }

    // Check how cleanly finalists match back into prelim hashes (sanity metric!)
    let evFinalMatched = 0;
    let evFinalTotal = 0;
    if (hasNovPrelim && hasNovFinal) {
      for (const role of ['L', 'F']) {
        for (const h of novFinal[role]) {
          evFinalTotal++;
          finalistsTotalChecked++;
          if (novPrelim[role].has(h)) {
            evFinalMatched++;
            finalistsMatchedInPrelim++;
          }
        }
      }
    }

    // Record NOV appearances in RAM
    for (const role of ['L', 'F']) {
      for (const h of novPrelim[role]) {
        if (!novHistory.has(h)) novHistory.set(h, []);
        novHistory.get(h).push({
          eventId: ev.sourceId,
          dateMs: ev.dateMs,
          year: ev.year,
          role,
          madeFinal: novFinal[role].has(h),
        });
      }
    }

    eventsOk++;
    const matchPct = evFinalTotal > 0 ? `${Math.round((evFinalMatched / evFinalTotal) * 100)}%` : 'n/a';
    console.log(
      `[Event ${ev.sourceId}] (${ev.year}, ${ev.sizeBucket}) | NOV prelim L=${novPrelim.L.size} F=${novPrelim.F.size} | final L=${novFinal.L.size} F=${novFinal.F.size} | finalistMatch=${matchPct} | higherRefs=${evHigherCount}`
    );
  }

  // Collision & plausibility checks
  let ambiguousSameWeekend = 0;
  let ambiguousHigherBeforeNov = 0;
  let excludedLeadIn2022 = 0;
  const startsToFirst = [];
  const startsToFive = [];
  const startsToFiveByRole = { L: [], F: [] };

  const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

  for (const [h, entries] of novHistory.entries()) {
    entries.sort((a, b) => a.dateMs - b.dateMs);

    // Check same-weekend collision (different event within <= 2 days)
    let hasWeekendCollision = false;
    for (let i = 1; i < entries.length; i++) {
      if (entries[i].eventId !== entries[i - 1].eventId && entries[i].dateMs - entries[i - 1].dateMs <= TWO_DAYS_MS) {
        hasWeekendCollision = true;
        break;
      }
    }
    if (hasWeekendCollision) {
      ambiguousSameWeekend++;
      continue;
    }

    // Check NOV appearance strictly after earlier higher-division appearance
    const earliestHigher = higherDivSeen.get(h);
    if (earliestHigher !== undefined && entries.some((e) => e.dateMs > earliestHigher + TWO_DAYS_MS)) {
      ambiguousHigherBeforeNov++;
      continue;
    }

    // Exclude returning dancers who already started in the 2022 lead-in year
    if (entries[0].year === 2022) {
      excludedLeadIn2022++;
      continue;
    }

    // Only keep 2023–2025 starter cohort for uncensored progression stats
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
    if (firstFinalAt !== null) startsToFirst.push(firstFinalAt);
    if (fiveFinalsAt !== null) {
      startsToFive.push(fiveFinalsAt);
      const role = entries[0].role;
      if (role === 'L' || role === 'F') startsToFiveByRole[role].push(fiveFinalsAt);
    }
  }

  const totalUnique = novHistory.size;
  const ambiguousTotal = ambiguousSameWeekend + ambiguousHigherBeforeNov;
  const ambiguousPct = totalUnique > 0 ? Number(((ambiguousTotal / totalUnique) * 100).toFixed(1)) : 0;

  const bucketFirst = { '1': 0, '2to3': 0, '4to6': 0, '7plus': 0 };
  for (const n of startsToFirst) {
    if (n === 1) bucketFirst['1']++;
    else if (n <= 3) bucketFirst['2to3']++;
    else if (n <= 6) bucketFirst['4to6']++;
    else bucketFirst['7plus']++;
  }

  const bucketFive = { '5': 0, '6to8': 0, '9to12': 0, '13to20': 0, '20plus': 0 };
  for (const n of startsToFive) {
    if (n === 5) bucketFive['5']++;
    else if (n <= 8) bucketFive['6to8']++;
    else if (n <= 12) bucketFive['9to12']++;
    else if (n <= 20) bucketFive['13to20']++;
    else bucketFive['20plus']++;
  }

  // Enforce k-anonymity (n >= 10) for published values
  const applyK = (n, val) => (n >= MIN_BUCKET_N ? val : null);

  const payload = {
    version: 1,
    generatedAt: new Date().toISOString().slice(0, 10),
    mode: dryTest ? 'dry-test' : 'pilot-eu',
    scope: dryTest
      ? 'Dry-test: 3 EU WSDC events on scoring.dance (small/medium/large)'
      : 'EU WSDC events on scoring.dance (2023–2026; 2022 lead-in excluded)',
    methodology: 'Ephemeral RAM-only HMAC-SHA256 hashing; zero names, IDs, or hashes stored on disk.',
    cohort: {
      eventsScanned: eventsOk,
      roundPagesParsed,
      requestsSent,
      totalPrelimRows,
      totalFinalRows,
      finalistsMatchedInPrelim,
      finalistsTotalChecked,
      uniqueHashedTracks: totalUnique,
      excludedLeadIn2022,
      firstFinalCount: startsToFirst.length,
      graduatesCount: startsToFive.length,
    },
    quality: {
      ambiguousSameWeekend,
      ambiguousHigherBeforeNov,
      ambiguousPct,
      finalistMatchPct: finalistsTotalChecked > 0
        ? Number(((finalistsMatchedInPrelim / finalistsTotalChecked) * 100).toFixed(1))
        : null,
    },
    noviceStartsToFirstFinal: {
      n: startsToFirst.length,
      median: applyK(startsToFirst.length, median(startsToFirst)),
      buckets: {
        '1': applyK(bucketFirst['1'], bucketFirst['1']),
        '2to3': applyK(bucketFirst['2to3'], bucketFirst['2to3']),
        '4to6': applyK(bucketFirst['4to6'], bucketFirst['4to6']),
        '7plus': applyK(bucketFirst['7plus'], bucketFirst['7plus']),
      },
    },
    noviceStartsToFiveFinals: {
      n: startsToFive.length,
      median: applyK(startsToFive.length, median(startsToFive)),
      buckets: {
        '5': applyK(bucketFive['5'], bucketFive['5']),
        '6to8': applyK(bucketFive['6to8'], bucketFive['6to8']),
        '9to12': applyK(bucketFive['9to12'], bucketFive['9to12']),
        '13to20': applyK(bucketFive['13to20'], bucketFive['13to20']),
        '20plus': applyK(bucketFive['20plus'], bucketFive['20plus']),
      },
      byRole: {
        L: {
          n: startsToFiveByRole.L.length,
          median: applyK(startsToFiveByRole.L.length, median(startsToFiveByRole.L)),
        },
        F: {
          n: startsToFiveByRole.F.length,
          median: applyK(startsToFiveByRole.F.length, median(startsToFiveByRole.F)),
        },
      },
    },
  };

  // Mandatory programmatic zero-PII guard before output
  assertNoPii(payload);
  console.log('\nassertNoPii(): PASSED (0 names, 0 IDs, 0 hashes, 0 salt)');

  if (dryTest) {
    console.log('\nDry-test summary (not written to disk):');
    console.log(JSON.stringify(payload, null, 2));
  } else {
    await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
    await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    console.log(`\nSaved aggregate JSON to ${OUTPUT_PATH}`);
  }
}

run().catch((err) => {
  console.error('\nERROR:', err.message);
  process.exit(1);
});
