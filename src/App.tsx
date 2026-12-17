import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BpmModal } from './components/BpmModal.tsx';
import {
  CalendarExportMenu,
  type ActiveCalendarMenu,
  type CalendarArea,
} from './components/CalendarExportMenu.tsx';
import { CalendarSubscribeModal } from './components/CalendarSubscribeModal.tsx';
import { EventCard } from './components/EventCard.tsx';
import { EventMap } from './components/EventMap.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { HistorySection } from './components/HistorySection.tsx';
import { ImpressumSection } from './components/ImpressumSection.tsx';
import { MonthCalendar } from './components/MonthCalendar.tsx';
import { PlannerFilterBar } from './components/PlannerFilterBar.tsx';
import { SubmitEventModal } from './components/SubmitEventModal.tsx';
import { WatchlistToolbar } from './components/WatchlistToolbar.tsx';
import { WhatsAppModal } from './components/WhatsAppModal.tsx';
import { YearTimeline } from './components/YearTimeline.tsx';
import { trackUmamiEvent } from './lib/analytics.ts';
import { downloadEventsCsv } from './lib/csv.ts';
import { formatDateDe } from './lib/events.ts';
import {
  expandBoundedCoursesForList,
  isOverregionalProEvent,
  isProEvent,
} from './lib/filter.ts';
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
  type PlannerFilterState,
} from './lib/plannerFilter.ts';
import { getWsdcRegionForEvent } from './lib/share.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from './lib/theme.ts';
import type { EventsPayload, WcsEvent } from './lib/types.ts';
import { readFocusedEventIdFromHash } from './lib/urlState.ts';
import { useWatchlist } from './lib/useWatchlist.ts';
import {
  readSavedParamFromSearch,
  resolveWatchlistEvents,
  type WatchlistViewMode,
} from './lib/watchlist.ts';

type MobileView = 'list' | 'timeline' | 'calendar' | 'map';
type ListViewMode = 'list' | 'timeline';

export function App() {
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

  const [filterState, setFilterState] = useState<PlannerFilterState>(() =>
    typeof window !== 'undefined'
      ? readPlannerFilterFromSearch(window.location.search)
      : DEFAULT_PLANNER_FILTER,
  );
  const [noticeExpanded, setNoticeExpanded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>('list');
  const [listViewMode, setListViewMode] = useState<ListViewMode>('list');
  const [sidebarTab, setSidebarTab] = useState<'calendar' | 'map'>('calendar');
  const [compactSidebar, setCompactSidebar] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 1024px) and (max-height: 860px)').matches
      : false,
  );
  const [calendarMenu, setCalendarMenu] = useState<ActiveCalendarMenu | null>(null);
  const [focusedEventId, setFocusedEventId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? readFocusedEventIdFromHash(window.location.hash) : null,
  );
  const [hoveredEventId, setHoveredEventId] = useState<string | null>(null);
  const [mapFocusRequest, setMapFocusRequest] = useState<{
    event: WcsEvent;
    nonce: number;
  } | null>(null);

  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const [subscribeModalOpen, setSubscribeModalOpen] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px) and (max-height: 860px)');
    const onChange = (e: MediaQueryListEvent) => setCompactSidebar(e.matches);
    setCompactSidebar(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const filterQs = buildPlannerFilterSearch(filterState, DEFAULT_PLANNER_FILTER);
    const params = new URLSearchParams(filterQs.startsWith('?') ? filterQs.slice(1) : filterQs);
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
  }, [filterState, watchlistMode, sharedWatchlistIds]);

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

  const listEntries = useMemo(
    () =>
      expandBoundedCoursesForList(filteredEvents, {
        selectedDate: filterState.selectedDate,
      }),
    [filteredEvents, filterState.selectedDate],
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

  const handledFocusIdRef = useRef<string | null>(null);
  const scrolledFocusIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!focusedEventId || loading) return;
    if (handledFocusIdRef.current === focusedEventId) return;
    handledFocusIdRef.current = focusedEventId;

    if (filteredEvents.some((ev) => ev.id === focusedEventId)) return;

    const target = events.find((ev) => ev.id === focusedEventId);
    if (!target) return;

    if (target.wsdc) {
      setFilterState((prev) => ({
        ...prev,
        categories: [],
        regionalScope: 'off',
        proScope: 'off',
        wsdcScope: getWsdcRegionForEvent(target),
        city: 'all',
        maxRadius: null,
        club: 'all',
        search: '',
        selectedDate: null,
      }));
    } else if (isOverregionalProEvent(target)) {
      setFilterState((prev) => ({
        ...prev,
        categories: [],
        regionalScope: 'off',
        proScope: 'de',
        wsdcScope: 'off',
        city: 'all',
        maxRadius: null,
        club: 'all',
        search: '',
        selectedDate: null,
      }));
    } else {
      setFilterState((prev) => ({
        ...prev,
        categories: [],
        regionalScope: 'all',
        proScope: prev.proScope === 'off' ? 'region' : prev.proScope,
        city: target.region || 'all',
        maxRadius: null,
        club: 'all',
        search: '',
        selectedDate: null,
      }));
    }
  }, [focusedEventId, loading, events, filteredEvents]);

  useEffect(() => {
    if (!focusedEventId || loading) return;
    if (scrolledFocusIdRef.current === focusedEventId) return;
    const el = document.getElementById(`event-${focusedEventId}`);
    if (el) {
      scrolledFocusIdRef.current = focusedEventId;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedEventId, loading, filteredEvents]);

  const updateFilterState = useCallback((patch: Partial<PlannerFilterState>) => {
    setFilterState((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilterState({ ...DEFAULT_PLANNER_FILTER });
    setFocusedEventId(null);
    setWatchlistMode('off');
    setSharedWatchlistIds([]);
  }, []);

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

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      trackUmamiEvent('Filter-Link kopieren', {
        modus: filterState.wsdcScope !== 'off' ? filterState.wsdcScope : filterState.proScope,
      });
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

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

  const handleFocusOnMap = useCallback((ev: WcsEvent) => {
    setMobileView('map');
    setSidebarTab('map');
    setMapFocusRequest((prev) => ({ event: ev, nonce: (prev?.nonce ?? 0) + 1 }));
    const mapCard = document.getElementById('event-karte');
    if (mapCard) {
      mapCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const handleSelectMobileView = (view: MobileView) => {
    setMobileView(view);
    if (view === 'list' || view === 'timeline') {
      setListViewMode(view);
    }
    trackUmamiEvent('Mobil-Ansicht', { ansicht: view });
  };

  const handleSelectListView = (mode: ListViewMode) => {
    setListViewMode(mode);
    setMobileView((prev) => (prev === 'list' || prev === 'timeline' ? mode : prev));
    trackUmamiEvent('Listen-Ansicht', { ansicht: mode });
  };

  const handleSelectSidebarTab = (tab: 'calendar' | 'map') => {
    setSidebarTab(tab);
    trackUmamiEvent('Seitenleiste-Ansicht', { ansicht: tab });
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div class="min-h-screen flex flex-col">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => setBpmModalOpen(true)}
      />

      <main class="flex-1">
        <HeroSection
          events={events}
          loading={loading}
          theme={theme}
          onOpenCalendarMenu={handleOpenCalendarMenu}
          onOpenWhatsAppModal={() => setWhatsAppModalOpen(true)}
          onOpenBpmModal={() => setBpmModalOpen(true)}
          onOpenSubscribeModal={() => setSubscribeModalOpen(true)}
        />

        {/* VERANSTALTUNGEN: Kopfzeile + Hinweisbox + einheitliche Filterleiste + 2-Spalten-Layout */}
        <section
          id="veranstaltungen"
          class="py-10 sm:py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-6 scroll-mt-24"
        >
          <div class="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-wcsPink-500">
                Live-Kalender &amp; Event-Karte
              </span>
              <h2 class="text-2xl sm:text-3xl font-extrabold text-wcsNavy-900 dark:text-white">
                Veranstaltungen &amp; Kurse
              </h2>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="open-calendar-subscribe-btn"
                onClick={() => {
                  trackUmamiEvent('Kalender: Abo-Modal', { position: 'Aktionsleiste' });
                  setSubscribeModalOpen(true);
                }}
                class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsPink-500/45 dark:border-wcsPink-500/40 text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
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
                    d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5m-9-3.75h.008v.008H12v-.008Z"
                  />
                </svg>
                <span>Kalender abonnieren</span>
              </button>

              <a
                href="/veranstalter/"
                id="open-organizers-link"
                data-umami-event="Anbieter-Vergleich"
                data-umami-event-position="Aktionsleiste"
                class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
              >
                <span>Anbieter &amp; Konditionen →</span>
              </a>

              <button
                type="button"
                onClick={handleCopyShareUrl}
                class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 transition-colors cursor-pointer"
              >
                <span>{copiedLink ? '✓ Link kopiert' : 'Filter-Link kopieren'}</span>
              </button>

              <button
                type="button"
                disabled={loading || filteredEvents.length === 0}
                onClick={() => {
                  trackUmamiEvent('CSV-Export', { anzahl: filteredEvents.length });
                  downloadEventsCsv(filteredEvents);
                }}
                class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <span>CSV-Export ({filteredEvents.length})</span>
              </button>
            </div>
          </div>

          {/* Hinweisbox (Mobil kompakt aufklappbar, ab sm: vollständig inline, mit Pink-Akzentbalken) */}
          <div class="rounded-2xl bg-wcsNavy-150/85 dark:bg-wcsNavy-800/70 border border-wcsNavy-200 dark:border-slate-700/80 border-l-4 border-l-wcsPink-500 dark:border-l-wcsPink-500 px-3.5 sm:px-4 py-3 sm:py-3.5 flex items-start gap-2.5 sm:gap-3">
            <svg
              class="w-5 h-5 text-wcsPink-500 shrink-0 mt-0.5"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z"
              />
            </svg>
            <div class="min-w-0 flex-1 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
              <p>
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">Hinweis:</strong>{' '}
                Termine werden{' '}
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                  automatisiert
                </strong>{' '}
                aus öffentlichen Quellen (Vereine, Tanzschulen, Facebook) erfasst.
                <span
                  id="content-notice-details"
                  class={noticeExpanded ? 'block mt-1.5 sm:mt-0 sm:inline' : 'hidden sm:inline'}
                >
                  {' '}
                  Stimmt eine Angabe nicht, liegt das meist an der Originalquelle. Fehlende Termine
                  oder Korrekturen kannst du vorab über{' '}
                  <button
                    type="button"
                    id="open-submit-modal-notice"
                    onClick={() => {
                      trackUmamiEvent('Veranstaltung melden öffnen', { position: 'Hinweisbox' });
                      setSubmitModalOpen(true);
                    }}
                    class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 underline hover:no-underline cursor-pointer"
                  >
                    „Veranstaltung melden“
                  </button>{' '}
                  einreichen – noch besser ist die Pflege direkt an der Quelle, damit alles
                  automatisch aktuell bleibt.
                </span>
              </p>
              <button
                type="button"
                id="toggle-content-notice-btn"
                aria-expanded={noticeExpanded}
                aria-controls="content-notice-details"
                onClick={() => setNoticeExpanded((open) => !open)}
                class="sm:hidden mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 cursor-pointer"
              >
                {noticeExpanded ? 'Weniger anzeigen' : 'Mehr Infos & Korrekturen'}
              </button>
            </div>
          </div>

          <PlannerFilterBar
            events={effectiveBaseEvents}
            state={effectiveFilterState}
            defaultState={DEFAULT_PLANNER_FILTER}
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
            shareView="timeline"
            plannerHref="/planer/?saved=mine"
            onImportShared={handleImportShared}
            onClearMine={watchlist.clearSaved}
            onExitWatchlist={handleExitWatchlist}
            onSwitchToMine={handleSwitchToMine}
          />

          {/* Mobil (< lg): 4er-Tab-Leiste (Liste / Timeline / Kalender / Karte) */}
          <div class="lg:hidden grid grid-cols-4 gap-1 p-1 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-sm">
            {(
              [
                { key: 'list', label: 'Liste' },
                { key: 'timeline', label: 'Timeline' },
                { key: 'calendar', label: 'Kalender' },
                { key: 'map', label: 'Karte' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                id={`mobile-tab-${tab.key}`}
                type="button"
                onClick={() => handleSelectMobileView(tab.key)}
                class={`py-2 px-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  mobileView === tab.key
                    ? 'bg-wcsPink-500 text-white shadow-sm'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loadError ? (
            <div class="rounded-2xl bg-red-500/10 border border-red-400/40 p-4 text-sm text-red-700 dark:text-red-300">
              Konnte <code>/data/events.json</code> nicht laden: {loadError}
            </div>
          ) : (
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Linke Spalte (Desktop lg+): Monatskalender + Interaktive Event-Karte */}
              <div class="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
                {compactSidebar && (
                  <div
                    id="sidebar-view-tabs"
                    class="hidden lg:grid grid-cols-2 gap-1 p-1 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                  >
                    {(
                      [
                        { key: 'calendar', label: 'Kalender' },
                        { key: 'map', label: 'Karte' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.key}
                        id={`sidebar-tab-${tab.key}`}
                        type="button"
                        onClick={() => handleSelectSidebarTab(tab.key)}
                        class={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          sidebarTab === tab.key
                            ? 'bg-wcsPink-500 text-white shadow-sm'
                            : 'text-wcsNavy-700 dark:text-slate-300 hover:text-wcsPink-600'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                <div
                  class={`${mobileView === 'calendar' ? 'block' : 'hidden'} ${
                    !compactSidebar || sidebarTab === 'calendar' ? 'lg:block' : 'lg:hidden'
                  }`}
                >
                  <MonthCalendar
                    events={calendarEvents}
                    selectedDate={filterState.selectedDate}
                    onSelectDate={(iso) => updateFilterState({ selectedDate: iso })}
                    loading={loading}
                    onOpenCalendarMenu={handleOpenCalendarMenu}
                    onCloseCalendarMenu={handleCloseCalendarMenu}
                    onFocusOnMap={handleFocusOnMap}
                    onOpenSubscribeModal={() => setSubscribeModalOpen(true)}
                    fullPageHref={`/kalender/${buildPlannerFilterSearch(filterState)}`}
                    onApplyDateToList={(iso) => {
                      updateFilterState({ selectedDate: iso });
                      setMobileView('list');
                      setListViewMode('list');
                    }}
                  />
                </div>

                <div
                  class={`${mobileView === 'map' ? 'block' : 'hidden'} ${
                    !compactSidebar || sidebarTab === 'map' ? 'lg:block' : 'lg:hidden'
                  }`}
                >
                  <EventMap
                    events={sourceEvents}
                    filteredEvents={filteredEvents}
                    filterState={legacyMapFilterState}
                    radiusCenter={homeCoords}
                    loading={loading}
                    isVisible={compactSidebar ? sidebarTab === 'map' : mobileView === 'map'}
                    hoveredEventId={hoveredEventId}
                    focusRequest={mapFocusRequest}
                    onOpenCalendarMenu={handleOpenCalendarMenu}
                    onCloseCalendarMenu={handleCloseCalendarMenu}
                    fullPageHref={`/karte/${buildPlannerFilterSearch(filterState)}`}
                  />
                </div>
              </div>

              {/* Rechte Spalte (Desktop lg+): Umschalter Liste / Timeline + Trefferzeile + Inhalt */}
              <div
                class={`lg:col-span-8 space-y-3.5 ${
                  mobileView === 'list' || mobileView === 'timeline' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div class="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div class="flex flex-wrap items-center gap-2.5">
                    <div
                      id="list-view-tabs"
                      role="tablist"
                      aria-label="Ansicht umschalten"
                      class="hidden lg:inline-flex items-center gap-1 p-1 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                    >
                      {(
                        [
                          { key: 'list', label: 'Liste' },
                          { key: 'timeline', label: 'Timeline' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.key}
                          id={`desktop-tab-${tab.key}`}
                          role="tab"
                          aria-selected={listViewMode === tab.key}
                          type="button"
                          onClick={() => handleSelectListView(tab.key)}
                          class={`px-3 py-1 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            listViewMode === tab.key
                              ? 'bg-wcsPink-500 text-white shadow-sm'
                              : 'text-wcsNavy-700 dark:text-slate-300 hover:text-wcsPink-600'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <span class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-400">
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
                  </div>

                  <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {listViewMode === 'timeline' ? (
                      <a
                        id="timeline-fullpage-link"
                        href={`/planer/${buildPlannerFilterSearch(filterState)}`}
                        data-umami-event="Kontext-Link: Planer"
                        data-umami-event-ziel="planer"
                        class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                      >
                        Im Event-Planer öffnen ↗
                      </a>
                    ) : (
                      <a
                        id="events-fullpage-link"
                        href={`/events/${buildPlannerFilterSearch(filterState)}`}
                        data-umami-event="Kontext-Link: Planer"
                        data-umami-event-ziel="events"
                        class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                      >
                        Alle Events (eigene Seite) ↗
                      </a>
                    )}
                    {payload && (
                      <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400">
                        Stand: {new Date(payload.generatedAt).toLocaleString('de-DE')}
                      </span>
                    )}
                  </div>
                </div>

                {listViewMode === 'timeline' ? (
                  <YearTimeline
                    events={filteredEvents}
                    loading={loading}
                    onOpenCalendarMenu={handleOpenCalendarMenu}
                    onFocusOnMap={handleFocusOnMap}
                    onHoverEvent={setHoveredEventId}
                    onResetFilters={resetFilters}
                    savedIdSet={watchlist.savedIdSet}
                    onToggleSaved={(ev) => handleToggleSavedEvent(ev, 'Timeline')}
                    showRecurringToggle={false}
                    defaultIncludeRecurring={true}
                  />
                ) : loading ? (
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
                        isHighlighted={
                          focusedEventId === entry.sourceEvent.id && entry.isFirstForEvent
                        }
                        isOverlayWsdc={false}
                        isOverlayProWorkshop={false}
                        isSaved={watchlist.isSaved(entry.sourceEvent.id)}
                        onToggleSaved={(ev) => handleToggleSavedEvent(ev, 'Liste')}
                        onOpenCalendarMenu={handleOpenCalendarMenu}
                        onFocusOnMap={handleFocusOnMap}
                        onHoverEvent={setHoveredEventId}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        <HistorySection theme={theme} onOpenBpmModal={() => setBpmModalOpen(true)} />

        {/* Planung & Werkzeuge: Direktlinks zu den eigenständigen Seiten über dem Impressum */}
        <section
          id="werkzeuge"
          aria-labelledby="werkzeuge-heading"
          class="py-8 sm:py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4"
        >
          <div class="space-y-1">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-500">
              Planung &amp; Werkzeuge
            </span>
            <h2
              id="werkzeuge-heading"
              class="text-lg sm:text-xl font-extrabold text-wcsNavy-900 dark:text-white"
            >
              Direkt zu Event-Planer, Anbieter-Vergleich &amp; BPM-Zähler
            </h2>
          </div>

          <div
            id="feature-showcase"
            class="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <a
              href="/planer/"
              data-umami-event="Feature-Showcase"
              data-umami-event-feature="planer"
              class="group flex items-start gap-3 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-3.5 sm:p-4 shadow-xs transition-all"
            >
              <span class="shrink-0 mt-0.5 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsPink-500">
                <svg
                  class="w-4.5 h-4.5"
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
              </span>
              <div class="min-w-0">
                <p class="text-xs sm:text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                  Event-Planer →
                </p>
                <p class="text-[11px] sm:text-xs text-wcsNavy-500 dark:text-slate-400 leading-snug mt-0.5">
                  Jahres-Timeline, Liste, Monatskalender &amp; Event-Karte per Tab umschalten.
                </p>
              </div>
            </a>

            <a
              href="/veranstalter/"
              data-umami-event="Feature-Showcase"
              data-umami-event-feature="veranstalter"
              class="group flex items-start gap-3 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-3.5 sm:p-4 shadow-xs transition-all"
            >
              <span class="shrink-0 mt-0.5 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsPink-500">
                <svg
                  class="w-4.5 h-4.5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21"
                  />
                </svg>
              </span>
              <div class="min-w-0">
                <p class="text-xs sm:text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                  Anbieter &amp; Konditionen →
                </p>
                <p class="text-[11px] sm:text-xs text-wcsNavy-500 dark:text-slate-400 leading-snug mt-0.5">
                  Vereine &amp; Tanzschulen der Region inkl. Mitgliedschafts-Konditionen vergleichen.
                </p>
              </div>
            </a>

            <a
              href="/bpm/"
              data-umami-event="Feature-Showcase"
              data-umami-event-feature="bpm"
              class="group flex items-start gap-3 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-3.5 sm:p-4 shadow-xs transition-all"
            >
              <span class="shrink-0 mt-0.5 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsPink-500">
                <svg
                  class="w-4.5 h-4.5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M3 12h3.5l2.2-6.5 3.6 13 2.5-8.5L16.8 12H21"
                  />
                </svg>
              </span>
              <div class="min-w-0">
                <p class="text-xs sm:text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                  WCS BPM-Zähler →
                </p>
                <p class="text-[11px] sm:text-xs text-wcsNavy-500 dark:text-slate-400 leading-snug mt-0.5">
                  Song-Tempo per Tap oder Leertaste messen inkl. WCS-Tempo-Zonen.
                </p>
              </div>
            </a>
          </div>
        </section>

        <ImpressumSection />
      </main>

      <Footer />

      <CalendarExportMenu menu={calendarMenu} onClose={handleCloseCalendarMenu} />
      <CalendarSubscribeModal
        open={subscribeModalOpen}
        onClose={() => setSubscribeModalOpen(false)}
        events={events}
      />
      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <WhatsAppModal open={whatsAppModalOpen} onClose={() => setWhatsAppModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
