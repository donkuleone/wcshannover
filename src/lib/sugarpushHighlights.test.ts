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

  it('caps Near me at 12 events, limits courses to 75 km/max 3 (1 beginner), prioritizes closer courses, and interleaves from index 1', () => {
    const events: WcsEvent[] = [
      // Beginner courses: far-early (excluded >75 km), mid (~40 km), near (~2 km)
      makeEvent({ id: 'kurs-beg-too-far', datum: '2026-12-19', region: 'hamburg', lat: 53.5511, lng: 9.9937, kategorie: 'kurs', titel: 'WCS Beginner Hamburg' }),
      makeEvent({ id: 'kurs-beg-mid', datum: '2026-12-20', region: 'hildesheim', lat: 52.1508, lng: 9.9511, kategorie: 'kurs', titel: 'WCS Anfängerkurs Hildesheim' }),
      makeEvent({ id: 'kurs-beg-near', datum: '2026-12-25', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'kurs', titel: 'WCS Beginner Hannover' }),
      // Higher-level courses: near (~2 km), mid (~40 km), mid2 (~60 km)
      makeEvent({ id: 'kurs-int-mid', datum: '2026-12-21', region: 'celle', lat: 52.6241, lng: 10.0804, kategorie: 'kurs', titel: 'WCS Intermediate Celle' }),
      makeEvent({ id: 'kurs-adv-near', datum: '2026-12-26', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'kurs', titel: 'WCS Advanced Technik Hannover' }),
      makeEvent({ id: 'kurs-adv-braunschweig', datum: '2026-12-22', region: 'braunschweig', lat: 52.2689, lng: 10.5268, kategorie: 'kurs', titel: 'WCS Musicality Braunschweig' }),
      // 10 non-course events (including one at ~150 km which IS allowed)
      makeEvent({ id: 'party-hamburg', datum: '2026-12-27', region: 'hamburg', lat: 53.5511, lng: 9.9937, kategorie: 'party', titel: 'Hamburg Social' }),
      ...Array.from({ length: 10 }, (_, i) =>
        makeEvent({
          id: `party-${i + 1}`,
          datum: `2026-12-${String(19 + i).padStart(2, '0')}`,
          region: 'hannover',
          lat: 52.38,
          lng: 9.73,
          kategorie: 'party',
          titel: `Social ${String(i + 1).padStart(2, '0')}`,
        }),
      ),
    ];

    const buckets = computeSugarPushHighlightBuckets(
      events,
      { lat: 52.3759, lng: 9.732, label: 'Hannover', updatedAt: Date.now() },
      {
        todayIso,
        radiusKm: 200,
        courseRadiusKm: 75,
        nearMeWindowDays: 30,
        minNearMe: 6,
        maxNearMe: 12,
        maxNearMeCourses: 3,
      },
    );

    const courses = buckets.nearMe.filter((e) => e.kategorie === 'kurs');
    expect(buckets.nearMeRadiusKm).toBe(200);
    expect(buckets.nearMe).toHaveLength(12);
    // Kurs > 75 km ausgeschlossen, Party > 75 km (<= 200 km) aber grundsätzlich erlaubt
    expect(buckets.nearMe.some((e) => e.id === 'kurs-beg-too-far')).toBe(false);
    expect(courses.map((e) => e.id)).toEqual(['kurs-beg-near', 'kurs-adv-near', 'kurs-int-mid']);
    // Frühestens auf Platz 2 (Index 1)
    expect(buckets.nearMe[0]?.kategorie).not.toBe('kurs');
    expect(buckets.nearMe[1]?.kategorie).toBe('kurs');
    // Keine zwei Kurse direkt hintereinander
    for (let i = 1; i < buckets.nearMe.length; i += 1) {
      expect(
        buckets.nearMe[i].kategorie === 'kurs' && buckets.nearMe[i - 1].kategorie === 'kurs',
      ).toBe(false);
    }
  });

  it('fills Near me up to minNearMe when fewer events fall in the 30-day window', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: 'soon-1', datum: '2026-12-25', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'party' }),
      makeEvent({ id: 'later-1', datum: '2027-02-10', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'workshop' }),
      makeEvent({ id: 'later-2', datum: '2027-03-01', region: 'hannover', lat: 52.38, lng: 9.73, kategorie: 'festival', wsdc: true }),
    ];

    const buckets = computeSugarPushHighlightBuckets(
      events,
      { lat: 52.3759, lng: 9.732, label: 'Hannover', updatedAt: Date.now() },
      { todayIso, radiusKm: 200, nearMeWindowDays: 30, minNearMe: 6, maxNearMe: 12 },
    );

    expect(buckets.nearMe.map((e) => e.id)).toEqual(['soon-1', 'later-1', 'later-2']);
  });

  it('validates stored user location objects safely', () => {
    expect(isValidStoredUserLocation({ lat: 52.3, lng: 9.7, label: 'Hannover', updatedAt: 123 })).toBe(true);
    expect(isValidStoredUserLocation({ lat: 999, lng: 9.7, updatedAt: 123 })).toBe(false);
    expect(isValidStoredUserLocation({ lat: '52', lng: 9.7, updatedAt: 123 })).toBe(false);
    expect(isValidStoredUserLocation(null)).toBe(false);
  });
});
