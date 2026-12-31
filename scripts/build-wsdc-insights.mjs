#!/usr/bin/env node
/**
 * Erzeugt die winzige, 100 % anonyme öffentliche Aggregat-JSON
 * `public/data/wsdc-community-insights.json` aus dem privaten R2-Snapshot
 * (`wcs-private/wsdc-analytics/snapshot.json.gz`, oder lokal via `--input`).
 *
 * Datenschutz-Gates:
 * 1. `assertSnapshotHasNoNames(snapshot)` prüft den Roh-Snapshot.
 * 2. `assertInsightsKAnonymity(insights, 15)` prüft jede veröffentlichte Gruppe (k >= 15)
 *    und schließt alle Roh-/ID-/Namens-Schlüssel hart aus.
 *
 * Beispiele:
 *   node scripts/build-wsdc-insights.mjs --dry-run
 *   node scripts/build-wsdc-insights.mjs --input /tmp/snapshot.json.gz --out public/data/wsdc-community-insights.json
 *   node scripts/build-wsdc-insights.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { assertSnapshotHasNoNames } from '../src/lib/wsdcAnalytics.ts';
import {
  assertInsightsPrivacyAndSampleFloor,
  buildWsdcCommunityInsights,
  MIN_MEDIAN_SAMPLE_SIZE,
} from '../src/lib/wsdcCommunityInsights.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_OUT = path.join(ROOT_DIR, 'public', 'data', 'wsdc-community-insights.json');
const DEFAULT_BUCKET = process.env.WSDC_ANALYTICS_R2_BUCKET || 'wcs-private';
const SNAPSHOT_KEY = 'wsdc-analytics/snapshot.json.gz';
const R2_TIMEOUT_MS = 30000;

function parseArgs(argv) {
  let inputPath = '';
  let outPath = DEFAULT_OUT;
  let dryRun = false;
  let bucket = DEFAULT_BUCKET;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') dryRun = true;
    else if (arg === '--input' && argv[i + 1]) inputPath = argv[++i];
    else if (arg.startsWith('--input=')) inputPath = arg.slice('--input='.length);
    else if (arg === '--out' && argv[i + 1]) outPath = argv[++i];
    else if (arg.startsWith('--out=')) outPath = arg.slice('--out='.length);
    else if (arg.startsWith('--bucket=')) bucket = arg.slice('--bucket='.length).trim() || DEFAULT_BUCKET;
    else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/build-wsdc-insights.mjs [--input PATH] [--out PATH] [--dry-run] [--bucket=wcs-private]',
      );
      process.exit(0);
    }
  }

  return { inputPath, outPath, dryRun, bucket };
}

function encodeR2Key(key) {
  return String(key)
    .split('/')
    .map((s) => encodeURIComponent(s))
    .join('/');
}

async function fetchSnapshotFromR2(bucket) {
  const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
  if (!accountId || !apiToken) {
    throw new Error(
      'CLOUDFLARE_ACCOUNT_ID oder CLOUDFLARE_API_TOKEN fehlen. Für lokale Nutzung `--input <datei>` angeben.',
    );
  }
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${encodeURIComponent(bucket)}/objects/${encodeR2Key(SNAPSHOT_KEY)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiToken}` },
    signal: AbortSignal.timeout(R2_TIMEOUT_MS),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`R2 GET "${SNAPSHOT_KEY}" fehlgeschlagen (HTTP ${res.status}): ${body.slice(0, 300)}`);
  }
  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function buildMarkdownSummary(insights, outBytes, snapGzBytes, snapRawBytes, dryRun) {
  const ov = insights.overview;
  const nov = insights.noviceProgression.overall;
  const lead = insights.noviceProgression.byRole.leader;
  const foll = insights.noviceProgression.byRole.follower;
  const mat = insights.noviceProgression.matureCohortOutcomes.overall;
  const alsTier = insights.eventSizeAndFrequency.find((m) => m.milestone === 'ALS');

  const lines = [
    `### WSDC Community Insights (${dryRun ? 'dry-run' : 'geschrieben'})`,
    `- **Bestand:** ${ov.totalDancers} Tänzer:innen (${ov.activeDancersRecent} aktiv in letzten 3 J.) · ${ov.totalScoringFinals} Finals · ${ov.totalEvents} Events`,
    `- **Snapshot-Größe:** ${formatBytes(snapGzBytes)} gzip / ${formatBytes(snapRawBytes)} ungezippt`,
    `- **Novice-Anteil:** ${ov.noviceShareAllPct}% gesamt (${ov.noviceCountAll}) · ${ov.noviceShareActivePct}% aktiv (${ov.noviceCountActive})`,
    `- **Novice → INT:** ${nov ? `Median ${nov.medianMonths} Mon. (n=${nov.n}, schnelles Viertel ≤ ${nov.p25Months}, jeder Zehnte ≥ ${nov.p90Months})` : 'noch zu wenig Daten'}`,
    `- **Rollen (NOV → INT):** Leader ${lead ? `${lead.medianMonths} Mon. (n=${lead.n})` : '–'} · Follower ${foll ? `${foll.medianMonths} Mon. (n=${foll.n})` : '–'}`,
    `- **Reife Kohorte 2015–2019:** ${mat ? `${mat.graduatedPct}% aufgestiegen · ${mat.stillActiveNovicePct}% aktiv in NOV · ${mat.stoppedInNovicePct}% pausiert (Median ${mat.stoppedMedianPoints} Pts, n=${mat.n})` : 'noch zu wenig Daten'}`,
    `- **US-Subregionen:** ${insights.regionalAllStarAndProgression.byUsSubRegion.map((s) => `${s.key}=${s.activeDancers}`).join(', ') || '–'}`,
    `- **Länder gesamt:** ${insights.regionalAllStarAndProgression.byCountry.length} Länder`,
    `- **All-Star nach Event-Größe:** ${alsTier && alsTier.byAvgTier.length > 0 ? alsTier.byAvgTier.map((t) => `${t.key}: ${t.medianMonths} Mon. (n=${t.n})`).join(' · ') : '–'}`,
    `- **Output-Größe:** ${formatBytes(outBytes)} (Zählungen offen, Mediane ab n >= ${insights.minMedianSampleSize} verifiziert)`,
  ];
  return lines.join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const startedAt = Date.now();

  let rawBuf;
  let sourceLabel;
  if (opts.inputPath) {
    rawBuf = await fs.readFile(path.resolve(opts.inputPath));
    sourceLabel = `local:${path.resolve(opts.inputPath)}`;
  } else {
    rawBuf = await fetchSnapshotFromR2(opts.bucket);
    sourceLabel = `r2:${opts.bucket}/${SNAPSHOT_KEY}`;
  }

  const isGzip = rawBuf.length >= 2 && rawBuf[0] === 0x1f && rawBuf[1] === 0x8b;
  const jsonStr = (isGzip ? gunzipSync(rawBuf) : rawBuf).toString('utf8');
  const snapGzBytes = isGzip ? rawBuf.length : 0;
  const snapRawBytes = Buffer.byteLength(jsonStr, 'utf8');
  const snapshot = JSON.parse(jsonStr);

  // Harter Datenschutz-Check am Eingang
  assertSnapshotHasNoNames(snapshot);

  const insights = buildWsdcCommunityInsights(snapshot, {
    minMedianSampleSize: MIN_MEDIAN_SAMPLE_SIZE,
  });

  // Harter Datenschutz- & Sample-Floor-Check am Ausgang
  assertInsightsPrivacyAndSampleFloor(insights, MIN_MEDIAN_SAMPLE_SIZE);

  const outJson = JSON.stringify(insights);
  const outBytes = Buffer.byteLength(outJson, 'utf8');

  if (!opts.dryRun) {
    await fs.mkdir(path.dirname(path.resolve(opts.outPath)), { recursive: true });
    await fs.writeFile(path.resolve(opts.outPath), outJson, 'utf8');
  }

  const durationMs = Date.now() - startedAt;
  const summary = buildMarkdownSummary(insights, outBytes, snapGzBytes, snapRawBytes, opts.dryRun);
  console.log(`=== Source: ${sourceLabel} | Duration: ${durationMs} ms ===\n${summary}`);

  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    await fs.appendFile(summaryPath, `${summary}\n`, 'utf8').catch(() => {});
  }
}

main().catch((err) => {
  console.error('✗ Insights-Build fehlgeschlagen:', err);
  process.exit(1);
});
