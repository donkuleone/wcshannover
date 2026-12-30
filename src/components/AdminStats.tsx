import { useEffect, useMemo, useState } from 'preact/hooks';
import { StatsTimelineChart } from './StatsTimelineChart.tsx';
import { AdminCoverageMap } from './AdminCoverageMap.tsx';
import { ta } from '../lib/adminI18n.ts';
import {
  ALL_MONITORED_COUNTRIES,
  computeCountryEventStats,
  getCrawlerSourcesForCountry,
  type CoverageRadarType,
} from '../lib/coverageScope.ts';
import {
  buildEventsFallbackUpdateMap,
  computeCountryFreshness,
  computeIdleCrawlerHints,
  extractLastRunBySource,
  freshnessSortRank,
  type CountryActivityRow,
  type CountryFreshnessLevel,
  type CountryFreshnessSummary,
} from '../lib/countryFreshness.ts';
import { fetchD1Health, type D1HealthStatus } from '../lib/d1Client.ts';
import type { EventMissingFilter } from '../lib/d1.ts';
import { formatRadiusKm, getContinentLabel, resolveContinentCode, type ContinentCode } from '../lib/geo.ts';
import { getBcp47Locale, getCurrentLocale } from '../lib/i18n.ts';
import { aggregatePros, type ProProfilesPayload } from '../lib/pros.ts';
import type { OverdueEntry, SourceRanking } from '../lib/runAnalytics.ts';
import { getCountryFlag, getCountryNameDe } from '../lib/timeline.ts';
import type { TargetLocaleCode } from '../lib/localeScope.ts';
import type { EventTranslationFields, TranslationsPayload } from '../lib/translations.ts';
import type { AdminTab } from './AdminNav.tsx';
import {
  TARGET_TRANSLATION_LOCALES,
  buildAntigravityDeepLink,
  buildBatchSeedingPrompt,
  buildEnrichmentLeverPrompt,
  computeDatasetStats,
  computeEnrichmentSummary,
  formatSeedingActionIdsPrompt,
  formatStatsPlainTextReport,
  type CountryStats,
  type EnrichmentLeverId,
  type SeedingAction,
} from '../lib/stats.ts';
import {
  buildStatsHistorySnapshot,
  computeStatsDelta,
  formatSignedDelta,
  upsertStatsHistorySnapshot,
  type StatsHistoryPayload,
} from '../lib/statsHistory.ts';
import type { EventsPayload } from '../lib/types.ts';

type ScopeFilter = 'all' | 'dach' | ContinentCode | 'seeding' | 'stale';
type SortField = 'total' | 'citiesCount' | 'socialsTotal' | 'kurse' | 'workshops' | 'proEvents' | 'wsdcEvents' | 'countryName' | 'freshness';

function formatHoursAge(hours: number | null): string {
  if (hours === null) return ta('noch nie');
  if (hours < 24) return ta('heute');
  return ta('vor {days} T', { days: Math.round(hours / 24) });
}

function formatDaysAge(days: number | null): string {
  if (days === null) return '—';
  if (days === 0) return ta('heute');
  return ta('vor {days} T', { days });
}

function formatIntervalLabel(hours: number): string {
  if (hours < 48) return ta('{h} h', { h: hours });
  return ta('{d} T', { d: Math.round(hours / 24) });
}

function getFreshnessDotClass(level: CountryFreshnessLevel): string {
  switch (level) {
    case 'overdue':
      return 'bg-rose-500';
    case 'stale':
      return 'bg-orange-500';
    case 'seed-only':
      return 'bg-amber-500';
    case 'ok':
      return 'bg-emerald-500';
    case 'unmonitored':
      return 'bg-slate-400';
  }
}

function formatTimestamp(iso: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString(getBcp47Locale(getCurrentLocale()), {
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
      label: ta('0 Socials'),
      cls: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200 border border-rose-200 dark:border-rose-800/70',
    };
  }
  if (country.seedingHint === 'low-socials') {
    return {
      label: ta('Ausbau-Tipp'),
      cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 border border-amber-200 dark:border-amber-800/70',
    };
  }
  return null;
}

type FetchJson = <T>(url: string, init?: RequestInit, timeoutMs?: number) => Promise<T>;

interface AdminStatsAnalyticsSlice {
  generatedAt?: string;
  days?: number;
  quality?: { noinfo?: number };
  snapshots?: { data?: { byCountry?: Record<string, number> } }[];
  overdue?: OverdueEntry[];
  ranking?: SourceRanking[];
  lastRunBySource?: Record<string, string>;
  countryActivity?: Record<string, CountryActivityRow>;
}

export interface AdminEventsFilter {
  missing?: EventMissingFilter;
  wsdc?: boolean;
  pro?: boolean;
  kategorie?: string;
  countries?: string[];
  label?: string;
}

export interface AdminStatsProps {
  section?: 'inventory' | 'seeding';
  fetchJson?: FetchJson;
  onOpenEventsFilter?: (filter: AdminEventsFilter) => void;
  onNavigateTab?: (tab: AdminTab) => void;
}

export function AdminStats({
  section = 'inventory',
  fetchJson,
  onOpenEventsFilter,
  onNavigateTab,
}: AdminStatsProps) {
  const isInventory = section === 'inventory';
  const [payload, setPayload] = useState<EventsPayload | null>(null);
  const [historyPayload, setHistoryPayload] = useState<StatsHistoryPayload | null>(null);
  const [proProfilesPayload, setProProfilesPayload] = useState<ProProfilesPayload | null>(null);
  const [translationsByLang, setTranslationsByLang] = useState<
    Partial<Record<TargetLocaleCode, Record<string, EventTranslationFields>>>
  >({});
  const [analyticsSlice, setAnalyticsSlice] = useState<AdminStatsAnalyticsSlice | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [d1Health, setD1Health] = useState<D1HealthStatus | null>(null);

  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [inventoryContinent, setInventoryContinent] = useState<'all' | ContinentCode>('all');
  const [matrixMode, setMatrixMode] = useState<'abs' | 'pct'>('abs');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('total');
  const [sortDesc, setSortDesc] = useState(true);
  const [expandedCountries, setExpandedCountries] = useState<Record<string, boolean>>({});
  const [selectedMissingCountryCode, setSelectedMissingCountryCode] = useState<string | null>(null);
  const [selectedActionIds, setSelectedActionIds] = useState<string[]>([]);
  const [copiedActionKey, setCopiedActionKey] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  const locale = getCurrentLocale();
  const bcp47 = getBcp47Locale(locale);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const eventsPromise = Promise.all([
      fetch('/data/events.json').then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<EventsPayload>;
      }),
      fetch('/data/courses.json')
        .then((res) => (res.ok ? (res.json() as Promise<EventsPayload>) : null))
        .catch(() => null),
    ]).then(([eventsData, coursesData]) => {
      if (!coursesData || !Array.isArray(coursesData.events) || coursesData.events.length === 0) {
        return eventsData;
      }
      const seenIds = new Set(eventsData.events.map((ev) => ev.id));
      const merged = [
        ...eventsData.events,
        ...coursesData.events.filter((ev) => !seenIds.has(ev.id)),
      ];
      return {
        ...eventsData,
        count: merged.length,
        regionalCount: merged.filter((ev) => !ev.wsdc).length,
        wsdcCount: merged.filter((ev) => ev.wsdc).length,
        proCount: merged.filter((ev) => !ev.wsdc && ev.pro).length,
        events: merged,
      };
    });

    const historyPromise = isInventory
      ? fetch('/data/stats-history.json')
          .then((res) => (res.ok ? (res.json() as Promise<StatsHistoryPayload>) : null))
          .catch(() => null)
      : Promise.resolve(null);

    const proProfilesPromise = isInventory
      ? fetch('/data/pro-profiles.json')
          .then((res) => (res.ok ? (res.json() as Promise<ProProfilesPayload>) : null))
          .catch(() => null)
      : Promise.resolve(null);

    const translationsPromise = isInventory
      ? Promise.all(
          TARGET_TRANSLATION_LOCALES.map(async (lang) => {
            const [evTr, courseTr] = await Promise.all([
              fetch(`/data/translations-${lang}.json`)
                .then((res) => (res.ok ? (res.json() as Promise<TranslationsPayload>) : null))
                .catch(() => null),
              fetch(`/data/courses-translations-${lang}.json`)
                .then((res) => (res.ok ? (res.json() as Promise<TranslationsPayload>) : null))
                .catch(() => null),
            ]);
            const merged: Record<string, EventTranslationFields> = {
              ...(evTr?.translations ?? {}),
              ...(courseTr?.translations ?? {}),
            };
            return [lang, merged] as const;
          }),
        ).then((entries) => {
          const map: Partial<Record<TargetLocaleCode, Record<string, EventTranslationFields>>> = {};
          for (const [lang, merged] of entries) {
            map[lang] = merged;
          }
          return map;
        })
      : Promise.resolve({});

    Promise.all([eventsPromise, historyPromise, proProfilesPromise, translationsPromise])
      .then(([data, history, proProfiles, trByLang]) => {
        if (!active) return;
        setPayload(data);
        setHistoryPayload(history);
        setProProfilesPayload(proProfiles);
        setTranslationsByLang(trByLang);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : ta('Unbekannter Fehler'));
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isInventory]);

  useEffect(() => {
    if (!isInventory) return;
    let active = true;
    fetchD1Health().then((status) => {
      if (active && status) setD1Health(status);
    });
    return () => {
      active = false;
    };
  }, [isInventory]);

  useEffect(() => {
    if (!fetchJson) return;
    let active = true;
    const days = isInventory ? 30 : 90;
    fetchJson<AdminStatsAnalyticsSlice>(`/api/admin/analytics?days=${days}`)
      .then((res) => {
        if (active && res) setAnalyticsSlice(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [fetchJson, isInventory]);

  const stats = useMemo(() => {
    if (!payload) return null;
    return computeDatasetStats(payload.events ?? [], {
      generatedAt: payload.generatedAt,
      todayIso: payload.todayIso,
    });
  }, [payload]);

  const countryDeltaByCode = useMemo(() => {
    const snaps = analyticsSlice?.snapshots ?? [];
    if (snaps.length < 2) return {} as Record<string, number>;
    const first = snaps[0]?.data?.byCountry ?? {};
    const last = snaps[snaps.length - 1]?.data?.byCountry ?? {};
    const deltas: Record<string, number> = {};
    for (const [cc, n] of Object.entries(last)) {
      const diff = n - (first[cc] ?? 0);
      if (diff !== 0) deltas[cc.toUpperCase()] = diff;
    }
    return deltas;
  }, [analyticsSlice]);

  const freshnessData = useMemo(() => {
    const { lastRunBySource, hasRunAnalytics } = extractLastRunBySource(analyticsSlice);
    const rankingBySource = new Map<string, SourceRanking>();
    for (const row of analyticsSlice?.ranking ?? []) {
      rankingBySource.set(row.source, row);
    }
    const events = payload?.events ?? [];
    const eventsFallbackByCountry = buildEventsFallbackUpdateMap(events);
    const eventStatsByCountry = computeCountryEventStats(events);
    const parsedNow = analyticsSlice?.generatedAt ? new Date(analyticsSlice.generatedAt) : new Date();
    const now = Number.isNaN(parsedNow.getTime()) ? new Date() : parsedNow;
    const countryActivity = analyticsSlice?.countryActivity ?? {};

    const getCountryFreshness = (
      iso: string,
      radar: CoverageRadarType | 'all',
      eventCountForRadar: number,
    ): CountryFreshnessSummary => {
      const code = String(iso || '').trim().toUpperCase();
      const norm = code === 'UK' ? 'GB' : code;
      return computeCountryFreshness({
        isoCode: norm,
        radar,
        eventCountForRadar,
        now,
        hasRunAnalytics,
        lastRunBySource,
        rankingBySource,
        countryActivity: countryActivity[norm] ?? null,
        eventsFallbackDate: eventsFallbackByCountry.get(norm) ?? null,
      });
    };

    const byCountryAll: Record<string, CountryFreshnessSummary> = {};
    const evalCodes = new Set<string>();
    for (const cc of ALL_MONITORED_COUNTRIES) evalCodes.add(cc);
    for (const c of stats?.countries ?? []) evalCodes.add(c.countryCode);

    const overdueCountries: Array<{ countryCode: string; countryName: string; flag: string; summary: CountryFreshnessSummary }> = [];
    const staleCountries: Array<{ countryCode: string; countryName: string; flag: string; summary: CountryFreshnessSummary }> = [];
    const seedOnlyCountries: Array<{ countryCode: string; countryName: string; flag: string; summary: CountryFreshnessSummary }> = [];
    const okCountries: Array<{ countryCode: string; countryName: string; flag: string; summary: CountryFreshnessSummary }> = [];

    for (const cc of evalCodes) {
      const st = eventStatsByCountry.get(cc);
      const count = st
        ? st.wsdc + st.pro + st.social + st.workshop + (st.course ?? 0) + (st.other ?? 0)
        : 0;
      const summary = getCountryFreshness(cc, 'all', count);
      byCountryAll[cc] = summary;
      if (!ALL_MONITORED_COUNTRIES.has(cc)) continue;
      const item = {
        countryCode: cc,
        countryName: getCountryNameDe(cc),
        flag: getCountryFlag(cc),
        summary,
      };
      if (summary.level === 'overdue') overdueCountries.push(item);
      else if (summary.level === 'stale') staleCountries.push(item);
      else if (summary.level === 'seed-only') seedOnlyCountries.push(item);
      else if (summary.level === 'ok') okCountries.push(item);
    }

    overdueCountries.sort((a, b) => a.countryName.localeCompare(b.countryName, 'de'));
    staleCountries.sort(
      (a, b) =>
        (b.summary.daysSinceDataUpdate ?? 0) - (a.summary.daysSinceDataUpdate ?? 0) ||
        a.countryName.localeCompare(b.countryName, 'de'),
    );
    seedOnlyCountries.sort((a, b) => a.countryName.localeCompare(b.countryName, 'de'));
    okCountries.sort((a, b) => a.countryName.localeCompare(b.countryName, 'de'));

    const idleSources = computeIdleCrawlerHints(analyticsSlice?.ranking ?? []);

    const getDrilldownSources = (cc: string) => {
      const allSummary = byCountryAll[cc];
      const base = allSummary ? [...allSummary.activeSources, ...allSummary.seedOnlySources] : [];
      const wsdcSpecs = getCrawlerSourcesForCountry(cc, 'wsdc');
      const seen = new Set(base.map((s) => `${s.source}:${s.radar}`));
      const extra = wsdcSpecs
        .filter((spec) => !seen.has(`${spec.source}:${spec.radar}`))
        .map((spec) => {
          const lastRunAt = lastRunBySource[spec.source] || null;
          const runMs = lastRunAt ? Date.parse(lastRunAt) : NaN;
          const hoursSinceRun = Number.isFinite(runMs)
            ? Math.max(0, Math.round((now.getTime() - runMs) / 3_600_000))
            : null;
          const ranking = rankingBySource.get(spec.source) ?? null;
          return {
            source: spec.source,
            radar: spec.radar,
            promptFile: spec.promptFile,
            scheduleStatus: spec.scheduleStatus,
            expectedRunHours: spec.expectedRunHours,
            effectiveCountryHours: spec.expectedRunHours * Math.max(1, spec.rotationSlots),
            lastRunAt,
            hoursSinceRun,
            overdue:
              spec.scheduleStatus === 'active' && hasRunAnalytics
                ? hoursSinceRun === null || hoursSinceRun > spec.expectedRunHours
                : false,
            runs: ranking ? ranking.runs : null,
            emptyRate: ranking ? ranking.emptyRate : null,
            avgChanges: ranking ? ranking.avgChanges : null,
          };
        });
      return [...base, ...extra];
    };

    return {
      hasRunAnalytics,
      getCountryFreshness,
      byCountryAll,
      overdueCountries,
      staleCountries,
      seedOnlyCountries,
      okCountries,
      idleSources,
      getDrilldownSources,
    };
  }, [analyticsSlice, payload, stats]);

  const { historySnapshots, delta7d } = useMemo(() => {
    if (!stats || !isInventory) {
      return { historySnapshots: [], delta7d: null };
    }
    const currentSnap = buildStatsHistorySnapshot(stats);
    const { payload: merged } = upsertStatsHistorySnapshot(historyPayload, currentSnap);
    return {
      historySnapshots: merged.snapshots,
      delta7d: computeStatsDelta(merged.snapshots, currentSnap, 7),
    };
  }, [stats, historyPayload, isInventory]);

  const inventoryQualityData = useMemo(() => {
    if (!isInventory || !payload) return null;
    const events = payload.events || [];
    const enrichment = computeEnrichmentSummary(events, translationsByLang);
    const pros = aggregatePros(events, { todayIso: payload.todayIso });
    const curatedMap = proProfilesPayload?.profiles || {};
    const curatedCount = pros.filter((p) => Boolean(curatedMap[p.slug])).length;
    const withDivisionCount = pros.filter((p) => Boolean(curatedMap[p.slug]?.wsdcDivision)).length;
    return {
      enrichment,
      prosTotal: pros.length,
      curatedCount,
      withDivisionCount,
    };
  }, [isInventory, payload, translationsByLang, proProfilesPayload]);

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
      if (
        (scopeFilter === 'eu' ||
          scopeFilter === 'na' ||
          scopeFilter === 'sa' ||
          scopeFilter === 'as' ||
          scopeFilter === 'oc' ||
          scopeFilter === 'af') &&
        resolveContinentCode(c.countryCode) !== scopeFilter
      ) {
        return false;
      }
      if (scopeFilter === 'seeding' && c.seedingHint === 'well-covered') return false;
      if (scopeFilter === 'stale') {
        const level = freshnessData.byCountryAll[c.countryCode]?.level;
        if (level !== 'overdue' && level !== 'stale' && level !== 'seed-only') return false;
      }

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
      } else if (sortField === 'freshness') {
        cmp =
          freshnessSortRank(freshnessData.byCountryAll[a.countryCode]) -
          freshnessSortRank(freshnessData.byCountryAll[b.countryCode]);
      } else {
        cmp = a[sortField] - b[sortField];
      }
      if (cmp === 0) {
        cmp = a.countryName.localeCompare(b.countryName, 'de');
        return cmp;
      }
      return sortDesc ? -cmp : cmp;
    });
  }, [stats, scopeFilter, searchQuery, sortField, sortDesc, freshnessData]);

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
                  aria-label={ta('Maßnahme {id} für Sammel-Prompt auswählen', { id: action.id })}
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
                  {isCopied ? ta('Kopiert') : ta('Prompt kopieren')}
                </button>
                <a
                  href={action.deepLink}
                  data-deeplink-action={action.id}
                  class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
                >
                  {ta('In Antigravity öffnen ↗')}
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
    <section class="space-y-6" data-admin-stats-section={section}>
      <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div class="space-y-1.5">
          <h2 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
            {isInventory ? ta('Datenbestand & Qualität') : ta('Seeding & geografische Abdeckung')}
          </h2>
          <p class="text-xs text-wcsNavy-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            {isInventory ? (
              <>
                {ta('Tagesaktuelle Bestandsübersicht aus')}{' '}
                <code class="text-[11px] px-1 py-0.5 rounded bg-wcsNavy-200/70 dark:bg-slate-800">events.json</code>{' '}
                {ta('nach Kontinenten, Kategorien, Pro-Abdeckung, Übersetzungen und Datenqualität.')}
              </>
            ) : (
              ta('Crawler-Abdeckung, weiße Flecken in Europa und konkrete Seeding-Maßnahmen nach Ländern und Städten.')
            )}
          </p>
          {stats && (
            <div class="flex flex-wrap items-center gap-2 text-xs text-wcsNavy-600 dark:text-slate-400">
              <span>
                {ta('Datenstand:')}{' '}
                <strong class="text-wcsNavy-800 dark:text-slate-200">{formatTimestamp(stats.generatedAt)}</strong>
              </span>
              {isInventory && d1Health && (
                <a
                  href="/?source=d1"
                  class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/20 transition-colors"
                  title={ta('Live-Ansicht über Cloudflare D1 API (?source=d1) testen')}
                >
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  {ta('Cloudflare D1 Live · {count} Events', { count: d1Health.eventCount })}
                  {d1Health.lastSyncAt
                    ? ta(' · Sync {time}', { time: formatTimestamp(d1Health.lastSyncAt) })
                    : ''}
                </a>
              )}
            </div>
          )}
        </div>

        {isInventory && (
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="stats-copy-report-btn"
              disabled={!stats}
              onClick={handleCopyPlainTextReport}
              class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors disabled:opacity-50"
            >
              {copiedReport ? ta('Klartext-Bericht kopiert') : ta('Klartext-Bericht kopieren')}
            </button>
          </div>
        )}
      </div>

      {loading && (
        <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-300">
          {ta('Lade aktuelle Event-Daten…')}
        </div>
      )}

      {loadError && (
        <div class="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-6 text-sm text-rose-800 dark:text-rose-200">
          {ta('Daten konnten nicht geladen werden ({error}).', { error: loadError })}
        </div>
      )}

      {stats && isInventory && (
        <>
          {/* 1. Globaler Bestands-Explorer (Mockup B + 100-%-Kompositionsbalken) */}
          {(() => {
            const isAll = inventoryContinent === 'all';
            const selectedCont = isAll
              ? null
              : stats.continents.find((c) => c.continentCode === inventoryContinent) ?? null;
            const activeView = selectedCont ?? {
              ...stats.totals,
              countriesCount: stats.countryCount,
              citiesCount: stats.cityCount,
            };

            const fmtSharePct = (part: number, whole: number) => {
              if (!whole || part <= 0) return '0 %';
              const p = (part / whole) * 100;
              if (p < 0.1) return '<0,1 %';
              return `${p.toFixed(1).replace('.', ',')} %`;
            };

            const recurringPct = activeView.total > 0
              ? ((activeView.recurring / activeView.total) * 100).toFixed(1).replace('.', ',')
              : '0,0';

            const deltaBadgeClass = (value: number) =>
              value > 0
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                : value < 0
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                  : 'bg-wcsNavy-200/70 text-wcsNavy-700 dark:bg-slate-700 dark:text-slate-300';

            const compositionSegments = [
              { key: 'kurse', label: ta('Kurse'), value: activeView.kurse, color: '#0ea5e9' },
              { key: 'socials', label: ta('Partys / Socials'), value: activeView.socials, color: '#E83E8C' },
              { key: 'wsdc', label: ta('WSDC'), value: activeView.wsdcEvents, color: '#7c3aed' },
              { key: 'workshops', label: ta('Workshops'), value: activeView.workshops, color: '#f59e0b' },
              { key: 'festivals', label: ta('Festivals'), value: activeView.festivals, color: '#4f46e5' },
              { key: 'sonstiges', label: ta('Sonst.'), value: activeView.sonstiges, color: '#64748b' },
            ];

            const globalWorkshopsOther = stats.totals.workshops + stats.totals.festivals + stats.totals.sonstiges;
            const activeWorkshopsOther = activeView.workshops + activeView.festivals + activeView.sonstiges;

            const categoryCards = [
              {
                label: ta('Kurse'),
                value: activeView.kurse,
                global: stats.totals.kurse,
                color: '#0ea5e9',
                statAttr: 'kurse-count',
                delta: isAll && delta7d ? delta7d.kurse : null,
                sub: isAll
                  ? ta('regelmäßig / Block')
                  : `${fmtSharePct(activeView.kurse, activeView.total)} · ${ta('Kurse')}`,
              },
              {
                label: ta('Socials & Partys'),
                value: activeView.socialsTotal,
                global: stats.totals.socialsTotal,
                color: '#E83E8C',
                statAttr: 'socials-total',
                deltaAttr: 'socials',
                delta: isAll && delta7d ? delta7d.socialsTotal : null,
                sub: ta('{socials} Partys + {open} offen', {
                  socials: activeView.socials,
                  open: activeView.openWorkshopParties,
                }),
              },
              {
                label: ta('WSDC-Festivals'),
                value: activeView.wsdcEvents,
                global: stats.totals.wsdcEvents,
                color: '#7c3aed',
                statAttr: 'wsdc-count',
                delta: isAll && delta7d ? delta7d.wsdcEvents : null,
                sub: isAll
                  ? ta('akkreditiert weltweit')
                  : `${fmtSharePct(activeView.wsdcEvents, stats.totals.wsdcEvents)} ${ta('aller WSDC')}`,
              },
              {
                label: ta('Pro-Events'),
                value: activeView.proEvents,
                global: stats.totals.proEvents,
                color: '#0d9488',
                statAttr: 'pro-count',
                delta: isAll && delta7d ? delta7d.proEvents : null,
                sub: isAll
                  ? ta('Non-WSDC Tag')
                  : `${fmtSharePct(activeView.proEvents, stats.totals.proEvents)} ${ta('aller Pro-Events')}`,
              },
              {
                label: ta('Workshops & Fest.'),
                value: activeWorkshopsOther,
                global: globalWorkshopsOther,
                color: '#f59e0b',
                statAttr: 'workshops-other-count',
                delta: null,
                sub: `${activeView.workshops} WS · ${activeView.festivals} ${ta('Fest.')} · ${activeView.sonstiges} ${ta('Sonst.')}`,
              },
            ];

            const heatStyle = (val: number, rowTotal: number, hex: string) => {
              if (val === 0) return undefined;
              const ratio =
                matrixMode === 'abs'
                  ? Math.min(val / 900, 1) * 0.24 + 0.05
                  : Math.min(val / Math.max(rowTotal, 1), 1) * 0.3 + 0.04;
              const r = parseInt(hex.slice(1, 3), 16);
              const g = parseInt(hex.slice(3, 5), 16);
              const b = parseInt(hex.slice(5, 7), 16);
              return { backgroundColor: `rgba(${r}, ${g}, ${b}, ${ratio.toFixed(2)})` };
            };

            const cellLabel = (val: number, rowTotal: number) => {
              if (val === 0) return '0';
              if (matrixMode === 'abs') return val.toLocaleString(bcp47);
              return `${Math.round((val / Math.max(rowTotal, 1)) * 100)} %`;
            };

            const matrixCellClass = (val: number) =>
              val === 0
                ? 'py-3 px-3 text-right text-wcsNavy-400 dark:text-slate-600'
                : 'py-3 px-3 text-right font-semibold text-wcsNavy-900 dark:text-slate-100';

            return (
              <div class="space-y-4">
                <div id="stats-kpi-grid" class="space-y-4">
                  {/* Global Pulse Banner + 100-%-Kompositionsbalken + Kontinent-Filter-Pills */}
                  <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 sm:p-5 space-y-4">
                    <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <div class="flex items-baseline gap-2">
                          <span
                            class="text-3xl font-extrabold text-wcsNavy-900 dark:text-white tabular-nums"
                            data-stat="total-events"
                          >
                            {activeView.total.toLocaleString(bcp47)}
                          </span>
                          <span class="text-sm font-bold text-wcsNavy-600 dark:text-slate-400">
                            {isAll
                              ? ta('Angebote weltweit')
                              : ta('Angebote in {continent}', {
                                  continent: ta(getContinentLabel(inventoryContinent, 'de')),
                                })}
                          </span>
                        </div>
                        {isAll && delta7d ? (
                          <span
                            data-stat-delta="total"
                            title={ta('Veränderung seit {date} ({days} Tage)', {
                              date: delta7d.baselineDate,
                              days: delta7d.daysSpan,
                            })}
                            class={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${deltaBadgeClass(delta7d.total)}`}
                          >
                            {formatSignedDelta(delta7d.total)} ({delta7d.daysSpan}{ta('T')})
                          </span>
                        ) : (
                          <span class="px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums bg-wcsNavy-200/70 text-wcsNavy-700 dark:bg-slate-700 dark:text-slate-200">
                            {fmtSharePct(activeView.total, stats.totals.total)} {ta('vom Weltbestand')}
                          </span>
                        )}
                      </div>

                      <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-wcsNavy-600 dark:text-slate-400 tabular-nums">
                        {isAll && (
                          <>
                            <span>
                              <strong class="text-wcsNavy-900 dark:text-white" data-stat="continent-count">
                                {stats.continentCount}
                              </strong>{' '}
                              {ta('Kontinente')}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>
                          <strong class="text-wcsNavy-900 dark:text-white" data-stat="country-count">
                            {activeView.countriesCount}
                          </strong>{' '}
                          {activeView.countriesCount === 1 ? ta('Land') : ta('Länder')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          <strong class="text-wcsNavy-900 dark:text-white" data-stat="city-count">
                            {activeView.citiesCount}
                          </strong>{' '}
                          {activeView.citiesCount === 1 ? ta('Stadt') : ta('Städte')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {recurringPct} % {ta('wiederkehrend')}
                        </span>
                        {isAll && delta7d && (
                          <span
                            data-stat-delta="cities"
                            title={ta('Städte-Veränderung seit {date} ({days} Tage)', {
                              date: delta7d.baselineDate,
                              days: delta7d.daysSpan,
                            })}
                            class={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${deltaBadgeClass(delta7d.cities)}`}
                          >
                            {formatSignedDelta(delta7d.cities)} {ta('Städte')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Extra 1: 100-%-Kompositionsbalken */}
                    <div class="space-y-1.5">
                      <div
                        class="h-2.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-wcsNavy-200/70 dark:bg-slate-700/70"
                        role="img"
                        aria-label={ta('Kategorie-Komposition')}
                      >
                        {compositionSegments.map((seg) => {
                          if (seg.value <= 0 || activeView.total <= 0) return null;
                          const pct = (seg.value / activeView.total) * 100;
                          return (
                            <div
                              key={seg.key}
                              title={`${seg.label}: ${seg.value.toLocaleString(bcp47)} (${fmtSharePct(seg.value, activeView.total)})`}
                              class="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                              style={{ width: `${Math.max(pct, 0.8)}%`, backgroundColor: seg.color }}
                            />
                          );
                        })}
                      </div>
                      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-wcsNavy-600 dark:text-slate-400 tabular-nums">
                        {compositionSegments.map((seg) => (
                          <span key={seg.key} class="inline-flex items-center gap-1.5">
                            <span
                              class="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: seg.color }}
                              aria-hidden="true"
                            />
                            <span class={seg.value > 0 ? 'font-semibold text-wcsNavy-800 dark:text-slate-200' : 'opacity-60'}>
                              {seg.label}
                            </span>
                            <span>
                              {activeView.total > 0 ? Math.round((seg.value / activeView.total) * 100) : 0} %
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Interaktive Kontinent-Filter-Pills */}
                    <div
                      class="flex items-center gap-1.5 overflow-x-auto pb-0.5"
                      role="tablist"
                      aria-label={ta('Kontinent filtern')}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isAll}
                        data-inventory-continent-pill="all"
                        onClick={() => setInventoryContinent('all')}
                        class={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors border tabular-nums ${
                          isAll
                            ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                            : 'bg-white dark:bg-wcsNavy-900/70 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                        }`}
                      >
                        {ta('Alle Kontinente')}{' '}
                        <span class="opacity-80 ml-0.5">{stats.totals.total.toLocaleString(bcp47)}</span>
                      </button>
                      {stats.continents.map((c) => {
                        const active = inventoryContinent === c.continentCode;
                        return (
                          <button
                            key={c.continentCode}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            data-inventory-continent-pill={c.continentCode}
                            onClick={() => setInventoryContinent(c.continentCode)}
                            class={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors border tabular-nums ${
                              active
                                ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                                : 'bg-white dark:bg-wcsNavy-900/70 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                            }`}
                          >
                            {ta(getContinentLabel(c.continentCode, 'de'))}{' '}
                            <span class="opacity-80 ml-0.5">{c.total.toLocaleString(bcp47)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 5 eigenständige Kategorie-Karten */}
                  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {categoryCards.map((card) => {
                      const barPct = isAll
                        ? activeView.total > 0
                          ? (card.value / activeView.total) * 100
                          : 0
                        : card.global > 0
                          ? (card.value / card.global) * 100
                          : 0;
                      const shareGlobal = card.global > 0 ? Math.round((card.value / card.global) * 100) : 0;

                      return (
                        <div
                          key={card.statAttr}
                          class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 space-y-2"
                        >
                          <div class="flex items-center justify-between gap-2">
                            <span class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-wcsNavy-600 dark:text-slate-400 truncate">
                              <span
                                class="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: card.color }}
                                aria-hidden="true"
                              />
                              {card.label}
                            </span>
                            {isAll && card.delta !== null && delta7d ? (
                              <span
                                data-stat-delta={card.deltaAttr}
                                class={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${deltaBadgeClass(card.delta)}`}
                              >
                                {formatSignedDelta(card.delta)}
                              </span>
                            ) : !isAll ? (
                              <span class="text-[11px] font-bold tabular-nums text-wcsNavy-500 dark:text-slate-400 shrink-0">
                                {shareGlobal} %
                              </span>
                            ) : null}
                          </div>
                          <div
                            data-stat={card.statAttr}
                            class={`text-2xl font-extrabold tabular-nums ${
                              card.value === 0
                                ? 'text-wcsNavy-400 dark:text-slate-500'
                                : 'text-wcsNavy-900 dark:text-white'
                            }`}
                          >
                            {card.value.toLocaleString(bcp47)}
                          </div>
                          <div class="h-1.5 rounded-full bg-wcsNavy-200/80 dark:bg-slate-700 overflow-hidden">
                            <div
                              class="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.max(barPct, card.value > 0 ? 4 : 0)}%`,
                                backgroundColor: card.color,
                              }}
                            />
                          </div>
                          <p class="text-[11px] text-wcsNavy-600 dark:text-slate-400 tabular-nums truncate">
                            {card.sub}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Kontinent × Kategorie Heatmap-Matrix */}
                <div
                  id="stats-continent-matrix"
                  class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 overflow-hidden"
                >
                  <div class="p-4 sm:px-5 border-b border-wcsNavy-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white">
                        {ta('Kontinent × Kategorie')}
                      </h3>
                      <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                        {ta('Klick auf eine Zeile filtert die 5 Karten oben · 0 markiert globale Ausbau-Lücken')}
                      </p>
                    </div>
                    <div
                      class="inline-flex items-center gap-1 p-1 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900/70 border border-wcsNavy-200 dark:border-slate-700"
                      role="group"
                      aria-label={ta('Anzeigemodus')}
                    >
                      <button
                        type="button"
                        data-matrix-mode="abs"
                        onClick={() => setMatrixMode('abs')}
                        class={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                          matrixMode === 'abs'
                            ? 'bg-wcsPink-500 text-white'
                            : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white'
                        }`}
                      >
                        {ta('Absolut')}
                      </button>
                      <button
                        type="button"
                        data-matrix-mode="pct"
                        onClick={() => setMatrixMode('pct')}
                        class={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                          matrixMode === 'pct'
                            ? 'bg-wcsPink-500 text-white'
                            : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white'
                        }`}
                      >
                        {ta('% je Kontinent')}
                      </button>
                    </div>
                  </div>

                  <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse min-w-[680px]">
                      <thead>
                        <tr class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400 border-b border-wcsNavy-200 dark:border-slate-700/80 bg-wcsNavy-100/70 dark:bg-wcsNavy-900/50">
                          <th class="py-2.5 px-4">{ta('Kontinent')}</th>
                          <th class="py-2.5 px-3 text-right">{ta('Gesamt')}</th>
                          <th class="py-2.5 px-3 text-right">{ta('Länder / Städte')}</th>
                          <th class="py-2.5 px-3 text-right">
                            <span class="inline-flex items-center gap-1.5">
                              <span class="w-2 h-2 rounded-full" style={{ backgroundColor: '#0ea5e9' }} aria-hidden="true" />
                              {ta('Kurse')}
                            </span>
                          </th>
                          <th class="py-2.5 px-3 text-right">
                            <span class="inline-flex items-center gap-1.5">
                              <span class="w-2 h-2 rounded-full" style={{ backgroundColor: '#E83E8C' }} aria-hidden="true" />
                              {ta('Socials')}
                            </span>
                          </th>
                          <th class="py-2.5 px-3 text-right">
                            <span class="inline-flex items-center gap-1.5">
                              <span class="w-2 h-2 rounded-full" style={{ backgroundColor: '#7c3aed' }} aria-hidden="true" />
                              {ta('WSDC')}
                            </span>
                          </th>
                          <th class="py-2.5 px-3 text-right">
                            <span class="inline-flex items-center gap-1.5">
                              <span class="w-2 h-2 rounded-full" style={{ backgroundColor: '#0d9488' }} aria-hidden="true" />
                              {ta('Pro')}*
                            </span>
                          </th>
                          <th class="py-2.5 px-3 text-right">
                            <span class="inline-flex items-center gap-1.5">
                              <span class="w-2 h-2 rounded-full" style={{ backgroundColor: '#f59e0b' }} aria-hidden="true" />
                              {ta('Workshops')}
                            </span>
                          </th>
                          <th class="py-2.5 px-4 text-right">
                            <span class="inline-flex items-center gap-1.5">
                              <span class="w-2 h-2 rounded-full" style={{ backgroundColor: '#4f46e5' }} aria-hidden="true" />
                              {ta('Fest./Sonst.')}
                            </span>
                          </th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-700/60 text-xs tabular-nums">
                        {stats.continents.map((c) => {
                          const rowActive = inventoryContinent === c.continentCode;
                          const festSonst = c.festivals + c.sonstiges;
                          return (
                            <tr
                              key={c.continentCode}
                              data-matrix-continent={c.continentCode}
                              onClick={() =>
                                setInventoryContinent((prev) =>
                                  prev === c.continentCode ? 'all' : c.continentCode,
                                )
                              }
                              class={`cursor-pointer transition-colors ${
                                rowActive
                                  ? 'bg-wcsPink-500/10 dark:bg-wcsPink-500/15'
                                  : 'hover:bg-wcsNavy-100/60 dark:hover:bg-wcsNavy-900/40'
                              }`}
                            >
                              <td class="py-3 px-4 font-bold whitespace-nowrap text-wcsNavy-900 dark:text-white">
                                <span class="inline-flex items-center gap-2">
                                  <span class="inline-flex items-center justify-center w-8 h-5 rounded-md bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-[11px] font-extrabold uppercase">
                                    {c.continentCode}
                                  </span>
                                  <span>{ta(getContinentLabel(c.continentCode, 'de'))}</span>
                                </span>
                              </td>
                              <td class="py-3 px-3 text-right font-extrabold text-wcsNavy-900 dark:text-white">
                                {c.total.toLocaleString(bcp47)}
                              </td>
                              <td class="py-3 px-3 text-right text-wcsNavy-600 dark:text-slate-400">
                                {c.countriesCount} / {c.citiesCount}
                              </td>
                              <td class={matrixCellClass(c.kurse)} style={heatStyle(c.kurse, c.total, '#0ea5e9')}>
                                {cellLabel(c.kurse, c.total)}
                              </td>
                              <td
                                class={matrixCellClass(c.socialsTotal)}
                                style={heatStyle(c.socialsTotal, c.total, '#E83E8C')}
                              >
                                {cellLabel(c.socialsTotal, c.total)}
                              </td>
                              <td
                                class={matrixCellClass(c.wsdcEvents)}
                                style={heatStyle(c.wsdcEvents, c.total, '#7c3aed')}
                              >
                                {cellLabel(c.wsdcEvents, c.total)}
                              </td>
                              <td
                                class={matrixCellClass(c.proEvents)}
                                style={heatStyle(c.proEvents, c.total, '#0d9488')}
                              >
                                {cellLabel(c.proEvents, c.total)}
                              </td>
                              <td
                                class={matrixCellClass(c.workshops)}
                                style={heatStyle(c.workshops, c.total, '#f59e0b')}
                              >
                                {cellLabel(c.workshops, c.total)}
                              </td>
                              <td
                                class={`${c.festivals + c.sonstiges === 0 ? 'text-wcsNavy-400 dark:text-slate-600' : 'font-semibold text-wcsNavy-900 dark:text-slate-100'} py-3 px-4 text-right`}
                                style={heatStyle(festSonst, c.total, '#4f46e5')}
                              >
                                {cellLabel(festSonst, c.total)}
                              </td>
                            </tr>
                          );
                        })}
                        <tr
                          data-matrix-continent="all"
                          onClick={() => setInventoryContinent('all')}
                          class="cursor-pointer bg-wcsNavy-100/80 dark:bg-wcsNavy-900/60 font-extrabold border-t-2 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-white"
                        >
                          <td class="py-3 px-4">{ta('Gesamt weltweit')}</td>
                          <td class="py-3 px-3 text-right">{stats.totals.total.toLocaleString(bcp47)}</td>
                          <td class="py-3 px-3 text-right text-wcsNavy-600 dark:text-slate-400">
                            {stats.countryCount} / {stats.cityCount}
                          </td>
                          <td class="py-3 px-3 text-right">{cellLabel(stats.totals.kurse, stats.totals.total)}</td>
                          <td class="py-3 px-3 text-right">{cellLabel(stats.totals.socialsTotal, stats.totals.total)}</td>
                          <td class="py-3 px-3 text-right">{cellLabel(stats.totals.wsdcEvents, stats.totals.total)}</td>
                          <td class="py-3 px-3 text-right">{cellLabel(stats.totals.proEvents, stats.totals.total)}</td>
                          <td class="py-3 px-3 text-right">{cellLabel(stats.totals.workshops, stats.totals.total)}</td>
                          <td class="py-3 px-4 text-right">
                            {cellLabel(stats.totals.festivals + stats.totals.sonstiges, stats.totals.total)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <div class="px-4 py-2.5 border-t border-wcsNavy-200/70 dark:border-slate-700/60 text-[11px] text-wcsNavy-500 dark:text-slate-400">
                    {ta('* Pro-Events (Non-WSDC) sind Querschnitts-Tags und zusätzlich in Workshops / Festivals enthalten.')}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 2. Zeitverlauf */}
          <StatsTimelineChart snapshots={historySnapshots} />

          {/* 3. Qualitäts- & Anreicherungs-Cockpit (Hygiene, 4 Sprachen, priorisierte Hebel, Reifegrad je Kontinent) */}
          {inventoryQualityData &&
            (() => {
              const { enrichment, prosTotal, curatedCount, withDivisionCount } = inventoryQualityData;
              const pct = (n: number, total: number) =>
                total > 0 ? Math.round((n / total) * 100) : 0;

              const langScopeLabels: Record<TargetLocaleCode, string> = {
                en: ta('Global'),
                de: ta('DACH + Global'),
                fr: ta('FR/CH/BE + Global'),
                pl: ta('PL + Global'),
              };

              type ContinentHotspot = { code: ContinentCode; missing: number };
              const buildHotspots = (
                selector: (c: (typeof enrichment.byContinent)[number]) => number,
              ): ContinentHotspot[] =>
                enrichment.byContinent
                  .map((c) => ({ code: c.continentCode, missing: selector(c) }))
                  .filter((h) => h.missing > 0)
                  .sort((a, b) => b.missing - a.missing)
                  .slice(0, 3);

              const semBarClass = (ratioPct: number) => {
                if (ratioPct >= 95) return 'bg-emerald-500';
                if (ratioPct >= 75) return 'bg-sky-500';
                if (ratioPct >= 40) return 'bg-amber-500';
                return 'bg-rose-500';
              };

              const semTextClass = (ratioPct: number) => {
                if (ratioPct >= 95) return 'text-emerald-700 dark:text-emerald-300';
                if (ratioPct >= 75) return 'text-sky-700 dark:text-sky-300';
                if (ratioPct >= 40) return 'text-amber-700 dark:text-amber-300';
                return 'text-rose-700 dark:text-rose-300';
              };

              const cellHeatStyle = (ratioPct: number | null) => {
                if (ratioPct === null) return undefined;
                if (ratioPct >= 90) return { backgroundColor: 'rgba(16, 185, 129, 0.16)' };
                if (ratioPct >= 60) return { backgroundColor: 'rgba(14, 165, 233, 0.14)' };
                if (ratioPct >= 30) return { backgroundColor: 'rgba(245, 158, 11, 0.18)' };
                return { backgroundColor: 'rgba(244, 63, 94, 0.18)' };
              };

              const activeContinentCountries =
                inventoryContinent === 'all'
                  ? undefined
                  : stats.countries
                      .filter((c) => resolveContinentCode(c.countryCode) === inventoryContinent)
                      .map((c) => c.countryCode.toUpperCase());

              const buildLeverFilter = (id: EnrichmentLeverId): AdminEventsFilter | null => {
                const countries =
                  activeContinentCountries && activeContinentCountries.length > 0
                    ? activeContinentCountries
                    : undefined;
                switch (id) {
                  case 'wsdc-lineups':
                    return { missing: 'trainer', wsdc: true, countries, label: ta('WSDC Trainer-Lineups fehlen') };
                  case 'pro-lineups':
                    return { missing: 'trainer', pro: true, wsdc: false, countries, label: ta('Pro-Event Lineups fehlen') };
                  case 'verified':
                    return { missing: 'verified', countries, label: ta('Verifizierung (last_verified) fehlt') };
                  case 'course-fields':
                    return { missing: 'course_fields', kategorie: 'kurs', countries, label: ta('Strukturierte Kursfelder fehlen') };
                  case 'exact-coords':
                    return { missing: 'exact_coords', countries, label: ta('Exakte Geokoordinaten fehlen') };
                  case 'pro-profiles':
                    return null;
                }
              };

              const levers: {
                id: EnrichmentLeverId;
                label: string;
                done: number;
                total: number;
                dotColor: string;
                hotspots: ContinentHotspot[];
                note: string;
                missing: number;
                ratioPct: number;
              }[] = [
                {
                  id: 'wsdc-lineups' as const,
                  label: ta('WSDC Trainer-Lineups'),
                  done: enrichment.wsdcWithTrainer,
                  total: enrichment.wsdcTotal,
                  dotColor: '#7c3aed',
                  hotspots: buildHotspots((c) => c.wsdcTotal - c.wsdcWithTrainer),
                  note: '',
                },
                {
                  id: 'verified' as const,
                  label: ta('Verifizierung (last_verified)'),
                  done: enrichment.verifiedCount,
                  total: enrichment.totalActive,
                  dotColor: '#10b981',
                  hotspots: buildHotspots((c) => c.total - c.verifiedCount),
                  note: '',
                },
                {
                  id: 'pro-profiles' as const,
                  label: ta('Kuratierte Pro-Profile'),
                  done: curatedCount,
                  total: prosTotal,
                  dotColor: '#E83E8C',
                  hotspots: [] as ContinentHotspot[],
                  note: ta('Mit WSDC-Division: {count}', { count: withDivisionCount }),
                },
                {
                  id: 'pro-lineups' as const,
                  label: ta('Pro-Event Lineups'),
                  done: enrichment.proWithTrainer,
                  total: enrichment.proTotal,
                  dotColor: '#0d9488',
                  hotspots: buildHotspots((c) => c.proTotal - c.proWithTrainer),
                  note: '',
                },
                {
                  id: 'course-fields' as const,
                  label: ta('Strukturierte Kursfelder'),
                  done: enrichment.coursesWithStructuredFields,
                  total: enrichment.coursesTotal,
                  dotColor: '#0ea5e9',
                  hotspots: buildHotspots((c) => c.coursesTotal - c.coursesWithStructuredFields),
                  note: ta('Wochentag · Level · Format'),
                },
                {
                  id: 'exact-coords' as const,
                  label: ta('Exakte Geokoordinaten'),
                  done: enrichment.exactCoordsCount,
                  total: enrichment.totalActive,
                  dotColor: '#14b8a6',
                  hotspots: buildHotspots((c) => c.cityFallbackCoordsCount + c.missingCoordsCount),
                  note: ta('City-Fallback: {fallback} · Ohne: {missing}', {
                    fallback: enrichment.cityFallbackCoordsCount,
                    missing: enrichment.missingCoordsCount,
                  }),
                },
              ]
                .map((item) => ({
                  ...item,
                  missing: Math.max(0, item.total - item.done),
                  ratioPct: pct(item.done, item.total),
                }))
                .sort((a, b) => a.ratioPct - b.ratioPct || b.missing - a.missing);

              const hygieneIssues = [
                { label: ta('Ohne Koordinaten'), count: enrichment.missingCoordsCount },
                { label: ta('Ohne Beschreibung'), count: enrichment.missingDescriptionCount },
                { label: ta('Ohne Link'), count: enrichment.missingLinksCount },
              ].filter((i) => i.count > 0);

              const renderMaturityCell = (done: number, total: number) => {
                if (total <= 0) {
                  return (
                    <td class="py-2.5 px-3 text-right text-wcsNavy-400 dark:text-slate-600">—</td>
                  );
                }
                const ratio = pct(done, total);
                return (
                  <td
                    class="py-2.5 px-3 text-right tabular-nums"
                    style={cellHeatStyle(ratio)}
                  >
                    <div class={`font-extrabold ${semTextClass(ratio)}`}>{ratio} %</div>
                    <div class="text-[10px] text-wcsNavy-600 dark:text-slate-400">
                      {done.toLocaleString(bcp47)}/{total.toLocaleString(bcp47)}
                    </div>
                  </td>
                );
              };

              return (
                <div
                  id="stats-enrichment-coverage"
                  class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 space-y-5"
                >
                  {/* Header */}
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div class="space-y-0.5">
                      <h3 class="inline-flex items-center gap-2 text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white">
                        <svg
                          class="w-4 h-4 text-wcsPink-500 shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2.2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                          <path d="M9 12l2 2 4-4" />
                        </svg>
                        {ta('Datenqualität & Anreicherung')}
                      </h3>
                      <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                        {ta('Basis-Hygiene, 4-Sprachen-Status, priorisierte Ausbau-Hebel & Reifegrad nach Kontinent')}
                      </p>
                    </div>
                  </div>

                  {/* Zone 1a: Kompakter Basis-Hygiene-Streifen */}
                  <div
                    class={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                      enrichment.hygieneClean
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                        : 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    <div class="flex flex-wrap items-center gap-2">
                      {enrichment.hygieneClean ? (
                        <svg
                          class="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2.4"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                          <path d="M22 4 12 14.01l-3-3" />
                        </svg>
                      ) : (
                        <svg
                          class="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2.4"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                          <line x1="12" y1="9" x2="12" y2="13" />
                          <line x1="12" y1="17" x2="12.01" y2="17" />
                        </svg>
                      )}
                      {enrichment.hygieneClean ? (
                        <span class="font-bold">
                          {ta('Basis-Hygiene 100 % sauber · 0 ohne Koordinaten, Beschreibung oder Link')}
                        </span>
                      ) : (
                        <span class="flex flex-wrap items-center gap-1.5 font-bold">
                          <span>{ta('Offene Hygiene-Fehler:')}</span>
                          {hygieneIssues.map((issue) => (
                            <span
                              key={issue.label}
                              class="px-2 py-0.5 rounded-full bg-amber-200/80 dark:bg-amber-900/50 text-amber-950 dark:text-amber-100 tabular-nums"
                            >
                              {issue.count} {issue.label}
                            </span>
                          ))}
                        </span>
                      )}
                    </div>

                    <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold tabular-nums">
                      {stats.quality.manualStatus > 0 && (
                        <span class="px-2 py-0.5 rounded-full bg-white/80 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/70 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300">
                          {ta('Status „manuell“')}: {stats.quality.manualStatus}
                        </span>
                      )}
                      {analyticsSlice?.quality?.noinfo !== undefined && analyticsSlice.quality.noinfo > 0 && (
                        <span class="px-2 py-0.5 rounded-full bg-white/80 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/70 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300">
                          {ta('Status „noinfo“')}: {analyticsSlice.quality.noinfo}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Zone 1b: Kompakte 4-Sprachen-Ampel */}
                  <div class="space-y-2">
                    <div class="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 class="text-xs font-semibold text-wcsNavy-700 dark:text-slate-300">
                        {ta('Sprachabdeckung nach Ziel-Scope')}
                      </h4>
                      <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-wcsNavy-600 dark:text-slate-400 tabular-nums">
                        <span class="font-semibold">{ta('Originalsprachen:')}</span>
                        {TARGET_TRANSLATION_LOCALES.map((lang) => (
                          <span key={lang}>
                            <strong class="text-wcsNavy-900 dark:text-slate-200">{lang.toUpperCase()}</strong>{' '}
                            {enrichment.sourceLangCounts[lang].toLocaleString(bcp47)}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {enrichment.languages.map((item) => {
                        const coveragePct = pct(item.availableCount, item.scopeTotal);
                        const isComplete = item.missingCount === 0;
                        return (
                          <div
                            key={item.lang}
                            data-lang-coverage={item.lang}
                            class="rounded-xl bg-white dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3 space-y-1.5"
                          >
                            <div class="flex items-center justify-between gap-2">
                              <div class="flex items-center gap-1.5 min-w-0">
                                <span class="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-wcsNavy-100 dark:bg-slate-800 border border-wcsNavy-200 dark:border-slate-700 text-[11px] font-extrabold text-wcsNavy-900 dark:text-slate-100 uppercase">
                                  {item.lang}
                                </span>
                                <span class="text-xs font-bold text-wcsNavy-700 dark:text-slate-300 truncate">
                                  {langScopeLabels[item.lang]}
                                </span>
                              </div>
                              <span
                                class={`text-xs font-extrabold tabular-nums shrink-0 ${
                                  isComplete
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {coveragePct}%
                              </span>
                            </div>
                            <div class="h-1.5 rounded-full bg-wcsNavy-200/80 dark:bg-slate-700 overflow-hidden">
                              <div
                                class={`h-full rounded-full transition-all ${
                                  isComplete ? 'bg-emerald-500' : 'bg-amber-500'
                                }`}
                                style={{ width: `${coveragePct}%` }}
                              />
                            </div>
                            <div class="flex flex-wrap items-center justify-between gap-1 text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                              <span>
                                {item.availableCount.toLocaleString(bcp47)} / {item.scopeTotal.toLocaleString(bcp47)}
                              </span>
                              {item.missingCount > 0 ? (
                                <span class="font-bold text-amber-700 dark:text-amber-300">
                                  {ta('{count} offen', { count: item.missingCount })}
                                </span>
                              ) : (
                                <span class="truncate">
                                  {ta('{native} Original · {translated} übersetzt', {
                                    native: item.nativeCount.toLocaleString(bcp47),
                                    translated: item.translatedCount.toLocaleString(bcp47),
                                  })}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Zone 2: Priorisierte Anreicherungs-Hebel (aufsteigend nach Quote sortiert) */}
                  <div id="stats-enrichment-levers" class="space-y-2.5">
                    <div class="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 class="text-xs font-semibold text-wcsNavy-700 dark:text-slate-300">
                        {ta('Priorisierte Anreicherungs-Hebel')}
                      </h4>
                      <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                        {ta('Sortiert nach größtem offenen Potenzial')}
                      </span>
                    </div>

                    <div class="rounded-xl bg-white dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/70 divide-y divide-wcsNavy-200/70 dark:divide-slate-700/60">
                      {levers.map((lever) => {
                        const leverFilter = buildLeverFilter(lever.id);
                        const leverPrompt =
                          lever.missing > 0
                            ? buildEnrichmentLeverPrompt(lever.id, {
                                missing: lever.missing,
                                continentCode: inventoryContinent,
                                hotspots: lever.hotspots,
                              })
                            : '';
                        const copyKey = `lever-${lever.id}`;
                        return (
                          <div
                            key={lever.id}
                            data-enrichment-lever={lever.id}
                            class="p-3 sm:px-4 space-y-2"
                          >
                            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div class="flex flex-wrap items-center gap-2 min-w-0">
                                <span
                                  class="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: lever.dotColor }}
                                  aria-hidden="true"
                                />
                                <span class="font-bold text-wcsNavy-900 dark:text-white">
                                  {lever.label}
                                </span>
                                {lever.missing > 0 ? (
                                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 tabular-nums">
                                    {ta('{count} offen', { count: lever.missing.toLocaleString(bcp47) })}
                                  </span>
                                ) : (
                                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">
                                    {ta('Komplett')}
                                  </span>
                                )}
                              </div>
                              <div class="flex items-center gap-2 tabular-nums shrink-0">
                                <span class="text-wcsNavy-500 dark:text-slate-400">
                                  {lever.done.toLocaleString(bcp47)} / {lever.total.toLocaleString(bcp47)}
                                </span>
                                <span class={`font-extrabold text-sm ${semTextClass(lever.ratioPct)}`}>
                                  {lever.ratioPct} %
                                </span>
                              </div>
                            </div>

                            <div class="h-2 w-full rounded-full bg-wcsNavy-200/80 dark:bg-slate-700 overflow-hidden">
                              <div
                                class={`h-full rounded-full transition-all ${semBarClass(lever.ratioPct)}`}
                                style={{ width: `${lever.ratioPct}%` }}
                              />
                            </div>

                            {(lever.hotspots.length > 0 || lever.note) && (
                              <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-wcsNavy-600 dark:text-slate-400">
                                {lever.hotspots.length > 0 && (
                                  <>
                                    <span class="font-semibold">{ta('Schwerpunkt:')}</span>
                                    {lever.hotspots.map((h) => (
                                      <button
                                        key={h.code}
                                        type="button"
                                        onClick={() => setInventoryContinent(h.code)}
                                        class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-wcsNavy-100 dark:bg-slate-800 border border-wcsNavy-200/80 dark:border-slate-700 font-bold text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer tabular-nums"
                                      >
                                        <span class="uppercase">{h.code}</span>
                                        <span>·</span>
                                        <span>{h.missing.toLocaleString(bcp47)}</span>
                                      </button>
                                    ))}
                                  </>
                                )}
                                {lever.note && (
                                  <span class={lever.hotspots.length > 0 ? 'ml-1 text-wcsNavy-500 dark:text-slate-400' : ''}>
                                    {lever.note}
                                  </span>
                                )}
                              </div>
                            )}

                            {lever.missing > 0 && (
                              <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                                {lever.id === 'pro-profiles' ? (
                                  onNavigateTab ? (
                                    <button
                                      type="button"
                                      data-lever-open={lever.id}
                                      onClick={() => onNavigateTab('pros')}
                                      class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-wcsNavy-100 dark:bg-slate-800 border border-wcsNavy-200/80 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
                                    >
                                      {ta('Pro-Profile öffnen')}
                                    </button>
                                  ) : (
                                    <a
                                      href="?tab=pros"
                                      data-lever-open={lever.id}
                                      class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-wcsNavy-100 dark:bg-slate-800 border border-wcsNavy-200/80 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                                    >
                                      {ta('Pro-Profile öffnen')}
                                    </a>
                                  )
                                ) : leverFilter && onOpenEventsFilter ? (
                                  <button
                                    type="button"
                                    data-lever-open={lever.id}
                                    onClick={() => onOpenEventsFilter(leverFilter)}
                                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-wcsNavy-100 dark:bg-slate-800 border border-wcsNavy-200/80 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
                                  >
                                    {ta('Offene ansehen')}
                                  </button>
                                ) : null}

                                <button
                                  type="button"
                                  data-lever-copy-prompt={lever.id}
                                  onClick={() => copyWithFeedback(copyKey, leverPrompt)}
                                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200/80 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
                                >
                                  {copiedActionKey === copyKey ? ta('Prompt kopiert') : ta('Prompt kopieren')}
                                </button>

                                <a
                                  href={buildAntigravityDeepLink(leverPrompt)}
                                  data-lever-deeplink={lever.id}
                                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-wcsPink-500/10 border border-wcsPink-500/30 text-wcsPink-700 dark:text-wcsPink-300 hover:bg-wcsPink-500/20 transition-colors"
                                >
                                  {ta('In Antigravity öffnen ↗')}
                                </a>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Zone 3: Qualitäts-Reifegrad nach Kontinent */}
                  <div
                    id="stats-quality-continent-matrix"
                    class="rounded-xl bg-white dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/70 overflow-hidden"
                  >
                    <div class="px-4 py-3 border-b border-wcsNavy-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 class="text-xs font-semibold text-wcsNavy-700 dark:text-slate-300">
                          {ta('Qualität nach Kontinent')}
                        </h4>
                        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                          {ta('Zeigt sofort, in welcher Weltregion die Datenreife hinterherhinkt')}
                        </p>
                      </div>
                    </div>

                    <div class="overflow-x-auto">
                      <table class="w-full text-left border-collapse min-w-[640px]">
                        <thead>
                          <tr class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400 border-b border-wcsNavy-200 dark:border-slate-700/80 bg-wcsNavy-100/70 dark:bg-wcsNavy-900/50">
                            <th class="py-2 px-4">{ta('Kontinent')}</th>
                            <th class="py-2 px-3 text-right">{ta('Bestand')}</th>
                            <th class="py-2 px-3 text-right">{ta('Exakte Koords')}</th>
                            <th class="py-2 px-3 text-right">{ta('Kursfelder')}</th>
                            <th class="py-2 px-3 text-right">{ta('WSDC-Lineups')}</th>
                            <th class="py-2 px-3 text-right">{ta('Pro-Lineups')}</th>
                            <th class="py-2 px-3 text-right">{ta('Verifiziert')}</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-700/60 text-xs tabular-nums">
                          {enrichment.byContinent.map((c) => {
                            const isSelected = inventoryContinent === c.continentCode;
                            return (
                              <tr
                                key={c.continentCode}
                                data-quality-continent={c.continentCode}
                                onClick={() =>
                                  setInventoryContinent((prev) =>
                                    prev === c.continentCode ? 'all' : c.continentCode,
                                  )
                                }
                                class={`cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-wcsPink-500/10 dark:bg-wcsPink-500/15'
                                    : 'hover:bg-wcsNavy-100/60 dark:hover:bg-wcsNavy-900/40'
                                }`}
                              >
                                <td class="py-2.5 px-4 font-bold whitespace-nowrap text-wcsNavy-900 dark:text-white">
                                  <span class="inline-flex items-center gap-2">
                                    <span class="inline-flex items-center justify-center w-8 h-5 rounded-md bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-[11px] font-extrabold uppercase">
                                      {c.continentCode}
                                    </span>
                                    <span>{ta(getContinentLabel(c.continentCode, 'de'))}</span>
                                  </span>
                                </td>
                                <td class="py-2.5 px-3 text-right font-extrabold text-wcsNavy-900 dark:text-white">
                                  {c.total.toLocaleString(bcp47)}
                                </td>
                                {renderMaturityCell(c.exactCoordsCount, c.total)}
                                {renderMaturityCell(c.coursesWithStructuredFields, c.coursesTotal)}
                                {renderMaturityCell(c.wsdcWithTrainer, c.wsdcTotal)}
                                {renderMaturityCell(c.proWithTrainer, c.proTotal)}
                                {renderMaturityCell(c.verifiedCount, c.total)}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div class="px-4 py-2 border-t border-wcsNavy-200/70 dark:border-slate-700/60 text-[11px] text-wcsNavy-500 dark:text-slate-400">
                      {ta('— = keine Einträge dieser Kategorie auf dem Kontinent · Klick auf eine Zeile filtert den Bestands-Explorer oben.')}
                    </div>
                  </div>
                </div>
              );
            })()}
        </>
      )}

      {stats && !isInventory && (
        <>
          {/* 1. Crawler-Abdeckungskarte (Monitoring vs. Funde / Aktualität) */}
          <AdminCoverageMap
            events={payload?.events ?? []}
            getCountryFreshness={freshnessData.getCountryFreshness}
          />

          {/* 2. Aktualitäts- & Schedule-Sicherungsnetz */}
          <div
            id="stats-freshness-radar"
            class={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
              !freshnessData.hasRunAnalytics
                ? 'bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border-wcsNavy-200 dark:border-slate-700/80'
                : freshnessData.overdueCountries.length > 0
                  ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/70'
                  : freshnessData.staleCountries.length > 0
                    ? 'bg-orange-50/60 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800/70'
                    : freshnessData.seedOnlyCountries.length > 0
                      ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/70'
                      : 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
            }`}
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <svg
                  class="w-4 h-4 text-wcsPink-500 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span
                  class={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                    !freshnessData.hasRunAnalytics
                      ? 'bg-slate-400'
                      : freshnessData.overdueCountries.length > 0
                        ? 'bg-rose-500'
                        : freshnessData.staleCountries.length > 0
                          ? 'bg-orange-500'
                          : freshnessData.seedOnlyCountries.length > 0
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                  }`}
                  aria-hidden="true"
                />
                <h3 class="text-xs sm:text-sm font-extrabold text-wcsNavy-900 dark:text-white">
                  {!freshnessData.hasRunAnalytics
                    ? ta('Aktualitäts-Check: Lauf-Daten nicht verfügbar')
                    : freshnessData.overdueCountries.length > 0
                      ? ta('Aktualitäts-Check: {n} Länder überfällig', {
                          n: freshnessData.overdueCountries.length,
                        })
                      : freshnessData.staleCountries.length > 0
                        ? ta('Aktualitäts-Check: {n} Länder lange ohne Update', {
                            n: freshnessData.staleCountries.length,
                          })
                        : freshnessData.seedOnlyCountries.length > 0
                          ? ta('Aktualitäts-Check: Alle aktiven im Takt ({seed} nur Seed)', {
                              seed: freshnessData.seedOnlyCountries.length,
                            })
                          : ta('Aktualitäts-Check: Alle {n} überwachten Länder im Takt', {
                              n: freshnessData.okCountries.length,
                            })}
                </h3>
              </div>

              {freshnessData.hasRunAnalytics && (
                <span class="text-[11px] font-semibold text-wcsNavy-600 dark:text-slate-300 tabular-nums">
                  {ta('{ok} ok · {overdue} überfällig · {seed} nur Seed · {stale} älter', {
                    ok: freshnessData.okCountries.length,
                    overdue: freshnessData.overdueCountries.length,
                    seed: freshnessData.seedOnlyCountries.length,
                    stale: freshnessData.staleCountries.length,
                  })}
                </span>
              )}
            </div>

            {!freshnessData.hasRunAnalytics ? (
              <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                {ta('Lauf-Historie aus /api/admin/analytics nicht verfügbar – es werden nur Bestandsdaten angezeigt.')}
              </p>
            ) : (
              <>
                {freshnessData.overdueCountries.length > 0 && (
                  <div class="space-y-1.5" data-freshness-group="overdue">
                    <div class="text-[11px] font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                      {ta('Crawl-Job überfällig')}
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                      {freshnessData.overdueCountries.map((item) => {
                        const firstOverdue = item.summary.overdueSources[0];
                        const inTable = stats.countries.some((c) => c.countryCode === item.countryCode);
                        const isMissingEu = stats.missingEuCountries.some(
                          (m) => m.countryCode === item.countryCode,
                        );
                        return (
                          <button
                            key={item.countryCode}
                            type="button"
                            onClick={() => {
                              if (inTable) focusCountryFromRadar(item.countryCode);
                              else if (isMissingEu) setSelectedMissingCountryCode(item.countryCode);
                            }}
                            class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-wcsNavy-900 border border-rose-200 dark:border-rose-800/70 text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500 transition-colors cursor-pointer"
                          >
                            <span>{item.flag} {item.countryName}</span>
                            <span class="text-[11px] font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                              {firstOverdue ? formatHoursAge(firstOverdue.hoursSinceRun) : ta('noch nie')}
                            </span>
                            {firstOverdue && (
                              <code class="px-1 py-0.5 rounded bg-rose-100/80 dark:bg-rose-900/40 text-[10px] font-mono text-rose-800 dark:text-rose-200">
                                {firstOverdue.source}
                              </code>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {freshnessData.staleCountries.length > 0 && (
                  <div class="space-y-1.5" data-freshness-group="stale">
                    <div class="text-[11px] font-extrabold uppercase tracking-wider text-orange-700 dark:text-orange-300">
                      {ta('Lange ohne Daten-Update (Job läuft, aber keine Änderung)')}
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                      {freshnessData.staleCountries.map((item) => (
                        <button
                          key={item.countryCode}
                          type="button"
                          onClick={() => {
                            if (stats.countries.some((c) => c.countryCode === item.countryCode)) {
                              focusCountryFromRadar(item.countryCode);
                            }
                          }}
                          class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-wcsNavy-900 border border-orange-200 dark:border-orange-800/70 text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500 transition-colors cursor-pointer"
                        >
                          <span>{item.flag} {item.countryName}</span>
                          <span class="text-[11px] text-orange-700 dark:text-orange-300 tabular-nums">
                            {ta('Update {age}', { age: formatDaysAge(item.summary.daysSinceDataUpdate) })} · {ta('Geprüft {age}', { age: formatHoursAge(item.summary.hoursSinceChecked) })}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {freshnessData.seedOnlyCountries.length > 0 && (
              <details class="text-xs text-wcsNavy-700 dark:text-slate-300" data-freshness-group="seed-only">
                <summary class="cursor-pointer select-none font-semibold text-amber-800 dark:text-amber-200">
                  {ta('Auf dem Radar, aber noch ohne laufenden Cron ({count})', {
                    count: freshnessData.seedOnlyCountries.length,
                  })}
                </summary>
                <div class="flex flex-wrap gap-1.5 mt-2">
                  {freshnessData.seedOnlyCountries.map((item) => {
                    const pendingNames = item.summary.seedOnlySources
                      .filter((s) => s.radar === 'social')
                      .map((s) => s.source);
                    const displayed = (pendingNames.length > 0
                      ? pendingNames
                      : item.summary.seedOnlySources.map((s) => s.source)
                    ).slice(0, 2);
                    return (
                      <button
                        key={item.countryCode}
                        type="button"
                        onClick={() => {
                          if (stats.countries.some((c) => c.countryCode === item.countryCode)) {
                            focusCountryFromRadar(item.countryCode);
                          }
                        }}
                        class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-white dark:bg-wcsNavy-900 border border-amber-200 dark:border-amber-800/60 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 transition-colors cursor-pointer"
                      >
                        <span>{item.flag} {item.countryName}</span>
                        {displayed.length > 0 && (
                          <code class="px-1 py-0.5 rounded bg-amber-100/80 dark:bg-amber-900/40 text-[10px] font-mono text-amber-900 dark:text-amber-200">
                            {displayed.join(', ')}
                          </code>
                        )}
                      </button>
                    );
                  })}
                </div>
              </details>
            )}

            {freshnessData.idleSources.length > 0 && (
              <details class="text-xs text-wcsNavy-700 dark:text-slate-300" data-freshness-group="idle-sources">
                <summary class="cursor-pointer select-none font-semibold text-wcsNavy-700 dark:text-slate-200">
                  {ta('Schedule-Check: {count} Quellen mit hoher Leerlauf-Quote', {
                    count: freshnessData.idleSources.length,
                  })}
                </summary>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-2">
                  {freshnessData.idleSources.map((hint) => (
                    <div
                      key={hint.source}
                      class="rounded-xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-2 space-y-0.5"
                    >
                      <div class="font-bold text-wcsNavy-900 dark:text-white font-mono text-[11px]">
                        {hint.source}
                      </div>
                      <div class="text-[11px] text-wcsNavy-600 dark:text-slate-400 tabular-nums">
                        {ta('{rate} % ohne Änderungen bei {runs} Läufen · Soll ≤ {interval}', {
                          rate: hint.emptyRate,
                          runs: hint.runs,
                          interval: formatIntervalLabel(hint.expectedRunHours),
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>

          {/* 3. Seeding-Radar Europa */}
          <div
            id="stats-seeding-radar"
            class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 space-y-4"
          >
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-500">
                  {ta('Seeding-Radar Europa')}
                </span>
                <h2 class="text-base font-extrabold text-wcsNavy-900 dark:text-white">
                  {ta('Wo lohnt sich das nächste Nachpflegen?')}
                </h2>
              </div>
              <span class="text-xs text-wcsNavy-500 dark:text-slate-400">
                {ta('Klick auf ein Land öffnet direkt die Städte-Ansicht in der Tabelle')}
              </span>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Spalte A: Events vorhanden, aber 0 Socials */}
              <div class="rounded-xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/60 border border-wcsNavy-200/80 dark:border-slate-700/70 p-4 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="text-xs font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                    {ta('Events vorhanden, 0 Socials')}
                  </h3>
                  <span class="text-xs font-bold text-wcsNavy-600 dark:text-slate-400">
                    {stats.euCountriesWithoutSocials.length}
                  </span>
                </div>
                {stats.euCountriesWithoutSocials.length === 0 ? (
                  <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                    {ta('Alle abgedeckten EU-Länder haben mindestens ein Social.')}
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
                    {ta('Wenige Socials (1–2)')}
                  </h3>
                  <span class="text-xs font-bold text-wcsNavy-600 dark:text-slate-400">
                    {stats.euCountriesLowSocials.length}
                  </span>
                </div>
                {stats.euCountriesLowSocials.length === 0 ? (
                  <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                    {ta('Keine Länder in diesem Bereich.')}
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
                    {ta('Noch 0 Events in Europa')}
                  </h3>
                  <span class="text-xs font-bold text-wcsNavy-600 dark:text-slate-400">
                    {stats.missingEuCountries.length}
                  </span>
                </div>
                {stats.missingEuCountries.length === 0 ? (
                  <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                    {ta('Alle beobachteten europäischen Länder sind abgedeckt.')}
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
                      {ta('Seeding-Empfehlung: {flag} {name} (0 Events)', {
                        flag: missing.flag,
                        name: missing.countryName,
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedMissingCountryCode(null)}
                      class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-500"
                    >
                      {ta('Schließen')}
                    </button>
                  </div>
                  <p class="text-xs text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                    <strong class="text-wcsNavy-900 dark:text-white">{ta('Warum empfohlen:')}</strong>{' '}
                    {rec.reason}
                  </p>
                  <div class="space-y-1.5">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                      {ta('Vorgeschlagene Maßnahmen (IDs direkt im Antigravity-Chat nutzbar)')}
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
                  {ta('Länder- & Städte-Abdeckung')}
                </h2>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                  {ta('Zeile anklicken für Städte-Drilldown sowie Begründung & konkrete Maßnahmen bei Seeding-Kandidaten.')}
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: ta('Alle') },
                    { id: 'dach', label: ta('DACH') },
                    { id: 'eu', label: ta('Europa') },
                    { id: 'na', label: ta('Nordamerika') },
                    { id: 'sa', label: ta('Südamerika') },
                    { id: 'as', label: ta('Asien') },
                    { id: 'oc', label: ta('Ozeanien') },
                    { id: 'af', label: ta('Afrika') },
                    { id: 'seeding', label: ta('Seeding-Kandidaten') },
                    { id: 'stale', label: ta('Überfällig / Alt') },
                  ] as const
                ).map((tab) => {
                  const active = scopeFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      data-country-scope-filter={tab.id}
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
                  placeholder={ta('Land oder Stadt suchen…')}
                  aria-label={ta('Land oder Stadt suchen')}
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
                        {ta('Land')}{renderSortIndicator('countryName')}
                      </button>
                    </th>
                    <th class="py-2.5 px-2 text-right font-bold">
                      <button type="button" onClick={() => toggleSort('citiesCount')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                        {ta('Städte')}{renderSortIndicator('citiesCount')}
                      </button>
                    </th>
                    <th class="py-2.5 px-2 text-right font-bold">
                      <button type="button" onClick={() => toggleSort('socialsTotal')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                        {ta('Socials')}{renderSortIndicator('socialsTotal')}
                      </button>
                    </th>
                    <th class="py-2.5 px-2 text-right font-bold">
                      <button type="button" onClick={() => toggleSort('kurse')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                        {ta('Kurse')}{renderSortIndicator('kurse')}
                      </button>
                    </th>
                    <th class="py-2.5 px-2 text-right font-bold">
                      <button type="button" onClick={() => toggleSort('workshops')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                        {ta('Workshops')}{renderSortIndicator('workshops')}
                      </button>
                    </th>
                    <th class="py-2.5 px-2 text-right font-bold">
                      <button type="button" onClick={() => toggleSort('proEvents')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                        {ta('Pro')}{renderSortIndicator('proEvents')}
                      </button>
                    </th>
                    <th class="py-2.5 px-2 text-right font-bold">
                      <button type="button" onClick={() => toggleSort('wsdcEvents')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                        {ta('WSDC')}{renderSortIndicator('wsdcEvents')}
                      </button>
                    </th>
                    <th class="py-2.5 px-2 text-right font-bold whitespace-nowrap">
                      <button type="button" onClick={() => toggleSort('freshness')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                        {ta('Aktualität')}{renderSortIndicator('freshness')}
                      </button>
                    </th>
                    <th class="py-2.5 pl-2 text-right font-bold">
                      <button type="button" onClick={() => toggleSort('total')} class="hover:text-wcsNavy-900 dark:hover:text-white">
                        {ta('Gesamt')}{renderSortIndicator('total')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-800">
                  {filteredCountries.length === 0 ? (
                    <tr>
                      <td colSpan={9} class="py-6 text-center text-xs text-wcsNavy-500 dark:text-slate-400">
                        {ta('Keine passenden Länder für diesen Filter gefunden.')}
                      </td>
                    </tr>
                  ) : (
                    filteredCountries.map((country) => {
                      const isExpanded = Boolean(expandedCountries[country.countryCode]);
                      const badge = getSeedingBadge(country);
                      const freshness = freshnessData.byCountryAll[country.countryCode];
                      const drilldownSources = isExpanded
                        ? freshnessData.getDrilldownSources(country.countryCode)
                        : [];
                      const freshnessTooltip = freshness
                        ? freshness.level === 'unmonitored'
                          ? ta('Nicht überwacht')
                          : freshness.activeSources.length === 0 && freshness.seedOnlySources.length > 0
                            ? ta('Kein aktiver Cron (nur Seed)')
                            : freshness.lastCheckedAt && freshness.expectedCheckHours !== null
                              ? ta('Zuletzt geprüft: {age} (Soll ≤ {expected})', {
                                  age: formatHoursAge(freshness.hoursSinceChecked),
                                  expected: formatIntervalLabel(freshness.expectedCheckHours),
                                })
                              : ta('Zuletzt geprüft: keine Lauf-Daten')
                        : undefined;
                      const freshnessSub = freshness
                        ? freshness.level === 'overdue'
                          ? ta('Überfällig')
                          : freshness.level === 'stale'
                            ? ta('Älter')
                            : freshness.level === 'seed-only'
                              ? ta('Nur Seed')
                              : freshness.level === 'unmonitored'
                                ? ta('Nicht überwacht')
                                : freshness.lastCheckedAt
                                  ? ta('Geprüft {age}', { age: formatHoursAge(freshness.hoursSinceChecked) })
                                  : ''
                        : '';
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
                                  title={ta('{socials} reine Partys + {open} offene Workshop-Partys', {
                                    socials: country.socials,
                                    open: country.openWorkshopParties,
                                  })}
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
                            <td
                              class="py-2.5 px-2 text-right whitespace-nowrap"
                              title={freshnessTooltip}
                              data-country-freshness={freshness?.level ?? 'unmonitored'}
                            >
                              {freshness ? (
                                <div class="inline-flex flex-col items-end leading-tight">
                                  <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-wcsNavy-800 dark:text-slate-200 tabular-nums">
                                    <span
                                      class={`w-2 h-2 rounded-full shrink-0 ${getFreshnessDotClass(freshness.level)}`}
                                      aria-hidden="true"
                                    />
                                    <span>{formatDaysAge(freshness.daysSinceDataUpdate)}</span>
                                  </span>
                                  {freshnessSub && (
                                    <span
                                      class={`text-[10px] font-semibold ${
                                        freshness.level === 'overdue'
                                          ? 'text-rose-600 dark:text-rose-400'
                                          : freshness.level === 'stale'
                                            ? 'text-orange-600 dark:text-orange-400'
                                            : freshness.level === 'seed-only'
                                              ? 'text-amber-700 dark:text-amber-300'
                                              : 'text-wcsNavy-500 dark:text-slate-400'
                                      }`}
                                    >
                                      {freshnessSub}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td class="py-2.5 pl-2 text-right font-extrabold text-wcsNavy-900 dark:text-white whitespace-nowrap tabular-nums">
                              {country.total}
                              {countryDeltaByCode[country.countryCode] ? (
                                <span
                                  class={`ml-1 text-[11px] font-bold ${
                                    countryDeltaByCode[country.countryCode] > 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                  title={ta('Veränderung seit erstem Schnappschuss (90 Tage)')}
                                >
                                  {formatSignedDelta(countryDeltaByCode[country.countryCode])}
                                </span>
                              ) : null}
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr key={`${country.countryCode}-cities`} class="bg-wcsNavy-100/60 dark:bg-wcsNavy-900/50">
                              <td colSpan={9} class="px-4 py-3.5">
                                <div class="space-y-3">
                                  {freshness && drilldownSources.length > 0 && (
                                    <div
                                      data-country-crawler-box={country.countryCode}
                                      class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3.5 space-y-2"
                                    >
                                      <div class="flex flex-wrap items-center justify-between gap-2">
                                        <span class="text-[11px] font-extrabold uppercase tracking-wider text-wcsNavy-600 dark:text-slate-300">
                                          {ta('Crawler & Aktualität')}
                                        </span>
                                        <span class="text-[11px] text-wcsNavy-600 dark:text-slate-400 tabular-nums">
                                          {ta('Letztes Update: {age}', { age: formatDaysAge(freshness.daysSinceDataUpdate) })}
                                          {freshness.changesInWindow > 0
                                            ? ta(' ({n} Änderungen)', { n: freshness.changesInWindow })
                                            : ''}
                                          {' · '}
                                          {ta('Geprüft {age}', { age: formatHoursAge(freshness.hoursSinceChecked) })}
                                        </span>
                                      </div>
                                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                        {drilldownSources.map((src) => (
                                          <div
                                            key={`${src.source}:${src.radar}`}
                                            class="rounded-lg bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200/70 dark:border-slate-700/70 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                                          >
                                            <div class="min-w-0 flex items-center gap-1.5">
                                              <code class="font-mono font-bold text-wcsNavy-900 dark:text-slate-100 truncate">
                                                {src.source}
                                              </code>
                                              <span class="px-1 py-0.5 rounded bg-wcsNavy-100 dark:bg-slate-800 text-[10px] font-semibold uppercase text-wcsNavy-600 dark:text-slate-400 shrink-0">
                                                {src.radar}
                                              </span>
                                            </div>
                                            <div class="flex items-center gap-2 shrink-0 tabular-nums">
                                              {src.emptyRate !== null && src.runs !== null && src.runs > 0 && (
                                                <span class="text-wcsNavy-500 dark:text-slate-400">
                                                  {ta('{rate} % leer', { rate: src.emptyRate })}
                                                </span>
                                              )}
                                              {src.scheduleStatus === 'seed-only' ? (
                                                <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 text-[10px] font-bold">
                                                  {ta('Nur Seed')}
                                                </span>
                                              ) : src.overdue ? (
                                                <span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200 text-[10px] font-bold">
                                                  {ta('Überfällig')} ({formatHoursAge(src.hoursSinceRun)})
                                                </span>
                                              ) : (
                                                <span class="text-emerald-700 dark:text-emerald-300 font-semibold">
                                                  {formatHoursAge(src.hoursSinceRun)} / ≤ {formatIntervalLabel(src.expectedRunHours)}
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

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
                                          {ta('Warum Seeding-Kandidat?')}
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
                                          {ta('Vorgeschlagene Maßnahmen (IDs direkt im Antigravity-Chat nutzbar)')}
                                        </div>
                                        {renderSeedingActionList(country.seedingRecommendation.actions)}
                                      </div>
                                    </div>
                                  )}

                                  <div class="space-y-2">
                                    <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                                      {ta('Städte in {name} ({count})', {
                                        name: country.countryName,
                                        count: country.citiesCount,
                                      })}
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
                                                city.socialsTotal > 0 ? ta('{n} Socials', { n: city.socialsTotal }) : null,
                                                city.kurse > 0 ? ta('{n} Kurse', { n: city.kurse }) : null,
                                                city.workshops > 0 ? `${city.workshops} WS` : null,
                                                city.proEvents > 0 ? `${city.proEvents} Pro` : null,
                                                city.wsdcEvents > 0 ? `${city.wsdcEvents} WSDC` : null,
                                                city.festivals > 0 ? `${city.festivals} Fest.` : null,
                                                city.sonstiges > 0 ? ta('{n} Sonst.', { n: city.sonstiges }) : null,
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

          {selectedActions.length > 0 && (
            <div
              id="stats-batch-bar"
              role="region"
              aria-label={ta('Sammel-Auswahl für Seeding-Maßnahmen')}
              class="sticky bottom-3 z-30 rounded-2xl bg-wcsNavy-900 dark:bg-wcsNavy-950 text-white border border-wcsPink-500/50 shadow-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div class="min-w-0 space-y-0.5">
                <div class="text-xs font-extrabold text-wcsPink-300">
                  {selectedActions.length === 1
                    ? ta('1 Maßnahme ausgewählt')
                    : ta('{n} Maßnahmen ausgewählt', { n: selectedActions.length })}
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
                  {copiedActionKey === 'batch-ids' ? ta('IDs kopiert') : ta('IDs kopieren')}
                </button>
                <button
                  type="button"
                  id="stats-batch-copy-prompt"
                  onClick={() => copyWithFeedback('batch-prompt', batchPrompt)}
                  class="px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsNavy-800 hover:bg-wcsNavy-700 border border-slate-600 text-slate-100 transition-colors"
                >
                  {copiedActionKey === 'batch-prompt'
                    ? ta('Sammel-Prompt kopiert')
                    : ta('Sammel-Prompt kopieren')}
                </button>
                <a
                  id="stats-batch-deeplink"
                  href={batchDeepLink}
                  class="px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
                >
                  {ta('In Antigravity öffnen ↗')}
                </a>
                <button
                  type="button"
                  id="stats-batch-clear"
                  onClick={() => setSelectedActionIds([])}
                  class="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                >
                  {ta('Leeren')}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
