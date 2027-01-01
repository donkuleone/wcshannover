import { useEffect, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import type { WsdcCommunityInsightsPayload } from '../lib/wsdcCommunityInsights.ts';

interface FunnelRoleStats {
  prelim: number | null;
  semi: number | null;
  final: number | null;
  prelimAlternates?: number | null;
  tier?: number | null;
}

interface FunnelDivision {
  division: string;
  roles: { L: FunnelRoleStats; F: FunnelRoleStats };
}

interface FunnelEvent {
  sourceId: string;
  region?: string;
  sourceUrl: string;
  name: string;
  countryCode: string;
  date: string;
  sizeBucket: string;
  totalEventDancers: number | null;
  divisions: FunnelDivision[];
}

interface RoundFunnelsPayload {
  version: number;
  generatedAt: string;
  source: string;
  collectionMode: string;
  sampleScope: {
    eventsCount: number;
    regions?: string[];
    yearRange?: [number, number];
    requestsSent?: number;
  };
  events: FunnelEvent[];
}

function formatNumber(val: number): string {
  return val.toLocaleString('de-DE');
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('de-DE', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function sizeLabel(bucket: string): string {
  if (bucket === 'small') return ta('klein');
  if (bucket === 'medium') return ta('mittel');
  if (bucket === 'large') return ta('groß');
  return bucket;
}

function formatRoleFunnel(r: FunnelRoleStats | undefined): string {
  if (!r || r.prelim == null || r.final == null) return '—';
  const pct = r.prelim > 0 ? ((r.final / r.prelim) * 100).toFixed(1).replace('.', ',') : '0,0';
  return `${r.prelim} → ${r.final} (${pct}%)`;
}

export function AdminTournamentData() {
  const [funnels, setFunnels] = useState<RoundFunnelsPayload | null>(null);
  const [insights, setInsights] = useState<WsdcCommunityInsightsPayload | null>(null);
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      fetch('/data/wsdc-round-funnels-summary.json').then((r) => (r.ok ? (r.json() as Promise<RoundFunnelsPayload>) : null)),
      fetch('/data/wsdc-community-insights.json').then((r) => (r.ok ? (r.json() as Promise<WsdcCommunityInsightsPayload>) : null)),
    ])
      .then(([funnelData, insightsData]) => {
        if (!active) return;
        setFunnels(funnelData);
        setInsights(insightsData);
        if (!funnelData && !insightsData) {
          setError(ta('Die statischen JSON-Datensätze konnten nicht geladen werden.'));
        }
      })
      .catch(() => {
        if (active) setError(ta('Fehler beim Laden der Turnierdaten.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const events = funnels?.events ?? [];
  const availableRegions = [...new Set(events.map((e) => e.region ?? 'EU'))];
  const filteredEvents =
    regionFilter === 'ALL'
      ? events
      : events.filter((e) => (e.region ?? 'EU') === regionFilter);

  return (
    <div class="space-y-6">
      <div class="space-y-1">
        <h2 class="text-xl font-extrabold text-wcsNavy-900 dark:text-white">
          {ta('Anonyme Turnierdaten')}
        </h2>
        <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
          {ta('Überblick über alle statisch vorliegenden, vollständig anonymisierten Datensätze für unsere Data Stories (null Namen, null D1-Abfragen).')}
        </p>
      </div>

      {loading && (
        <div class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-6 text-sm text-wcsNavy-600 dark:text-slate-300">
          {ta('Lade Turnierdaten…')}
        </div>
      )}

      {error && (
        <div class="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-4 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* WSDC Registry full snapshot overview */}
      {insights && (
        <section class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-base font-bold text-wcsNavy-900 dark:text-white">
                {ta('WSDC-Registry Vollbestand')}
              </h3>
              <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                <code>public/data/wsdc-community-insights.json</code> · {ta('Stand')}: {formatDateTime(insights.generatedAt)}
              </p>
            </div>
            <a
              href="https://points.worldsdc.com/"
              target="_blank"
              rel="noopener noreferrer"
              class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
            >
              points.worldsdc.com ↗
            </a>
          </div>

          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 p-3.5 space-y-0.5">
              <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">{ta('Tänzer:innen gesamt')}</p>
              <p class="text-xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                {formatNumber(insights.overview.totalDancers)}
              </p>
            </div>
            <div class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 p-3.5 space-y-0.5">
              <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">{ta('Aktiv (letzte 3 Jahre)')}</p>
              <p class="text-xl font-extrabold tabular-nums text-wcsPink-600 dark:text-wcsPink-400">
                {formatNumber(insights.overview.activeDancersRecent)}
              </p>
            </div>
            <div class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 p-3.5 space-y-0.5">
              <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">{ta('Gewertete Finals')}</p>
              <p class="text-xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                {formatNumber(insights.overview.totalScoringFinals)}
              </p>
            </div>
            <div class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 p-3.5 space-y-0.5">
              <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">{ta('Events im Datensatz')}</p>
              <p class="text-xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                {formatNumber(insights.overview.totalEvents)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* scoring.dance gentle sample table */}
      {funnels && (
        <section class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="space-y-1">
              <h3 class="text-base font-bold text-wcsNavy-900 dark:text-white">
                {ta('Runden-Trichter (Prelim → Finale)')}
              </h3>
              <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                <code>public/data/wsdc-round-funnels-summary.json</code> · {events.length} {ta('Events')} · {ta('Stand')}: {formatDateTime(funnels.generatedAt)}
                {funnels.sampleScope?.requestsSent ? ` · ${funnels.sampleScope.requestsSent} ${ta('Abrufe gesamt')}` : ''}
                {funnels.collectionMode ? ` · ${funnels.collectionMode}` : ''}
              </p>
            </div>

            {availableRegions.length > 1 && (
              <div class="flex flex-wrap gap-1.5" role="group" aria-label={ta('Region filtern')}>
                <button
                  type="button"
                  onClick={() => setRegionFilter('ALL')}
                  class={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                    regionFilter === 'ALL'
                      ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                      : 'bg-wcsNavy-50 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-400'
                  }`}
                >
                  {ta('Alle')} ({events.length})
                </button>
                {availableRegions.map((reg) => {
                  const count = events.filter((e) => (e.region ?? 'EU') === reg).length;
                  return (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => setRegionFilter(reg)}
                      class={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                        regionFilter === reg
                          ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                          : 'bg-wcsNavy-50 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-400'
                      }`}
                    >
                      {reg} ({count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-xs sm:text-sm text-left border-collapse">
              <thead>
                <tr class="border-b border-wcsNavy-200 dark:border-slate-700 text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                  <th class="py-2 pr-3">{ta('Event')}</th>
                  <th class="py-2 pr-3">{ta('Region / Größe')}</th>
                  <th class="py-2 pr-3">{ta('Novice Leader')}</th>
                  <th class="py-2 pr-3">{ta('Novice Follower')}</th>
                  <th class="py-2 pr-3">{ta('Divisionen')}</th>
                  <th class="py-2 text-right">{ta('Quelle')}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-wcsNavy-150 dark:divide-slate-700/70 tabular-nums">
                {filteredEvents.map((ev) => {
                  const nov = ev.divisions.find((d) => d.division === 'NOV');
                  return (
                    <tr key={ev.sourceId} class="hover:bg-wcsNavy-50/70 dark:hover:bg-wcsNavy-900/40">
                      <td class="py-2.5 pr-3">
                        <div class="font-semibold text-wcsNavy-900 dark:text-white">{ev.name}</div>
                        <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                          {ev.countryCode} · {ev.date}
                          {ev.totalEventDancers != null ? ` · ${formatNumber(ev.totalEventDancers)} ${ta('Starter:innen')}` : ''}
                        </div>
                      </td>
                      <td class="py-2.5 pr-3 whitespace-nowrap text-wcsNavy-700 dark:text-slate-300">
                        <span class="font-semibold">{ev.region ?? 'EU'}</span> · {sizeLabel(ev.sizeBucket)}
                      </td>
                      <td class="py-2.5 pr-3 whitespace-nowrap text-sky-700 dark:text-sky-400 font-medium">
                        {formatRoleFunnel(nov?.roles.L)}
                      </td>
                      <td class="py-2.5 pr-3 whitespace-nowrap text-wcsPink-600 dark:text-wcsPink-400 font-medium">
                        {formatRoleFunnel(nov?.roles.F)}
                      </td>
                      <td class="py-2.5 pr-3 text-xs text-wcsNavy-600 dark:text-slate-300">
                        {ev.divisions.map((d) => d.division).join(', ')}
                      </td>
                      <td class="py-2.5 text-right whitespace-nowrap">
                        {ev.sourceUrl ? (
                          <a
                            href={ev.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                          >
                            {(ev as { source?: string }).source === 'eepro.com' ? 'eepro.com ↗' : 'scoring.dance ↗'}
                          </a>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
