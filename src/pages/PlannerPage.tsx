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
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { MonthCalendar } from '../components/MonthCalendar.tsx';
import { PlannerFilterBar } from '../components/PlannerFilterBar.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { WatchlistToolbar } from '../components/WatchlistToolbar.tsx';
import { YearTimeline } from '../components/YearTimeline.tsx';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { formatDateDe } from '../lib/events.ts';
import { expandBoundedCoursesForList, isProEvent } from '../lib/filter.ts';
import {
  DEFAULT_PLANNER_FILTER,
  buildPlannerFilterSearch,
  eventMatchesPlannerSources,
  filterPlannerEvents,
  getPlannerCityOptions,
  getPlannerClubOptions,
  readPlannerFilterFromSearch,
  resolveHomeCityCoords,
  toLegacyMapFilterState,
  withHomeCityDistances,
  type PlannerFilterState,
} from '../lib/plannerFilter.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import type { EventsPayload, WcsEvent } from '../lib/types.ts';
import { useWatchlist } from '../lib/useWatchlist.ts';
import {
  readSavedParamFromSearch,
  resolveWatchlistEvents,
  type WatchlistViewMode,
} from '../lib/watchlist.ts';

export type PlannerViewMode = 'list' | 'calendar' | 'timeline' | 'map';

interface PlannerPageProps {
  initialView: PlannerViewMode;
  defaultFilter?: Partial<PlannerFilterState>;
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
  list: {
    breadcrumb: 'Events & Termine',
    heading: 'West Coast Swing Events & Termine',
    description:
      'Alle regionalen Partys, Kurse, Workshops, Pro-Events und WSDC-Festivals als filterbare Liste – oder wechsle oben direkt zu Timeline, Monatskalender und Event-Karte.',
    subscribeButtonId: 'kalender-hero-subscribe-btn',
    subscribePosition: 'Events-Hero',
  },
  timeline: {
    breadcrumb: 'Event-Planer',
    heading: 'West Coast Swing Event-Planer',
    description:
      'Alle regionalen Termine, Pro-Workshops und WSDC-Festivals auf einen Blick – mit Jahres-Timeline, Überschneidungs-Check, Liste, Monatskalender und Event-Karte.',
    subscribeButtonId: 'kalender-hero-subscribe-btn',
    subscribePosition: 'Planer-Hero',
  },
  calendar: {
    breadcrumb: 'Monatskalender',
    heading: 'West Coast Swing Monatskalender & Terminplanung',
    description:
      'Behalte Partys, Kurse, Workshops, Pro-Events und WSDC-Festivals im großen Monatsraster im Blick – oder wechsle oben direkt zu Liste, Timeline und Karte.',
    subscribeButtonId: 'kalender-hero-subscribe-btn',
    subscribePosition: 'Kalender-Hero',
  },
  map: {
    breadcrumb: 'Event-Karte',
    heading: 'West Coast Swing Event-Karte & Umkreisplanung',
    description:
      'Plane Partys, Kurse, Workshops, Pro-Events und WSDC-Festivals nach Entfernung ab Hannover – mit interaktivem Umkreis-Radius und Google-Maps-Route.',
    subscribeButtonId: 'karte-hero-subscribe-btn',
    subscribePosition: 'Karte-Hero',
  },
};

function readInitialPlannerView(fallback: PlannerViewMode): PlannerViewMode {
  if (typeof window === 'undefined') return fallback;
  const raw = (new URLSearchParams(window.location.search).get('view') || '').toLowerCase();
  if (raw === 'list' || raw === 'calendar' || raw === 'timeline' || raw === 'map') {
    return raw;
  }
  return fallback;
}

function readInitialPlannerFilter(defaultFilter?: Partial<PlannerFilterState>): PlannerFilterState {
  const base: PlannerFilterState = { ...DEFAULT_PLANNER_FILTER, ...(defaultFilter ?? {}) };
  if (typeof window === 'undefined') return base;
  return readPlannerFilterFromSearch(window.location.search, base);
}

export function PlannerPage({ initialView, defaultFilter }: PlannerPageProps) {
  const defaultPlannerState = useMemo<PlannerFilterState>(
    () => ({ ...DEFAULT_PLANNER_FILTER, ...(defaultFilter ?? {}) }),
    [defaultFilter],
  );
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [payload, setPayload] = useState<EventsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const watchlist = useWatchlist();
  const initialSaved = useMemo(
    () =>
      typeof window !== 'undefined'
        ? readSavedParamFromSearch(window.location.search)
        : { mode: 'off' as WatchlistViewMode, sharedIds: [] as string[] },
    [],
  );
  const [watchlistMode, setWatchlistMode] = useState<WatchlistViewMode>(initialSaved.mode);
  const [sharedWatchlistIds, setSharedWatchlistIds] = useState<string[]>(initialSaved.sharedIds);

  const [viewMode, setViewMode] = useState<PlannerViewMode>(() =>
    readInitialPlannerView(initialView),
  );
  const [filterState, setFilterState] = useState<PlannerFilterState>(() =>
    readInitialPlannerFilter(defaultFilter),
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
    const filterQs = buildPlannerFilterSearch(filterState, defaultPlannerState);
    const params = new URLSearchParams(filterQs.startsWith('?') ? filterQs.slice(1) : filterQs);
    if (viewMode !== initialView) {
      params.set('view', viewMode);
    }
    if (watchlistMode === 'shared' && sharedWatchlistIds.length > 0) {
      params.set('saved', sharedWatchlistIds.join(','));
    } else if (watchlistMode === 'mine') {
      params.set('saved', 'mine');
    }
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [viewMode, initialView, filterState, defaultPlannerState, watchlistMode, sharedWatchlistIds]);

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

  const ownWatchlist = useMemo(
    () => resolveWatchlistEvents(events, watchlist.savedIds),
    [events, watchlist.savedIds],
  );

  const activeWatchlist = useMemo(() => {
    if (watchlistMode === 'shared') {
      return resolveWatchlistEvents(events, sharedWatchlistIds);
    }
    if (watchlistMode === 'mine') {
      return ownWatchlist;
    }
    return { events: [] as WcsEvent[], missingCount: 0 };
  }, [watchlistMode, events, sharedWatchlistIds, ownWatchlist]);

  const effectiveBaseEvents = watchlistMode !== 'off' ? activeWatchlist.events : events;
  const effectiveFilterState = useMemo<PlannerFilterState>(
    () =>
      watchlistMode !== 'off'
        ? { ...filterState, regionalScope: 'all', proScope: 'de', wsdcScope: 'eu' }
        : filterState,
    [watchlistMode, filterState],
  );

  const homeCoords = useMemo(
    () => resolveHomeCityCoords(filterState.homeCity, events),
    [filterState.homeCity, events],
  );

  const sourceEvents = useMemo(
    () =>
      effectiveBaseEvents.filter((ev) =>
        eventMatchesPlannerSources(ev, effectiveFilterState, homeCoords),
      ),
    [effectiveBaseEvents, effectiveFilterState, homeCoords],
  );

  const filteredEvents = useMemo(
    () => filterPlannerEvents(effectiveBaseEvents, effectiveFilterState, { ignoreDate: false }),
    [effectiveBaseEvents, effectiveFilterState],
  );

  const displayFilteredEvents = useMemo(
    () => withHomeCityDistances(filteredEvents, filterState.homeCity, homeCoords),
    [filteredEvents, filterState.homeCity, homeCoords],
  );

  const listEntries = useMemo(
    () =>
      expandBoundedCoursesForList(displayFilteredEvents, {
        selectedDate: filterState.selectedDate,
      }),
    [displayFilteredEvents, filterState.selectedDate],
  );

  const calendarEvents = useMemo(
    () => filterPlannerEvents(effectiveBaseEvents, effectiveFilterState, { ignoreDate: true }),
    [effectiveBaseEvents, effectiveFilterState],
  );

  const legacyMapFilterState = useMemo(
    () => toLegacyMapFilterState(effectiveFilterState),
    [effectiveFilterState],
  );

  useEffect(() => {
    if (loading) return;
    if (filterState.city !== 'all') {
      const availableCities = getPlannerCityOptions(effectiveBaseEvents, effectiveFilterState);
      if (!availableCities.some((c) => c.key === filterState.city)) {
        setFilterState((prev) => (prev.city === 'all' ? prev : { ...prev, city: 'all' }));
      }
    }
    if (filterState.club !== 'all') {
      const availableClubs = getPlannerClubOptions(effectiveBaseEvents, effectiveFilterState);
      if (!availableClubs.includes(filterState.club)) {
        setFilterState((prev) => (prev.club === 'all' ? prev : { ...prev, club: 'all' }));
      }
    }
  }, [loading, effectiveBaseEvents, effectiveFilterState, filterState.city, filterState.club]);

  const updateFilterState = useCallback((patch: Partial<PlannerFilterState>) => {
    setFilterState((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilterState({ ...defaultPlannerState });
    setWatchlistMode('off');
    setSharedWatchlistIds([]);
  }, [defaultPlannerState]);

  const handleToggleWatchlistMode = useCallback(() => {
    setWatchlistMode((prev) => {
      const next: WatchlistViewMode = prev === 'off' ? 'mine' : 'off';
      if (next === 'off') {
        setSharedWatchlistIds([]);
      }
      trackUmamiEvent('Merkliste: Ansicht', {
        modus: next,
        anzahl: ownWatchlist.events.length,
      });
      return next;
    });
  }, [ownWatchlist.events.length]);

  const handleToggleSavedEvent = useCallback(
    (ev: WcsEvent, bereich: 'Liste' | 'Timeline') => {
      const added = watchlist.toggleSaved(ev.id);
      trackUmamiEvent('Merkliste: Event', {
        aktion: added ? 'hinzufuegen' : 'entfernen',
        bereich,
        wsdc: ev.wsdc ? 'ja' : 'nein',
        pro: isProEvent(ev) ? 'ja' : 'nein',
      });
    },
    [watchlist],
  );

  const handleImportShared = useCallback(() => {
    const validIds = activeWatchlist.events.map((ev) => ev.id);
    return watchlist.mergeSaved(validIds);
  }, [activeWatchlist.events, watchlist]);

  const handleSwitchToMine = useCallback(() => {
    setSharedWatchlistIds([]);
    setWatchlistMode('mine');
  }, []);

  const handleExitWatchlist = useCallback(() => {
    setSharedWatchlistIds([]);
    setWatchlistMode('off');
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
        nextView === 'list'
          ? 'liste'
          : nextView === 'calendar'
            ? 'monat'
            : nextView === 'timeline'
              ? 'timeline'
              : 'karte',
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
            </div>
          </div>
        </section>

        {/* Integrierter 4-Tab-Planer mit einheitlicher Filterleiste über alle Tabs */}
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
                id="planner-tab-list"
                aria-selected={viewMode === 'list'}
                onClick={() => handleSwitchView('list')}
                class={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-wcsPink-500 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900'
                }`}
              >
                <span>Liste</span>
              </button>
              <button
                type="button"
                role="tab"
                id="planner-tab-timeline"
                aria-selected={viewMode === 'timeline'}
                onClick={() => handleSwitchView('timeline')}
                class={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === 'timeline'
                    ? 'bg-wcsPink-500 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900'
                }`}
              >
                <span>Timeline</span>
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
                <span>Kalender</span>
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
                <span>Karte</span>
              </button>
            </div>
          </div>

          {/* Gemeinsame Filterleiste für Liste, Timeline, Kalender & Karte */}
          <PlannerFilterBar
            events={effectiveBaseEvents}
            state={effectiveFilterState}
            defaultState={defaultPlannerState}
            loading={loading}
            onUpdateState={updateFilterState}
            onResetFilters={resetFilters}
            watchlistMode={watchlistMode}
            savedCount={ownWatchlist.events.length}
            onToggleWatchlist={handleToggleWatchlistMode}
          />

          <WatchlistToolbar
            mode={watchlistMode}
            events={activeWatchlist.events}
            missingCount={activeWatchlist.missingCount}
            ownSavedIdSet={watchlist.savedIdSet}
            sharePathname="/planer/"
            shareView={viewMode}
            onImportShared={handleImportShared}
            onClearMine={watchlist.clearSaved}
            onExitWatchlist={handleExitWatchlist}
            onSwitchToMine={handleSwitchToMine}
          />

          {loadError ? (
            <div class="rounded-2xl bg-red-500/10 border border-red-400/40 p-4 text-sm text-red-700 dark:text-red-300">
              Konnte <code>/data/events.json</code> nicht laden: {loadError}
            </div>
          ) : viewMode === 'list' ? (
            <div id="planner-list-view" class="space-y-3.5">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-wcsNavy-600 dark:text-slate-400 px-1">
                <span>
                  {loading
                    ? 'Lade...'
                    : `${listEntries.length} ${
                        listEntries.length === 1 ? 'Termin' : 'Termine'
                      } gefunden`}
                  {filterState.selectedDate && (
                    <span class="ml-1.5 text-wcsPink-600 dark:text-wcsPink-400">
                      · Tag: {formatDateDe(filterState.selectedDate)}
                    </span>
                  )}
                </span>

                {payload && (
                  <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                    Stand: {new Date(payload.generatedAt).toLocaleString('de-DE')}
                  </span>
                )}
              </div>

              {loading ? (
                <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center text-sm text-wcsNavy-500 dark:text-slate-400">
                  Lade...
                </div>
              ) : listEntries.length === 0 ? (
                <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center space-y-3">
                  <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                    {watchlistMode !== 'off'
                      ? 'Aktuell keine passenden Termine in dieser Merkliste.'
                      : 'Keine passenden Termine für diese Filterauswahl gefunden.'}
                  </p>
                  <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                    {watchlistMode !== 'off'
                      ? 'Klicke bei beliebigen Events auf „☆ Merken“ oder zeige wieder alle Events an.'
                      : 'Tipp: Hebe den Umkreis-, Tages- oder Stadtfilter auf, um weitere Termine in der Region zu sehen.'}
                  </p>
                  <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {filterState.maxRadius !== null && (
                      <button
                        type="button"
                        onClick={() => updateFilterState({ maxRadius: null })}
                        class="px-3.5 py-2 rounded-xl text-xs font-bold bg-violet-600 hover:bg-violet-700 text-white cursor-pointer"
                      >
                        Umkreis aufheben
                      </button>
                    )}
                    {filterState.selectedDate && (
                      <button
                        type="button"
                        onClick={() => updateFilterState({ selectedDate: null })}
                        class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 cursor-pointer"
                      >
                        Tagesfilter aufheben
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={resetFilters}
                      class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white cursor-pointer"
                    >
                      Alle Filter zurücksetzen
                    </button>
                  </div>
                </div>
              ) : (
                <div class="space-y-2.5">
                  {listEntries.map((entry) => (
                    <EventCard
                      key={entry.instanceKey}
                      event={entry.event}
                      sourceEvent={entry.sourceEvent}
                      occurrenceIndex={entry.occurrenceIndex}
                      occurrenceTotal={entry.occurrenceTotal}
                      domId={
                        entry.isFirstForEvent
                          ? `event-${entry.sourceEvent.id}`
                          : `event-${entry.sourceEvent.id}-${entry.event.datum}`
                      }
                      allEvents={events}
                      isHighlighted={false}
                      isOverlayWsdc={false}
                      isOverlayProWorkshop={false}
                      isSaved={watchlist.isSaved(entry.sourceEvent.id)}
                      onToggleSaved={(ev) => handleToggleSavedEvent(ev, 'Liste')}
                      onOpenCalendarMenu={handleOpenCalendarMenu}
                      onFocusOnMap={handleFocusOnMap}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : viewMode === 'timeline' ? (
            <YearTimeline
              events={displayFilteredEvents}
              loading={loading}
              onOpenCalendarMenu={handleOpenCalendarMenu}
              onFocusOnMap={handleFocusOnMap}
              onResetFilters={resetFilters}
              savedIdSet={watchlist.savedIdSet}
              onToggleSaved={(ev) => handleToggleSavedEvent(ev, 'Timeline')}
              showRecurringToggle={false}
              defaultIncludeRecurring={true}
            />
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
                  events={sourceEvents}
                  filteredEvents={filteredEvents}
                  filterState={legacyMapFilterState}
                  radiusCenter={homeCoords}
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
                      : `${listEntries.length} ${
                          listEntries.length === 1 ? 'Termin' : 'Termine'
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

                {!loading && listEntries.length > 0 && (
                  <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {listEntries.map((entry) => (
                      <EventCard
                        key={entry.instanceKey}
                        event={entry.event}
                        sourceEvent={entry.sourceEvent}
                        occurrenceIndex={entry.occurrenceIndex}
                        occurrenceTotal={entry.occurrenceTotal}
                        domId={
                          entry.isFirstForEvent
                            ? `event-${entry.sourceEvent.id}`
                            : `event-${entry.sourceEvent.id}-${entry.event.datum}`
                        }
                        allEvents={events}
                        isHighlighted={false}
                        isOverlayWsdc={false}
                        isOverlayProWorkshop={false}
                        isSaved={watchlist.isSaved(entry.sourceEvent.id)}
                        onToggleSaved={(ev) => handleToggleSavedEvent(ev, 'Liste')}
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
