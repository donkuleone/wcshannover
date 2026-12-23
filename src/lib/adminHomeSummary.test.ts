import { describe, expect, it } from 'vitest';
import { summarizeAnalytics, summarizeStats } from './adminHomeSummary.ts';

describe('summarizeAnalytics', () => {
  it('nimmt den neuesten Lauf und zählt überfällige Automations', () => {
    const s = summarizeAnalytics({
      runs: [
        { status: 'ok', started_at: '2026-12-20T10:00:00Z' },
        { status: 'fehler', started_at: '2026-12-22T10:00:00Z' },
      ],
      totals: { failedRuns: 1 },
      overdue: [{ overdue: true }, { overdue: false }],
    });
    expect(s).toMatchObject({ lastRunStatus: 'fehler', failedRuns: 1, overdueCount: 1, lastRunAt: '2026-12-22T10:00:00Z' });
  });
  it('liefert "none" ohne Läufe', () => {
    expect(summarizeAnalytics({ runs: [] }).lastRunStatus).toBe('none');
  });
});

describe('summarizeStats', () => {
  const base = { totals: { total: 100 }, quality: { missingCoords: 0, missingDescription: 30, missingLinks: 0 } };
  it('berechnet Abdeckung und Top-Seeding-Land', () => {
    const s = summarizeStats({
      ...base,
      euCountriesWithoutSocials: [{ countryName: 'Polen', flag: '🇵🇱', socials: 0 }],
      euCountriesLowSocials: [],
    } as never);
    expect(s.coveragePercent).toBe(90);
    expect(s.topSeedingCountry).toEqual({ name: 'Polen', flag: '🇵🇱', socials: 0 });
  });
  it('kommt ohne Events und Länder klar', () => {
    const s = summarizeStats({
      totals: { total: 0 },
      quality: { missingCoords: 0, missingDescription: 0, missingLinks: 0 },
      euCountriesWithoutSocials: [],
      euCountriesLowSocials: [],
    } as never);
    expect(s).toEqual({ coveragePercent: 0, topSeedingCountry: null });
  });
});
