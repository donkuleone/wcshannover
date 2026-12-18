import { useEffect, useState } from 'preact/hooks';
import { BpmCounter, WCS_TEMPO_ZONES } from '../components/BpmCounter.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { SITE_CONFIG } from '../lib/config.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';

export function BpmPage() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div class="min-h-screen flex flex-col">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => {
          document.getElementById('bpm-tap-pad')?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }}
        isSubpage
      />

      <main class="flex-1">
        {/* Kopfzeile / Hero mit direkt sichtbarem BPM-Zähler (above the fold) */}
        <section class="relative overflow-hidden bg-wcsNavy-150 dark:bg-wcsNavy-950/60 border-b border-wcsNavy-200 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-wcsPink-500/25 dark:bg-wcsPink-500/20 blur-3xl"
          />
          <div class="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-center">
              {/* Linke Spalte (Desktop) / Kompakter Kopfbereich (Mobil) */}
              <div class="lg:col-span-5 space-y-2 sm:space-y-3">
                <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <a
                    href="/"
                    class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
                  >
                    Startseite
                  </a>
                  <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
                  <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">BPM-Zähler</span>
                </div>

                <div class="space-y-1.5 sm:space-y-2">
                  <h1 class="text-xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
                    West Coast Swing BPM-Zähler
                  </h1>
                  <p class="text-xs sm:text-sm lg:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                    Miss das Tempo jedes Songs in Sekunden per Touch, Mausklick oder Leertaste –
                    inklusive direkter Einordnung in die typischen West-Coast-Swing-Tempo-Zonen.
                  </p>
                </div>
              </div>

              {/* Rechte Spalte (Desktop) / Direkt darunter (Mobil): Standalone BPM-Tap-Pad */}
              <div
                id="bpm-counter-card"
                class="lg:col-span-7 rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-3.5 sm:p-5"
              >
                <BpmCounter active={!submitModalOpen} variant="standalone" />
              </div>
            </div>
          </div>
        </section>

        {/* Weiterführende Infos: Tempo-Zonen & Community-Links */}
        <section class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8">
          <aside class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-5 sm:p-6 space-y-4">
            <div>
              <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-500">
                Orientierung für Training &amp; Party
              </span>
              <h2 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                Typische WCS-Tempo-Zonen
              </h2>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {WCS_TEMPO_ZONES.map((zone) => (
                <div
                  key={zone.range}
                  class="rounded-2xl bg-wcsNavy-100/75 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3.5 space-y-1.5 flex flex-col"
                >
                  <div class="flex flex-wrap items-center justify-between gap-1.5">
                    <span class="inline-flex items-center gap-2 text-xs font-extrabold text-wcsNavy-900 dark:text-white">
                      <span
                        class="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: zone.dotColor }}
                      />
                      {zone.shortTitle}
                    </span>
                    <span class={`px-2 py-0.5 rounded-full text-[11px] font-bold ${zone.cls}`}>
                      {zone.range}
                    </span>
                  </div>
                  <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                    {zone.description}
                  </p>
                </div>
              ))}
            </div>
          </aside>

          {/* Weiterführende Community- & Planungs-Links */}
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <a
              href={SITE_CONFIG.spotifyPlaylistUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-umami-event="Spotify-Playlist (BPM-Seite)"
              class="group rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-4 transition-colors space-y-1"
            >
              <span class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400">
                Musik &amp; Training
              </span>
              <h3 class="text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                Community Spotify-Playlist ↗
              </h3>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                Direkt aktuelle West-Coast-Swing-Songs aus Hannover anhören und das Tempo testen.
              </p>
            </a>

            <a
              href="/planer/"
              data-umami-event="Feature-Showcase"
              data-umami-event-feature="planer"
              class="group rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-4 transition-colors space-y-1"
            >
              <span class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400">
                Termin- &amp; Reiseplanung
              </span>
              <h3 class="text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                Event-Planer →
              </h3>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                Jahres-Timeline, Liste, Monatskalender &amp; Event-Karte per Tab umschalten.
              </p>
            </a>

            <a
              href="/veranstalter/"
              data-umami-event="Feature-Showcase"
              data-umami-event-feature="veranstalter"
              class="group rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-4 transition-colors space-y-1"
            >
              <span class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400">
                Regionaler Vergleich
              </span>
              <h3 class="text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                Anbieter &amp; Konditionen →
              </h3>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                Vereine &amp; Tanzschulen rund um Hannover inkl. Mitgliedschaften im Überblick.
              </p>
            </a>
          </div>
        </section>
      </main>

      <Footer isSubpage />
      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
    </div>
  );
}
