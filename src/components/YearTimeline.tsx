import { useMemo } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { getEventLinks, getRegistrationLinkLabel } from '../lib/events.ts';
import { isProEvent } from '../lib/filter.ts';
import { formatRadiusKm } from '../lib/geo.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import {
  DEFAULT_TIMELINE_FILTER,
  filterTimelineEvents,
  getAvailableTimelineYears,
  getTimelineFacetCounts,
  groupTimelineEventsByMonth,
  type TimelineFilterState,
  type TimelineTypeFilter,
} from '../lib/timeline.ts';
import {
  classifyTicketStatus,
  parseTrainerList,
  type TicketStatusTone,
} from '../lib/travel.ts';
import type { WcsEvent, WsdcRegion } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';

interface YearTimelineProps {
  events: readonly WcsEvent[];
  loading: boolean;
  filter: TimelineFilterState;
  onChangeFilter: (next: TimelineFilterState) => void;
  onOpenCalendarMenu: (event: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onOpenSubscribeModal?: () => void;
  compactHeader?: boolean;
}

function getTicketStatusClasses(tone: TicketStatusTone): string {
  if (tone === 'positive') {
    return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30';
  }
  if (tone === 'warning') {
    return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/35';
  }
  if (tone === 'danger') {
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/35';
  }
  return 'bg-wcsNavy-150 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700';
}

export function YearTimeline({
  events,
  loading,
  filter,
  onChangeFilter,
  onOpenCalendarMenu,
  onOpenSubscribeModal,
  compactHeader = false,
}: YearTimelineProps) {
  const availableYears = useMemo(
    () => getAvailableTimelineYears(events, filter.region, filter.type),
    [events, filter.region, filter.type],
  );

  const effectiveFilter = useMemo<TimelineFilterState>(() => {
    if (filter.year !== 'all' && availableYears.length > 0 && !availableYears.includes(filter.year)) {
      return { ...filter, year: 'all' };
    }
    return filter;
  }, [filter, availableYears]);

  const filteredEvents = useMemo(
    () => filterTimelineEvents(events, effectiveFilter),
    [events, effectiveFilter],
  );

  const monthGroups = useMemo(
    () => groupTimelineEventsByMonth(filteredEvents),
    [filteredEvents],
  );

  const facetCounts = useMemo(
    () => getTimelineFacetCounts(events, effectiveFilter),
    [events, effectiveFilter],
  );

  const totalConflicts = useMemo(
    () => monthGroups.reduce((sum, g) => sum + (g.conflictCount > 0 ? 1 : 0), 0),
    [monthGroups],
  );

  const isDefaultFilter =
    effectiveFilter.type === DEFAULT_TIMELINE_FILTER.type &&
    effectiveFilter.region === DEFAULT_TIMELINE_FILTER.region &&
    effectiveFilter.year === DEFAULT_TIMELINE_FILTER.year &&
    !effectiveFilter.search.trim();

  const updateFilter = (patch: Partial<TimelineFilterState>) => {
    const next = { ...effectiveFilter, ...patch };
    onChangeFilter(next);
    trackUmamiEvent('Timeline: Filter', {
      typ: next.type,
      raum: next.region,
      jahr: String(next.year),
    });
  };

  const TYPE_OPTIONS: ReadonlyArray<{ id: TimelineTypeFilter; label: string; activeClass: string }> = [
    {
      id: 'all',
      label: 'Alle',
      activeClass: 'bg-wcsPink-500 text-white shadow-xs',
    },
    {
      id: 'wsdc',
      label: '★ WSDC',
      activeClass: 'bg-violet-600 text-white shadow-xs',
    },
    {
      id: 'pro',
      label: '★ Pro-Events',
      activeClass: 'bg-teal-600 text-white shadow-xs',
    },
  ];

  const REGION_OPTIONS: ReadonlyArray<{ id: WsdcRegion; label: string }> = [
    { id: 'de', label: '🇩🇪 DE' },
    { id: 'dach', label: 'DACH' },
    { id: 'eu', label: '🇪🇺 Europa' },
  ];

  return (
    <div id="wsdc-pro-timeline" class="space-y-5">
      {/* Steuerungs- & Filterleiste */}
      <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 sm:p-5 shadow-sm space-y-3.5">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Typ- & Raum-Filter */}
          <div class="flex flex-wrap items-center gap-2.5">
            <div
              id="timeline-type-control"
              role="group"
              aria-label="Event-Typ filtern"
              class="inline-flex flex-wrap items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-1 gap-1"
            >
              {TYPE_OPTIONS.map((opt) => {
                const active = effectiveFilter.type === opt.id;
                const count = facetCounts.byType[opt.id];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-timeline-type={opt.id}
                    aria-pressed={active}
                    onClick={() => updateFilter({ type: opt.id })}
                    class={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? opt.activeClass
                        : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                    }`}
                  >
                    {opt.label}{' '}
                    <span class={active ? 'opacity-90' : 'opacity-65'}>
                      ({loading ? '…' : count})
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              id="timeline-region-control"
              role="group"
              aria-label="Region filtern"
              class="inline-flex items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-1 gap-1"
            >
              {REGION_OPTIONS.map((opt) => {
                const active = effectiveFilter.region === opt.id;
                const count = facetCounts.byRegion[opt.id];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-timeline-region={opt.id}
                    aria-pressed={active}
                    onClick={() => updateFilter({ region: opt.id })}
                    class={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-wcsNavy-800 dark:bg-slate-100 text-white dark:text-wcsNavy-900 shadow-xs'
                        : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                    }`}
                  >
                    {opt.label}{' '}
                    <span class={active ? 'opacity-90' : 'opacity-65'}>
                      ({loading ? '…' : count})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Jahres-Pills */}
            {availableYears.length > 1 && (
              <div
                id="timeline-year-control"
                role="group"
                aria-label="Jahr filtern"
                class="inline-flex items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-1 gap-1"
              >
                <button
                  type="button"
                  data-timeline-year="all"
                  aria-pressed={effectiveFilter.year === 'all'}
                  onClick={() => updateFilter({ year: 'all' })}
                  class={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    effectiveFilter.year === 'all'
                      ? 'bg-wcsPink-500 text-white shadow-xs'
                      : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                  }`}
                >
                  Alle Jahre
                </button>
                {availableYears.map((yr) => {
                  const active = effectiveFilter.year === yr;
                  return (
                    <button
                      key={yr}
                      type="button"
                      data-timeline-year={String(yr)}
                      aria-pressed={active}
                      onClick={() => updateFilter({ year: yr })}
                      class={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-wcsPink-500 text-white shadow-xs'
                          : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Suche */}
          <div class="relative w-full lg:w-64 shrink-0">
            <input
              id="timeline-search-input"
              type="search"
              value={effectiveFilter.search}
              onInput={(e) =>
                onChangeFilter({
                  ...effectiveFilter,
                  search: (e.target as HTMLInputElement).value,
                })
              }
              placeholder="Event, Stadt, Land oder Pro..."
              aria-label="Jahres-Timeline durchsuchen"
              class="w-full pl-9 pr-3 py-2 rounded-xl text-xs font-medium bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 placeholder:text-wcsNavy-500 dark:placeholder:text-slate-500 focus:outline-none focus:border-wcsPink-500"
            />
            <svg
              class="w-4 h-4 text-wcsNavy-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="m21 21-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z"
              />
            </svg>
          </div>
        </div>

        {/* Status- & Monats-Sprungleiste */}
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-wcsNavy-200/80 dark:border-slate-700/70 text-xs">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-wcsNavy-600 dark:text-slate-400">
            <span id="timeline-result-summary" class="font-bold text-wcsNavy-900 dark:text-white">
              {loading
                ? 'Lade...'
                : `${filteredEvents.length} ${
                    filteredEvents.length === 1 ? 'Event' : 'Events'
                  } in ${monthGroups.length} ${monthGroups.length === 1 ? 'Monat' : 'Monaten'}`}
            </span>
            {!loading && totalConflicts > 0 && (
              <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                <span aria-hidden="true">⚡</span>
                <span>
                  Wochenend-Überschneidungen in {totalConflicts}{' '}
                  {totalConflicts === 1 ? 'Monat' : 'Monaten'} markiert
                </span>
              </span>
            )}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            {!isDefaultFilter && (
              <button
                type="button"
                id="timeline-reset-btn"
                onClick={() => onChangeFilter({ ...DEFAULT_TIMELINE_FILTER })}
                class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
              >
                Filter zurücksetzen
              </button>
            )}
            {compactHeader && onOpenSubscribeModal && (
              <button
                type="button"
                onClick={() => {
                  trackUmamiEvent('Kalender: Abo-Modal', { position: 'Kalender-Timeline' });
                  onOpenSubscribeModal();
                }}
                class="inline-flex items-center gap-1 text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
              >
                <span>Als Kalender abonnieren</span>
              </button>
            )}
          </div>
        </div>

        {/* Monats-Sprungmarken */}
        {!loading && monthGroups.length > 1 && (
          <nav
            aria-label="Monate direkt anspringen"
            class="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
          >
            {monthGroups.map((group) => (
              <a
                key={group.monthKey}
                href={`#timeline-month-${group.monthKey}`}
                onClick={() =>
                  trackUmamiEvent('Timeline: Monat-Sprung', { monat: group.monthKey })
                }
                class="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
              >
                <span>{group.shortLabel}</span>
                <span class="opacity-65">({group.items.length})</span>
              </a>
            ))}
          </nav>
        )}
      </div>

      {/* Ladezustand / Leerer Zustand / Monatsgruppen */}
      {loading ? (
        <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center text-sm text-wcsNavy-500 dark:text-slate-400">
          Lade...
        </div>
      ) : monthGroups.length === 0 ? (
        <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center space-y-2">
          <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
            Keine WSDC- oder Pro-Events für diese Auswahl gefunden.
          </p>
          <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
            Probiere eine größere Region (z. B. DACH oder Europa) oder setze die Filter zurück.
          </p>
          <button
            type="button"
            onClick={() => onChangeFilter({ ...DEFAULT_TIMELINE_FILTER })}
            class="mt-2 inline-flex items-center px-3.5 py-1.5 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors cursor-pointer"
          >
            Standardansicht wiederherstellen
          </button>
        </div>
      ) : (
        <div class="space-y-6">
          {monthGroups.map((group) => (
            <section
              key={group.monthKey}
              id={`timeline-month-${group.monthKey}`}
              data-timeline-month={group.monthKey}
              aria-labelledby={`timeline-heading-${group.monthKey}`}
              class="scroll-mt-24 space-y-2.5"
            >
              {/* Monats-Kopfzeile */}
              <div class="flex flex-wrap items-center justify-between gap-2 px-1">
                <div class="flex items-center gap-2.5">
                  <h2
                    id={`timeline-heading-${group.monthKey}`}
                    class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white tracking-tight"
                  >
                    {group.label}
                  </h2>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-wcsNavy-150 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700">
                    {group.items.length} {group.items.length === 1 ? 'Event' : 'Events'}
                  </span>
                </div>
                <div class="flex items-center gap-2 text-[11px] font-semibold">
                  {group.wsdcCount > 0 && (
                    <span class="text-violet-700 dark:text-violet-300">
                      ★ {group.wsdcCount} WSDC
                    </span>
                  )}
                  {group.proCount > 0 && (
                    <span class="text-teal-700 dark:text-teal-300">
                      ★ {group.proCount} Pro
                    </span>
                  )}
                </div>
              </div>

              {/* Event-Zeilen im Monat */}
              <div class="space-y-2">
                {group.items.map((item) => {
                  const { event: ev, countryFlag, countryName, city, dateBadge, conflict } = item;
                  const isPro = isProEvent(ev);
                  const detailPath = getEventDetailPath(ev);
                  const links = getEventLinks(ev);
                  const ticketBadge = classifyTicketStatus(ev.ticketStatus);
                  const trainers = parseTrainerList(ev.trainer);
                  const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
                  const proFlag = isPro ? 'ja' : 'nein';

                  const accentBorder = ev.wsdc
                    ? 'border-l-4 border-l-violet-600'
                    : 'border-l-4 border-l-teal-600';

                  const conflictSummary = conflict
                    ? conflict.peers
                        .slice(0, 2)
                        .map((p) => `${p.countryFlag} ${p.titel}`)
                        .join(', ') +
                      (conflict.peers.length > 2 ? ` +${conflict.peers.length - 2} weitere` : '')
                    : '';

                  return (
                    <article
                      key={ev.id}
                      data-timeline-event-id={ev.id}
                      data-timeline-conflict={conflict ? 'true' : 'false'}
                      class={`rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 ${accentBorder} px-3.5 sm:px-4 py-3 shadow-xs hover:border-wcsPink-500/40 transition-colors`}
                    >
                      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        {/* Linker Block: Datum + Inhalt */}
                        <div class="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
                          {/* Datums-Spalte */}
                          <div class="shrink-0 w-24 sm:w-28 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900/90 border border-wcsNavy-200/80 dark:border-slate-700/70 px-2.5 py-1.5 text-center">
                            <div class="text-xs sm:text-[13px] font-extrabold text-wcsNavy-900 dark:text-white leading-tight tabular-nums">
                              {dateBadge.dateText}
                            </div>
                            {dateBadge.weekdayText && (
                              <div class="text-[10px] font-semibold text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                                {dateBadge.weekdayText}
                              </div>
                            )}
                          </div>

                          {/* Titel, Ort, Badges, Überschneidung */}
                          <div class="min-w-0 flex-1 space-y-1">
                            <div class="flex flex-wrap items-center gap-1.5">
                              {ev.wsdc ? (
                                <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-600 text-white">
                                  ★ WSDC
                                </span>
                              ) : (
                                <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-600 text-white">
                                  ★ Pro-Event
                                </span>
                              )}

                              <span
                                class="inline-flex items-center gap-1 text-xs font-semibold text-wcsNavy-700 dark:text-slate-200"
                                title={countryName}
                              >
                                <span aria-hidden="true">{countryFlag}</span>
                                <span>{city}</span>
                                {ev.distanceKm !== null && ev.distanceKm > 0 && (
                                  <span class="text-[11px] font-medium text-wcsNavy-500 dark:text-slate-400">
                                    · ~{formatRadiusKm(ev.distanceKm)}
                                  </span>
                                )}
                              </span>

                              {ticketBadge && (
                                <span
                                  class={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${getTicketStatusClasses(ticketBadge.tone)}`}
                                  title={ticketBadge.fullLabel}
                                >
                                  {ticketBadge.label}
                                </span>
                              )}
                            </div>

                            <h3 class="text-sm sm:text-[15px] font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                              {detailPath ? (
                                <a
                                  href={detailPath}
                                  onClick={() =>
                                    trackUmamiEvent('Event-Detailseite', {
                                      bereich: 'Timeline',
                                      wsdc: wsdcFlag,
                                      pro: proFlag,
                                    })
                                  }
                                  class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                                >
                                  {ev.titel}
                                </a>
                              ) : (
                                ev.titel
                              )}
                            </h3>

                            {trainers.length > 0 && (
                              <p class="text-[11px] text-wcsNavy-600 dark:text-slate-400 truncate">
                                <span class="font-semibold">Pros:</span> {trainers.join(', ')}
                              </p>
                            )}

                            {conflict && (
                              <p
                                data-conflict-notice="true"
                                class="inline-flex flex-wrap items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2 py-0.5 mt-0.5"
                              >
                                <span aria-hidden="true">⚡</span>
                                <span>
                                  Selbes Wochenende wie {conflictSummary}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Rechter Block: Kompakte Aktionen */}
                        <div class="flex flex-wrap items-center gap-1.5 md:justify-end shrink-0 pl-0 md:pl-2">
                          <button
                            type="button"
                            onClick={(e) =>
                              onOpenCalendarMenu(ev, 'Timeline', e.currentTarget as HTMLElement)
                            }
                            class="calendar-menu-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500 transition-colors cursor-pointer"
                          >
                            <span>Zum Kalender ▾</span>
                          </button>

                          {links.website && (
                            <a
                              href={links.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                trackUmamiEvent('Event-Link', {
                                  typ: 'website',
                                  bereich: 'Timeline',
                                  wsdc: wsdcFlag,
                                  pro: proFlag,
                                })
                              }
                              class="inline-flex items-center px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
                            >
                              Website ↗
                            </a>
                          )}

                          {links.anmeldung && (
                            <a
                              href={links.anmeldung}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                trackUmamiEvent('Event-Link', {
                                  typ: 'anmeldung',
                                  bereich: 'Timeline',
                                  wsdc: wsdcFlag,
                                  pro: proFlag,
                                })
                              }
                              class="inline-flex items-center px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
                            >
                              {getRegistrationLinkLabel(links.anmeldung)} ↗
                            </a>
                          )}

                          {detailPath && (
                            <a
                              href={detailPath}
                              onClick={() =>
                                trackUmamiEvent('Event-Detailseite', {
                                  bereich: 'Timeline',
                                  wsdc: wsdcFlag,
                                  pro: proFlag,
                                })
                              }
                              class="inline-flex items-center px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:bg-wcsPink-500/10 transition-colors"
                            >
                              Details →
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
