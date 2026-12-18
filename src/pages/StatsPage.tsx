import { useEffect, useMemo, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { StatsTimelineChart } from '../components/StatsTimelineChart.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { fetchD1Health, type D1HealthStatus } from '../lib/d1Client.ts';
import { REGIONAL_RADIUS_KM } from '../lib/filter.ts';
import { formatRadiusKm } from '../lib/geo.ts';
import {
  buildAntigravityDeepLink,
  buildBatchSeedingPrompt,
  computeDatasetStats,
  formatSeedingActionIdsPrompt,
  formatStatsPlainTextReport,
  type CountryStats,
  type SeedingAction,
} from '../lib/stats.ts';
import {
  buildStatsHistorySnapshot,
  computeStatsDelta,
  formatSignedDelta,
  upsertStatsHistorySnapshot,
  type StatsHistoryPayload,
} from '../lib/statsHistory.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import type { EventsPayload } from '../lib/types.ts';

type ScopeFilter = 'all' | 'dach' | 'eu' | 'global' | 'seeding';
type SortField = 'total' | 'citiesCount' | 'socialsTotal' | 'kurse' | 'workshops' | 'proEvents' | 'wsdcEvents' | 'countryName';

function formatGermanTimestamp(iso: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getSeedingBadge(country: CountryStats): { label: string; cls: string } | null {
  if (country.seedingHint === 'wsdc-no-socials') {
    return {
      label: '0 Socials',
      cls: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200 border border-rose-200 dark:border-rose-800/70',
    };
  }
  if (country.seedingHint === 'low-socials') {
    return {
      label: 'Ausbau-Tipp',
      cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 border border-amber-200 dark:border-amber-800/70',
    };
  }
  return null;
}

export function StatsPage() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [payload, setPayload] = useState<EventsPayload | null>(null);
  const [historyPayload, setHistoryPayload] = useState<StatsHistoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('total');
  const [sortDesc, setSortDesc] = useState(true);
  const [expandedCountries, setExpandedCountries] = useState<Record<string, boolean>>({});
  const [selectedMissingCountryCode, setSelectedMissingCountryCode] = useState<string | null>(null);
  const [selectedActionIds, setSelectedActionIds] = useState<string[]>([]);
  const [copiedActionKey, setCopiedActionKey] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const eventsPromise = fetch('/data/events.json').then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<EventsPayload>;
    });

    const historyPromise = fetch('/data/stats-history.json')
      .then((res) => (res.ok ? (res.json() as Promise<StatsHistoryPayload>) : null))
      .catch(() => null);

    Promise.all([eventsPromise, historyPromise])
      .then(([data, history]) => {
        if (!active) return;
        setPayload(data);
        setHistoryPayload(history);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unbekannter Fehler');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const [d1Health, setD1Health] = useState<D1HealthStatus | null>(null);

  useEffect(() => {
    let active = true;
    fetchD1Health().then((status) => {
      if (active && status) setD1Health(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    if (!payload) return null;
    return computeDatasetStats(payload.events ?? [], {
      generatedAt: payload.generatedAt,
      todayIso: payload.todayIso,
    });
  }, [payload]);

  const { historySnapshots, delta7d } = useMemo(() => {
    if (!stats) {
      return { historySnapshots: [], delta7d: null };
    }
    const currentSnap = buildStatsHistorySnapshot(stats);
    const { payload: merged } = upsertStatsHistorySnapshot(historyPayload, currentSnap);
    return {
      historySnapshots: merged.snapshots,
      delta7d: computeStatsDelta(merged.snapshots, currentSnap, 7),
    };
  }, [stats, historyPayload]);

  const actionsById = useMemo(() => {
    const map = new Map<string, SeedingAction>();
    if (!stats) return map;
    for (const c of stats.countries) {
      for (const action of c.seedingRecommendation?.actions ?? []) {
        map.set(action.id, action);
      }
    }
    for (const m of stats.missingEuCountries) {
      for (const action of m.seedingRecommendation.actions) {
        map.set(action.id, action);
      }
    }
    return map;
  }, [stats]);

  const selectedActions = useMemo(
    () =>
      selectedActionIds
        .map((id) => actionsById.get(id))
        .filter((a): a is SeedingAction => Boolean(a)),
    [selectedActionIds, actionsById],
  );

  const batchPrompt = useMemo(
    () => buildBatchSeedingPrompt(selectedActions),
    [selectedActions],
  );

  const batchDeepLink = useMemo(
    () => (batchPrompt ? buildAntigravityDeepLink(batchPrompt) : ''),
    [batchPrompt],
  );

  const filteredCountries = useMemo(() => {
    if (!stats) return [];
    const q = searchQuery.trim().toLowerCase();

    const filtered = stats.countries.filter((c) => {
      if (scopeFilter === 'dach' && c.scope !== 'dach') return false;
      if (scopeFilter === 'eu' && c.scope === 'global') return false;
      if (scopeFilter === 'global' && c.scope !== 'global') return false;
      if (scopeFilter === 'seeding' && c.seedingHint === 'well-covered') return false;

      if (!q) return true;
      if (c.countryName.toLowerCase().includes(q) || c.countryCode.toLowerCase().includes(q)) {
        return true;
      }
      return c.cities.some((city) => city.cityName.toLowerCase().includes(q));
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'countryName') {
        cmp = a.countryName.localeCompare(b.countryName, 'de');
      } else {
        cmp = a[sortField] - b[sortField];
      }
      if (cmp === 0) {
        cmp = a.countryName.localeCompare(b.countryName, 'de');
        return cmp;
      }
      return sortDesc ? -cmp : cmp;
    });
  }, [stats, scopeFilter, searchQuery, sortField, sortDesc]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDesc((prev) => !prev);
    } else {
      setSortField(field);
      setSortDesc(field !== 'countryName');
    }
  };

  const toggleCountryExpanded = (code: string) => {
    setExpandedCountries((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  const toggleActionSelected = (actionId: string) => {
    setSelectedActionIds((prev) =>
      prev.includes(actionId) ? prev.filter((id) => id !== actionId) : [...prev, actionId],
    );
  };

  const copyWithFeedback = async (key: string, text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedActionKey(key);
      window.setTimeout(() => {
        setCopiedActionKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      // Fallback: ignorieren, wenn Clipboard-API im Browser gesperrt ist
    }
  };

  const focusCountryFromRadar = (countryCode: string) => {
    setScopeFilter('all');
    setSearchQuery('');
    setExpandedCountries((prev) => ({ ...prev, [countryCode]: true }));
    requestAnimationFrame(() => {
      document.getElementById(`stats-country-${countryCode}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  };

  const handleCopyPlainTextReport = async () => {
    if (!stats) return;
    const text = formatStatsPlainTextReport(stats, { delta: delta7d });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 2500);
    } catch {
      // Fallback: ignorieren, wenn Clipboard-API im Browser gesperrt ist
    }
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const renderSeedingActionList = (actions: readonly SeedingAction[]) => (
    <ul class="space-y-2">
      {actions.map((action) => {
        const isChecked = selectedActionIds.includes(action.id);
        const isCopied = copiedActionKey === action.id;
        return (
          <li
            key={action.id}
            data-seeding-action={action.id}
            class={`rounded-lg border px-3 py-2 transition-colors ${
              isChecked
                ? 'bg-wcsPink-500/10 dark:bg-wcsPink-500/15 border-wcsPink-500/60'
                : 'bg-wcsNavy-50/80 dark:bg-wcsNavy-800/80 border-wcsNavy-200/80 dark:border-slate-700/70'
            }`}
          >
            <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <label class="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleActionSelected(action.id)}
                  aria-label={`Maßnahme ${action.id} für Sammel-Prompt auswählen`}
                  class="mt-0.5 h-3.5 w-3.5 rounded border-wcsNavy-300 text-wcsPink-500 focus:ring-wcsPink-500 shrink-0"
                />
                <span class="text-xs text-wcsNavy-800 dark:text-slate-200 leading-relaxed">
                  <code class="mr-1.5 px-1.5 py-0.5 rounded bg-wcsNavy-200/80 dark:bg-slate-800 text-[11px] font-bold text-wcsNavy-900 dark:text-slate-100">
                    {action.id}
                  </code>
                  {action.label}
                </span>
              </label>

              <div class="flex flex-wrap items-center gap-1.5 shrink-0 pl-6 sm:pl-0">
                <button
                  type="button"
                  data-copy-action={action.id}
                  onClick={() => copyWithFeedback(action.id, action.prompt)}
                  class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                >
                  {isCopied ? 'Kopiert' : 'Prompt kopieren'}
                </button>
                <a
                  href={action.deepLink}
                  data-deeplink-action={action.id}
                  class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
                >
                  In Antigravity öffnen ↗
                </a>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) return <span class="opacity-30 ml-1">▾</span>;
    return <span class="text-wcsPink-500 ml-1">{sortDesc ? '▾' : '▴'}</span>;
  };

  return (
    <div class="min-h-screen flex flex-col">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => setBpmModalOpen(true)}
        isSubpage
      />

      <main class="flex-1">
        {/* Hero / Kopfbereich */}
        <section class="relative overflow-hidden bg-wcsNavy-150 dark:bg-wcsNavy-950/60 border-b border-wcsNavy-200 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-wcsPink-500/25 dark:bg-wcsPink-500/20 blur-3xl"
          />
          <div class="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div class="space-y-2">
                <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <a
                    href="/"
                    class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
                  >
                    Startseite
                  </a>
                  <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
                  <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">Datenstatistik</span>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-wcsNavy-200/80 dark:bg-slate-800 text-wcsNavy-700 dark:text-slate-300">
                    Intern · noindex
                  </span>
                </div>

                <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                  Datenstatistik &amp; Seeding-Report
                </h1>
                <p class="text-sm text-wcsNavy-700 dark:text-slate-300 max-w-2xl leading-relaxed">
                  Tagesaktuelle Bestandsübersicht aus <code class="text-xs px-1.5 py-0.5 rounded bg-wcsNavy-200/70 dark:bg-slate-800">events.json</code> nach
                  Ländern, Städten und Event-Typen – als Entscheidungshilfe für gezieltes Nachpflegen.
                </p>
                {stats && (
                  <div class="flex flex-wrap items-center gap-2 text-xs text-wcsNavy-600 dark:text-slate-400">
                    <span>
                      Datenstand: <strong class="text-wcsNavy-800 dark:text-slate-200">{formatGermanTimestamp(stats.generatedAt)}</strong>
                    </span>
                    {d1Health && (
                      <a
                        href="/?source=d1"
                        class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/20 transition-colors"
                        title="Live-Ansicht über Cloudflare D1 API (?source=d1) testen"
                      >
                        <span class="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                        Cloudflare D1 Live · {d1Health.eventCount} Events
                        {d1Health.lastSyncAt ? ` · Sync ${formatGermanTimestamp(d1Health.lastSyncAt)}` : ''}
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div class="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  id="stats-copy-report-btn"
                  disabled={!stats}
                  onClick={handleCopyPlainTextReport}
                  class="px-4 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors disabled:opacity-50"
                >
                  {copiedReport ? 'Klartext-Bericht kopiert' : 'Klartext-Bericht kopieren'}
                </button>
                <a
                  href="/planer/"
                  class="px-4 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
                >
                  Zum Event-Planer →
                </a>
              </div>
            </div>
          </div>
        </section>

        <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {loading && (
            <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-300">
              Lade aktuelle Event-Daten…
            </div>
          )}

          {loadError && (
            <div class="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-6 text-sm text-rose-800 dark:text-rose-200">
              Daten konnten nicht geladen werden ({loadError}).
            </div>
          )}

          {stats && (
            <>
              {/* 1. Kopf-KPIs */}
              <div id="stats-kpi-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 space-y-1">
                  <div class="flex items-center justify-between gap-2">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                      Aktive Angebote
                    </div>
                    {delta7d && (
                      <span
                        data-stat-delta="total"
                        title={`Veränderung seit ${delta7d.baselineDate} (${delta7d.daysSpan} Tage)`}
                        class={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                          delta7d.total > 0
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : delta7d.total < 0
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                              : 'bg-wcsNavy-200/70 text-wcsNavy-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {formatSignedDelta(delta7d.total)} ({delta7d.daysSpan}T)
                      </span>
                    )}
                  </div>
                  <div class="text-3xl font-extrabold text-wcsNavy-900 dark:text-white" data-stat="total-events">
                    {stats.totals.total.toLocaleString('de-DE')}
                  </div>
                  <div class="text-xs text-wcsNavy-600 dark:text-slate-400">
                    {stats.scopes.regionalHannover} Region (≤ {REGIONAL_RADIUS_KM} km) · {stats.scopes.europe} Europa · {stats.scopes.globalNonEurope} Global
                  </div>
                </div>

                <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 space-y-1">
                  <div class="flex items-center justify-between gap-2">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                      Geografische Abdeckung
                    </div>
                    {delta7d && (
                      <span
                        data-stat-delta="cities"
                        title={`Städte-Veränderung seit ${delta7d.baselineDate} (${delta7d.daysSpan} Tage)`}
                        class={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                          delta7d.cities > 0
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : delta7d.cities < 0
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                              : 'bg-wcsNavy-200/70 text-wcsNavy-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {formatSignedDelta(delta7d.cities)} Städte
                      </span>
                    )}
                  </div>
                  <div class="text-3xl font-extrabold text-wcsNavy-900 dark:text-white">
                    <span data-stat="country-count">{stats.countryCount}</span>{' '}
                    <span class="text-base font-bold text-wcsNavy-600 dark:text-slate-300">Länder</span>
                  </div>
                  <div class="text-xs text-wcsNavy-600 dark:text-slate-400">
                    <strong class="text-wcsNavy-800 dark:text-slate-200" data-stat="city-count">{stats.cityCount}</strong> Städte erfasst · {stats.scopes.dach} Angebote in DACH
                  </div>
                </div>

                <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 space-y-1">
                  <div class="flex items-center justify-between gap-2">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
                      Socials &amp; Partys
                    </div>
                    {delta7d && (
                      <span
                        data-stat-delta="socials"
                        title={`Socials-Veränderung seit ${delta7d.baselineDate} (${delta7d.daysSpan} Tage)`}
                        class={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                          delta7d.socialsTotal > 0
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : delta7d.socialsTotal < 0
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                              : 'bg-wcsNavy-200/70 text-wcsNavy-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {formatSignedDelta(delta7d.socialsTotal)} ({delta7d.daysSpan}T)
                      </span>
                    )}
                  </div>
                  <div class="text-3xl font-extrabold text-wcsNavy-900 dark:text-white" data-stat="socials-total">
                    {stats.totals.socialsTotal.toLocaleString('de-DE')}
                  </div>
                  <div class="text-xs text-wcsNavy-600 dark:text-slate-400">
                    {stats.totals.socials} reine Partys + {stats.totals.openWorkshopParties} offene Workshop-Partys
                  </div>
                </div>

                <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 space-y-1">
                  <div class="flex items-center justify-between gap-2">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                      WSDC · Pro · Kurse
                    </div>
                    {delta7d && (
                      <span
                        data-stat-delta="eu-gaps"
                        title={`EU-Seeding-Lücken (0 Socials + fehlend) seit ${delta7d.baselineDate}`}
                        class={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                          delta7d.euGaps < 0
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : delta7d.euGaps > 0
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                              : 'bg-wcsNavy-200/70 text-wcsNavy-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        EU-Lücken {formatSignedDelta(delta7d.euGaps)}
                      </span>
                    )}
                  </div>
                  <div class="text-3xl font-extrabold text-wcsNavy-900 dark:text-white">
                    <span data-stat="wsdc-count">{stats.totals.wsdcEvents}</span>
                    <span class="text-sm font-bold text-wcsNavy-500 dark:text-slate-400 mx-1.5">/</span>
                    <span data-stat="pro-count">{stats.totals.proEvents}</span>
                    <span class="text-sm font-bold text-wcsNavy-500 dark:text-slate-400 mx-1.5">/</span>
                    <span data-stat="kurse-count">{stats.totals.kurse}</span>
                  </div>
                  <div class="text-xs text-wcsNavy-600 dark:text-slate-400">
                    WSDC-Festivals · Pro-Events · Kurse ({stats.totals.recurring} wiederkehrend)
                  </div>
                </div>
              </div>

              {/* 1b. Zeitverlauf */}
              <StatsTimelineChart snapshots={historySnapshots} />

              {/* 2. Kategorie-Verteilung */}
              <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 space-y-4">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 class="text-base font-extrabold text-wcsNavy-900 dark:text-white">
                    Verteilung nach Kategorie &amp; Event-Typ
                  </h2>
                  <span class="text-xs text-wcsNavy-500 dark:text-slate-400">
                    Hinweis: Pro-Events sind zusätzlich in ihrer jeweiligen Kategorie (meist Workshop/Festival) enthalten.
                  </span>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                  {[
                    { label: 'Partys / Socials', value: stats.totals.socials, sub: `+${stats.totals.openWorkshopParties} offen`, color: '#E83E8C' },
                    { label: 'WSDC-Festivals', value: stats.totals.wsdcEvents, sub: 'akkreditiert', color: '#7c3aed' },
                    { label: 'Pro-Events', value: stats.totals.proEvents, sub: 'Non-WSDC', color: '#0d9488' },
                    { label: 'Kurse', value: stats.totals.kurse, sub: 'regelmäßig / Block', color: '#0ea5e9' },
                    { label: 'Workshops', value: stats.totals.workshops, sub: 'Non-WSDC', color: '#f59e0b' },
                    { label: 'Festivals', value: stats.totals.festivals, sub: 'Non-WSDC', color: '#4f46e5' },
                    { label: 'Sonstiges', value: stats.totals.sonstiges, sub: 'Spezialformate', color: '#10b981' },
                  ].map((item) => {
                    const pct = stats.totals.total > 0 ? Math.round((item.value / stats.totals.total) * 100) : 0;
                    return (
                      <div
                        key={item.label}
                        class="rounded-xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/60 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3 space-y-1.5"
                      >
                        <div class="flex items-center gap-1.5">
                          <span
                            class="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span class="text-xs font-bold text-wcsNavy-800 dark:text-slate-200 truncate">
                            {item.label}
                          </span>
                        </div>
                        <div class="flex items-baseline justify-between">
                          <span class="text-xl font-extrabold text-wcsNavy-900 dark:text-white">
                            {item.value}
                          </span>
                          <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400">
                            {pct} %
                          </span>
                        </div>
                        <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400 truncate">
                          {item.sub}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. Seeding-Radar Europa */}
              <div
                id="stats-seeding-radar"
                class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 space-y-4"
              >
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-500">
                      Seeding-Radar Europa
                    </span>
                    <h2 class="text-base font-extrabold text-wcsNavy-900 dark:text-white">
                      Wo lohnt sich das nächste Nachpflegen?
                    </h2>
                  </div>
                  <span class="text-xs text-wcsNavy-500 dark:text-slate-400">
                    Klick auf ein Land öffnet direkt die Städte-Ansicht in der Tabelle
                  </span>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* Spalte A: Events vorhanden, aber 0 Socials */}
                  <div class="rounded-xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/60 border border-wcsNavy-200/80 dark:border-slate-700/70 p-4 space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                      <h3 class="text-xs font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                        Events vorhanden, 0 Socials
                      </h3>
                      <span class="text-xs font-bold text-wcsNavy-600 dark:text-slate-400">
                        {stats.euCountriesWithoutSocials.length}
                      </span>
                    </div>
                    {stats.euCountriesWithoutSocials.length === 0 ? (
                      <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                        Alle abgedeckten EU-Länder haben mindestens ein Social.
                      </p>
                    ) : (
                      <div class="flex flex-wrap gap-1.5">
                        {stats.euCountriesWithoutSocials.map((c) => (
                          <button
                            key={c.countryCode}
                            type="button"
                            onClick={() => focusCountryFromRadar(c.countryCode)}
                            class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-rose-200 dark:border-rose-800/60 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
                          >
                            {c.flag} {c.countryName} ({c.total})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Spalte B: Wenige Socials (1–2) */}
                  <div class="rounded-xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/60 border border-wcsNavy-200/80 dark:border-slate-700/70 p-4 space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                      <h3 class="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        Wenige Socials (1–2)
                      </h3>
                      <span class="text-xs font-bold text-wcsNavy-600 dark:text-slate-400">
                        {stats.euCountriesLowSocials.length}
                      </span>
                    </div>
                    {stats.euCountriesLowSocials.length === 0 ? (
                      <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                        Keine Länder in diesem Bereich.
                      </p>
                    ) : (
                      <div class="flex flex-wrap gap-1.5">
                        {stats.euCountriesLowSocials.map((c) => (
                          <button
                            key={c.countryCode}
                            type="button"
                            onClick={() => focusCountryFromRadar(c.countryCode)}
                            class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-amber-200 dark:border-amber-800/60 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
                          >
                            {c.flag} {c.countryName} ({c.socialsTotal})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Spalte C: Noch 0 Events in Europa */}
                  <div class="rounded-xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/60 border border-wcsNavy-200/80 dark:border-slate-700/70 p-4 space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                      <h3 class="text-xs font-extrabold uppercase tracking-wider text-wcsNavy-700 dark:text-slate-300">
                        Noch 0 Events in Europa
                      </h3>
                      <span class="text-xs font-bold text-wcsNavy-600 dark:text-slate-400">
                        {stats.missingEuCountries.length}
                      </span>
                    </div>
                    {stats.missingEuCountries.length === 0 ? (
                      <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                        Alle beobachteten europäischen Länder sind abgedeckt.
                      </p>
                    ) : (
                      <div class="flex flex-wrap gap-1.5">
                        {stats.missingEuCountries.map((c) => {
                          const isSelected = selectedMissingCountryCode === c.countryCode;
                          return (
                            <button
                              key={c.countryCode}
                              type="button"
                              onClick={() =>
                                setSelectedMissingCountryCode((prev) =>
                                  prev === c.countryCode ? null : c.countryCode,
                                )
                              }
                              aria-pressed={isSelected}
                              class={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                                isSelected
                                  ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                                  : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500'
                              }`}
                            >
                              {c.flag} {c.countryName}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {selectedMissingCountryCode && (() => {
                  const missing = stats.missingEuCountries.find(
                    (c) => c.countryCode === selectedMissingCountryCode,
                  );
                  if (!missing) return null;
                  const rec = missing.seedingRecommendation;
                  return (
                    <div
                      id={`stats-missing-rec-${missing.countryCode}`}
                      class="rounded-xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 border border-wcsNavy-200 dark:border-slate-700 p-4 space-y-2.5"
                    >
                      <div class="flex items-start justify-between gap-3">
                        <div class="text-xs font-extrabold text-wcsNavy-900 dark:text-white">
                          Seeding-Empfehlung: {missing.flag} {missing.countryName} (0 Events)
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedMissingCountryCode(null)}
                          class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-500"
                        >
                          Schließen
                        </button>
                      </div>
                      <p class="text-xs text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                        <strong class="text-wcsNavy-900 dark:text-white">Warum empfohlen:</strong>{' '}
                        {rec.reason}
                      </p>
                      <div class="space-y-1.5">
                        <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                          Vorgeschlagene Maßnahmen (IDs direkt im Antigravity-Chat nutzbar)
                        </div>
                        {renderSeedingActionList(rec.actions)}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 4. Interaktive Länder- & Städte-Tabelle */}
              <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 space-y-4">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 class="text-base font-extrabold text-wcsNavy-900 dark:text-white">
                      Länder- &amp; Städte-Abdeckung
                    </h2>
                    <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                      Zeile anklicken für Städte-Drilldown sowie Begründung &amp; konkrete Maßnahmen bei Seeding-Kandidaten.
                    </p>
                  </div>

                  <div class="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: 'all', label: 'Alle' },
                        { id: 'dach', label: 'DACH' },
                        { id: 'eu', label: 'Europa' },
                        { id: 'global', label: 'Global' },
                        { id: 'seeding', label: 'Seeding-Kandidaten' },
                      ] as const
                    ).map((tab) => {
                      const active = scopeFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setScopeFilter(tab.id)}
                          class={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                            active
                              ? 'bg-wcsPink-500 text-white'
                              : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-200/70 dark:hover:bg-slate-800'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}

                    <input
                      type="search"
                      value={searchQuery}
                      onInput={(e) => setSearchQuery((e.target as HTMLInputElement).value)}
                      placeholder="Land oder Stadt suchen…"
                      aria-label="Land oder Stadt suchen"
                      class="px-3 py-1.5 rounded-xl text-xs bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 placeholder:text-wcsNavy-500 dark:placeholder:text-slate-500 focus:outline-none focus:border-wcsPink-500 w-44 sm:w-52"
                    />
                  </div>
                </div>

                <div class="overflow-x-auto -mx-5 px-5">
                  <table id="stats-countries-table" class="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr class="border-b border-wcsNavy-200 dark:border-slate-700 text-[11px] uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                        <th class="py-2.5 pr-3 font-bold">
                          <button type="button" onClick={() => toggleSort('countryName')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                            Land{renderSortIndicator('countryName')}
                          </button>
                        </th>
                        <th class="py-2.5 px-2 text-right font-bold">
                          <button type="button" onClick={() => toggleSort('citiesCount')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                            Städte{renderSortIndicator('citiesCount')}
                          </button>
                        </th>
                        <th class="py-2.5 px-2 text-right font-bold">
                          <button type="button" onClick={() => toggleSort('socialsTotal')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                            Socials{renderSortIndicator('socialsTotal')}
                          </button>
                        </th>
                        <th class="py-2.5 px-2 text-right font-bold">
                          <button type="button" onClick={() => toggleSort('kurse')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                            Kurse{renderSortIndicator('kurse')}
                          </button>
                        </th>
                        <th class="py-2.5 px-2 text-right font-bold">
                          <button type="button" onClick={() => toggleSort('workshops')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                            Workshops{renderSortIndicator('workshops')}
                          </button>
                        </th>
                        <th class="py-2.5 px-2 text-right font-bold">
                          <button type="button" onClick={() => toggleSort('proEvents')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                            Pro{renderSortIndicator('proEvents')}
                          </button>
                        </th>
                        <th class="py-2.5 px-2 text-right font-bold">
                          <button type="button" onClick={() => toggleSort('wsdcEvents')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                            WSDC{renderSortIndicator('wsdcEvents')}
                          </button>
                        </th>
                        <th class="py-2.5 pl-2 text-right font-bold">
                          <button type="button" onClick={() => toggleSort('total')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                            Gesamt{renderSortIndicator('total')}
                          </button>
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-800">
                      {filteredCountries.length === 0 ? (
                        <tr>
                          <td colSpan={8} class="py-6 text-center text-xs text-wcsNavy-500 dark:text-slate-400">
                            Keine passenden Länder für diesen Filter gefunden.
                          </td>
                        </tr>
                      ) : (
                        filteredCountries.map((country) => {
                          const isExpanded = Boolean(expandedCountries[country.countryCode]);
                          const badge = getSeedingBadge(country);
                          return (
                            <>
                              <tr
                                key={country.countryCode}
                                id={`stats-country-${country.countryCode}`}
                                onClick={() => toggleCountryExpanded(country.countryCode)}
                                class="cursor-pointer hover:bg-wcsNavy-100/80 dark:hover:bg-wcsNavy-900/60 transition-colors"
                              >
                                <td class="py-2.5 pr-3">
                                  <div class="flex items-center gap-2">
                                    <span class="text-xs text-wcsNavy-400 dark:text-slate-500 w-3 inline-block">
                                      {isExpanded ? '▾' : '▸'}
                                    </span>
                                    <span>{country.flag}</span>
                                    <span class="font-bold text-wcsNavy-900 dark:text-white">
                                      {country.countryName}
                                    </span>
                                    <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                                      {country.countryCode}
                                    </span>
                                    {badge && (
                                      <span class={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${badge.cls}`}>
                                        {badge.label}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td class="py-2.5 px-2 text-right font-medium text-wcsNavy-700 dark:text-slate-300">
                                  {country.citiesCount}
                                </td>
                                <td class="py-2.5 px-2 text-right font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                                  {country.socialsTotal}
                                  {country.openWorkshopParties > 0 && (
                                    <span
                                      class="text-[10px] text-wcsNavy-500 dark:text-slate-400 ml-1"
                                      title={`${country.socials} reine Partys + ${country.openWorkshopParties} offene Workshop-Partys`}
                                    >
                                      (+{country.openWorkshopParties})
                                    </span>
                                  )}
                                </td>
                                <td class="py-2.5 px-2 text-right text-sky-700 dark:text-sky-300 font-medium">
                                  {country.kurse}
                                </td>
                                <td class="py-2.5 px-2 text-right text-amber-700 dark:text-amber-300 font-medium">
                                  {country.workshops}
                                </td>
                                <td class="py-2.5 px-2 text-right text-teal-700 dark:text-teal-300 font-semibold">
                                  {country.proEvents}
                                </td>
                                <td class="py-2.5 px-2 text-right text-violet-700 dark:text-violet-300 font-semibold">
                                  {country.wsdcEvents}
                                </td>
                                <td class="py-2.5 pl-2 text-right font-extrabold text-wcsNavy-900 dark:text-white">
                                  {country.total}
                                </td>
                              </tr>

                              {isExpanded && (
                                <tr key={`${country.countryCode}-cities`} class="bg-wcsNavy-100/60 dark:bg-wcsNavy-900/50">
                                  <td colSpan={8} class="px-4 py-3.5">
                                    <div class="space-y-3">
                                      {country.seedingRecommendation && (
                                        <div
                                          data-seeding-recommendation={country.countryCode}
                                          class={`rounded-xl p-3.5 space-y-2 border ${
                                            country.seedingHint === 'wsdc-no-socials'
                                              ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60'
                                              : 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/60'
                                          }`}
                                        >
                                          <div class="flex flex-wrap items-center justify-between gap-2">
                                            <span
                                              class={`text-[11px] font-extrabold uppercase tracking-wider ${
                                                country.seedingHint === 'wsdc-no-socials'
                                                  ? 'text-rose-800 dark:text-rose-200'
                                                  : 'text-amber-800 dark:text-amber-200'
                                              }`}
                                            >
                                              Warum Seeding-Kandidat?
                                            </span>
                                            {country.seedingRecommendation.clusterPrompt && (
                                              <span class="text-[11px] font-mono text-wcsNavy-600 dark:text-slate-400">
                                                {country.seedingRecommendation.clusterPrompt}
                                              </span>
                                            )}
                                          </div>
                                          <p class="text-xs text-wcsNavy-800 dark:text-slate-200 leading-relaxed">
                                            {country.seedingRecommendation.reason}
                                          </p>
                                          <div class="space-y-1.5 pt-0.5">
                                            <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-600 dark:text-slate-400">
                                              Vorgeschlagene Maßnahmen (IDs direkt im Antigravity-Chat nutzbar)
                                            </div>
                                            {renderSeedingActionList(country.seedingRecommendation.actions)}
                                          </div>
                                        </div>
                                      )}

                                      <div class="space-y-2">
                                        <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                                          Städte in {country.countryName} ({country.citiesCount})
                                        </div>
                                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                        {country.cities.map((city) => (
                                          <div
                                            key={`${country.countryCode}-${city.cityKey}`}
                                            class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200/80 dark:border-slate-700/70 px-3 py-2 flex items-center justify-between gap-2"
                                          >
                                            <div class="min-w-0">
                                              <div class="text-xs font-bold text-wcsNavy-900 dark:text-white truncate">
                                                {city.cityName}
                                                {city.distanceKm !== null && (
                                                  <span class="ml-1.5 text-[11px] font-normal text-wcsNavy-500 dark:text-slate-400">
                                                    {formatRadiusKm(city.distanceKm)}
                                                  </span>
                                                )}
                                              </div>
                                              <div class="text-[11px] text-wcsNavy-600 dark:text-slate-400 truncate">
                                                {[
                                                  city.socialsTotal > 0 ? `${city.socialsTotal} Socials` : null,
                                                  city.kurse > 0 ? `${city.kurse} Kurse` : null,
                                                  city.workshops > 0 ? `${city.workshops} WS` : null,
                                                  city.proEvents > 0 ? `${city.proEvents} Pro` : null,
                                                  city.wsdcEvents > 0 ? `${city.wsdcEvents} WSDC` : null,
                                                  city.festivals > 0 ? `${city.festivals} Fest.` : null,
                                                  city.sonstiges > 0 ? `${city.sonstiges} Sonst.` : null,
                                                ]
                                                  .filter(Boolean)
                                                  .join(' · ')}
                                              </div>
                                            </div>
                                            <span class="px-2 py-0.5 rounded-lg text-xs font-extrabold bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-200 shrink-0">
                                              {city.total}
                                            </span>
                                          </div>
                                        ))}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 5. Datenqualität */}
              <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 space-y-3">
                <h2 class="text-base font-extrabold text-wcsNavy-900 dark:text-white">
                  Datenqualität &amp; Pflege-Hinweise
                </h2>
                <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    { label: 'Ohne Koordinaten', value: stats.quality.missingCoords, warn: stats.quality.missingCoords > 0 },
                    { label: 'City-Fallback-Koords', value: stats.quality.cityFallbackCoords, warn: false },
                    { label: 'Ohne Beschreibung', value: stats.quality.missingDescription, warn: stats.quality.missingDescription > 0 },
                    { label: 'Ohne Link', value: stats.quality.missingLinks, warn: stats.quality.missingLinks > 0 },
                    { label: 'Status „manuell“', value: stats.quality.manualStatus, warn: false },
                  ].map((q) => (
                    <div
                      key={q.label}
                      class="rounded-xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/60 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3"
                    >
                      <div class="text-[11px] font-semibold text-wcsNavy-600 dark:text-slate-400">
                        {q.label}
                      </div>
                      <div
                        class={`text-xl font-extrabold mt-0.5 ${
                          q.warn
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-wcsNavy-900 dark:text-white'
                        }`}
                      >
                        {q.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedActions.length > 0 && (
                <div
                  id="stats-batch-bar"
                  role="region"
                  aria-label="Sammel-Auswahl für Seeding-Maßnahmen"
                  class="sticky bottom-3 z-30 rounded-2xl bg-wcsNavy-900 dark:bg-wcsNavy-950 text-white border border-wcsPink-500/50 shadow-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div class="min-w-0 space-y-0.5">
                    <div class="text-xs font-extrabold text-wcsPink-300">
                      {selectedActions.length} {selectedActions.length === 1 ? 'Maßnahme' : 'Maßnahmen'} ausgewählt
                    </div>
                    <div class="text-xs font-mono text-slate-200 truncate">
                      {selectedActions.map((a) => a.id).join(', ')}
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      id="stats-batch-copy-ids"
                      onClick={() =>
                        copyWithFeedback('batch-ids', formatSeedingActionIdsPrompt(selectedActions))
                      }
                      class="px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsNavy-800 hover:bg-wcsNavy-700 border border-slate-600 text-slate-100 transition-colors"
                    >
                      {copiedActionKey === 'batch-ids' ? 'IDs kopiert' : 'IDs kopieren'}
                    </button>
                    <button
                      type="button"
                      id="stats-batch-copy-prompt"
                      onClick={() => copyWithFeedback('batch-prompt', batchPrompt)}
                      class="px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsNavy-800 hover:bg-wcsNavy-700 border border-slate-600 text-slate-100 transition-colors"
                    >
                      {copiedActionKey === 'batch-prompt'
                        ? 'Sammel-Prompt kopiert'
                        : 'Sammel-Prompt kopieren'}
                    </button>
                    <a
                      id="stats-batch-deeplink"
                      href={batchDeepLink}
                      class="px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
                    >
                      In Antigravity öffnen ↗
                    </a>
                    <button
                      type="button"
                      id="stats-batch-clear"
                      onClick={() => setSelectedActionIds([])}
                      class="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                    >
                      Leeren
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <Footer isSubpage />

      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
