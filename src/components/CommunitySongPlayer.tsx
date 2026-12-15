import { useEffect, useRef, useState } from 'preact/hooks';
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

function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function CommunitySongPlayer({ theme: _theme }: CommunitySongPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [tracks, setTracks] = useState<PlaylistTrack[] | null>(null);
  const [currentTrack, setCurrentTrack] = useState<PlaylistTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Lokale statische Playlist vorladen (kein externer Spotify-Abruf!) –
  // so startet audio.play() beim Klick synchron in der User-Gesture (wichtig für iOS Safari).
  useEffect(() => {
    let cancelled = false;
    fetch('/data/playlist.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? (res.json() as Promise<PlaylistPayload>) : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.tracks)) return;
        setTracks(data.tracks.filter((t) => Boolean(t.previewUrl)));
      })
      .catch(() => {
        /* Fallback beim Klick */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const playTrackNow = (track: PlaylistTrack, aktion: 'starten' | 'nächster') => {
    const audio = audioRef.current;
    setCurrentTrack(track);
    setCurrentTime(0);
    setDuration(30);
    setError(null);
    trackUmamiEvent('Community-Song: Zufall', { aktion, titel: track.title });

    if (audio && track.previewUrl) {
      audio.src = track.previewUrl;
      audio.currentTime = 0;
      const playPromise = audio.play();
      if (playPromise) {
        playPromise
          .then(() => setIsPlaying(true))
          .catch(() => {
            setIsPlaying(false);
          });
      }
    }
  };

  const handlePickRandom = async (aktion: 'starten' | 'nächster') => {
    setError(null);
    if (tracks && tracks.length > 0) {
      const next = pickRandomTrack(tracks, currentTrack?.id);
      if (next) {
        playTrackNow(next, aktion);
        return;
      }
    }

    // Fallback, falls Klick noch vor Abschluss des Preloads passiert
    setLoading(true);
    try {
      const res = await fetch('/data/playlist.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as PlaylistPayload;
      const pool = (Array.isArray(data.tracks) ? data.tracks : []).filter((t) =>
        Boolean(t.previewUrl),
      );
      setTracks(pool);
      const next = pickRandomTrack(pool, currentTrack?.id);
      if (!next) {
        setError('Aktuell keine Songs in der Playlist verfügbar.');
        return;
      }
      playTrackNow(next, aktion);
    } catch {
      setError('Playlist konnte gerade nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack?.previewUrl) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      if (!audio.src) audio.src = currentTrack.previewUrl;
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleSeek = (e: MouseEvent) => {
    const audio = audioRef.current;
    const bar = e.currentTarget as HTMLElement;
    if (!audio || !duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrentTime(audio.currentTime);
  };

  const handleClose = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    setIsPlaying(false);
    setCurrentTrack(null);
    setCurrentTime(0);
    setError(null);
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const trackUrl = currentTrack ? `https://open.spotify.com/track/${currentTrack.id}` : '';

  return (
    <div class="pt-1">
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime((e.currentTarget as HTMLAudioElement).currentTime)}
        onLoadedMetadata={(e) => {
          const d = (e.currentTarget as HTMLAudioElement).duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onError={() => {
          setIsPlaying(false);
          setError('Vorschau konnte nicht abgespielt werden.');
        }}
      />

      {!currentTrack ? (
        <div class="flex flex-col items-center sm:items-start gap-1.5">
          <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <button
              type="button"
              id="random-song-btn"
              disabled={loading}
              onClick={() => void handlePickRandom('starten')}
              class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer disabled:opacity-60"
            >
              <span aria-hidden="true">🎲</span>
              <span>{loading ? 'Lade Song...' : 'Zufälligen Community-Song abspielen'}</span>
            </button>
            <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
              30-Sek.-Hörprobe aus der Community-Playlist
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
      ) : (
        <div
          id="community-song-player"
          class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-3 space-y-2.5 max-w-xl mx-auto sm:mx-0"
        >
          <div class="flex items-center gap-3">
            <button
              type="button"
              id="random-song-toggle-btn"
              aria-label={isPlaying ? 'Pausieren' : 'Abspielen'}
              onClick={handleTogglePlay}
              class="w-10 h-10 rounded-full bg-wcsPink-500 hover:bg-wcsPink-600 text-white flex items-center justify-center shrink-0 shadow-sm transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                </svg>
              ) : (
                <svg class="w-4 h-4 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            <div class="min-w-0 flex-1">
              <span class="block text-[10px] font-bold uppercase tracking-wider text-wcsPink-500">
                🎲 Zufälliger Community-Song · Hörprobe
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
                onClick={() => void handlePickRandom('nächster')}
                class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors cursor-pointer"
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
                class="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500"
              >
                Spotify ↗
              </a>
              <button
                type="button"
                aria-label="Community-Song-Player schließen"
                onClick={handleClose}
                class="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-600 dark:text-slate-300 hover:border-wcsPink-500 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Fortschrittsbalken (klickbar) */}
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-mono text-wcsNavy-500 dark:text-slate-400 tabular-nums w-7">
              {formatSec(currentTime)}
            </span>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              onClick={handleSeek}
              class="flex-1 h-2 rounded-full bg-wcsNavy-200/80 dark:bg-slate-700 overflow-hidden cursor-pointer"
            >
              <div
                class="h-full rounded-full bg-wcsPink-500 transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span class="text-[10px] font-mono text-wcsNavy-500 dark:text-slate-400 tabular-nums w-7 text-right">
              {formatSec(duration)}
            </span>
          </div>

          {error && <p class="text-[11px] text-red-600 dark:text-red-400">{error}</p>}
        </div>
      )}
    </div>
  );
}
