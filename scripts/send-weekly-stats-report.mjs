#!/usr/bin/env node
/**
 * Erzeugt die wöchentliche Datenstatistik & den Seeding-Report aus public/data/events.json
 * und versendet sie per E-Mail über `POST /api/admin/report-email` (Resend, Repository Secret
 * `ADMIN_API_TOKEN`).
 *
 * Aufruf:
 *   node scripts/send-weekly-stats-report.mjs --dry-run
 *   node scripts/send-weekly-stats-report.mjs
 *   node scripts/send-weekly-stats-report.mjs --input public/data/events.json
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeDatasetStats,
  formatStatsOneLineSummary,
  formatStatsPlainTextReport,
} from '../src/lib/stats.ts';
import { buildStatsReportMail } from '../src/lib/reportMail.ts';
import { sendReportEmail } from './report-mail.mjs';
import {
  buildStatsHistorySnapshot,
  computeStatsDelta,
} from '../src/lib/statsHistory.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_EVENTS_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');
const DEFAULT_HISTORY_PATH = path.join(ROOT_DIR, 'public', 'data', 'stats-history.json');
const DEFAULT_STATS_URL = 'https://www.wcs-hannover.de/admin/?tab=stats';

function parseArgs(argv) {
  let dryRun = false;
  let inputPath = DEFAULT_EVENTS_PATH;
  let historyPath = DEFAULT_HISTORY_PATH;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--input' && argv[i + 1]) {
      inputPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--history' && argv[i + 1]) {
      historyPath = path.resolve(argv[i + 1]);
      i += 1;
    }
  }

  return { dryRun, inputPath, historyPath };
}

function resolveRunUrl() {
  const server = String(process.env.GITHUB_SERVER_URL || '').trim();
  const repo = String(process.env.GITHUB_REPOSITORY || '').trim();
  const runId = String(process.env.GITHUB_RUN_ID || '').trim();
  if (server && repo && runId) {
    return `${server}/${repo}/actions/runs/${runId}`;
  }
  return '';
}

async function main() {
  const { dryRun, inputPath, historyPath } = parseArgs(process.argv.slice(2));

  const raw = await fs.readFile(inputPath, 'utf8');
  const payload = JSON.parse(raw);
  const events = Array.isArray(payload?.events) ? payload.events : [];

  const stats = computeDatasetStats(events, {
    generatedAt: payload?.generatedAt || '',
    todayIso: payload?.todayIso || new Date().toISOString().slice(0, 10),
  });

  let delta = null;
  try {
    const historyRaw = await fs.readFile(historyPath, 'utf8');
    const historyPayload = JSON.parse(historyRaw);
    const snapshots = Array.isArray(historyPayload?.snapshots) ? historyPayload.snapshots : [];
    const currentSnap = buildStatsHistorySnapshot(stats);
    delta = computeStatsDelta(snapshots, currentSnap, 7);
  } catch {
    delta = null;
  }

  const summary = formatStatsOneLineSummary(stats, delta);
  const details = formatStatsPlainTextReport(stats, { statsUrl: DEFAULT_STATS_URL, delta });

  if (dryRun) {
    console.log(summary);
    console.log('='.repeat(72));
    console.log(details);
    return;
  }

  if (!String(process.env.ADMIN_API_TOKEN || '').trim()) {
    console.log('ℹ ADMIN_API_TOKEN ist nicht gesetzt – Wochen-Statistik wird nur im Log ausgegeben (kein E-Mail-Versand).');
    console.log('');
    console.log(details);
    return;
  }

  const mail = buildStatsReportMail(summary, details, resolveRunUrl());
  await sendReportEmail(mail);
  console.log(`✓ Wochen-Statistik-Report versendet (${summary})`);
}
main().catch((err) => {
  console.error('✗ Fehler beim Senden des Wochen-Statistik-Reports:', err instanceof Error ? err.message : err);
  process.exit(1);
});
