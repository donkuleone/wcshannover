import { useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { SITE_CONFIG } from '../lib/config.ts';
import {
  pickRandomTrack,
  type PlaylistPayload,
  type PlaylistTrack,
} from '../lib/playlist.ts';
import type { ThemeMode } from '../lib/theme.ts';

interface CommunitySongPlayerProps {
  theme: ThemeMode;
}

export function CommunitySongPlayer({ theme }: CommunitySongPlayerProps) {
  const [tracks, setTracks] = useState<PlaylistTrack[] | null>(null);
  const [currentTrack, setCurrentTrack] = useState<PlaylistTrack | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAndPick = async (aktion: 'starten' | 'nächster') => {
    setError(null);
    let pool = tracks;
    if (!pool) {
      setLoading(true);
      try {
        const res = await fetch('/data/playlist.json', { cache: 'no-cache' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as PlaylistPayload;
        pool = Array.isArray(data.tracks) ? data.tracks : [];
        setTracks(pool);
      } catch {
        setError('Playlist konnte gerade nicht geladen werden.');
        setLoading(false);
        return;
      } finally {
        setLoading(false);
      }
    }

    const next = pickRandomTrack(pool, currentTrack?.id);
    if (!next) {
      setError('Aktuell keine Songs in der Playlist verfügbar.');
      return;
    }

    setCurrentTrack(next);
    trackUmamiEvent('Community-Song: Zufall', { aktion, titel: next.title });
  };

  const handleClose = () => {
    setCurrentTrack(null);
    setError(null);
  };

  if (!currentTrack) {
    return (
      <div class="flex flex-col items-center sm:items-start gap-1.5 pt-1">
        <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
          <button
            type="button"
            id="random-song-btn"
            disabled={loading}
            onClick={() => void loadAndPick('starten')}
            class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer disabled:opacity-60"
          >
            <span aria-hidden="true">🎲</span>
            <span>{loading ? 'Lade Song...' : 'Zufälligen Community-Song abspielen'}</span>
          </button>
          <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
            Lädt beim Klick den Spotify-Mini-Player
          </span>
        </div>
        {error && (
          <p class="text-xs text-red-600 dark:text-red-400">
            {error}{' '}
            <a
              href={SITE_CONFIG.spotifyPlaylistUrl}
              target="_blank"
              rel="noopener noreferrer"
              class="underline font-semibold"
            >
              Playlist direkt in Spotify öffnen ↗
            </a>
          </p>
        )}
      </div>
    );
  }

  const embedUrl = `https://open.spotify.com/embed/track/${currentTrack.id}?utm_source=generator&theme=${
    theme === 'dark' ? '0' : '1'
  }`;
  const trackUrl = `https://open.spotify.com/track/${currentTrack.id}`;

  return (
    <div
      id="community-song-player"
      class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-3 space-y-2.5 max-w-xl mx-auto sm:mx-0"
    >
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0">
          <span class="block text-[10px] font-bold uppercase tracking-wider text-wcsPink-500">
            🎲 Zufälliger Community-Song
          </span>
          <p class="text-xs sm:text-sm font-bold text-wcsNavy-900 dark:text-white truncate">
            {currentTrack.title}
            {currentTrack.artist ? (
              <span class="font-normal text-wcsNavy-500 dark:text-slate-400">
                {' '}
                · {currentTrack.artist}
              </span>
            ) : null}
          </p>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            id="random-song-next-btn"
            onClick={() => void loadAndPick('nächster')}
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors cursor-pointer"
          >
            <span aria-hidden="true">↻</span>
            <span>Nächster</span>
          </button>
          <a
            href={trackUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackUmamiEvent('Community-Song: Spotify öffnen', { titel: currentTrack.title })
            }
            class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500"
          >
            Spotify ↗
          </a>
          <button
            type="button"
            aria-label="Community-Song-Player schließen"
            onClick={handleClose}
            class="px-2 py-1 rounded-lg text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-600 dark:text-slate-300 hover:border-wcsPink-500 cursor-pointer"
          >
            ✕
          </button>
        </div>
      </div>

      <iframe
        key={currentTrack.id}
        title={`Spotify-Player: ${currentTrack.title}`}
        src={embedUrl}
        width="100%"
        height="80"
        frameBorder="0"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
        class="rounded-xl block"
      />
    </div>
  );
}
