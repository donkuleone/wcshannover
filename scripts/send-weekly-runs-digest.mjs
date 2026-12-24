#!/usr/bin/env node
/**
 * Erstellt die wöchentliche kombinierte E-Mail-Zusammenfassung (Freitagmittag):
 *   1. Automation-Läufe der letzten 7 Tage aus Cloudflare D1 (`GET /api/admin/runs?days=7&limit=500`)
 *   2. Datenstatistik & Seeding-Report aus `public/data/events.json` (+ 7-Tage-Delta)
 *
 * Versand über `POST /api/admin/report-email` (Resend, Repository Secret ADMIN_API_TOKEN).
 *
 * Aufruf:
 *   node scripts/send-weekly-runs-digest.mjs
 *   node scripts/send-weekly-runs-digest.mjs --dry-run
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXPECTED_RUN_INTERVAL_HOURS } from '../src/lib/runAnalytics.ts';
import {
  computeDatasetStats,
  formatStatsOneLineSummary,
  formatStatsPlainTextReport,
} from '../src/lib/stats.ts';
import {
  buildStatsHistorySnapshot,
  computeStatsDelta,
} from '../src/lib/statsHistory.ts';
import { sendReportEmail } from './report-mail.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_EVENTS_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');
const DEFAULT_HISTORY_PATH = path.join(ROOT_DIR, 'public', 'data', 'stats-history.json');
const DEFAULT_STATS_URL = 'https://www.wcs-hannover.de/admin/?tab=stats';

const RUNS_ENDPOINT = 'https://sugarpush.dance/api/admin/runs?days=7&limit=500';
const ADMIN_ANALYTICS_URL = 'https://sugarpush.dance/admin/?tab=analytics';
const DAYS = 7;

function parseArgs(argv) {
  return {
    dryRun: argv.includes('--dry-run'),
  };
}

function formatBerlinDate(iso) {
  if (!iso) return '–';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function formatTotals(t) {
  const parts = [];
  if (t.created) parts.push(`+${t.created} neu`);
  if (t.updated) parts.push(`~${t.updated} geändert`);
  if (t.enriched) parts.push(`✨${t.enriched} angereichert`);
  if (t.archived) parts.push(`↓${t.archived} archiviert`);
  if (t.reactivated) parts.push(`↺${t.reactivated} reaktiviert`);
  if (t.deleted) parts.push(`×${t.deleted} gelöscht`);
  return parts.length ? parts.join(', ') : 'keine Datenänderungen';
}

async function loadStatsSection() {
  try {
    const raw = await fs.readFile(DEFAULT_EVENTS_PATH, 'utf8');
    const payload = JSON.parse(raw);
    const events = Array.isArray(payload?.events) ? payload.events : [];
    const stats = computeDatasetStats(events, {
      generatedAt: payload?.generatedAt || '',
      todayIso: payload?.todayIso || new Date().toISOString().slice(0, 10),
    });

    let delta = null;
    try {
      const historyRaw = await fs.readFile(DEFAULT_HISTORY_PATH, 'utf8');
      const historyPayload = JSON.parse(historyRaw);
      const snapshots = Array.isArray(historyPayload?.snapshots) ? historyPayload.snapshots : [];
      delta = computeStatsDelta(snapshots, buildStatsHistorySnapshot(stats), 7);
    } catch {
      delta = null;
    }

    return {
      stats,
      summary: formatStatsOneLineSummary(stats, delta),
      details: formatStatsPlainTextReport(stats, { statsUrl: DEFAULT_STATS_URL, delta }),
    };
  } catch (err) {
    return {
      stats: null,
      summary: '',
      details: `Datenstatistik konnte nicht geladen werden: ${err instanceof Error ? err.message : err}`,
    };
  }
}

function buildDigestMail(runs, statsSection, now = new Date()) {
  const totals = {
    runs: runs.length,
    ok: 0,
    noChanges: 0,
    errors: 0,
    running: 0,
    created: 0,
    updated: 0,
    enriched: 0,
    archived: 0,
    reactivated: 0,
    deleted: 0,
  };

  /** @type {Map<string, any>} */
  const bySource = new Map();
  /** @type {Record<string, string>} */
  const latestBySource = {};

  for (const r of runs) {
    const status = String(r.status || '').toLowerCase();
    if (status === 'ok') totals.ok += 1;
    else if (status === 'keine_aenderungen') totals.noChanges += 1;
    else if (status === 'fehler') totals.errors += 1;
    else totals.running += 1;

    totals.created += Number(r.created || 0);
    totals.updated += Number(r.updated || 0);
    totals.enriched += Number(r.enriched || 0);
    totals.archived += Number(r.archived || 0);
    totals.reactivated += Number(r.reactivated || 0);
    totals.deleted += Number(r.deleted || 0);

    const src = String(r.source || 'unbekannt');
    if (!latestBySource[src] || String(r.started_at || '') > latestBySource[src]) {
      latestBySource[src] = String(r.started_at || '');
    }

    if (!bySource.has(src)) {
      bySource.set(src, {
        source: src,
        runs: 0,
        ok: 0,
        noChanges: 0,
        errors: 0,
        created: 0,
        updated: 0,
        enriched: 0,
        archived: 0,
        reactivated: 0,
        deleted: 0,
        latestAt: '',
        latestSummary: '',
      });
    }
    const entry = bySource.get(src);
    entry.runs += 1;
    if (status === 'ok') entry.ok += 1;
    else if (status === 'keine_aenderungen') entry.noChanges += 1;
    else if (status === 'fehler') entry.errors += 1;
    entry.created += Number(r.created || 0);
    entry.updated += Number(r.updated || 0);
    entry.enriched += Number(r.enriched || 0);
    entry.archived += Number(r.archived || 0);
    entry.reactivated += Number(r.reactivated || 0);
    entry.deleted += Number(r.deleted || 0);
    if (!entry.latestAt || String(r.started_at || '') >= entry.latestAt) {
      entry.latestAt = String(r.started_at || '');
      entry.latestSummary = String(r.summary || '').trim();
    }
  }

  const failedRuns = runs.filter((r) => String(r.status || '').toLowerCase() === 'fehler');
  const latestActiveTotal =
    runs.find((r) => r.active_total_after != null)?.active_total_after ??
    statsSection?.stats?.totals?.total ??
    null;

  const sortedSources = [...bySource.values()].sort(
    (a, b) =>
      b.errors - a.errors ||
      b.created + b.updated + b.enriched - (a.created + a.updated + a.enriched) ||
      a.source.localeCompare(b.source),
  );

  // Prüfe erwartete Kurz-Intervall-Quellen (≤ 10 Tage), die in den letzten 7 Tagen nicht liefen.
  const overdueShort = Object.entries(EXPECTED_RUN_INTERVAL_HOURS)
    .filter(([, expectedHours]) => expectedHours <= 24 * 10)
    .filter(([src]) => !latestBySource[src])
    .map(([src]) => src);

  const dateLabel = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now);

  const statusBadge = totals.errors > 0 ? `⚠ ${totals.errors} Fehler` : '✅ Alles grün';
  const totalPart = latestActiveTotal != null ? ` · ${latestActiveTotal} aktiv` : '';
  const subject = `[WCS Wochenbericht ${dateLabel}] ${totals.runs} Läufe · +${totals.created} neu${totalPart} · ${statusBadge}`;

  const lines = [
    `WCS Hannover & Sugar Push – Wöchentlicher Gesamtbericht (${dateLabel})`,
    `Zeitraum Automation-Läufe: letzte ${DAYS} Tage`,
    '',
    '════════════════════════════════════════════════════════════════════════',
    '1. AUTOMATION-LÄUFE (LETZTE 7 TAGE)',
    '════════════════════════════════════════════════════════════════════════',
    `• Läufe gesamt: ${totals.runs} (${totals.ok} ok, ${totals.noChanges} ohne Änderungen, ${totals.errors} Fehler)`,
    `• Änderungen gesamt: ${formatTotals(totals)}`,
  ];
  if (latestActiveTotal != null) {
    lines.push(`• Aktive Events in D1 (letzter Stand): ${latestActiveTotal}`);
  }
  lines.push(`• Admin-Analytics: ${ADMIN_ANALYTICS_URL}`);

  if (failedRuns.length > 0) {
    lines.push('', 'FEHLGESCHLAGENE LÄUFE');
    for (const r of failedRuns.slice(0, 15)) {
      const summary = String(r.summary || 'ohne Detailtext').trim();
      lines.push(`• [${formatBerlinDate(r.started_at)}] ${r.source}: ${summary}`);
      if (r.details_url) lines.push(`  ${r.details_url}`);
    }
  }

  if (overdueShort.length > 0) {
    lines.push('', 'IN DEN LETZTEN 7 TAGEN NICHT GELAUFEN (erwartet ≤ 10 Tage)');
    for (const src of overdueShort) {
      lines.push(`• ${src}`);
    }
  }

  lines.push('', 'PRO QUELLE');
  for (const s of sortedSources) {
    const errPart = s.errors ? ` | ${s.errors} Fehler` : '';
    lines.push(`• ${s.source} (${s.runs}×${errPart}): ${formatTotals(s)}`);
    if (s.latestSummary) {
      lines.push(`  ↳ Letzter Lauf (${formatBerlinDate(s.latestAt)}): ${s.latestSummary.slice(0, 220)}`);
    }
  }

  lines.push(
    '',
    '════════════════════════════════════════════════════════════════════════',
    '2. DATENSTATISTIK & SEEDING-REPORT',
    '════════════════════════════════════════════════════════════════════════',
    statsSection.details,
    '',
    'Hinweis: Einzel-E-Mails nach jedem Sync-Lauf sowie der separate Montags-Statistik-Report sind abgeschaltet; Sofort-Mails kommen nur noch bei Sync-Fehlern.',
  );

  return { subject, text: lines.join('\n') };
}

async function fetchRuns() {
  const token = String(process.env.ADMIN_API_TOKEN || '').trim();
  if (!token) {
    console.log('ℹ ADMIN_API_TOKEN ist nicht gesetzt – Wochenbericht übersprungen.');
    return null;
  }
  const res = await fetch(RUNS_ENDPOINT, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  if (!res.ok || !parsed?.ok) {
    throw new Error(`admin/runs HTTP ${res.status}: ${parsed?.error || text.slice(0, 300)}`);
  }
  return Array.isArray(parsed.runs) ? parsed.runs : [];
}

async function main() {
  const { dryRun } = parseArgs(process.argv.slice(2));
  const [runs, statsSection] = await Promise.all([fetchRuns(), loadStatsSection()]);
  if (runs === null) return;

  const mail = buildDigestMail(runs, statsSection);
  if (dryRun) {
    console.log(`SUBJECT: ${mail.subject}\n`);
    console.log(mail.text);
    return;
  }

  const result = await sendReportEmail(mail);
  if (result === 'sent') {
    console.log(`✓ Kombinierter Wochenbericht gesendet: ${mail.subject}`);
  }
}

main().catch((err) => {
  console.error('Fehler beim Wochenbericht:', err instanceof Error ? err.message : err);
  process.exit(1);
});
