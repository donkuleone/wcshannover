/**
 * Shared Zero-PII results parser for scoring.dance & eepro.com (WSDC Jack & Jill).
 *
 * Used by BOTH data paths (see docs/data-insights-prelim-starts-konzept.md § 8):
 *   - Dataset A (event level, delta-able): `wsdc-round-funnels-v2.json` (+ `wsdc-round-funnels-summary.json`)
 *   - Dataset B (trajectories, rebuilt):   `wsdc-prelim-starts.json`
 *
 * Privacy contract (verbindlich):
 *   - Names and judge names/initials are NEVER returned. They are turned into
 *     ephemeral HMAC keys by an injected hasher whose salt lives only in RAM
 *     for a single run (`createEphemeralHasher`).
 *   - `buildEventLevelRecord()` only emits counts/distributions/flags. It never
 *     emits per-person rows, bibs, orderings or vote vectors.
 *   - `assertEventLevelAnonymous()` hard-fails if anything person-shaped leaks
 *     into a Dataset-A record.
 *   - `extractPersonEventFeatures()` returns RAM-only per-person records for
 *     Dataset B aggregation; they must never be written to disk or logs.
 */
import crypto from 'node:crypto';

export const PARSER_VERSION = '2.7.0';
export const EVENT_SCHEMA_VERSION = 2;

const VOTE_WEIGHTS = { Y: 10, A1: 4.5, A2: 4.3, A3: 4.2, N: 0 };

// ---------------------------------------------------------------------------
// Basic HTML helpers
// ---------------------------------------------------------------------------

export function decodeBasicEntities(s) {
  return String(s)
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

export function stripTags(s) {
  return decodeBasicEntities(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

export function normalizeName(raw) {
  return stripTags(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Returns hasher(kind, rawText) → hex | null. Salt exists only in this closure. */
export function createEphemeralHasher() {
  const salt = crypto.randomBytes(32);
  return (kind, raw) => {
    const norm = kind === 'judge' ? stripTags(raw).toLowerCase() : normalizeName(raw);
    if (!norm || norm.length < 2) return null;
    return crypto.createHmac('sha256', salt).update(`${kind}|${norm}`).digest('hex');
  };
}

function tables(html) {
  return [...String(html).matchAll(/<table([^>]*)>([\s\S]*?)<\/table>/gi)].map((m) => ({
    attrs: m[1],
    body: m[2],
    index: m.index,
  }));
}

function rowsOf(tableBody) {
  return [...tableBody.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/gi)].map((m) => ({ attrs: m[1], body: m[2] }));
}

function cellsOf(rowBody) {
  return [...rowBody.matchAll(/<(t[dh])([^>]*)>([\s\S]*?)<\/t[dh]>/gi)].map((m) => ({
    tag: m[1].toLowerCase(),
    attrs: m[2],
    html: m[3],
    text: stripTags(m[3]),
  }));
}

export function normalizeVote(text) {
  const t = String(text || '').trim().toUpperCase();
  if (t === 'YES' || t === 'Y') return 'Y';
  if (t === 'NO' || t === 'N') return 'N';
  const alt = t.match(/^A(?:LT)?\s*([123])$/);
  if (alt) return `A${alt[1]}`;
  return null;
}

function toNum(text) {
  const m = String(text || '').match(/-?\d+(?:[.,]\d+)?/);
  return m ? Number(m[0].replace(',', '.')) : null;
}

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------

const SIDE_DIVISION_PATTERNS = {
  newcomer: /\bnewcomers?\b/i,
  masters: /\bmasters?\b/i,
  sophisticated: /\bsophisticated\b/i,
  juniors: /\bjuniors?\b|\byouth\b/i,
  strictly: /\bstrictly\b/i,
  routines: /\broutines?\b|\bshowcase\b|\bclassic\b/i,
  proAm: /\bpro[\s-]?am\b/i,
  invitational: /\binvitational\b|\brising star\b/i,
};

export function detectSideDivisions(labels) {
  const out = Object.fromEntries(Object.keys(SIDE_DIVISION_PATTERNS).map((k) => [k, false]));
  for (const label of labels) {
    for (const [k, re] of Object.entries(SIDE_DIVISION_PATTERNS)) if (re.test(label)) out[k] = true;
  }
  return out;
}

export function classifyMainDivision(label) {
  const lower = String(label).toLowerCase();
  if (/\b(masters?|sophisticated|newcomer|strictly|pro[\s-]?am|rising star|showcase|classic|routine|juniors?|youth|switch|open|generat|team|invitational|fun|mixer|rumble)\b/.test(lower)) {
    return null;
  }
  if (/\bnovice\b/.test(lower)) return 'NOV';
  if (/\bintermediate\b/.test(lower)) return 'INT';
  if (/\badvanced\b/.test(lower)) return 'ADV';
  if (/\ball[\s-]?stars?\b/.test(lower)) return 'ALS';
  if (/\bchampions?\b/.test(lower)) return 'CHMP';
  return null;
}

export function classifyRound(label) {
  const lower = String(label).toLowerCase();
  if (/\bquarter[\s-]?finals?\b|\bquarters?\b/.test(lower)) return 'quarter';
  if (/\bsemi[\s-]?finals?\b|\bsemis?\b/.test(lower)) return 'semi';
  if (/\bprelims?\b|\bpreliminar/.test(lower)) return 'prelim';
  if (/\bfinals?\b/.test(lower)) return 'final';
  return null;
}

function detectRoleFromContext(contextText) {
  const snippet = contextText.slice(-300).toLowerCase();
  const lIdx = Math.max(snippet.lastIndexOf('leader'), snippet.lastIndexOf('lead'));
  const fIdx = Math.max(snippet.lastIndexOf('follower'), snippet.lastIndexOf('follow'));
  if (lIdx === -1 && fIdx === -1) return null;
  return lIdx > fIdx ? 'L' : 'F';
}

// ---------------------------------------------------------------------------
// scoring.dance
// ---------------------------------------------------------------------------

function scoringHeader(rows, hasher) {
  const head = rows.find((r) => /<th\b/i.test(r.body));
  if (!head) return null;
  const cells = cellsOf(head.body);
  const judges = [];
  let sumIdx = -1;
  cells.forEach((c, i) => {
    const title = c.attrs.match(/TITLE="([^"]*)"/i);
    if (title && c.tag === 'th') {
      judges.push({ idx: i, key: hasher('judge', `${title[1]}|${c.text}`), isChief: /fa-crown/i.test(c.html) || /chief/i.test(title[1]) });
    } else if (/text-right/.test(c.attrs) && sumIdx === -1) {
      sumIdx = i;
    }
  });
  return { judges, sumIdx };
}

/**
 * Parse one scoring.dance round page. `meta` = { division, round } from the round label.
 * Returns { kind, division, round, tables: [...] } — keys only, no names.
 */
export function parseScoringRound(html, meta, hasher) {
  const tbls = tables(html);
  const out = { source: 'scoring.dance', division: meta.division, round: meta.round, kind: meta.round === 'final' ? 'final' : 'callback', tables: [], unparsedRows: 0 };
  if (!tbls.length) return out;

  if (out.kind === 'final') {
    const rows = rowsOf(tbls[0].body);
    const hdr = scoringHeader(rows, hasher);
    if (!hdr) return out;
    const table = { role: 'couple', judges: hdr.judges.map(({ key, isChief }) => ({ key, isChief })), rows: [] };
    for (const r of rows) {
      if (!/data-rownum/i.test(r.attrs)) continue;
      const cells = cellsOf(r.body);
      const lKey = hasher('L', cells[1]?.html || '');
      const fKey = hasher('F', cells[2]?.html || '');
      if (!lKey || !fKey) { out.unparsedRows++; continue; }
      const placements = hdr.judges.map((j) => toNum(cells[j.idx]?.text));
      const rowNum = toNum((r.attrs.match(/data-rownum="(\d+)"/) || [])[1]);
      const resCell = cells.find((c, i) => i > 2 && /text-right/.test(c.attrs));
      const place = toNum(resCell?.text) ?? rowNum;
      table.rows.push({ lKey, fKey, lNameKey: hasher('name', cells[1].html), fNameKey: hasher('name', cells[2].html), placements, place });
    }
    out.tables.push(table);
    return out;
  }

  const ctxRoles = tbls.slice(0, 2).map((t) => detectRoleFromContext(String(html).slice(Math.max(0, t.index - 400), t.index).replace(/<[^>]+>/g, ' ')));
  const role0 = ctxRoles[0] && ctxRoles[1] && ctxRoles[0] !== ctxRoles[1] ? ctxRoles[0] : 'L';
  tbls.slice(0, 2).forEach((t, ti) => {
    const role = ti === 0 ? role0 : (role0 === 'L' ? 'F' : 'L');
    const rows = rowsOf(t.body);
    const hdr = scoringHeader(rows, hasher);
    if (!hdr) return;
    const table = { role, judges: hdr.judges.map(({ key, isChief }) => ({ key, isChief })), rows: [] };
    for (const r of rows) {
      if (!/data-rownum/i.test(r.attrs)) continue;
      const cells = cellsOf(r.body);
      const key = hasher(role, cells[1]?.html || '');
      if (!key) { out.unparsedRows++; continue; }
      const votes = hdr.judges.map((j) => normalizeVote(cells[j.idx]?.text));
      const cls = (r.attrs.match(/class="([^"]*)"/) || [])[1] || '';
      const state = /callback/i.test(cls) ? 'CB' : /alternate/i.test(cls) ? 'ALT' : 'OUT';
      const sum = hdr.sumIdx >= 0 ? toNum(cells[hdr.sumIdx]?.text) : null;
      table.rows.push({ key, nameKey: hasher('name', cells[1].html), votes, sum, state });
    }
    out.tables.push(table);
  });
  return out;
}

// ---------------------------------------------------------------------------
// eepro.com
// ---------------------------------------------------------------------------

function eeproHeaderIndices(headerCells) {
  const lower = headerCells.map((c) => c.text.toLowerCase());
  const idx = (re) => lower.findIndex((t) => re.test(t));
  return {
    competitor: idx(/^competitor$/),
    bib: idx(/^bib$/),
    sum: idx(/^sum$/),
    promote: idx(/^promote$/),
    alt: idx(/^alt$/),
    place: idx(/^place$/),
    counts: idx(/counts/),
  };
}

/** Parse an eepro prelims/semis file (several division/role tables). */
export function parseEeproCallbackFile(html, hasher) {
  const rounds = [];
  const labels = [];
  const sideCounts = {};
  for (const t of tables(html)) {
    const rows = rowsOf(t.body);
    if (rows.length < 3) continue;
    const title = stripTags(rows[0].body);
    labels.push(title);
    const division = classifyMainDivision(title);
    const round = classifyRound(title);
    if (!division) {
      // Side division starter count is free in eepro files (already in the HTML).
      const sideFlags = detectSideDivisions([title]);
      const dataRows = Math.max(0, rows.length - 2);
      for (const [k, hit] of Object.entries(sideFlags)) {
        if (hit) sideCounts[k] = (sideCounts[k] || 0) + dataRows;
      }
      continue;
    }
    if (!round || round === 'final') continue;
    if (!/jack\s*&\s*jill|\bj&j\b/i.test(title)) continue;
    const role = /\bleaders?\b/i.test(title) ? 'L' : /\bfollowers?\b/i.test(title) ? 'F' : null;
    if (!role) continue;
    const hCells = cellsOf(rows[1].body);
    const ix = eeproHeaderIndices(hCells);
    if (ix.competitor < 0 || ix.bib < 0) continue;
    const judges = [];
    for (let i = ix.competitor + 1; i < ix.bib; i++) judges.push({ idx: i, key: hasher('judge', hCells[i].text), isChief: /chief/i.test(hCells[i].text) });
    const table = { role, judges: judges.map(({ key, isChief }) => ({ key, isChief })), rows: [] };
    let unparsed = 0;
    for (const r of rows.slice(2)) {
      const cells = cellsOf(r.body);
      const key = hasher(role, cells[ix.competitor]?.html || '');
      if (!key) { unparsed++; continue; }
      const votes = judges.map((j) => normalizeVote(cells[j.idx]?.text));
      const promoted = ix.promote >= 0 && /x/i.test(cells[ix.promote]?.text || '');
      // eepro marks alternates as "ALT1"/"ALT2" in the Alt column; in the live probe
      // (01.01.2027) these rows also carried the Promote "X". We keep Promote as the
      // callback signal (baseline-compatible) and record the alternate rank separately.
      const altMatch = ix.alt >= 0 ? /alt\s*(\d+)|^\s*(\d+)\s*$/i.exec(cells[ix.alt]?.text || '') : null;
      const altRank = altMatch ? Number(altMatch[1] || altMatch[2]) : null;
      table.rows.push({ key, nameKey: hasher('name', cells[ix.competitor].html), votes, sum: ix.sum >= 0 ? toNum(cells[ix.sum]?.text) : null, state: promoted ? 'CB' : altRank ? 'ALT' : 'OUT', altRank });
    }
    rounds.push({ source: 'eepro.com', division, round, kind: 'callback', tables: [table], unparsedRows: unparsed });
  }
  return { rounds: mergeRoleTables(rounds), labels, sideCounts };
}

/** Parse an eepro finals file (one table per division). */
export function parseEeproFinalsFile(html, hasher) {
  const rounds = [];
  const labels = [];
  for (const t of tables(html)) {
    const rows = rowsOf(t.body);
    if (rows.length < 3) continue;
    const title = stripTags(rows[0].body);
    labels.push(title);
    const division = classifyMainDivision(title);
    if (!division || classifyRound(title) !== 'final' || !/jack\s*&\s*jill|\bj&j\b/i.test(title)) continue;
    const hCells = cellsOf(rows[1].body);
    const ix = eeproHeaderIndices(hCells);
    if (ix.competitor < 0) continue;
    const end = ix.bib >= 0 ? ix.bib : hCells.length;
    const judges = [];
    for (let i = ix.competitor + 1; i < end; i++) judges.push({ idx: i, key: hasher('judge', hCells[i].text), isChief: /chief/i.test(hCells[i].text) });
    const table = { role: 'couple', judges: judges.map(({ key, isChief }) => ({ key, isChief })), rows: [] };
    let unparsed = 0;
    for (const r of rows.slice(2)) {
      const cells = cellsOf(r.body);
      const couple = stripTags(cells[ix.competitor]?.html || '');
      const parts = couple.split(/\s*(?:\band\b|&|\/)\s*/i);
      if (parts.length !== 2) { unparsed++; continue; }
      const lKey = hasher('L', parts[0]);
      const fKey = hasher('F', parts[1]);
      if (!lKey || !fKey) { unparsed++; continue; }
      table.rows.push({
        lKey, fKey, lNameKey: hasher('name', parts[0]), fNameKey: hasher('name', parts[1]),
        placements: judges.map((j) => toNum(cells[j.idx]?.text)),
        place: ix.place >= 0 ? toNum(cells[ix.place]?.text) : null,
      });
    }
    rounds.push({ source: 'eepro.com', division, round: 'final', kind: 'final', tables: [table], unparsedRows: unparsed });
  }
  return { rounds, labels };
}

function mergeRoleTables(rounds) {
  const map = new Map();
  for (const r of rounds) {
    const k = `${r.division}|${r.round}`;
    if (!map.has(k)) map.set(k, { ...r, tables: [...r.tables] });
    else {
      const m = map.get(k);
      m.tables.push(...r.tables);
      m.unparsedRows += r.unparsedRows;
    }
  }
  return [...map.values()];
}

// ---------------------------------------------------------------------------
// Dataset A: per-round metrics (counts only)
// ---------------------------------------------------------------------------

const ROUND_ORDER = { prelim: 0, quarter: 1, semi: 2, final: 3 };

function countY(votes) { return votes.filter((v) => v === 'Y').length; }
function countA(votes) { return votes.filter((v) => v && v.startsWith('A')).length; }
function countN(votes) { return votes.filter((v) => v === 'N').length; }
function activeVotes(votes) { return votes.filter((v) => v !== null); }

export function callbackTableMetrics(table) {
  const votingIdx = table.judges.map((j, i) => (j.isChief ? -1 : i)).filter((i) => i >= 0);
  const chiefIdx = table.judges.map((j, i) => (j.isChief ? i : -1)).filter((i) => i >= 0);
  const voting = votingIdx.length;
  let missingVotesCount = 0;
  let chiefJudgeActiveCount = 0;
  const rows = table.rows.map((r) => {
    const votingVotes = votingIdx.map((i) => r.votes[i]);
    for (const v of votingVotes) if (v === null || v === undefined) missingVotesCount++;
    for (const i of chiefIdx) if (r.votes[i] !== null && r.votes[i] !== undefined) chiefJudgeActiveCount++;
    return { ...r, v: activeVotes(votingVotes) };
  });
  const n = rows.length;
  const cb = rows.filter((r) => r.state === 'CB');
  const alt = rows.filter((r) => r.state === 'ALT' || r.altRank);
  const alternatesMarkedPromoted = rows.filter((r) => r.state === 'CB' && r.altRank).length;
  const yanHistogram = {};
  const sumHistogram = {};
  const voteCounts = { Y: 0, A1: 0, A2: 0, A3: 0, N: 0 };
  const altVoteOutcomes = {
    A1: { count: 0, cb: 0, alt: 0, out: 0 },
    A2: { count: 0, cb: 0, alt: 0, out: 0 },
    A3: { count: 0, cb: 0, alt: 0, out: 0 },
  };
  let unanimousYes = 0;
  let unanimousNo = 0;
  let loneDissent = 0;
  let sumMin = null;
  let sumMax = null;
  let missingSumRows = 0;
  for (const r of rows) {
    const key = `${countY(r.v)}-${countA(r.v)}-${countN(r.v)}`;
    yanHistogram[key] = (yanHistogram[key] || 0) + 1;
    if (r.v.length && countY(r.v) === r.v.length) unanimousYes++;
    if (r.v.length && countN(r.v) === r.v.length) unanimousNo++;
    const y = countY(r.v);
    if (r.v.length >= 3 && (y === r.v.length - 1 || y === 1)) loneDissent++;
    for (const v of r.v) if (v in voteCounts) voteCounts[v]++;
    for (const ak of ['A1', 'A2', 'A3']) {
      if (r.v.includes(ak)) {
        altVoteOutcomes[ak].count++;
        if (r.state === 'CB') altVoteOutcomes[ak].cb++;
        else if (r.state === 'ALT' || r.altRank) altVoteOutcomes[ak].alt++;
        else altVoteOutcomes[ak].out++;
      }
    }
    if (typeof r.sum === 'number' && Number.isFinite(r.sum)) {
      const sk = String(Math.round(r.sum * 2) / 2);
      sumHistogram[sk] = (sumHistogram[sk] || 0) + 1;
      if (sumMin === null || r.sum < sumMin) sumMin = r.sum;
      if (sumMax === null || r.sum > sumMax) sumMax = r.sum;
    } else {
      missingSumRows++;
    }
  }
  const minYcb = cb.length ? Math.min(...cb.map((r) => countY(r.v))) : null;
  const nonCb = rows.filter((r) => r.state !== 'CB');
  const maxYOut = nonCb.length ? Math.max(...nonCb.map((r) => countY(r.v))) : null;
  const minSumCb = cb.length && cb.every((r) => r.sum !== null) ? Math.min(...cb.map((r) => r.sum)) : null;
  const nearCutIn = minYcb === null ? 0 : cb.filter((r) => countY(r.v) === minYcb).length;
  const nearCutOut = minYcb === null ? 0 : nonCb.filter((r) => countY(r.v) >= minYcb - 1).length;
  const decidedByAltVotes = minYcb === null ? 0 : cb.filter((r) => countY(r.v) === minYcb && nonCb.some((o) => countY(o.v) === minYcb)).length;
  const tiesAtCut = minSumCb === null ? 0 : nonCb.filter((r) => r.sum === minSumCb).length;
  const inLotteryZone = minYcb !== null && maxYOut !== null && maxYOut >= minYcb
    ? rows.filter((r) => countY(r.v) >= minYcb && countY(r.v) <= maxYOut).length
    : 0;
  const singleJudgeSwingCount = minYcb === null ? 0 : cb.filter((r) => countY(r.v) === minYcb).length;
  // pairwise agreement (Y vs not-Y) — sufficient statistics for pooling
  let agree = 0;
  let pairs = 0;
  for (let a = 0; a < votingIdx.length; a++) {
    for (let b = a + 1; b < votingIdx.length; b++) {
      for (const r of table.rows) {
        const va = r.votes[votingIdx[a]];
        const vb = r.votes[votingIdx[b]];
        if (!va || !vb) continue;
        pairs++;
        if ((va === 'Y') === (vb === 'Y')) agree++;
      }
    }
  }
  // anonymous per-judge yes-rate spread (no judge IDs/names)
  const judgeYesRates = [];
  for (const idx of votingIdx) {
    let y = 0;
    let total = 0;
    for (const r of table.rows) {
      const v = r.votes[idx];
      if (!v) continue;
      total++;
      if (v === 'Y') y++;
    }
    if (total > 0) judgeYesRates.push(y / total);
  }
  const judgeYesRateSpread = judgeYesRates.length
    ? {
      min: Number(Math.min(...judgeYesRates).toFixed(4)),
      max: Number(Math.max(...judgeYesRates).toFixed(4)),
      range: Number((Math.max(...judgeYesRates) - Math.min(...judgeYesRates)).toFixed(4)),
    }
    : null;
  const avgYesPerJudge = voting > 0 ? Number((voteCounts.Y / voting).toFixed(2)) : null;
  return {
    n,
    callbacks: cb.length,
    callbackRate: n > 0 ? Number((cb.length / n).toFixed(4)) : null,
    alternates: alt.length,
    alternatesMarkedPromoted,
    votingJudges: voting,
    chiefJudgePresent: chiefIdx.length > 0,
    chiefJudgeActive: chiefJudgeActiveCount > 0,
    chiefJudgeActiveCount,
    missingVotesCount,
    judgeYesRateSpread,
    avgYesPerJudge,
    voteCounts,
    altVoteOutcomes,
    yanHistogram,
    sumHistogram,
    sumRange: sumMin !== null ? { min: sumMin, max: sumMax } : null,
    missingSumRows,
    unanimousYes,
    unanimousNo,
    loneDissent,
    minYcb,
    maxYOut,
    inLotteryZone,
    singleJudgeSwingCount,
    nearCutIn,
    nearCutOut,
    decidedByAltVotes,
    tiesAtCut,
    callbackThresholdSum: minSumCb,
    pairAgree: agree,
    pairTotal: pairs,
  };
}

function spearman(a, b) {
  const n = a.length;
  if (n < 3) return null;
  let d2 = 0;
  for (let i = 0; i < n; i++) d2 += (a[i] - b[i]) ** 2;
  return 1 - (6 * d2) / (n * (n * n - 1));
}

export function finalTableMetrics(table) {
  const rows = [...table.rows].sort((x, y) => (x.place ?? 99) - (y.place ?? 99));
  const judgeIdx = table.judges.map((j, i) => (j.isChief ? -1 : i)).filter((i) => i >= 0)
    .filter((i) => rows.every((r) => r.placements[i] !== null && r.placements[i] !== undefined));
  const couples = rows.length;
  const spreadBuckets = { '0-2': 0, '3-5': 0, '6+': 0 };
  let spreadSum = 0;
  let spreadCount = 0;
  let maxSpread = 0;
  let polarizers = 0;
  let podiumWithoutFirst = 0;
  let couplesWithMajorityFirst = 0;
  const majority = judgeIdx.length ? Math.floor(judgeIdx.length / 2) + 1 : 0;
  for (const r of rows) {
    const p = judgeIdx.map((i) => r.placements[i]);
    if (!p.length) continue;
    const spread = Math.max(...p) - Math.min(...p);
    spreadSum += spread;
    spreadCount++;
    if (spread > maxSpread) maxSpread = spread;
    spreadBuckets[spread <= 2 ? '0-2' : spread <= 5 ? '3-5' : '6+']++;
    if (Math.min(...p) <= 2 && Math.max(...p) >= couples - 1) polarizers++;
    if ((r.place ?? 99) <= 3 && !p.includes(1)) podiumWithoutFirst++;
    if (majority && p.filter((x) => x === 1).length >= majority) couplesWithMajorityFirst++;
  }
  // Simplified Relative-Placement tie-break proxy: adjacent placed couples where
  // both reached majority by the same cut-off rank (count <= k equal or both >= majority).
  let decidedByTieBreak = 0;
  if (majority && rows.length >= 2) {
    for (let i = 0; i + 1 < rows.length; i++) {
      const pa = judgeIdx.map((j) => rows[i].placements[j]);
      const pb = judgeIdx.map((j) => rows[i + 1].placements[j]);
      let rankA = null;
      let rankB = null;
      for (let k = 1; k <= couples; k++) {
        if (rankA === null && pa.filter((x) => x <= k).length >= majority) rankA = k;
        if (rankB === null && pb.filter((x) => x <= k).length >= majority) rankB = k;
      }
      if (rankA !== null && rankB !== null && rankA === rankB) decidedByTieBreak++;
    }
  }
  const chiefIdx = table.judges.map((j, i) => (j.isChief ? i : -1)).filter((i) => i >= 0);
  let chiefJudgeActiveCount = 0;
  for (const r of rows) {
    for (const i of chiefIdx) {
      if (r.placements[i] !== null && r.placements[i] !== undefined) chiefJudgeActiveCount++;
    }
  }
  const winner = rows[0];
  const wp = winner ? judgeIdx.map((i) => winner.placements[i]) : [];
  const firsts = wp.filter((x) => x === 1).length;
  let winnerMajorityRank = null;
  if (majority && wp.length) {
    for (let k = 1; k <= couples; k++) {
      if (wp.filter((x) => x <= k).length >= majority) { winnerMajorityRank = k; break; }
    }
  }
  const winnerUnanimous = wp.length > 0 && firsts === wp.length;
  const medianOf = (arr) => {
    const s = [...arr].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  const groupSums = { top3: [0, 0], mid: [0, 0], bottom: [0, 0] };
  let extremeOutlierMarks = 0;
  for (const r of rows) {
    const p = judgeIdx.map((i) => r.placements[i]);
    if (!p.length) continue;
    const spread = Math.max(...p) - Math.min(...p);
    const place = r.place ?? 99;
    const grp = place <= 3 ? 'top3' : place >= Math.max(4, couples - 2) ? 'bottom' : 'mid';
    groupSums[grp][0] += spread;
    groupSums[grp][1]++;
    if (p.length >= 3) {
      for (let i = 0; i < p.length; i++) {
        const others = p.filter((_, j) => j !== i);
        if (Math.abs(p[i] - medianOf(others)) >= 4) extremeOutlierMarks++;
      }
    }
  }
  const spreadByPlaceGroup = {
    top3: groupSums.top3[1] ? Number((groupSums.top3[0] / groupSums.top3[1]).toFixed(2)) : null,
    mid: groupSums.mid[1] ? Number((groupSums.mid[0] / groupSums.mid[1]).toFixed(2)) : null,
    bottom: groupSums.bottom[1] ? Number((groupSums.bottom[0] / groupSums.bottom[1]).toFixed(2)) : null,
  };
  const placementMatrix = {};
  for (const r of rows) {
    if (r.place === null || r.place === undefined) continue;
    const pk = String(r.place);
    const p = judgeIdx.map((i) => r.placements[i]);
    if (!p.length) continue;
    placementMatrix[pk] ||= {};
    for (const mark of p) {
      const mk = String(mark);
      placementMatrix[pk][mk] = (placementMatrix[pk][mk] || 0) + 1;
    }
  }
  let skatingVsMeanRankDiff = null;
  let winnerDiffersByMean = null;
  if (judgeIdx.length && couples >= 2) {
    const byMeanAll = [...rows]
      .map((r) => ({ id: `${r.lKey}|${r.fKey}`, mean: judgeIdx.reduce((s, i) => s + r.placements[i], 0) / judgeIdx.length, place: r.place ?? 99 }))
      .sort((a, b) => a.mean - b.mean || a.place - b.place);
    winnerDiffersByMean = byMeanAll[0].id !== `${rows[0].lKey}|${rows[0].fKey}`;
    if (couples >= 3) {
      const officialTop3 = rows.slice(0, 3).map((r) => `${r.lKey}|${r.fKey}`);
      const byMeanTop3 = byMeanAll.slice(0, 3).map((x) => x.id);
      skatingVsMeanRankDiff = officialTop3.some((id, i) => byMeanTop3[i] !== id);
    }
  }
  const headToHead = {};
  for (const [a, b] of [[1, 2], [3, 4], [5, 6]]) {
    const ra = rows.find((r) => r.place === a);
    const rb = rows.find((r) => r.place === b);
    if (!ra || !rb || !judgeIdx.length) continue;
    const prefer = judgeIdx.filter((i) => ra.placements[i] < rb.placements[i]).length;
    const margin = Math.abs(prefer - (judgeIdx.length - prefer));
    headToHead[`${a}v${b}`] = { judgesPreferringUpper: prefer, judges: judgeIdx.length, margin, decidedByOneJudge: margin <= 1 };
  }
  let rhoSum = 0;
  let rhoPairs = 0;
  for (let a = 0; a < judgeIdx.length; a++) {
    for (let b = a + 1; b < judgeIdx.length; b++) {
      const rho = spearman(rows.map((r) => r.placements[judgeIdx[a]]), rows.map((r) => r.placements[judgeIdx[b]]));
      if (rho !== null) { rhoSum += rho; rhoPairs++; }
    }
  }
  return {
    couples,
    votingJudges: judgeIdx.length,
    chiefJudgePresent: chiefIdx.length > 0,
    chiefJudgeActiveInFinal: chiefJudgeActiveCount > 0,
    chiefJudgeActiveCount,
    placementMatrix,
    spreadBuckets,
    spreadByPlaceGroup,
    meanSpread: spreadCount ? Number((spreadSum / spreadCount).toFixed(2)) : null,
    maxSpread: spreadCount ? maxSpread : null,
    extremeOutlierMarks,
    polarizers,
    podiumWithoutFirst,
    couplesWithMajorityFirst,
    decidedByTieBreak,
    skatingVsMeanRankDiff,
    winnerDiffersByMean,
    winnerUnanimous,
    winnerMajorityFirsts: wp.length ? firsts > wp.length / 2 : null,
    winnerWithoutAnyFirst: wp.length ? firsts === 0 : null,
    winnerMajorityRank,
    headToHead,
    judgePairRhoSum: Number(rhoSum.toFixed(4)),
    judgePairCount: rhoPairs,
  };
}

// ---------------------------------------------------------------------------
// Dataset A: event-level record (within-event linking, aggregated)
// ---------------------------------------------------------------------------

function prelimBucket(row, minYcb) {
  if (!row) return 'none';
  const v = activeVotes(row.votes);
  if (v.length && countY(v) === v.length) return 'unanimous';
  if (row.state === 'ALT') return 'alternate';
  if (row.state === 'CB' && minYcb !== null && countY(v) === minYcb) return 'lastTicket';
  if (row.state === 'CB') return 'clear';
  return 'out';
}

function emptyBucketCounts() {
  return { unanimous: 0, clear: 0, lastTicket: 0, alternate: 0, none: 0 };
}

function averageRanks(values) {
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array(values.length);
  for (let i = 0; i < indexed.length; ) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[indexed[k].i] = avg;
    i = j + 1;
  }
  return ranks;
}

function spearmanWithTies(a, b) {
  const n = a.length;
  if (n < 3 || n !== b.length) return null;
  const ra = averageRanks(a);
  const rb = averageRanks(b);
  const ma = ra.reduce((s, x) => s + x, 0) / n;
  const mb = rb.reduce((s, x) => s + x, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const xa = ra[i] - ma;
    const xb = rb[i] - mb;
    num += xa * xb;
    da += xa * xa;
    db += xb * xb;
  }
  if (!da || !db) return null;
  return Number((num / Math.sqrt(da * db)).toFixed(4));
}

function estimateWsdcTier(n) {
  if (!n || n < 5) return null;
  if (n < 15) return 1;
  if (n < 30) return 2;
  if (n < 60) return 3;
  if (n < 100) return 4;
  if (n < 150) return 5;
  return 6;
}

function estimateWsdcPoints(tier, place) {
  if (!tier || !place || place < 1) return 0;
  // Simplified WSDC placement points table (approximation only — no WSDC registry lookup).
  const table = {
    1: [3, 2, 1],
    2: [6, 4, 2, 1],
    3: [10, 8, 6, 4, 2, 1],
    4: [15, 12, 10, 8, 6, 4, 2, 1],
    5: [20, 16, 14, 12, 10, 8, 6, 4, 2, 1],
    6: [25, 22, 18, 15, 12, 10, 8, 6, 4, 2],
  };
  const row = table[tier] || [];
  if (place <= row.length) return row[place - 1];
  return 1; // finalist floor approximation
}

function judgeSetOverlap(setA, setB) {
  if (!setA || !setB || !setA.size || !setB.size) return 0;
  let shared = 0;
  for (const k of setA) if (setB.has(k)) shared++;
  return shared;
}

/**
 * Build the Dataset-A record for one event from parsed rounds.
 * Returns ONLY aggregates (counts/flags), keyed by division → role → round.
 */
export function buildEventLevelRecord(rounds, { labels = [], fetchedAt = new Date().toISOString(), meta = null, sideDivisionCounts = null } = {}) {
  const byDiv = {};
  for (const r of rounds) (byDiv[r.division] ||= []).push(r);
  const divisions = [];
  const judgeDivisions = new Map();
  const judgeRoundCount = new Map();
  const nameDivRoles = new Map();
  const sources = new Set();
  let totalRowsParsed = 0;
  let hasAnyVotes = false;
  let hasAnySums = false;
  let hasAnyPlacements = false;
  let judgePanelCount = 0;

  for (const [division, list] of Object.entries(byDiv)) {
    list.sort((a, b) => ROUND_ORDER[a.round] - ROUND_ORDER[b.round]);
    const roles = { L: { rounds: {} }, F: { rounds: {} } };
    const callbackRounds = list.filter((r) => r.kind === 'callback');
    const finalRound = list.find((r) => r.kind === 'final');
    const roundPanels = {};
    const panelKeysByRound = {};

    for (const r of list) {
      if (r.source) sources.add(r.source);
      const roleJudgeSets = {};
      const roundDistinct = new Set();
      for (const t of r.tables) {
        judgePanelCount++;
        const jSet = new Set();
        for (const j of t.judges) {
          if (!j.key) continue;
          jSet.add(j.key);
          roundDistinct.add(j.key);
          if (!judgeDivisions.has(j.key)) judgeDivisions.set(j.key, new Set());
          judgeDivisions.get(j.key).add(division);
          judgeRoundCount.set(j.key, (judgeRoundCount.get(j.key) || 0) + 1);
        }
        roleJudgeSets[t.role] = jSet;
      }
      panelKeysByRound[r.round] = roundDistinct;
      if (roleJudgeSets.L && roleJudgeSets.F) {
        const shared = judgeSetOverlap(roleJudgeSets.L, roleJudgeSets.F);
        roundPanels[r.round] = {
          samePanelBothRoles: shared === roleJudgeSets.L.size && shared === roleJudgeSets.F.size && shared > 0,
          sharedPanelJudges: shared,
          distinctJudgesInRound: roundDistinct.size,
        };
      }
    }

    for (const r of callbackRounds) {
      for (const t of r.tables) {
        if (!roles[t.role]) continue;
        roles[t.role].rounds[r.round] = callbackTableMetrics(t);
        totalRowsParsed += t.rows.length;
        for (const row of t.rows) {
          if (activeVotes(row.votes).length) hasAnyVotes = true;
          if (typeof row.sum === 'number' && Number.isFinite(row.sum)) hasAnySums = true;
          if (!row.nameKey) continue;
          if (!nameDivRoles.has(row.nameKey)) nameDivRoles.set(row.nameKey, new Set());
          nameDivRoles.get(row.nameKey).add(`${division}|${t.role}`);
        }
      }
    }
    if (finalRound?.tables[0]) {
      totalRowsParsed += finalRound.tables[0].rows.length;
      if (finalRound.tables[0].rows.some((row) => row.placements?.some((p) => p !== null && p !== undefined))) {
        hasAnyPlacements = true;
      }
    }

    // within-event paths
    const firstCb = callbackRounds[0];
    const lastCb = callbackRounds[callbackRounds.length - 1];
    const pathStats = {};
    const votingOnly = (tbl, row) => {
      if (!tbl || !row) return [];
      const vIdx = tbl.judges.map((j, i) => (j.isChief ? -1 : i)).filter((i) => i >= 0);
      return activeVotes(vIdx.map((i) => row.votes[i]));
    };
    for (const role of ['L', 'F']) {
      const firstTable = firstCb?.tables.find((t) => t.role === role);
      const lastCbTable = lastCb?.tables.find((t) => t.role === role);
      const firstMap = new Map((firstTable?.rows || []).map((row) => [row.key, row]));
      const firstCbRows = (firstTable?.rows || []).filter((x) => x.state === 'CB');
      const minYcb = firstCbRows.length ? Math.min(...firstCbRows.map((x) => countY(votingOnly(firstTable, x)))) : null;
      const lastCbRows = (lastCbTable?.rows || []).filter((x) => x.state === 'CB');
      const minYcbLast = lastCbRows.length ? Math.min(...lastCbRows.map((x) => countY(votingOnly(lastCbTable, x)))) : null;
      const lastCbMap = new Map((lastCbTable?.rows || []).map((row) => [row.key, row]));
      const stats = {
        finalistsByFirstRound: emptyBucketCounts(),
        podiumByFirstRound: emptyBucketCounts(),
        unanimousOutInLaterRound: 0,
        unanimousFirstRound: 0,
        alternateCallups: 0,
        altRankOutcomes: {
          '1': { seen: 0, nextRound: 0 },
          '2': { seen: 0, nextRound: 0 },
          '3': { seen: 0, nextRound: 0 },
        },
        lastTicketToFinal: 0,
        warmStartersToPodium: 0,
        cbNoShows: 0,
        bypassedPrelimCount: 0,
        prelimToSemiRho: null,
      };
      if (firstTable) stats.unanimousFirstRound = firstTable.rows.filter((row) => prelimBucket({ ...row, votes: votingOnly(firstTable, row) }, minYcb) === 'unanimous').length;
      const seenLater = new Set();
      // alternates that appear in the next round, CB no-shows, and per-altRank breakdown
      for (let i = 0; i + 1 < list.length; i++) {
        const cur = list[i].tables.find((t) => t.role === role);
        if (!cur || list[i].kind !== 'callback') continue;
        const nextKeys = new Set(list[i + 1].kind === 'final'
          ? list[i + 1].tables.flatMap((t) => t.rows.map((row) => (role === 'L' ? row.lKey : row.fKey)))
          : (list[i + 1].tables.find((t) => t.role === role)?.rows || []).map((row) => row.key));
        for (const k of nextKeys) seenLater.add(k);
        stats.alternateCallups += cur.rows.filter((row) => row.state === 'ALT' && nextKeys.has(row.key)).length;
        stats.cbNoShows += cur.rows.filter((row) => row.state === 'CB' && !nextKeys.has(row.key)).length;
        for (const row of cur.rows) {
          if (row.altRank && stats.altRankOutcomes[String(row.altRank)]) {
            stats.altRankOutcomes[String(row.altRank)].seen++;
            if (nextKeys.has(row.key)) stats.altRankOutcomes[String(row.altRank)].nextRound++;
          }
        }
      }
      if (firstTable) {
        for (const k of seenLater) if (!firstMap.has(k)) stats.bypassedPrelimCount++;
      }
      if (callbackRounds.length >= 2 && firstTable) {
        const later = callbackRounds[callbackRounds.length - 1].tables.find((t) => t.role === role);
        const laterMap = new Map((later?.rows || []).map((row) => [row.key, row]));
        const semiX = [];
        const semiY = [];
        for (const row of firstTable.rows) {
          const fv = votingOnly(firstTable, row);
          if (prelimBucket({ ...row, votes: fv }, minYcb) === 'unanimous') {
            const lr = laterMap.get(row.key);
            if (lr && lr.state !== 'CB') stats.unanimousOutInLaterRound++;
          }
          const lr = laterMap.get(row.key);
          if (lr && later) {
            const lv = votingOnly(later, lr);
            if (fv.length && lv.length) {
              semiX.push(countY(fv) / fv.length);
              semiY.push(countY(lv) / lv.length);
            }
          }
        }
        stats.prelimToSemiRho = spearmanWithTies(semiX, semiY);
      }
      if (finalRound) {
        for (const row of finalRound.tables[0]?.rows || []) {
          const key = role === 'L' ? row.lKey : row.fKey;
          const fr = firstMap.get(key);
          const b = prelimBucket(fr ? { ...fr, votes: votingOnly(firstTable, fr) } : undefined, minYcb);
          const bucket = b === 'out' ? 'none' : b;
          stats.finalistsByFirstRound[bucket]++;
          const lr = lastCbMap.get(key);
          if (lastCbTable && lr && prelimBucket({ ...lr, votes: votingOnly(lastCbTable, lr) }, minYcbLast) === 'lastTicket') stats.lastTicketToFinal++;
          if ((row.place ?? 99) <= 3) {
            stats.podiumByFirstRound[bucket]++;
            if (bucket === 'lastTicket' || bucket === 'alternate') stats.warmStartersToPodium++;
          }
        }
      }
      pathStats[role] = stats;
    }

    // partner luck: leader vs follower first-round strength → place (sums for pooling)
    const partnerMatrix = {};
    let finalMetrics = null;
    let prelimToFinalRho = null;
    let weakLinkPlaceRho = null;
    let strongLinkPlaceRho = null;
    if (finalRound?.tables[0]) {
      finalMetrics = finalTableMetrics(finalRound.tables[0]);
      const shareOf = (role, key) => {
        const t = firstCb?.tables.find((x) => x.role === role);
        const row = t?.rows.find((x) => x.key === key);
        if (!row) return null;
        const v = votingOnly(t, row);
        return v.length ? countY(v) / v.length : null;
      };
      const strength = (role, key) => {
        const share = shareOf(role, key);
        if (share === null) return 'na';
        return share >= 0.8 ? 'high' : share >= 0.5 ? 'mid' : 'low';
      };
      const avgShares = [];
      const minShares = [];
      const maxShares = [];
      const places = [];
      for (const row of finalRound.tables[0].rows) {
        const sl = shareOf('L', row.lKey);
        const sf = shareOf('F', row.fKey);
        const k = `L${strength('L', row.lKey)}_F${strength('F', row.fKey)}`;
        partnerMatrix[k] ||= { couples: 0, placeSum: 0, podium: 0 };
        partnerMatrix[k].couples++;
        partnerMatrix[k].placeSum += row.place ?? 0;
        if ((row.place ?? 99) <= 3) partnerMatrix[k].podium++;
        if (sl !== null && sf !== null && typeof row.place === 'number') {
          avgShares.push((sl + sf) / 2);
          minShares.push(Math.min(sl, sf));
          maxShares.push(Math.max(sl, sf));
          places.push(row.place);
        }
      }
      prelimToFinalRho = spearmanWithTies(avgShares, places);
      weakLinkPlaceRho = spearmanWithTies(minShares, places);
      strongLinkPlaceRho = spearmanWithTies(maxShares, places);
    }

    const prelimL = roles.L.rounds.prelim?.n ?? null;
    const prelimF = roles.F.rounds.prelim?.n ?? null;
    const maxPrelim = Math.max(prelimL ?? 0, prelimF ?? 0) || null;
    const hasQuarter = list.some((r) => r.round === 'quarter');
    const hasSemi = list.some((r) => r.round === 'semi');
    const firstKey = firstCb?.round;

    const finalCouples = finalMetrics?.couples ?? null;
    const finalSizeBucket = finalCouples === null
      ? null
      : finalCouples <= 6 ? '<=6'
        : finalCouples <= 10 ? '7-10'
          : finalCouples <= 12 ? '11-12'
            : finalCouples <= 15 ? '13-15'
              : '16+';

    const panelDelta = {};
    for (const rk of ['prelim', 'quarter', 'semi']) {
      const mL = roles.L.rounds[rk];
      const mF = roles.F.rounds[rk];
      if (!mL || !mF) continue;
      panelDelta[rk] = {
        callbackRateDiff: mL.callbackRate !== null && mF.callbackRate !== null
          ? Number((mL.callbackRate - mF.callbackRate).toFixed(4))
          : null,
        yesRateSpreadDiff: mL.judgeYesRateSpread?.range !== undefined && mF.judgeYesRateSpread?.range !== undefined
          ? Number((mL.judgeYesRateSpread.range - mF.judgeYesRateSpread.range).toFixed(4))
          : null,
        avgYesPerJudgeDiff: mL.avgYesPerJudge !== null && mF.avgYesPerJudge !== null
          ? Number((mL.avgYesPerJudge - mF.avgYesPerJudge).toFixed(2))
          : null,
      };
    }

    divisions.push({
      division,
      roundsCount: list.length,
      hasQuarter,
      hasSemi,
      directToFinal: !hasQuarter && !hasSemi && Boolean(finalRound),
      allSkateFinal: Boolean(finalMetrics && !hasSemi && finalMetrics.couples > 10),
      finalSizeBucket,
      followerSurplus: prelimL !== null && prelimF !== null ? prelimF - prelimL : null,
      followerToLeaderRatio: prelimL && prelimF !== null ? Number((prelimF / prelimL).toFixed(3)) : null,
      finalRatioVsPrelim: finalMetrics && maxPrelim ? Number((finalMetrics.couples / maxPrelim).toFixed(4)) : null,
      roundPanels,
      panelDelta,
      sharedPanelPrelimToSemi: firstKey && panelKeysByRound.semi ? judgeSetOverlap(panelKeysByRound[firstKey], panelKeysByRound.semi) : null,
      sharedPanelPrelimToFinal: firstKey && panelKeysByRound.final ? judgeSetOverlap(panelKeysByRound[firstKey], panelKeysByRound.final) : null,
      prelimToFinalRho,
      weakLinkPlaceRho,
      strongLinkPlaceRho,
      roles: { L: { ...roles.L, paths: pathStats.L }, F: { ...roles.F, paths: pathStats.F } },
      final: finalMetrics,
      partnerMatrix,
    });
  }

  let multiDivJudges = 0;
  for (const set of judgeDivisions.values()) if (set.size > 1) multiDivJudges++;
  const judgeCounts = [...judgeRoundCount.values()];
  const roundsPerJudgeMax = judgeCounts.length ? Math.max(...judgeCounts) : 0;
  const roundsPerJudgeMean = judgeCounts.length ? Number((judgeCounts.reduce((s, c) => s + c, 0) / judgeCounts.length).toFixed(2)) : 0;
  // Double starts are neutral facts: WSDC points are tracked separately per role,
  // so e.g. Intermediate as leader + Novice as follower is regular — never label these as hidden pros.
  const DIV_RANK = { NOV: 0, INT: 1, ADV: 2, ALS: 3, CHMP: 4 };
  let doubleStarters = 0;
  let bothRolesSameDivision = 0;
  let noviceAlsoInHigherDivision = 0;
  const crossDivOverlaps = {};
  for (const set of nameDivRoles.values()) {
    if (set.size > 1) doubleStarters++;
    const arr = [...set];
    const divs = arr.map((x) => x.split('|')[0]);
    const uniqDivs = [...new Set(divs)].sort((a, b) => (DIV_RANK[a] ?? 9) - (DIV_RANK[b] ?? 9));
    if (divs.length !== uniqDivs.length) bothRolesSameDivision++;
    if (uniqDivs.includes('NOV') && uniqDivs.some((d) => /^(INT|ADV|ALS|CHMP)$/.test(d))) noviceAlsoInHigherDivision++;
    for (let i = 0; i < uniqDivs.length; i++) {
      for (let j = i + 1; j < uniqDivs.length; j++) {
        const pairKey = `${uniqDivs[i]}+${uniqDivs[j]}`;
        crossDivOverlaps[pairKey] = (crossDivOverlaps[pairKey] || 0) + 1;
      }
    }
  }
  const unparsedRows = rounds.reduce((s, r) => s + (r.unparsedRows || 0), 0);
  const totalWithUnparsed = totalRowsParsed + unparsedRows;

  return {
    schemaVersion: EVENT_SCHEMA_VERSION,
    parserVersion: PARSER_VERSION,
    fetchedAt,
    source: sources.size === 1 ? [...sources][0] : sources.size > 1 ? 'mixed' : 'unknown',
    ...(meta ? {
      eventFrame: {
        daysCount: meta.daysCount ?? null,
        weekday: meta.weekday ?? null,
        seasonQuarter: meta.seasonQuarter ?? null,
        edition: meta.edition ?? null,
        countryCode: meta.countryCode ?? null,
        region: meta.region ?? null,
        usSubRegion: meta.usSubRegion ?? null,
        advAlsCount: meta.advAlsCount ?? null,
        advAlsShare: meta.advAlsShare ?? null,
        collisionEventsCount: meta.collisionEventsCount ?? null,
      },
    } : {}),
    sideDivisions: detectSideDivisions(labels),
    ...(sideDivisionCounts && Object.keys(sideDivisionCounts).length ? { sideDivisionCounts } : {}),
    judgesTotal: judgeDivisions.size,
    judgesInMultipleDivisions: multiDivJudges,
    judgePanelCount,
    roundsPerJudgeMax,
    roundsPerJudgeMean,
    doubleStarters,
    bothRolesSameDivision,
    noviceAlsoInHigherDivision,
    crossDivOverlaps,
    totalRowsParsed,
    unparsedRows,
    unparsedPct: totalWithUnparsed > 0 ? Number(((unparsedRows / totalWithUnparsed) * 100).toFixed(2)) : 0,
    hasAnyVotes,
    hasAnySums,
    hasAnyPlacements,
    divisions,
  };
}

// ---------------------------------------------------------------------------
// Dataset A guard
// ---------------------------------------------------------------------------

export function assertEventLevelAnonymous(record) {
  const walk = (val, path) => {
    if (val === null || typeof val === 'number' || typeof val === 'boolean') return;
    if (typeof val === 'string') {
      if (/[0-9a-f]{16,}/i.test(val)) throw new Error(`Dataset A: hex-like token at ${path}`);
      if (val.length > 60 && !/At$/.test(path)) throw new Error(`Dataset A: long string at ${path}`);
      return;
    }
    if (Array.isArray(val)) {
      if (!/divisions$/.test(path)) throw new Error(`Dataset A: unexpected array at ${path} (per-person rows are forbidden)`);
      val.forEach((v, i) => walk(v, `${path}[${i}]`));
      return;
    }
    for (const [k, v] of Object.entries(val)) {
      if (/[0-9a-f]{16,}/i.test(k)) throw new Error(`Dataset A: hex-like key at ${path}.${k}`);
      if (/^(key|nameKey|lKey|fKey|votes|placements|bib|name|rows)$/i.test(k)) throw new Error(`Dataset A: forbidden field "${k}" at ${path}`);
      walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(record, '');
  return true;
}

// ---------------------------------------------------------------------------
// Dataset B: RAM-only per-person features for one event
// ---------------------------------------------------------------------------

/**
 * Returns Map<personKey, feature> for trajectory aggregation (Dataset B).
 * RAM ONLY — callers must aggregate and discard; never serialize.
 */
export function extractPersonEventFeatures(rounds, meta = null) {
  const people = new Map();
  const byNameKey = new Map(); // nameKey -> Set of "division|role"
  const get = (key, role, division, nameKey = null) => {
    const id = `${key}`;
    if (!people.has(id)) {
      people.set(id, {
        role,
        division,
        nameKey: nameKey || null,
        firstRoundYShare: null,
        firstRoundState: null,
        firstRoundAltRank: null,
        roundStates: {},
        roundYShares: {},
        roundsCount: null,
        fieldSize: null,
        reached: 'prelim',
        finalPlace: null,
        finalCouples: null,
        estimatedTier: null,
        estimatedPoints: 0,
        finalVoteSpread: null,
        partnerKey: null,
        partnerFirstRoundYShare: null,
        panelJudgeKeys: { first: [], final: [], byRound: {} },
        firstVotesByJudge: {},
        votesByJudgeByRound: {},
        finalMarksByJudge: {},
        chiefJudgeActiveByRound: {},
        alsoStartedDivisions: [],
        ...(meta ? {
          eventMeta: {
            eventId: meta.eventId ?? null,
            eventDate: meta.eventDate ?? null,
            weekendKey: meta.weekendKey ?? null,
            daysCount: meta.daysCount ?? null,
            weekday: meta.weekday ?? null,
            seasonQuarter: meta.seasonQuarter ?? null,
            edition: meta.edition ?? null,
            countryCode: meta.countryCode ?? null,
            region: meta.region ?? null,
            subRegion: meta.subRegion ?? null,
            eventSize: meta.eventSize ?? null,
            advAlsCount: meta.advAlsCount ?? null,
            advAlsShare: meta.advAlsShare ?? null,
            collisionEventsCount: meta.collisionEventsCount ?? null,
          },
        } : {}),
      });
    } else if (nameKey && !people.get(id).nameKey) {
      people.get(id).nameKey = nameKey;
    }
    if (nameKey) {
      if (!byNameKey.has(nameKey)) byNameKey.set(nameKey, new Set());
      byNameKey.get(nameKey).add(`${division}|${role}`);
    }
    return people.get(id);
  };
  const byDiv = {};
  for (const r of rounds) (byDiv[r.division] ||= []).push(r);
  for (const [division, list] of Object.entries(byDiv)) {
    list.sort((a, b) => ROUND_ORDER[a.round] - ROUND_ORDER[b.round]);
    const first = list.find((r) => r.kind === 'callback');
    const shareOf = new Map();
    const firstFieldSize = {};
    if (first) {
      for (const t of first.tables) firstFieldSize[t.role] = t.rows.length;
    }
    for (const r of list) {
      if (r.kind === 'callback') {
        for (const t of r.tables) {
          const votingIdx = t.judges.map((j, i) => (j.isChief ? -1 : i)).filter((i) => i >= 0);
          const chiefIdx = t.judges.map((j, i) => (j.isChief ? i : -1)).filter((i) => i >= 0);
          const votingJudgeKeys = votingIdx.map((i) => t.judges[i].key).filter(Boolean);
          for (const row of t.rows) {
            const f = get(row.key, t.role, division, row.nameKey || null);
            const votingVotes = votingIdx.map((i) => row.votes[i]);
            const v = activeVotes(votingVotes);
            const yShare = v.length ? Number((countY(v) / v.length).toFixed(2)) : null;
            f.roundsCount = list.length;
            f.roundStates[r.round] = row.state;
            if (yShare !== null) f.roundYShares[r.round] = yShare;
            f.panelJudgeKeys.byRound[r.round] = votingJudgeKeys;
            const roundVotesByJudge = {};
            for (const i of votingIdx) {
              const jKey = t.judges[i].key;
              const jVote = row.votes[i];
              if (jKey && jVote) roundVotesByJudge[jKey] = jVote;
            }
            f.votesByJudgeByRound[r.round] = roundVotesByJudge;
            f.chiefJudgeActiveByRound[r.round] = chiefIdx.some((i) => row.votes[i] !== null && row.votes[i] !== undefined);
            if (r === first) {
              f.fieldSize = firstFieldSize[t.role] ?? null;
              f.firstRoundYShare = yShare;
              f.firstRoundState = row.state;
              f.firstRoundAltRank = row.altRank ?? null;
              f.panelJudgeKeys.first = votingJudgeKeys;
              f.firstVotesByJudge = { ...roundVotesByJudge };
              f.estimatedTier = estimateWsdcTier(firstFieldSize[t.role]);
              shareOf.set(row.key, f.firstRoundYShare);
            }
            if (ROUND_ORDER[r.round] > ROUND_ORDER[f.reached]) f.reached = r.round;
          }
        }
      } else {
        const finalTable = r.tables[0];
        const finalRows = finalTable?.rows || [];
        const finalJudgeIdx = (finalTable?.judges || []).map((j, i) => (j.isChief ? -1 : i)).filter((i) => i >= 0);
        const finalChiefIdx = (finalTable?.judges || []).map((j, i) => (j.isChief ? i : -1)).filter((i) => i >= 0);
        const finalJudgeKeys = finalJudgeIdx.map((i) => finalTable.judges[i].key).filter(Boolean);
        for (const row of finalRows) {
          const l = get(row.lKey, 'L', division, row.lNameKey || null);
          const f = get(row.fKey, 'F', division, row.fNameKey || null);
          const pVals = finalJudgeIdx.map((i) => row.placements?.[i]).filter((x) => typeof x === 'number');
          const spread = pVals.length >= 2 ? Math.max(...pVals) - Math.min(...pVals) : null;
          const marksByJudge = {};
          for (const i of finalJudgeIdx) {
            const jKey = finalTable.judges[i].key;
            const mark = row.placements?.[i];
            if (jKey && typeof mark === 'number') marksByJudge[jKey] = mark;
          }
          const chiefActive = finalChiefIdx.some((i) => row.placements?.[i] !== null && row.placements?.[i] !== undefined);
          l.roundsCount = list.length; f.roundsCount = list.length;
          l.reached = 'final'; f.reached = 'final';
          l.roundStates.final = 'FINAL'; f.roundStates.final = 'FINAL';
          l.finalPlace = row.place; f.finalPlace = row.place;
          l.finalCouples = finalRows.length; f.finalCouples = finalRows.length;
          l.finalVoteSpread = spread; f.finalVoteSpread = spread;
          l.partnerKey = row.fKey; f.partnerKey = row.lKey;
          l.partnerFirstRoundYShare = shareOf.get(row.fKey) ?? null;
          f.partnerFirstRoundYShare = shareOf.get(row.lKey) ?? null;
          l.panelJudgeKeys.final = finalJudgeKeys;
          f.panelJudgeKeys.final = finalJudgeKeys;
          l.panelJudgeKeys.byRound.final = finalJudgeKeys;
          f.panelJudgeKeys.byRound.final = finalJudgeKeys;
          l.finalMarksByJudge = { ...marksByJudge };
          f.finalMarksByJudge = { ...marksByJudge };
          l.chiefJudgeActiveByRound.final = chiefActive;
          f.chiefJudgeActiveByRound.final = chiefActive;
          const tierL = l.estimatedTier ?? estimateWsdcTier(finalRows.length);
          const tierF = f.estimatedTier ?? estimateWsdcTier(finalRows.length);
          l.estimatedTier = tierL;
          f.estimatedTier = tierF;
          l.estimatedPoints = estimateWsdcPoints(tierL, row.place);
          f.estimatedPoints = estimateWsdcPoints(tierF, row.place);
        }
      }
    }
  }
  for (const f of people.values()) {
    if (!f.nameKey) continue;
    const all = byNameKey.get(f.nameKey);
    if (all && all.size > 1) {
      const self = `${f.division}|${f.role}`;
      f.alsoStartedDivisions = [...all].filter((x) => x !== self);
    }
  }
  return people;
}

/**
 * Returns deduplicated RAM-only judge/panel records per (division, round, role)
 * for Dataset B (§ 7.13 / § 7.14: experience, learning curve, drift, mixed
 * panels, frequent pairs, workload concentration, Leader vs. Follower panels).
 *
 * Chief Judges are tracked separately via `chiefJudgePresent` / `chiefJudgeActive`
 * and excluded from regular `votingJudgeKeys` and agreement stats.
 */
export function extractJudgeRoundRecords(rounds, meta = null) {
  const records = [];
  for (const r of rounds) {
    for (const t of r.tables || []) {
      const votingIdx = t.judges.map((j, i) => (j.isChief ? -1 : i)).filter((i) => i >= 0);
      const chiefIdx = t.judges.map((j, i) => (j.isChief ? i : -1)).filter((i) => i >= 0);
      const votingJudgeKeys = votingIdx.map((i) => t.judges[i].key).filter(Boolean);
      const rows = t.rows || [];

      if (r.kind === 'callback') {
        const chiefJudgeActive = rows.some((row) => chiefIdx.some((i) => row.votes?.[i] !== null && row.votes?.[i] !== undefined));
        let pairAgree = 0;
        let pairTotal = 0;
        for (let a = 0; a < votingIdx.length; a++) {
          for (let b = a + 1; b < votingIdx.length; b++) {
            for (const row of rows) {
              const va = row.votes?.[votingIdx[a]];
              const vb = row.votes?.[votingIdx[b]];
              if (!va || !vb) continue;
              pairTotal++;
              if ((va === 'Y') === (vb === 'Y')) pairAgree++;
            }
          }
        }
        const byJudge = {};
        for (const i of votingIdx) {
          const jKey = t.judges[i].key;
          if (!jKey) continue;
          let y = 0;
          let total = 0;
          let agreeWithRest = 0;
          let comparedWithRest = 0;
          for (const row of rows) {
            const v = row.votes?.[i];
            if (!v) continue;
            total++;
            if (v === 'Y') y++;
            for (const o of votingIdx) {
              if (o === i) continue;
              const ov = row.votes?.[o];
              if (!ov) continue;
              comparedWithRest++;
              if ((v === 'Y') === (ov === 'Y')) agreeWithRest++;
            }
          }
          byJudge[jKey] = {
            yesRate: total ? Number((y / total).toFixed(4)) : null,
            agreeWithRestRate: comparedWithRest ? Number((agreeWithRest / comparedWithRest).toFixed(4)) : null,
            rowsScored: total,
          };
        }
        records.push({
          division: r.division,
          round: r.round,
          role: t.role,
          kind: 'callback',
          fieldSize: rows.length,
          votingJudgeKeys,
          chiefJudgePresent: chiefIdx.length > 0,
          chiefJudgeActive,
          panelAgreement: { agree: pairAgree, total: pairTotal },
          byJudge,
          ...(meta ? {
            eventMeta: {
              eventId: meta.eventId ?? null,
              eventDate: meta.eventDate ?? null,
              weekendKey: meta.weekendKey ?? null,
              seasonQuarter: meta.seasonQuarter ?? null,
              countryCode: meta.countryCode ?? null,
              region: meta.region ?? null,
              subRegion: meta.subRegion ?? null,
              eventSize: meta.eventSize ?? null,
            },
          } : {}),
        });
      } else {
        const chiefJudgeActive = rows.some((row) => chiefIdx.some((i) => row.placements?.[i] !== null && row.placements?.[i] !== undefined));
        const completeIdx = votingIdx.filter((i) => rows.every((row) => typeof row.placements?.[i] === 'number'));
        let rhoSum = 0;
        let rhoPairs = 0;
        const pairRhos = {};
        for (let a = 0; a < completeIdx.length; a++) {
          for (let b = a + 1; b < completeIdx.length; b++) {
            const ia = completeIdx[a];
            const ib = completeIdx[b];
            const rho = spearmanWithTies(rows.map((row) => row.placements[ia]), rows.map((row) => row.placements[ib]));
            if (rho !== null) {
              rhoSum += rho;
              rhoPairs++;
              pairRhos[`${ia}:${ib}`] = rho;
            }
          }
        }
        const byJudge = {};
        for (const i of completeIdx) {
          const jKey = t.judges[i].key;
          if (!jKey) continue;
          let rSum = 0;
          let rCnt = 0;
          for (const o of completeIdx) {
            if (o === i) continue;
            const k = i < o ? `${i}:${o}` : `${o}:${i}`;
            if (typeof pairRhos[k] === 'number') { rSum += pairRhos[k]; rCnt++; }
          }
          let diffSum = 0;
          let diffCnt = 0;
          for (const row of rows) {
            const others = completeIdx.filter((o) => o !== i).map((o) => row.placements[o]).sort((x, y) => x - y);
            if (!others.length) continue;
            const mid = Math.floor(others.length / 2);
            const med = others.length % 2 ? others[mid] : (others[mid - 1] + others[mid]) / 2;
            diffSum += Math.abs(row.placements[i] - med);
            diffCnt++;
          }
          byJudge[jKey] = {
            spearmanWithRest: rCnt ? Number((rSum / rCnt).toFixed(4)) : null,
            meanAbsDiffFromMedian: diffCnt ? Number((diffSum / diffCnt).toFixed(4)) : null,
            rowsScored: rows.length,
          };
        }
        records.push({
          division: r.division,
          round: r.round,
          role: t.role,
          kind: 'final',
          fieldSize: rows.length,
          votingJudgeKeys: completeIdx.map((i) => t.judges[i].key).filter(Boolean),
          chiefJudgePresent: chiefIdx.length > 0,
          chiefJudgeActive,
          panelAgreement: { rhoSum: Number(rhoSum.toFixed(4)), rhoPairs },
          byJudge,
          ...(meta ? {
            eventMeta: {
              eventId: meta.eventId ?? null,
              eventDate: meta.eventDate ?? null,
              weekendKey: meta.weekendKey ?? null,
              seasonQuarter: meta.seasonQuarter ?? null,
              countryCode: meta.countryCode ?? null,
              region: meta.region ?? null,
              subRegion: meta.subRegion ?? null,
              eventSize: meta.eventSize ?? null,
            },
          } : {}),
        });
      }
    }
  }
  return records;
}
