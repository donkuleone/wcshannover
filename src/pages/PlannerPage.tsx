import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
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
import { LIST_PAGE_SIZE, ListLoadMore } from '../components/ListLoadMore.tsx';
import { MonthCalendar } from '../components/MonthCalendar.tsx';
import { PlannerFilterBar } from '../components/PlannerFilterBar.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { WatchlistToolbar } from '../components/WatchlistToolbar.tsx';
import { WeekendDigestModal } from '../components/WeekendDigestModal.tsx';
import { YearTimeline } from '../components/YearTimeline.tsx';
import { ACTIVE_BRAND } from '../brands/index.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { INSIGHTS_CHART_ICON_PATH } from '../lib/brandIcons.ts';
import { formatDateDe } from '../lib/events.ts';
import {
  buildEventRelationIndex,
  expandBoundedCoursesForList,
  isProEvent,
} from '../lib/filter.ts';
import {
  loadCoursesWithTranslations,
  loadEventsPayloadWithFallback,
  mergeEventsAndCoursesPayloads,
} from '../lib/d1Client.ts';
import { getCurrentLocale, getCurrentPublicLocale, getLocalizedRoute, pickPublic, t, type Locale } from '../lib/i18n.ts';
import {
  buildPlannerFilterSearch,
  clearStoredHomeCity,
  filterPlannerEvents,
  getDefaultPlannerFilterForBrand,
  getHomeCityStorageKey,
  getPlannerCityOptions,
  getPlannerClubOptions,
  readPlannerFilterWithStoredHome,
  resolveHomeCityCoords,
  toLegacyMapFilterState,
  withHomeCityDistances,
  writeStoredHomeCity,
  type PlannerFilterState,
} from '../lib/plannerFilter.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import type { EventsPayload, WcsEvent } from '../lib/types.ts';
import { useWatchlist } from '../lib/useWatchlist.ts';
import {
  fetchSharedWatchlistIds,
  readSavedParamFromSearch,
  resolveWatchlistEvents,
  type WatchlistViewMode,
} from '../lib/watchlist.ts';
import { formatDigestFilterSummary } from '../lib/weekendDigest.ts';

export type PlannerViewMode = 'timeline' | 'calendar' | 'map';

interface PlannerPageProps {
  initialView: PlannerViewMode;
  defaultFilter?: Partial<PlannerFilterState>;
  showWsdcInsightsLink?: boolean;
}

function getViewMeta(view: PlannerViewMode, locale: Locale) {
  const subscribeMap: Record<
    PlannerViewMode,
    { subscribeButtonId: string; subscribePosition: string }
  > = {
    timeline: { subscribeButtonId: 'kalender-hero-subscribe-btn', subscribePosition: 'Planer-Hero' },
    calendar: {
      subscribeButtonId: 'kalender-hero-subscribe-btn',
      subscribePosition: 'Kalender-Hero',
    },
    map: { subscribeButtonId: 'karte-hero-subscribe-btn', subscribePosition: 'Karte-Hero' },
  };
  return {
    breadcrumb: t(`planner.meta.${view}.breadcrumb` as Parameters<typeof t>[0], locale),
    heading: t(`planner.meta.${view}.heading` as Parameters<typeof t>[0], locale),
    description: t(`planner.meta.${view}.desc` as Parameters<typeof t>[0], locale),
    ...subscribeMap[view],
  };
}

function readInitialPlannerView(fallback: PlannerViewMode): PlannerViewMode {
  if (typeof window === 'undefined') return fallback;
  const raw = (new URLSearchParams(window.location.search).get('view') || '').toLowerCase();
  if (raw === 'list') return 'timeline';
  if (raw === 'calendar' || raw === 'timeline' || raw === 'map') {
    return raw;
  }
  return fallback;
}

function readInitialPlannerFilter(
  base: PlannerFilterState,
  storageKey: string,
): PlannerFilterState {
  if (typeof window === 'undefined') return base;
  return readPlannerFilterWithStoredHome(window.location.search, base, undefined, storageKey);
}

export function PlannerPage({
  initialView,
  defaultFilter,
  showWsdcInsightsLink = false,
}: PlannerPageProps) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const defaultPlannerState = useMemo<PlannerFilterState>(
    () => ({ ...getDefaultPlannerFilterForBrand(ACTIVE_BRAND.id, pubLocale), ...(defaultFilter ?? {}) }),
    [pubLocale, defaultFilter],
  );
  const homeStorageKey = useMemo(
    () => getHomeCityStorageKey(ACTIVE_BRAND.id, pubLocale),
    [pubLocale],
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
  const [sharedWatchlistCode, setSharedWatchlistCode] = useState<string | null>(
    initialSaved.sharedCode ?? null,
  );
  const [sharedWatchlistLoading, setSharedWatchlistLoading] = useState<boolean>(
    Boolean(initialSaved.sharedCode),
  );
  const [sharedWatchlistError, setSharedWatchlistError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<PlannerViewMode>(() =>
    readInitialPlannerView(initialView),
  );
  const [filterState, setFilterState] = useState<PlannerFilterState>(() =>
    readInitialPlannerFilter(defaultPlannerState, homeStorageKey),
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
  const [digestModalOpen, setDigestModalOpen] = useState(false);
  const [digestDefaultSource, setDigestDefaultSource] = useState<'filter' | 'watchlist'>('filter');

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
    if (watchlistMode === 'shared' && sharedWatchlistCode) {
      params.set('s', sharedWatchlistCode);
    } else if (watchlistMode === 'shared' && sharedWatchlistIds.length > 0) {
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
  }, [
    viewMode,
    initialView,
    filterState,
    defaultPlannerState,
    watchlistMode,
    sharedWatchlistIds,
    sharedWatchlistCode,
  ]);

  useEffect(() => {
    if (!sharedWatchlistCode) {
      setSharedWatchlistLoading(false);
      setSharedWatchlistError(null);
      return;
    }
    let active = true;
    setSharedWatchlistLoading(true);
    setSharedWatchlistError(null);
    fetchSharedWatchlistIds(sharedWatchlistCode)
      .then((ids) => {
        if (!active) return;
        if (ids === null) {
          setSharedWatchlistIds([]);
          setSharedWatchlistError(
            pickPublic(
              {
                de: 'Diese geteilte Merkliste wurde nicht gefunden.',
                en: 'This shared watchlist could not be found.',
                fr: 'Ces favoris partagés sont introuvables.',
                pl: 'Nie znaleziono tej udostępnionej listy.',
              },
              pubLocale,
            ),
          );
        } else {
          setSharedWatchlistIds(ids);
        }
        setSharedWatchlistLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setSharedWatchlistIds([]);
        setSharedWatchlistError(
          pickPublic(
            {
              de: 'Die geteilte Merkliste konnte gerade nicht geladen werden.',
              en: 'Could not load the shared watchlist right now.',
              fr: 'Impossible de charger les favoris partagés pour le moment.',
              pl: 'Nie udało się teraz wczytać udostępnionej listy.',
            },
            pubLocale,
          ),
        );
        setSharedWatchlistLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sharedWatchlistCode, pubLocale]);

  const [coursesState, setCoursesState] = useState<'idle' | 'loading' | 'loaded'>('idle');
  const coursesLoadStartedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const search = typeof window !== 'undefined' ? window.location.search : '';
    loadEventsPayloadWithFallback(search, fetch, undefined, { includeCourses: false })
      .then(({ payload: data, source }) => {
        if (!active) return;
        setPayload(data);
        if (source === 'cloudflare-d1') {
          coursesLoadStartedRef.current = true;
          setCoursesState('loaded');
        }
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

  const hasPayload = payload !== null;
  useEffect(() => {
    if (!hasPayload || coursesLoadStartedRef.current) return;
    coursesLoadStartedRef.current = true;
    setCoursesState('loading');
    loadCoursesWithTranslations()
      .then((coursesPayload) => {
        if (!mountedRef.current) return;
        if (coursesPayload) {
          setPayload((prev) => (prev ? mergeEventsAndCoursesPayloads(prev, coursesPayload) : prev));
        }
        setCoursesState('loaded');
      })
      .catch(() => {
        if (mountedRef.current) setCoursesState('loaded');
      });
  }, [hasPayload]);

  const events = payload?.events ?? [];
  const relationIndex = useMemo(() => buildEventRelationIndex(events), [events]);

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
        ? { ...filterState, regionalScope: 'all', proScope: 'all', wsdcScope: 'all', country: 'all' }
        : filterState,
    [watchlistMode, filterState],
  );

  const homeCoords = useMemo(
    () => resolveHomeCityCoords(filterState.homeCity, events),
    [filterState.homeCity, events],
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

  const [visibleCount, setVisibleCount] = useState(LIST_PAGE_SIZE);
  useEffect(() => {
    setVisibleCount(LIST_PAGE_SIZE);
  }, [filterState, watchlistMode, viewMode]);

  const visibleListEntries = useMemo(
    () => listEntries.slice(0, visibleCount),
    [listEntries, visibleCount],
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

  const updateFilterState = useCallback(
    (patch: Partial<PlannerFilterState>) => {
      if (patch.homeCity !== undefined) {
        writeStoredHomeCity(patch.homeCity, undefined, homeStorageKey);
      }
      setFilterState((prev) => ({ ...prev, ...patch }));
    },
    [homeStorageKey],
  );

  const resetFilters = useCallback(() => {
    clearStoredHomeCity(undefined, homeStorageKey);
    setFilterState({ ...defaultPlannerState });
    setWatchlistMode('off');
    setSharedWatchlistIds([]);
    setSharedWatchlistCode(null);
    setSharedWatchlistError(null);
  }, [defaultPlannerState, homeStorageKey]);

  const handleToggleWatchlistMode = useCallback(() => {
    setWatchlistMode((prev) => {
      const next: WatchlistViewMode = prev === 'off' ? 'mine' : 'off';
      if (next === 'off') {
        setSharedWatchlistIds([]);
        setSharedWatchlistCode(null);
        setSharedWatchlistError(null);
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
    setSharedWatchlistCode(null);
    setSharedWatchlistError(null);
    setWatchlistMode('mine');
  }, []);

  const handleExitWatchlist = useCallback(() => {
    setSharedWatchlistIds([]);
    setSharedWatchlistCode(null);
    setSharedWatchlistError(null);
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
        nextView === 'calendar'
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

  const meta = getViewMeta(viewMode, locale);
  const homeHref = getLocalizedRoute('home', locale);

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
                  href={homeHref}
                  class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
                >
                  {t('common.home', locale)}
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
              {showWsdcInsightsLink && (
                <a
                  href={getLocalizedRoute('wsdcProgression', locale)}
                  data-insights-link="wsdc"
                  onClick={() => trackUmamiEvent('Insights-Link', { quelle: 'WSDC' })}
                  class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 shadow-xs transition-colors"
                >
                  <svg
                    class="w-3.5 h-3.5 text-wcsPink-500 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path stroke-linecap="round" stroke-linejoin="round" d={INSIGHTS_CHART_ICON_PATH} />
                  </svg>
                  <span>
                    {pickPublic(
                      {
                        de: 'WSDC-Aufstiegsanalyse',
                        en: 'WSDC Progression Insights',
                        fr: 'Analyse progression WSDC',
                        pl: 'Analiza progresji WSDC',
                      },
                      pubLocale,
                    )}
                  </span>
                </a>
              )}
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
                <span>{t('common.subscribeCalendar', locale)}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Integrierter 3-Tab-Planer mit einheitlicher Filterleiste über alle Tabs */}
        <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div
              id="planner-view-tabs"
              role="tablist"
              aria-label={t('planner.view.aria', locale)}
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
                    ? 'bg-wcsPink-500 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900'
                }`}
              >
                <span>{t('planner.view.timeline', locale)}</span>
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
                <span>{t('planner.view.calendar', locale)}</span>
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
                <span>{t('planner.view.map', locale)}</span>
              </button>
            </div>
          </div>

          {/* Gemeinsame Filterleiste für Liste, Timeline, Kalender & Karte */}
          <PlannerFilterBar
            events={effectiveBaseEvents}
            state={effectiveFilterState}
            defaultState={defaultPlannerState}
            loading={loading}
            coursesLoaded={coursesState === 'loaded'}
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
            sharedLoading={sharedWatchlistLoading}
            sharedError={sharedWatchlistError}
            sharePathname="/planer/"
            shareView={viewMode}
            onImportShared={handleImportShared}
            onClearMine={watchlist.clearSaved}
            onExitWatchlist={handleExitWatchlist}
            onSwitchToMine={handleSwitchToMine}
            onShareWhatsApp={() => {
              trackUmamiEvent('WhatsApp-Digest öffnen', {
                position: 'Watchlist-Toolbar',
                source: 'watchlist',
              });
              setDigestDefaultSource('watchlist');
              setDigestModalOpen(true);
            }}
          />

          {loadError ? (
            <div class="rounded-2xl bg-red-500/10 border border-red-400/40 p-4 text-sm text-red-700 dark:text-red-300">
              {t('common.loadError', locale)} <code>/data/events.json</code>: {loadError}
            </div>
          ) : viewMode === 'timeline' ? (
            <YearTimeline
              events={displayFilteredEvents}
              allEvents={events}
              relationIndex={relationIndex}
              loading={loading}
              onOpenCalendarMenu={handleOpenCalendarMenu}
              onFocusOnMap={handleFocusOnMap}
              onResetFilters={resetFilters}
              savedIdSet={watchlist.savedIdSet}
              onToggleSaved={(ev) => handleToggleSavedEvent(ev, 'Timeline')}
              showRecurringToggle={false}
              defaultIncludeRecurring={true}
              defaultDensity="compact"
              headerActions={
                <button
                  type="button"
                  id="open-whatsapp-digest-planner-btn"
                  onClick={() => {
                    trackUmamiEvent('WhatsApp-Digest öffnen', { position: 'Planer-Ergebnisliste' });
                    setDigestDefaultSource('filter');
                    setDigestModalOpen(true);
                  }}
                  class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-600/10 dark:bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-colors cursor-pointer"
                >
                  <svg
                    class="w-3.5 h-3.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M8.625 9.75a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 0 1 .778-.332 48.294 48.294 0 0 0 5.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z"
                    />
                  </svg>
                  <span>{t('common.whatsappDigest', locale)}</span>
                </button>
              }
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
                      ? pickPublic(
                          { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Wczytywanie…' },
                          pubLocale,
                        )
                      : viewMode === 'map'
                        ? pickPublic(
                            {
                              de: `${listEntries.length} ${listEntries.length === 1 ? 'Termin' : 'Termine'} in dieser Kartenauswahl`,
                              en: `${listEntries.length} ${listEntries.length === 1 ? 'event' : 'events'} in this map selection`,
                              fr: `${listEntries.length} ${listEntries.length === 1 ? 'événement' : 'événements'} dans cette zone`,
                              pl: `${listEntries.length} wydarzeń na tym obszarze mapy`,
                            },
                            pubLocale,
                          )
                        : pickPublic(
                            {
                              de: `${listEntries.length} ${listEntries.length === 1 ? 'Termin' : 'Termine'}`,
                              en: `${listEntries.length} ${listEntries.length === 1 ? 'event' : 'events'}`,
                              fr: `${listEntries.length} ${listEntries.length === 1 ? 'événement' : 'événements'}`,
                              pl: `${listEntries.length} wydarzeń`,
                            },
                            pubLocale,
                          )}
                    {filterState.selectedDate && (
                      <span class="ml-2 text-sm font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                        · {pickPublic({ de: 'Tag:', en: 'Day:', fr: 'Jour :', pl: 'Dzień:' }, pubLocale)}{' '}
                        {formatDateDe(filterState.selectedDate, pubLocale)}
                      </span>
                    )}
                  </h2>
                  <a
                    href={`${homeHref}#veranstaltungen`}
                    class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                  >
                    {pickPublic(
                      {
                        de: 'Zur vollständigen Übersicht →',
                        en: 'Full overview →',
                        fr: 'Vue complète →',
                        pl: 'Pełny przegląd →',
                      },
                      pubLocale,
                    )}
                  </a>
                </div>

                {!loading && listEntries.length > 0 && (
                  <>
                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      {visibleListEntries.map((entry) => (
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
                          relationIndex={relationIndex}
                          isHighlighted={false}
                          isOverlayWsdc={false}
                          showDistance={Boolean(filterState.homeCity)}
                          isOverlayProWorkshop={false}
                          isSaved={watchlist.isSaved(entry.sourceEvent.id)}
                          onToggleSaved={(ev) => handleToggleSavedEvent(ev, 'Liste')}
                          onOpenCalendarMenu={handleOpenCalendarMenu}
                          onFocusOnMap={handleFocusOnMap}
                          onHoverEvent={viewMode === 'map' ? setHoveredEventId : undefined}
                        />
                      ))}
                    </div>
                    <ListLoadMore
                      total={listEntries.length}
                      visible={visibleListEntries.length}
                      locale={locale}
                      onLoadMore={() => setVisibleCount((prev) => prev + LIST_PAGE_SIZE)}
                      onShowAll={() => setVisibleCount(listEntries.length)}
                    />
                  </>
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
        filterState={filterState}
        filteredEvents={displayFilteredEvents}
      />
      <WeekendDigestModal
        open={digestModalOpen}
        onClose={() => setDigestModalOpen(false)}
        events={filteredEvents}
        watchlistEvents={
          activeWatchlist.events.length > 0 ? activeWatchlist.events : ownWatchlist.events
        }
        defaultSource={digestDefaultSource}
        city={filterState.city}
        homeCity={filterState.homeCity}
        filterSummary={formatDigestFilterSummary(filterState.categories, pubLocale)}
      />
      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
