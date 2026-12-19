import { describe, expect, it } from 'vitest';
import { buildStatsReportMail, buildSyncReportMail } from './reportMail';

describe('reportMail', () => {
  const base = {
    timestamp: '2026-12-19 22:00',
    source: 'GitHub-Sync (4h-Cron)',
    status: 'ok' as const,
    added: 2,
    updated: 1,
    removed: 0,
    totalCount: 539,
    regionalCount: 120,
    wsdcCount: 161,
    runUrl: 'https://github.com/donkuleone/wcshannover/actions/runs/1',
  };

  it('baut Betreff mit Delta und Gesamtzahl', () => {
    const mail = buildSyncReportMail(base);
    expect(mail.subject).toBe('[WCS Hannover Sync] +2 neu, ~1 geändert (539 aktiv)');
    expect(mail.text).toContain('539 aktiv (120 regional, 161 WSDC)');
    expect(mail.text).toContain(base.runUrl);
    expect(mail.text).not.toMatch(/Google Sheet/);
  });

  it('kennzeichnet Fehler im Betreff und Status', () => {
    const mail = buildSyncReportMail({ ...base, status: 'fehler', added: 0, updated: 0, details: 'Boom' });
    expect(mail.subject).toBe('[WCS Hannover Sync FEHLER] GitHub-Sync (4h-Cron)');
    expect(mail.text).toContain('FEHLER');
    expect(mail.text).toContain('Boom');
  });

  it('baut den Wochen-Statistik-Report', () => {
    const mail = buildStatsReportMail('Wochen-Statistik: 539 Events', 'DETAILS', 'https://x/run');
    expect(mail.subject).toBe('[WCS Hannover Stats] Wochen-Statistik: 539 Events');
    expect(mail.text).toBe('DETAILS\n\nGitHub Actions Lauf: https://x/run');
  });
});
