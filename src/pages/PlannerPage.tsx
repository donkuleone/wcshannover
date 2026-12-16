import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal.tsx';
import {
  CalendarExportMenu,
  type ActiveCalendarMenu,
  type CalendarArea,
} from '../components/CalendarExportMenu.tsx';
import { CalendarSubscribeModal } from '../components/CalendarSubscribeModal.tsx';
import { EventCard } from '../components/EventCard.tsx';
import { EventMap } from '../components/EventMap.tsx';
import { EventsFilterBar } from '../components/EventsFilterBar.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { MonthCalendar } from '../components/MonthCalendar.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { YearTimeline } from '../components/YearTimeline.tsx';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { formatDateDe } from '../lib/events.ts';
import {
  RESET_FILTER_STATE,
  filterEvents,
  getClubOptions,
  isProEvent,
  type FilterState,
} from '../lib/filter.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import {
  DEFAULT_TIMELINE_FILTER,
  readTimelineFilterFromSearch,
  type TimelineFilterState,
} from '../lib/timeline.ts';
import type { EventsPayload, WcsEvent } from '../lib/types.ts';
import {
  buildFilterSearch,
  readFilterStateFromSearch,
} from '../lib/urlState.ts';

export type PlannerViewMode = 'calendar' | 'timeline' | 'map';

interface PlannerPageProps {
  initialView: PlannerViewMode;
}

const VIEW_META: Record<
  PlannerViewMode,
  {
    breadcrumb: string;
    heading: string;
    description: string;
    subscribeButtonId: string;
    subscribePosition: string;
  }
> = {
  calendar: {
    breadcrumb: 'Monatskalender',
    heading: 'West Coast Swing Monatskalender & Terminplanung',
    description:
      'Behalte Partys, Kurse, Workshops und WSDC-Festivals im großen Monatsraster im Blick – oder wechsle oben direkt zur Jahres-Timeline und Event-Karte.',
    subscribeButtonId: 'kalender-hero-subscribe-btn',
    subscribePosition: 'Kalender-Hero',
  },
  timeline: {
    breadcrumb: 'WSDC & Pro-Events',
    heading: 'WSDC-Festivals & Pro-Workshops Jahresübersicht',
    description:
      'Alle kommenden WSDC-Registry-Events in Deutschland, DACH & Europa sowie kuratierte West-Coast-Swing-Pro-Workshops kompakt nach Monaten – mit Länderflagge und Überschneidungs-Check.',
    subscribeButtonId: 'wsdc-hero-subscribe-btn',
    subscribePosition: 'WSDC-Hero',
  },
  map: {
    breadcrumb: 'Event-Karte',
    heading: 'West Coast Swing Event-Karte & Umkreisplanung',
    description:
      'Plane Partys, Kurse, Workshops und WSDC-Festivals nach Entfernung ab Hannover – mit interaktivem Umkreis-Radius, Google-Maps-Route und direktem Wechsel zu Kalender & Jahres-Timeline.',
    subscribeButtonId: 'karte-hero-subscribe-btn',
    subscribePosition: 'Karte-Hero',
  },
};

function readInitialPlannerView(fallback: PlannerViewMode): PlannerViewMode {
  if (typeof window === 'undefined') return fallback;
  const raw = (new URLSearchParams(window.location.search).get('view') || '').toLowerCase();
  if (raw === 'calendar' || raw === 'timeline' || raw === 'map') {
    return raw;
  }
  return fallback;
}

export function PlannerPage({ initialView }: PlannerPageProps) {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [payload, setPayload] = useState<EventsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<PlannerViewMode>(() =>
    readInitialPlannerView(initialView),
  );
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilterState>(() =>
    typeof window !== 'undefined'
      ? readTimelineFilterFromSearch(window.location.search)
      : DEFAULT_TIMELINE_FILTER,
  );
  const [filterState, setFilterState] = useState<FilterState>(() =>
    typeof window !== 'undefined'
      ? readFilterStateFromSearch(window.location.search)
      : RESET_FILTER_STATE,
  );
  const [calendarMenu, setCalendarMenu] = useState<ActiveCalendarMenu | null>(null);
  const [hoveredEventId, setHoveredEventId] = useState<string | null>(null);
  const [mapFocusRequest, setMapFocusRequest] = useState<{
    event: WcsEvent;
    nonce: number;
  } | null>(null);

  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const [subscribeModalOpen, setSubscribeModalOpen] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let params: URLSearchParams;
    if (viewMode === 'timeline') {
      params = new URLSearchParams();
      if (viewMode !== initialView) params.set('view', 'timeline');
      if (timelineFilter.type !== DEFAULT_TIMELINE_FILTER.type) {
        params.set('type', timelineFilter.type);
      }
      if (timelineFilter.region !== DEFAULT_TIMELINE_FILTER.region) {
        params.set('region', timelineFilter.region);
      }
      if (timelineFilter.year !== 'all') {
        params.set('year', String(timelineFilter.year));
      }
      if (timelineFilter.search.trim()) {
        params.set('q', timelineFilter.search.trim());
      }
    } else {
      const filterQs = buildFilterSearch(filterState);
      params = new URLSearchParams(filterQs.startsWith('?') ? filterQs.slice(1) : filterQs);
      if (viewMode !== initialView) {
        params.set('view', viewMode);
      }
    }

    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [viewMode, initialView, filterState, timelineFilter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/data/events.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<EventsPayload>;
      })
      .then((data) => {
        if (!active) return;
        setPayload(data);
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

  const events = payload?.events ?? [];

  const filteredEvents = useMemo(
    () => filterEvents(events, filterState, { ignoreDate: false }),
    [events, filterState],
  );

  const calendarEvents = useMemo(
    () => filterEvents(events, filterState, { ignoreDate: true }),
    [events, filterState],
  );

  useEffect(() => {
    if (loading || filterState.club === 'all') return;
    const availableClubs = getClubOptions(events, filterState);
    if (!availableClubs.includes(filterState.club)) {
      setFilterState((prev) => (prev.club === 'all' ? prev : { ...prev, club: 'all' }));
    }
  }, [loading, events, filterState]);

  const updateFilterState = useCallback((patch: Partial<FilterState>) => {
    setFilterState((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilterState({ ...RESET_FILTER_STATE });
  }, []);

  const handleOpenCalendarMenu = useCallback(
    (event: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => {
      const rect = anchorEl.getBoundingClientRect();
      setCalendarMenu((prev) =>
        prev && prev.event.id === event.id && prev.area === area
          ? null
          : { event, area, anchorRect: rect, anchorEl },
      );
    },
    [],
  );

  const handleCloseCalendarMenu = useCallback(() => {
    setCalendarMenu(null);
  }, []);

  const handleSwitchView = useCallback((nextView: PlannerViewMode) => {
    setCalendarMenu(null);
    setViewMode(nextView);
    trackUmamiEvent('Planer: Ansicht', {
      ansicht:
        nextView === 'calendar' ? 'monat' : nextView === 'timeline' ? 'timeline' : 'karte',
    });
  }, []);

  const handleFocusOnMap = useCallback((ev: WcsEvent) => {
    setCalendarMenu(null);
    setViewMode('map');
    setMapFocusRequest((prev) => ({ event: ev, nonce: (prev?.nonce ?? 0) + 1 }));
    window.setTimeout(() => {
      document.getElementById('event-karte')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 60);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const meta = VIEW_META[viewMode];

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
        {/* Kopfzeile */}
        <section class="relative overflow-hidden bg-wcsNavy-150 dark:bg-wcsNavy-950/60 border-b border-wcsNavy-200 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-wcsPink-500/25 dark:bg-wcsPink-500/20 blur-3xl"
          />
          <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div class="space-y-2 max-w-2xl">
              <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <a
                  href="/"
                  class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
                >
                  Startseite
                </a>
                <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
                <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                  {meta.breadcrumb}
                </span>
              </div>
              <h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
                {meta.heading}
              </h1>
              <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                {meta.description}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                id={meta.subscribeButtonId}
                onClick={() => {
                  trackUmamiEvent('Kalender: Abo-Modal', { position: meta.subscribePosition });
                  setSubscribeModalOpen(true);
                }}
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsPink-500/45 dark:border-wcsPink-500/40 text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 shadow-xs transition-colors cursor-pointer"
              >
                <svg
                  class="w-3.5 h-3.5 text-wcsPink-500 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
                  />
                </svg>
                <span>Kalender abonnieren</span>
              </button>
              <a
                href="/veranstalter/"
                data-umami-event="Feature-Showcase"
                data-umami-event-feature="veranstalter"
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                Anbieter &amp; Konditionen
              </a>
              <a
                href="/bpm/"
                data-umami-event="Feature-Showcase"
                data-umami-event-feature="bpm"
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                BPM-Zähler
              </a>
            </div>
          </div>
        </section>

        {/* Integrierter 3-Tab-Planer: Monatskalender | Jahres-Timeline | Event-Karte */}
        <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div
              id="planner-view-tabs"
              role="tablist"
              aria-label="Planer-Ansicht wählen"
              class="inline-flex flex-wrap items-center rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-1 gap-1 shadow-xs"
            >
              <button
                type="button"
                role="tab"
                id="planner-tab-timeline"
                aria-selected={viewMode === 'timeline'}
                onClick={() => handleSwitchView('timeline')}
                class={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === 'timeline'
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900'
                }`}
              >
                <span>★ Jahres-Timeline (WSDC &amp; Pro)</span>
              </button>
              <button
                type="button"
                role="tab"
                id="planner-tab-calendar"
                aria-selected={viewMode === 'calendar'}
                onClick={() => handleSwitchView('calendar')}
                class={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === 'calendar'
                    ? 'bg-wcsPink-500 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900'
                }`}
              >
                <span>Monatskalender</span>
              </button>
              <button
                type="button"
                role="tab"
                id="planner-tab-map"
                aria-selected={viewMode === 'map'}
                onClick={() => handleSwitchView('map')}
                class={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === 'map'
                    ? 'bg-wcsPink-500 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900'
                }`}
              >
                <span>Event-Karte</span>
              </button>
            </div>
          </div>

          {viewMode === 'timeline' ? (
            loadError ? (
              <div class="rounded-2xl bg-red-500/10 border border-red-400/40 p-4 text-sm text-red-700 dark:text-red-300">
                Konnte <code>/data/events.json</code> nicht laden: {loadError}
              </div>
            ) : (
              <div class="space-y-8">
                <YearTimeline
                  events={events}
                  loading={loading}
                  filter={timelineFilter}
                  onChangeFilter={setTimelineFilter}
                  onOpenCalendarMenu={handleOpenCalendarMenu}
                  onOpenSubscribeModal={() => setSubscribeModalOpen(true)}
                />

                {/* Einordnung WSDC vs. Pro-Events */}
                <div class="rounded-2xl bg-wcsNavy-150/85 dark:bg-wcsNavy-800/70 border border-wcsNavy-200 dark:border-slate-700/80 border-l-4 border-l-wcsPink-500 px-4 py-3.5 text-xs text-wcsNavy-700 dark:text-slate-300 leading-relaxed space-y-1.5">
                  <p>
                    <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                      ★ WSDC-Festivals
                    </strong>{' '}
                    sind offiziell beim World Swing Dance Council akkreditierte Mehrtages-Events mit
                    Workshops, Partys und Punkte-Turnieren (Jack &amp; Jill).{' '}
                    <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                      ★ Pro-Events
                    </strong>{' '}
                    sind redaktionell geprüfte West-Coast-Swing-Workshops, Intensives und Weekender
                    in Deutschland mit Gast-Trainer:innen mindestens ab WSDC Advanced, All-Star oder
                    Champion.
                  </p>
                  <p>
                    Fehlt ein Pro-Workshop in Deutschland oder hat sich ein Termin geändert? Melde
                    es gerne über{' '}
                    <button
                      type="button"
                      onClick={() => setSubmitModalOpen(true)}
                      class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 underline hover:no-underline cursor-pointer"
                    >
                      „Veranstaltung melden“
                    </button>
                    .
                  </p>
                </div>
              </div>
            )
          ) : (
            <>
              <EventsFilterBar
                events={events}
                filteredEvents={filteredEvents}
                state={filterState}
                loading={loading}
                onUpdateState={updateFilterState}
                onResetFilters={resetFilters}
                onOpenSubmitModal={() => setSubmitModalOpen(true)}
                onOpenSubscribeModal={() => setSubscribeModalOpen(true)}
              />

              {loadError ? (
                <div class="rounded-2xl bg-red-500/10 border border-red-400/40 p-4 text-sm text-red-700 dark:text-red-300">
                  Konnte <code>/data/events.json</code> nicht laden: {loadError}
                </div>
              ) : (
                <>
                  {viewMode === 'calendar' ? (
                    <MonthCalendar
                      events={calendarEvents}
                      selectedDate={filterState.selectedDate}
                      onSelectDate={(iso) => updateFilterState({ selectedDate: iso })}
                      loading={loading}
                      standalone
                      onOpenCalendarMenu={handleOpenCalendarMenu}
                      onCloseCalendarMenu={handleCloseCalendarMenu}
                      onFocusOnMap={handleFocusOnMap}
                      onOpenSubscribeModal={() => setSubscribeModalOpen(true)}
                      onApplyDateToList={(iso) => {
                        updateFilterState({ selectedDate: iso });
                        document.getElementById('kalender-trefferliste')?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                      }}
                    />
                  ) : (
                    <EventMap
                      events={events}
                      filteredEvents={filteredEvents}
                      filterState={filterState}
                      loading={loading}
                      isVisible
                      standalone
                      hoveredEventId={hoveredEventId}
                      focusRequest={mapFocusRequest}
                      onOpenCalendarMenu={handleOpenCalendarMenu}
                      onCloseCalendarMenu={handleCloseCalendarMenu}
                    />
                  )}

                  <div id="kalender-trefferliste" class="space-y-3 pt-2 scroll-mt-24">
                    <div class="flex flex-wrap items-center justify-between gap-2 px-1">
                      <h2 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                        {loading
                          ? 'Lade...'
                          : `${filteredEvents.length} ${
                              filteredEvents.length === 1 ? 'Veranstaltung' : 'Veranstaltungen'
                            }${viewMode === 'map' ? ' in dieser Kartenauswahl' : ''}`}
                        {filterState.selectedDate && (
                          <span class="ml-2 text-sm font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                            · Tag: {formatDateDe(filterState.selectedDate)}
                          </span>
                        )}
                      </h2>
                      <a
                        href="/#veranstaltungen"
                        class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                      >
                        Zur vollständigen Übersicht →
                      </a>
                    </div>

                    {!loading && filteredEvents.length > 0 && (
                      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        {filteredEvents.map((ev) => (
                          <EventCard
                            key={ev.id}
                            event={ev}
                            allEvents={events}
                            isHighlighted={false}
                            isOverlayWsdc={filterState.wsdcMode === 'include' && ev.wsdc}
                            isOverlayProWorkshop={
                              filterState.proWorkshopMode === 'include' && isProEvent(ev)
                            }
                            onOpenCalendarMenu={handleOpenCalendarMenu}
                            onFocusOnMap={handleFocusOnMap}
                            onHoverEvent={viewMode === 'map' ? setHoveredEventId : undefined}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </main>

      <Footer isSubpage />
      <CalendarExportMenu menu={calendarMenu} onClose={handleCloseCalendarMenu} />
      <CalendarSubscribeModal
        open={subscribeModalOpen}
        onClose={() => setSubscribeModalOpen(false)}
        events={events}
      />
      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
