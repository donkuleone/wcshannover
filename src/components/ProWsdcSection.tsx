import { useEffect, useMemo, useState } from 'preact/hooks';
import { pickPublic, type PublicLocale } from '../lib/i18n.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import type { WcsEvent } from '../lib/types.ts';
import {
  buildWsdcMonthlyCumulativeSeries,
  extractWsdcDivisionMilestones,
  getWsdcDivisionProgress,
  isWsdcMainDivisionCode,
  layoutStaggeredMilestones,
  WSDC_MAIN_DIVISION_LABEL,
  type WsdcHistoryPayload,
  type WsdcHistoryRow,
  type WsdcPointsSummary,
  type WsdcRoleSummary,
} from '../lib/wsdcPoints.ts';

let cachedHistoryPromise: Promise<WsdcHistoryPayload | null> | null = null;

function loadWsdcHistory(): Promise<WsdcHistoryPayload | null> {
  if (!cachedHistoryPromise) {
    cachedHistoryPromise = fetch('/data/pro-wsdc-history.json')
      .then((res) => (res.ok ? (res.json() as Promise<WsdcHistoryPayload>) : null))
      .catch(() => null);
  }
  return cachedHistoryPromise;
}

function normalizeWsdcDivisionKey(codeOrName: string): 'CHMP' | 'ALS' | 'ADV' | 'INT' | 'NOV' | 'NEW' {
  const key = String(codeOrName || '').trim().toUpperCase();
  if (key === 'CHMP' || key === 'CHAMPION' || key === 'CHAMPIONS') return 'CHMP';
  if (key === 'ALS' || key === 'ALL-STAR' || key === 'ALL-STARS' || key === 'ALL STAR') return 'ALS';
  if (key === 'ADV' || key === 'ADVANCED') return 'ADV';
  if (key === 'INT' || key === 'INTERMEDIATE') return 'INT';
  if (key === 'NOV' || key === 'NOVICE') return 'NOV';
  return 'NEW';
}

export function getWsdcDivisionBadgeClasses(codeOrName: string): string {
  const key = normalizeWsdcDivisionKey(codeOrName);
  if (key === 'CHMP') return 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
  if (key === 'ALS') return 'bg-teal-500/15 text-teal-800 dark:text-teal-300';
  if (key === 'ADV') return 'bg-sky-500/15 text-sky-800 dark:text-sky-300';
  if (key === 'INT') return 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-300';
  if (key === 'NOV') return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300';
  return 'bg-slate-500/15 text-slate-700 dark:text-slate-300';
}

function getWsdcDivisionBarClasses(codeOrName: string): string {
  const key = normalizeWsdcDivisionKey(codeOrName);
  if (key === 'CHMP') return 'bg-amber-500';
  if (key === 'ALS') return 'bg-teal-500';
  if (key === 'ADV') return 'bg-sky-500';
  if (key === 'INT') return 'bg-indigo-500';
  if (key === 'NOV') return 'bg-emerald-500';
  return 'bg-slate-500';
}

function getWsdcDivisionSvgStrokeClass(codeOrName: string): string {
  const key = normalizeWsdcDivisionKey(codeOrName);
  if (key === 'CHMP') return 'stroke-amber-600 dark:stroke-amber-400';
  if (key === 'ALS') return 'stroke-teal-600 dark:stroke-teal-400';
  if (key === 'ADV') return 'stroke-sky-600 dark:stroke-sky-400';
  if (key === 'INT') return 'stroke-indigo-600 dark:stroke-indigo-400';
  if (key === 'NOV') return 'stroke-emerald-600 dark:stroke-emerald-400';
  return 'stroke-slate-500 dark:stroke-slate-400';
}

function getWsdcDivisionSvgFillClass(codeOrName: string): string {
  const key = normalizeWsdcDivisionKey(codeOrName);
  if (key === 'CHMP') return 'fill-amber-600 dark:fill-amber-400';
  if (key === 'ALS') return 'fill-teal-600 dark:fill-teal-400';
  if (key === 'ADV') return 'fill-sky-600 dark:fill-sky-400';
  if (key === 'INT') return 'fill-indigo-600 dark:fill-indigo-400';
  if (key === 'NOV') return 'fill-emerald-600 dark:fill-emerald-400';
  return 'fill-slate-500 dark:fill-slate-400';
}

function getWsdcDivisionPillInteractiveClasses(codeOrName: string, isActive: boolean): string {
  const key = normalizeWsdcDivisionKey(codeOrName);
  const base = getWsdcDivisionBadgeClasses(key);
  if (key === 'CHMP') {
    return `${base} border ${isActive ? 'border-amber-600 dark:border-amber-400 ring-2 ring-amber-500/25 dark:ring-amber-500/35' : 'border-amber-500/25 dark:border-amber-500/30'}`;
  }
  if (key === 'ALS') {
    return `${base} border ${isActive ? 'border-teal-600 dark:border-teal-400 ring-2 ring-teal-500/25 dark:ring-teal-500/35' : 'border-teal-500/25 dark:border-teal-500/30'}`;
  }
  if (key === 'ADV') {
    return `${base} border ${isActive ? 'border-sky-600 dark:border-sky-400 ring-2 ring-sky-500/25 dark:ring-sky-500/35' : 'border-sky-500/25 dark:border-sky-500/30'}`;
  }
  if (key === 'INT') {
    return `${base} border ${isActive ? 'border-indigo-600 dark:border-indigo-400 ring-2 ring-indigo-500/25 dark:ring-indigo-500/35' : 'border-indigo-500/25 dark:border-indigo-500/30'}`;
  }
  if (key === 'NOV') {
    return `${base} border ${isActive ? 'border-emerald-600 dark:border-emerald-400 ring-2 ring-emerald-500/25 dark:ring-emerald-500/35' : 'border-emerald-500/25 dark:border-emerald-500/30'}`;
  }
  return `${base} border ${isActive ? 'border-slate-500 dark:border-slate-300 ring-2 ring-slate-500/20 dark:ring-slate-400/30' : 'border-slate-500/25 dark:border-slate-500/35'}`;
}

function formatMilestoneYm(ym: string): string {
  const m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
  return m ? `${m[2]}/${m[1]}` : ym;
}

function makeChartYMax(maxVal: number): number {
  if (maxVal <= 10) return Math.max(5, Math.ceil(maxVal / 5) * 5);
  if (maxVal <= 20) return Math.ceil(maxVal / 5) * 5;
  if (maxVal <= 100) return Math.ceil(maxVal / 20) * 20;
  if (maxVal <= 300) return Math.ceil(maxVal / 50) * 50;
  return Math.ceil(maxVal / 100) * 100;
}

function buildYearAxisTicks(
  minMonths: number,
  maxMonths: number,
  xOf: (months: number) => number,
): { label: string; x: number }[] {
  const startY = Math.floor(minMonths / 12);
  const endY = Math.ceil(maxMonths / 12);
  const span = Math.max(1, endY - startY);
  const step = span <= 6 ? 1 : span <= 12 ? 2 : 3;
  const ticks: { label: string; x: number }[] = [];
  for (let y = startY; y <= endY; y += step) {
    const m = y * 12;
    if (m < minMonths - 2 || m > maxMonths + 2) continue;
    ticks.push({ label: String(y), x: xOf(m) });
  }
  const lastLabel = String(Math.floor(maxMonths / 12));
  const lastX = xOf(maxMonths);
  if (ticks.length === 0 || (ticks[ticks.length - 1].label !== lastLabel && lastX - ticks[ticks.length - 1].x > 46)) {
    ticks.push({ label: lastLabel, x: lastX });
  }
  return ticks;
}

export function formatWsdcRoleLabel(role: 'leader' | 'follower', locale: PublicLocale): string {
  if (role === 'leader') {
    return pickPublic({ de: 'Leader', en: 'Leader', fr: 'Leader', pl: 'Leader' }, locale);
  }
  return pickPublic({ de: 'Follower', en: 'Follower', fr: 'Follower', pl: 'Follower' }, locale);
}

export function formatWsdcPts(points: number): string {
  return `${points} ${points === 1 ? 'Pt' : 'Pts'}`;
}

function normalizeEventMatchName(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/\b20\d{2}\b/g, ' ')
    .replace(/\b(wsdc|registry|trial|event|west coast swing|wcs)\b/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

interface ProWsdcSectionProps {
  id?: string;
  slug: string;
  summary: WsdcPointsSummary;
  events: readonly WcsEvent[];
  pubLocale: PublicLocale;
}

const CHART_ICON_PATH = 'M3 17l6-6 4 4 8-8M17 7h4v4';

function buildCumulativeSeries(rows: readonly WsdcHistoryRow[]): { label: string; pts: number }[] {
  if (rows.length === 0) return [];
  const chronological = [...rows]
    .filter((r) => /^\d{4}-\d{2}$/.test(r[0]) && r[5] > 0)
    .sort((a, b) => a[0].localeCompare(b[0]));
  if (chronological.length === 0) return [];

  const byYear = new Map<string, number>();
  let running = 0;
  for (const r of chronological) {
    const year = r[0].slice(0, 4);
    running += r[5];
    byYear.set(year, running);
  }
  return [...byYear.entries()].map(([label, pts]) => ({ label, pts }));
}

function RoleCard({
  roleData,
  kindLabel,
  pubLocale,
}: {
  roleData: WsdcRoleSummary;
  kindLabel: string;
  pubLocale: PublicLocale;
}) {
  const mainDivs = roleData.divisions.filter((d) =>
    ['CHMP', 'ALS', 'ADV', 'INT', 'NOV', 'NEW'].includes(d.code),
  );
  const extraDivs = roleData.divisions.filter(
    (d) => !['CHMP', 'ALS', 'ADV', 'INT', 'NOV', 'NEW'].includes(d.code),
  );

  return (
    <div class="rounded-xl border border-wcsNavy-200 dark:border-slate-700/80 bg-wcsNavy-50/70 dark:bg-wcsNavy-900/60 p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-sm font-extrabold text-wcsNavy-900 dark:text-white">
            {formatWsdcRoleLabel(roleData.role, pubLocale)}
          </span>
          <span class="text-xs text-wcsNavy-500 dark:text-slate-400">({kindLabel})</span>
        </div>
        {(roleData.totalPoints > 0 || roleData.totalComps > 0) && (
          <span class="text-xs font-medium tabular-nums text-wcsNavy-500 dark:text-slate-400">
            {formatWsdcPts(roleData.totalPoints)} · {roleData.totalComps}{' '}
            {roleData.totalComps === 1
              ? pickPublic({ de: 'Final', en: 'final', fr: 'finale', pl: 'finał' }, pubLocale)
              : pickPublic({ de: 'Finals', en: 'finals', fr: 'finales', pl: 'finały' }, pubLocale)}
          </span>
        )}
      </div>

      {mainDivs.length > 0 && (
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {mainDivs.map((d) => {
            const activeCode = roleData.highestDivision || roleData.required;
            const isActiveCurrent = d.code === activeCode;
            const prog = isActiveCurrent ? getWsdcDivisionProgress(d.code, d.points) : null;
            return (
              <div
                key={d.code}
                class="rounded-lg border border-wcsNavy-100 dark:border-slate-700/60 bg-white dark:bg-wcsNavy-800/90 p-2.5"
              >
                {isActiveCurrent ? (
                  <div>
                    <span
                      class={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${getWsdcDivisionBadgeClasses(d.code)}`}
                    >
                      {isWsdcMainDivisionCode(d.code) ? WSDC_MAIN_DIVISION_LABEL[d.code] : d.name}
                    </span>
                  </div>
                ) : (
                  <div class="text-[11px] font-bold text-wcsNavy-500 dark:text-slate-400">{d.name}</div>
                )}
                <div class="text-lg font-extrabold tabular-nums text-wcsNavy-900 dark:text-white mt-1">
                  {d.points}{' '}
                  <span class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                    {d.points === 1 ? 'Pt' : 'Pts'}
                  </span>
                </div>
                <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                  {d.comps}{' '}
                  {d.comps === 1
                    ? pickPublic({ de: 'Final', en: 'final', fr: 'finale', pl: 'finał' }, pubLocale)
                    : pickPublic({ de: 'Finals', en: 'finals', fr: 'finales', pl: 'finały' }, pubLocale)}
                </div>
                {prog && prog.next && (
                  <div class="mt-2 space-y-1">
                    <div class="h-1.5 w-full rounded-full bg-wcsNavy-100 dark:bg-slate-700 overflow-hidden">
                      <div
                        class={`h-full rounded-full ${getWsdcDivisionBarClasses(d.code)}`}
                        style={{ width: `${Math.round(prog.fraction * 100)}%` }}
                      />
                    </div>
                    <div class="text-[10px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                      {prog.canMoveUp
                        ? pickPublic(
                            {
                              de: `Bereit für ${prog.next} (${prog.toMandatory} bis Pflicht)`,
                              en: `Eligible for ${prog.next} (${prog.toMandatory} to mandatory)`,
                              fr: `Éligible ${prog.next} (${prog.toMandatory} avant obligatoire)`,
                              pl: `Kwalifikacja ${prog.next} (${prog.toMandatory} do obowiązk.)`,
                            },
                            pubLocale,
                          )
                        : pickPublic(
                            {
                              de: `Noch ${prog.toAdvance} bis ${prog.next}`,
                              en: `${prog.toAdvance} more to ${prog.next}`,
                              fr: `Encore ${prog.toAdvance} pour ${prog.next}`,
                              pl: `Jeszcze ${prog.toAdvance} do ${prog.next}`,
                            },
                            pubLocale,
                          )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {extraDivs.length > 0 && (
        <div class="flex flex-wrap items-center gap-1.5 pt-1">
          {extraDivs.map((d) => (
            <span
              key={d.code}
              class="px-2 py-0.5 rounded-full bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-[11px] font-semibold text-wcsNavy-700 dark:text-slate-300 tabular-nums"
            >
              {d.name}: {formatWsdcPts(d.points)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProWsdcSection({ id, slug, summary, events, pubLocale }: ProWsdcSectionProps) {
  const [history, setHistory] = useState<WsdcHistoryPayload | null>(null);
  const [chartRole, setChartRole] = useState<'all' | 'L' | 'F'>('all');
  const [activeMilestone, setActiveMilestone] = useState<string | null>(null);
  const [showAllRows, setShowAllRows] = useState(false);
  const [copiedWsdcId, setCopiedWsdcId] = useState(false);

  const handleCopyWsdcId = () => {
    const idStr = String(summary.wsdcId);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(idStr).then(
        () => {
          setCopiedWsdcId(true);
          window.setTimeout(() => setCopiedWsdcId(false), 1800);
        },
        () => {
          // Clipboard API blocked or unavailable — ignore silently
        },
      );
    }
  };

  useEffect(() => {
    let active = true;
    void loadWsdcHistory().then((data) => {
      if (active) setHistory(data);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setActiveMilestone(null);
    setChartRole('all');
    setShowAllRows(false);
  }, [slug]);

  const proHistory = history?.pros?.[slug];
  const allRows = proHistory?.rows || [];

  const filteredRows = useMemo(() => {
    if (chartRole === 'all') return allRows;
    return allRows.filter((r) => r[3] === chartRole);
  }, [allRows, chartRole]);

  const activeHistoryRoleLabel =
    chartRole === 'L'
      ? formatWsdcRoleLabel('leader', pubLocale)
      : chartRole === 'F'
        ? formatWsdcRoleLabel('follower', pubLocale)
        : null;
  const isHistoryRoleFiltered = Boolean(summary.secondary && activeHistoryRoleLabel);

  const effectiveSingleRole: 'L' | 'F' | null =
    chartRole === 'L' || chartRole === 'F'
      ? chartRole
      : !summary.secondary
        ? summary.primaryRole === 'leader'
          ? 'L'
          : 'F'
        : null;

  const allYearlySeries = useMemo(() => buildCumulativeSeries(allRows), [allRows]);
  const series = useMemo(
    () => (chartRole === 'all' ? allYearlySeries : buildCumulativeSeries(filteredRows)),
    [chartRole, allYearlySeries, filteredRows],
  );
  const monthlySeries = useMemo(
    () => (effectiveSingleRole ? buildWsdcMonthlyCumulativeSeries(allRows, effectiveSingleRole) : []),
    [allRows, effectiveSingleRole],
  );
  const milestones = useMemo(
    () => (effectiveSingleRole ? extractWsdcDivisionMilestones(allRows, effectiveSingleRole) : []),
    [allRows, effectiveSingleRole],
  );

  // Einfache Event-Namenszuordnung zu kommenden WSDC-Events in unserer Datenbank
  const upcomingEventPathByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of events) {
      if (!ev.wsdc) continue;
      const key = normalizeEventMatchName(ev.titel);
      if (key.length < 4 || map.has(key)) continue;
      const detailPath = getEventDetailPath(ev, pubLocale === 'en' ? 'en' : 'de');
      if (detailPath) map.set(key, detailPath);
    }
    return map;
  }, [events, pubLocale]);

  const visibleRows = showAllRows ? filteredRows : filteredRows.slice(0, 10);
  const syncDate = summary.syncedAt ? summary.syncedAt.slice(0, 10) : '';

  const showChartCard =
    effectiveSingleRole !== null
      ? summary.secondary
        ? allYearlySeries.length >= 2
        : monthlySeries.length >= 2
      : series.length >= 2;

  // Legacy-SVG Verlaufschart (für dual-role "All"-Ansicht)
  const chartWidth = 560;
  const chartHeight = 160;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const maxPts = series.length > 0 ? Math.max(...series.map((d) => d.pts)) : 0;
  const yMax = Math.max(20, Math.ceil(maxPts / 50) * 50);
  const xStep = series.length > 1 ? (chartWidth - padL - padR) / (series.length - 1) : 0;
  const coords = series.map((d, i) => ({
    x: series.length > 1 ? padL + i * xStep : (chartWidth + padL - padR) / 2,
    y: padT + (1 - d.pts / yMax) * (chartHeight - padT - padB),
    label: d.label,
    pts: d.pts,
  }));
  const pathD = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD =
    coords.length > 1
      ? `${pathD} L ${coords[coords.length - 1].x.toFixed(1)} ${(chartHeight - padB).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(chartHeight - padB).toFixed(1)} Z`
      : '';

  // Variante-4-SVG (Einzelrolle: lineare Monatsachse + 6-Farben-Meilensteinlinien)
  const v4Width = 640;
  const v4Height = milestones.length > 0 ? 228 : 185;
  const v4PadL = 44;
  const v4PadR = 20;
  const v4PadT = milestones.length > 0 ? 44 : 18;
  const v4PadB = 30;
  const v4MinM = monthlySeries.length > 0 ? monthlySeries[0].months : 0;
  const v4MaxM = monthlySeries.length > 0 ? monthlySeries[monthlySeries.length - 1].months : 0;
  const v4SpanM = Math.max(1, v4MaxM - v4MinM);
  const v4YMax =
    monthlySeries.length > 0
      ? makeChartYMax(Math.max(...monthlySeries.map((p) => p.cum), 10))
      : 10;
  const v4XOf = (m: number) => v4PadL + ((m - v4MinM) / v4SpanM) * (v4Width - v4PadL - v4PadR);
  const v4YOf = (v: number) => v4PadT + (1 - v / v4YMax) * (v4Height - v4PadT - v4PadB);
  const v4Coords = monthlySeries.map((p) => ({
    x: v4XOf(p.months),
    y: v4YOf(p.cum),
    ym: p.ym,
    cum: p.cum,
  }));
  const v4PathD = v4Coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const v4AreaD =
    v4Coords.length >= 2
      ? `${v4PathD} L ${v4Coords[v4Coords.length - 1].x.toFixed(1)} ${v4YOf(0).toFixed(1)} L ${v4Coords[0].x.toFixed(1)} ${v4YOf(0).toFixed(1)} Z`
      : '';
  const v4Ticks =
    monthlySeries.length >= 2 ? buildYearAxisTicks(v4MinM, v4MaxM, v4XOf) : [];
  const v4Milestones =
    monthlySeries.length >= 2
      ? layoutStaggeredMilestones(milestones, v4XOf, v4PadL + 18, v4Width - v4PadR - 18, 44)
      : [];

  return (
    <section
      id={id}
      class="scroll-mt-32 sm:scroll-mt-36 rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-5"
      data-pro-wsdc-section="true"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white inline-flex items-center gap-2">
          <svg
            aria-hidden="true"
            class="w-5 h-5 text-wcsPink-500 dark:text-wcsPink-400 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d={CHART_ICON_PATH} />
          </svg>
          <span>
            {pickPublic(
              {
                de: 'WSDC-Punkte & Turnierhistorie',
                en: 'WSDC Points & Competition History',
                fr: 'Points WSDC & historique',
                pl: 'Punkty WSDC i historia turniejów',
              },
              pubLocale,
            )}
          </span>
        </h2>

        <button
          type="button"
          onClick={handleCopyWsdcId}
          title={pickPublic(
            {
              de: 'WSDC-ID kopieren',
              en: 'Copy WSDC ID',
              fr: 'Copier l’ID WSDC',
              pl: 'Skopiuj ID WSDC',
            },
            pubLocale,
          )}
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-wcsNavy-200 dark:border-slate-700 bg-wcsNavy-50 dark:bg-wcsNavy-900 text-xs font-bold tabular-nums text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500/60 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
        >
          <span>
            {copiedWsdcId
              ? pickPublic(
                  { de: 'Kopiert ✓', en: 'Copied ✓', fr: 'Copié ✓', pl: 'Skopiowano ✓' },
                  pubLocale,
                )
              : `WSDC #${summary.wsdcId}`}
          </span>
        </button>
      </div>

      {/* Primary Role (immer sichtbar) + Secondary Role (nur bei echten Punkten, WSDC-E6) */}
      <div class="space-y-3">
        <RoleCard
          roleData={summary.primary}
          kindLabel={pickPublic(
            {
              de: 'Primary Role',
              en: 'Primary role',
              fr: 'Rôle principal',
              pl: 'Rola główna',
            },
            pubLocale,
          )}
          pubLocale={pubLocale}
        />
        {summary.secondary && (
          <RoleCard
            roleData={summary.secondary}
            kindLabel={pickPublic(
              {
                de: 'Secondary Role',
                en: 'Secondary role',
                fr: 'Rôle secondaire',
                pl: 'Rola dodatkowa',
              },
              pubLocale,
            )}
            pubLocale={pubLocale}
          />
        )}
      </div>

      {/* Lazy-geladener Verlaufschart (Inline-SVG, keine Chart-Library) */}
      {showChartCard && (
        <div class="rounded-xl border border-wcsNavy-200 dark:border-slate-700/80 bg-wcsNavy-50/50 dark:bg-wcsNavy-900/50 p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-xs sm:text-sm font-extrabold text-wcsNavy-800 dark:text-slate-100">
              {pickPublic(
                {
                  de: 'Kumulative Punkte über die Zeit',
                  en: 'Cumulative Points Over Time',
                  fr: 'Points cumulés dans le temps',
                  pl: 'Skumulowane punkty w czasie',
                },
                pubLocale,
              )}
            </h3>
            {summary.secondary && (
              <div class="inline-flex rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-800 p-0.5 text-[11px] font-bold">
                {(
                  [
                    ['all', pickPublic({ de: 'Alle', en: 'All', fr: 'Tous', pl: 'Wszystkie' }, pubLocale)],
                    ['L', 'Leader'],
                    ['F', 'Follower'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    data-wsdc-role-toggle={id}
                    onClick={() => {
                      setChartRole(id);
                      setActiveMilestone(null);
                    }}
                    class={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                      chartRole === id
                        ? 'bg-wcsPink-500 text-white'
                        : 'text-wcsNavy-600 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {effectiveSingleRole !== null ? (
            monthlySeries.length >= 2 ? (
              <>
                <div class="w-full overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${v4Width} ${v4Height}`}
                    class="w-full min-w-[340px] h-auto"
                    role="img"
                    aria-label={pickPublic(
                      {
                        de: 'Punkteverlauf mit Divisions-Meilensteinen',
                        en: 'Points progression chart with division milestones',
                        fr: 'Graphique de progression des points avec jalons de division',
                        pl: 'Wykres postępu punktów z kamieniami milowymi dywizji',
                      },
                      pubLocale,
                    )}
                    data-wsdc-chart-variant="v4"
                  >
                    {[0, 0.5, 1].map((ratio) => {
                      const y = v4YOf(v4YMax * ratio);
                      const val = Math.round(v4YMax * ratio);
                      return (
                        <g key={ratio}>
                          <line
                            x1={v4PadL}
                            y1={y}
                            x2={v4Width - v4PadR}
                            y2={y}
                            class="stroke-wcsNavy-200 dark:stroke-slate-700"
                            stroke-width="1"
                          />
                          <text
                            x={v4PadL - 8}
                            y={y + 4}
                            text-anchor="end"
                            font-size="11"
                            class="fill-wcsNavy-500 dark:fill-slate-400"
                          >
                            {val}
                          </text>
                        </g>
                      );
                    })}

                    {v4Milestones.map((ms) => {
                      const isActive = activeMilestone === ms.code;
                      const isDimmed = activeMilestone !== null && !isActive;
                      const lineTopY = ms.row === 0 ? 19 : 35;
                      const labelY = ms.row === 0 ? 15 : 31;
                      return (
                        <g
                          key={ms.code}
                          style={{
                            transition: 'opacity 0.15s ease',
                            opacity: isDimmed ? 0.28 : 1,
                          }}
                        >
                          <line
                            x1={ms.x.toFixed(1)}
                            y1={lineTopY}
                            x2={ms.x.toFixed(1)}
                            y2={v4YOf(0).toFixed(1)}
                            class={getWsdcDivisionSvgStrokeClass(ms.code)}
                            stroke-width={isActive ? '2.4' : '1.5'}
                            stroke-dasharray="4 4"
                            stroke-opacity={isActive ? '0.98' : isDimmed ? '0.2' : '0.68'}
                          />
                          <text
                            x={ms.labelX.toFixed(1)}
                            y={labelY}
                            text-anchor="middle"
                            font-size="11.5"
                            font-weight={isActive ? '800' : '700'}
                            class={`${getWsdcDivisionSvgFillClass(ms.code)} cursor-pointer select-none`}
                            onMouseEnter={() => setActiveMilestone(ms.code)}
                            onMouseLeave={() => setActiveMilestone(null)}
                            onClick={() => setActiveMilestone((prev) => (prev === ms.code ? null : ms.code))}
                          >
                            {ms.code}
                          </text>
                        </g>
                      );
                    })}

                    {v4AreaD && <path d={v4AreaD} class="fill-wcsPink-500/15" />}
                    {v4PathD && (
                      <path
                        d={v4PathD}
                        fill="none"
                        class="stroke-wcsPink-500 dark:stroke-wcsPink-400"
                        stroke-width="2.5"
                        stroke-linejoin="round"
                        stroke-linecap="round"
                      />
                    )}

                    {v4Milestones.map((ms) => {
                      const isActive = activeMilestone === ms.code;
                      const isDimmed = activeMilestone !== null && !isActive;
                      return (
                        <circle
                          key={`dot-${ms.code}`}
                          cx={ms.x.toFixed(1)}
                          cy={v4YOf(ms.cum).toFixed(1)}
                          r={isActive ? '6.5' : '4.5'}
                          class={`${getWsdcDivisionSvgFillClass(ms.code)} stroke-white dark:stroke-wcsNavy-900 cursor-pointer`}
                          stroke-width="2"
                          style={{
                            transition: 'opacity 0.15s ease',
                            opacity: isDimmed ? 0.3 : 1,
                          }}
                          onMouseEnter={() => setActiveMilestone(ms.code)}
                          onMouseLeave={() => setActiveMilestone(null)}
                          onClick={() => setActiveMilestone((prev) => (prev === ms.code ? null : ms.code))}
                        />
                      );
                    })}

                    {v4Coords.length > 0 && (
                      <circle
                        cx={v4Coords[v4Coords.length - 1].x.toFixed(1)}
                        cy={v4Coords[v4Coords.length - 1].y.toFixed(1)}
                        r="3.5"
                        class="fill-wcsPink-500 dark:fill-wcsPink-400 stroke-white dark:stroke-wcsNavy-900"
                        stroke-width="1.5"
                      />
                    )}

                    {v4Ticks.map((t) => (
                      <text
                        key={`${t.label}-${Math.round(t.x)}`}
                        x={t.x.toFixed(1)}
                        y={v4Height - 6}
                        text-anchor="middle"
                        font-size="11"
                        class="fill-wcsNavy-500 dark:fill-slate-400"
                      >
                        {t.label}
                      </text>
                    ))}
                  </svg>
                </div>

                {v4Milestones.length > 0 && (
                  <div class="flex flex-wrap items-center gap-1.5 pt-1" data-wsdc-milestone-pills="true">
                    {v4Milestones.map((ms) => {
                      const isActive = activeMilestone === ms.code;
                      return (
                        <button
                          key={ms.code}
                          type="button"
                          aria-pressed={isActive}
                          onMouseEnter={() => setActiveMilestone(ms.code)}
                          onMouseLeave={() => setActiveMilestone(null)}
                          onClick={() => setActiveMilestone((prev) => (prev === ms.code ? null : ms.code))}
                          class={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums transition-all cursor-pointer ${getWsdcDivisionPillInteractiveClasses(ms.code, isActive)}`}
                        >
                          <span>{ms.code}</span>
                          <span class="font-medium opacity-80">· {formatMilestoneYm(ms.ym)}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div class="text-xs text-wcsNavy-500 dark:text-slate-400 py-8 text-center">
                {pickPublic(
                  {
                    de: 'Weniger als 2 Monate mit Punkten in dieser Rolle.',
                    en: 'Fewer than 2 scoring months in this role.',
                    fr: 'Moins de 2 mois avec des points dans ce rôle.',
                    pl: 'Mniej niż 2 miesiące z punktami w tej roli.',
                  },
                  pubLocale,
                )}
              </div>
            )
          ) : (
            <div class="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                class="w-full min-w-[340px] h-auto"
                role="img"
                aria-label={pickPublic(
                  {
                    de: 'Punkteverlauf',
                    en: 'Points progression chart',
                    fr: 'Graphique de progression des points',
                    pl: 'Wykres postępu punktów',
                  },
                  pubLocale,
                )}
              >
                {[0, 0.5, 1].map((ratio) => {
                  const y = padT + (1 - ratio) * (chartHeight - padT - padB);
                  const val = Math.round(yMax * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartWidth - padR}
                        y2={y}
                        class="stroke-wcsNavy-200 dark:stroke-slate-700"
                        stroke-width="1"
                      />
                      <text
                        x={padL - 8}
                        y={y + 4}
                        text-anchor="end"
                        font-size="11"
                        class="fill-wcsNavy-500 dark:fill-slate-400"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}
                {areaD && <path d={areaD} class="fill-wcsPink-500/15" />}
                {pathD && (
                  <path
                    d={pathD}
                    fill="none"
                    class="stroke-wcsPink-500 dark:stroke-wcsPink-400"
                    stroke-width="2.5"
                    stroke-linejoin="round"
                    stroke-linecap="round"
                  />
                )}
                {coords.map((p, idx) => (
                  <g key={p.label}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="3.5"
                      class="fill-wcsPink-500 dark:fill-wcsPink-400 stroke-white dark:stroke-wcsNavy-900"
                      stroke-width="2"
                    />
                    {(series.length <= 8 || idx === 0 || idx === series.length - 1 || idx % 2 === 0) && (
                      <text
                        x={p.x}
                        y={chartHeight - 6}
                        text-anchor="middle"
                        font-size="11"
                        class="fill-wcsNavy-500 dark:fill-slate-400"
                      >
                        {p.label}
                      </text>
                    )}
                  </g>
                ))}
              </svg>
            </div>
          )}
        </div>
      )}

      {/* Ausklappbare Turniertabelle */}
      {allRows.length > 0 && (
        <details
          data-wsdc-history-details="true"
          class="rounded-xl border border-wcsNavy-200 dark:border-slate-700/80 overflow-hidden"
        >
          <summary class="px-4 py-3 text-xs sm:text-sm font-bold text-wcsNavy-900 dark:text-white bg-wcsNavy-50/70 dark:bg-wcsNavy-900/60 cursor-pointer select-none flex items-center justify-between gap-2">
            <span class="flex flex-wrap items-center gap-1.5">
              <span>
                {pickPublic(
                  {
                    de: 'Turnierhistorie',
                    en: 'Competition history',
                    fr: 'Historique des compétitions',
                    pl: 'Historia turniejów',
                  },
                  pubLocale,
                )}
              </span>
              {isHistoryRoleFiltered && activeHistoryRoleLabel && (
                <span
                  data-wsdc-history-role-pill={chartRole}
                  class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300"
                >
                  {activeHistoryRoleLabel}
                </span>
              )}
              <span class="font-semibold text-wcsNavy-600 dark:text-slate-300 tabular-nums">
                {isHistoryRoleFiltered && filteredRows.length < allRows.length
                  ? pickPublic(
                      {
                        de: `(${filteredRows.length} von ${allRows.length} Ergebnissen)`,
                        en: `(${filteredRows.length} of ${allRows.length} results)`,
                        fr: `(${filteredRows.length} sur ${allRows.length} résultats)`,
                        pl: `(${filteredRows.length} z ${allRows.length} wyników)`,
                      },
                      pubLocale,
                    )
                  : pickPublic(
                      {
                        de: `(${filteredRows.length} ${filteredRows.length === 1 ? 'Ergebnis' : 'Ergebnisse'})`,
                        en: `(${filteredRows.length} ${filteredRows.length === 1 ? 'result' : 'results'})`,
                        fr: `(${filteredRows.length} ${filteredRows.length === 1 ? 'résultat' : 'résultats'})`,
                        pl: `(${filteredRows.length} ${filteredRows.length === 1 ? 'wynik' : 'wyników'})`,
                      },
                      pubLocale,
                    )}
              </span>
            </span>
            <span class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 shrink-0">
              {pickPublic({ de: 'Anzeigen', en: 'Toggle', fr: 'Afficher', pl: 'Rozwiń' }, pubLocale)}
            </span>
          </summary>
          {isHistoryRoleFiltered && activeHistoryRoleLabel && (
            <div
              data-wsdc-history-filter-bar="true"
              class="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs bg-wcsPink-500/5 dark:bg-wcsPink-500/10 border-t border-wcsNavy-100 dark:border-slate-700/60"
            >
              <span class="text-wcsNavy-700 dark:text-slate-200 tabular-nums">
                {filteredRows.length < allRows.length
                  ? pickPublic(
                      {
                        de: `Rollenfilter aktiv: ${activeHistoryRoleLabel} (${filteredRows.length} von ${allRows.length} Ergebnissen)`,
                        en: `Role filter active: ${activeHistoryRoleLabel} (${filteredRows.length} of ${allRows.length} results)`,
                        fr: `Filtre de rôle actif : ${activeHistoryRoleLabel} (${filteredRows.length} sur ${allRows.length} résultats)`,
                        pl: `Aktywny filtr roli: ${activeHistoryRoleLabel} (${filteredRows.length} z ${allRows.length} wyników)`,
                      },
                      pubLocale,
                    )
                  : pickPublic(
                      {
                        de: `Rollenfilter aktiv: ${activeHistoryRoleLabel} (${filteredRows.length})`,
                        en: `Role filter active: ${activeHistoryRoleLabel} (${filteredRows.length})`,
                        fr: `Filtre de rôle actif : ${activeHistoryRoleLabel} (${filteredRows.length})`,
                        pl: `Aktywny filtr roli: ${activeHistoryRoleLabel} (${filteredRows.length})`,
                      },
                      pubLocale,
                    )}
              </span>
              <button
                type="button"
                data-wsdc-history-reset-role="true"
                onClick={() => {
                  setChartRole('all');
                  setActiveMilestone(null);
                }}
                class="font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer shrink-0"
              >
                {pickPublic(
                  {
                    de: `Alle ${allRows.length} anzeigen`,
                    en: `Show all ${allRows.length}`,
                    fr: `Afficher les ${allRows.length}`,
                    pl: `Pokaż wszystkie (${allRows.length})`,
                  },
                  pubLocale,
                )}
              </button>
            </div>
          )}
          <div class="px-4 py-2 overflow-x-auto bg-white dark:bg-wcsNavy-800/90">
            {filteredRows.length === 0 ? (
              <p class="py-3 text-xs text-wcsNavy-500 dark:text-slate-400">
                {pickPublic(
                  {
                    de: `Keine Ergebnisse für ${activeHistoryRoleLabel || ''} vorhanden.`,
                    en: `No results recorded for ${activeHistoryRoleLabel || ''}.`,
                    fr: `Aucun résultat enregistré en ${activeHistoryRoleLabel || ''}.`,
                    pl: `Brak wyników w roli ${activeHistoryRoleLabel || ''}.`,
                  },
                  pubLocale,
                )}
              </p>
            ) : (
              <table class="w-full text-xs text-left">
                <thead>
                  <tr class="text-wcsNavy-500 dark:text-slate-400">
                    <th class="py-2 pr-3 font-semibold">{pickPublic({ de: 'Datum', en: 'Date', fr: 'Date', pl: 'Data' }, pubLocale)}</th>
                    <th class="py-2 pr-3 font-semibold">{pickPublic({ de: 'Event', en: 'Event', fr: 'Événement', pl: 'Wydarzenie' }, pubLocale)}</th>
                    <th class="py-2 pr-3 font-semibold">{pickPublic({ de: 'Div.', en: 'Div.', fr: 'Div.', pl: 'Dyw.' }, pubLocale)}</th>
                    <th class="py-2 pr-3 font-semibold">{pickPublic({ de: 'Rolle', en: 'Role', fr: 'Rôle', pl: 'Rola' }, pubLocale)}</th>
                    <th class="py-2 pr-3 font-semibold">{pickPublic({ de: 'Platz', en: 'Place', fr: 'Place', pl: 'Miejsce' }, pubLocale)}</th>
                    <th class="py-2 text-right font-semibold">{pickPublic({ de: 'Punkte', en: 'Pts', fr: 'Pts', pl: 'Pkt' }, pubLocale)}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row, idx) => {
                    const [ym, eventId, div, roleShort, result, pts] = row;
                    const evTuple = history?.events?.[String(eventId)] || ['', ''];
                    const evName = evTuple[0] || `Event #${eventId}`;
                    const matchKey = normalizeEventMatchName(evName);
                    const upcomingPath = matchKey ? upcomingEventPathByKey.get(matchKey) : undefined;
                    return (
                      <tr key={`${ym}-${eventId}-${div}-${roleShort}-${idx}`} class="border-t border-wcsNavy-100 dark:border-slate-700/60">
                        <td class="py-2 pr-3 tabular-nums whitespace-nowrap text-wcsNavy-500 dark:text-slate-400">
                          {ym || '—'}
                        </td>
                        <td class="py-2 pr-3 font-semibold text-wcsNavy-900 dark:text-white">
                          {upcomingPath ? (
                            <a href={upcomingPath} class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 underline decoration-wcsPink-400/40">
                              {evName}
                            </a>
                          ) : (
                            evName
                          )}
                        </td>
                        <td class="py-2 pr-3 whitespace-nowrap">{div}</td>
                        <td class="py-2 pr-3 whitespace-nowrap text-wcsNavy-500 dark:text-slate-400">
                          {roleShort === 'L' ? 'Leader' : 'Follower'}
                        </td>
                        <td class="py-2 pr-3 whitespace-nowrap">{result || '—'}</td>
                        <td class="py-2 text-right font-bold tabular-nums text-wcsPink-600 dark:text-wcsPink-400">
                          {pts > 0 ? `+${pts}` : pts}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            {filteredRows.length > 10 && (
              <div class="pt-2 pb-1">
                <button
                  type="button"
                  onClick={() => setShowAllRows((prev) => !prev)}
                  class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
                >
                  {showAllRows
                    ? pickPublic(
                        { de: 'Weniger anzeigen', en: 'Show fewer', fr: 'Afficher moins', pl: 'Pokaż mniej' },
                        pubLocale,
                      )
                    : isHistoryRoleFiltered && activeHistoryRoleLabel
                      ? pickPublic(
                          {
                            de: `Alle ${filteredRows.length} ${activeHistoryRoleLabel}-Ergebnisse anzeigen`,
                            en: `Show all ${filteredRows.length} ${activeHistoryRoleLabel} results`,
                            fr: `Afficher les ${filteredRows.length} résultats ${activeHistoryRoleLabel}`,
                            pl: `Pokaż wszystkie ${filteredRows.length} wyników (${activeHistoryRoleLabel})`,
                          },
                          pubLocale,
                        )
                      : pickPublic(
                          {
                            de: `Alle ${filteredRows.length} Ergebnisse anzeigen`,
                            en: `Show all ${filteredRows.length} results`,
                            fr: `Afficher les ${filteredRows.length} résultats`,
                            pl: `Pokaż wszystkie ${filteredRows.length} wyników`,
                          },
                          pubLocale,
                        )}
                </button>
              </div>
            )}
          </div>
        </details>
      )}

      <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
        {(() => {
          const registryUrl = `https://points.worldsdc.com/lookup2020?q=${encodeURIComponent(String(summary.wsdcId))}`;
          const registryLink = (
            <a
              href={registryUrl}
              target="_blank"
              rel="noopener noreferrer"
              class="underline underline-offset-2 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
            >
              WSDC Points Registry <span aria-hidden="true">↗</span>
            </a>
          );
          const syncSuffix = syncDate
            ? pickPublic(
                {
                  de: ` · Stand: ${syncDate}`,
                  en: ` · Updated: ${syncDate}`,
                  fr: ` · Mise à jour : ${syncDate}`,
                  pl: ` · Stan: ${syncDate}`,
                },
                pubLocale,
              )
            : '';
          if (pubLocale === 'de') {
            return (
              <>
                Quelle: Offizielle {registryLink} (nur punktende Jack-&amp;-Jill-Ergebnisse)
                {syncSuffix}.
              </>
            );
          }
          if (pubLocale === 'fr') {
            return (
              <>
                Source : {registryLink} officielle (résultats Jack &amp; Jill avec points uniquement)
                {syncSuffix}.
              </>
            );
          }
          if (pubLocale === 'pl') {
            return (
              <>
                Źródło: Oficjalny rejestr {registryLink} (wyłącznie punktowane wyniki Jack &amp; Jill)
                {syncSuffix}.
              </>
            );
          }
          return (
            <>
              Source: Official {registryLink} (scoring Jack &amp; Jill results only)
              {syncSuffix}.
            </>
          );
        })()}
      </p>
    </section>
  );
}
