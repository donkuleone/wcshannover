import { describe, expect, it } from 'vitest';
import type { WcsEvent } from './types.ts';
import {
  computeSugarPushHighlightBuckets,
  findNearestCityLabel,
  isValidStoredUserLocation,
} from './sugarpushHighlights.ts';

function makeEvent(overrides: Partial<WcsEvent>): WcsEvent {
  return {
    status: 'aktiv',
    id: overrides.id ?? 'ev-1',
    datum: overrides.datum ?? '2027-01-15',
    endDatum: overrides.endDatum ?? '',
    uhrzeit: '',
    titel: overrides.titel ?? 'Test Event',
    kategorie: overrides.kategorie ?? 'festival',
    region: overrides.region ?? 'berlin',
    regionLabel: overrides.regionLabel ?? 'Berlin',
    distanceKm: null,
    countryCode: overrides.countryCode ?? 'DE',
    ort: overrides.ort ?? 'Berlin',
    veranstalter: '',
    preis: '',
    quelle: '',
    beschreibung: '',
    hinzugefuegt_am: '',
    wsdc: overrides.wsdc ?? false,
    pro: overrides.pro ?? false,
    inklParty: '',
    parentId: '',
    mitgliedschaft: '',
    mitgliedschaftQuelle: '',
    website: '',
    anmeldung: '',
    wiederholung: '',
    lat: overrides.lat ?? null,
    lng: overrides.lng ?? null,
  };
}

describe('sugarpushHighlights', () => {
  const todayIso = '2026-12-18';

  it('splits European WSDC, Global WSDC, and non-WSDC Pro events cleanly', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'eu-soon', datum: '2027-01-10', countryCode: 'FR', wsdc: true, titel: 'Paris Open' }),
      makeEvent({ id: 'eu-late', datum: '2027-08-20', countryCode: 'DE', wsdc: true, titel: 'German Open' }),
      makeEvent({ id: 'us-soon', datum: '2027-01-12', countryCode: 'US', wsdc: true, titel: 'US Open' }),
      makeEvent({ id: 'pro-1', datum: '2027-01-20', countryCode: 'DE', wsdc: false, pro: true, titel: 'Pro Intensive' }),
      makeEvent({ id: 'local-1', datum: '2027-01-05', countryCode: 'DE', region: 'hannover', wsdc: false, pro: false, kategorie: 'party', lat: 52.3759, lng: 9.732, titel: 'Hannover Social' }),
      makeEvent({ id: 'past-1', datum: '2026-11-01', countryCode: 'AT', wsdc: true, titel: 'Past Event' }),
    ];

    const buckets = computeSugarPushHighlightBuckets(events, null, {
      todayIso,
      windowDays: 90,
      minCurated: 1,
    });

    expect(buckets.wsdcEu.map((e) => e.id)).toEqual(['eu-soon']);
    expect(buckets.wsdcGlobal.map((e) => e.id)).toEqual(['us-soon']);
    expect(buckets.pro.map((e) => e.id)).toEqual(['pro-1']);
    expect(buckets.nearMe).toEqual([]);
  });

  it('falls back to minCurated when fewer events fall in the 90-day window', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'eu-1', datum: '2027-01-10', countryCode: 'FR', wsdc: true }),
      makeEvent({ id: 'eu-2', datum: '2027-06-10', countryCode: 'NL', wsdc: true }),
    ];

    const buckets = computeSugarPushHighlightBuckets(events, null, {
      todayIso,
      windowDays: 90,
      minCurated: 2,
    });

    expect(buckets.wsdcEu.map((e) => e.id)).toEqual(['eu-1', 'eu-2']);
  });

  it('computes nearby events and distanceKm when userLocation is provided', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'munich-party', datum: '2027-01-02', region: 'muenchen', regionLabel: 'München', lat: 48.1351, lng: 11.582, kategorie: 'party' }),
      makeEvent({ id: 'hamburg-party', datum: '2027-01-03', region: 'hamburg', regionLabel: 'Hamburg', lat: 53.5511, lng: 9.9937, kategorie: 'party' }),
    ];

    const buckets = computeSugarPushHighlightBuckets(
      events,
      { lat: 48.14, lng: 11.58, label: 'München', updatedAt: Date.now() },
      { todayIso, radiusKm: 200 },
    );

    expect(buckets.nearMe.map((e) => e.id)).toEqual(['munich-party']);
    expect(buckets.nearMe[0]?.distanceKm).toBeLessThan(10);
  });

  it('finds nearest known city label within maxKm and omits label when too far', () => {
    expect(findNearestCityLabel([52.3759, 9.732], [])).toBe('Hannover');
    expect(findNearestCityLabel([0, 0], [])).toBeUndefined();
  });

  it('curates max 12 nearby events with beginner course first and Pro/WSDC second', () => {
    const events: WcsEvent[] = [
      // 4 courses (including 1 beginner course later in the month)
      makeEvent({ id: 'kurs-adv-1', datum: '2027-01-02', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'kurs', titel: 'WCS Advanced Technik' }),
      makeEvent({ id: 'kurs-adv-2', datum: '2027-01-03', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'kurs', titel: 'WCS Intermediate' }),
      makeEvent({ id: 'kurs-adv-3', datum: '2027-01-04', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'kurs', titel: 'WCS Musicality' }),
      makeEvent({ id: 'kurs-beg', datum: '2027-01-12', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'kurs', titel: 'WCS Anfängerkurs Neustart' }),
      // 4 parties
      makeEvent({ id: 'party-1', datum: '2027-01-01', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'party', titel: 'Friday Social 1' }),
      makeEvent({ id: 'party-2', datum: '2027-01-08', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'party', titel: 'Friday Social 2' }),
      makeEvent({ id: 'party-3', datum: '2027-01-15', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'party', titel: 'Friday Social 3' }),
      makeEvent({ id: 'party-4', datum: '2027-01-22', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'party', titel: 'Friday Social 4' }),
      // 3 workshops
      makeEvent({ id: 'ws-1', datum: '2027-01-09', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'workshop', titel: 'Local Workshop 1' }),
      makeEvent({ id: 'ws-2', datum: '2027-01-16', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'workshop', titel: 'Local Workshop 2' }),
      makeEvent({ id: 'ws-3', datum: '2027-01-23', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'workshop', titel: 'Local Workshop 3' }),
      // 2 prominent events (Pro + WSDC)
      makeEvent({ id: 'pro-1', datum: '2027-01-19', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'workshop', pro: true, titel: 'Pro Intensive' }),
      makeEvent({ id: 'wsdc-1', datum: '2027-02-05', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'festival', wsdc: true, titel: 'Hannover Open' }),
    ];

    const buckets = computeSugarPushHighlightBuckets(
      events,
      { lat: 52.3759, lng: 9.732, label: 'Hannover', updatedAt: Date.now() },
      { todayIso, radiusKm: 100, fallbackRadiusKm: 200, minNearMe: 6, maxNearMe: 12 },
    );

    expect(buckets.nearMeRadiusKm).toBe(100);
    expect(buckets.nearMeTotalCount).toBe(13);
    expect(buckets.nearMe).toHaveLength(12);
    expect(buckets.nearMe[0]?.id).toBe('kurs-beg');
    expect(buckets.nearMe[1]?.id).toBe('wsdc-1');
  });

  it('widens radius from 100 km to 200 km when fewer than minNearMe events exist', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'near-1', datum: '2027-01-05', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'party' }),
      makeEvent({ id: 'mid-1', datum: '2027-01-10', region: 'hamburg', lat: 53.5511, lng: 9.9937, kategorie: 'party' }),
    ];

    const buckets = computeSugarPushHighlightBuckets(
      events,
      { lat: 52.3759, lng: 9.732, label: 'Hannover', updatedAt: Date.now() },
      { todayIso, radiusKm: 100, fallbackRadiusKm: 200, minNearMe: 6, maxNearMe: 12 },
    );

    expect(buckets.nearMeRadiusKm).toBe(200);
    expect(buckets.nearMeTotalCount).toBe(2);
    expect(buckets.nearMe.map((e) => e.id)).toEqual(['near-1', 'mid-1']);
  });

  it('validates stored user location objects safely', () => {
    expect(isValidStoredUserLocation({ lat: 52.3, lng: 9.7, label: 'Hannover', updatedAt: 123 })).toBe(true);
    expect(isValidStoredUserLocation({ lat: 999, lng: 9.7, updatedAt: 123 })).toBe(false);
    expect(isValidStoredUserLocation({ lat: '52', lng: 9.7, updatedAt: 123 })).toBe(false);
    expect(isValidStoredUserLocation(null)).toBe(false);
  });
});
