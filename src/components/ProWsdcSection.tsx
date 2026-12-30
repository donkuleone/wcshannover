import { useEffect, useMemo, useState } from 'preact/hooks';
import { pickPublic, type PublicLocale } from '../lib/i18n.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import type { WcsEvent } from '../lib/types.ts';
import {
  getWsdcDivisionProgress,
  isWsdcMainDivisionCode,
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

export function getWsdcDivisionBadgeClasses(codeOrName: string): string {
  const key = String(codeOrName || '').trim().toUpperCase();
  if (key === 'CHMP' || key === 'CHAMPION' || key === 'CHAMPIONS') {
    return 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
  }
  if (key === 'ALS' || key === 'ALL-STAR' || key === 'ALL-STARS' || key === 'ALL STAR') {
    return 'bg-teal-500/15 text-teal-800 dark:text-teal-300';
  }
  if (key === 'ADV' || key === 'ADVANCED') {
    return 'bg-sky-500/15 text-sky-800 dark:text-sky-300';
  }
  return 'bg-slate-500/15 text-slate-700 dark:text-slate-300';
}

function getWsdcDivisionFrameClasses(codeOrName: string): string {
  const key = String(codeOrName || '').trim().toUpperCase();
  if (key === 'CHMP' || key === 'CHAMPION' || key === 'CHAMPIONS') {
    return 'border-amber-400/70 dark:border-amber-500/50 ring-1 ring-amber-500/20';
  }
  if (key === 'ALS' || key === 'ALL-STAR' || key === 'ALL-STARS' || key === 'ALL STAR') {
    return 'border-teal-400/70 dark:border-teal-500/50 ring-1 ring-teal-500/20';
  }
  if (key === 'ADV' || key === 'ADVANCED') {
    return 'border-sky-400/70 dark:border-sky-500/50 ring-1 ring-sky-500/20';
  }
  return 'border-slate-400/60 dark:border-slate-500/50';
}

function getWsdcDivisionBarClasses(codeOrName: string): string {
  const key = String(codeOrName || '').trim().toUpperCase();
  if (key === 'CHMP' || key === 'CHAMPION' || key === 'CHAMPIONS') return 'bg-amber-500';
  if (key === 'ALS' || key === 'ALL-STAR' || key === 'ALL-STARS' || key === 'ALL STAR') return 'bg-teal-500';
  if (key === 'ADV' || key === 'ADVANCED') return 'bg-sky-500';
  return 'bg-wcsPink-500';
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
                class={
                  isActiveCurrent
                    ? `rounded-lg border bg-white dark:bg-wcsNavy-800/90 p-2.5 ${getWsdcDivisionFrameClasses(d.code)}`
                    : 'rounded-lg border border-wcsNavy-100 dark:border-slate-700/60 bg-white/90 dark:bg-wcsNavy-800/75 opacity-85 p-2.5'
                }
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

export function ProWsdcSection({ slug, summary, events, pubLocale }: ProWsdcSectionProps) {
  const [history, setHistory] = useState<WsdcHistoryPayload | null>(null);
  const [chartRole, setChartRole] = useState<'all' | 'L' | 'F'>('all');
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

  const proHistory = history?.pros?.[slug];
  const allRows = proHistory?.rows || [];

  const filteredRows = useMemo(() => {
    if (chartRole === 'all') return allRows;
    return allRows.filter((r) => r[3] === chartRole);
  }, [allRows, chartRole]);

  const series = useMemo(() => buildCumulativeSeries(filteredRows), [filteredRows]);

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

  // Inline-SVG Verlaufschart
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

  return (
    <section
      class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-5"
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
      {series.length >= 2 && (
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
                    onClick={() => setChartRole(id)}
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
        </div>
      )}

      {/* Ausklappbare Turniertabelle */}
      {filteredRows.length > 0 && (
        <details class="rounded-xl border border-wcsNavy-200 dark:border-slate-700/80 overflow-hidden">
          <summary class="px-4 py-3 text-xs sm:text-sm font-bold text-wcsNavy-900 dark:text-white bg-wcsNavy-50/70 dark:bg-wcsNavy-900/60 cursor-pointer select-none flex items-center justify-between gap-2">
            <span>
              {pickPublic(
                {
                  de: `Turnierhistorie (${filteredRows.length} Ergebnisse)`,
                  en: `Competition history (${filteredRows.length} results)`,
                  fr: `Historique des compétitions (${filteredRows.length} résultats)`,
                  pl: `Historia turniejów (${filteredRows.length} wyników)`,
                },
                pubLocale,
              )}
            </span>
            <span class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400">
              {pickPublic({ de: 'Anzeigen', en: 'Toggle', fr: 'Afficher', pl: 'Rozwiń' }, pubLocale)}
            </span>
          </summary>
          <div class="px-4 py-2 overflow-x-auto bg-white dark:bg-wcsNavy-800/90">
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
