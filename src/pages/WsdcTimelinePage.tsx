import { useCallback, useEffect, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal.tsx';
import {
  CalendarExportMenu,
  type ActiveCalendarMenu,
  type CalendarArea,
} from '../components/CalendarExportMenu.tsx';
import { CalendarSubscribeModal } from '../components/CalendarSubscribeModal.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { YearTimeline } from '../components/YearTimeline.tsx';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import {
  DEFAULT_TIMELINE_FILTER,
  buildTimelineSearch,
  readTimelineFilterFromSearch,
  type TimelineFilterState,
} from '../lib/timeline.ts';
import type { EventsPayload, WcsEvent } from '../lib/types.ts';

export function WsdcTimelinePage() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [payload, setPayload] = useState<EventsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filter, setFilter] = useState<TimelineFilterState>(() =>
    typeof window !== 'undefined'
      ? readTimelineFilterFromSearch(window.location.search)
      : DEFAULT_TIMELINE_FILTER,
  );
  const [calendarMenu, setCalendarMenu] = useState<ActiveCalendarMenu | null>(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const [subscribeModalOpen, setSubscribeModalOpen] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = buildTimelineSearch(filter);
    const nextUrl = `${window.location.pathname}${qs}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [filter]);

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
                <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                  WSDC &amp; Pro-Events
                </span>
              </div>
              <h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
                WSDC-Festivals &amp; Pro-Workshops Jahresübersicht
              </h1>
              <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                Alle kommenden WSDC-Registry-Events in Deutschland, DACH &amp; Europa sowie
                kuratierte West-Coast-Swing-Pro-Workshops kompakt nach Monaten – mit Länderflagge,
                Überschneidungs-Check und Kalender-Export für deine Jahresplanung.
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                id="wsdc-hero-subscribe-btn"
                onClick={() => {
                  trackUmamiEvent('Kalender: Abo-Modal', { position: 'WSDC-Hero' });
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
                href="/kalender/"
                data-umami-event="Feature-Showcase"
                data-umami-event-feature="kalender"
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                Monatskalender
              </a>
              <a
                href="/karte/?wsdc=only&wsdcRegion=dach"
                data-umami-event="Feature-Showcase"
                data-umami-event-feature="karte"
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                Auf der Karte →
              </a>
            </div>
          </div>
        </section>

        {/* Jahres-Timeline */}
        <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
          {loadError ? (
            <div class="rounded-2xl bg-red-500/10 border border-red-400/40 p-4 text-sm text-red-700 dark:text-red-300">
              Konnte <code>/data/events.json</code> nicht laden: {loadError}
            </div>
          ) : (
            <YearTimeline
              events={events}
              loading={loading}
              filter={filter}
              onChangeFilter={setFilter}
              onOpenCalendarMenu={handleOpenCalendarMenu}
              onOpenSubscribeModal={() => setSubscribeModalOpen(true)}
            />
          )}

          {/* Einordnung WSDC vs. Pro-Events */}
          <div class="rounded-2xl bg-wcsNavy-150/85 dark:bg-wcsNavy-800/70 border border-wcsNavy-200 dark:border-slate-700/80 border-l-4 border-l-wcsPink-500 px-4 py-3.5 text-xs text-wcsNavy-700 dark:text-slate-300 leading-relaxed space-y-1.5">
            <p>
              <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                ★ WSDC-Festivals
              </strong>{' '}
              sind offiziell beim World Swing Dance Council akkreditierte Mehrtages-Events mit
              Workshops, Partys und Punkte-Turnieren (Jack &amp; Jill).{' '}
              <strong class="font-semibold text-wcsNavy-900 dark:text-white">★ Pro-Events</strong>{' '}
              sind redaktionell geprüfte West-Coast-Swing-Workshops, Intensives und Weekender in
              Deutschland mit Gast-Trainer:innen mindestens ab WSDC Advanced, All-Star oder
              Champion.
            </p>
            <p>
              Fehlt ein Pro-Workshop in Deutschland oder hat sich ein Termin geändert? Melde es
              gerne über{' '}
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
