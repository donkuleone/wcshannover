import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { BpmModal } from './components/BpmModal.tsx';
import {
  CalendarExportMenu,
  type ActiveCalendarMenu,
  type CalendarArea,
} from './components/CalendarExportMenu.tsx';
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
  type FilterState,
} from './lib/filter.ts';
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

  useEffect(() => {
    if (!focusedEventId || loading) return;
    const el = document.getElementById(`event-${focusedEventId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedEventId, loading]);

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
          : { event, area, anchorRect: rect },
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
                        isHighlighted={focusedEventId === ev.id}
                        isOverlayWsdc={filterState.wsdcMode === 'include' && ev.wsdc}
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
        <ImpressumSection />
      </main>

      <Footer />

      <CalendarExportMenu menu={calendarMenu} onClose={handleCloseCalendarMenu} />
      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <WhatsAppModal open={whatsAppModalOpen} onClose={() => setWhatsAppModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
