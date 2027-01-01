/**
 * Shared cross-event metadata helper for WSDC funnel & prelim-starts runners.
 *
 * Computes metadata that is NOT present on a single event HTML page:
 *   - seasonQuarter (Q1-Q4), weekday (Mon-Sun), weekendKey (YYYY-Www), daysCount
 *   - edition (chronological series counter derived from normalized base name)
 *   - collisionEventsCount (other events in same region within +/-2 days)
 *   - advAlsCount / advAlsShare (Event Pyramid from ADV+ALS prelim starters)
 *
 * Pure & Zero-PII: operates strictly on event-level metadata and division counts.
 */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
const MAIN_DIVISIONS = new Set(['NOV', 'INT', 'ADV', 'ALS', 'CHMP']);

export function eventKeyOf(ev) {
  const source = ev?.source || 'scoring.dance';
  return `${source}:${ev?.sourceId}`;
}

function isoWeekKey(utcMs) {
  const d = new Date(utcMs);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const weekNo = Math.ceil(((d.getTime() - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function parseEventDate(dateStr) {
  const s = String(dateStr || '').trim();
  const full = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (full) {
    const year = Number(full[1]);
    const month = Number(full[2]);
    const day = Number(full[3]);
    const dateMs = Date.UTC(year, month - 1, day);
    const dt = new Date(dateMs);
    return {
      year,
      dateMs,
      isYearOnly: false,
      eventDate: `${full[1]}-${full[2]}-${full[3]}`,
      seasonQuarter: `Q${Math.floor((month - 1) / 3) + 1}`,
      weekday: WEEKDAYS[dt.getUTCDay()] ?? null,
      weekendKey: isoWeekKey(dateMs),
    };
  }
  const yr = s.match(/^(\d{4})/);
  const year = yr ? Number(yr[1]) : 0;
  return {
    year,
    // Mid-year fallback keeps chronological sorting stable; excluded from same-weekend checks.
    dateMs: year ? Date.UTC(year, 5, 15) : 0,
    isYearOnly: true,
    eventDate: year ? String(year) : null,
    seasonQuarter: null,
    weekday: null,
    weekendKey: null,
  };
}

export function computeDaysCount(startDate, endDate) {
  if (!startDate || !endDate) return null;
  const a = parseEventDate(startDate);
  const b = parseEventDate(endDate);
  if (a.isYearOnly || b.isYearOnly || b.dateMs < a.dateMs) return null;
  return Math.round((b.dateMs - a.dateMs) / 86400000) + 1;
}

export function normalizeSeriesName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\b20\d{2}\b/g, ' ')
    .replace(/\b(1st|2nd|3rd|\d+th)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Computes chronological edition numbers per event series (same normalized name).
 * Returns Map<eventKey, editionNumber>.
 */
export function computeEventEditions(events) {
  const groups = new Map();
  for (const ev of events || []) {
    const base = normalizeSeriesName(ev?.name);
    if (!base) continue;
    const { year, dateMs } = parseEventDate(ev?.date);
    if (!year) continue;
    if (!groups.has(base)) groups.set(base, []);
    groups.get(base).push({ key: eventKeyOf(ev), dateMs, year });
  }
  const out = new Map();
  for (const list of groups.values()) {
    list.sort((a, b) => a.dateMs - b.dateMs || a.key.localeCompare(b.key));
    const seenKeys = new Set();
    let idx = 0;
    for (const item of list) {
      if (seenKeys.has(item.key)) continue;
      seenKeys.add(item.key);
      idx++;
      out.set(item.key, idx);
    }
  }
  return out;
}

/**
 * Counts OTHER events in the same region within +/-2 days (exact dates only).
 * Returns Map<eventKey, count>.
 */
export function computeCollisionCounts(events) {
  const dated = [];
  const seen = new Set();
  for (const ev of events || []) {
    const key = eventKeyOf(ev);
    if (seen.has(key)) continue;
    seen.add(key);
    const parsed = parseEventDate(ev?.date);
    if (parsed.isYearOnly || !parsed.dateMs) continue;
    dated.push({
      key,
      region: ev?.region || (ev?.source === 'eepro.com' ? 'NA' : 'EU'),
      dateMs: parsed.dateMs,
    });
  }
  dated.sort((a, b) => a.dateMs - b.dateMs);

  const out = new Map();
  for (let i = 0; i < dated.length; i++) {
    const cur = dated[i];
    let count = 0;
    for (let j = i - 1; j >= 0 && cur.dateMs - dated[j].dateMs <= TWO_DAYS_MS; j--) {
      if (dated[j].region === cur.region && dated[j].key !== cur.key) count++;
    }
    for (let j = i + 1; j < dated.length && dated[j].dateMs - cur.dateMs <= TWO_DAYS_MS; j++) {
      if (dated[j].region === cur.region && dated[j].key !== cur.key) count++;
    }
    out.set(cur.key, count);
  }
  return out;
}

/**
 * Computes Event Pyramid metrics (ADV+ALS prelim starters & share of main divisions).
 * Accepts either:
 *   - parsed rounds from `wsdc-results-parser.mjs` (`[{ division, kind, round, tables }]`)
 *   - legacy Dataset-A `divisions[]` (`[{ division, roles: { L: { prelim, ... }, F: { ... } } }]`)
 */
export function computeAdvAlsPyramid(roundsOrDivisions) {
  if (!Array.isArray(roundsOrDivisions) || roundsOrDivisions.length === 0) {
    return { advAlsCount: null, advAlsShare: null };
  }

  let total = 0;
  let advAls = 0;

  const isLegacyDivisions = Boolean(roundsOrDivisions[0]?.roles);
  if (isLegacyDivisions) {
    for (const d of roundsOrDivisions) {
      if (!MAIN_DIVISIONS.has(d?.division)) continue;
      const l = d.roles?.L?.prelim ?? d.roles?.L?.semi ?? 0;
      const f = d.roles?.F?.prelim ?? d.roles?.F?.semi ?? 0;
      const sum = (Number.isFinite(l) ? l : 0) + (Number.isFinite(f) ? f : 0);
      total += sum;
      if (d.division === 'ADV' || d.division === 'ALS') advAls += sum;
    }
  } else {
    const byDiv = new Map();
    for (const r of roundsOrDivisions) {
      if (!MAIN_DIVISIONS.has(r?.division) || r?.kind !== 'callback') continue;
      if (!byDiv.has(r.division)) byDiv.set(r.division, []);
      byDiv.get(r.division).push(r);
    }
    for (const [div, list] of byDiv.entries()) {
      const first = list.find((r) => r.round === 'prelim') || list.find((r) => r.round === 'quarter') || list.find((r) => r.round === 'semi');
      if (!first) continue;
      const sum = (first.tables || []).reduce((acc, t) => acc + (t.rows?.length || 0), 0);
      total += sum;
      if (div === 'ADV' || div === 'ALS') advAls += sum;
    }
  }

  if (total <= 0) return { advAlsCount: null, advAlsShare: null };
  return {
    advAlsCount: advAls,
    advAlsShare: Number((advAls / total).toFixed(4)),
  };
}

/**
 * Builds the complete `meta` object accepted by `buildEventLevelRecord()`,
 * `extractPersonEventFeatures()`, and `extractJudgeRoundRecords()`.
 */
export function buildEventMeta(ev, { editions, collisions, advAlsCount = null, advAlsShare = null } = {}) {
  const key = eventKeyOf(ev);
  const parsedDate = parseEventDate(ev?.date);
  const region = ev?.region || (ev?.source === 'eepro.com' ? 'NA' : 'EU');
  const subRegion = ev?.usSubRegion ?? ev?.subRegion ?? null;
  return {
    eventId: `${ev?.source || 'scoring.dance'}:${ev?.sourceId}`,
    eventDate: parsedDate.eventDate,
    weekendKey: parsedDate.weekendKey,
    daysCount: ev?.daysCount ?? computeDaysCount(ev?.date, ev?.endDate),
    weekday: parsedDate.weekday,
    seasonQuarter: parsedDate.seasonQuarter,
    edition: editions instanceof Map ? (editions.get(key) ?? null) : null,
    countryCode: ev?.countryCode ?? null,
    region,
    usSubRegion: region === 'NA' ? subRegion : null,
    subRegion,
    eventSize: ev?.sizeBucket ?? null,
    advAlsCount,
    advAlsShare,
    collisionEventsCount: collisions instanceof Map ? (collisions.get(key) ?? 0) : null,
  };
}
