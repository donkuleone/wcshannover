import { Fragment, type ComponentChildren } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import type { OverdueEntry, RunRow, SnapshotData, SourceRanking } from '../lib/runAnalytics.ts';
import { ta } from '../lib/adminI18n.ts';
import { getBcp47Locale, getCurrentLocale } from '../lib/i18n.ts';
import { AdminFeedback } from './AdminFeedback.tsx';

type FetchJson = <T>(url: string, init?: RequestInit, timeoutMs?: number) => Promise<T>;

interface DailyRow {
  day: string;
  action: string;
  n: number;
}

interface SnapshotRow {
  week: string;
  takenAt: string;
  activeTotal: number;
  data: Partial<SnapshotData>;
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
  snapshots: SnapshotRow[];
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

function LineChart({
  lines,
  labels,
}: {
  lines: { name: string; color: string; values: number[] }[];
  labels: string[];
}) {
  const W = 720;
  const H = 180;
  const pad = { l: 34, r: 8, t: 8, b: 20 };
  const max = Math.max(1, ...lines.flatMap((l) => l.values));
  const n = Math.max(labels.length, 2);
  const x = (i: number) => pad.l + (i / (n - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => H - pad.b - (v / max) * (H - pad.t - pad.b);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} class="w-full h-auto" role="img" aria-label={ta('Bestandsverlauf')}>
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="currentColor" opacity="0.25" />
        <text x={2} y={y(max) + 4} font-size="10" fill="currentColor" opacity="0.6">
          {max}
        </text>
        {lines.map((l) => (
          <g key={l.name}>
            <polyline
              fill="none"
              stroke={l.color}
              stroke-width="2"
              points={l.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
            />
            {l.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r="2.5" fill={l.color}>
                <title>{`${labels[i]}: ${l.name} ${v}`}</title>
              </circle>
            ))}
          </g>
        ))}
        <text x={pad.l} y={H - 5} font-size="10" fill="currentColor" opacity="0.6">
          {labels[0]}
        </text>
        <text x={W - pad.r} y={H - 5} font-size="10" text-anchor="end" fill="currentColor" opacity="0.6">
          {labels[labels.length - 1]}
        </text>
      </svg>
      <div class="flex flex-wrap gap-3 text-[11px] mt-1">
        {lines.map((l) => (
          <span key={l.name} class="inline-flex items-center gap-1">
            <span class="inline-block w-3 h-1.5 rounded" style={{ background: l.color }} />
            {l.name}
          </span>
        ))}
      </div>
    </div>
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAllRuns, setShowAllRuns] = useState(false);
  const [openRun, setOpenRun] = useState<string | null>(null);
  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchJson<AnalyticsPayload>(`/api/admin/analytics?days=${days}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : ta('Analytics konnten nicht geladen werden.'));
    } finally {
      setLoading(false);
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

  const snapshotLines = useMemo(() => {
    const snaps = data?.snapshots || [];
    return {
      labels: snaps.map((s) => s.week),
      lines: [
        { name: ta('Gesamt'), color: '#6366f1', values: snaps.map((s) => s.activeTotal) },
        { name: 'WSDC', color: '#a855f7', values: snaps.map((s) => s.data.byScope?.wsdc ?? 0) },
        { name: 'Pro', color: '#14b8a6', values: snaps.map((s) => s.data.byScope?.pro ?? 0) },
        { name: ta('Regional'), color: '#f59e0b', values: snaps.map((s) => s.data.byScope?.regional ?? 0) },
        { name: ta('Überregional'), color: '#ec4899', values: snaps.map((s) => s.data.byScope?.beyond ?? 0) },
      ],
    };
  }, [data]);

  const countryRows = useMemo(() => {
    const snaps = data?.snapshots || [];
    const last = snaps[snaps.length - 1]?.data.byCountry || {};
    const first = snaps[0]?.data.byCountry || {};
    return Object.entries(last)
      .map(([cc, n]) => ({ cc, n, delta: snaps.length > 1 ? n - (first[cc] || 0) : 0 }))
      .sort((a, b) => b.n - a.n);
  }, [data]);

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

  if (!data) return <p class="text-xs text-wcsNavy-500">{ta('Lade Analytics…')}</p>;

  const t = data.totals;
  const removed = t.archived + t.deleted;
  const latestSnap = data.snapshots[data.snapshots.length - 1];

  return (
    <section class="space-y-4" data-admin-analytics>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-bold text-wcsNavy-900 dark:text-white">{ta('Lauf-Analytics')}</h2>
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
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            class="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 cursor-pointer disabled:opacity-50"
          >
            {loading ? '…' : ta('Aktualisieren')}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label={ta('Neu')} value={t.created + t.reactivated} hint={ta('{reactivated} reaktiviert', { reactivated: t.reactivated })} tone="text-emerald-600 dark:text-emerald-400" />
        <Kpi label={ta('Geändert')} value={t.updated + t.enriched} hint={ta('{enriched} nur angereichert', { enriched: t.enriched })} tone="text-blue-600 dark:text-blue-400" />
        <Kpi label={ta('Entfernt')} value={removed} hint={ta('{archived} archiviert · {deleted} gelöscht', { archived: t.archived, deleted: t.deleted })} tone="text-rose-600 dark:text-rose-400" />
        <Kpi label={ta('Aktive Events')} value={data.quality.active} hint={ta('{runs} Läufe · {failedRuns} mit Fehler', { runs: t.runs, failedRuns: t.failedRuns })} />
      </div>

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
            <thead class="border-y border-wcsNavy-200 dark:border-slate-700 text-[11px] uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
              <tr>
                <th class="px-4 py-2">{ta('Start')}</th>
                <th class="px-4 py-2">{ta('Quelle')}</th>
                <th class="px-4 py-2">{ta('Status')}</th>
                <th class="px-4 py-2 text-right">{ta('+ neu')}</th>
                <th class="px-4 py-2 text-right">{ta('~ geändert')}</th>
                <th class="px-4 py-2 text-right">{ta('− entfernt')}</th>
                <th class="px-4 py-2 text-right">{ta('Dauer')}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-700/70">
              {defaultRuns.map((r) => (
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
                    <td class="px-4 py-2 text-right tabular-nums">{fmtDuration(r.duration_ms)}</td>
                  </tr>
                  {openRun === r.run_id && (
                    <tr key={`${r.run_id}-detail`}>
                      <td colSpan={7} class="px-4 py-3 bg-white/60 dark:bg-wcsNavy-900/40">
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

      <Fold title={ta('Bestandsverlauf (wöchentlich)')}>
        {data.snapshots.length < 2 ? (
          <p>{ta('Erst')}{' '}{data.snapshots.length}{' '}{ta('Schnappschuss vorhanden – der Verlauf entsteht mit jeder Woche automatisch.')}</p>
        ) : (
          <LineChart labels={snapshotLines.labels} lines={snapshotLines.lines} />
        )}
      </Fold>

      <Fold title={ta('Länder (aktueller Bestand, Δ seit erstem Schnappschuss)')}>
        {countryRows.length === 0 ? (
          <p>{ta('Noch kein Schnappschuss vorhanden.')}</p>
        ) : (
          <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
            {countryRows.map((c) => (
              <div key={c.cc} class="rounded-lg bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-2 py-1.5">
                <span class="font-bold">{c.cc}</span> <span class="tabular-nums">{c.n}</span>
                {c.delta !== 0 && (
                  <span class={`ml-1 tabular-nums ${c.delta > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {c.delta > 0 ? `+${c.delta}` : c.delta}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </Fold>

      <Fold title={ta('Datenqualität')}>
        <ul class="space-y-1">
          <li>{ta('Aktive Events:')}{' '}<strong>{data.quality.active}</strong>{' '}{ta('· auf')}{' '}<code>{ta('noinfo')}</code>: <strong>{data.quality.noinfo}</strong></li>
          <li>{ta('Ohne Beschreibung:')}{' '}<strong>{data.quality.noDescription}</strong></li>
          <li>{ta('Ohne Koordinaten:')}{' '}<strong>{data.quality.noCoords}</strong></li>
          <li>{ta('Ohne Website/Anmeldung:')}{' '}<strong>{data.quality.noLink}</strong></li>
          {latestSnap?.data.completeness && (
            <li class="text-wcsNavy-500 dark:text-slate-400">{ta('Vollständigkeit (Schnappschuss')}{' '}{latestSnap.week}{ta('): Beschreibung')}{' '}{latestSnap.data.completeness.beschreibung}{' '}{ta('% · Koordinaten')}{' '}{latestSnap.data.completeness.coords}{' '}{ta('% · Link')}{' '}{latestSnap.data.completeness.website}{' '}{ta('% · Trainer (Pro/WSDC)')}{' '}
              {latestSnap.data.completeness.trainer} %
            </li>
          )}
        </ul>
      </Fold>

      <Fold title={ta('Gesundheit: überfällige Automations ({p0})', { p0: data.overdue.filter((o) => o.overdue).length })}>
        <table class="w-full text-left">
          <tbody>
            {data.overdue.map((o) => (
              <tr key={o.source} class="border-t border-wcsNavy-200/70 dark:border-slate-700/70">
                <td class="py-1 pr-3 font-semibold">{o.source}</td>
                <td class="py-1 pr-3">{o.lastRunAt ? fmtDateTime(o.lastRunAt) : ta('noch nie')}</td>
                <td class="py-1 pr-3 text-right tabular-nums">
                  {o.hoursSince === null ? '–' : ta('vor {hoursSince} h', { hoursSince: o.hoursSince })}{' '}{ta('/ erwartet ≤')}{' '}{o.expectedHours} h
                </td>
                <td class="py-1 text-right">
                  <span class={o.overdue ? 'text-rose-600 font-bold' : 'text-emerald-600 font-bold'}>
                    {o.overdue ? ta('● überfällig') : ta('● ok')}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>

      {data.tokens.runsWithTokens > 0 && (
        <Fold title={ta('Token- & Kosten-Tracking')}>
          <p>
            {data.tokens.runsWithTokens}{' '}{ta('Läufe mit Angaben · Eingabe')}{' '}<strong>{data.tokens.tokensIn.toLocaleString(getBcp47Locale(getCurrentLocale()))}</strong>{' '}{ta('· Ausgabe')}{' '}<strong>{data.tokens.tokensOut.toLocaleString(getBcp47Locale(getCurrentLocale()))}</strong>{' '}{ta('· geschätzte Kosten')}{' '}
            <strong>{data.tokens.cost.toLocaleString(getBcp47Locale(getCurrentLocale()), { style: 'currency', currency: 'USD' })}</strong>
          </p>
        </Fold>
      )}
      <AdminFeedback fetchJson={fetchJson} />
    </section>
  );
}
