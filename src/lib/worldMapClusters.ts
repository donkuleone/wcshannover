import type { WcsEvent } from './types.ts';

export type WorldEventType = 'wsdc' | 'pro' | 'social' | 'workshop' | 'course';

export const ALL_WORLD_EVENT_TYPES: readonly WorldEventType[] = ['wsdc', 'pro', 'social', 'workshop', 'course'];

export interface WorldMapGeoItem {
  ev: WcsEvent & { lat: number; lng: number };
  type: WorldEventType;
}

export interface LocationCluster {
  key: string;
  lat: number;
  lng: number;
  events: WorldMapGeoItem[];
  dominantType: WorldEventType;
}

/**
 * Groups events sharing the same or nearly identical coordinates (~100 m grid at 3 decimal places)
 * so zoomed-in map views do not silently stack pins on top of each other.
 * Events within each group are sorted chronologically by `datum` ascending.
 */
export function buildLocationClusters(
  items: readonly WorldMapGeoItem[],
  precisionDecimals = 3,
): LocationCluster[] {
  const factor = 10 ** precisionDecimals;
  const buckets = new Map<
    string,
    {
      sumLat: number;
      sumLng: number;
      events: WorldMapGeoItem[];
      counts: Record<WorldEventType, number>;
    }
  >();

  for (const item of items) {
    const rLat = Math.round(item.ev.lat * factor);
    const rLng = Math.round(item.ev.lng * factor);
    const key = `loc:${rLat}:${rLng}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        sumLat: 0,
        sumLng: 0,
        events: [],
        counts: { wsdc: 0, pro: 0, social: 0, workshop: 0, course: 0 },
      };
      buckets.set(key, bucket);
    }
    bucket.sumLat += item.ev.lat;
    bucket.sumLng += item.ev.lng;
    bucket.events.push(item);
    bucket.counts[item.type] += 1;
  }

  const clusters: LocationCluster[] = [];
  for (const [key, bucket] of buckets.entries()) {
    const count = bucket.events.length;
    const sorted = [...bucket.events].sort((a, b) => {
      const dateCmp = (a.ev.datum ?? '').localeCompare(b.ev.datum ?? '');
      if (dateCmp !== 0) return dateCmp;
      return (a.ev.titel ?? '').localeCompare(b.ev.titel ?? '');
    });
    let dominantType: WorldEventType = 'wsdc';
    let best = -1;
    for (const candidate of ALL_WORLD_EVENT_TYPES) {
      if (bucket.counts[candidate] > best) {
        best = bucket.counts[candidate];
        dominantType = candidate;
      }
    }
    clusters.push({
      key,
      lat: bucket.sumLat / count,
      lng: bucket.sumLng / count,
      events: sorted,
      dominantType,
    });
  }
  return clusters;
}
