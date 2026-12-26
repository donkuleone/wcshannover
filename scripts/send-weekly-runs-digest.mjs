#!/usr/bin/env node
/**
 * Erstellt die wöchentliche kombinierte E-Mail-Zusammenfassung (Freitagmittag)
 * als gestaltete HTML-Mail mit vollständigem Plaintext-Fallback:
 *   1. Automation-Läufe der letzten 7 Tage aus Cloudflare D1 (`GET /api/admin/runs?days=7&limit=500`)
 *   2. Datenstatistik & Seeding-Report aus `public/data/events.json` (+ 7-Tage-Delta)
 *
 * Versand über `POST /api/admin/report-email` (Resend, Repository Secret ADMIN_API_TOKEN).
 *
 * Aufruf:
 *   node scripts/send-weekly-runs-digest.mjs
 *   node scripts/send-weekly-runs-digest.mjs --dry-run
 *   node scripts/send-weekly-runs-digest.mjs --dry-run-html > /tmp/digest.html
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
    dryRunHtml: argv.includes('--dry-run-html'),
  };
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatSigned(n) {
  const v = Number(n || 0);
  if (v > 0) return `+${v}`;
  if (v < 0) return `−${Math.abs(v)}`;
  return '0';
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
    const baseEvents = Array.isArray(payload?.events) ? payload.events : [];
    let courseEvents = [];
    try {
      const coursesPath = path.join(path.dirname(DEFAULT_EVENTS_PATH), 'courses.json');
      const coursesPayload = JSON.parse(await fs.readFile(coursesPath, 'utf8'));
      courseEvents = Array.isArray(coursesPayload?.events) ? coursesPayload.events : [];
    } catch {
      courseEvents = [];
    }
    const seenIds = new Set(baseEvents.map((ev) => ev?.id));
    const events = [...baseEvents, ...courseEvents.filter((ev) => !seenIds.has(ev?.id))];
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
      delta,
      summary: formatStatsOneLineSummary(stats, delta),
      details: formatStatsPlainTextReport(stats, { statsUrl: DEFAULT_STATS_URL, delta }),
    };
  } catch (err) {
    return {
      stats: null,
      delta: null,
      summary: '',
      details: `Datenstatistik konnte nicht geladen werden: ${err instanceof Error ? err.message : err}`,
    };
  }
}

function renderKpiCard(label, value, sub, accentColor = '#0f172a') {
  return `
    <td width="25%" style="padding:4px;vertical-align:top;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
        <tr>
          <td style="padding:12px 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
            <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;color:#64748b;margin-bottom:4px;">${esc(label)}</div>
            <div style="font-size:20px;font-weight:700;color:${accentColor};line-height:1.15;">${esc(value)}</div>
            <div style="font-size:11px;color:#64748b;margin-top:4px;line-height:1.3;">${esc(sub)}</div>
          </td>
        </tr>
      </table>
    </td>`;
}

function renderChangeBadgesHtml(t) {
  const badges = [];
  const pill = (text, bg, fg) =>
    `<span style="display:inline-block;padding:2px 7px;margin:1px 3px 1px 0;border-radius:999px;background:${bg};color:${fg};font-size:11px;font-weight:600;white-space:nowrap;">${esc(text)}</span>`;
  if (t.created) badges.push(pill(`+${t.created} neu`, '#dcfce7', '#166534'));
  if (t.updated) badges.push(pill(`~${t.updated} geänd.`, '#e0f2fe', '#075985'));
  if (t.enriched) badges.push(pill(`${t.enriched} anger.`, '#f3e8ff', '#6b21a8'));
  if (t.archived) badges.push(pill(`↓${t.archived} arch.`, '#fef3c7', '#92400e'));
  if (t.reactivated) badges.push(pill(`↺${t.reactivated} reakt.`, '#ccfbf1', '#115e59'));
  if (t.deleted) badges.push(pill(`×${t.deleted} gel.`, '#fee2e2', '#991b1b'));
  return badges.length
    ? badges.join('')
    : '<span style="font-size:12px;color:#94a3b8;">keine Änderungen</span>';
}

function buildHtmlEmail({ dateLabel, totals, latestActiveTotal, sortedSources, failedRuns, overdueShort, statsSection }) {
  const stats = statsSection?.stats || null;
  const delta = statsSection?.delta || null;
  const isGreen = totals.errors === 0;
  const badgeBg = isGreen ? '#dcfce7' : '#fee2e2';
  const badgeFg = isGreen ? '#166534' : '#991b1b';
  const badgeText = isGreen ? '✓ Alles grün' : `⚠ ${totals.errors} Fehler`;

  const deltaValue = delta ? formatSigned(delta.totalDelta) : '–';
  const deltaSub = delta
    ? `${formatSigned(delta.socialsDelta)} Socials · ${formatSigned(delta.missingEuDelta)} EU-Lücken`
    : 'kein 7T-Snapshot';

  const activeSub = stats ? `${stats.countryCount} Länder · ${stats.cityCount} Städte` : 'laut D1-Export';
  const newSub = `~${totals.updated} geänd. · ${totals.enriched} anger.`;
  const runsSub = `${totals.ok} ok · ${totals.errors} Fehler`;

  const failedHtml =
    failedRuns.length > 0
      ? `
      <tr>
        <td style="padding:0 24px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;">
            <tr>
              <td style="padding:14px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                <div style="font-size:13px;font-weight:700;color:#991b1b;margin-bottom:8px;">⚠ Fehlgeschlagene Läufe (${failedRuns.length})</div>
                ${failedRuns
                  .slice(0, 15)
                  .map(
                    (r) => `
                  <div style="font-size:12px;color:#7f1d1d;margin-bottom:6px;line-height:1.4;">
                    <strong>${esc(r.source)}</strong> <span style="color:#b91c1c;">(${esc(formatBerlinDate(r.started_at))})</span>: ${esc(String(r.summary || 'ohne Detailtext').trim())}
                    ${r.details_url ? ` · <a href="${esc(r.details_url)}" style="color:#991b1b;text-decoration:underline;">Run öffnen</a>` : ''}
                  </div>`,
                  )
                  .join('')}
              </td>
            </tr>
          </table>
        </td>
      </tr>`
      : '';

  const overdueHtml =
    overdueShort.length > 0
      ? `
      <tr>
        <td style="padding:0 24px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;">
            <tr>
              <td style="padding:12px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                <div style="font-size:12px;font-weight:700;color:#92400e;margin-bottom:6px;">In den letzten 7 Tagen nicht gelaufen (erwartet ≤ 10 Tage)</div>
                <div>
                  ${overdueShort
                    .map(
                      (src) =>
                        `<span style="display:inline-block;padding:3px 8px;margin:2px 4px 2px 0;border-radius:999px;background:#fef3c7;border:1px solid #fcd34d;color:#78350f;font-size:11px;font-weight:600;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${esc(src)}</span>`,
                    )
                    .join('')}
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
      : '';

  const sourceRowsHtml = sortedSources
    .map(
      (s, i) => `
      <tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
        <td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;vertical-align:top;">
          <div style="font-size:12px;font-weight:600;color:#0f172a;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${esc(s.source)}</div>
          ${s.latestSummary ? `<div style="font-size:11px;color:#64748b;margin-top:3px;line-height:1.35;">${esc(s.latestSummary.slice(0, 180))}</div>` : ''}
        </td>
        <td style="padding:9px 8px;border-bottom:1px solid #e2e8f0;text-align:center;font-size:12px;color:#334155;vertical-align:top;white-space:nowrap;">
          ${s.runs}×${s.errors ? `<div style="font-size:11px;color:#b91c1c;font-weight:700;">${s.errors} err</div>` : ''}
        </td>
        <td style="padding:9px 8px;border-bottom:1px solid #e2e8f0;vertical-align:top;">
          ${renderChangeBadgesHtml(s)}
        </td>
        <td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:11px;color:#64748b;vertical-align:top;white-space:nowrap;">
          ${esc(formatBerlinDate(s.latestAt))}
        </td>
      </tr>`,
    )
    .join('');

  let statsHtml = '';
  if (stats) {
    const topCountries = stats.countries.slice(0, 20);
    const remaining = Math.max(0, stats.countries.length - topCountries.length);

    const countryRows = topCountries
      .map(
        (c, i) => `
        <tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#0f172a;white-space:nowrap;">${esc(c.flag)} ${esc(c.countryName)}</td>
          <td style="padding:6px 6px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;color:#475569;">${c.citiesCount}</td>
          <td style="padding:6px 6px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;color:#0f172a;font-weight:600;">${c.socialsTotal}</td>
          <td style="padding:6px 6px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;color:#475569;">${c.kurse}</td>
          <td style="padding:6px 6px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;color:#475569;">${c.proEvents}</td>
          <td style="padding:6px 6px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;color:#0f766e;font-weight:600;">${c.wsdcEvents}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;color:#0f172a;font-weight:700;">${c.total}</td>
        </tr>`,
      )
      .join('');

    const lowSocialsChips = stats.euCountriesLowSocials.map((c) => {
      const id = c.seedingRecommendation?.actions?.[0]?.id || `${c.countryCode}-SEED`;
      return `<span style="display:inline-block;padding:3px 8px;margin:2px 4px 2px 0;border-radius:999px;background:#e0f2fe;color:#075985;font-size:11px;font-weight:600;">${esc(c.flag)} ${esc(c.countryName)} (${c.socialsTotal}) · ${esc(id)}</span>`;
    });

    const missingChips = stats.missingEuCountries.map((c) => {
      const id = c.seedingRecommendation?.actions?.[0]?.id || `${c.countryCode}-CHECK`;
      return `<span style="display:inline-block;padding:3px 8px;margin:2px 4px 2px 0;border-radius:999px;background:#f1f5f9;color:#334155;font-size:11px;font-weight:600;">${esc(c.flag)} ${esc(c.countryName)} · ${esc(id)}</span>`;
    });

    const qualityChip = (label, val, warn = false) =>
      `<span style="display:inline-block;padding:4px 9px;margin:2px 5px 2px 0;border-radius:8px;background:${warn ? '#fef3c7' : '#f1f5f9'};color:${warn ? '#92400e' : '#334155'};font-size:12px;font-weight:600;">${esc(label)}: ${val}</span>`;

    statsHtml = `
      <tr>
        <td style="padding:8px 24px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
          <h2 style="margin:0 0 12px;font-size:15px;font-weight:700;color:#0f172a;border-bottom:2px solid #0d9488;padding-bottom:6px;">2. Datenstatistik &amp; Seeding-Report</h2>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:14px;">
            <tr>
              <td width="50%" style="padding:0 6px 0 0;vertical-align:top;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
                  <tr><td style="padding:10px 12px;font-size:12px;color:#334155;line-height:1.6;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Räume</div>
                    Region Hannover (≤ 175 km): <strong>${stats.scopes.regionalHannover}</strong><br>
                    Rest-DE (Non-WSDC): <strong>${stats.scopes.overregionalDe}</strong><br>
                    Europa gesamt: <strong>${stats.scopes.europe}</strong><br>
                    Global (außerhalb EU): <strong>${stats.scopes.globalNonEurope}</strong>
                  </td></tr>
                </table>
              </td>
              <td width="50%" style="padding:0 0 0 6px;vertical-align:top;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
                  <tr><td style="padding:10px 12px;font-size:12px;color:#334155;line-height:1.6;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Event-Typen</div>
                    Socials / Partys: <strong>${stats.totals.socialsTotal}</strong> <span style="color:#64748b;">(${stats.totals.socials}+${stats.totals.openWorkshopParties})</span><br>
                    Kurse: <strong>${stats.totals.kurse}</strong> · Workshops: <strong>${stats.totals.workshops}</strong><br>
                    Pro-Events: <strong>${stats.totals.proEvents}</strong> · WSDC: <strong>${stats.totals.wsdcEvents}</strong><br>
                    Festivals (sonst.): <strong>${stats.totals.festivals}</strong> · Wiederk.: <strong>${stats.totals.recurring}</strong>
                  </td></tr>
                </table>
              </td>
            </tr>
          </table>

          <div style="font-size:13px;font-weight:700;color:#0f172a;margin:14px 0 6px;">Top 20 Länder</div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;border-collapse:collapse;">
            <tr style="background:#0f172a;color:#ffffff;">
              <th style="padding:7px 8px;text-align:left;font-size:11px;font-weight:600;">Land</th>
              <th style="padding:7px 6px;text-align:right;font-size:11px;font-weight:600;">Städte</th>
              <th style="padding:7px 6px;text-align:right;font-size:11px;font-weight:600;">Socials</th>
              <th style="padding:7px 6px;text-align:right;font-size:11px;font-weight:600;">Kurse</th>
              <th style="padding:7px 6px;text-align:right;font-size:11px;font-weight:600;">Pro</th>
              <th style="padding:7px 6px;text-align:right;font-size:11px;font-weight:600;">WSDC</th>
              <th style="padding:7px 8px;text-align:right;font-size:11px;font-weight:600;">Gesamt</th>
            </tr>
            ${countryRows}
          </table>
          ${remaining > 0 ? `<div style="font-size:11px;color:#64748b;margin-top:6px;">… sowie ${remaining} weitere Länder unter <a href="${DEFAULT_STATS_URL}" style="color:#0d9488;text-decoration:none;font-weight:600;">Admin → Statistik</a>.</div>` : ''}

          <div style="font-size:13px;font-weight:700;color:#0f172a;margin:16px 0 6px;">Seeding-Radar Europa</div>
          <div style="font-size:12px;color:#334155;margin-bottom:6px;">
            <strong>0 Socials bei vorhandenen Events:</strong> ${stats.euCountriesWithoutSocials.length === 0 ? '<span style="color:#166534;">Keine – alle abgedeckten EU-Länder haben mind. 1 Social.</span>' : esc(stats.euCountriesWithoutSocials.map((c) => c.countryName).join(', '))}
          </div>
          ${lowSocialsChips.length ? `<div style="margin-bottom:6px;"><div style="font-size:11px;font-weight:600;color:#64748b;margin-bottom:3px;">Wenige Socials (1–2):</div>${lowSocialsChips.join('')}</div>` : ''}
          ${missingChips.length ? `<div style="margin-bottom:6px;"><div style="font-size:11px;font-weight:600;color:#64748b;margin-bottom:3px;">Noch 0 Events in Europa (${missingChips.length}):</div>${missingChips.join('')}</div>` : ''}

          <div style="font-size:13px;font-weight:700;color:#0f172a;margin:16px 0 6px;">Datenqualität</div>
          <div>
            ${qualityChip('Ohne Koordinaten', stats.quality.missingCoords, stats.quality.missingCoords > 0)}
            ${qualityChip('City-Fallback', stats.quality.cityFallbackCoords)}
            ${qualityChip('Ohne Beschreibung', stats.quality.missingDescription, stats.quality.missingDescription > 0)}
            ${qualityChip('Ohne Link', stats.quality.missingLinks, stats.quality.missingLinks > 0)}
            ${qualityChip('Manuell', stats.quality.manualStatus)}
          </div>
        </td>
      </tr>`;
  }

  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>WCS Wochenbericht ${esc(dateLabel)}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="680" cellspacing="0" cellpadding="0" style="max-width:680px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;box-shadow:0 1px 3px rgba(15,23,42,0.06);">
          <tr>
            <td style="background:#0f172a;padding:22px 24px;border-bottom:4px solid #0d9488;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5eead4;margin-bottom:4px;">WCS Hannover &amp; Sugar Push</div>
                    <h1 style="margin:0;font-size:21px;font-weight:700;color:#ffffff;line-height:1.2;">Wochenbericht · ${esc(dateLabel)}</h1>
                    <div style="font-size:12px;color:#94a3b8;margin-top:4px;">Automation-Läufe der letzten ${DAYS} Tage, Bestand &amp; Seeding-Radar</div>
                  </td>
                  <td align="right" style="vertical-align:middle;white-space:nowrap;">
                    <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${badgeBg};color:${badgeFg};font-size:12px;font-weight:700;">${esc(badgeText)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:18px 20px 10px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  ${renderKpiCard('Läufe (7T)', totals.runs, runsSub, totals.errors > 0 ? '#b91c1c' : '#0f172a')}
                  ${renderKpiCard('Neu angelegt', `+${totals.created}`, newSub, '#166534')}
                  ${renderKpiCard('Aktive Events', latestActiveTotal ?? '–', activeSub, '#0f766e')}
                  ${renderKpiCard('7T-Entwicklung', deltaValue, deltaSub, '#0f172a')}
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:4px 24px 18px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
              <a href="${ADMIN_ANALYTICS_URL}" style="display:inline-block;padding:9px 14px;margin:0 8px 6px 0;background:#0d9488;color:#ffffff;text-decoration:none;border-radius:8px;font-size:12px;font-weight:600;">Admin Analytics öffnen →</a>
              <a href="${DEFAULT_STATS_URL}" style="display:inline-block;padding:9px 14px;margin:0 0 6px 0;background:#f1f5f9;color:#0f172a;text-decoration:none;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;font-weight:600;">Live-Statistik &amp; Seeding →</a>
            </td>
          </tr>

          ${failedHtml}
          ${overdueHtml}

          <tr>
            <td style="padding:4px 24px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
              <h2 style="margin:0 0 10px;font-size:15px;font-weight:700;color:#0f172a;border-bottom:2px solid #0d9488;padding-bottom:6px;">1. Automation-Läufe (letzte 7 Tage)</h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;border-collapse:collapse;">
                <tr style="background:#0f172a;color:#ffffff;">
                  <th style="padding:7px 10px;text-align:left;font-size:11px;font-weight:600;">Quelle &amp; letzter Stand</th>
                  <th style="padding:7px 8px;text-align:center;font-size:11px;font-weight:600;">Läufe</th>
                  <th style="padding:7px 8px;text-align:left;font-size:11px;font-weight:600;">Änderungen</th>
                  <th style="padding:7px 10px;text-align:right;font-size:11px;font-weight:600;">Zuletzt</th>
                </tr>
                ${sourceRowsHtml}
              </table>
            </td>
          </tr>

          ${statsHtml}

          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;color:#64748b;line-height:1.5;">
              Einzel-E-Mails nach jedem Sync-Lauf sowie der separate Montags-Statistik-Report sind abgeschaltet. Sofort-Benachrichtigungen kommen nur noch bei tatsächlichen Sync-Fehlern.<br>
              Automatisch erstellt via GitHub Actions · <a href="https://sugarpush.dance/admin/?tab=analytics" style="color:#0d9488;text-decoration:none;">sugarpush.dance/admin</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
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

  const html = buildHtmlEmail({
    dateLabel,
    totals,
    latestActiveTotal,
    sortedSources,
    failedRuns,
    overdueShort,
    statsSection,
  });

  return { subject, text: lines.join('\n'), html };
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
  const { dryRun, dryRunHtml } = parseArgs(process.argv.slice(2));
  const [runs, statsSection] = await Promise.all([fetchRuns(), loadStatsSection()]);
  if (runs === null) return;

  const mail = buildDigestMail(runs, statsSection);
  if (dryRunHtml) {
    console.log(mail.html);
    return;
  }
  if (dryRun) {
    console.log(`SUBJECT: ${mail.subject}`);
    console.log(`HTML length: ${mail.html.length} chars\n`);
    console.log(mail.text);
    return;
  }

  const result = await sendReportEmail(mail);
  if (result === 'sent') {
    console.log(`✓ Kombinierter HTML-Wochenbericht gesendet: ${mail.subject}`);
  }
}

main().catch((err) => {
  console.error('Fehler beim Wochenbericht:', err instanceof Error ? err.message : err);
  process.exit(1);
});
