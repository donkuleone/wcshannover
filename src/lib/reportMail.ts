/**
 * Baut E-Mail-Betreff/-Text für automatische Berichte (Sync-Bericht, Wochen-Statistik).
 * Versand erfolgt über `POST /api/admin/report-email` (Cloudflare Pages Function + Resend).
 */

export interface SyncReportMailInput {
  timestamp: string;
  source: string;
  status: 'ok' | 'keine_aenderungen' | 'fehler';
  added: number;
  updated: number;
  removed: number;
  totalCount?: number | null;
  regionalCount?: number | null;
  wsdcCount?: number | null;
  nominatimCalls?: number;
  summary?: string;
  details?: string;
  runUrl?: string;
}

export interface ReportMail {
  subject: string;
  text: string;
}

function hasNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function buildSyncReportMail(r: SyncReportMailInput): ReportMail {
  const isError = r.status === 'fehler';
  const delta: string[] = [];
  if (r.added > 0) delta.push(`+${r.added} neu`);
  if (r.updated > 0) delta.push(`~${r.updated} geändert`);
  if (r.removed > 0) delta.push(`-${r.removed} entfernt`);

  let subject: string;
  if (isError) {
    subject = `[WCS Hannover Sync FEHLER] ${r.source || 'Automatisierung'}`;
  } else if (delta.length > 0) {
    const suffix = hasNumber(r.totalCount) ? ` (${r.totalCount} aktiv)` : '';
    subject = `[WCS Hannover Sync] ${delta.join(', ')}${suffix}`;
  } else {
    subject = `[WCS Hannover Sync] ${r.summary || 'Update abgeschlossen'}`;
  }

  const countLine = hasNumber(r.totalCount)
    ? `${r.totalCount} aktiv${
        hasNumber(r.regionalCount) && hasNumber(r.wsdcCount)
          ? ` (${r.regionalCount} regional, ${r.wsdcCount} WSDC)`
          : ''
      }`
    : '—';

  const lines = [
    isError
      ? 'beim automatischen Event-Sync ist ein Fehler aufgetreten:'
      : 'die automatische Aktualisierung wurde abgeschlossen:',
    '',
    `• Zeitpunkt:      ${r.timestamp}`,
    `• Quelle:         ${r.source || '—'}`,
    `• Status:         ${isError ? 'FEHLER' : r.status === 'keine_aenderungen' ? 'Keine Änderungen' : 'OK'}`,
    `• Aktive Termine: ${countLine}`,
    `• Änderungen:     ${delta.length > 0 ? delta.join(', ') : r.summary || 'Keine'}`,
  ];
  if ((r.nominatimCalls ?? 0) > 0) lines.push(`• Neue Geocodes:  ${r.nominatimCalls} (Nominatim)`);

  if (r.details) {
    lines.push('', 'Details:', '-'.repeat(60), r.details, '-'.repeat(60));
  } else if (r.summary) {
    lines.push('', `Zusammenfassung: ${r.summary}`);
  }

  lines.push('', 'Direktlinks:');
  if (r.runUrl) lines.push(`• GitHub Actions Lauf: ${r.runUrl}`);
  lines.push('• Admin-Analytics:     https://sugarpush.dance/admin/?tab=analytics');
  lines.push('• Live-Website:        https://www.wcs-hannover.de/');

  return { subject, text: lines.join('\n') };
}

export function buildStatsReportMail(summary: string, details: string, runUrl = ''): ReportMail {
  const lines = [details];
  if (runUrl) lines.push('', `GitHub Actions Lauf: ${runUrl}`);
  return { subject: `[WCS Hannover Stats] ${summary}`, text: lines.join('\n') };
}
