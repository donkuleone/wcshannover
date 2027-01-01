#!/usr/bin/env node
/**
 * Zero-PII drift detector for WSDC round-funnel datasets.
 *
 * Compares live aggregate metrics from wsdc-round-funnels.json (+ historical)
 * against public/data/wsdc-round-funnels-baseline.json and flags only genuine
 * surprises:
 *   1. Value drift >= 1.5 percentage points (final rate, n >= 5)
 *   2. Yearly Novice avg field-size shift >= 10% (n >= 10)
 *   3. Ranking flip (EU vs. NA in a division, or among the 4 EU subregions)
 *   4. Country newly crossing n >= 10 valid events
 *
 * Usage:
 *   node scripts/check-funnel-drift.mjs --write-baseline
 *   node scripts/check-funnel-drift.mjs --report-out /tmp/drift.md
 *   node scripts/check-funnel-drift.mjs --baseline <path> --report-out <path>
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const SUMMARY_PATH = path.resolve('public/data/wsdc-round-funnels-summary.json');
const DEFAULT_BASELINE_PATH = path.resolve('public/data/wsdc-round-funnels-baseline.json');

const PCT_THRESHOLD = 1.5;
const SIZE_PCT_THRESHOLD = 10.0;
const NORDICS = new Set(['SE', 'NO', 'FI', 'DK']);
const UK_IE = new Set(['GB', 'IE']);
const SOUTH_SE = new Set(['ES', 'PT', 'IT', 'SI', 'BG', 'RO']);

function parseArgs(argv) {
  let baselinePath = DEFAULT_BASELINE_PATH;
  let reportOut = null;
  let writeBaseline = false;
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--write-baseline') writeBaseline = true;
    else if (a === '--baseline' && argv[i + 1]) baselinePath = path.resolve(argv[++i]);
    else if (a === '--report-out' && argv[i + 1]) reportOut = path.resolve(argv[++i]);
  }
  return { baselinePath, reportOut, writeBaseline };
}

function getDivStats(ev, divKey) {
  const d = (ev.divisions || []).find((x) => x.division === divKey);
  if (!d || !d.roles) return null;
  const L = d.roles.L || {};
  const F = d.roles.F || {};
  const lE = L.prelim ?? L.semi ?? L.entrants ?? 0;
  const lF = L.final ?? 0;
  const fE = F.prelim ?? F.semi ?? F.entrants ?? 0;
  const fF = F.final ?? 0;
  const totE = lE + fE;
  const totF = lF + fF;
  if (totE <= 0 || totF <= 0) return null;
  return { lE, lF, fE, fF, totE, totF };
}

function summarize(events, divKey) {
  let n = 0;
  let sumE = 0;
  let sumF = 0;
  for (const ev of events) {
    const s = getDivStats(ev, divKey);
    if (!s) continue;
    n++;
    sumE += s.totE;
    sumF += s.totF;
  }
  if (!n) return null;
  return {
    n,
    avgE: +(sumE / n).toFixed(1),
    pct: +((sumF / sumE) * 100).toFixed(1),
  };
}

function euSubregionOf(countryCode) {
  if (NORDICS.has(countryCode)) return 'Nordics';
  if (UK_IE.has(countryCode)) return 'UK & Ireland';
  if (SOUTH_SE.has(countryCode)) return 'South & SE EU';
  return 'Central EU';
}

function computeMetrics(curEvents, histEvents) {
  const cv = curEvents.filter((e) => (e.divisions || []).length > 0);
  const hv = histEvents.filter((e) => (e.divisions || []).length > 0);
  const allV = [...cv, ...hv];

  const byDiv = {};
  for (const div of ['NOV', 'INT', 'ADV', 'ALS', 'CHMP']) {
    byDiv[div] = {
      EU: summarize(cv.filter((e) => e.region === 'EU'), div),
      NA: summarize(cv.filter((e) => e.region === 'NA'), div),
      APAC: summarize(cv.filter((e) => e.region === 'APAC'), div),
    };
  }

  const noviceSize = {};
  for (const [label, fn] of [
    ['small', (s) => s.totE < 120],
    ['medium', (s) => s.totE >= 120 && s.totE < 180],
    ['large', (s) => s.totE >= 180],
  ]) {
    const pick = (reg) =>
      cv.filter((e) => {
        if (e.region !== reg) return false;
        const s = getDivStats(e, 'NOV');
        return s && fn(s);
      });
    noviceSize[label] = {
      EU: summarize(pick('EU'), 'NOV'),
      NA: summarize(pick('NA'), 'NOV'),
    };
  }

  const euSubregions = {};
  for (const name of ['Nordics', 'Central EU', 'South & SE EU', 'UK & Ireland']) {
    euSubregions[name] = summarize(
      cv.filter((e) => e.region === 'EU' && euSubregionOf(e.countryCode) === name),
      'NOV',
    );
  }

  const years = {};
  for (const ev of allV) {
    const yr = String(ev.date || '').slice(0, 4);
    if (!/^202[2-9]$/.test(yr)) continue;
    (years[yr] ||= []).push(ev);
  }
  const byYearNov = {};
  for (const yr of Object.keys(years).sort()) {
    byYearNov[yr] = summarize(years[yr], 'NOV');
  }

  const countryCounts = {};
  for (const ev of cv) {
    const cc = String(ev.countryCode || 'XX');
    countryCounts[cc] = (countryCounts[cc] || 0) + 1;
  }

  return {
    generatedAt: new Date().toISOString().slice(0, 10),
    validCurrent: cv.length,
    validHistorical: hv.length,
    byDiv,
    noviceSize,
    euSubregions,
    byYearNov,
    countryCounts,
  };
}

function detectDrift(prev, next) {
  const alerts = [];

  const checkPct = (label, a, b) => {
    if (!a || !b || a.n < 5 || b.n < 5) return;
    const diff = +(b.pct - a.pct).toFixed(1);
    if (Math.abs(diff) >= PCT_THRESHOLD) {
      alerts.push({
        type: 'Wert-Drift',
        label,
        before: `${a.pct.toFixed(1)} % (n=${a.n})`,
        after: `${b.pct.toFixed(1)} % (n=${b.n})`,
        delta: `${diff > 0 ? '+' : ''}${diff.toFixed(1)} Pp.`,
      });
    }
  };

  for (const div of Object.keys(next.byDiv)) {
    for (const reg of ['EU', 'NA', 'APAC']) {
      checkPct(`${div} · ${reg}`, prev.byDiv?.[div]?.[reg], next.byDiv[div][reg]);
    }
    const pEu = prev.byDiv?.[div]?.EU;
    const pNa = prev.byDiv?.[div]?.NA;
    const nEu = next.byDiv[div].EU;
    const nNa = next.byDiv[div].NA;
    if (pEu && pNa && nEu && nNa && nEu.n >= 5 && nNa.n >= 5) {
      const prevDiff = pEu.pct - pNa.pct;
      const nextDiff = nEu.pct - nNa.pct;
      if ((prevDiff > 0.2 && nextDiff < -0.2) || (prevDiff < -0.2 && nextDiff > 0.2)) {
        alerts.push({
          type: 'Rangfolge gekippt',
          label: `${div} · EU vs. NA`,
          before: `EU ${pEu.pct.toFixed(1)} % vs. NA ${pNa.pct.toFixed(1)} %`,
          after: `EU ${nEu.pct.toFixed(1)} % vs. NA ${nNa.pct.toFixed(1)} %`,
          delta: 'Führung gewechselt',
        });
      }
    }
  }

  for (const bucket of ['small', 'medium', 'large']) {
    for (const reg of ['EU', 'NA']) {
      checkPct(
        `NOV ${bucket} · ${reg}`,
        prev.noviceSize?.[bucket]?.[reg],
        next.noviceSize[bucket][reg],
      );
    }
  }

  for (const name of Object.keys(next.euSubregions)) {
    checkPct(`EU-Cluster · ${name}`, prev.euSubregions?.[name], next.euSubregions[name]);
  }

  const rankOf = (obj) =>
    Object.entries(obj || {})
      .filter(([, v]) => v && v.n >= 5)
      .sort((a, b) => a[1].pct - b[1].pct)
      .map(([k]) => k);
  const prevRank = rankOf(prev.euSubregions);
  const nextRank = rankOf(next.euSubregions);
  if (prevRank.length === nextRank.length && prevRank.join('|') !== nextRank.join('|')) {
    alerts.push({
      type: 'Rangfolge gekippt',
      label: 'EU-Cluster (engstes → offenstes)',
      before: prevRank.join(' → '),
      after: nextRank.join(' → '),
      delta: 'Reihenfolge geändert',
    });
  }

  for (const [yr, curStats] of Object.entries(next.byYearNov)) {
    const oldStats = prev.byYearNov?.[yr];
    if (!oldStats || !curStats || oldStats.n < 10 || curStats.n < 10) continue;
    const rel = +(((curStats.avgE - oldStats.avgE) / oldStats.avgE) * 100).toFixed(1);
    if (Math.abs(rel) >= SIZE_PCT_THRESHOLD) {
      alerts.push({
        type: 'Feldgrößen-Sprung',
        label: `Jahr ${yr} Ø Novice`,
        before: `${oldStats.avgE.toFixed(1)} (n=${oldStats.n})`,
        after: `${curStats.avgE.toFixed(1)} (n=${curStats.n})`,
        delta: `${rel > 0 ? '+' : ''}${rel.toFixed(1)} %`,
      });
    }
  }

  for (const [cc, cnt] of Object.entries(next.countryCounts)) {
    const oldCnt = prev.countryCounts?.[cc] || 0;
    if (oldCnt < 10 && cnt >= 10) {
      alerts.push({
        type: 'Neue Belastbarkeit',
        label: `Land ${cc}`,
        before: `n=${oldCnt}`,
        after: `n=${cnt}`,
        delta: '≥ 10 Events erreicht',
      });
    }
  }

  return alerts;
}

function buildIssueMarkdown(prev, next, alerts) {
  const rows = alerts
    .map((a) => `| ${a.type} | ${a.label} | ${a.before} | ${a.after} | **${a.delta}** |`)
    .join('\n');

  return `## Daten-Überraschung im vierteljährlichen Round-Funnel-Abgleich

*Vergleich:* **${prev.validCurrent}** → **${next.validCurrent}** gültige aktuelle Events (\`2025–2026\`) · **${next.validHistorical}** historische Events (\`2018–2024\`)

| Signal | Kennzahl | Vorher (${prev.generatedAt}) | Jetzt (${next.generatedAt}) | Veränderung |
|---|---|---|---|---|
${rows}

### Kurze Checkliste zum Reagieren
- [ ] Prüfen, ob die Verschiebung eine echte Trendänderung oder nur ein kleiner Nachzügler-Effekt ist.
- [ ] Bei Bedarf Kennzahlen in \`src/pages/NoviceDivisionPage.tsx\`, \`src/lib/insightsSsg.ts\`, \`docs/data-insights-3-wcs-regions.md\` (und später \`/insights/wcs-regions/\`) nachziehen.
- [ ] Falls die Zahl überraschend oder spannend ist: als kurzen Community-Post (Reddit / Facebook / YouTube-Short) einplanen.

*Automatisch erzeugt von \`.github/workflows/sync-round-funnels.yml\` (Zero PII, 0 D1-Queries).*
`;
}

async function main() {
  const { baselinePath, reportOut, writeBaseline } = parseArgs(process.argv);
  const summary = JSON.parse(await fs.readFile(SUMMARY_PATH, 'utf8'));
  const allEvents = summary.events || [];
  const curEvents = allEvents.filter((e) => Number(String(e.date || '').slice(0, 4)) >= 2025);
  const histEvents = allEvents.filter((e) => Number(String(e.date || '').slice(0, 4)) < 2025);
  const next = computeMetrics(curEvents, histEvents);

  if (writeBaseline) {
    await fs.writeFile(baselinePath, JSON.stringify(next, null, 2) + '\n', 'utf8');
    console.log(`Baseline written to ${path.relative(process.cwd(), baselinePath)} (${next.validCurrent} current / ${next.validHistorical} historical valid events).`);
    return;
  }

  let prev;
  try {
    prev = JSON.parse(await fs.readFile(baselinePath, 'utf8'));
  } catch {
    console.log('No baseline found yet — skipping drift report.');
    console.log('DRIFT_FOUND=false');
    return;
  }

  const alerts = detectDrift(prev, next);
  console.log(`Drift check complete: ${alerts.length} alert(s).`);
  for (const a of alerts) {
    console.log(`  - [${a.type}] ${a.label}: ${a.before} -> ${a.after} (${a.delta})`);
  }

  if (alerts.length > 0 && reportOut) {
    await fs.writeFile(reportOut, buildIssueMarkdown(prev, next, alerts), 'utf8');
    console.log(`Report written to ${reportOut}`);
  }
  console.log(`DRIFT_FOUND=${alerts.length > 0 ? 'true' : 'false'}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
