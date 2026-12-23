import type { OverdueEntry, RunRow } from './runAnalytics.ts';
import type { DatasetStats } from './stats.ts';

export interface AnalyticsSummary {
  lastRunStatus: 'ok' | 'fehler' | 'running' | 'none';
  lastRunAt: string | null;
  failedRuns: number;
  overdueCount: number;
}

/** Kompakte Kennzahlen der Analyse-Kachel aus `/api/admin/analytics` (neuester Lauf, Fehler, überfällige Automations). */
export function summarizeAnalytics(input: {
  runs: readonly Pick<RunRow, 'status' | 'started_at'>[];
  totals?: { failedRuns?: number };
  overdue?: readonly Pick<OverdueEntry, 'overdue'>[];
}): AnalyticsSummary {
  const sorted = [...input.runs].sort((a, b) => b.started_at.localeCompare(a.started_at));
  const last = sorted[0];
  const status = !last ? 'none' : last.status === 'fehler' ? 'fehler' : last.status === 'running' ? 'running' : 'ok';
  return {
    lastRunStatus: status,
    lastRunAt: last?.started_at ?? null,
    failedRuns: input.totals?.failedRuns ?? sorted.filter((r) => r.status === 'fehler').length,
    overdueCount: (input.overdue ?? []).filter((o) => o.overdue).length,
  };
}

export interface StatsSummary {
  /** Anteil aktiver Events mit Beschreibung, Koordinaten und Link (0–100). */
  coveragePercent: number;
  topSeedingCountry: { name: string; flag: string; socials: number } | null;
}

/** Kennzahlen der Statistik-Kachel aus `computeDatasetStats()`. */
export function summarizeStats(stats: Pick<DatasetStats, 'totals' | 'quality' | 'euCountriesWithoutSocials' | 'euCountriesLowSocials'>): StatsSummary {
  const total = stats.totals.total;
  const q = stats.quality;
  const gaps = Math.max(q.missingCoords, 0) + Math.max(q.missingDescription, 0) + Math.max(q.missingLinks, 0);
  const coveragePercent = total > 0 ? Math.max(0, Math.round((1 - gaps / (total * 3)) * 100)) : 0;
  const top = stats.euCountriesWithoutSocials[0] ?? stats.euCountriesLowSocials[0] ?? null;
  return {
    coveragePercent,
    topSeedingCountry: top ? { name: top.countryName, flag: top.flag, socials: top.socials } : null,
  };
}
