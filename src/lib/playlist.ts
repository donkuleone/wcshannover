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
