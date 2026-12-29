import { useMemo, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import { getContinentLabel, type ContinentCode } from '../lib/geo.ts';
import { getBcp47Locale, getCurrentLocale } from '../lib/i18n.ts';
import {
  computeTimelineMomentumSummary,
  filterSnapshotsByRange,
  formatSignedDelta,
  getSnapshotActiveContinentCount,
  getSnapshotContinentTotal,
  getSnapshotCountriesWithSocials,
  type StatsHistorySnapshot,
  type StatsTimelineRange,
} from '../lib/statsHistory.ts';

type ChartModeTab = 'momentum' | 'mix' | 'continents' | 'reach';
type StackScaleMode = 'abs' | 'pct';

interface StackSeriesSpec {
  id: string;
  label: string;
  color: string;
  getValue: (s: StatsHistorySnapshot) => number;
}

const CATEGORY_STACK_SERIES: StackSeriesSpec[] = [
  { id: 'kurse', label: 'Kurse', color: '#0ea5e9', getValue: (s) => s.totals.kurse },
  { id: 'socials', label: 'Partys / Socials', color: '#E83E8C', getValue: (s) => s.totals.socials },
  { id: 'wsdc', label: 'WSDC', color: '#7c3aed', getValue: (s) => s.totals.wsdcEvents },
  { id: 'workshops', label: 'Workshops', color: '#f59e0b', getValue: (s) => s.totals.workshops },
  {
    id: 'other',
    label: 'Fest./Sonst.',
    color: '#4f46e5',
    getValue: (s) => s.totals.festivals + s.totals.sonstiges,
  },
];

const CONTINENT_META: Array<{ id: ContinentCode; color: string }> = [
  { id: 'eu', color: '#0ea5e9' },
  { id: 'na', color: '#E83E8C' },
  { id: 'as', color: '#f59e0b' },
  { id: 'oc', color: '#0d9488' },
  { id: 'sa', color: '#7c3aed' },
  { id: 'af', color: '#f43f5e' },
];

const CONTINENT_STACK_SERIES: StackSeriesSpec[] = CONTINENT_META.map((c) => ({
  id: c.id,
  label: getContinentLabel(c.id, 'de'),
  color: c.color,
  getValue: (s) => getSnapshotContinentTotal(s, c.id),
}));

const MODE_TABS: Array<{ id: ChartModeTab; label: string }> = [
  { id: 'momentum', label: 'Wachstum & Wellen' },
  { id: 'mix', label: 'Kategorie-Mix' },
  { id: 'continents', label: 'Globalisierung' },
  { id: 'reach', label: 'Globale Reichweite' },
];

const RANGE_OPTIONS: Array<{ id: StatsTimelineRange; label: string }> = [
  { id: '7d', label: '7T' },
  { id: '14d', label: '14T' },
  { id: '30d', label: '30T' },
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
  const [mode, setMode] = useState<ChartModeTab>('momentum');
  const [range, setRange] = useState<StatsTimelineRange>('30d');
  const [scaleMode, setScaleMode] = useState<StackScaleMode>('abs');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hiddenSeriesIds, setHiddenSeriesIds] = useState<string[]>([]);

  const locale = getCurrentLocale();
  const bcp47 = getBcp47Locale(locale);
  const fmt = (n: number) => n.toLocaleString(bcp47);

  const visibleSnapshots = useMemo(
    () => filterSnapshotsByRange(snapshots, range),
    [snapshots, range],
  );

  const momentum = useMemo(
    () => computeTimelineMomentumSummary(visibleSnapshots),
    [visibleSnapshots],
  );

  const stackSeries = mode === 'mix' ? CATEGORY_STACK_SERIES : CONTINENT_STACK_SERIES;
  const activeStackSeries = useMemo(() => {
    const visible = stackSeries.filter((s) => !hiddenSeriesIds.includes(s.id));
    return visible.length > 0 ? visible : stackSeries;
  }, [stackSeries, hiddenSeriesIds]);

  const excludeEuActive = mode === 'continents' && hiddenSeriesIds.includes('eu');

  const toggleStackSeries = (seriesId: string) => {
    setHiddenSeriesIds((prev) => {
      if (prev.includes(seriesId)) {
        return prev.filter((id) => id !== seriesId);
      }
      const remaining = stackSeries.filter((s) => s.id !== seriesId && !prev.includes(s.id));
      if (remaining.length === 0) return prev;
      return [...prev, seriesId];
    });
  };

  const toggleExcludeEu = () => {
    setHiddenSeriesIds((prev) =>
      prev.includes('eu') ? prev.filter((id) => id !== 'eu') : [...prev, 'eu'],
    );
  };

  const geometry = useMemo(() => {
    const width = 720;
    const height = 240;
    const padLeft = 46;
    const padRight = mode === 'reach' || mode === 'momentum' ? 44 : 18;
    const padTop = 18;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const count = visibleSnapshots.length;

    const xForIndex = (idx: number) => {
      if (count <= 1) return padLeft + plotW / 2;
      return padLeft + (idx / (count - 1)) * plotW;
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

    return { width, height, padLeft, padRight, padTop, padBottom, plotW, plotH, xForIndex, xLabelIndices };
  }, [visibleSnapshots.length, mode]);

  if (visibleSnapshots.length === 0) {
    return null;
  }

  const activeIdx =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < visibleSnapshots.length
      ? hoveredIdx
      : visibleSnapshots.length - 1;
  const activeSnap = visibleSnapshots[activeIdx];
  const prevSnap = activeIdx > 0 ? visibleSnapshots[activeIdx - 1] : null;
  const activeDayDelta = prevSnap ? activeSnap.totals.total - prevSnap.totals.total : 0;
  const firstSnap = visibleSnapshots[0];
  const lastSnap = visibleSnapshots[visibleSnapshots.length - 1];

  const { width, height, padLeft, padRight, padTop, plotW, plotH, xForIndex, xLabelIndices } = geometry;
  const baselineY = padTop + plotH;

  // --- Mode 1: Momentum Combo (Daily Delta Bars + Cumulative Total Line) ---
  const momentumData = (() => {
    if (mode !== 'momentum') return null;
    const maxTotal = niceUpperBound(Math.max(...visibleSnapshots.map((s) => s.totals.total), 0));
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
      value: Math.round(maxTotal * r),
      y: padTop + plotH * (1 - r),
    }));
    const deltas = visibleSnapshots.map((s, i) =>
      i === 0 ? 0 : s.totals.total - visibleSnapshots[i - 1].totals.total,
    );
    const maxAbsDelta = Math.max(10, ...deltas.map((d) => Math.abs(d)));
    const deltaBarMaxH = plotH * 0.44;
    const yForTotal = (val: number) => padTop + plotH - (val / Math.max(maxTotal, 1)) * plotH;
    const points = visibleSnapshots.map((s, i) => ({ x: xForIndex(i), y: yForTotal(s.totals.total) }));
    const lineD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaD =
      points.length >= 2
        ? `${lineD} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
        : '';
    const barW = Math.min(28, Math.max(6, (plotW / Math.max(visibleSnapshots.length, 1)) * 0.56));
    return { maxTotal, yTicks, deltas, maxAbsDelta, deltaBarMaxH, points, lineD, areaD, barW };
  })();

  // --- Mode 2 & 3: Stacked Area (Categories / Continents) ---
  const stackedData = (() => {
    if (mode !== 'mix' && mode !== 'continents') return null;
    const totals = visibleSnapshots.map((snap) =>
      activeStackSeries.reduce((acc, s) => acc + Math.max(0, s.getValue(snap)), 0),
    );
    const yMax = scaleMode === 'pct' ? 100 : niceUpperBound(Math.max(...totals, 0));
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
      value: scaleMode === 'pct' ? Math.round(100 * r) : Math.round(yMax * r),
      y: padTop + plotH * (1 - r),
    }));
    const yForVal = (v: number) => padTop + plotH - (v / Math.max(yMax, 1)) * plotH;

    const cumulative = visibleSnapshots.map(() => 0);
    const bands = activeStackSeries.map((spec) => {
      const lower: Array<{ x: number; y: number }> = [];
      const upper: Array<{ x: number; y: number }> = [];
      visibleSnapshots.forEach((snap, idx) => {
        const raw = Math.max(0, spec.getValue(snap));
        const val = scaleMode === 'pct' ? (totals[idx] > 0 ? (raw / totals[idx]) * 100 : 0) : raw;
        const x = xForIndex(idx);
        lower.push({ x, y: yForVal(cumulative[idx]) });
        cumulative[idx] += val;
        upper.push({ x, y: yForVal(cumulative[idx]) });
      });
      const pathD =
        visibleSnapshots.length >= 2
          ? [
              ...upper.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`),
              ...[...lower].reverse().map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`),
              'Z',
            ].join(' ')
          : '';
      return { spec, pathD, upper };
    });

    return { totals, yTicks, bands };
  })();

  // --- Mode 4: Dual-Axis Reach (Cities left, Countries & Countries with Socials right) ---
  const reachData = (() => {
    if (mode !== 'reach') return null;
    const citiesArr = visibleSnapshots.map((s) => s.coverage.cities);
    const countriesArr = visibleSnapshots.map((s) => s.coverage.countries);
    const socCountriesArr = visibleSnapshots.map((s) => getSnapshotCountriesWithSocials(s));

    const leftMax = niceUpperBound(Math.max(...citiesArr, 0));
    const rightMax = niceUpperBound(Math.max(...countriesArr, ...socCountriesArr, 0));

    const leftTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
      value: Math.round(leftMax * r),
      y: padTop + plotH * (1 - r),
    }));
    const rightTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
      value: Math.round(rightMax * r),
      y: padTop + plotH * (1 - r),
    }));

    const makeLine = (values: number[], maxV: number) => {
      const pts = values.map((v, i) => ({
        x: xForIndex(i),
        y: padTop + plotH - (v / Math.max(maxV, 1)) * plotH,
      }));
      const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      return { pts, d };
    };

    return {
      leftTicks,
      rightTicks,
      cities: makeLine(citiesArr, leftMax),
      countries: makeLine(countriesArr, rightMax),
      socCountries: makeLine(socCountriesArr, rightMax),
    };
  })();

  return (
    <section
      id="stats-timeline-section"
      class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 space-y-4"
    >
      {/* Header & Controls */}
      <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div class="space-y-0.5">
          <h2 class="inline-flex items-center gap-2 text-base font-extrabold text-wcsNavy-900 dark:text-white">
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
              <path d="M3 17l6-6 4 4 8-8" />
              <path d="M17 7h4v4" />
            </svg>
            {ta('Wachstum & Dynamik')}
          </h2>
          <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
            {snapshots.length === 1
              ? ta('1 Tag erfasst')
              : ta('{n} Tage erfasst', { n: snapshots.length })}{' '}
            · {formatShortDateDe(firstSnap.date)} – {formatFullDateDe(lastSnap.date)}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          {/* Modus-Tabs */}
          <div
            role="tablist"
            aria-label={ta('Ansicht wählen')}
            class="grid grid-cols-2 sm:inline-flex rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700 p-0.5"
          >
            {MODE_TABS.map((tab) => {
              const selected = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-timeline-tab={tab.id}
                  onClick={() => {
                    setMode(tab.id);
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

      {/* 4 Momentum Pulse Cards */}
      {momentum && (
        <div id="stats-momentum-kpis" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div class="rounded-xl bg-white dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3.5 space-y-1">
            <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
              {ta('Netto-Wachstum')}
            </div>
            <div
              class={`text-xl font-extrabold tabular-nums ${
                momentum.netTotal > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : momentum.netTotal < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-wcsNavy-900 dark:text-white'
              }`}
            >
              {formatSignedDelta(momentum.netTotal)}
            </div>
            <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
              {momentum.pctTotal !== null
                ? ta('{pct} seit {date}', {
                    pct: `${formatSignedDelta(momentum.pctTotal)} %`,
                    date: formatShortDateDe(momentum.firstDate),
                  })
                : ta('seit {date}', { date: formatShortDateDe(momentum.firstDate) })}
            </p>
          </div>

          <div class="rounded-xl bg-white dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3.5 space-y-1">
            <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
              {ta('Ø Tempo / Tag')}
            </div>
            <div class="text-xl font-extrabold text-wcsNavy-900 dark:text-white tabular-nums">
              {formatSignedDelta(momentum.avgPerDay)} / {ta('Tag')}
            </div>
            <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
              {momentum.peakDay
                ? ta('Peak: {date} ({delta})', {
                    date: formatShortDateDe(momentum.peakDay.date),
                    delta: formatSignedDelta(momentum.peakDay.delta),
                  })
                : ta('—')}
            </p>
          </div>

          <div class="rounded-xl bg-white dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3.5 space-y-1">
            <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
              {ta('Stärkster Treiber')}
            </div>
            <div class="text-base font-extrabold text-wcsNavy-900 dark:text-white tabular-nums truncate">
              {momentum.topCategoryDriver
                ? `${ta(momentum.topCategoryDriver.label)} ${formatSignedDelta(momentum.topCategoryDriver.delta)}`
                : '±0'}
            </div>
            <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums truncate">
              {momentum.topContinentDriver
                ? `${ta(getContinentLabel(momentum.topContinentDriver.continentCode, 'de'))} ${formatSignedDelta(momentum.topContinentDriver.delta)}`
                : ta('Kein Zuwachs im Zeitraum')}
            </p>
          </div>

          <div class="rounded-xl bg-white dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3.5 space-y-1">
            <div class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
              {ta('Neue Reichweite')}
            </div>
            <div class="text-base font-extrabold text-wcsNavy-900 dark:text-white tabular-nums">
              {ta('{countries} Länder · {cities} Städte', {
                countries: formatSignedDelta(momentum.countriesDelta),
                cities: formatSignedDelta(momentum.citiesDelta),
              })}
            </div>
            <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
              {ta('Länder mit Socials: {delta}', {
                delta: formatSignedDelta(momentum.countriesWithSocialsDelta),
              })}
            </p>
          </div>
        </div>
      )}

      {/* Kontextuelle Steuerung + Tag-Inspector */}
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 rounded-xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/60 border border-wcsNavy-200/70 dark:border-slate-700/70 px-3 py-2 text-xs">
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <strong class="text-wcsNavy-900 dark:text-white">
            {ta('Stand {date}', { date: formatFullDateDe(activeSnap.date) })}
          </strong>
          {mode === 'momentum' && (
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
              <span>
                {ta('Bestand')}: <strong class="text-wcsNavy-900 dark:text-white">{fmt(activeSnap.totals.total)}</strong>
              </span>
              {prevSnap && (
                <span
                  class={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                    activeDayDelta > 0
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                      : activeDayDelta < 0
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                        : 'bg-wcsNavy-200/70 text-wcsNavy-700 dark:bg-slate-700 dark:text-slate-300'
                  }`}
                >
                  {formatSignedDelta(activeDayDelta)}
                </span>
              )}
              <span class="text-wcsNavy-600 dark:text-slate-400">
                {ta('Kurse')} <strong class="text-wcsNavy-900 dark:text-slate-200">{fmt(activeSnap.totals.kurse)}</strong>
              </span>
              <span class="text-wcsNavy-600 dark:text-slate-400">
                {ta('Socials')} <strong class="text-wcsNavy-900 dark:text-slate-200">{fmt(activeSnap.totals.socialsTotal)}</strong>
              </span>
              <span class="text-wcsNavy-600 dark:text-slate-400">
                {ta('WSDC')} <strong class="text-wcsNavy-900 dark:text-slate-200">{fmt(activeSnap.totals.wsdcEvents)}</strong>
              </span>
            </div>
          )}

          {mode === 'reach' && (
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
              <span class="inline-flex items-center gap-1">
                <span class="w-2 h-2 rounded-full bg-teal-600 dark:bg-teal-400" />
                {ta('Städte')}: <strong class="text-wcsNavy-900 dark:text-white">{fmt(activeSnap.coverage.cities)}</strong>
              </span>
              <span class="inline-flex items-center gap-1">
                <span class="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                {ta('Länder')}: <strong class="text-wcsNavy-900 dark:text-white">{fmt(activeSnap.coverage.countries)}</strong>
              </span>
              <span class="inline-flex items-center gap-1">
                <span class="w-2 h-2 rounded-full bg-wcsPink-500" />
                {ta('Länder mit Socials')}:{' '}
                <strong class="text-wcsNavy-900 dark:text-white">{fmt(getSnapshotCountriesWithSocials(activeSnap))}</strong>
              </span>
              <span class="text-wcsNavy-600 dark:text-slate-400">
                {ta('Aktive Kontinente')}:{' '}
                <strong class="text-wcsNavy-900 dark:text-slate-200">
                  {getSnapshotActiveContinentCount(activeSnap)}/6
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* Kontext-Schalter für Stacked-Ansichten */}
        {(mode === 'mix' || mode === 'continents') && (
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            {mode === 'continents' && (
              <button
                type="button"
                aria-pressed={excludeEuActive}
                data-timeline-exclude-eu="true"
                onClick={toggleExcludeEu}
                class={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  excludeEuActive
                    ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                    : 'bg-white dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                }`}
              >
                {ta('Ohne Europa')}
              </button>
            )}
            <div
              role="group"
              aria-label={ta('Skalierung wählen')}
              class="inline-flex rounded-lg bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5"
            >
              <button
                type="button"
                aria-pressed={scaleMode === 'abs'}
                data-timeline-scale="abs"
                onClick={() => setScaleMode('abs')}
                class={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  scaleMode === 'abs'
                    ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900'
                    : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white'
                }`}
              >
                {ta('Absolut')}
              </button>
              <button
                type="button"
                aria-pressed={scaleMode === 'pct'}
                data-timeline-scale="pct"
                onClick={() => setScaleMode('pct')}
                class={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  scaleMode === 'pct'
                    ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900'
                    : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white'
                }`}
              >
                {ta('Anteil %')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Klickbare Serien-Legende für Stacked-Ansichten */}
      {(mode === 'mix' || mode === 'continents') && stackedData && (
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
          {stackSeries.map((s) => {
            const val = s.getValue(activeSnap);
            const activeSum = stackedData.totals[activeIdx] || 0;
            const sharePct = activeSum > 0 ? Math.round((val / activeSum) * 100) : 0;
            const isHidden = hiddenSeriesIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={!isHidden}
                data-timeline-series={s.id}
                title={ta('Serie ein-/ausblenden')}
                onClick={() => toggleStackSeries(s.id)}
                class={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 transition-all cursor-pointer tabular-nums ${
                  isHidden
                    ? 'opacity-45 line-through bg-transparent border-wcsNavy-200 dark:border-slate-700'
                    : 'bg-white dark:bg-wcsNavy-900/70 border-wcsNavy-200/80 dark:border-slate-700/80 hover:border-wcsPink-500'
                }`}
              >
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                <span class="text-wcsNavy-700 dark:text-slate-300 font-semibold">{ta(s.label)}</span>
                <strong class="text-wcsNavy-900 dark:text-white">{fmt(val)}</strong>
                {!isHidden && (
                  <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">({sharePct}%)</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Inline-SVG-Chart */}
      <div class="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          class="w-full h-auto min-w-[320px] select-none"
          role="img"
          aria-label={ta('Zeitverlauf {label}', {
            label: ta(MODE_TABS.find((t) => t.id === mode)?.label ?? ''),
          })}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Mode 1: Momentum Combo */}
          {mode === 'momentum' && momentumData && (
            <>
              {momentumData.yTicks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={tick.y}
                    y2={tick.y}
                    class="stroke-wcsNavy-200 dark:stroke-slate-700/80"
                    stroke-width="1"
                    stroke-dasharray={tick.value === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={padLeft - 8}
                    y={tick.y + 3.5}
                    text-anchor="end"
                    class="fill-wcsNavy-500 dark:fill-slate-400 text-[10px] font-medium tabular-nums"
                  >
                    {tick.value}
                  </text>
                </g>
              ))}

              {/* Right-axis peak delta hint */}
              <text
                x={width - padRight + 6}
                y={baselineY - momentumData.deltaBarMaxH + 3.5}
                text-anchor="start"
                class="fill-emerald-600 dark:fill-emerald-400 text-[9.5px] font-bold tabular-nums"
              >
                +{momentumData.maxAbsDelta}
              </text>
              <text
                x={width - padRight + 6}
                y={baselineY - momentumData.deltaBarMaxH + 14}
                text-anchor="start"
                class="fill-wcsNavy-500 dark:fill-slate-400 text-[9px]"
              >
                Δ/{ta('Tag')}
              </text>

              {/* Daily Net-Delta Bars */}
              {momentumData.deltas.map((delta, idx) => {
                if (idx === 0 || delta === 0) return null;
                const x = xForIndex(idx);
                const h = Math.max(3, (Math.abs(delta) / momentumData.maxAbsDelta) * momentumData.deltaBarMaxH);
                const isActive = idx === activeIdx;
                return (
                  <rect
                    key={`bar-${visibleSnapshots[idx].date}`}
                    x={x - momentumData.barW / 2}
                    y={baselineY - h}
                    width={momentumData.barW}
                    height={h}
                    rx="3"
                    fill={delta > 0 ? '#10b981' : '#f43f5e'}
                    opacity={isActive ? 0.82 : 0.34}
                  />
                );
              })}

              {/* Cumulative Area & Line */}
              {momentumData.areaD && (
                <path d={momentumData.areaD} fill="#E83E8C" opacity="0.1" />
              )}
              {momentumData.lineD && (
                <path
                  d={momentumData.lineD}
                  fill="none"
                  class="text-wcsNavy-800 dark:text-slate-100"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              )}
              {momentumData.points.map((p, idx) => {
                const isActive = idx === activeIdx;
                if (!isActive && visibleSnapshots.length > 20) return null;
                return (
                  <circle
                    key={`pt-${visibleSnapshots[idx].date}`}
                    cx={p.x}
                    cy={p.y}
                    r={isActive ? 4.8 : 2.6}
                    class={isActive ? 'fill-wcsPink-500 stroke-white dark:stroke-wcsNavy-900' : 'fill-wcsNavy-800 dark:fill-slate-100'}
                    stroke-width={isActive ? 2 : 0}
                  />
                );
              })}
            </>
          )}

          {/* Mode 2 & 3: Stacked Area */}
          {(mode === 'mix' || mode === 'continents') && stackedData && (
            <>
              {stackedData.yTicks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={tick.y}
                    y2={tick.y}
                    class="stroke-wcsNavy-200 dark:stroke-slate-700/80"
                    stroke-width="1"
                    stroke-dasharray={tick.value === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={padLeft - 8}
                    y={tick.y + 3.5}
                    text-anchor="end"
                    class="fill-wcsNavy-500 dark:fill-slate-400 text-[10px] font-medium tabular-nums"
                  >
                    {scaleMode === 'pct' ? `${tick.value}%` : tick.value}
                  </text>
                </g>
              ))}
              {stackedData.bands.map((band) =>
                band.pathD ? (
                  <g key={band.spec.id}>
                    <path d={band.pathD} fill={band.spec.color} opacity="0.72" />
                    <path
                      d={band.upper
                        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                        .join(' ')}
                      fill="none"
                      stroke={band.spec.color}
                      stroke-width="1.5"
                    />
                  </g>
                ) : null,
              )}
            </>
          )}

          {/* Mode 4: Dual-Axis Reach */}
          {mode === 'reach' && reachData && (
            <>
              {reachData.leftTicks.map((tick) => (
                <g key={`l-${tick.value}`}>
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={tick.y}
                    y2={tick.y}
                    class="stroke-wcsNavy-200 dark:stroke-slate-700/80"
                    stroke-width="1"
                    stroke-dasharray={tick.value === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={padLeft - 8}
                    y={tick.y + 3.5}
                    text-anchor="end"
                    class="fill-teal-600 dark:fill-teal-400 text-[10px] font-semibold tabular-nums"
                  >
                    {tick.value}
                  </text>
                </g>
              ))}
              {reachData.rightTicks.map((tick) => (
                <text
                  key={`r-${tick.value}`}
                  x={width - padRight + 8}
                  y={tick.y + 3.5}
                  text-anchor="start"
                  class="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-semibold tabular-nums"
                >
                  {tick.value}
                </text>
              ))}
              {[
                { key: 'cities', line: reachData.cities, color: '#0d9488' },
                { key: 'countries', line: reachData.countries, color: '#10b981' },
                { key: 'socCountries', line: reachData.socCountries, color: '#E83E8C' },
              ].map((series) => (
                <g key={series.key}>
                  {series.line.pts.length >= 2 && (
                    <path
                      d={series.line.d}
                      fill="none"
                      stroke={series.color}
                      stroke-width="2.4"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  )}
                  {series.line.pts.map((p, idx) => {
                    const isActive = idx === activeIdx;
                    if (!isActive && visibleSnapshots.length > 20) return null;
                    return (
                      <circle
                        key={`${series.key}-${visibleSnapshots[idx].date}`}
                        cx={p.x}
                        cy={p.y}
                        r={isActive ? 4.4 : 2.5}
                        fill={series.color}
                      />
                    );
                  })}
                </g>
              ))}
            </>
          )}

          {/* Vertical active crosshair */}
          <line
            x1={xForIndex(activeIdx)}
            x2={xForIndex(activeIdx)}
            y1={padTop}
            y2={baselineY}
            class="stroke-wcsNavy-400 dark:stroke-slate-500"
            stroke-width="1"
            stroke-dasharray="2 2"
          />

          {/* X-axis labels */}
          {visibleSnapshots.map((snap, idx) => {
            if (!xLabelIndices.has(idx)) return null;
            return (
              <text
                key={`x-${snap.date}`}
                x={xForIndex(idx)}
                y={height - 8}
                text-anchor="middle"
                class="fill-wcsNavy-500 dark:fill-slate-400 text-[10px] font-medium tabular-nums"
              >
                {formatShortDateDe(snap.date)}
              </text>
            );
          })}

          {/* Hit zones for hover/tap */}
          {visibleSnapshots.map((snap, idx) => {
            const x = xForIndex(idx);
            const prevX = idx > 0 ? xForIndex(idx - 1) : padLeft;
            const nextX = idx < visibleSnapshots.length - 1 ? xForIndex(idx + 1) : width - padRight;
            const left = idx === 0 ? padLeft : (prevX + x) / 2;
            const right = idx === visibleSnapshots.length - 1 ? width - padRight : (x + nextX) / 2;
            return (
              <rect
                key={`hit-${snap.date}`}
                x={left}
                y={padTop}
                width={Math.max(8, right - left)}
                height={plotH}
                fill="transparent"
                class="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx(idx)}
              />
            );
          })}
        </svg>
      </div>

      {mode === 'momentum' && (
        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
          {ta('Balken zeigen das tägliche Netto-Delta (grün = Zuwachs, rot = Rückgang); die Linie zeigt den Gesamtbestand.')}
        </p>
      )}
    </section>
  );
}
