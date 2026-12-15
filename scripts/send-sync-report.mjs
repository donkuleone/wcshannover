#!/usr/bin/env node
/**
 * Sendet den strukturierten Sync-Bericht (SyncLog + E-Mail-Zusammenfassung)
 * am Ende des GitHub-Actions-Workflows an die Google-Apps-Script-Web-App
 * (`action: 'sync_report'`).
 *
 * Verhalten:
 * - Bei Fehlern in einem Sync-Schritt: IMMER SyncLog-Zeile + Fehler-E-Mail.
 * - Bei inhaltlichen Event-Änderungen (oder Playlist-Änderung): SyncLog-Zeile + E-Mail.
 * - Bei manuellem Sheet-Trigger (`repository_dispatch`) ohne Änderungen: SyncLog-Zeile, keine E-Mail.
 * - Beim regulären 4h-Cron ohne Änderungen: kein Aufruf (kein Log-/Mail-Rauschen).
 * - Fehlt `SYNC_REPORT_SECRET`: freundlicher Hinweis, kein Workflow-Fehler.
 */
import fs from 'node:fs/promises';

const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbydXDLN5lzdJGtC9PARLYXIBQxnrPwWcIrkj4caauq8JKeaV2DmIJYcVH_F5yWmVEA6/exec';

function resolveSyncSource() {
  const eventName = String(process.env.GITHUB_EVENT_NAME || '').trim();
  if (eventName === 'schedule') return 'GitHub-Sync (4h-Cron)';
  if (eventName === 'repository_dispatch') return 'GitHub-Sync (Sheet-Menü)';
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
  const secret = String(process.env.SYNC_REPORT_SECRET || '').trim();
  const endpoint = String(process.env.EVENTS_SOURCE_URL || '').trim() || DEFAULT_APPS_SCRIPT_URL;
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
  const isManualTrigger =
    eventName === 'repository_dispatch' || eventName === 'workflow_dispatch';

  if (!isFailure && !hasAnyContentChanges && !isManualTrigger) {
    console.log('ℹ Keine Änderungen und kein Fehler – SyncLog/E-Mail-Callback übersprungen.');
    return;
  }

  if (!secret) {
    console.log(
      'ℹ SYNC_REPORT_SECRET ist in den GitHub Repository Secrets noch nicht gesetzt – Apps-Script-Bericht übersprungen.',
    );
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
      `Mindestens ein Schritt im Workflow "Sync Events from Google Sheet" ist fehlgeschlagen: ${failedSteps.join(', ')}.`,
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
        ? 'Keine Änderungen (manueller Sync über Sheet-Menü)'
        : 'Keine Änderungen (manueller GitHub-Sync)';
  } else if (hasEventChanges && playlistChanged) {
    summary = `${summary} | Playlist aktualisiert`;
    details = `${details}\n\nSPOTIFY-PLAYLIST: Aktualisiert`.trim();
  }

  const payload = {
    action: 'sync_report',
    secret,
    source,
    status,
    hasChanges: hasAnyContentChanges,
    writeLog: true,
    sendEmail: isFailure || hasAnyContentChanges,
    added: counts.added,
    updated: counts.updated,
    removed: counts.removed,
    removedExpired: counts.removedExpired,
    removedOther: counts.removedOther,
    totalCount: counts.total,
    regionalCount: counts.regional,
    wsdcCount: counts.wsdc,
    nominatimCalls: counts.nominatimCalls,
    summary,
    details,
    runUrl,
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Apps Script sync_report HTTP ${res.status}: ${text.slice(0, 300)}`);
  }

  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Unerwartete Antwort von Apps Script (kein JSON): ${text.slice(0, 300)}`);
  }

  if (!parsed || parsed.ok !== true) {
    throw new Error(`Apps Script sync_report abgelehnt: ${parsed?.error || text.slice(0, 300)}`);
  }

  console.log(
    `✓ Apps-Script-Bericht gesendet (status=${status}, log=${payload.writeLog}, mail=${payload.sendEmail})`,
  );
}

main().catch((err) => {
  console.error('⚠ Sync-Report-Callback fehlgeschlagen:', err instanceof Error ? err.message : err);
  // Fehler beim Melden soll einen erfolgreichen Daten-Commit nicht nachträglich rot färben,
  // außer wenn ohnehin ein Sync-Fehler vorlag.
  process.exit(0);
});
