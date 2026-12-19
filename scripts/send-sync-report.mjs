#!/usr/bin/env node
/**
 * Versendet am Ende des GitHub-Actions-Workflows `sync-events.yml` die E-Mail-Zusammenfassung
 * über `POST /api/admin/report-email` (Cloudflare Pages Function + Resend).
 *
 * Verhalten:
 * - Bei Fehlern in einem Sync-Schritt: IMMER Fehler-E-Mail.
 * - Bei inhaltlichen Event-Änderungen (oder Playlist-Änderung): E-Mail.
 * - Ohne Änderungen und ohne Fehler (auch bei manuellem Trigger): kein Versand.
 * - Fehlt das Repository Secret `ADMIN_API_TOKEN`: freundlicher Hinweis, kein Workflow-Fehler.
 * Die Lauf-Historie steht im Admin-Dashboard (`/admin/?tab=analytics`), nicht mehr in einem Sheet.
 */
import fs from 'node:fs/promises';
import { buildSyncReportMail } from '../src/lib/reportMail.ts';
import { sendReportEmail } from './report-mail.mjs';
function resolveSyncSource() {
  const eventName = String(process.env.GITHUB_EVENT_NAME || '').trim();
  if (eventName === 'schedule') return 'GitHub-Sync (4h-Cron)';
  if (eventName === 'repository_dispatch') return 'GitHub-Sync (Dispatch)';
  if (eventName === 'workflow_dispatch') return 'GitHub-Sync (Manuell/Automation)';
  if (eventName) return `GitHub-Sync (${eventName})`;
  return 'GitHub-Sync';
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

async function readReportIfExists(filePath) {
  if (!filePath) return null;
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function main() {
  const reportPath = String(process.env.SYNC_REPORT_PATH || '/tmp/sync-report.json').trim();
  const eventName = String(process.env.GITHUB_EVENT_NAME || '').trim();
  const playlistChanged = String(process.env.PLAYLIST_CHANGED || '').trim() === 'true';

  const outcomes = {
    syncEvents: String(process.env.SYNC_STEP_OUTCOME || '').trim(),
    syncPlaylist: String(process.env.PLAYLIST_STEP_OUTCOME || '').trim(),
    commit: String(process.env.COMMIT_STEP_OUTCOME || '').trim(),
  };

  const failedSteps = Object.entries(outcomes)
    .filter(([, outcome]) => outcome === 'failure' || outcome === 'cancelled')
    .map(([name, outcome]) => `${name}=${outcome}`);
  const isFailure = failedSteps.length > 0;

  const report = await readReportIfExists(reportPath);
  const hasEventChanges = Boolean(report?.hasChanges);
  const hasAnyContentChanges = hasEventChanges || playlistChanged;

  if (!isFailure && !hasAnyContentChanges) {
    console.log('ℹ Keine Änderungen und kein Fehler – E-Mail-Bericht übersprungen.');
    return;
  }

  const runUrl = report?.runUrl || resolveRunUrl();
  const source = report?.source || resolveSyncSource();
  const counts = report?.counts || {
    total: 0,
    regional: 0,
    wsdc: 0,
    added: 0,
    updated: 0,
    removed: 0,
    removedExpired: 0,
    removedOther: 0,
    nominatimCalls: 0,
  };

  let status = 'ok';
  let summary = report?.oneLineSummary || 'Keine Änderungen';
  let details = report?.plainTextReport || '';

  if (isFailure) {
    status = 'fehler';
    summary = `GitHub-Sync fehlgeschlagen (${failedSteps.join(', ')})`;
    details = [
      `Mindestens ein Schritt im Workflow "Sync Events from Cloudflare D1" ist fehlgeschlagen: ${failedSteps.join(', ')}.`,
      '',
      'Bitte öffne den GitHub-Actions-Lauf über den Link unten, um die genaue Fehlermeldung zu prüfen.',
    ].join('\n');
  } else if (!hasEventChanges && playlistChanged) {
    summary = 'Spotify-Playlist aktualisiert';
    details = 'Die Spotify-Community-Playlist (public/data/playlist.json) wurde aktualisiert. Keine Änderungen an den Veranstaltungen.';
  } else if (!hasEventChanges && !playlistChanged) {
    status = 'keine_aenderungen';
    summary =
      eventName === 'repository_dispatch'
        ? 'Keine Änderungen (manueller Dispatch-Sync)'
        : 'Keine Änderungen (manueller GitHub-Sync)';
  } else if (hasEventChanges && playlistChanged) {
    summary = `${summary} | Playlist aktualisiert`;
    details = `${details}\n\nSPOTIFY-PLAYLIST: Aktualisiert`.trim();
  }

  const mail = buildSyncReportMail({
    timestamp: new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date()),
    source,
    status,
    added: counts.added,
    updated: counts.updated,
    removed: counts.removed,
    totalCount: counts.total,
    regionalCount: counts.regional,
    wsdcCount: counts.wsdc,
    nominatimCalls: counts.nominatimCalls,
    summary,
    details,
    runUrl,
  });

  const result = await sendReportEmail(mail);
  if (result === 'sent') {
    console.log(`✓ E-Mail-Bericht gesendet (status=${status}): ${mail.subject}`);
  }
}
main().catch((err) => {
  console.error('⚠ Sync-Report-Callback fehlgeschlagen:', err instanceof Error ? err.message : err);
  // Fehler beim Melden soll einen erfolgreichen Daten-Commit nicht nachträglich rot färben,
  // außer wenn ohnehin ein Sync-Fehler vorlag.
  process.exit(0);
});
