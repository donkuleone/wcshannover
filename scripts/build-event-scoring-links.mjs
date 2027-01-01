import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const EVENTS_PATH = path.join(ROOT, 'public/data/events.json');
const FUNNELS_PATHS = [
  path.join(ROOT, 'public/data/wsdc-round-funnels.json'),
  path.join(ROOT, 'public/data/wsdc-round-funnels-historical.json'),
];
const OUT_PATH = path.join(ROOT, 'public/data/event-scoring-links.json');

function normName(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(wsdc|registry|event|west coast swing|wcs)\b/g, ' ')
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

const rawEvents = JSON.parse(fs.readFileSync(EVENTS_PATH, 'utf8'));
const events = Array.isArray(rawEvents) ? rawEvents : rawEvents.events || [];

const sources = [];
const seenUrl = new Set();
for (const p of FUNNELS_PATHS) {
  if (!fs.existsSync(p)) continue;
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  for (const item of data.events || []) {
    const url = String(item.sourceUrl || '').trim();
    if (!url || seenUrl.has(url)) continue;
    seenUrl.add(url);
    sources.push({
      url,
      source: detectSource(url),
      name: String(item.name || '').trim(),
      norm: normName(item.name),
      date: String(item.date || '').slice(0, 10),
      countryCode: String(item.countryCode || '').toUpperCase().trim(),
    });
  }
}

const mapping = {};
let matched = 0;

for (const ev of events) {
  const id = String(ev.id || '').trim();
  if (!id) continue;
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
    matched++;
  }
}

fs.writeFileSync(OUT_PATH, JSON.stringify(mapping, null, 2) + '\n', 'utf8');
console.log(
  `[event-scoring-links] Matched ${matched} of ${events.length} events across ${sources.length} result sources -> ${path.relative(ROOT, OUT_PATH)}`,
);
