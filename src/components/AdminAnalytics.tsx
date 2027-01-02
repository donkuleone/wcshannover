import { Fragment, type ComponentChildren } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import type { OverdueEntry, RunRow, SourceRanking } from '../lib/runAnalytics.ts';
import {
  AUTOMATION_CATALOG,
  AUTOMATION_PILLAR_META,
  MAINTAIN_DURATION_WARN_MINUTES,
  MAINTAIN_URLS_WARN_THRESHOLD,
  RADAR_CLUSTERS,
  isMaintainHealthWarning,
  isMaintainUrlWarning,
  matchRadarCluster,
  type AutomationCatalogEntry,
  type AutomationPillar,
} from '../lib/automationCatalog.ts';
import { ta } from '../lib/adminI18n.ts';
import { getBcp47Locale, getCurrentLocale } from '../lib/i18n.ts';
import { AdminFeedback } from './AdminFeedback.tsx';

type FetchJson = <T>(url: string, init?: RequestInit, timeoutMs?: number) => Promise<T>;

interface DailyRow {
  day: string;
  action: string;
  n: number;
}

interface AnalyticsPayload {
  ok: boolean;
  days: number;
  generatedAt: string;
  totals: {
    created: number;
    updated: number;
    enriched: number;
    archived: number;
    reactivated: number;
    deleted: number;
    runs: number;
    failedRuns: number;
  };
  tokens: { runsWithTokens: number; tokensIn: number; tokensOut: number; cost: number };
  quality: { active: number; noinfo: number; noDescription: number; noCoords: number; noLink: number };
  daily: DailyRow[];
  runs: RunRow[];
  ranking: SourceRanking[];
  overdue: OverdueEntry[];
}

interface RunDetail {
  run: Record<string, unknown>;
  changes: {
    at: string;
    event_id: string;
    action: string;
    fields: string;
    country: string;
    scope: string;
    titel: string | null;
  }[];
}

const RANGES: { days: number; label: string }[] = [
  { days: 14, label: '14 Tage' },
  { days: 30, label: '30 Tage' },
  { days: 90, label: '90 Tage' },
  { days: 365, label: '1 Jahr' },
  { days: 3650, label: 'Alles' },
];

const ACTION_LABEL: Record<string, string> = {
  create: 'neu',
  update: 'geändert',
  enrich: 'angereichert',
  archive: 'archiviert',
  reactivate: 'reaktiviert',
  delete: 'gelöscht',
};

const CARD =
  'rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700';

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '–';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(getBcp47Locale(getCurrentLocale()), {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '–';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return ta('{m} min {s} s', { m, s: String(s % 60).padStart(2, '0') });
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    ok: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    keine_aenderungen: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
    fehler: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    running: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  };
  const label: Record<string, string> = {
    ok: 'ok',
    keine_aenderungen: ta('keine Änd.'),
    fehler: ta('Fehler'),
    running: ta('läuft'),
  };
  return (
    <span class={`px-2 py-0.5 rounded-full text-[10px] font-bold ${map[status] || map.keine_aenderungen}`}>
      {label[status] || status}
    </span>
  );
}

/** Tageswerte (lückenlos) für das gestapelte Balkendiagramm. */
export function buildDailySeries(
  daily: DailyRow[],
  days: number,
  now = new Date(),
): { day: string; added: number; changed: number; removed: number }[] {
  const span = Math.min(days, 366);
  const byDay = new Map<string, { added: number; changed: number; removed: number }>();
  for (const r of daily) {
    const cur = byDay.get(r.day) || { added: 0, changed: 0, removed: 0 };
    if (r.action === 'create' || r.action === 'reactivate') cur.added += r.n;
    else if (r.action === 'update' || r.action === 'enrich') cur.changed += r.n;
    else cur.removed += r.n;
    byDay.set(r.day, cur);
  }
  // Bei langen Zeiträumen auf Wochen bündeln, damit das Diagramm lesbar bleibt
  const out: { day: string; added: number; changed: number; removed: number }[] = [];
  const bucket = span > 120 ? 7 : 1;
  for (let i = span - 1; i >= 0; i -= bucket) {
    let added = 0;
    let changed = 0;
    let removed = 0;
    for (let b = 0; b < bucket && i - b >= 0; b++) {
      const key = new Date(now.getTime() - (i - b) * 86_400_000).toISOString().slice(0, 10);
      const v = byDay.get(key);
      if (v) {
        added += v.added;
        changed += v.changed;
        removed += v.removed;
      }
    }
    out.push({
      day: new Date(now.getTime() - i * 86_400_000).toISOString().slice(0, 10),
      added,
      changed,
      removed,
    });
  }
  return out;
}

function StackedBars({ series }: { series: ReturnType<typeof buildDailySeries> }) {
  const W = 720;
  const H = 180;
  const pad = { l: 28, r: 8, t: 8, b: 20 };
  const max = Math.max(1, ...series.map((s) => s.added + s.changed + s.removed));
  const bw = (W - pad.l - pad.r) / Math.max(series.length, 1);
  const y = (v: number) => H - pad.b - (v / max) * (H - pad.t - pad.b);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="w-full h-auto" role="img" aria-label={ta('Änderungen pro Tag')}>
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="currentColor" opacity="0.25" />
      <text x={2} y={y(max) + 4} font-size="10" fill="currentColor" opacity="0.6">
        {max}
      </text>
      {series.map((s, i) => {
        const x = pad.l + i * bw + bw * 0.1;
        const w = Math.max(bw * 0.8, 1);
        let acc = 0;
        const seg = (v: number, color: string) => {
          if (v <= 0) return null;
          const top = y(acc + v);
          const h = y(acc) - top;
          acc += v;
          return <rect x={x} y={top} width={w} height={h} fill={color} />;
        };
        return (
          <g key={s.day}>
            <title>{ta('{day}: +{added} neu · ~{changed} geändert · −{removed} entfernt', { day: s.day, added: s.added, changed: s.changed, removed: s.removed })}</title>
            {seg(s.added, '#10b981')}
            {seg(s.changed, '#3b82f6')}
            {seg(s.removed, '#f43f5e')}
          </g>
        );
      })}
      <text x={pad.l} y={H - 5} font-size="10" fill="currentColor" opacity="0.6">
        {series[0]?.day.slice(5)}
      </text>
      <text x={W - pad.r} y={H - 5} font-size="10" text-anchor="end" fill="currentColor" opacity="0.6">
        {series[series.length - 1]?.day.slice(5)}
      </text>
    </svg>
  );
}

function Kpi({ label, value, hint, tone }: { label: string; value: string | number; hint?: string; tone?: string }) {
  return (
    <div class={`${CARD} p-4`}>
      <div class="text-[11px] uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">{label}</div>
      <div class={`text-2xl font-extrabold tabular-nums ${tone || ''}`}>{value}</div>
      {hint && <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400 mt-0.5">{hint}</div>}
    </div>
  );
}

function Fold({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <details class={`${CARD} group`}>
      <summary class="cursor-pointer select-none px-4 py-3 text-sm font-bold text-wcsNavy-900 dark:text-white">
        {title}
      </summary>
      <div class="px-4 pb-4 text-xs text-wcsNavy-700 dark:text-slate-300 space-y-3">{children}</div>
    </details>
  );
}

export function AdminAnalytics({ fetchJson }: { fetchJson: FetchJson }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAllRuns, setShowAllRuns] = useState(false);
  const [openRun, setOpenRun] = useState<string | null>(null);
  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [pillarFilter, setPillarFilter] = useState<'all' | AutomationPillar>('all');
  const [activeTab, setActiveTab] = useState<'overview' | 'health' | 'schedules' | 'feedback' | 'runs'>('overview');
  const [runsSort, setRunsSort] = useState<{
    key: 'started_at' | 'source' | 'status' | 'created' | 'updated' | 'removed' | 'urls_checked' | 'duration_ms';
    dir: 'asc' | 'desc';
  }>({ key: 'started_at', dir: 'desc' });
  const toggleRunsSort = (
    key: 'started_at' | 'source' | 'status' | 'created' | 'updated' | 'removed' | 'urls_checked' | 'duration_ms',
  ) => {
    setRunsSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'source' || key === 'status' ? 'asc' : 'desc' },
    );
  };
  const [openFeedbackCount, setOpenFeedbackCount] = useState<number | null>(null);
  const [sourceHealth, setSourceHealth] = useState<{
    counts: { active: number; stale_1y: number; broken: number; paused: number };
    flagged: { domain: string; status: string; consecutive_errors: number; diagnosis: string }[];
  } | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetchJson<AnalyticsPayload>(`/api/admin/analytics?days=${days}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : ta('Analytics konnten nicht geladen werden.'));
    }
    try {
      const fb = await fetchJson<{ counts?: { open?: number } }>('/api/admin/feedback?status=open&limit=1');
      if (typeof fb?.counts?.open === 'number') setOpenFeedbackCount(fb.counts.open);
    } catch {
      // Optionaler Zähler – Fehler blockiert die Übersicht nicht
    }
    try {
      const sh = await fetchJson<{
        ok?: boolean;
        counts?: { active: number; stale_1y: number; broken: number; paused: number };
        items?: { domain: string; status: string; consecutive_errors: number; diagnosis: string }[];
      }>('/api/admin/sources/report?limit=100');
      if (sh?.ok && sh.counts) {
        const flagged = (sh.items || []).filter((i) => i.status === 'broken' || i.status === 'stale_1y');
        setSourceHealth({ counts: sh.counts, flagged });
      }
    } catch {
      // Optional – Migration 037 ggf. noch nicht aktiv
    }
  }, [days, fetchJson]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleRun = useCallback(
    async (runId: string) => {
      if (openRun === runId) {
        setOpenRun(null);
        setDetail(null);
        return;
      }
      setOpenRun(runId);
      setDetail(null);
      setDetailLoading(true);
      try {
        setDetail(await fetchJson<RunDetail>(`/api/admin/runs/${encodeURIComponent(runId)}`));
      } catch {
        setDetail(null);
      } finally {
        setDetailLoading(false);
      }
    },
    [fetchJson, openRun],
  );

  const series = useMemo(() => (data ? buildDailySeries(data.daily, data.days) : []), [data]);

  const defaultRuns = useMemo(() => {
    if (!data) return [];
    if (showAllRuns) return data.runs;
    const cutoff = Date.now() - 14 * 86_400_000;
    return data.runs.filter((r) => Date.parse(r.started_at) >= cutoff).slice(0, 50);
  }, [data, showAllRuns]);

  if (error) {
    return (
      <div class={`${CARD} p-5 text-xs space-y-2`}>
        <p class="font-bold text-rose-700 dark:text-rose-300">{error}</p>
        <button
          type="button"
          onClick={() => void load()}
          class="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 cursor-pointer"
        >{ta('Erneut versuchen')}</button>
      </div>
    );
  }

  if (!data) return <p class="text-xs text-wcsNavy-500">{ta('Lade Automations…')}</p>;

  const t = data.totals;
  const removed = t.archived + t.deleted;
  const overdueEntries = data.overdue ?? [];
  const overdueAlerts = overdueEntries.filter((o) => o.overdue);

  const overdueBySource = new Map<string, OverdueEntry>();
  for (const o of overdueEntries) overdueBySource.set(o.source, o);

  const resolveCatalogHealth = (entry: AutomationCatalogEntry) => {
    const keys = entry.memberSources ?? [entry.source];
    const matched = keys.map((k) => overdueBySource.get(k)).filter((v): v is OverdueEntry => Boolean(v));
    const latest = matched
      .filter((m) => m.lastRunAt)
      .sort((a, b) => Date.parse(b.lastRunAt!) - Date.parse(a.lastRunAt!))[0];
    const anyOverdue = matched.some((m) => m.overdue);
    return { lastRunAt: latest?.lastRunAt ?? null, hoursSince: latest?.hoursSince ?? null, anyOverdue };
  };

  const pillarOrder: AutomationPillar[] = ['maintain', 'radar', 'specialist'];
  const visiblePillars = pillarFilter === 'all' ? pillarOrder : [pillarFilter];

  const radarLastByCluster = new Map<number, RunRow>();
  for (const r of data.runs) {
    if (r.source !== 'radar_non_wsdc') continue;
    const cid = matchRadarCluster(r.summary);
    if (cid === null) continue;
    const prev = radarLastByCluster.get(cid);
    if (!prev || Date.parse(r.started_at) > Date.parse(prev.started_at)) {
      radarLastByCluster.set(cid, r);
    }
  }
  const lastUrlsBySource = new Map<string, number>();
  for (const r of data.runs) {
    if (r.status === 'running' || typeof r.urls_checked !== 'number') continue;
    if (!lastUrlsBySource.has(r.source)) {
      lastUrlsBySource.set(r.source, r.urls_checked);
    }
  }
  const lastFinishedBySource = new Map<string, { status: string; durationMs: number | null; urlsChecked: number | null }>();
  for (const r of data.runs) {
    if (r.status === 'running') continue;
    if (!lastFinishedBySource.has(r.source)) {
      const startMs = Date.parse(r.started_at);
      const endMs = r.finished_at ? Date.parse(r.finished_at) : NaN;
      const durationMs = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs ? endMs - startMs : null;
      lastFinishedBySource.set(r.source, {
        status: r.status,
        durationMs,
        urlsChecked: typeof r.urls_checked === 'number' ? r.urls_checked : null,
      });
    }
  }
  const maintainHealthWarnings = AUTOMATION_CATALOG.filter((entry) => {
    if (entry.status !== 'active') return false;
    const last = lastFinishedBySource.get(entry.source);
    return last ? isMaintainHealthWarning(entry.pillar, last) : false;
  }).map((entry) => {
    const last = lastFinishedBySource.get(entry.source)!;
    return {
      source: entry.source,
      name: entry.name,
      status: last.status,
      durationMin: last.durationMs !== null ? Math.round((last.durationMs / 60_000) * 10) / 10 : null,
      urlsChecked: last.urlsChecked,
    };
  });
  const maintainUrlWarnings = AUTOMATION_CATALOG.filter(
    (entry) =>
      entry.status === 'active' &&
      isMaintainUrlWarning(entry.pillar, lastUrlsBySource.get(entry.source)),
  ).map((entry) => ({
    source: entry.source,
    name: entry.name,
    urlsChecked: lastUrlsBySource.get(entry.source)!,
  }));
  const nowMs = Date.now();

  return (
    <section class="space-y-4" data-admin-analytics>
      <div class="flex flex-wrap items-end justify-between gap-2">
        <div class="space-y-0.5">
          <h2 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">{ta('Automations & Läufe')}</h2>
          <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
            {ta('Gesundheits-Ampel, 3-Säulen-Überblick, Prompt-Feedback und Lauf-Protokoll.')}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          {RANGES.map((r) => (
            <button
              key={r.days}
              type="button"
              onClick={() => setDays(r.days)}
              class={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                days === r.days
                  ? 'bg-wcsPink-500 text-white'
                  : 'bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700'
              }`}
            >
              {ta(r.label)}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div class="flex flex-wrap items-center gap-1.5 border-b border-wcsNavy-200 dark:border-slate-700 pb-3" role="tablist" data-automation-subtabs>
        {(
          [
            { id: 'overview', label: ta('Übersicht') },
            { id: 'health', label: ta('Gesundheit'), badge: overdueAlerts.length + maintainHealthWarnings.length > 0 ? overdueAlerts.length + maintainHealthWarnings.length : maintainUrlWarnings.length > 0 ? maintainUrlWarnings.length : null, badgeTone: overdueAlerts.length > 0 || maintainHealthWarnings.length > 0 ? 'rose' : 'amber' },
            { id: 'schedules', label: ta('Automations & Zeitpläne') },
            { id: 'feedback', label: ta('Feedback'), badge: openFeedbackCount && openFeedbackCount > 0 ? openFeedbackCount : null },
            { id: 'runs', label: ta('Läufe') },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              data-automation-subtab={tab.id}
              class={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                isActive
                  ? 'bg-wcsPink-500 text-white'
                  : 'bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:bg-wcsNavy-50 dark:hover:bg-wcsNavy-800'
              }`}
            >
              {tab.label}
              {'badge' in tab && tab.badge ? (
                <span class={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  isActive
                    ? 'bg-white/25 text-white'
                    : 'badgeTone' in tab && tab.badgeTone === 'amber'
                      ? 'bg-amber-500 text-white'
                      : 'bg-rose-500 text-white'
                }`}>
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Tab: Gesundheit */}
      {activeTab === 'health' && (
      <div
        data-automation-health
        class={`rounded-2xl border p-4 space-y-3 ${
          overdueAlerts.length > 0 || maintainHealthWarnings.length > 0
            ? 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-300 dark:border-rose-700/70'
            : maintainUrlWarnings.length > 0
              ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-300 dark:border-amber-700/70'
              : 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
        }`}
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span
              class={`inline-block w-2.5 h-2.5 rounded-full ${
                overdueAlerts.length > 0 || maintainHealthWarnings.length > 0
                  ? 'bg-rose-500'
                  : maintainUrlWarnings.length > 0
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
              aria-hidden="true"
            />
            <h3 class="text-xs sm:text-sm font-extrabold text-wcsNavy-900 dark:text-white">
              {overdueAlerts.length > 0
                ? ta('Automations-Gesundheit: {p0} überfällig', { p0: overdueAlerts.length })
                : ta('Automations-Gesundheit: Alle {p0} im Takt', { p0: overdueEntries.length })}
            </h3>
          </div>
          <span class="text-[11px] font-semibold text-wcsNavy-600 dark:text-slate-300 tabular-nums">
            {maintainUrlWarnings.length > 0
              ? ta('{ok} ok · {warn} Warnung · {overdue} überfällig', {
                  ok: overdueEntries.length - overdueAlerts.length,
                  warn: maintainUrlWarnings.length,
                  overdue: overdueAlerts.length,
                })
              : ta('{ok} ok · {overdue} überfällig', {
                  ok: overdueEntries.length - overdueAlerts.length,
                  overdue: overdueAlerts.length,
                })}
          </span>
        </div>

        {overdueAlerts.length > 0 && (
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
            {overdueAlerts.map((o) => (
              <div
                key={o.source}
                class="rounded-xl bg-white dark:bg-wcsNavy-900 border border-rose-200 dark:border-rose-800/70 px-3 py-2 flex items-center justify-between gap-2"
              >
                <span class="font-bold text-wcsNavy-900 dark:text-white truncate">{o.source}</span>
                <span class="text-[11px] font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                  {o.hoursSince === null ? ta('noch nie') : ta('vor {hoursSince} h', { hoursSince: o.hoursSince })}
                </span>
              </div>
            ))}
          </div>
        )}

        {maintainHealthWarnings.length > 0 && (
          <div class="pt-2 border-t border-rose-200/80 dark:border-rose-800/50 space-y-2" data-maintain-health-warnings>
            <div class="text-xs font-semibold text-rose-800 dark:text-rose-300">
              {ta('Bestandspflege mit Laufzeit-/Status-Warnung (≥ {minutes} Min. oder Fehler)', { minutes: MAINTAIN_DURATION_WARN_MINUTES })}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {maintainHealthWarnings
                .slice()
                .sort((a, b) => (b.durationMin ?? 0) - (a.durationMin ?? 0))
                .map((w) => (
                  <div
                    key={w.source}
                    class="rounded-xl bg-white dark:bg-wcsNavy-900 border border-rose-200 dark:border-rose-800/70 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span class="font-semibold text-wcsNavy-900 dark:text-white truncate">{w.name}</span>
                    <span class="text-[11px] font-bold text-rose-700 dark:text-rose-300 tabular-nums shrink-0">
                      {w.status === 'error' || w.status === 'stale'
                        ? w.status
                        : `${w.durationMin ?? '–'} min`}
                      {w.urlsChecked !== null ? ` · ${w.urlsChecked} URLs` : ''}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {maintainUrlWarnings.length > 0 && (
          <div class="pt-2 border-t border-amber-200/80 dark:border-amber-800/50 space-y-2" data-maintain-url-warnings>
            <div class="text-xs font-semibold text-amber-800 dark:text-amber-300">
              {ta('Bestandspflege mit vielen URLs (≥ {threshold})', { threshold: MAINTAIN_URLS_WARN_THRESHOLD })}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {maintainUrlWarnings
                .slice()
                .sort((a, b) => b.urlsChecked - a.urlsChecked)
                .map((w) => (
                  <div
                    key={w.source}
                    class="rounded-xl bg-white dark:bg-wcsNavy-900 border border-amber-200 dark:border-amber-800/70 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span class="font-semibold text-wcsNavy-900 dark:text-white truncate">{w.name}</span>
                    <span class="text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                      {ta('{n} URLs', { n: w.urlsChecked })}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Discovery-Radar nach Bereich (4-Tage-Rotation) */}
        <div class="pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70 space-y-2" data-radar-cluster-health>
          <div class="text-xs font-semibold text-wcsNavy-800 dark:text-slate-200">
            {ta('Discovery-Radar nach Bereich')}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            {RADAR_CLUSTERS.map((c) => {
              const last = radarLastByCluster.get(c.id);
              const hours = last ? Math.round((nowMs - Date.parse(last.started_at)) / 3_600_000) : null;
              const isOverdue = hours !== null && hours > c.expectedHours;
              return (
                <div
                  key={c.id}
                  class="rounded-xl bg-white/90 dark:bg-wcsNavy-900/80 border border-wcsNavy-200/80 dark:border-slate-700/80 px-3 py-2 flex flex-col gap-0.5"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-semibold text-wcsNavy-900 dark:text-white truncate">{c.name}</span>
                    <span
                      class={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        isOverdue
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : last
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isOverdue ? ta('überfällig') : last ? ta('ok') : ta('wartet')}
                    </span>
                  </div>
                  <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400 truncate">{c.regions}</div>
                  <div class="text-[11px] text-wcsNavy-600 dark:text-slate-300 tabular-nums mt-0.5">
                    {last ? fmtDateTime(last.started_at) : ta('noch kein Lauf')}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {sourceHealth && (
          <div class="pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70 space-y-2" data-source-health>
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <span class="text-xs font-semibold text-wcsNavy-800 dark:text-slate-200">
                {ta('Quellen-Gesundheit')}
              </span>
              <span class="text-[11px] text-wcsNavy-600 dark:text-slate-300 tabular-nums">
                {ta('{active} aktiv · {stale} ≥1 Jahr ohne Update · {broken} defekt · {paused} pausiert', {
                  active: sourceHealth.counts.active,
                  stale: sourceHealth.counts.stale_1y,
                  broken: sourceHealth.counts.broken,
                  paused: sourceHealth.counts.paused,
                })}
              </span>
            </div>
            {sourceHealth.flagged.length > 0 && (
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                {sourceHealth.flagged.slice(0, 12).map((s) => (
                  <div
                    key={s.domain}
                    class="rounded-xl bg-white dark:bg-wcsNavy-900 border border-amber-200 dark:border-amber-800/70 px-3 py-2 flex flex-col gap-0.5"
                  >
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-semibold text-wcsNavy-900 dark:text-white truncate">{s.domain}</span>
                      <span class={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        s.status === 'broken'
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      }`}>
                        {s.status === 'broken'
                          ? ta('defekt ({n}×)', { n: s.consecutive_errors })
                          : ta('≥1 Jahr still')}
                      </span>
                    </div>
                    {s.diagnosis && (
                      <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400 truncate">{s.diagnosis}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Tab: Automations & Zeitpläne */}
      {activeTab === 'schedules' && (
      <div class={`${CARD} p-4 space-y-4`} data-automation-catalog>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="space-y-0.5">
            <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
              {ta('Aktive Automations & Zeitpläne')}
            </h3>
            <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
              {ta('Alle Zeiten in Europe/Berlin · ohne Cron-Ausdrücke')}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: ta('Alle') },
                { id: 'maintain', label: ta('Bestandspflege (18)') },
                { id: 'radar', label: ta('Discovery-Radar (1)') },
                { id: 'specialist', label: ta('Spezial-Jobs') },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setPillarFilter(btn.id)}
                class={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  pillarFilter === btn.id
                    ? 'bg-wcsPink-500 text-white'
                    : 'bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div class="space-y-4">
          {visiblePillars.map((pillar) => {
            const meta = AUTOMATION_PILLAR_META[pillar];
            const items = AUTOMATION_CATALOG.filter((e) => e.pillar === pillar);
            return (
              <div key={pillar} class="space-y-2">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 class="text-xs font-bold text-wcsNavy-900 dark:text-white">
                    {meta.title} <span class="font-normal text-wcsNavy-500 dark:text-slate-400">({items.length})</span>
                  </h4>
                  <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">{meta.subtitle}</span>
                </div>
                {pillar === 'maintain' && maintainUrlWarnings.length > 0 && (
                  <div class="rounded-xl bg-wcsNavy-50/70 dark:bg-slate-800/50 border border-wcsNavy-200/80 dark:border-slate-700/80 px-3 py-2 text-xs text-wcsNavy-600 dark:text-slate-300">
                    {ta('Info: {n} Bestandspflege-Läufe liegen über dem Referenz-Budget von {threshold} URLs (Warnung erst bei Fehler/Laufzeit ≥ {minutes} Min.).', {
                      n: maintainUrlWarnings.length,
                      threshold: MAINTAIN_URLS_WARN_THRESHOLD,
                      minutes: MAINTAIN_DURATION_WARN_MINUTES,
                    })}
                  </div>
                )}
                <div class="overflow-x-auto rounded-xl border border-wcsNavy-200/80 dark:border-slate-700/80 bg-white dark:bg-wcsNavy-900/60">
                  <table class="w-full text-left text-xs">
                    <thead class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 border-b border-wcsNavy-200/70 dark:border-slate-700/70">
                      <tr>
                        <th class="py-2 pl-3 pr-3">{ta('Automation')}</th>
                        <th class="py-2 pr-3 whitespace-nowrap">{ta('Wann')}</th>
                        <th class="py-2 pr-3 hidden md:table-cell">{ta('Was sie tut')}</th>
                        <th class="py-2 pr-3 text-right whitespace-nowrap">{ta('Letzter Lauf')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((entry) => {
                        const h = resolveCatalogHealth(entry);
                        const isPaused = entry.status === 'paused';
                        const isTemp = entry.status === 'temporary';
                        const lastUrls = lastUrlsBySource.get(entry.source);
                        const hasUrlWarn = isMaintainUrlWarning(entry.pillar, lastUrls);
                        return (
                          <tr
                            key={entry.source}
                            class="border-t border-wcsNavy-100 dark:border-slate-800/80 align-top"
                          >
                            <td class="py-2 pl-3 pr-3">
                              <div class="font-semibold text-wcsNavy-900 dark:text-white">{entry.name}</div>
                              <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400 md:hidden mt-0.5">
                                {entry.description}
                              </div>
                              {entry.statusNote && (
                                <div class="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                                  {entry.statusNote}
                                </div>
                              )}
                            </td>
                            <td class="py-2 pr-3 whitespace-nowrap text-wcsNavy-700 dark:text-slate-200">
                              {entry.schedule}
                            </td>
                            <td class="py-2 pr-3 hidden md:table-cell text-wcsNavy-600 dark:text-slate-300">
                              {entry.description}
                            </td>
                            <td class="py-2 pr-3 text-right whitespace-nowrap">
                              {isPaused ? (
                                <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-500/15 text-slate-600 dark:text-slate-300">
                                  {ta('pausiert')}
                                </span>
                              ) : (
                                <div class="inline-flex flex-col items-end gap-0.5">
                                  <div class="inline-flex items-center gap-1">
                                    {hasUrlWarn && typeof lastUrls === 'number' && (
                                      <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 tabular-nums">
                                        {ta('Viele URLs ({n})', { n: lastUrls })}
                                      </span>
                                    )}
                                    <span
                                      class={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                        h.anyOverdue
                                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                          : isTemp
                                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                            : h.lastRunAt
                                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                              : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                                      }`}
                                    >
                                      {h.anyOverdue
                                        ? ta('überfällig')
                                        : isTemp
                                          ? ta('temporär')
                                          : h.lastRunAt
                                            ? ta('ok')
                                            : ta('wartet')}
                                    </span>
                                  </div>
                                  <span class="text-[10px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                                    {h.lastRunAt ? fmtDateTime(h.lastRunAt) : ta('noch kein Lauf')}
                                    {!hasUrlWarn && entry.pillar === 'maintain' && typeof lastUrls === 'number'
                                      ? ` · ${ta('{n} URLs', { n: lastUrls })}`
                                      : ''}
                                  </span>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Tab: Feedback */}
      {activeTab === 'feedback' && <AdminFeedback fetchJson={fetchJson} />}

      {/* Tab: Übersicht (Default) */}
      {activeTab === 'overview' && (
        <div class="space-y-4" data-automation-overview>
          {/* Klickbare Status- & Schnellzugriffs-Boxen */}
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('health')}
              class={`${CARD} p-4 text-left cursor-pointer hover:border-wcsPink-400 dark:hover:border-wcsPink-500 transition-colors`}
            >
              <div class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">{ta('Gesundheit')}</div>
              <div class={`text-2xl font-extrabold tabular-nums mt-1 ${
                overdueAlerts.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}>
                {overdueAlerts.length > 0
                  ? ta('{n} überfällig', { n: overdueAlerts.length })
                  : ta('Alle im Takt')}
              </div>
              {maintainUrlWarnings.length > 0 && (
                <div class="text-xs font-semibold text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">
                  {ta('{n} mit Warnung (viele URLs)', { n: maintainUrlWarnings.length })}
                </div>
              )}
              <div class="text-[11px] text-wcsPink-600 dark:text-wcsPink-400 font-semibold mt-1">
                {ta('Details öffnen →')}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('feedback')}
              class={`${CARD} p-4 text-left cursor-pointer hover:border-wcsPink-400 dark:hover:border-wcsPink-500 transition-colors`}
            >
              <div class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">{ta('Offenes Feedback')}</div>
              <div class={`text-2xl font-extrabold tabular-nums mt-1 ${
                openFeedbackCount && openFeedbackCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-wcsNavy-900 dark:text-white'
              }`}>
                {openFeedbackCount === null ? '–' : openFeedbackCount}
              </div>
              <div class="text-[11px] text-wcsPink-600 dark:text-wcsPink-400 font-semibold mt-1">
                {ta('Zum Feedback-Log →')}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('schedules')}
              class={`${CARD} p-4 text-left cursor-pointer hover:border-wcsPink-400 dark:hover:border-wcsPink-500 transition-colors`}
            >
              <div class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">{ta('Automations & Zeitpläne')}</div>
              <div class="text-2xl font-extrabold tabular-nums mt-1 text-wcsNavy-900 dark:text-white">
                {AUTOMATION_CATALOG.length}
              </div>
              <div class="text-[11px] text-wcsPink-600 dark:text-wcsPink-400 font-semibold mt-1">
                {ta('Zeitpläne ansehen →')}
              </div>
            </button>
          </div>

          {/* Lauf-KPIs (mit klarem Zeitraum-Hinweis) */}
          <div class="space-y-2">
            <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
              {ta('Neu, Geändert und Entfernt beziehen sich auf den gewählten Zeitraum ({range}). Aktive Events = aktueller Gesamtbestand.', {
                range: ta(RANGES.find((r) => r.days === days)?.label ?? '14 Tage'),
              })}
            </div>
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Kpi label={ta('Neu')} value={t.created + t.reactivated} hint={ta('{reactivated} reaktiviert', { reactivated: t.reactivated })} tone="text-emerald-600 dark:text-emerald-400" />
              <Kpi label={ta('Geändert')} value={t.updated + t.enriched} hint={ta('{enriched} nur angereichert', { enriched: t.enriched })} tone="text-blue-600 dark:text-blue-400" />
              <Kpi label={ta('Entfernt')} value={removed} hint={ta('{archived} archiviert · {deleted} gelöscht', { archived: t.archived, deleted: t.deleted })} tone="text-rose-600 dark:text-rose-400" />
              <button
                type="button"
                onClick={() => setActiveTab('runs')}
                class={`${CARD} p-4 text-left cursor-pointer hover:border-wcsPink-400 dark:hover:border-wcsPink-500 transition-colors`}
              >
                <div class="text-[11px] uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">{ta('Aktive Events')}</div>
                <div class="text-2xl font-extrabold mt-1 tabular-nums text-wcsNavy-900 dark:text-white">{data.quality.active}</div>
                <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                  {ta('{runs} Läufe · {failedRuns} mit Fehler', { runs: t.runs, failedRuns: t.failedRuns })} →
                </div>
              </button>
            </div>
          </div>

          {/* Änderungen im Zeitverlauf */}
          <div class={`${CARD} p-4`}>
            <div class="flex items-center justify-between mb-1">
              <h3 class="text-xs font-bold text-wcsNavy-900 dark:text-white">{ta('Änderungen im Zeitverlauf')}</h3>
              <div class="flex gap-3 text-[11px]">
                <span class="inline-flex items-center gap-1"><i class="inline-block w-2 h-2 rounded-sm bg-emerald-500" />{ta('neu')}</span>
                <span class="inline-flex items-center gap-1"><i class="inline-block w-2 h-2 rounded-sm bg-blue-500" />{ta('geändert')}</span>
                <span class="inline-flex items-center gap-1"><i class="inline-block w-2 h-2 rounded-sm bg-rose-500" />{ta('entfernt')}</span>
              </div>
            </div>
            <StackedBars series={series} />
            {days > 120 && <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">{ta('Balken = Wochensummen.')}</p>}
          </div>
        </div>
      )}

      {/* Tab: Läufe */}
      {activeTab === 'runs' && (
      <div class="space-y-4" data-automation-runs>
      <div class={`${CARD} overflow-x-auto`}>
        <div class="flex items-center justify-between px-4 pt-3">
          <h3 class="text-xs font-bold text-wcsNavy-900 dark:text-white">{ta('Läufe')}{' '}{showAllRuns ? ta('({days} Tage)', { days: data.days }) : ta('(letzte 14 Tage)')}
          </h3>
          {data.runs.length > defaultRuns.length || showAllRuns ? (
            <button
              type="button"
              onClick={() => setShowAllRuns((v) => !v)}
              class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 cursor-pointer"
            >
              {showAllRuns ? ta('Weniger') : ta('Alle {length} anzeigen', { length: data.runs.length })}
            </button>
          ) : null}
        </div>
        {defaultRuns.length === 0 ? (
          <p class="px-4 py-4 text-xs text-wcsNavy-500 dark:text-slate-400">{ta('Noch keine Läufe erfasst. Läufe erscheinen, sobald Prompts')}{' '}<code>{ta('POST /api/admin/runs')}</code>{' '}{ta('nutzen.')}</p>
        ) : (
          <table class="w-full text-left text-xs mt-2">
            <thead class="border-y border-wcsNavy-200 dark:border-slate-700 text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400">
              <tr>
                {(
                  [
                    { key: 'started_at', label: ta('Start'), align: 'left' },
                    { key: 'source', label: ta('Quelle'), align: 'left' },
                    { key: 'status', label: ta('Status'), align: 'left' },
                    { key: 'created', label: ta('+ neu'), align: 'right' },
                    { key: 'updated', label: ta('~ geändert'), align: 'right' },
                    { key: 'removed', label: ta('− entfernt'), align: 'right' },
                    { key: 'urls_checked', label: 'URLs', align: 'right' },
                    { key: 'duration_ms', label: ta('Dauer'), align: 'right' },
                  ] as const
                ).map((col) => {
                  const active = runsSort.key === col.key;
                  return (
                    <th key={col.key} class={`px-4 py-2 ${col.align === 'right' ? 'text-right' : ''}`}>
                      <button
                        type="button"
                        onClick={() => toggleRunsSort(col.key)}
                        class={`inline-flex items-center gap-1 cursor-pointer hover:text-wcsNavy-900 dark:hover:text-white ${col.align === 'right' ? 'flex-row-reverse' : ''}`}
                      >
                        <span>{col.label}</span>
                        {active && (
                          <span class="text-[10px]" aria-hidden="true">
                            {runsSort.dir === 'asc' ? '▲' : '▼'}
                          </span>
                        )}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-700/70">
              {defaultRuns
                .slice()
                .sort((a, b) => {
                  const mul = runsSort.dir === 'asc' ? 1 : -1;
                  switch (runsSort.key) {
                    case 'started_at':
                      return mul * (Date.parse(a.started_at) - Date.parse(b.started_at));
                    case 'source':
                      return mul * a.source.localeCompare(b.source);
                    case 'status':
                      return mul * a.status.localeCompare(b.status);
                    case 'created':
                      return mul * (a.created + a.reactivated - (b.created + b.reactivated));
                    case 'updated':
                      return mul * (a.updated + a.enriched - (b.updated + b.enriched));
                    case 'removed':
                      return mul * (a.archived + a.deleted - (b.archived + b.deleted));
                    case 'urls_checked':
                      return mul * ((a.urls_checked ?? -1) - (b.urls_checked ?? -1));
                    case 'duration_ms':
                      return mul * ((a.duration_ms ?? -1) - (b.duration_ms ?? -1));
                  }
                })
                .map((r) => (
                <Fragment key={r.run_id}>
                  <tr
                    class="cursor-pointer hover:bg-white/60 dark:hover:bg-wcsNavy-900/40"
                    onClick={() => void toggleRun(r.run_id)}
                  >
                    <td class="px-4 py-2 tabular-nums whitespace-nowrap">{fmtDateTime(r.started_at)}</td>
                    <td class="px-4 py-2 font-semibold">{r.source}</td>
                    <td class="px-4 py-2">{statusBadge(r.status)}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{r.created + r.reactivated}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{r.updated + r.enriched}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{r.archived + r.deleted}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{typeof r.urls_checked === 'number' ? r.urls_checked : '–'}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{fmtDuration(r.duration_ms)}</td>
                  </tr>
                  {openRun === r.run_id && (
                    <tr key={`${r.run_id}-detail`}>
                      <td colSpan={8} class="px-4 py-3 bg-white/60 dark:bg-wcsNavy-900/40">
                        {detailLoading && <p>{ta('Lade Details…')}</p>}
                        {detail && (
                          <div class="space-y-2">
                            {String(detail.run.summary || '') && <p>{String(detail.run.summary)}</p>}
                            {String(detail.run.details_url || '') && (
                              <p>
                                <a
                                  href={String(detail.run.details_url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  class="text-wcsPink-600 dark:text-wcsPink-400 underline"
                                >{ta('Workflow-/Build-Log ↗')}</a>
                              </p>
                            )}
                            {detail.changes.length === 0 ? (
                              <p class="text-wcsNavy-500 dark:text-slate-400">{ta('Keine protokollierten Event-Änderungen.')}</p>
                            ) : (
                              <ul class="space-y-0.5">
                                {detail.changes.map((c, i) => (
                                  <li key={`${c.event_id}-${i}`}>
                                    <strong>{ta(ACTION_LABEL[c.action] || c.action)}</strong> ·{' '}
                                    {c.titel || c.event_id}
                                    {c.country ? ` · ${c.country}` : ''}
                                    {c.fields ? <span class="text-wcsNavy-500 dark:text-slate-400"> ({c.fields})</span> : null}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 6. Ertrag pro Prompt & Kosten */}
      <Fold title={ta('Ertrag pro Prompt (Ranking)')}>
        {data.ranking.length === 0 ? (
          <p>{ta('Noch keine abgeschlossenen Läufe im Zeitraum.')}</p>
        ) : (
          <table class="w-full text-left">
            <thead class="text-[11px] uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
              <tr>
                <th class="py-1 pr-3">{ta('Quelle')}</th>
                <th class="py-1 pr-3 text-right">{ta('Läufe')}</th>
                <th class="py-1 pr-3 text-right">{ta('Ø Änderungen')}</th>
                <th class="py-1 pr-3 text-right">{ta('Neu gesamt')}</th>
                <th class="py-1 pr-3 text-right">{ta('Leerlauf')}</th>
                <th class="py-1 text-right">{ta('Fehler')}</th>
              </tr>
            </thead>
            <tbody>
              {data.ranking.map((r) => (
                <tr key={r.source} class="border-t border-wcsNavy-200/70 dark:border-slate-700/70">
                  <td class="py-1 pr-3 font-semibold">{r.source}</td>
                  <td class="py-1 pr-3 text-right tabular-nums">{r.runs}</td>
                  <td class="py-1 pr-3 text-right tabular-nums">{r.avgChanges}</td>
                  <td class="py-1 pr-3 text-right tabular-nums">{r.totalCreated}</td>
                  <td class="py-1 pr-3 text-right tabular-nums">{r.emptyRate} %</td>
                  <td class="py-1 text-right tabular-nums">{r.failed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Fold>

      {data.tokens.runsWithTokens > 0 && (
        <Fold title={ta('Token- & Kosten-Tracking')}>
          <p>
            {data.tokens.runsWithTokens}{' '}{ta('Läufe mit Angaben · Eingabe')}{' '}<strong>{data.tokens.tokensIn.toLocaleString(getBcp47Locale(getCurrentLocale()))}</strong>{' '}{ta('· Ausgabe')}{' '}<strong>{data.tokens.tokensOut.toLocaleString(getBcp47Locale(getCurrentLocale()))}</strong>{' '}{ta('· geschätzte Kosten')}{' '}
            <strong>{data.tokens.cost.toLocaleString(getBcp47Locale(getCurrentLocale()), { style: 'currency', currency: 'USD' })}</strong>
          </p>
        </Fold>
      )}
      </div>
      )}
    </section>
  );
}
