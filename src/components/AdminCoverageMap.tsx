import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import { getCurrentLocale } from '../lib/i18n.ts';
import {
  computeCountryEventStats,
  escapeTooltipHtml,
  formatCountryEventSummary,
  getCountryMonitoringScope,
  isCountryMonitoredForRadar,
  type CountryCoverageStats,
  type CoverageRadarType,
} from '../lib/coverageScope.ts';
import type { CountryFreshnessLevel, CountryFreshnessSummary } from '../lib/countryFreshness.ts';
import type { WcsEvent } from '../lib/types.ts';

export type AdminRadarFilter = 'all' | CoverageRadarType;
export type AdminCoverageMapMode = 'coverage' | 'freshness';

interface AdminCoverageMapProps {
  events: readonly WcsEvent[];
  getCountryFreshness?: (
    iso: string,
    radar: AdminRadarFilter,
    eventCount: number,
  ) => CountryFreshnessSummary;
}

function getAdminCountryStyle(
  monitored: boolean,
  hasMatchingEvents: boolean,
): L.PathOptions {
  if (monitored && hasMatchingEvents) {
    return {
      color: '#0F766E',
      weight: 1,
      opacity: 0.65,
      fillColor: '#0D9488',
      fillOpacity: 0.48,
      interactive: true,
    };
  }
  if (monitored && !hasMatchingEvents) {
    return {
      color: '#B45309',
      weight: 1,
      opacity: 0.65,
      fillColor: '#F59E0B',
      fillOpacity: 0.42,
      interactive: true,
    };
  }
  if (!monitored && hasMatchingEvents) {
    return {
      color: '#4338CA',
      weight: 1,
      opacity: 0.55,
      fillColor: '#6366F1',
      fillOpacity: 0.32,
      interactive: true,
    };
  }
  return {
    color: '#94A3B8',
    weight: 0.6,
    opacity: 0.35,
    fillColor: '#CBD5E1',
    fillOpacity: 0.16,
    interactive: true,
  };
}

function getFreshnessCountryStyle(level: CountryFreshnessLevel): L.PathOptions {
  switch (level) {
    case 'ok':
      return {
        color: '#0F766E',
        weight: 1,
        opacity: 0.65,
        fillColor: '#0D9488',
        fillOpacity: 0.48,
        interactive: true,
      };
    case 'overdue':
      return {
        color: '#BE123C',
        weight: 1.2,
        opacity: 0.78,
        fillColor: '#E11D48',
        fillOpacity: 0.52,
        interactive: true,
      };
    case 'stale':
      return {
        color: '#C2410C',
        weight: 1.1,
        opacity: 0.72,
        fillColor: '#EA580C',
        fillOpacity: 0.48,
        interactive: true,
      };
    case 'seed-only':
      return {
        color: '#B45309',
        weight: 1,
        opacity: 0.65,
        fillColor: '#F59E0B',
        fillOpacity: 0.42,
        interactive: true,
      };
    case 'unmonitored':
      return {
        color: '#94A3B8',
        weight: 0.6,
        opacity: 0.35,
        fillColor: '#CBD5E1',
        fillOpacity: 0.16,
        interactive: true,
      };
  }
}

function countEventsForRadar(
  stats: CountryCoverageStats | undefined,
  radar: AdminRadarFilter,
): number {
  if (!stats) return 0;
  if (radar === 'wsdc') return stats.wsdc;
  if (radar === 'pro') return stats.pro;
  if (radar === 'social') return stats.social;
  if (radar === 'course') return stats.course ?? 0;
  if (radar === 'workshop') return stats.workshop;
  if (radar === 'other') return stats.other ?? 0;
  return (
    stats.wsdc +
    stats.pro +
    stats.social +
    stats.workshop +
    (stats.course ?? 0) +
    (stats.other ?? 0)
  );
}

function formatExpectedInterval(hours: number): string {
  if (hours < 48) return ta('{h} h', { h: hours });
  return ta('{d} T', { d: Math.round(hours / 24) });
}

function formatFreshnessTooltipLines(freshness: CountryFreshnessSummary): string[] {
  if (freshness.level === 'unmonitored') return [];

  let checkLine: string;
  if (freshness.overdueSources.length > 0 && freshness.hoursSinceChecked === null) {
    checkLine = ta('Überfällig: noch nie gelaufen');
  } else if (freshness.activeSources.length === 0 && freshness.seedOnlySources.length > 0) {
    checkLine = ta('Kein aktiver Cron (nur Seed)');
  } else if (freshness.lastCheckedAt && freshness.hoursSinceChecked !== null) {
    const age =
      freshness.hoursSinceChecked < 24
        ? ta('heute')
        : ta('vor {days} T', { days: Math.round(freshness.hoursSinceChecked / 24) });
    const expected =
      freshness.expectedCheckHours !== null
        ? formatExpectedInterval(freshness.expectedCheckHours)
        : '—';
    checkLine = ta('Zuletzt geprüft: {age} (Soll ≤ {expected})', { age, expected });
  } else {
    checkLine = ta('Zuletzt geprüft: keine Lauf-Daten');
  }

  const updateAge =
    freshness.daysSinceDataUpdate === null
      ? ta('unbekannt')
      : freshness.daysSinceDataUpdate === 0
        ? ta('heute')
        : ta('vor {days} T', { days: freshness.daysSinceDataUpdate });
  const changesSuffix =
    freshness.changesInWindow > 0
      ? ta(' ({n} Änderungen)', { n: freshness.changesInWindow })
      : '';
  const updateLine = ta('Letztes Update: {age}', { age: updateAge }) + changesSuffix;

  return [checkLine, updateLine];
}

export function AdminCoverageMap({ events, getCountryFreshness }: AdminCoverageMapProps) {
  const isDe = getCurrentLocale() === 'de';
  const [radarFilter, setRadarFilter] = useState<AdminRadarFilter>('all');
  const [mapMode, setMapMode] = useState<AdminCoverageMapMode>('coverage');
  const [countriesGeo, setCountriesGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.GeoJSON | null>(null);

  const eventStatsByCountry = useMemo(() => computeCountryEventStats(events), [events]);

  useEffect(() => {
    let cancelled = false;
    fetch('/data/countries-110m.geojson')
      .then((res) => (res.ok ? (res.json() as Promise<GeoJSON.FeatureCollection>) : null))
      .then((geo) => {
        if (!cancelled && geo) setCountriesGeo(geo);
      })
      .catch(() => {
        // graceful fallback without map polygons
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const summary = useMemo(() => {
    let withEvents = 0;
    let monitoredEmpty = 0;
    let notMonitored = 0;
    let ok = 0;
    let overdue = 0;
    let stale = 0;
    let seedOnly = 0;
    let unmonitored = 0;
    if (!countriesGeo) {
      return { withEvents, monitoredEmpty, notMonitored, ok, overdue, stale, seedOnly, unmonitored };
    }
    for (const feature of countriesGeo.features) {
      const iso = String((feature.properties as { iso?: string } | null)?.iso ?? '').toUpperCase();
      if (!iso) continue;
      const monitored = isCountryMonitoredForRadar(iso, radarFilter);
      const count = countEventsForRadar(eventStatsByCountry.get(iso), radarFilter);
      if (monitored && count > 0) withEvents += 1;
      else if (monitored && count === 0) monitoredEmpty += 1;
      else notMonitored += 1;

      if (getCountryFreshness) {
        const level = getCountryFreshness(iso, radarFilter, count).level;
        if (level === 'ok') ok += 1;
        else if (level === 'overdue') overdue += 1;
        else if (level === 'stale') stale += 1;
        else if (level === 'seed-only') seedOnly += 1;
        else unmonitored += 1;
      } else {
        if (monitored) ok += 1;
        else unmonitored += 1;
      }
    }
    return { withEvents, monitoredEmpty, notMonitored, ok, overdue, stale, seedOnly, unmonitored };
  }, [countriesGeo, eventStatsByCountry, radarFilter, getCountryFreshness]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [38, 10],
      zoom: 2,
      minZoom: 2,
      maxZoom: 8,
      worldCopyJump: true,
      zoomControl: false,
    });

    const coveragePane = map.createPane('adminCoveragePane');
    coveragePane.style.zIndex = '250';

    const tileUrl = isDe
      ? 'https://tile.openstreetmap.de/{z}/{x}/{y}.png'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    L.tileLayer(tileUrl, {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 10,
    }).addTo(map);

    L.control.zoom({ position: 'topleft' }).addTo(map);
    mapRef.current = map;

    const rafId = window.requestAnimationFrame(() => map.invalidateSize());
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => map.invalidateSize())
        : null;
    resizeObserver?.observe(container);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      if (layerRef.current) {
        layerRef.current.remove();
        layerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
    };
  }, [isDe]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !countriesGeo) return;

    if (layerRef.current) {
      layerRef.current.remove();
      layerRef.current = null;
    }

    layerRef.current = L.geoJSON(countriesGeo, {
      pane: 'adminCoveragePane',
      style: (feature) => {
        const iso = String((feature?.properties as { iso?: string } | null)?.iso ?? '').toUpperCase();
        const monitored = isCountryMonitoredForRadar(iso, radarFilter);
        const count = countEventsForRadar(eventStatsByCountry.get(iso), radarFilter);
        if (mapMode === 'freshness' && getCountryFreshness) {
          return getFreshnessCountryStyle(getCountryFreshness(iso, radarFilter, count).level);
        }
        return getAdminCountryStyle(monitored, count > 0);
      },
      onEachFeature: (feature, featureLayer) => {
        const props = (feature?.properties ?? {}) as { iso?: string; nameDe?: string; nameEn?: string };
        const iso = String(props.iso ?? '').toUpperCase();
        const name = (isDe ? props.nameDe : props.nameEn) || iso;
        const scope = getCountryMonitoringScope(iso);
        const monitored = isCountryMonitoredForRadar(iso, radarFilter);
        const stats = eventStatsByCountry.get(iso);
        const count = countEventsForRadar(stats, radarFilter);
        const freshness = getCountryFreshness ? getCountryFreshness(iso, radarFilter, count) : null;

        const activeRadars: string[] = [];
        if (scope.wsdc) activeRadars.push('WSDC');
        if (scope.pro) activeRadars.push('Pro');
        if (scope.social) activeRadars.push('Socials');
        if (scope.course) activeRadars.push(ta('Kurse'));

        const statusLine = monitored
          ? count > 0
            ? ta('Aktiv überwacht & Events vorhanden')
            : ta('Aktiv überwacht (aktuell 0 Treffer)')
          : count > 0
            ? ta('Events vorhanden (ohne aktives Radar)')
            : ta('Noch nicht überwacht');

        const eventLine = formatCountryEventSummary(stats) || ta('0 Events');
        const radarLine = activeRadars.join(' · ');
        const freshnessLines = freshness ? formatFreshnessTooltipLines(freshness) : [];

        const htmlParts = [
          `<strong>${escapeTooltipHtml(name)} (${escapeTooltipHtml(iso)})</strong>`,
          `<span>${escapeTooltipHtml(statusLine)}</span>`,
          `<span>${escapeTooltipHtml(eventLine)}</span>`,
          ...freshnessLines.map((line) => `<span style="opacity:.9">${escapeTooltipHtml(line)}</span>`),
          `<span style="opacity:.75">${escapeTooltipHtml(ta('Radar:'))} ${escapeTooltipHtml(radarLine)}</span>`,
        ];

        featureLayer.bindTooltip(htmlParts.join('<br/>'), {
          sticky: true,
          direction: 'top',
          opacity: 0.96,
        });
      },
    }).addTo(map);
  }, [countriesGeo, eventStatsByCountry, radarFilter, mapMode, getCountryFreshness, isDe]);

  const filterButtons: Array<{ key: AdminRadarFilter; label: string }> = [
    { key: 'all', label: ta('Alle Radare') },
    { key: 'wsdc', label: 'WSDC' },
    { key: 'pro', label: 'Pro' },
    { key: 'social', label: 'Socials' },
    { key: 'course', label: ta('Kurse') },
    { key: 'workshop', label: ta('Workshops') },
    { key: 'other', label: ta('Sonstiges') },
  ];

  return (
    <div class="rounded-2xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm overflow-hidden">
      <div class="p-4 sm:p-5 border-b border-wcsNavy-200/80 dark:border-slate-800 flex flex-col gap-3">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="space-y-0.5">
            <h3 class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white flex items-center gap-2">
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
                <path d="M2 12h20" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
              <span>{ta('Crawler-Abdeckungskarte (Monitoring vs. Funde)')}</span>
            </h3>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              {ta('Zeigt aktiv gecrawlte Länder aus src/lib/coverageScope.ts – inklusive Ländern mit aktuell 0 Treffern.')}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            {getCountryFreshness && (
              <div
                class="inline-flex items-center gap-1 p-0.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                role="group"
                aria-label={ta('Kartenmodus')}
              >
                <button
                  type="button"
                  data-coverage-mode="coverage"
                  onClick={() => setMapMode('coverage')}
                  aria-pressed={mapMode === 'coverage'}
                  class={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    mapMode === 'coverage'
                      ? 'bg-wcsNavy-900 text-white dark:bg-slate-200 dark:text-wcsNavy-900 shadow-xs'
                      : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-slate-200'
                  }`}
                >
                  {ta('Abdeckung')}
                </button>
                <button
                  type="button"
                  data-coverage-mode="freshness"
                  onClick={() => setMapMode('freshness')}
                  aria-pressed={mapMode === 'freshness'}
                  class={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    mapMode === 'freshness'
                      ? 'bg-wcsNavy-900 text-white dark:bg-slate-200 dark:text-wcsNavy-900 shadow-xs'
                      : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-slate-200'
                  }`}
                >
                  {ta('Aktualität')}
                </button>
              </div>
            )}

            <div class="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 max-w-full">
              {filterButtons.map((btn) => (
                <button
                  key={btn.key}
                  type="button"
                  data-coverage-filter={btn.key}
                  onClick={() => setRadarFilter(btn.key)}
                  aria-pressed={radarFilter === btn.key}
                  class={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    radarFilter === btn.key
                      ? 'bg-wcsPink-500 text-white shadow-xs'
                      : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-slate-200'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {mapMode === 'freshness' && getCountryFreshness ? (
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold text-wcsNavy-700 dark:text-slate-300">
            <span class="inline-flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-sm bg-[#0D9488]/60 border border-[#0F766E]" aria-hidden="true" />
              {ta('Im Takt')} ({summary.ok})
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-sm bg-[#E11D48]/60 border border-[#BE123C]" aria-hidden="true" />
              {ta('Überfällig')} ({summary.overdue})
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-sm bg-[#EA580C]/55 border border-[#C2410C]" aria-hidden="true" />
              {ta('Lange ohne Update')} ({summary.stale})
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]/55 border border-[#B45309]" aria-hidden="true" />
              {ta('Nur Seed (kein Cron)')} ({summary.seedOnly})
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-sm bg-[#CBD5E1]/60 border border-[#94A3B8]" aria-hidden="true" />
              {ta('Nicht überwacht')} ({summary.unmonitored})
            </span>
          </div>
        ) : (
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold text-wcsNavy-700 dark:text-slate-300">
            <span class="inline-flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-sm bg-[#0D9488]/60 border border-[#0F766E]" aria-hidden="true" />
              {ta('Überwacht & Events')} ({summary.withEvents})
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]/55 border border-[#B45309]" aria-hidden="true" />
              {ta('Überwacht, 0 Treffer')} ({summary.monitoredEmpty})
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-sm bg-[#CBD5E1]/60 border border-[#94A3B8]" aria-hidden="true" />
              {ta('Nicht überwacht')} ({summary.notMonitored})
            </span>
          </div>
        )}
      </div>

      <div class="relative w-full h-[380px] sm:h-[440px] bg-slate-100 dark:bg-wcsNavy-950 overflow-hidden">
        <div
          ref={mapContainerRef}
          id="admin-coverage-map-container"
          class="z-0"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        />
      </div>
    </div>
  );
}
