import { useEffect, useState } from 'preact/hooks';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { WcsLogo } from './components/WcsLogo';
import { CATEGORY_COLORS, SITE_CONFIG } from './lib/config';
import { formatEventDateDisplay, getEventLinks } from './lib/events.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from './lib/theme';
import type { EventsPayload, WcsEvent } from './lib/types.ts';

const PHASE_ROADMAP = [
  { phase: 'Phase 0', label: 'Backup-Tag, Branch v2 & Staging-Sheet', done: true },
  { phase: 'Phase 1', label: 'Vite + Preact + Tailwind v4 Design-System', done: true },
  { phase: 'Phase 2', label: 'Daten-Sync-Pipeline & zentrales Geocoding', done: true },
  { phase: 'Phase 3', label: 'Sheet-Erweiterung & Code.gs-Integration', done: true },
  { phase: 'Phase 4', label: 'Filter, URL-State, Kalender, Karte, BPM & Modals', done: false },
  { phase: 'Phase 5', label: 'Vitest & Playwright Automatik-Checks', done: false },
];

const CATEGORY_LABELS: Record<WcsEvent['kategorie'], string> = {
  party: 'Party',
  kurs: 'Kurs',
  workshop: 'Workshop',
  festival: 'Festival',
  sonstiges: 'Sonstiges',
};

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [payload, setPayload] = useState<EventsPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    let active = true;
    fetch('/data/events.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<EventsPayload>;
      })
      .then((data) => {
        if (active) setPayload(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Unbekannter Fehler');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const previewEvents = payload ? payload.events.filter((ev) => !ev.wsdc).slice(0, 8) : [];

  return (
    <div class="min-h-screen flex flex-col">
      <Header theme={theme} onToggleTheme={toggleTheme} />

      <main class="flex-1">
        {/* Hero-Bereich im durchgängigen Soft-Navy-Hell- & Dunkelmodus */}
        <section class="relative overflow-hidden bg-gradient-to-br from-wcsNavy-150 via-wcsNavy-100 to-wcsNavy-150 text-wcsNavy-900 border-b border-wcsNavy-200 dark:from-wcsNavy-900 dark:via-wcsNavy-800 dark:to-wcsNavy-950 dark:text-white dark:border-slate-800 transition-colors">
          <div class="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-wcsPink-500/25 dark:bg-wcsPink-500/20 blur-3xl" />
          <div class="pointer-events-none absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-wcsNavy-300/35 dark:bg-wcsNavy-500/25 blur-3xl" />

          <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div class="lg:col-span-7 space-y-6">
                <div class="flex flex-col sm:flex-row sm:items-center gap-6">
                  <WcsLogo variant="hero" />

                  <div class="text-center sm:text-left space-y-3">
                    <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsPink-600 dark:text-wcsPink-400">
                      v2 Vorschau · Phase 2 Live-Daten-Sync aktiv
                    </span>
                    <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-wcsNavy-900 dark:text-white">
                      West Coast Swing{' '}
                      <span class="text-wcsPink-600 dark:text-wcsPink-400">Hannover &amp; Region</span>
                    </h1>
                    <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 max-w-xl">
                      {SITE_CONFIG.claim} — Statisch vorgebaute Event-Daten (
                      <code class="text-xs font-semibold">events.json</code>) mit zentralem
                      Nominatim-Geocoding für sofortige Ladezeiten.
                    </p>
                  </div>
                </div>
              </div>

              {/* Umbau-Status-Karte */}
              <div class="lg:col-span-5">
                <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-5 sm:p-6 space-y-4">
                  <div class="flex items-center justify-between gap-2">
                    <h2 class="text-base font-extrabold text-wcsNavy-900 dark:text-white">
                      Umbau-Status (Branch <code class="text-wcsPink-600 dark:text-wcsPink-400">v2</code>)
                    </h2>
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0 whitespace-nowrap">
                      {payload ? `${payload.count} Termine geladen` : 'Build bereit'}
                    </span>
                  </div>

                  <ul class="space-y-2 text-xs sm:text-sm">
                    {PHASE_ROADMAP.map((item) => (
                      <li key={item.phase} class="flex items-start gap-2.5">
                        <span
                          class={`mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold shrink-0 ${
                            item.done
                              ? 'bg-emerald-500 text-white'
                              : 'bg-wcsNavy-200 dark:bg-slate-700 text-wcsNavy-700 dark:text-slate-300'
                          }`}
                        >
                          {item.done ? '✓' : '·'}
                        </span>
                        <span
                          class={
                            item.done
                              ? 'font-semibold text-wcsNavy-900 dark:text-white'
                              : 'text-wcsNavy-500 dark:text-slate-400'
                          }
                        >
                          {item.phase}: {item.label}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div class="pt-3 border-t border-wcsNavy-200/80 dark:border-slate-700/80 flex flex-wrap gap-2">
                    {Object.entries(CATEGORY_COLORS).map(([key, hex]) => (
                      <span
                        key={key}
                        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-200 border border-wcsNavy-200 dark:border-slate-700"
                      >
                        <span
                          class="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: hex }}
                        />
                        {key.toUpperCase()}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Veranstaltungen: Phase-2 Sofort-Vorschau aus public/data/events.json */}
        <section
          id="veranstaltungen"
          class="py-12 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 scroll-mt-24"
        >
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-wcsPink-500">
                Phase 2 · Statische Daten-Pipeline
              </span>
              <h2 class="text-2xl sm:text-3xl font-extrabold text-wcsNavy-900 dark:text-white">
                Veranstaltungen (Sofort-Vorschau aus <code class="text-lg">events.json</code>)
              </h2>
            </div>

            {payload && (
              <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span class="px-3 py-1 rounded-full bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200">
                  Regional: {payload.regionalCount}
                </span>
                <span class="px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/40 text-violet-700 dark:text-violet-300">
                  ★ WSDC: {payload.wsdcCount}
                </span>
                <span class="text-wcsNavy-500 dark:text-slate-400">
                  Sync: {new Date(payload.generatedAt).toLocaleString('de-DE')}
                </span>
              </div>
            )}
          </div>

          {loadError ? (
            <div class="rounded-2xl bg-red-500/10 border border-red-400/40 p-4 text-sm text-red-700 dark:text-red-300">
              Konnte <code>/data/events.json</code> nicht laden: {loadError}
            </div>
          ) : !payload ? (
            <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 text-sm text-wcsNavy-500 dark:text-slate-400">
              Lade...
            </div>
          ) : (
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              {previewEvents.map((ev) => {
                const links = getEventLinks(ev);
                const badgeColor = ev.wsdc
                  ? CATEGORY_COLORS.wsdc
                  : CATEGORY_COLORS[ev.kategorie];
                return (
                  <article
                    key={ev.id}
                    class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 space-y-3 shadow-sm"
                  >
                    <div class="flex items-start justify-between gap-2">
                      <span
                        class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: badgeColor }}
                      >
                        {ev.wsdc ? '★ WSDC-Festival' : CATEGORY_LABELS[ev.kategorie]}
                      </span>
                      <span class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                        {ev.regionLabel}
                      </span>
                    </div>

                    <div class="space-y-1">
                      <h3 class="text-base font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                        {ev.titel}
                      </h3>
                      <p class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                        {formatEventDateDisplay(ev)}
                        {ev.uhrzeit ? ` · ${ev.uhrzeit}` : ''}
                      </p>
                      {ev.ort && (
                        <p class="text-xs text-wcsNavy-700 dark:text-slate-300">
                          {ev.ort}
                          {(ev.coordSource === 'sheet' || ev.coordSource === 'nominatim') && (
                            <span class="ml-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                              • exakt geocodet ({ev.coordSource === 'sheet' ? 'Sheet' : 'Cache'})
                            </span>
                          )}
                        </p>
                      )}
                    </div>

                    {(links.website || links.anmeldung || links.quelle) && (
                      <div class="pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70 flex flex-wrap items-center gap-2 text-xs font-semibold">
                        {links.quelle && (
                          <a
                            href={links.quelle}
                            target="_blank"
                            rel="noopener noreferrer"
                            class="text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-500"
                          >
                            Quelle ↗
                          </a>
                        )}
                        {links.website && (
                          <a
                            href={links.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            class="px-2.5 py-1 rounded-lg border border-wcsNavy-200 dark:border-slate-600 bg-wcsNavy-100/70 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500"
                          >
                            Website ↗
                          </a>
                        )}
                        {links.anmeldung && (
                          <a
                            href={links.anmeldung}
                            target="_blank"
                            rel="noopener noreferrer"
                            class="px-2.5 py-1 rounded-lg bg-wcsPink-500 text-white hover:bg-wcsPink-600"
                          >
                            Anmeldung ↗
                          </a>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
            Hinweis: Dies ist die kompakte Phase-2-Datenvorschau (erste 8 regionalen Termine). Die
            vollständige Filterleiste (Stadt, Umkreis, Kategorie, WSDC-Raum, URL-State), der
            Monatskalender und die interaktive Leaflet-Event-Karte folgen in Phase 4.
          </p>
        </section>

        {/* Anker-Platzhalter für Geschichte (Phase 4) */}
        <section
          id="geschichte"
          class="py-12 sm:py-16 bg-wcsNavy-150/65 dark:bg-wcsNavy-950/60 border-y border-wcsNavy-200 dark:border-slate-800 scroll-mt-24"
        >
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 sm:p-8 space-y-2 shadow-sm">
              <span class="text-xs font-bold uppercase tracking-wider text-wcsPink-500">
                Kommt in Phase 4
              </span>
              <h2 class="text-2xl font-extrabold text-wcsNavy-900 dark:text-white">
                Geschichte &amp; Musik (2-Klick-Spotify-Player)
              </h2>
              <p class="text-sm text-wcsNavy-700 dark:text-slate-300 max-w-2xl">
                Hier werden die WCS-Geschichte, der datenschutzfreundliche 2-Klick-Spotify-Player
                und der BPM-Zähler als eigene Preact-Komponenten eingebunden.
              </p>
            </div>
          </div>
        </section>

        {/* Impressum (bereits ab Phase 1 exakt gemäß § 5 DDG & § 18 Abs. 2 MStV) */}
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
    </div>
  );
}
