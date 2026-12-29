import { useMemo, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import { getBcp47Locale, getCurrentLocale } from '../lib/i18n.ts';
import {
  filterSnapshotsByRange,
  formatSignedDelta,
  getSnapshotActiveContinentCount,
  getSnapshotContinentTotal,
  getSnapshotCountriesWithSocials,
  type StatsHistorySnapshot,
  type StatsTimelineRange,
} from '../lib/statsHistory.ts';

type ChartMetricTab = 'growth' | 'continents' | 'categories' | 'coverage' | 'quality';

interface SeriesSpec {
  id: string;
  label: string;
  strokeClass: string;
  dotClass: string;
  fillClass?: string;
  getValue: (s: StatsHistorySnapshot) => number;
}

const SERIES_BY_TAB: Record<ChartMetricTab, SeriesSpec[]> = {
  growth: [
    {
      id: 'total',
      label: 'Aktive Angebote',
      strokeClass: 'text-wcsNavy-700 dark:text-slate-200',
      dotClass: 'bg-wcsNavy-700 dark:bg-slate-200',
      fillClass: 'text-wcsNavy-500/10 dark:text-slate-200/10',
      getValue: (s) => s.totals.total,
    },
    {
      id: 'socials',
      label: 'Socials & Partys',
      strokeClass: 'text-wcsPink-500 dark:text-wcsPink-400',
      dotClass: 'bg-wcsPink-500 dark:bg-wcsPink-400',
      fillClass: 'text-wcsPink-500/10 dark:text-wcsPink-400/10',
      getValue: (s) => s.totals.socialsTotal,
    },
    {
      id: 'cities',
      label: 'Städte weltweit',
      strokeClass: 'text-teal-600 dark:text-teal-400',
      dotClass: 'bg-teal-600 dark:bg-teal-400',
      getValue: (s) => s.coverage.cities,
    },
  ],
  continents: [
    {
      id: 'eu',
      label: 'Europa',
      strokeClass: 'text-sky-600 dark:text-sky-400',
      dotClass: 'bg-sky-600 dark:bg-sky-400',
      getValue: (s) => getSnapshotContinentTotal(s, 'eu'),
    },
    {
      id: 'na',
      label: 'Nordamerika',
      strokeClass: 'text-wcsPink-500 dark:text-wcsPink-400',
      dotClass: 'bg-wcsPink-500 dark:bg-wcsPink-400',
      getValue: (s) => getSnapshotContinentTotal(s, 'na'),
    },
    {
      id: 'as',
      label: 'Asien',
      strokeClass: 'text-amber-600 dark:text-amber-400',
      dotClass: 'bg-amber-600 dark:bg-amber-400',
      getValue: (s) => getSnapshotContinentTotal(s, 'as'),
    },
    {
      id: 'oc',
      label: 'Ozeanien',
      strokeClass: 'text-teal-600 dark:text-teal-400',
      dotClass: 'bg-teal-600 dark:bg-teal-400',
      getValue: (s) => getSnapshotContinentTotal(s, 'oc'),
    },
    {
      id: 'sa',
      label: 'Südamerika',
      strokeClass: 'text-violet-600 dark:text-violet-400',
      dotClass: 'bg-violet-600 dark:bg-violet-400',
      getValue: (s) => getSnapshotContinentTotal(s, 'sa'),
    },
    {
      id: 'af',
      label: 'Afrika',
      strokeClass: 'text-rose-600 dark:text-rose-400',
      dotClass: 'bg-rose-600 dark:bg-rose-400',
      getValue: (s) => getSnapshotContinentTotal(s, 'af'),
    },
  ],
  categories: [
    {
      id: 'kurse',
      label: 'Kurse',
      strokeClass: 'text-sky-600 dark:text-sky-400',
      dotClass: 'bg-sky-600 dark:bg-sky-400',
      getValue: (s) => s.totals.kurse,
    },
    {
      id: 'workshops',
      label: 'Workshops',
      strokeClass: 'text-amber-600 dark:text-amber-400',
      dotClass: 'bg-amber-600 dark:bg-amber-400',
      getValue: (s) => s.totals.workshops,
    },
    {
      id: 'wsdc',
      label: 'WSDC',
      strokeClass: 'text-violet-600 dark:text-violet-400',
      dotClass: 'bg-violet-600 dark:bg-violet-400',
      getValue: (s) => s.totals.wsdcEvents,
    },
    {
      id: 'pro',
      label: 'Pro-Events',
      strokeClass: 'text-emerald-600 dark:text-emerald-400',
      dotClass: 'bg-emerald-600 dark:bg-emerald-400',
      getValue: (s) => s.totals.proEvents,
    },
  ],
  coverage: [
    {
      id: 'countries',
      label: 'Länder weltweit',
      strokeClass: 'text-emerald-600 dark:text-emerald-400',
      dotClass: 'bg-emerald-600 dark:bg-emerald-400',
      fillClass: 'text-emerald-500/10 dark:text-emerald-400/10',
      getValue: (s) => s.coverage.countries,
    },
    {
      id: 'countries-socials',
      label: 'Länder mit Socials',
      strokeClass: 'text-wcsPink-500 dark:text-wcsPink-400',
      dotClass: 'bg-wcsPink-500 dark:bg-wcsPink-400',
      getValue: (s) => getSnapshotCountriesWithSocials(s),
    },
    {
      id: 'continents-active',
      label: 'Aktive Kontinente',
      strokeClass: 'text-violet-600 dark:text-violet-400',
      dotClass: 'bg-violet-600 dark:bg-violet-400',
      getValue: (s) => getSnapshotActiveContinentCount(s),
    },
  ],
  quality: [
    {
      id: 'city-fallback',
      label: 'City-Fallback-Koords',
      strokeClass: 'text-sky-600 dark:text-sky-400',
      dotClass: 'bg-sky-600 dark:bg-sky-400',
      getValue: (s) => s.quality.cityFallbackCoords,
    },
    {
      id: 'missing-coords',
      label: 'Ohne Koordinaten',
      strokeClass: 'text-rose-600 dark:text-rose-400',
      dotClass: 'bg-rose-600 dark:bg-rose-400',
      getValue: (s) => s.quality.missingCoords,
    },
    {
      id: 'missing-desc',
      label: 'Ohne Beschreibung',
      strokeClass: 'text-amber-600 dark:text-amber-400',
      dotClass: 'bg-amber-600 dark:bg-amber-400',
      getValue: (s) => s.quality.missingDescription,
    },
    {
      id: 'missing-links',
      label: 'Ohne Link',
      strokeClass: 'text-indigo-600 dark:text-indigo-400',
      dotClass: 'bg-indigo-600 dark:bg-indigo-400',
      getValue: (s) => s.quality.missingLinks,
    },
  ],
};

const TAB_LABELS: { id: ChartMetricTab; label: string }[] = [
  { id: 'growth', label: 'Bestand & Socials' },
  { id: 'continents', label: 'Kontinente' },
  { id: 'categories', label: 'Kategorien' },
  { id: 'coverage', label: 'Globale Reichweite' },
  { id: 'quality', label: 'Datenqualität' },
];

const RANGE_OPTIONS: { id: StatsTimelineRange; label: string }[] = [
  { id: '14d', label: '14T' },
  { id: '30d', label: '30T' },
  { id: '90d', label: '90T' },
  { id: 'all', label: 'Alle' },
];

function formatShortDateDe(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.`;
}

function formatFullDateDe(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

function niceUpperBound(maxValue: number): number {
  if (maxValue <= 4) return 4;
  if (maxValue <= 10) return Math.ceil(maxValue / 2) * 2;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue)));
  const normalized = maxValue / magnitude;
  const step = normalized <= 2 ? 0.5 : normalized <= 5 ? 1 : 2;
  return Math.ceil(normalized / step) * step * magnitude;
}

interface StatsTimelineChartProps {
  snapshots: readonly StatsHistorySnapshot[];
}

export function StatsTimelineChart({ snapshots }: StatsTimelineChartProps) {
  const [metricTab, setMetricTab] = useState<ChartMetricTab>('growth');
  const [range, setRange] = useState<StatsTimelineRange>('30d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hiddenSeriesIds, setHiddenSeriesIds] = useState<string[]>([]);

  const visibleSnapshots = useMemo(
    () => filterSnapshotsByRange(snapshots, range),
    [snapshots, range],
  );

  const series = SERIES_BY_TAB[metricTab];
  const activeSeries = useMemo(() => {
    const visible = series.filter((s) => !hiddenSeriesIds.includes(s.id));
    return visible.length > 0 ? visible : series;
  }, [series, hiddenSeriesIds]);

  const toggleSeries = (seriesId: string) => {
    setHiddenSeriesIds((prev) => {
      if (prev.includes(seriesId)) {
        return prev.filter((id) => id !== seriesId);
      }
      const remaining = series.filter((s) => s.id !== seriesId && !prev.includes(s.id));
      if (remaining.length === 0) return prev;
      return [...prev, seriesId];
    });
  };

  const chartGeometry = useMemo(() => {
    const width = 680;
    const height = 216;
    const padLeft = 42;
    const padRight = 18;
    const padTop = 16;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    let rawMax = 0;
    for (const snap of visibleSnapshots) {
      for (const s of activeSeries) {
        const val = s.getValue(snap);
        if (val > rawMax) rawMax = val;
      }
    }
    const yMax = niceUpperBound(rawMax);
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      value: Math.round(yMax * ratio),
      y: padTop + plotH * (1 - ratio),
    }));

    const count = visibleSnapshots.length;
    const xForIndex = (idx: number) => {
      if (count <= 1) return padLeft + plotW / 2;
      return padLeft + (idx / (count - 1)) * plotW;
    };
    const yForValue = (val: number) => {
      if (yMax <= 0) return padTop + plotH;
      return padTop + plotH - (val / yMax) * plotH;
    };

    const maxXLabels = 6;
    const xLabelIndices = new Set<number>();
    if (count > 0) {
      if (count <= maxXLabels) {
        for (let i = 0; i < count; i += 1) xLabelIndices.add(i);
      } else {
        xLabelIndices.add(0);
        xLabelIndices.add(count - 1);
        for (let step = 1; step < maxXLabels - 1; step += 1) {
          xLabelIndices.add(Math.round((step / (maxXLabels - 1)) * (count - 1)));
        }
      }
    }

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      yMax,
      yTicks,
      xForIndex,
      yForValue,
      xLabelIndices,
    };
  }, [visibleSnapshots, activeSeries]);

  if (visibleSnapshots.length === 0) {
    return null;
  }

  const activeIdx =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < visibleSnapshots.length
      ? hoveredIdx
      : visibleSnapshots.length - 1;
  const activeSnap = visibleSnapshots[activeIdx];
  const firstSnap = visibleSnapshots[0];
  const hasSpan = visibleSnapshots.length >= 2;

  return (
    <section
      id="stats-timeline-section"
      class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 space-y-4"
    >
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-extrabold text-wcsNavy-900 dark:text-white">
            {ta('Entwicklung im Zeitverlauf')}
          </h2>
          <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
            {ta('Tägliche Snapshots aus')}{' '}
            <code class="text-[11px] px-1 py-0.5 rounded bg-wcsNavy-200/70 dark:bg-slate-800">stats-history.json</code>{' '}
            {snapshots.length === 1
              ? ta('(1 Tag erfasst)')
              : ta('({n} Tage erfasst)', { n: snapshots.length })}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          {/* Metrik-Tabs */}
          <div
            role="tablist"
            aria-label={ta('Verlaufs-Metrik wählen')}
            class="grid grid-cols-2 sm:inline-flex rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700 p-0.5"
          >
            {TAB_LABELS.map((tab) => {
              const selected = metricTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-timeline-tab={tab.id}
                  onClick={() => {
                    setMetricTab(tab.id);
                    setHiddenSeriesIds([]);
                  }}
                  class={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-wcsPink-500 text-white shadow-xs'
                      : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-slate-200'
                  }`}
                >
                  {ta(tab.label)}
                </button>
              );
            })}
          </div>

          {/* Zeitraum-Filter */}
          <div
            role="group"
            aria-label={ta('Zeitraum wählen')}
            class="inline-flex rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700 p-0.5"
          >
            {RANGE_OPTIONS.map((opt) => {
              const selected = range === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={selected}
                  data-timeline-range={opt.id}
                  onClick={() => {
                    setRange(opt.id);
                    setHoveredIdx(null);
                  }}
                  class={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900 shadow-xs'
                      : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-slate-200'
                  }`}
                >
                  {ta(opt.label)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legende & aktiver Datenpunkt */}
      <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/60 border border-wcsNavy-200/70 dark:border-slate-700/70 px-3 py-2 text-xs">
        <div class="font-bold text-wcsNavy-800 dark:text-slate-200">
          {ta('Stand {date}', { date: formatFullDateDe(activeSnap.date) })}
          {hoveredIdx === null && visibleSnapshots.length > 1 && (
            <span class="ml-1.5 text-[11px] font-normal text-wcsNavy-500 dark:text-slate-400">
              {ta('(aktuellster Tag – zum Vergleichen über Kurve fahren)')}
            </span>
          )}
        </div>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          {series.map((s) => {
            const val = s.getValue(activeSnap);
            const spanDiff = hasSpan ? val - s.getValue(firstSnap) : null;
            const isHidden = hiddenSeriesIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={!isHidden}
                data-timeline-series={s.id}
                title={ta('Serie ein-/ausblenden')}
                onClick={() => toggleSeries(s.id)}
                class={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-opacity hover:bg-wcsNavy-200/60 dark:hover:bg-slate-800/80 ${
                  isHidden ? 'opacity-45 line-through' : ''
                }`}
              >
                <span class={`w-2.5 h-2.5 rounded-full shrink-0 ${s.dotClass}`} />
                <span class="text-wcsNavy-600 dark:text-slate-400">{ta(s.label)}:</span>
                <strong class="text-wcsNavy-900 dark:text-white tabular-nums">
                  {val.toLocaleString(getBcp47Locale(getCurrentLocale()))}
                </strong>
                {spanDiff !== null && activeIdx === visibleSnapshots.length - 1 && (
                  <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                    ({formatSignedDelta(spanDiff)})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline-SVG-Liniendiagramm */}
      <div class="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
          class="w-full h-auto min-w-[320px] select-none"
          role="img"
          aria-label={ta('Zeitverlauf {label}', { label: ta(TAB_LABELS.find((t) => t.id === metricTab)?.label ?? '') })}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Horizontale Grid-Linien & Y-Achse */}
          {chartGeometry.yTicks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={chartGeometry.padLeft}
                x2={chartGeometry.width - chartGeometry.padRight}
                y1={tick.y}
                y2={tick.y}
                class="stroke-wcsNavy-200 dark:stroke-slate-700/80"
                stroke-width="1"
                stroke-dasharray={tick.value === 0 ? undefined : '3 3'}
              />
              <text
                x={chartGeometry.padLeft - 8}
                y={tick.y + 3.5}
                text-anchor="end"
                class="fill-wcsNavy-500 dark:fill-slate-400 text-[10px] font-medium tabular-nums"
              >
                {tick.value}
              </text>
            </g>
          ))}

          {/* Vertikale Hilfslinie für ausgewählten Tag */}
          <line
            x1={chartGeometry.xForIndex(activeIdx)}
            x2={chartGeometry.xForIndex(activeIdx)}
            y1={chartGeometry.padTop}
            y2={chartGeometry.padTop + chartGeometry.plotH}
            class="stroke-wcsNavy-300 dark:stroke-slate-600"
            stroke-width="1"
            stroke-dasharray="2 2"
          />

          {/* Flächen & Linien je Serie */}
          {activeSeries.map((s) => {
            const points = visibleSnapshots.map((snap, idx) => ({
              x: chartGeometry.xForIndex(idx),
              y: chartGeometry.yForValue(s.getValue(snap)),
            }));
            const lineD = points
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
              .join(' ');
            const baselineY = chartGeometry.padTop + chartGeometry.plotH;
            const areaD =
              points.length >= 2 && s.fillClass
                ? `${lineD} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
                : '';

            return (
              <g key={s.id}>
                {areaD && s.fillClass && (
                  <path d={areaD} class={s.fillClass} fill="currentColor" />
                )}
                {points.length >= 2 && (
                  <path
                    d={lineD}
                    fill="none"
                    class={s.strokeClass}
                    stroke="currentColor"
                    stroke-width="2.25"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                )}
                {points.map((p, idx) => {
                  const isActive = idx === activeIdx;
                  const showPoint = isActive || visibleSnapshots.length <= 20;
                  if (!showPoint) return null;
                  return (
                    <circle
                      key={`${s.id}-${visibleSnapshots[idx].date}`}
                      cx={p.x}
                      cy={p.y}
                      r={isActive ? 4.5 : 2.8}
                      class={s.strokeClass}
                      fill="currentColor"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* X-Achsen-Datumslabels */}
          {visibleSnapshots.map((snap, idx) => {
            if (!chartGeometry.xLabelIndices.has(idx)) return null;
            return (
              <text
                key={`x-${snap.date}`}
                x={chartGeometry.xForIndex(idx)}
                y={chartGeometry.height - 8}
                text-anchor="middle"
                class="fill-wcsNavy-500 dark:fill-slate-400 text-[10px] font-medium tabular-nums"
              >
                {formatShortDateDe(snap.date)}
              </text>
            );
          })}

          {/* Interaktive Hit-Bereiche pro Tag */}
          {visibleSnapshots.map((snap, idx) => {
            const x = chartGeometry.xForIndex(idx);
            const prevX = idx > 0 ? chartGeometry.xForIndex(idx - 1) : chartGeometry.padLeft;
            const nextX =
              idx < visibleSnapshots.length - 1
                ? chartGeometry.xForIndex(idx + 1)
                : chartGeometry.width - chartGeometry.padRight;
            const left = idx === 0 ? chartGeometry.padLeft : (prevX + x) / 2;
            const right =
              idx === visibleSnapshots.length - 1
                ? chartGeometry.width - chartGeometry.padRight
                : (x + nextX) / 2;
            return (
              <rect
                key={`hit-${snap.date}`}
                x={left}
                y={chartGeometry.padTop}
                width={Math.max(8, right - left)}
                height={chartGeometry.plotH}
                fill="transparent"
                class="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx(idx)}
              />
            );
          })}
        </svg>
      </div>

      {visibleSnapshots.length < 3 && (
        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
          {ta('Die Zeitreihe wächst automatisch mit jedem täglichen Daten-Sync – schon nach wenigen Tagen werden Trends und Seeding-Effekte klar sichtbar.')}
        </p>
      )}
    </section>
  );
}
