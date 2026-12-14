import { useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { SITE_CONFIG } from '../lib/config.ts';
import type { ThemeMode } from '../lib/theme.ts';

interface HistorySectionProps {
  theme: ThemeMode;
  onOpenBpmModal: () => void;
}

export function HistorySection({ theme, onOpenBpmModal }: HistorySectionProps) {
  const [spotifyLoaded, setSpotifyLoaded] = useState(false);

  const spotifyEmbedSrc = `https://open.spotify.com/embed/playlist/${SITE_CONFIG.spotifyPlaylistId}?utm_source=generator&theme=${
    theme === 'dark' ? '0' : '1'
  }`;

  return (
    <section
      id="geschichte"
      class="py-12 sm:py-16 bg-wcsNavy-150/65 dark:bg-wcsNavy-950/60 border-y border-wcsNavy-200 dark:border-slate-800 scroll-mt-24"
    >
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div class="max-w-3xl space-y-2">
          <span class="text-xs font-bold uppercase tracking-wider text-wcsPink-500">
            Der Tanz &amp; seine Wurzeln
          </span>
          <h2 class="text-2xl sm:text-3xl font-extrabold text-wcsNavy-900 dark:text-white">
            Was ist West Coast Swing?
          </h2>
          <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
            West Coast Swing (WCS) ist ein moderner, geschmeidiger Paartanz auf einer gedachten
            Linie (dem „Slot“). Er lebt von kreativer Improvisation, direkter Musikalität und einem
            entspannten Miteinander auf der Tanzfläche.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Karte 1: Wurzeln & Entwicklung */}
          <article class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/80 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-6 space-y-3">
            <div class="w-10 h-10 rounded-2xl bg-wcsNavy-800 text-white flex items-center justify-center font-extrabold text-sm">
              01
            </div>
            <h3 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
              Wurzeln im Lindy Hop
            </h3>
            <p class="text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
              Entstanden in den 1930er- und 1940er-Jahren an der US-amerikanischen Westküste aus dem
              Lindy Hop (geprägt u.&nbsp;a. durch Dean Collins und Skippy Blair), entwickelte sich
              WCS von einem Swing-Tanz zu einem extrem vielseitigen Social Dance – seit 1988 sogar
              offizieller Staatstanz Kaliforniens.
            </p>
          </article>

          {/* Karte 2: Rolle & Social Dance */}
          <article class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/80 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-6 space-y-3">
            <div class="w-10 h-10 rounded-2xl bg-wcsPink-500 text-white flex items-center justify-center font-extrabold text-sm">
              02
            </div>
            <h3 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
              Dialog statt starrer Choreo
            </h3>
            <p class="text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
              Im West Coast Swing gibt es keine auswendig gelernten Folgen. Leader und Follower
              gestalten den Tanz gemeinsam als Gespräch zur Musik – inklusive freier Rollenwahl
              (All-Skate / Switch) und häufigem Partnerwechsel auf Partys.
            </p>
          </article>

          {/* Karte 3: Moderne Musik & 2-Klick-Spotify-Player */}
          <article class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/80 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-6 space-y-4">
            <div class="flex items-center justify-between gap-2">
              <div class="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center font-extrabold text-sm">
                03
              </div>
              <a
                href={SITE_CONFIG.spotifyPlaylistUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-umami-event="Spotify-Playlist (Geschichte)"
                class="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                In Spotify öffnen ↗
              </a>
            </div>

            <h3 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
              Moderne Musik &amp; Improvisation
            </h3>
            <p class="text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
              Getanzt wird zu fast allem im 4/4-Takt: aktueller Pop, R&amp;B, Funk, Soul, Blues,
              Acoustic-Cover oder moderner Swing. Hör direkt in unsere Community-Playlist rein:
            </p>

            {/* Datenschutzfreundlicher 2-Klick-Spotify-Player */}
            <div
              id="spotify-player-wrapper"
              class="rounded-2xl overflow-hidden border border-wcsNavy-200 dark:border-slate-700 bg-wcsNavy-100/75 dark:bg-wcsNavy-900"
            >
              {!spotifyLoaded ? (
                <div id="spotify-consent-box" class="p-4 text-center space-y-2.5">
                  <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                    Beim Laden des Players wird eine Verbindung zu Spotify aufgebaut.
                  </p>
                  <button
                    type="button"
                    id="load-spotify-btn"
                    onClick={() => {
                      trackUmamiEvent('Spotify-Player laden');
                      setSpotifyLoaded(true);
                    }}
                    class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                  >
                    <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.59 14.42a.62.62 0 0 1-.86.21c-2.35-1.44-5.31-1.76-8.8-.96a.62.62 0 1 1-.28-1.21c3.82-.87 7.1-.5 9.73 1.11.3.18.39.56.21.85Zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.69-1.65-6.79-2.13-9.97-1.17a.78.78 0 1 1-.45-1.49c3.64-1.1 8.16-.57 11.24 1.32.36.22.48.7.25 1.08Zm.11-2.83C14.7 8.95 9.38 8.78 6.3 9.71a.93.93 0 1 1-.54-1.79c3.54-1.07 9.42-.87 13.13 1.33a.93.93 0 0 1-.97 1.62Z" />
                    </svg>
                    <span>Spotify-Player laden</span>
                  </button>
                </div>
              ) : (
                <iframe
                  id="spotify-embed-iframe"
                  style={{ borderRadius: '12px' }}
                  src={spotifyEmbedSrc}
                  width="100%"
                  height="352"
                  frameBorder="0"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  title="West Coast Swing Hannover Spotify Playlist"
                />
              )}
            </div>

            {/* BPM-Zähler Schnellzugriff */}
            <button
              type="button"
              id="open-bpm-modal-music"
              onClick={() => {
                trackUmamiEvent('BPM-Zähler öffnen', { position: 'Musik-Karte' });
                onOpenBpmModal();
              }}
              class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-wcsNavy-100/80 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
            >
              <svg
                class="w-4 h-4 text-wcsPink-500 shrink-0"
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
              <span>Song-Tempo messen (BPM-Zähler)</span>
            </button>
          </article>
        </div>
      </div>
    </section>
  );
}
