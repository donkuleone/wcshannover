import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal.tsx';
import {
  CalendarExportMenu,
  type ActiveCalendarMenu,
  type CalendarArea,
} from '../components/CalendarExportMenu.tsx';
import { EventCard } from '../components/EventCard.tsx';
import { EventMap } from '../components/EventMap.tsx';
import { EventsFilterBar } from '../components/EventsFilterBar.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import {
  RESET_FILTER_STATE,
  filterEvents,
  getClubOptions,
  isProEvent,
  type FilterState,
} from '../lib/filter.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import type { EventsPayload, WcsEvent } from '../lib/types.ts';
import {
  readFilterStateFromSearch,
  syncFilterStateToBrowserUrl,
} from '../lib/urlState.ts';

export function KartePage() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [payload, setPayload] = useState<EventsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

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

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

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

  const handleFocusOnMap = useCallback((ev: WcsEvent) => {
    setMapFocusRequest((prev) => ({ event: ev, nonce: (prev?.nonce ?? 0) + 1 }));
    document.getElementById('event-karte')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, []);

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
                <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">Event-Karte</span>
              </div>
              <h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
                West Coast Swing Event-Karte &amp; Umkreisplanung
              </h1>
              <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                Plane Partys, Kurse, Workshops und WSDC-Festivals nach Entfernung ab Hannover –
                mit interaktivem Umkreis-Radius, Google-Maps-Route und direktem Kalender-Export.
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href="/kalender/"
                data-umami-event="Feature-Showcase"
                data-umami-event-feature="kalender"
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                Zur Kalenderplanung →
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

        {/* Filter + Große Event-Karte + Passende Liste */}
        <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
          <EventsFilterBar
            events={events}
            filteredEvents={filteredEvents}
            state={filterState}
            loading={loading}
            onUpdateState={updateFilterState}
            onResetFilters={resetFilters}
            onOpenSubmitModal={() => setSubmitModalOpen(true)}
          />

          {loadError ? (
            <div class="rounded-2xl bg-red-500/10 border border-red-400/40 p-4 text-sm text-red-700 dark:text-red-300">
              Konnte <code>/data/events.json</code> nicht laden: {loadError}
            </div>
          ) : (
            <>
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

              {/* Kompakte Trefferliste direkt unter der Karte */}
              <div class="space-y-3 pt-2">
                <div class="flex flex-wrap items-center justify-between gap-2 px-1">
                  <h2 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                    {loading
                      ? 'Lade...'
                      : `${filteredEvents.length} ${
                          filteredEvents.length === 1 ? 'Veranstaltung' : 'Veranstaltungen'
                        } in dieser Kartenauswahl`}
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
                        onHoverEvent={setHoveredEventId}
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
      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
