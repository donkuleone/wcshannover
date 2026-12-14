import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import {
  CalendarExportMenu,
  type ActiveCalendarMenu,
  type CalendarArea,
} from './components/CalendarExportMenu.tsx';
import { EventCard } from './components/EventCard.tsx';
import { EventsFilterBar } from './components/EventsFilterBar.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { MonthCalendar } from './components/MonthCalendar.tsx';
import { trackUmamiEvent } from './lib/analytics.ts';
import { formatDateDe } from './lib/events.ts';
import {
  RESET_FILTER_STATE,
  filterEvents,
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
  const [calendarMenu, setCalendarMenu] = useState<ActiveCalendarMenu | null>(null);
  const [focusedEventId, setFocusedEventId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? readFocusedEventIdFromHash(window.location.hash) : null,
  );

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

  const calendarEvents = useMemo(
    () => filterEvents(events, filterState, { ignoreDate: true }),
    [events, filterState],
  );

  // Direktlink #event-<id> nach dem Laden sanft anspringen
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

  const handleSelectMobileView = (view: MobileView) => {
    setMobileView(view);
    trackUmamiEvent('Mobil-Ansicht', { ansicht: view });
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div class="min-h-screen flex flex-col">
      <Header theme={theme} onToggleTheme={toggleTheme} />

      <main class="flex-1">
        <HeroSection
          events={events}
          loading={loading}
          onOpenCalendarMenu={handleOpenCalendarMenu}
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
              {/* Linke Spalte (Desktop lg+): Monatskalender + Event-Karte */}
              <div class="lg:col-span-4 space-y-5">
                <div class={mobileView === 'calendar' ? 'block' : 'hidden lg:block'}>
                  <MonthCalendar
                    events={calendarEvents}
                    selectedDate={filterState.selectedDate}
                    onSelectDate={(iso) => updateFilterState({ selectedDate: iso })}
                    loading={loading}
                  />
                </div>

                {/* Karten-Slot (interaktive Leaflet-Karte folgt direkt in Phase 4b) */}
                <div class={mobileView === 'map' ? 'block' : 'hidden lg:block'}>
                  <div
                    id="event-karte"
                    class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-5 space-y-2"
                  >
                    <div class="flex items-center justify-between gap-2">
                      <h3 class="text-sm font-extrabold text-wcsNavy-900 dark:text-white">
                        Event-Karte (OpenStreetMap)
                      </h3>
                      <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-wcsPink-500/15 text-wcsPink-600 dark:text-wcsPink-400">
                        Phase 4b
                      </span>
                    </div>
                    <p class="text-xs text-wcsNavy-600 dark:text-slate-400 leading-relaxed">
                      Die interaktive Leaflet-Karte mit Fokus/Dimming, Umkreis-Kreis ab Hannover,
                      WSDC-Pins und Vollbild-Modus wird im nächsten Schritt (Phase 4b) eingehängt –
                      alle {events.filter((e) => e.lat !== null).length} Event-Koordinaten liegen
                      bereits fertig geladen vor.
                    </p>
                  </div>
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
                  <div class="space-y-3">
                    {filteredEvents.map((ev) => (
                      <EventCard
                        key={ev.id}
                        event={ev}
                        isHighlighted={focusedEventId === ev.id}
                        isOverlayWsdc={filterState.wsdcMode === 'include' && ev.wsdc}
                        onOpenCalendarMenu={handleOpenCalendarMenu}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Geschichte & Musik (folgt in Phase 4b) */}
        <section
          id="geschichte"
          class="py-12 sm:py-16 bg-wcsNavy-150/65 dark:bg-wcsNavy-950/60 border-y border-wcsNavy-200 dark:border-slate-800 scroll-mt-24"
        >
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 sm:p-8 space-y-2 shadow-sm">
              <span class="text-xs font-bold uppercase tracking-wider text-wcsPink-500">
                Folgt in Phase 4b
              </span>
              <h2 class="text-2xl font-extrabold text-wcsNavy-900 dark:text-white">
                Geschichte &amp; Musik (2-Klick-Spotify-Player)
              </h2>
              <p class="text-sm text-wcsNavy-700 dark:text-slate-300 max-w-2xl">
                Hier folgen in Phase 4b die WCS-Geschichte, der 2-Klick-Spotify-Player, die
                Formulare (Event melden, WhatsApp, Kontakt) und der BPM-Zähler.
              </p>
            </div>
          </div>
        </section>

        {/* Impressum (exakt gemäß § 5 DDG & § 18 Abs. 2 MStV) */}
        <section
          id="impressum"
          class="py-12 sm:py-16 bg-wcsNavy-100 dark:bg-wcsNavy-950/80 border-t border-wcsNavy-200 dark:border-slate-800 scroll-mt-24"
        >
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-6 space-y-3 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed max-w-3xl">
              <span class="text-xs font-bold uppercase tracking-wider text-wcsPink-500">
                Rechtliches &amp; Transparenz
              </span>
              <h2 class="text-2xl font-extrabold text-wcsNavy-900 dark:text-white">
                Impressum &amp; Kontakt
              </h2>
              <div>
                <h3 class="font-bold text-wcsNavy-900 dark:text-white mb-1">
                  Angaben &amp; redaktionell Verantwortlicher gemäß § 5 DDG und § 18 Abs. 2 MStV
                </h3>
                <p>
                  Rolf Kulemann
                  <br />
                  Passweg 3
                  <br />
                  30659 Hannover
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      <CalendarExportMenu menu={calendarMenu} onClose={handleCloseCalendarMenu} />
    </div>
  );
}
