import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const EVENTS_PATH = path.join(ROOT, 'public/data/events.json');
const FUNNELS_PATHS = [
  path.join(ROOT, 'public/data/wsdc-round-funnels.json'),
  path.join(ROOT, 'public/data/wsdc-round-funnels-historical.json'),
];
const OUT_PATH = path.join(ROOT, 'public/data/event-scoring-links.json');
const META_PATH = path.join(ROOT, 'data/scoring-links-meta.json');

const USER_AGENT = 'SugarPushCommunityInsights/1.0 (+https://sugarpush.dance/about/)';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const FORCE = process.argv.includes('--force');
const OFFLINE = process.argv.includes('--offline');

const ISO_MAP = {
  FRA: 'FR', DEU: 'DE', SWE: 'SE', GBR: 'GB', USA: 'US', HUN: 'HU',
  POL: 'PL', NOR: 'NO', FIN: 'FI', ITA: 'IT', AUT: 'AT', ESP: 'ES', spa: 'ES',
  BEL: 'BE', NLD: 'NL', CHE: 'CH', PRT: 'PT', SVN: 'SI', BGR: 'BG',
  ROU: 'RO', CZE: 'CZ', IRL: 'IE', CAN: 'CA', SGP: 'SG', MYS: 'MY', KOR: 'KR',
  DNK: 'DK', EST: 'EE', LTU: 'LT', LVA: 'LV', UKR: 'UA', SVK: 'SK', HRV: 'HR',
  SRB: 'RS', GRC: 'GR', ISR: 'IL', TUR: 'TR', RUS: 'RU', AUS: 'AU', NZL: 'NZ',
};

function normName(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(wsdc|registry|trial|event|west coast swing|wcs)\b/g, ' ')
    .replace(/\b20\d{2}\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function daysBetween(a, b) {
  const ta = Date.parse(String(a || '').slice(0, 10));
  const tb = Date.parse(String(b || '').slice(0, 10));
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return Infinity;
  return Math.abs(ta - tb) / 86_400_000;
}

function detectSource(url) {
  if (/scoring\.dance/i.test(url)) return 'scoring.dance';
  if (/eepro\.com/i.test(url)) return 'eepro.com';
  return 'results';
}

function scoreNameMatch(evNorm, srcNorm) {
  if (!evNorm || !srcNorm) return 0;
  if (evNorm === srcNorm) return 1;
  if (evNorm.includes(srcNorm) || srcNorm.includes(evNorm)) return 0.9;
  const evTokens = new Set(evNorm.split(' ').filter((t) => t.length >= 2));
  const srcTokens = new Set(srcNorm.split(' ').filter((t) => t.length >= 2));
  if (evTokens.size === 0 || srcTokens.size === 0) return 0;
  let common = 0;
  for (const t of evTokens) if (srcTokens.has(t)) common++;
  return common / Math.max(Math.min(evTokens.size, srcTokens.size), 1);
}

function isWsdcOrTrial(ev) {
  const wsdc = ev.wsdc;
  if (wsdc === true || wsdc === 1 || String(wsdc || '').toLowerCase() === 'ja') return true;
  const text = `${ev.titel || ''} ${ev.kategorie || ''} ${ev.badge || ''}`.toLowerCase();
  return /\b(wsdc|trial)\b/.test(text);
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

async function fetchScoringDanceIndex(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
  });
  if (res.status === 403 || res.status === 429) {
    console.warn(`[event-scoring-links] Skipping ${url} on HTTP ${res.status}`);
    return [];
  }
  if (!res.ok) {
    console.warn(`[event-scoring-links] Skipping ${url} on HTTP ${res.status}`);
    return [];
  }
  const html = await res.text();
  const match = html.match(/processEvents\(\[([\s\S]*?)\]\);/);
  if (!match) return [];
  try {
    const items = JSON.parse('[' + match[1] + ']');
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

async function main() {
  const rawEvents = readJsonSafe(EVENTS_PATH, { events: [] });
  const events = Array.isArray(rawEvents) ? rawEvents : rawEvents.events || [];
  const mapping = readJsonSafe(OUT_PATH, {});
  const meta = readJsonSafe(META_PATH, { lastCheckedAt: null });

  const sources = [];
  const seenUrl = new Set();
  const addSource = (url, name, date, countryCode) => {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl || seenUrl.has(cleanUrl)) return;
    seenUrl.add(cleanUrl);
    sources.push({
      url: cleanUrl,
      source: detectSource(cleanUrl),
      name: String(name || '').trim(),
      norm: normName(name),
      date: String(date || '').slice(0, 10),
      countryCode: String(countryCode || '').toUpperCase().trim(),
    });
  };

  // 1. Local funnel files (0 requests)
  for (const p of FUNNELS_PATHS) {
    const data = readJsonSafe(p, { events: [] });
    for (const item of data.events || []) {
      addSource(item.sourceUrl, item.name, item.date, item.countryCode);
    }
  }

  // 2. Live scoring.dance index (at most 1x per 24h via timestamp gate)
  const lastMs = meta.lastCheckedAt ? Date.parse(meta.lastCheckedAt) : 0;
  const shouldFetchLive = !OFFLINE && (FORCE || !Number.isFinite(lastMs) || Date.now() - lastMs >= ONE_DAY_MS);

  if (shouldFetchLive) {
    const liveUrls = ['https://scoring.dance/enUS/recent', 'https://scoring.dance/enUS/upcoming'];
    let fetchedAny = false;
    for (const idxUrl of liveUrls) {
      const items = await fetchScoringDanceIndex(idxUrl);
      if (items.length > 0) fetchedAny = true;
      for (const e of items) {
        if (!(String(e.is_wsdc) === '1' || e.is_wsdc === true || e.is_wsdc === 1)) continue;
        const id = String(e.id || '').trim();
        if (!id) continue;
        const cc = ISO_MAP[e.country] || String(e.country || '').slice(0, 2).toUpperCase();
        const url = `https://scoring.dance/events/${id}/results/`;
        addSource(url, e.name, e.dt_event_from, cc);
      }
    }
    if (fetchedAny) {
      fs.mkdirSync(path.dirname(META_PATH), { recursive: true });
      fs.writeFileSync(
        META_PATH,
        JSON.stringify({ lastCheckedAt: new Date().toISOString() }, null, 2) + '\n',
        'utf8',
      );
    }
  } else {
    console.log(`[event-scoring-links] Live scoring.dance check skipped (lastCheckedAt=${meta.lastCheckedAt || 'none'}).`);
  }

  // 3. Match only WSDC/Trial events without an existing URL (sticky cache)
  let added = 0;
  for (const ev of events) {
    const id = String(ev.id || '').trim();
    if (!id || mapping[id]?.url) continue;
    if (!isWsdcOrTrial(ev)) continue;

    const evDate = String(ev.datum || '').slice(0, 10);
    const evCountry = String(ev.countryCode || '').toUpperCase().trim();
    const evNorm = normName(ev.titel);
    if (!evDate || !evNorm) continue;

    let best = null;
    let bestScore = 0;

    for (const src of sources) {
      const diff = daysBetween(evDate, src.date);
      if (diff > 4) continue;
      if (evCountry && src.countryCode && evCountry !== src.countryCode) continue;
      const nameScore = scoreNameMatch(evNorm, src.norm);
      if (nameScore < 0.75) continue;
      const combined = nameScore - diff * 0.02;
      if (combined > bestScore) {
        bestScore = combined;
        best = src;
      }
    }

    if (best) {
      mapping[id] = { url: best.url, source: best.source };
      added++;
    }
  }

  const total = Object.keys(mapping).length;
  fs.writeFileSync(OUT_PATH, JSON.stringify(mapping, null, 2) + '\n', 'utf8');
  console.log(
    `[event-scoring-links] +${added} new (${total} total) across ${sources.length} sources -> ${path.relative(ROOT, OUT_PATH)}`,
  );
}

main().catch((err) => {
  console.error('[event-scoring-links] Error:', err);
  process.exit(1);
});
