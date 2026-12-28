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
import { LIST_PAGE_SIZE, ListLoadMore } from './components/ListLoadMore.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { HistorySection } from './components/HistorySection.tsx';
import { ImpressumSection } from './components/ImpressumSection.tsx';
import { MonthCalendar } from './components/MonthCalendar.tsx';
import { PlannerFilterBar } from './components/PlannerFilterBar.tsx';
import { SubmitEventModal } from './components/SubmitEventModal.tsx';
import { TeaserVideoBanner, TeaserVideoModal } from './components/TeaserVideoModal.tsx';
import { WatchlistToolbar } from './components/WatchlistToolbar.tsx';
import { WeekendDigestModal } from './components/WeekendDigestModal.tsx';
import { WhatsAppModal } from './components/WhatsAppModal.tsx';
import { YearTimeline } from './components/YearTimeline.tsx';
import { trackUmamiEvent } from './lib/analytics.ts';
import { ACTIVE_BRAND } from './lib/config.ts';
import { formatDigestFilterSummary } from './lib/weekendDigest.ts';
import {
  loadCoursesWithTranslations,
  loadEventsPayloadWithFallback,
  mergeEventsAndCoursesPayloads,
} from './lib/d1Client.ts';
import { formatDateDe } from './lib/events.ts';
import {
  buildEventRelationIndex,
  expandBoundedCoursesForList,
  isOverregionalProEvent,
  isProEvent,
} from './lib/filter.ts';
import { normalizeKey } from './lib/geo.ts';
import {
  getBcp47Locale,
  getCurrentLocale,
  getCurrentPublicLocale,
  getLocalizedRoute,
  pickPublic,
  t,
} from './lib/i18n.ts';
import {
  DEFAULT_PLANNER_FILTER,
  buildPlannerFilterSearch,
  clearStoredHomeCity,
  filterPlannerEvents,
  getPlannerCityOptions,
  getPlannerClubOptions,
  getPlannerHomeCityOptions,
  readPlannerFilterWithStoredHome,
  readStoredHomeCity,
  resolveHomeCityCoords,
  toLegacyMapFilterState,
  withHomeCityDistances,
  writeStoredHomeCity,
  type PlannerFilterState,
} from './lib/plannerFilter.ts';
import { getWsdcRegionForEvent } from './lib/share.ts';
import { getSugarPushDefaultFilterForLocale } from './lib/sugarpushHero.ts';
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
  const locale = getCurrentLocale();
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

  const publicLocale = getCurrentPublicLocale();
  const defaultFilter = useMemo(
    () =>
      ACTIVE_BRAND.id === 'sugarpush'
        ? getSugarPushDefaultFilterForLocale(publicLocale)
        : DEFAULT_PLANNER_FILTER,
    [publicLocale],
  );

  const [filterState, setFilterState] = useState<PlannerFilterState>(() => {
    if (typeof window === 'undefined') return defaultFilter;
    if (ACTIVE_BRAND.id === 'sugarpush') {
      const hasQuery = window.location.search.replace(/^\?/, '').trim().length > 0;
      const hasStoredHome = Boolean(readStoredHomeCity());
      if (!hasQuery && !hasStoredHome) {
        return defaultFilter;
      }
    }
    return readPlannerFilterWithStoredHome(window.location.search);
  });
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
  const [digestModalOpen, setDigestModalOpen] = useState(false);
  const [digestDefaultSource, setDigestDefaultSource] = useState<'filter' | 'watchlist'>('filter');
  const [teaserVideoModalOpen, setTeaserVideoModalOpen] = useState(false);
  const [activeModalVideoKey, setActiveModalVideoKey] = useState<'teaser' | 'whatsapp'>('teaser');

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined' || !ACTIVE_BRAND.features.whatsappJoin) return;
    const url = new URL(window.location.href);
    const openFromQuery = url.searchParams.get('whatsapp') === '1';
    const openFromHash = url.hash.toLowerCase() === '#whatsapp';
    if (!openFromQuery && !openFromHash) return;
    setWhatsAppModalOpen(true);
    if (openFromQuery) url.searchParams.delete('whatsapp');
    if (openFromHash) url.hash = '';
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const [isDesktopLg, setIsDesktopLg] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px) and (max-height: 860px)');
    const onChange = (e: MediaQueryListEvent) => setCompactSidebar(e.matches);
    setCompactSidebar(mq.matches);
    mq.addEventListener('change', onChange);
    const mqLg = window.matchMedia('(min-width: 1024px)');
    const onLgChange = (e: MediaQueryListEvent) => setIsDesktopLg(e.matches);
    setIsDesktopLg(mqLg.matches);
    mqLg.addEventListener('change', onLgChange);
    return () => {
      mq.removeEventListener('change', onChange);
      mqLg.removeEventListener('change', onLgChange);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const filterQs = buildPlannerFilterSearch(filterState, defaultFilter);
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
  }, [filterState, defaultFilter, watchlistMode, sharedWatchlistIds]);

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
        ? { ...filterState, regionalScope: 'all', proScope: 'de', wsdcScope: 'eu' }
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
  }, [filterState, watchlistMode]);

  useEffect(() => {
    if (!focusedEventId) return;
    const idx = listEntries.findIndex((entry) => entry.sourceEvent.id === focusedEventId);
    if (idx >= 0) {
      setVisibleCount((prev) => (idx >= prev ? idx + 1 : prev));
    }
  }, [focusedEventId, listEntries]);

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

  const handledFocusIdRef = useRef<string | null>(null);
  const scrolledFocusIdRef = useRef<string | null>(null);
  const scrolledInitialHashRef = useRef(false);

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

  useEffect(() => {
    if (typeof window === 'undefined' || loading || focusedEventId) return;
    if (scrolledInitialHashRef.current) return;
    scrolledInitialHashRef.current = true;

    const rawHash = window.location.hash;
    if (!rawHash || rawHash.length < 2) return;
    let targetId = '';
    try {
      targetId = decodeURIComponent(rawHash.slice(1));
    } catch {
      return;
    }
    const el = document.getElementById(targetId);
    if (!el) return;

    window.requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
    });
  }, [loading, focusedEventId]);

  const updateFilterState = useCallback((patch: Partial<PlannerFilterState>) => {
    if (patch.homeCity !== undefined) {
      writeStoredHomeCity(patch.homeCity);
    }
    setFilterState((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    clearStoredHomeCity();
    setFilterState({ ...defaultFilter });
    setFocusedEventId(null);
    setWatchlistMode('off');
    setSharedWatchlistIds([]);
  }, [defaultFilter]);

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
    // Auf Desktop (lg+) ist die Karte in der linken Sticky-Spalte direkt neben Liste/Timeline sichtbar.
    // Ein Seiten-Scroll würde dort die Liste unter dem Mauszeiger verschieben; nur auf Mobil (< lg) zur Karte scrollen.
    const isDesktop =
      typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;
    if (!isDesktop) {
      window.requestAnimationFrame(() => {
        document.getElementById('event-karte')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      });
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
          activeCityKey={
            ACTIVE_BRAND.id === 'sugarpush'
              ? filterState.regionalScope === 'local'
                ? filterState.homeCity
                : 'all'
              : filterState.city
          }
          activeCountry={filterState.country}
          onApplyFilterPatch={(patch, opts) => {
            if (opts?.saveHomeCity) {
              writeStoredHomeCity(opts.saveHomeCity);
            }
            if (opts?.viewMode) {
              setListViewMode(opts.viewMode);
              setMobileView(opts.viewMode);
            }
            setWatchlistMode('off');
            setSharedWatchlistIds([]);
            setFocusedEventId(null);
            setFilterState((prev) => ({
              ...prev,
              ...patch,
              ...(opts?.saveHomeCity ? { homeCity: opts.saveHomeCity } : {}),
            }));
          }}
          onResetHeroFilter={resetFilters}
          onOpenCalendarMenu={handleOpenCalendarMenu}
          onOpenWhatsAppModal={() => setWhatsAppModalOpen(true)}
          onOpenBpmModal={() => setBpmModalOpen(true)}
          onOpenSubscribeModal={() => setSubscribeModalOpen(true)}
          onOpenTeaserVideoModal={
            ACTIVE_BRAND.teaserVideo
              ? () => {
                  setActiveModalVideoKey('teaser');
                  setTeaserVideoModalOpen(true);
                }
              : undefined
          }
          onShowLocalEvents={(cityLabel) => {
            const targetKey = normalizeKey(cityLabel || '');
            const options = getPlannerHomeCityOptions(events);
            const matched = targetKey ? options.find((opt) => opt.key === targetKey) : undefined;
            if (matched) {
              writeStoredHomeCity(matched.key);
            }
            setWatchlistMode('off');
            setSharedWatchlistIds([]);
            setListViewMode('list');
            setMobileView('list');
            setFilterState({
              ...defaultFilter,
              homeCity: matched ? matched.key : filterState.homeCity,
              country: 'all',
              city: 'all',
              regionalScope: 'local',
              proScope: 'region',
              wsdcScope: 'region',
              maxRadius: null,
            });
          }}
        />

        {/* VERANSTALTUNGEN: Kopfzeile + Hinweisbox + einheitliche Filterleiste + 2-Spalten-Layout */}
        <section
          id="veranstaltungen"
          class="py-10 sm:py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-6 scroll-mt-24"
        >
          <div class="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-wcsPink-500">
                {pickPublic(
                  {
                    de: 'Live-Kalender & Event-Karte',
                    en: 'Live Calendar & Event Map',
                    fr: 'Calendrier en direct & carte',
                    pl: 'Kalendarz na żywo i mapa wydarzeń',
                  },
                  locale,
                )}
              </span>
              <h2 class="text-2xl sm:text-3xl font-extrabold text-wcsNavy-900 dark:text-white">
                {pickPublic(
                  {
                    de: 'Veranstaltungen & Kurse',
                    en: 'Events, Socials & Classes',
                    fr: 'Événements, socials & cours',
                    pl: 'Wydarzenia, sociale i kursy',
                  },
                  locale,
                )}
              </h2>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              {ACTIVE_BRAND.features.organizersDirectory ? (
                <a
                  href="/veranstalter/"
                  id="open-organizers-link"
                  onClick={() =>
                    trackUmamiEvent('Anbieter-Vergleich', { position: 'Aktionsleiste' })
                  }
                  class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                >
                  <span>
                    {locale === 'en' ? 'Clubs & Schools (DE) →' : 'Anbieter & Konditionen →'}
                  </span>
                </a>
              ) : (
                <a
                  href={getLocalizedRoute('pros', locale)}
                  id="open-pro-radar-link"
                  onClick={() => trackUmamiEvent('Pro-Radar (Aktionsleiste)')}
                  class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                >
                  <span>
                    {pickPublic(
                      {
                        de: 'Pro- & Trainer-Radar →',
                        en: 'Pro & Teacher Radar →',
                        fr: 'Radar Pros & Professeurs →',
                        pl: 'Radar Pro i instruktorów →',
                      },
                      locale,
                    )}
                  </span>
                </a>
              )}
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
              {locale === 'en' ? (
                <p>
                  <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                    {pickPublic(
                      { de: 'Hinweis:', en: 'Note:', fr: 'Remarque :', pl: 'Informacja:' },
                      locale,
                    )}
                  </strong>{' '}
                  {pickPublic(
                    {
                      de: 'Termine werden',
                      en: 'Events are collected',
                      fr: 'Les événements sont collectés',
                      pl: 'Wydarzenia są zbierane',
                    },
                    locale,
                  )}{' '}
                  <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                    {pickPublic(
                      {
                        de: 'automatisch',
                        en: 'automatically',
                        fr: 'automatiquement',
                        pl: 'automatycznie',
                      },
                      locale,
                    )}
                  </strong>{' '}
                  {pickPublic(
                    {
                      de: 'aus öffentlichen Quellen gesammelt.',
                      en: 'from public organizer sources (clubs, dance schools, WSDC registry).',
                      fr: 'à partir de sources publiques d’organisateurs (clubs, écoles de danse, registre WSDC).',
                      pl: 'z publicznych źródeł organizatorów (kluby, szkoły tańca, rejestr WSDC).',
                    },
                    locale,
                  )}
                  <span
                    id="content-notice-details"
                    class={noticeExpanded ? 'block mt-1.5 sm:mt-0 sm:inline' : 'hidden sm:inline'}
                  >
                    {' '}
                    {pickPublic(
                      {
                        de: 'Bitte prüfe vor der Anreise kurz die offizielle Website des Veranstalters. Fehlende Events oder Korrekturen meldest du über',
                        en: 'Please double-check the official organizer website before traveling. You can report missing events or corrections via',
                        fr: 'Vérifiez toujours le site officiel de l’organisateur avant de vous déplacer. Signalez les événements manquants ou corrections via',
                        pl: 'Przed wyjazdem sprawdź oficjalną stronę organizatora. Brakujące wydarzenia lub poprawki możesz zgłosić przez',
                      },
                      locale,
                    )}{' '}
                    <button
                      type="button"
                      id="open-submit-modal-notice"
                      onClick={() => {
                        trackUmamiEvent('Veranstaltung melden öffnen', { position: 'Hinweisbox' });
                        setSubmitModalOpen(true);
                      }}
                      class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 underline hover:no-underline cursor-pointer"
                    >
                      {pickPublic(
                        {
                          de: '„Event melden“',
                          en: '"Submit event"',
                          fr: '« Proposer un événement »',
                          pl: '„Zgłoś wydarzenie”',
                        },
                        locale,
                      )}
                    </button>
                    .
                  </span>
                </p>
              ) : (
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
                    Stimmt eine Angabe nicht, liegt das meist an der Originalquelle. Fehlende
                    Termine oder Korrekturen kannst du vorab über{' '}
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
              )}
              <button
                type="button"
                id="toggle-content-notice-btn"
                aria-expanded={noticeExpanded}
                aria-controls="content-notice-details"
                onClick={() => setNoticeExpanded((open) => !open)}
                class="sm:hidden mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 cursor-pointer"
              >
                {noticeExpanded
                  ? t('common.less', locale)
                  : locale === 'en'
                    ? 'More info & corrections'
                    : 'Mehr Infos & Korrekturen'}
              </button>
            </div>
          </div>

          {/* Kompakte Teilen-/Export-Leiste direkt zwischen Hinweisbox und Filter */}
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="open-calendar-subscribe-btn"
              onClick={() => {
                trackUmamiEvent('Kalender: Abo-Modal', { position: 'Filter-Aktionsleiste' });
                setSubscribeModalOpen(true);
              }}
              class="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsPink-500/45 dark:border-wcsPink-500/40 text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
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
              <span>{t('common.subscribeCalendar', locale)}</span>
            </button>

            <button
              type="button"
              id="open-whatsapp-digest-btn"
              onClick={() => {
                trackUmamiEvent('WhatsApp-Digest öffnen', { position: 'Filter-Aktionsleiste' });
                setDigestDefaultSource('filter');
                setDigestModalOpen(true);
              }}
              class="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-600/10 dark:bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-colors cursor-pointer"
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

            <button
              type="button"
              onClick={handleCopyShareUrl}
              class="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 transition-colors cursor-pointer"
            >
              <span>
                {copiedLink ? `✓ ${t('common.linkCopied', locale)}` : t('common.copyLink', locale)}
              </span>
            </button>
          </div>

          <PlannerFilterBar
            events={effectiveBaseEvents}
            state={effectiveFilterState}
            defaultState={DEFAULT_PLANNER_FILTER}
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
            sharePathname={getLocalizedRoute('planer', locale)}
            shareView="timeline"
            plannerHref={`${getLocalizedRoute('planer', locale)}?saved=mine`}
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

          {/* Mobil (< lg): 4er-Tab-Leiste (Liste / Timeline / Kalender / Karte) */}
          <div class="lg:hidden grid grid-cols-4 gap-1 p-1 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-sm">
            {(
              [
                { key: 'list', label: t('planner.view.list', locale) },
                { key: 'timeline', label: t('planner.view.timeline', locale) },
                { key: 'calendar', label: t('planner.view.calendar', locale) },
                { key: 'map', label: t('planner.view.map', locale) },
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
              {t('common.loadError', locale)} <code>/data/events.json</code>: {loadError}
            </div>
          ) : (
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Linke Spalte (Desktop lg+): Monatskalender + Interaktive Event-Karte */}
              <div class="lg:col-span-4 space-y-4 lg:sticky lg:top-24 has-[.wcs-calendar-card-expanded]:z-[70] has-[.wcs-map-card-expanded]:z-[70]">
                {compactSidebar && (
                  <div
                    id="sidebar-view-tabs"
                    class="hidden lg:grid grid-cols-2 gap-1 p-1 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                  >
                    {(
                      [
                        { key: 'calendar', label: t('home.sidebar.calendar', locale) },
                        { key: 'map', label: t('home.sidebar.map', locale) },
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
                    fullPageHref={`${getLocalizedRoute('kalender', locale)}${buildPlannerFilterSearch(filterState)}`}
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
                    filteredEvents={filteredEvents}
                    filterState={legacyMapFilterState}
                    radiusCenter={homeCoords}
                    loading={loading}
                    isVisible={
                      isDesktopLg
                        ? !compactSidebar || sidebarTab === 'map'
                        : mobileView === 'map'
                    }
                    hoveredEventId={hoveredEventId}
                    focusRequest={mapFocusRequest}
                    onOpenCalendarMenu={handleOpenCalendarMenu}
                    onCloseCalendarMenu={handleCloseCalendarMenu}
                    fullPageHref={`${getLocalizedRoute('karte', locale)}${buildPlannerFilterSearch(filterState)}`}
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
                      aria-label={t('planner.view.aria', locale)}
                      class="hidden lg:inline-flex items-center gap-1 p-1 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                    >
                      {(
                        [
                          { key: 'list', label: t('planner.view.list', locale) },
                          { key: 'timeline', label: t('planner.view.timeline', locale) },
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
                        ? pickPublic(
                            { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Wczytywanie…' },
                            publicLocale,
                          )
                        : pickPublic(
                            {
                              de: `${listEntries.length} ${listEntries.length === 1 ? 'Termin' : 'Termine'} gefunden`,
                              en: `${listEntries.length} ${listEntries.length === 1 ? 'event' : 'events'} found`,
                              fr: `${listEntries.length} ${listEntries.length === 1 ? 'événement trouvé' : 'événements trouvés'}`,
                              pl: `Znaleziono wydarzeń: ${listEntries.length}`,
                            },
                            publicLocale,
                          )}
                      {filterState.selectedDate && (
                        <span class="ml-1.5 text-wcsPink-600 dark:text-wcsPink-400">
                          · {pickPublic({ de: 'Tag:', en: 'Day:', fr: 'Jour :', pl: 'Dzień:' }, publicLocale)}{' '}
                          {formatDateDe(filterState.selectedDate, publicLocale)}
                        </span>
                      )}
                    </span>
                  </div>

                  <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {listViewMode === 'timeline' ? (
                      <a
                        id="timeline-fullpage-link"
                        href={`${getLocalizedRoute('planer', locale)}${buildPlannerFilterSearch(filterState)}`}
                        rel={buildPlannerFilterSearch(filterState) ? 'nofollow' : undefined}
                        onClick={() => trackUmamiEvent('Kontext-Link: Planer', { ziel: 'planer' })}
                        class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                      >
                        {t('nav.planner', locale)} ↗
                      </a>
                    ) : (
                      <a
                        id="events-fullpage-link"
                        href={`${getLocalizedRoute('events', locale)}${buildPlannerFilterSearch(filterState)}`}
                        rel={buildPlannerFilterSearch(filterState) ? 'nofollow' : undefined}
                        onClick={() => trackUmamiEvent('Kontext-Link: Planer', { ziel: 'events' })}
                        class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                      >
                        {t('footer.tool.events', locale)} ↗
                      </a>
                    )}
                    {payload && (
                      <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400">
                        {pickPublic(
                          { de: 'Stand:', en: 'Updated:', fr: 'Mis à jour :', pl: 'Aktualizacja:' },
                          publicLocale,
                        )}{' '}
                        {new Date(payload.generatedAt).toLocaleString(getBcp47Locale(publicLocale))}
                      </span>
                    )}
                  </div>
                </div>

                {listViewMode === 'timeline' ? (
                  <YearTimeline
                    events={displayFilteredEvents}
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
                    {pickPublic(
                      { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Wczytywanie…' },
                      publicLocale,
                    )}
                  </div>
                ) : listEntries.length === 0 ? (
                  <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center space-y-3">
                    <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                      {watchlistMode !== 'off'
                        ? pickPublic(
                            {
                              de: 'Aktuell keine passenden Termine in dieser Merkliste.',
                              en: 'No matching events in this watchlist.',
                              fr: 'Aucun événement correspondant dans ces favoris.',
                              pl: 'Brak pasujących wydarzeń na tej liście.',
                            },
                            publicLocale,
                          )
                        : t('planner.emptyTitle', locale)}
                    </p>
                    <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                      {watchlistMode !== 'off'
                        ? pickPublic(
                            {
                              de: 'Klicke bei beliebigen Events auf „☆ Merken“ oder zeige wieder alle Events an.',
                              en: 'Tap “☆ Save” on any event or show all events again.',
                              fr: 'Cliquez sur « ☆ Enregistrer » sur un événement ou affichez à nouveau tous les événements.',
                              pl: 'Kliknij „☆ Zapisz” przy dowolnym wydarzeniu lub pokaż znowu wszystkie wydarzenia.',
                            },
                            publicLocale,
                          )
                        : t('planner.emptyBody', locale)}
                    </p>
                    <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
                      {filterState.maxRadius !== null && (
                        <button
                          type="button"
                          onClick={() => updateFilterState({ maxRadius: null })}
                          class="px-3.5 py-2 rounded-xl text-xs font-bold bg-violet-600 hover:bg-violet-700 text-white cursor-pointer"
                        >
                          {pickPublic(
                            {
                              de: 'Umkreis aufheben',
                              en: 'Clear radius',
                              fr: 'Retirer le rayon',
                              pl: 'Usuń promień',
                            },
                            publicLocale,
                          )}
                        </button>
                      )}
                      {filterState.selectedDate && (
                        <button
                          type="button"
                          onClick={() => updateFilterState({ selectedDate: null })}
                          class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 cursor-pointer"
                        >
                          {t('planner.clearDateFilter', locale)}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={resetFilters}
                        class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white cursor-pointer"
                      >
                        {t('common.resetFilters', locale)}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div class="space-y-2.5">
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
            </div>
          )}
        </section>

        {ACTIVE_BRAND.teaserVideo && (
          <TeaserVideoBanner
            video={ACTIVE_BRAND.teaserVideo}
            onOpenModal={() => {
              setActiveModalVideoKey('teaser');
              setTeaserVideoModalOpen(true);
            }}
            secondaryVideo={ACTIVE_BRAND.whatsappVideo}
            onOpenSecondaryModal={
              ACTIVE_BRAND.whatsappVideo
                ? () => {
                    setActiveModalVideoKey('whatsapp');
                    setTeaserVideoModalOpen(true);
                  }
                : undefined
            }
          />
        )}

        {ACTIVE_BRAND.features.hannoverHistory && (
          <HistorySection theme={theme} onOpenBpmModal={() => setBpmModalOpen(true)} />
        )}

        {/* Planung & Werkzeuge: Direktlinks zu den eigenständigen Seiten über dem Impressum */}
        <section
          id="werkzeuge"
          aria-labelledby="werkzeuge-heading"
          class="py-8 sm:py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4"
        >
          <div class="space-y-1">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-500">
              {pickPublic(
                {
                  de: 'Planung & Werkzeuge',
                  en: 'Planning & Tools',
                  fr: 'Planification & outils',
                  pl: 'Planowanie i narzędzia',
                },
                locale,
              )}
            </span>
            <h2
              id="werkzeuge-heading"
              class="text-lg sm:text-xl font-extrabold text-wcsNavy-900 dark:text-white"
            >
              {ACTIVE_BRAND.features.organizersDirectory
                ? locale === 'en'
                  ? 'Jump straight to Event Planner, Local Clubs & BPM Counter'
                  : 'Direkt zu Event-Planer, Anbieter-Vergleich & BPM-Zähler'
                : pickPublic(
                    {
                      de: 'Direkt zu Event-Planer, Pro-Radar & BPM Counter',
                      en: 'Jump straight to Event Planner, Pro Radar & BPM Counter',
                      fr: 'Accès direct au planificateur, radar Pro & BPM Counter',
                      pl: 'Przejdź od razu do planera, radaru Pro i BPM Counter',
                    },
                    locale,
                  )}
            </h2>
          </div>

          <div
            id="feature-showcase"
            class="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <a
              href={getLocalizedRoute('planer', locale)}
              onClick={() => trackUmamiEvent('Feature-Showcase', { feature: 'planer' })}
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
                  {t('bpm.card.plannerTitle', locale)}
                </p>
                <p class="text-[11px] sm:text-xs text-wcsNavy-500 dark:text-slate-400 leading-snug mt-0.5">
                  {t('bpm.card.plannerDesc', locale)}
                </p>
              </div>
            </a>

            {ACTIVE_BRAND.features.organizersDirectory ? (
              <a
                href="/veranstalter/"
                onClick={() => trackUmamiEvent('Feature-Showcase', { feature: 'veranstalter' })}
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
                    {t('bpm.card.orgsTitle', locale)}
                  </p>
                  <p class="text-[11px] sm:text-xs text-wcsNavy-500 dark:text-slate-400 leading-snug mt-0.5">
                    {t('bpm.card.orgsDesc', locale)}
                  </p>
                </div>
              </a>
            ) : (
              <a
                href={getLocalizedRoute('pros', locale)}
                onClick={() => trackUmamiEvent('Feature-Showcase', { feature: 'pros' })}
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
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                </span>
                <div class="min-w-0">
                  <p class="text-xs sm:text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                    {pickPublic(
                      {
                        de: 'Pro- & Trainer-Radar',
                        en: 'Pro & Teacher Radar',
                        fr: 'Radar Pro & Professeurs',
                        pl: 'Radar Pro i Instruktorów',
                      },
                      publicLocale,
                    )}
                  </p>
                  <p class="text-[11px] sm:text-xs text-wcsNavy-500 dark:text-slate-400 leading-snug mt-0.5">
                    {pickPublic(
                      {
                        de: 'Kuratierte Profile & Termine nach Gast-Pro',
                        en: 'Curated profiles & upcoming workshops by pro',
                        fr: 'Profils et stages à venir par professeur',
                        pl: 'Profile i nadchodzące warsztaty według instruktorów',
                      },
                      publicLocale,
                    )}
                  </p>
                </div>
              </a>
            )}

            <a
              href={getLocalizedRoute('bpm', locale)}
              onClick={() => trackUmamiEvent('Feature-Showcase', { feature: 'bpm' })}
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
                  {ACTIVE_BRAND.id === 'sugarpush'
                    ? 'BPM Counter'
                    : locale === 'en'
                      ? 'WCS BPM Counter →'
                      : 'WCS BPM-Zähler →'}
                </p>
                <p class="text-[11px] sm:text-xs text-wcsNavy-500 dark:text-slate-400 leading-snug mt-0.5">
                  {pickPublic(
                    {
                      de: 'Song-Tempo per Tap oder Leertaste messen inkl. WCS-Tempo-Zonen.',
                      en: 'Measure song tempo by tap or Spacebar with WCS tempo zones.',
                      fr: 'Mesurez le tempo d’un morceau au tap ou avec la barre d’espace.',
                      pl: 'Zmierz tempo utworu stukając lub spacją ze strefami tempa WCS.',
                    },
                    publicLocale,
                  )}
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
        filterSummary={formatDigestFilterSummary(filterState.categories, locale)}
        onOpenVideoGuide={
          ACTIVE_BRAND.whatsappVideo
            ? () => {
                setActiveModalVideoKey('whatsapp');
                setTeaserVideoModalOpen(true);
              }
            : undefined
        }
        videoGuideDuration={ACTIVE_BRAND.whatsappVideo?.durationStamp}
      />
      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      {ACTIVE_BRAND.features.whatsappJoin && (
        <WhatsAppModal open={whatsAppModalOpen} onClose={() => setWhatsAppModalOpen(false)} />
      )}
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
      {(ACTIVE_BRAND.teaserVideo || ACTIVE_BRAND.whatsappVideo) && (
        <TeaserVideoModal
          open={teaserVideoModalOpen}
          video={
            activeModalVideoKey === 'whatsapp' && ACTIVE_BRAND.whatsappVideo
              ? ACTIVE_BRAND.whatsappVideo
              : ACTIVE_BRAND.teaserVideo
          }
          onClose={() => setTeaserVideoModalOpen(false)}
          onOpenSubmitModal={() => setSubmitModalOpen(true)}
        />
      )}
    </div>
  );
}
