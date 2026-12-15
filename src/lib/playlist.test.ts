import { describe, expect, it } from 'vitest';
import {
  buildSpotifyPlaylistTrackUrl,
  extractVerifiedPlaylistTracks,
  pickRandomTrack,
  type PlaylistPayload,
  type PlaylistTrack,
} from './playlist.ts';

const TRACKS: PlaylistTrack[] = [
  { id: 't1', title: 'Song 1', artist: 'Artist 1', previewUrl: 'https://p.scdn.co/mp3-preview/1' },
  { id: 't2', title: 'Song 2', artist: 'Artist 2', previewUrl: 'https://p.scdn.co/mp3-preview/2' },
  { id: 't3', title: 'Song 3', artist: 'Artist 3', previewUrl: 'https://p.scdn.co/mp3-preview/3' },
];

describe('pickRandomTrack', () => {
  it('returns null for empty playlist', () => {
    expect(pickRandomTrack([])).toBeNull();
  });

  it('returns the only track when playlist has 1 entry', () => {
    expect(pickRandomTrack([TRACKS[0]], 't1')).toEqual(TRACKS[0]);
  });

  it('avoids repeating the excluded track when other tracks exist', () => {
    for (let i = 0; i < 20; i += 1) {
      const picked = pickRandomTrack(TRACKS, 't2');
      expect(picked).not.toBeNull();
      expect(picked?.id).not.toBe('t2');
    }
  });
});

describe('extractVerifiedPlaylistTracks', () => {
  const playlistId = '2zIRu8PJjS73QEYPZwy9LO';

  it('returns only valid playable tracks when playlistId matches', () => {
    const payload: PlaylistPayload = {
      schemaVersion: 1,
      playlistId,
      generatedAt: '2026-12-15T00:00:00.000Z',
      count: 4,
      tracks: [
        TRACKS[0],
        { id: 'bad/id', title: 'Broken', artist: 'A', previewUrl: 'https://p.scdn.co/x' },
        { id: 't4', title: 'No Preview', artist: 'B' },
        { id: 't5', title: 'Insecure Preview', artist: 'C', previewUrl: 'http://example.com/a.mp3' },
      ],
    };
    expect(extractVerifiedPlaylistTracks(payload, playlistId)).toEqual([TRACKS[0]]);
  });

  it('rejects tracks when playlistId does not match expected community playlist', () => {
    const payload: PlaylistPayload = {
      schemaVersion: 1,
      playlistId: 'otherPlaylist123',
      generatedAt: '2026-12-15T00:00:00.000Z',
      count: 3,
      tracks: TRACKS,
    };
    expect(extractVerifiedPlaylistTracks(payload, playlistId)).toEqual([]);
  });
});

describe('buildSpotifyPlaylistTrackUrl', () => {
  it('builds a Spotify track URL with unencoded playlist context', () => {
    const url = buildSpotifyPlaylistTrackUrl(
      '4ejhL8oAjkUIN5w3lTYXaI',
      '2zIRu8PJjS73QEYPZwy9LO',
    );
    expect(url).toBe(
      'https://open.spotify.com/track/4ejhL8oAjkUIN5w3lTYXaI?context=spotify:playlist:2zIRu8PJjS73QEYPZwy9LO',
    );
    expect(url).not.toContain('%3A');
  });

  it('falls back to playlist URL for invalid track IDs', () => {
    expect(
      buildSpotifyPlaylistTrackUrl('', '2zIRu8PJjS73QEYPZwy9LO', 'https://open.spotify.com/playlist/fallback'),
    ).toBe('https://open.spotify.com/playlist/fallback');
  });
});
