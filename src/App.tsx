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
import { EventsFilterBar } from './components/EventsFilterBar.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { HistorySection } from './components/HistorySection.tsx';
import { ImpressumSection } from './components/ImpressumSection.tsx';
import { MonthCalendar } from './components/MonthCalendar.tsx';
import { SubmitEventModal } from './components/SubmitEventModal.tsx';
import { WhatsAppModal } from './components/WhatsAppModal.tsx';
import { trackUmamiEvent } from './lib/analytics.ts';
import { formatDateDe } from './lib/events.ts';
import {
  RESET_FILTER_STATE,
  filterEvents,
  getClubOptions,
  isOverregionalProEvent,
  isProEvent,
  type FilterState,
} from './lib/filter.ts';
import { getWsdcRegionForEvent } from './lib/share.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from './lib/theme.ts';
import type { EventsPayload, WcsEvent } from './lib/types.ts';
import {
  readFilterStateFromSearch,
  readFocusedEventIdFromHash,
  syncFilterStateToBrowserUrl,
} from './lib/urlState.ts';

type MobileView = 'list' | 'calendar' | 'map';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [payload, setPayload] = useState<EventsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filterState, setFilterState] = useState<FilterState>(() =>
    typeof window !== 'undefined'
      ? readFilterStateFromSearch(window.location.search)
      : RESET_FILTER_STATE,
  );
  const [mobileView, setMobileView] = useState<MobileView>('list');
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
    syncFilterStateToBrowserUrl(filterState);
  }, [filterState]);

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

  useEffect(() => {
    if (loading || filterState.club === 'all') return;
    const availableClubs = getClubOptions(events, filterState);
    if (!availableClubs.includes(filterState.club)) {
      setFilterState((prev) => (prev.club === 'all' ? prev : { ...prev, club: 'all' }));
    }
  }, [loading, events, filterState]);

  const calendarEvents = useMemo(
    () => filterEvents(events, filterState, { ignoreDate: true }),
    [events, filterState],
  );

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
        wsdcMode: 'only',
        wsdcRegion: getWsdcRegionForEvent(target),
        wsdcCity: 'all',
        proWorkshopMode: 'off',
        maxRadius: null,
        club: 'all',
        search: '',
        selectedDate: null,
      }));
    } else if (isOverregionalProEvent(target)) {
      setFilterState((prev) => ({
        ...prev,
        proWorkshopMode: 'only',
        proWorkshopCity: 'all',
        wsdcMode: 'off',
        maxRadius: null,
        club: 'all',
        search: '',
        selectedDate: null,
      }));
    } else {
      setFilterState((prev) => ({
        ...prev,
        wsdcMode: prev.wsdcMode === 'only' ? 'off' : prev.wsdcMode,
        proWorkshopMode: prev.proWorkshopMode === 'only' ? 'off' : prev.proWorkshopMode,
        city: target.region || 'all',
        category: 'all',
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

  const updateFilterState = useCallback((patch: Partial<FilterState>) => {
    setFilterState((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilterState({ ...RESET_FILTER_STATE });
    setFocusedEventId(null);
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
    trackUmamiEvent('Mobil-Ansicht', { ansicht: view });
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

        {/* VERANSTALTUNGEN: Filter + Mobil-Tabs + 2-Spalten-Layout */}
        <section
          id="veranstaltungen"
          class="py-10 sm:py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-6 scroll-mt-24"
        >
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

          {/* Mobil (< lg): 3er-Tab-Leiste (Liste / Kalender / Karte) */}
          <div class="lg:hidden grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-sm">
            {(
              [
                { key: 'list', label: `Liste (${filteredEvents.length})` },
                { key: 'calendar', label: 'Kalender' },
                { key: 'map', label: 'Karte' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                id={`mobile-tab-${tab.key}`}
                type="button"
                onClick={() => handleSelectMobileView(tab.key)}
                class={`py-2 px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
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
                    onApplyDateToList={(iso) => {
                      updateFilterState({ selectedDate: iso });
                      setMobileView('list');
                    }}
                  />
                </div>

                <div
                  class={`${mobileView === 'map' ? 'block' : 'hidden'} ${
                    !compactSidebar || sidebarTab === 'map' ? 'lg:block' : 'lg:hidden'
                  }`}
                >
                  <EventMap
                    events={events}
                    filteredEvents={filteredEvents}
                    filterState={filterState}
                    loading={loading}
                    isVisible={compactSidebar ? sidebarTab === 'map' : mobileView === 'map'}
                    hoveredEventId={hoveredEventId}
                    focusRequest={mapFocusRequest}
                    onOpenCalendarMenu={handleOpenCalendarMenu}
                    onCloseCalendarMenu={handleCloseCalendarMenu}
                  />
                </div>
              </div>

              {/* Rechte Spalte (Desktop lg+): Trefferzeile + Event-Liste */}
              <div
                class={`lg:col-span-8 space-y-3.5 ${mobileView === 'list' ? 'block' : 'hidden lg:block'}`}
              >
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-wcsNavy-600 dark:text-slate-400 px-1">
                  <span>
                    {loading
                      ? 'Lade...'
                      : `${filteredEvents.length} ${
                          filteredEvents.length === 1 ? 'Veranstaltung' : 'Veranstaltungen'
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
                ) : filteredEvents.length === 0 ? (
                  <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center space-y-3">
                    <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                      Keine passenden Termine für diese Filterauswahl gefunden.
                    </p>
                    <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                      Tipp: Hebe den Umkreis-, Tages- oder Stadtfilter auf, um weitere Termine in
                      der Region zu sehen.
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
                    {filteredEvents.map((ev) => (
                      <EventCard
                        key={ev.id}
                        event={ev}
                        allEvents={events}
                        isHighlighted={focusedEventId === ev.id}
                        isOverlayWsdc={filterState.wsdcMode === 'include' && ev.wsdc}
                        isOverlayProWorkshop={
                          filterState.proWorkshopMode === 'include' && isProEvent(ev)
                        }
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
              Direkt zu Karte, Kalender, WSDC-Timeline, Anbieter-Vergleich &amp; BPM-Zähler
            </h2>
          </div>

          <div
            id="feature-showcase"
            class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <a
              href="/karte/"
              data-umami-event="Feature-Showcase"
              data-umami-event-feature="karte"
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
                    d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                  />
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z"
                  />
                </svg>
              </span>
              <div class="min-w-0">
                <p class="text-xs sm:text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                  Event-Karte &amp; Umkreis →
                </p>
                <p class="text-[11px] sm:text-xs text-wcsNavy-500 dark:text-slate-400 leading-snug mt-0.5">
                  Regionale Events &amp; WSDC-Festivals mit Distanz-Radius und Route planen.
                </p>
              </div>
            </a>

            <a
              href="/kalender/"
              data-umami-event="Feature-Showcase"
              data-umami-event-feature="kalender"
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
                  Monatskalender-Planer →
                </p>
                <p class="text-[11px] sm:text-xs text-wcsNavy-500 dark:text-slate-400 leading-snug mt-0.5">
                  Großes Monatsraster mit Tagesdetails und Apple-/Google-Kalender-Export.
                </p>
              </div>
            </a>

            <a
              href="/wsdc/"
              data-umami-event="Feature-Showcase"
              data-umami-event-feature="wsdc"
              class="group flex items-start gap-3 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-3.5 sm:p-4 shadow-xs transition-all"
            >
              <span class="shrink-0 mt-0.5 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-violet-600 dark:text-violet-400">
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
                    d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z"
                  />
                </svg>
              </span>
              <div class="min-w-0">
                <p class="text-xs sm:text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                  WSDC &amp; Pro-Timeline →
                </p>
                <p class="text-[11px] sm:text-xs text-wcsNavy-500 dark:text-slate-400 leading-snug mt-0.5">
                  Jahresübersicht für Festivals &amp; Pro-Workshops mit Überschneidungs-Check.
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
