import { describe, expect, it } from 'vitest';
import { pickRandomTrack, type PlaylistTrack } from './playlist.ts';

const TRACKS: PlaylistTrack[] = [
  { id: 't1', title: 'Song 1', artist: 'Artist 1' },
  { id: 't2', title: 'Song 2', artist: 'Artist 2' },
  { id: 't3', title: 'Song 3', artist: 'Artist 3' },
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
