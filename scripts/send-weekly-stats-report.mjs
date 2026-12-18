#!/usr/bin/env node
/**
 * Erzeugt die wöchentliche Datenstatistik & den Seeding-Report aus public/data/events.json
 * und versendet sie über den bestehenden Google-Apps-Script-Webhook (`action: 'sync_report'`
 * mit `forceEmail: true`, `writeLog: false`).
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
import {
  buildStatsHistorySnapshot,
  computeStatsDelta,
} from '../src/lib/statsHistory.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_EVENTS_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');
const DEFAULT_HISTORY_PATH = path.join(ROOT_DIR, 'public', 'data', 'stats-history.json');
const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbydXDLN5lzdJGtC9PARLYXIBQxnrPwWcIrkj4caauq8JKeaV2DmIJYcVH_F5yWmVEA6/exec';
const DEFAULT_STATS_URL = 'https://www.wcs-hannover.de/stats/';

function parseArgs(argv) {
  let dryRun = false;
  let inputPath = DEFAULT_EVENTS_PATH;
  let historyPath = DEFAULT_HISTORY_PATH;
  let writeLog = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--write-log') {
      writeLog = true;
    } else if (arg === '--input' && argv[i + 1]) {
      inputPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--history' && argv[i + 1]) {
      historyPath = path.resolve(argv[i + 1]);
      i += 1;
    }
  }

  return { dryRun, inputPath, historyPath, writeLog };
}

function resolveSource() {
  const eventName = String(process.env.GITHUB_EVENT_NAME || '').trim();
  if (eventName === 'schedule') return 'Wochen-Statistik (Cron)';
  if (eventName === 'workflow_dispatch') return 'Wochen-Statistik (Manuell)';
  return 'Wochen-Statistik (Lokal)';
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
  const { dryRun, inputPath, historyPath, writeLog } = parseArgs(process.argv.slice(2));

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

  const secret = String(process.env.SYNC_REPORT_SECRET || '').trim();
  if (!secret) {
    console.log(
      'ℹ SYNC_REPORT_SECRET ist nicht gesetzt – Wochen-Statistik wird nur im Log ausgegeben (kein E-Mail-Versand).',
    );
    console.log('');
    console.log(details);
    return;
  }

  const endpoint = String(process.env.EVENTS_SOURCE_URL || '').trim() || DEFAULT_APPS_SCRIPT_URL;

  const body = {
    action: 'sync_report',
    secret,
    source: resolveSource(),
    status: 'ok',
    hasChanges: false,
    writeLog,
    sendEmail: true,
    forceEmail: true,
    added: 0,
    updated: 0,
    removed: 0,
    totalCount: stats.totals.total,
    regionalCount: stats.scopes.regionalHannover,
    wsdcCount: stats.totals.wsdcEvents,
    nominatimCalls: 0,
    summary,
    details,
    runUrl: resolveRunUrl(),
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Apps Script weekly stats HTTP ${res.status}: ${text.slice(0, 300)}`);
  }

  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Unerwartete Antwort von Apps Script (kein JSON): ${text.slice(0, 300)}`);
  }

  if (!parsed || parsed.ok !== true) {
    throw new Error(`Apps Script weekly stats abgelehnt: ${parsed?.error || text.slice(0, 300)}`);
  }

  console.log(`✓ Wochen-Statistik-Report versendet (${summary}, emailed=${parsed.emailed}, logged=${parsed.logged})`);
}

main().catch((err) => {
  console.error('✗ Fehler beim Senden des Wochen-Statistik-Reports:', err instanceof Error ? err.message : err);
  process.exit(1);
});
