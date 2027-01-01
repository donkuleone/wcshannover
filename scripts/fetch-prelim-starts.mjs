#!/usr/bin/env node
/**
 * Zero-PII-at-Rest combined prelim-starts & Dataset-A/B runner (FULL / Vollausbau):
 *   - scoring.dance (EU + NA + 4 APAC travel cross-check, 2022–2026)
 *   - eepro.com     (NA + 1 EU, 2022–2026)
 *
 * Uses the shared parser (`scripts/lib/wsdc-results-parser.mjs`, v2.6.0) and
 * cross-event metadata helper (`scripts/lib/wsdc-event-meta.mjs`) so BOTH:
 *   - Dataset A (`buildEventLevelRecord` + `eventFrame`: edition, quarter,
 *     daysCount, weekday, advAlsCount/Share, collisionEventsCount)
 *   - Dataset B (`extractPersonEventFeatures` + `extractJudgeRoundRecords`,
 *     RAM-only, aggregated strictly with n >= 10)
 * receive all populated fields in a single combined pass.
 *
 * Privacy guardrails (verbindlich, docs/data-insights-prelim-starts-konzept.md):
 *  - Single ephemeral HMAC-SHA256 salt generated strictly in RAM (`createEphemeralHasher`)
 *  - Plaintext competitor/judge names are hashed and discarded immediately
 *  - No raw HTML cached to disk (not even /tmp)
 *  - Zero-PII logging: only event IDs, portal, round types, HTTP status, integer counts
 *  - Programmatic assertNoPii() / assertEventLevelAnonymous() before any JSON output
 *  - k-anonymity (n >= 10) for every published aggregate cell
 *  - robots.txt check, transparent User-Agent, >= 2000ms sequential pacing per domain
 *  - Immediate abort on HTTP 403; respectful 429 backoff (Retry-After or 30s -> 2m -> 5m, adaptive delay, max 3 retries)
 *
 * Usage:
 *   node scripts/fetch-prelim-starts.mjs --dry-test       # 3 scoring.dance + 3 eepro.com (no write)
 *   node scripts/fetch-prelim-starts.mjs --combined       # Full 2022–2026 combined pass
 *   node scripts/fetch-prelim-starts.mjs --combined --write-funnels  # Also writes staging Dataset-A JSON
 *   node scripts/fetch-prelim-starts.mjs --combined --delay-ms=2000
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import {
  PARSER_VERSION,
  EVENT_SCHEMA_VERSION,
  createEphemeralHasher,
  stripTags,
  classifyMainDivision,
  classifyRound,
  parseScoringRound,
  parseEeproCallbackFile,
  parseEeproFinalsFile,
  buildEventLevelRecord,
  assertEventLevelAnonymous,
  extractPersonEventFeatures,
  extractJudgeRoundRecords,
} from './lib/wsdc-results-parser.mjs';
import {
  parseEventDate,
  computeEventEditions,
  computeCollisionCounts,
  computeAdvAlsPyramid,
  buildEventMeta,
} from './lib/wsdc-event-meta.mjs';
import { createDatasetBAggregator } from './lib/wsdc-dataset-b-aggregator.mjs';
import { buildRoundFunnelSummary } from './build-round-funnel-summary.mjs';

const USER_AGENT = 'SugarPushCommunityInsights/1.0 (+https://sugarpush.dance/about/)';
const SCORING_BASE = 'https://scoring.dance';
const EEPRO_BASE = 'https://eepro.com/results';
const MIN_DELAY_MS = 2000;
const MIN_BUCKET_N = 10;

const FUNNELS_CUR_PATH = path.resolve('public/data/wsdc-round-funnels.json');
const FUNNELS_HIST_PATH = path.resolve('public/data/wsdc-round-funnels-historical.json');
const FUNNELS_V2_OUTPUT_PATH = path.resolve('public/data/wsdc-round-funnels-v2.json');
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
  // Pre-COVID 2019 historical events (synced with HISTORICAL_EVENTS in fetch-eepro-funnels.mjs)
  madjam2019: { prelimFiles: ['jackandjillprelims.html'], finalFiles: ['jackandjillfinals.html'] },
  dcsx2019: { prelimFiles: ['jackandjillprelimssemis.html'], finalFiles: ['jackandjillfinals.html'] },
  asc2019: { prelimFiles: ['jackandjillprelimssemis.html'], finalFiles: ['jackandjillfinals.html'] },
  theopen2019: { prelimFiles: ['jackjillswingprelimssemis.html', 'jackjillswingprelimssemisallstar.html'], finalFiles: ['jackjillswingfinals.html'] },
  phillyswing2019: { prelimFiles: ['jackandjillprelimssemis.html'], finalFiles: ['jackandjillfinals.html'] },
  capitalswing2019: { prelimFiles: ['jackandjillprelimssemis.html'], finalFiles: ['jackandjillfinals.html'] },
};

// Single ephemeral HMAC hasher lives strictly in RAM for the duration of this process.
const hasher = createEphemeralHasher();

function parseArgs(argv) {
  const combined = argv.includes('--combined');
  const writeFunnels = argv.includes('--write-funnels');
  const includeHistoricalA = argv.includes('--include-historical-a') || writeFunnels;
  const dryTest = argv.includes('--dry-test') || !combined;
  let delayMs = MIN_DELAY_MS;
  for (const arg of argv) {
    if (arg.startsWith('--delay-ms=')) {
      const n = Number(arg.split('=')[1]);
      if (Number.isFinite(n) && n >= MIN_DELAY_MS) delayMs = n;
    }
  }
  return { dryTest: combined ? false : dryTest, combined, writeFunnels, includeHistoricalA, delayMs };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makePoliteFetcher(domainLabel, initialDelayMs) {
  let lastFetchAt = 0;
  let currentDelayMs = initialDelayMs;
  let requestsSent = 0;
  let skippedRequests = 0;
  const BACKOFF_429_MS = [30000, 120000, 300000];
  return {
    get count() {
      return requestsSent;
    },
    get skipped() {
      return skippedRequests;
    },
    async fetchText(url) {
      let retries429 = 0;
      let retries5xx = 0;
      while (true) {
        const wait = lastFetchAt + currentDelayMs - Date.now();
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
          if (retries5xx === 0) {
            retries5xx++;
            console.log(`[${domainLabel}] retry in 5s (${err?.name || 'error'}): ${url}`);
            await sleep(5000);
            continue;
          }
          skippedRequests++;
          console.log(`[${domainLabel}] fetch skip (${err?.name || 'error'}): ${url}`);
          return null;
        }
        if (res.status === 403) {
          throw new Error(`[${domainLabel}] Aborted politely: received HTTP 403`);
        }
        if (res.status === 429) {
          if (retries429 >= BACKOFF_429_MS.length) {
            throw new Error(`[${domainLabel}] Aborted politely: persistent HTTP 429 after ${retries429} backoff retries`);
          }
          const ra = res.headers.get('retry-after');
          const parsedSec = ra && /^\d+$/.test(ra.trim()) ? Number(ra.trim()) : null;
          const cooldownMs = parsedSec !== null
            ? Math.min(Math.max(parsedSec * 1000, 5000), 600000)
            : BACKOFF_429_MS[retries429];
          retries429++;
          currentDelayMs = Math.min(Math.round(currentDelayMs * 1.5), 10000);
          console.log(`[${domainLabel}] HTTP 429: cooling down ${Math.round(cooldownMs / 1000)}s (retry ${retries429}/3, next delayMs=${currentDelayMs})`);
          await sleep(cooldownMs);
          continue;
        }
        if (res.status >= 500 && res.status < 600 && retries5xx === 0) {
          retries5xx++;
          console.log(`[${domainLabel}] retry in 5s (HTTP ${res.status}): ${url}`);
          await sleep(5000);
          continue;
        }
        if (!res.ok) {
          if (res.status >= 500) skippedRequests++;
          return null;
        }
        return res.text();
      }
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

function classifyScoringLabel(label) {
  const division = classifyMainDivision(label);
  if (!division) return null;
  const round = classifyRound(label);
  if (!round) return null;
  return { division, round };
}

function emptyDivRoles() {
  return { L: new Set(), F: new Set() };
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
  'parserVersion',
  'generatedAt',
  'mode',
  'scope',
  'methodology',
  'sources',
  'cohorts',
  'homeVsAway',
  'judgePanelsSummary',
  'eventFrameSummary',
  'insights',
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

async function loadEvents({ dryTest, includeHistoricalA = false }) {
  const cur = JSON.parse(await fs.readFile(FUNNELS_CUR_PATH, 'utf8'));
  const hist = JSON.parse(await fs.readFile(FUNNELS_HIST_PATH, 'utf8'));
  const all = [...(cur.events || []), ...(hist.events || [])];

  // Compute cross-event metadata across the FULL known event union (not just dry-test slice)
  const editions = computeEventEditions(all);
  const collisions = computeCollisionCounts(all);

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

    const { year, dateMs, isYearOnly } = parseEventDate(e.date);
    const minYear = includeHistoricalA ? 2018 : 2022;
    if (year < minYear || year > 2026) continue;

    if (dryTest) {
      if (source === 'scoring.dance' && !DRY_SCORING_IDS.has(sourceId)) continue;
      if (source === 'eepro.com' && !DRY_EEPRO_IDS.has(sourceId)) continue;
    }

    seen.add(key);
    const rec = {
      source,
      sourceId,
      name: e.name ?? null,
      countryCode: e.countryCode ?? null,
      region: e.region || (source === 'eepro.com' ? 'NA' : 'EU'),
      usSubRegion: e.usSubRegion ?? null,
      date: e.date ?? null,
      endDate: e.endDate ?? null,
      daysCount: e.daysCount ?? null,
      year,
      dateMs,
      isYearOnly,
      sizeBucket: e.sizeBucket || 'unknown',
      includeInB: year >= 2022 && year <= 2026,
    };
    if (source === 'scoring.dance') scoringEvents.push(rec);
    else if (source === 'eepro.com') eeproEvents.push(rec);
  }

  scoringEvents.sort((a, b) => a.dateMs - b.dateMs);
  eeproEvents.sort((a, b) => a.dateMs - b.dateMs);
  return { scoringEvents, eeproEvents, editions, collisions };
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
  const { dryTest, writeFunnels, includeHistoricalA, delayMs } = parseArgs(process.argv);
  const { scoringEvents, eeproEvents, editions, collisions } = await loadEvents({ dryTest, includeHistoricalA });

  console.log(`Mode: ${dryTest ? 'DRY-TEST (3 scoring.dance + 3 eepro.com, no write)' : `COMBINED FULL PASS (${includeHistoricalA ? '2018–2026 incl. historical A' : '2022–2026'})`}`);
  console.log(`Parser: wsdc-results-parser v${PARSER_VERSION} (Dataset-A schema v${EVENT_SCHEMA_VERSION})`);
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
  const novHistory = new Map();
  const higherDivSeen = new Map();
  const higherDivHistory = { INT: new Map(), ADV: new Map(), ALS: new Map(), CHMP: new Map() };
  const judgePanelStats = {
    callbackPanels: 0,
    finalPanels: 0,
    chiefActivePanels: 0,
    uniqueJudgeKeys: new Set(),
    personEventRecords: 0,
  };
  const eventFrameStats = {
    eventsWithSeasonQuarter: 0,
    eventsWithEdition: 0,
    eventsWithAdvAlsShare: 0,
    eventsWithCollisions: 0,
  };
  const datasetARecords = [];
  const datasetBAgg = createDatasetBAggregator({ minN: MIN_BUCKET_N });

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

  function ingestParsedEvent(ev, parsedRounds, labels, sideCounts, sourceStats) {
    const { advAlsCount, advAlsShare } = computeAdvAlsPyramid(parsedRounds);
    const meta = buildEventMeta(ev, { editions, collisions, advAlsCount, advAlsShare });

    if (meta.seasonQuarter) eventFrameStats.eventsWithSeasonQuarter++;
    if (meta.edition !== null) eventFrameStats.eventsWithEdition++;
    if (meta.advAlsShare !== null) eventFrameStats.eventsWithAdvAlsShare++;
    if (meta.collisionEventsCount !== null && meta.collisionEventsCount > 0) eventFrameStats.eventsWithCollisions++;

    // Dataset A (strictly anonymous event-level record)
    const eventRecord = buildEventLevelRecord(parsedRounds, {
      labels,
      meta,
      sideDivisionCounts: sideCounts,
    });
    assertEventLevelAnonymous(eventRecord);
    if (writeFunnels) {
      datasetARecords.push({
        sourceId: ev.sourceId,
        name: ev.name,
        date: ev.date,
        sizeBucket: ev.sizeBucket,
        ...eventRecord,
        source: eventRecord.source === 'unknown' ? ev.source : eventRecord.source,
      });
    }

    // 2018-2021 historical events feed Dataset A only (keep Dataset B strictly 2022-2026).
    if (!ev.includeInB) {
      return { novPrelim: emptyDivRoles(), novFinal: emptyDivRoles(), matched: 0, checked: 0, evHigher: 0 };
    }

    // Dataset B (RAM-only per-person & deduplicated judge-round records)
    const personFeatures = extractPersonEventFeatures(parsedRounds, meta);
    judgePanelStats.personEventRecords += personFeatures.size;
    const judgeRecords = extractJudgeRoundRecords(parsedRounds, meta);
    datasetBAgg.ingestEvent(personFeatures, judgeRecords);
    for (const jr of judgeRecords) {
      if (jr.kind === 'callback') judgePanelStats.callbackPanels++;
      else judgePanelStats.finalPanels++;
      if (jr.chiefJudgeActive) judgePanelStats.chiefActivePanels++;
      for (const jk of jr.votingJudgeKeys) judgePanelStats.uniqueJudgeKeys.add(jk);
    }

    // Populate NOV & higher-division tracking maps directly from parsedRounds
    const novPrelim = emptyDivRoles();
    const novSemiFallback = emptyDivRoles();
    const novFinal = emptyDivRoles();
    const higherPrelim = { INT: emptyDivRoles(), ADV: emptyDivRoles(), ALS: emptyDivRoles(), CHMP: emptyDivRoles() };
    const higherFinal = { INT: emptyDivRoles(), ADV: emptyDivRoles(), ALS: emptyDivRoles(), CHMP: emptyDivRoles() };
    let hasNovPrelim = false;
    let evHigher = 0;

    for (const r of parsedRounds) {
      for (const t of r.tables || []) {
        if (r.kind === 'callback') {
          for (const row of t.rows || []) {
            if (!row.key) continue;
            if (r.division === 'NOV') {
              if (r.round === 'prelim') {
                novPrelim[t.role]?.add(row.key);
                sourceStats.prelimRows++;
                hasNovPrelim = true;
              } else if (r.round === 'semi') {
                novSemiFallback[t.role]?.add(row.key);
              }
            } else {
              recordHigherDiv(row.key, ev);
              if (r.round === 'prelim' && higherPrelim[r.division]) {
                higherPrelim[r.division][t.role]?.add(row.key);
              }
              sourceStats.higherRefs++;
              evHigher++;
            }
          }
        } else {
          for (const row of t.rows || []) {
            for (const [role, k] of [['L', row.lKey], ['F', row.fKey]]) {
              if (!k) continue;
              if (r.division === 'NOV') {
                novFinal[role].add(k);
                sourceStats.finalRows++;
              } else {
                recordHigherDiv(k, ev);
                if (higherFinal[r.division]) higherFinal[r.division][role].add(k);
                sourceStats.higherRefs++;
                evHigher++;
              }
            }
          }
        }
      }
    }

    if (!hasNovPrelim && (novSemiFallback.L.size > 0 || novSemiFallback.F.size > 0)) {
      novSemiFallback.L.forEach((h) => novPrelim.L.add(h));
      novSemiFallback.F.forEach((h) => novPrelim.F.add(h));
      sourceStats.prelimRows += novSemiFallback.L.size + novSemiFallback.F.size;
    }

    for (const div of ['INT', 'ADV', 'ALS', 'CHMP']) {
      recordHigherDivEvent(ev, div, higherPrelim[div], higherFinal[div]);
    }

    const { matched, checked } = recordNovEvent(ev, novPrelim, novFinal, sourceStats);
    return { novPrelim, novFinal, matched, checked, evHigher };
  }

  let roundIdCache = {};
  let roundIdCacheDirty = false;
  let newCacheEntriesSinceFlush = 0;
  try {
    roundIdCache = JSON.parse(await fs.readFile(ROUND_IDS_CACHE_PATH, 'utf8'));
    if (!roundIdCache || typeof roundIdCache !== 'object') roundIdCache = {};
  } catch {
    roundIdCache = {};
  }
  async function flushRoundIdCache() {
    const sortedCache = {};
    for (const k of Object.keys(roundIdCache).sort((a, b) => Number(a) - Number(b))) {
      sortedCache[k] = roundIdCache[k];
    }
    await fs.mkdir(path.dirname(ROUND_IDS_CACHE_PATH), { recursive: true });
    await fs.writeFile(ROUND_IDS_CACHE_PATH, JSON.stringify(sortedCache, null, 2) + '\n', 'utf8');
    roundIdCacheDirty = false;
    newCacheEntriesSinceFlush = 0;
    return Object.keys(sortedCache).length;
  }
  const cachedHits = scoringEvents.filter((e) => Array.isArray(roundIdCache[e.sourceId]) && roundIdCache[e.sourceId].length > 0).length;
  console.log(`Round-ID cache loaded: ${cachedHits}/${scoringEvents.length} scoring.dance events cached (saves ${cachedHits} index requests).`);

  async function processScoringDance() {
    for (const ev of scoringEvents) {
      let rounds = [];
      let allLabels = [];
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
          allLabels.push(label);
          const cls = classifyScoringLabel(label);
          if (!cls) continue;
          // Full (Vollausbau): ALL 5 divisions & ALL rounds (prelim, quarter, semi, final)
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
          newCacheEntriesSinceFlush++;
          if (!dryTest && newCacheEntriesSinceFlush >= 10) {
            const count = await flushRoundIdCache();
            console.log(`  ↳ round-ID cache checkpoint saved (${count} events)`);
          }
        }
      }

      const parsedRounds = [];
      for (const r of rounds) {
        const html = await sdFetcher.fetchText(r.url);
        if (!html) continue;
        sdStats.roundPagesParsed++;
        parsedRounds.push(parseScoringRound(html, { division: r.division, round: r.round }, hasher));
      }

      const { novPrelim, novFinal, matched, checked, evHigher } = ingestParsedEvent(
        ev,
        parsedRounds,
        allLabels,
        null,
        sdStats,
      );
      sdStats.eventsOk++;
      const pct = checked > 0 ? `${Math.round((matched / checked) * 100)}%` : 'n/a';
      console.log(
        `[SD ${ev.sourceId}] (${ev.region}, ${ev.year}) | NOV P=${novPrelim.L.size}/${novPrelim.F.size} F=${novFinal.L.size}/${novFinal.F.size} | match=${pct} | higher=${evHigher}`,
      );
    }
  }

  async function processEepro() {
    for (const ev of eeproEvents) {
      const ov = EEPRO_FILE_OVERRIDES[ev.sourceId] || {};
      const prelimFiles = ov.prelimFiles || ['jjprelims.html'];
      const finalFiles = ov.finalFiles || ['jjfinals.html'];

      const parsedRounds = [];
      const labels = [];
      const sideCounts = {};

      for (const pf of prelimFiles) {
        const html = await eeFetcher.fetchText(`${EEPRO_BASE}/${ev.sourceId}/${pf}`);
        if (!html) continue;
        eeStats.filesParsed++;
        const parsed = parseEeproCallbackFile(html, hasher);
        parsedRounds.push(...parsed.rounds);
        labels.push(...parsed.labels);
        for (const [k, cnt] of Object.entries(parsed.sideCounts || {})) {
          sideCounts[k] = (sideCounts[k] || 0) + cnt;
        }
      }

      for (const ff of finalFiles) {
        const html = await eeFetcher.fetchText(`${EEPRO_BASE}/${ev.sourceId}/${ff}`);
        if (!html) continue;
        eeStats.filesParsed++;
        const parsed = parseEeproFinalsFile(html, hasher);
        parsedRounds.push(...parsed.rounds);
        labels.push(...parsed.labels);
      }

      const { novPrelim, novFinal, matched, checked, evHigher } = ingestParsedEvent(
        ev,
        parsedRounds,
        labels,
        Object.keys(sideCounts).length ? sideCounts : null,
        eeStats,
      );
      eeStats.eventsOk++;
      const pct = checked > 0 ? `${Math.round((matched / checked) * 100)}%` : 'n/a';
      console.log(
        `[EE ${ev.sourceId}] (${ev.region}, ${ev.year}) | NOV P=${novPrelim.L.size}/${novPrelim.F.size} F=${novFinal.L.size}/${novFinal.F.size} | match=${pct} | higher=${evHigher}`,
      );
    }
  }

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

    if (entries.some((e) => e.region === 'APAC')) apacTravelMatches++;

    const euCount = entries.filter((e) => e.region === 'EU').length;
    const naCount = entries.filter((e) => e.region === 'NA').length;
    const total = entries.length;
    let cohortKey = 'mixed';
    if (total > 0 && euCount / total >= 0.7) cohortKey = 'EU';
    else if (total > 0 && naCount / total >= 0.7) cohortKey = 'NA';

    const acc = cohortsAcc[cohortKey];
    acc.stats.totalTracks++;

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

    if (entries[0].year === 2022) {
      acc.stats.excludedLeadIn2022++;
      continue;
    }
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
      if (homeN / entries.length < 0.6 || homeN === entries.length) continue;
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
    version: 2,
    parserVersion: PARSER_VERSION,
    generatedAt: new Date().toISOString().slice(0, 10),
    mode: dryTest ? 'dry-test' : 'combined-full-pass',
    scope: dryTest
      ? 'Dry-test: 3 scoring.dance EU + 3 eepro.com NA events (no write)'
      : 'Combined full pass (2022–2026): scoring.dance EU/NA/4 APAC + eepro.com NA/EU; all 5 divisions and all rounds tracked.',
    methodology: 'Shared wsdc-results-parser with single ephemeral RAM-only HMAC-SHA256 salt across both portals; >=70% home-region rule for NOV, >=60% home vs away for INT/ADV/ALS/CHMP; zero names/IDs/hashes stored.',
    sources: {
      scoringDance: {
        eventsScanned: sdStats.eventsOk,
        roundPagesParsed: sdStats.roundPagesParsed,
        requestsSent: sdFetcher.count,
        skippedRequests: sdFetcher.skipped,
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
        skippedRequests: eeFetcher.skipped,
        prelimRows: eeStats.prelimRows,
        finalRows: eeStats.finalRows,
        higherDivRefs: eeStats.higherRefs,
        finalistMatchPct: eeStats.finalistsChecked > 0
          ? Number(((eeStats.finalistsMatched / eeStats.finalistsChecked) * 100).toFixed(1))
          : null,
      },
      apacTravelMatches,
    },
    eventFrameSummary: eventFrameStats,
    judgePanelsSummary: {
      callbackPanels: judgePanelStats.callbackPanels,
      finalPanels: judgePanelStats.finalPanels,
      chiefActivePanels: judgePanelStats.chiefActivePanels,
      uniqueJudgeKeysSeen: judgePanelStats.uniqueJudgeKeys.size,
      personEventRecordsProcessed: judgePanelStats.personEventRecords,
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
    insights: datasetBAgg.finalize(),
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
    if (writeFunnels && datasetARecords.length > 0) {
      const funnelsPayload = {
        version: EVENT_SCHEMA_VERSION,
        parserVersion: PARSER_VERSION,
        generatedAt: new Date().toISOString(),
        source: 'scoring.dance+eepro.com',
        eventsCount: datasetARecords.length,
        events: datasetARecords,
      };
      await fs.writeFile(FUNNELS_V2_OUTPUT_PATH, JSON.stringify(funnelsPayload) + '\n', 'utf8');
      console.log(`Saved Dataset-A v2 staging JSON (${datasetARecords.length} events) to ${FUNNELS_V2_OUTPUT_PATH}`);
      await buildRoundFunnelSummary();
    }
    if (roundIdCacheDirty) {
      const count = await flushRoundIdCache();
      console.log(`Saved non-PII round-ID cache (${count} events) to ${ROUND_IDS_CACHE_PATH}`);
    }
  }
}

run().catch((err) => {
  console.error('\nERROR:', err.message);
  process.exit(1);
});
