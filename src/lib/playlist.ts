export interface PlaylistTrack {
  id: string;
  title: string;
  artist: string;
  previewUrl?: string;
}

export interface PlaylistPayload {
  schemaVersion: number;
  playlistId: string;
  generatedAt: string;
  count: number;
  tracks: PlaylistTrack[];
}

const SPOTIFY_ID_RE = /^[A-Za-z0-9]+$/;

export function isValidSpotifyId(id: unknown): id is string {
  return typeof id === 'string' && SPOTIFY_ID_RE.test(id);
}

/**
 * Prüft, ob die geladene playlist.json wirklich zur erwarteten Community-Playlist
 * gehört, und liefert ausschließlich valide, abspielbare Tracks daraus zurück.
 */
export function extractVerifiedPlaylistTracks(
  payload: unknown,
  expectedPlaylistId: string,
): PlaylistTrack[] {
  if (!payload || typeof payload !== 'object') return [];
  const data = payload as Partial<PlaylistPayload>;
  if (!isValidSpotifyId(expectedPlaylistId) || data.playlistId !== expectedPlaylistId) {
    return [];
  }
  if (!Array.isArray(data.tracks)) return [];

  return data.tracks.filter(
    (t): t is PlaylistTrack =>
      Boolean(t) &&
      typeof t === 'object' &&
      isValidSpotifyId(t.id) &&
      typeof t.title === 'string' &&
      t.title.trim().length > 0 &&
      typeof t.previewUrl === 'string' &&
      t.previewUrl.startsWith('https://'),
  );
}

/**
 * Erzeugt den Spotify-Playlist-Deeplink für einen Track im Kontext der
 * Community-Playlist. Die Doppelpunkte im `context`-Parameter bleiben bewusst
 * uncodiert (`spotify:playlist:...`), da Spotify-Clients dieses Format für
 * Playlist-Kontext-Links erwarten.
 */
export function buildSpotifyPlaylistTrackUrl(
  trackId: string,
  playlistId: string,
  fallbackPlaylistUrl?: string,
): string {
  const playlistFallback =
    fallbackPlaylistUrl ||
    (isValidSpotifyId(playlistId) ? `https://open.spotify.com/playlist/${playlistId}` : '');
  if (!isValidSpotifyId(trackId)) return playlistFallback;
  if (!isValidSpotifyId(playlistId)) return `https://open.spotify.com/track/${trackId}`;
  return `https://open.spotify.com/track/${trackId}?context=spotify:playlist:${playlistId}`;
}

/**
 * Wählt zufällig einen Track aus der Playlist und vermeidet (sofern > 1 Track)
 * eine direkte Wiederholung des aktuell spielenden Tracks.
 */
export function pickRandomTrack(
  tracks: readonly PlaylistTrack[],
  excludeId?: string | null,
  randomFn: () => number = Math.random,
): PlaylistTrack | null {
  if (tracks.length === 0) return null;
  if (tracks.length === 1) return tracks[0];

  const candidates = excludeId ? tracks.filter((t) => t.id !== excludeId) : tracks;
  const pool = candidates.length > 0 ? candidates : tracks;
  const idx = Math.floor(randomFn() * pool.length) % pool.length;
  return pool[idx];
}
