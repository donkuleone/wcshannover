/**
 * Shared Zero-PII results parser for scoring.dance & eepro.com (WSDC Jack & Jill).
 *
 * Used by BOTH data paths (see docs/data-insights-prelim-starts-konzept.md § 8):
 *   - Dataset A (event level, delta-able): `wsdc-round-funnels.json`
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

export const PARSER_VERSION = '2.0.0';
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
      const placements = hdr.judges.map((j) => (j.isChief ? null : toNum(cells[j.idx]?.text)));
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
      const votes = hdr.judges.map((j) => (j.isChief ? null : normalizeVote(cells[j.idx]?.text)));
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
  for (const t of tables(html)) {
    const rows = rowsOf(t.body);
    if (rows.length < 3) continue;
    const title = stripTags(rows[0].body);
    labels.push(title);
    const division = classifyMainDivision(title);
    const round = classifyRound(title);
    if (!division || !round || round === 'final') continue;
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
  return { rounds: mergeRoleTables(rounds), labels };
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
  const voting = table.judges.filter((j) => !j.isChief).length;
  const rows = table.rows.map((r) => ({ ...r, v: activeVotes(r.votes) }));
  const n = rows.length;
  const cb = rows.filter((r) => r.state === 'CB');
  const alt = rows.filter((r) => r.state === 'ALT' || r.altRank);
  const alternatesMarkedPromoted = rows.filter((r) => r.state === 'CB' && r.altRank).length;
  const yanHistogram = {};
  let unanimousYes = 0;
  let unanimousNo = 0;
  let loneDissent = 0;
  for (const r of rows) {
    const key = `${countY(r.v)}-${countA(r.v)}-${countN(r.v)}`;
    yanHistogram[key] = (yanHistogram[key] || 0) + 1;
    if (r.v.length && countY(r.v) === r.v.length) unanimousYes++;
    if (r.v.length && countN(r.v) === r.v.length) unanimousNo++;
    const y = countY(r.v);
    if (r.v.length >= 3 && (y === r.v.length - 1 || y === 1)) loneDissent++;
  }
  const minYcb = cb.length ? Math.min(...cb.map((r) => countY(r.v))) : null;
  const minSumCb = cb.length && cb.every((r) => r.sum !== null) ? Math.min(...cb.map((r) => r.sum)) : null;
  const nearCutIn = minYcb === null ? 0 : cb.filter((r) => countY(r.v) === minYcb).length;
  const nearCutOut = minYcb === null ? 0 : rows.filter((r) => r.state !== 'CB' && countY(r.v) >= minYcb - 1).length;
  const decidedByAltVotes = minYcb === null ? 0 : cb.filter((r) => countY(r.v) === minYcb && rows.some((o) => o.state !== 'CB' && countY(o.v) === minYcb)).length;
  const tiesAtCut = minSumCb === null ? 0 : rows.filter((r) => r.state !== 'CB' && r.sum === minSumCb).length;
  // pairwise agreement (Y vs not-Y) — sufficient statistics for pooling
  let agree = 0;
  let pairs = 0;
  const idxs = table.judges.map((j, i) => (j.isChief ? -1 : i)).filter((i) => i >= 0);
  for (let a = 0; a < idxs.length; a++) {
    for (let b = a + 1; b < idxs.length; b++) {
      for (const r of table.rows) {
        const va = r.votes[idxs[a]];
        const vb = r.votes[idxs[b]];
        if (!va || !vb) continue;
        pairs++;
        if ((va === 'Y') === (vb === 'Y')) agree++;
      }
    }
  }
  return {
    n,
    callbacks: cb.length,
    alternates: alt.length,
    alternatesMarkedPromoted,
    votingJudges: voting,
    chiefJudgePresent: table.judges.some((j) => j.isChief),
    yanHistogram,
    unanimousYes,
    unanimousNo,
    loneDissent,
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
  let polarizers = 0;
  let podiumWithoutFirst = 0;
  for (const r of rows) {
    const p = judgeIdx.map((i) => r.placements[i]);
    if (!p.length) continue;
    const spread = Math.max(...p) - Math.min(...p);
    spreadBuckets[spread <= 2 ? '0-2' : spread <= 5 ? '3-5' : '6+']++;
    if (Math.min(...p) <= 2 && Math.max(...p) >= couples - 1) polarizers++;
    if ((r.place ?? 99) <= 3 && !p.includes(1)) podiumWithoutFirst++;
  }
  const winner = rows[0];
  const wp = winner ? judgeIdx.map((i) => winner.placements[i]) : [];
  const firsts = wp.filter((x) => x === 1).length;
  const headToHead = {};
  for (const [a, b] of [[1, 2], [3, 4], [5, 6]]) {
    const ra = rows.find((r) => r.place === a);
    const rb = rows.find((r) => r.place === b);
    if (!ra || !rb || !judgeIdx.length) continue;
    const prefer = judgeIdx.filter((i) => ra.placements[i] < rb.placements[i]).length;
    headToHead[`${a}v${b}`] = { judgesPreferringUpper: prefer, judges: judgeIdx.length, decidedByOneJudge: Math.abs(prefer - (judgeIdx.length - prefer)) <= 1 };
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
    chiefJudgePresent: table.judges.some((j) => j.isChief),
    spreadBuckets,
    polarizers,
    podiumWithoutFirst,
    winnerMajorityFirsts: wp.length ? firsts > wp.length / 2 : null,
    winnerWithoutAnyFirst: wp.length ? firsts === 0 : null,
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

/**
 * Build the Dataset-A record for one event from parsed rounds.
 * Returns ONLY aggregates (counts/flags), keyed by division → role → round.
 */
export function buildEventLevelRecord(rounds, { labels = [], fetchedAt = new Date().toISOString() } = {}) {
  const byDiv = {};
  for (const r of rounds) (byDiv[r.division] ||= []).push(r);
  const divisions = [];
  const judgeDivisions = new Map();
  const nameDivRoles = new Map();

  for (const [division, list] of Object.entries(byDiv)) {
    list.sort((a, b) => ROUND_ORDER[a.round] - ROUND_ORDER[b.round]);
    const roles = { L: { rounds: {} }, F: { rounds: {} } };
    const callbackRounds = list.filter((r) => r.kind === 'callback');
    const finalRound = list.find((r) => r.kind === 'final');

    for (const r of list) {
      for (const t of r.tables) for (const j of t.judges) {
        if (!j.key) continue;
        if (!judgeDivisions.has(j.key)) judgeDivisions.set(j.key, new Set());
        judgeDivisions.get(j.key).add(division);
      }
    }

    for (const r of callbackRounds) {
      for (const t of r.tables) {
        if (!roles[t.role]) continue;
        roles[t.role].rounds[r.round] = callbackTableMetrics(t);
        for (const row of t.rows) {
          if (!row.nameKey) continue;
          if (!nameDivRoles.has(row.nameKey)) nameDivRoles.set(row.nameKey, new Set());
          nameDivRoles.get(row.nameKey).add(`${division}|${t.role}`);
        }
      }
    }

    // within-event paths
    const firstCb = callbackRounds[0];
    const pathStats = {};
    for (const role of ['L', 'F']) {
      const firstTable = firstCb?.tables.find((t) => t.role === role);
      const firstMap = new Map((firstTable?.rows || []).map((row) => [row.key, row]));
      const firstCbRows = (firstTable?.rows || []).filter((x) => x.state === 'CB');
      const minYcb = firstCbRows.length ? Math.min(...firstCbRows.map((x) => countY(activeVotes(x.votes)))) : null;
      const stats = { finalistsByFirstRound: emptyBucketCounts(), podiumByFirstRound: emptyBucketCounts(), unanimousOutInLaterRound: 0, unanimousFirstRound: 0, alternateCallups: 0, warmStartersToPodium: 0 };
      if (firstTable) stats.unanimousFirstRound = firstTable.rows.filter((row) => prelimBucket(row, minYcb) === 'unanimous').length;
      // alternates that appear in the next round
      for (let i = 0; i + 1 < list.length; i++) {
        const cur = list[i].tables.find((t) => t.role === role);
        if (!cur || list[i].kind !== 'callback') continue;
        const nextKeys = new Set(list[i + 1].kind === 'final'
          ? list[i + 1].tables.flatMap((t) => t.rows.map((row) => (role === 'L' ? row.lKey : row.fKey)))
          : (list[i + 1].tables.find((t) => t.role === role)?.rows || []).map((row) => row.key));
        stats.alternateCallups += cur.rows.filter((row) => row.state === 'ALT' && nextKeys.has(row.key)).length;
      }
      if (callbackRounds.length >= 2 && firstTable) {
        const later = callbackRounds[callbackRounds.length - 1].tables.find((t) => t.role === role);
        const laterMap = new Map((later?.rows || []).map((row) => [row.key, row]));
        for (const row of firstTable.rows) {
          if (prelimBucket(row, minYcb) !== 'unanimous') continue;
          const lr = laterMap.get(row.key);
          if (lr && lr.state !== 'CB') stats.unanimousOutInLaterRound++;
        }
      }
      if (finalRound) {
        for (const row of finalRound.tables[0]?.rows || []) {
          const key = role === 'L' ? row.lKey : row.fKey;
          const b = prelimBucket(firstMap.get(key), minYcb);
          const bucket = b === 'out' ? 'none' : b;
          stats.finalistsByFirstRound[bucket]++;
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
    if (finalRound?.tables[0]) {
      finalMetrics = finalTableMetrics(finalRound.tables[0]);
      const strength = (role, key) => {
        const t = firstCb?.tables.find((x) => x.role === role);
        const row = t?.rows.find((x) => x.key === key);
        if (!row) return 'na';
        const v = activeVotes(row.votes);
        const share = v.length ? countY(v) / v.length : 0;
        return share >= 0.8 ? 'high' : share >= 0.5 ? 'mid' : 'low';
      };
      for (const row of finalRound.tables[0].rows) {
        const k = `L${strength('L', row.lKey)}_F${strength('F', row.fKey)}`;
        partnerMatrix[k] ||= { couples: 0, placeSum: 0, podium: 0 };
        partnerMatrix[k].couples++;
        partnerMatrix[k].placeSum += row.place ?? 0;
        if ((row.place ?? 99) <= 3) partnerMatrix[k].podium++;
      }
    }

    divisions.push({
      division,
      roundsCount: list.length,
      hasQuarter: list.some((r) => r.round === 'quarter'),
      hasSemi: list.some((r) => r.round === 'semi'),
      roles: { L: { ...roles.L, paths: pathStats.L }, F: { ...roles.F, paths: pathStats.F } },
      final: finalMetrics,
      partnerMatrix,
    });
  }

  let multiDivJudges = 0;
  for (const set of judgeDivisions.values()) if (set.size > 1) multiDivJudges++;
  // Double starts are neutral facts: WSDC points are tracked separately per role,
  // so e.g. Intermediate as leader + Novice as follower is regular — never label these as hidden pros.
  let doubleStarters = 0;
  let bothRolesSameDivision = 0;
  let noviceAlsoInHigherDivision = 0;
  for (const set of nameDivRoles.values()) {
    if (set.size > 1) doubleStarters++;
    const arr = [...set];
    const divs = arr.map((x) => x.split('|')[0]);
    if (divs.length !== new Set(divs).size) bothRolesSameDivision++;
    if (divs.includes('NOV') && divs.some((d) => /^(INT|ADV|ALS|CHMP)$/.test(d))) noviceAlsoInHigherDivision++;
  }

  return {
    schemaVersion: EVENT_SCHEMA_VERSION,
    parserVersion: PARSER_VERSION,
    fetchedAt,
    sideDivisions: detectSideDivisions(labels),
    judgesTotal: judgeDivisions.size,
    judgesInMultipleDivisions: multiDivJudges,
    doubleStarters,
    bothRolesSameDivision,
    noviceAlsoInHigherDivision,
    unparsedRows: rounds.reduce((s, r) => s + (r.unparsedRows || 0), 0),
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
export function extractPersonEventFeatures(rounds) {
  const people = new Map();
  const get = (key, role, division) => {
    const id = `${key}`;
    if (!people.has(id)) people.set(id, { role, division, firstRoundYShare: null, firstRoundState: null, reached: 'prelim', finalPlace: null, partnerFirstRoundYShare: null });
    return people.get(id);
  };
  const byDiv = {};
  for (const r of rounds) (byDiv[r.division] ||= []).push(r);
  for (const [division, list] of Object.entries(byDiv)) {
    list.sort((a, b) => ROUND_ORDER[a.round] - ROUND_ORDER[b.round]);
    const first = list.find((r) => r.kind === 'callback');
    const shareOf = new Map();
    for (const r of list) {
      if (r.kind === 'callback') {
        for (const t of r.tables) for (const row of t.rows) {
          const f = get(row.key, t.role, division);
          if (r === first) {
            const v = activeVotes(row.votes);
            f.firstRoundYShare = v.length ? Number((countY(v) / v.length).toFixed(2)) : null;
            f.firstRoundState = row.state;
            shareOf.set(row.key, f.firstRoundYShare);
          }
          if (ROUND_ORDER[r.round] > ROUND_ORDER[f.reached]) f.reached = r.round;
        }
      } else {
        for (const row of r.tables[0]?.rows || []) {
          const l = get(row.lKey, 'L', division);
          const f = get(row.fKey, 'F', division);
          l.reached = 'final'; f.reached = 'final';
          l.finalPlace = row.place; f.finalPlace = row.place;
          l.partnerFirstRoundYShare = shareOf.get(row.fKey) ?? null;
          f.partnerFirstRoundYShare = shareOf.get(row.lKey) ?? null;
        }
      }
    }
  }
  return people;
}
