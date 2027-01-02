#!/usr/bin/env node
/**
 * Quarterly Zero-PII reconciliation helper for scoring.dance & eepro.com.
 *
 * 1. Fetches https://scoring.dance/enUS/recent (single polite GET) and checks
 *    which WSDC events from 2025+ are missing from wsdc-event-registry.json.
 * 2. Appends newly discovered event stubs to wsdc-event-registry.json AND
 *    scripts/fetch-scoring-funnels.mjs only when --apply is passed (default: --dry-run report only).
 * 3. Never logs/writes names or personal data. Zero D1 reads/writes.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const USER_AGENT = 'SugarPushCommunityInsights/1.0 (+https://sugarpush.dance/about/)';
const REGISTRY_PATH = path.resolve('public/data/wsdc-event-registry.json');
const SCORING_SCRIPT = path.resolve('scripts/fetch-scoring-funnels.mjs');
const APPLY = process.argv.includes('--apply');

const ISO_MAP = {
  FRA: 'FR', DEU: 'DE', SWE: 'SE', GBR: 'GB', USA: 'US', HUN: 'HU',
  POL: 'PL', NOR: 'NO', FIN: 'FI', ITA: 'IT', AUT: 'AT', ESP: 'ES', spa: 'ES',
  BEL: 'BE', NLD: 'NL', CHE: 'CH', PRT: 'PT', SVN: 'SI', BGR: 'BG',
  ROU: 'RO', CZE: 'CZ', IRL: 'IE', CAN: 'CA', SGP: 'SG', MYS: 'MY', KOR: 'KR',
  DNK: 'DK', EST: 'EE', LTU: 'LT', LVA: 'LV', UKR: 'UA', SVK: 'SK', HRV: 'HR',
  SRB: 'RS', GRC: 'GR', ISR: 'IL', TUR: 'TR', RUS: 'RU', AUS: 'AU', NZL: 'NZ',
};

function regionFor(cc) {
  if (cc === 'US' || cc === 'CA') return 'NA';
  if (['SG', 'MY', 'KR', 'AU', 'NZ', 'JP', 'TW', 'CN', 'TH'].includes(cc)) return 'APAC';
  return 'EU';
}

async function main() {
  const registry = JSON.parse(await fs.readFile(REGISTRY_PATH, 'utf8'));
  const known = new Set(
    (registry.events || [])
      .filter((e) => e.source === 'scoring.dance' || (e.sourceUrl || '').includes('scoring.dance'))
      .map((e) => String(e.sourceId)),
  );

  const res = await fetch('https://scoring.dance/enUS/recent', {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
  });
  if (res.status === 403 || res.status === 429) {
    throw new Error(`Aborted safely on HTTP ${res.status} from scoring.dance/enUS/recent`);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} from scoring.dance/enUS/recent`);

  const html = await res.text();
  const match = html.match(/processEvents\(\[([\s\S]*?)\]\);/);
  if (!match) throw new Error('Could not find processEvents([...]) in scoring.dance/enUS/recent');
  const recent = JSON.parse('[' + match[1] + ']');

  const missing = recent
    .filter((e) => (String(e.is_wsdc) === '1' || e.is_wsdc === true || e.is_wsdc === 1))
    .filter((e) => !known.has(String(e.id)))
    .filter((e) => Number(String(e.dt_event_from || '').slice(0, 4)) >= 2025)
    .sort((a, b) => String(a.dt_event_from).localeCompare(String(b.dt_event_from)));

  console.log(`scoring.dance /enUS/recent checked: ${recent.length} events | new WSDC >= 2025 missing: ${missing.length}`);
  for (const e of missing) {
    console.log(`  + [${e.id}] ${String(e.dt_event_from || '').slice(0, 10)} ${e.country} — ${e.name}`);
  }

  if (!missing.length || !APPLY) return;

  const src = await fs.readFile(SCORING_SCRIPT, 'utf8');
  const alreadyScripted = new Set([...src.matchAll(/sourceId:\s*'(\d+)'/g)].map((m) => m[1]));
  const toInsert = missing.filter((e) => !alreadyScripted.has(String(e.id)));
  if (!toInsert.length) {
    console.log('All missing IDs are already registered in scripts/fetch-scoring-funnels.mjs.');
    return;
  }

  const lines = toInsert.map((e) => {
    const cc = ISO_MAP[e.country] || String(e.country || 'EU').slice(0, 2).toUpperCase();
    const date = String(e.dt_event_from || '').slice(0, 10);
    const name = String(e.name || '').replace(/\\/g, '').replace(/'/g, "\\'");
    return `  { sourceId: '${e.id}', region: '${regionFor(cc)}', name: '${name}', countryCode: '${cc}', date: '${date}', sizeBucket: 'medium', totalEventDancers: null },`;
  });

  const histMarker = '// Wave 1 & Wave 4 Historical Pre-COVID 2019/2020 pairs';
  const histIdx = src.indexOf(histMarker);
  const closeIdx = src.lastIndexOf('];', histIdx);
  if (histIdx === -1 || closeIdx === -1) throw new Error('Could not locate CURATED_EVENTS closing bracket');

  const stamp = new Date().toISOString().slice(0, 10);
  const updated = `${src.slice(0, closeIdx)}  // Quarterly auto-discovery (${stamp})\n${lines.join('\n')}\n${src.slice(closeIdx)}`;
  await fs.writeFile(SCORING_SCRIPT, updated, 'utf8');

  // Keep wsdc-event-registry.json in sync
  const regEvents = Array.isArray(registry.events) ? [...registry.events] : [];
  for (const e of toInsert) {
    const cc = ISO_MAP[e.country] || String(e.country || 'EU').slice(0, 2).toUpperCase();
    const date = String(e.dt_event_from || '').slice(0, 10);
    const id = String(e.id);
    regEvents.push({
      source: 'scoring.dance',
      sourceId: id,
      sourceUrl: `https://scoring.dance/events/${id}/results/`,
      name: String(e.name || '').trim() || null,
      date: date || null,
      endDate: null,
      daysCount: null,
      countryCode: cc,
      region: regionFor(cc),
      usSubRegion: null,
      sizeBucket: 'medium',
      totalEventDancers: null,
      hasDivisions: false,
    });
  }
  registry.generatedAt = new Date().toISOString();
  registry.events = regEvents;
  registry.eventsCount = regEvents.length;
  registry.eventsWithDivisions = regEvents.filter((e) => e.hasDivisions).length;
  await fs.writeFile(REGISTRY_PATH, JSON.stringify(registry, null, 2) + '\n', 'utf8');

  console.log(`Appended ${toInsert.length} new event(s) to wsdc-event-registry.json & scripts/fetch-scoring-funnels.mjs.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
