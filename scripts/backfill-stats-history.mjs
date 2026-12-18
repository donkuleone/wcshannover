#!/usr/bin/env node
/**
 * Erzeugt bzw. ergänzt `public/data/stats-history.json` rückwirkend aus der
 * Git-Historie von `public/data/events.json` (jeweils letzter Commit pro Kalendertag)
 * sowie dem aktuellen Stand auf der Platte.
 *
 * Aufruf:
 *   node scripts/backfill-stats-history.mjs
 *   node scripts/backfill-stats-history.mjs --dry-run
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeDatasetStats } from '../src/lib/stats.ts';
import {
  buildStatsHistorySnapshot,
  upsertStatsHistorySnapshot,
} from '../src/lib/statsHistory.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const EVENTS_REL_PATH = 'public/data/events.json';
const EVENTS_ABS_PATH = path.join(ROOT_DIR, EVENTS_REL_PATH);
const HISTORY_ABS_PATH = path.join(ROOT_DIR, 'public', 'data', 'stats-history.json');

const dryRun = process.argv.includes('--dry-run');

function getLatestCommitPerDay() {
  const out = execFileSync(
    'git',
    ['log', '--format=%H %ad', '--date=short', '--', EVENTS_REL_PATH],
    { cwd: ROOT_DIR, encoding: 'utf8' },
  );

  // `git log` liefert neueste Commits zuerst -> erster Treffer pro Tag ist der Tages-Endstand.
  const latestByDay = new Map();
  for (const rawLine of out.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const [hash, day] = line.split(/\s+/);
    if (!hash || !day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    if (!latestByDay.has(day)) {
      latestByDay.set(day, hash);
    }
  }

  return [...latestByDay.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

async function main() {
  let historyPayload = null;
  try {
    const rawExisting = await fs.readFile(HISTORY_ABS_PATH, 'utf8');
    historyPayload = JSON.parse(rawExisting);
  } catch {
    historyPayload = null;
  }

  const commitsByDay = getLatestCommitPerDay();
  let processed = 0;

  for (const [day, hash] of commitsByDay) {
    try {
      const jsonText = execFileSync('git', ['show', `${hash}:${EVENTS_REL_PATH}`], {
        cwd: ROOT_DIR,
        encoding: 'utf8',
        maxBuffer: 10 * 1024 * 1024,
      });
      const payload = JSON.parse(jsonText);
      const events = Array.isArray(payload?.events) ? payload.events : [];
      const stats = computeDatasetStats(events, {
        generatedAt: payload?.generatedAt || `${day}T12:00:00Z`,
        todayIso: payload?.todayIso || day,
      });
      const snapshot = buildStatsHistorySnapshot(stats, day);
      const res = upsertStatsHistorySnapshot(
        historyPayload,
        snapshot,
        payload?.generatedAt || new Date().toISOString(),
      );
      historyPayload = res.payload;
      processed += 1;
      console.log(
        `  ${day} (${hash.slice(0, 7)}): ${snapshot.totals.total} Events, ${snapshot.totals.socialsTotal} Socials, ${snapshot.coverage.countries} Länder, ${snapshot.coverage.cities} Städte`,
      );
    } catch (err) {
      console.warn(`  ⚠ Überspringe ${day} (${hash.slice(0, 7)}):`, err instanceof Error ? err.message : err);
    }
  }

  // Aktuellen Arbeitsstand auf der Platte ebenfalls einpflegen
  try {
    const currentRaw = await fs.readFile(EVENTS_ABS_PATH, 'utf8');
    const currentPayload = JSON.parse(currentRaw);
    const currentEvents = Array.isArray(currentPayload?.events) ? currentPayload.events : [];
    const currentStats = computeDatasetStats(currentEvents, {
      generatedAt: currentPayload?.generatedAt || new Date().toISOString(),
      todayIso: currentPayload?.todayIso || new Date().toISOString().slice(0, 10),
    });
    const currentSnap = buildStatsHistorySnapshot(currentStats);
    const res = upsertStatsHistorySnapshot(
      historyPayload,
      currentSnap,
      currentPayload?.generatedAt || new Date().toISOString(),
    );
    historyPayload = res.payload;
  } catch (err) {
    console.warn('⚠ Konnte aktuelle events.json nicht lesen:', err instanceof Error ? err.message : err);
  }

  if (!historyPayload) {
    console.error('✗ Keine Snapshots erzeugt.');
    process.exit(1);
  }

  console.log(
    `✓ Backfill abgeschlossen: ${processed} Git-Tage verarbeitet, insgesamt ${historyPayload.snapshots.length} Snapshots.`,
  );

  if (dryRun) {
    console.log('ℹ Dry-Run aktiv – keine Datei geschrieben.');
    return;
  }

  await fs.mkdir(path.dirname(HISTORY_ABS_PATH), { recursive: true });
  await fs.writeFile(HISTORY_ABS_PATH, JSON.stringify(historyPayload, null, 2) + '\n', 'utf8');
  console.log(`→ Geschrieben: ${path.relative(ROOT_DIR, HISTORY_ABS_PATH)}`);
}

main().catch((err) => {
  console.error('✗ Backfill fehlgeschlagen:', err);
  process.exit(1);
});
