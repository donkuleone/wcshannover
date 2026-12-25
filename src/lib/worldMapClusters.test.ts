import { describe, expect, it } from 'vitest';
import { buildLocationClusters, type WorldMapGeoItem } from './worldMapClusters.ts';
import type { WcsEvent } from './types.ts';

function makeItem(
  id: string,
  lat: number,
  lng: number,
  datum: string,
  type: WorldMapGeoItem['type'] = 'social',
  titel = id,
): WorldMapGeoItem {
  const ev = {
    id,
    datum,
    titel,
    kategorie: type === 'workshop' ? 'workshop' : 'party',
    region: 'winterthur',
    ort: 'Archbar',
    lat,
    lng,
  } as WcsEvent & { lat: number; lng: number };
  return { ev, type };
}

describe('buildLocationClusters', () => {
  it('groups events at exact and nearly identical coordinates into one sorted cluster', () => {
    const items: WorldMapGeoItem[] = [
      makeItem('late', 47.498533, 8.72352, '2026-06-20', 'social', 'Late Party'),
      makeItem('early', 47.4988, 8.7237, '2026-05-01', 'social', 'Early Party'),
      makeItem('ws', 47.498533, 8.72352, '2026-05-15', 'workshop', 'Workshop'),
      makeItem('other', 47.504009, 8.766331, '2026-05-10', 'social', 'Hegi Swing'),
    ];

    const clusters = buildLocationClusters(items);
    expect(clusters).toHaveLength(2);

    const archbar = clusters.find((c) => c.events.length === 3);
    expect(archbar).toBeDefined();
    expect(archbar?.dominantType).toBe('social');
    expect(archbar?.events.map((e) => e.ev.id)).toEqual(['early', 'ws', 'late']);

    const hegi = clusters.find((c) => c.events.length === 1);
    expect(hegi?.events[0].ev.id).toBe('other');
  });

  it('picks dominantType using deterministic priority on ties', () => {
    const items: WorldMapGeoItem[] = [
      makeItem('a', 52.37, 9.73, '2026-05-01', 'social'),
      makeItem('b', 52.37, 9.73, '2026-05-02', 'wsdc'),
    ];
    const [cluster] = buildLocationClusters(items);
    expect(cluster.dominantType).toBe('wsdc');
  });

  it('returns an empty array for empty input', () => {
    expect(buildLocationClusters([])).toEqual([]);
  });
});
