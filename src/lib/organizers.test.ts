import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ORGANIZER_FILTER,
  aggregateRegionalOrganizers,
  buildOrganizerSlug,
  filterOrganizers,
  filterOrganizersByCity,
  getOrganizerAnchorHref,
  getOrganizerCityOptions,
} from './organizers.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'ev-1',
    status: 'aktiv',
    datum: '2026-06-12',
    endDatum: '',
    uhrzeit: '19:30',
    titel: 'WCS Kurs Hannover',
    kategorie: 'kurs',
    region: 'hannover',
    regionLabel: 'Hannover · 0 km',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Tanzsaal Mitte',
    veranstalter: 'TSC in Hannover e.V.',
    preis: '32,50 €/Monat',
    quelle: 'https://example.org/quelle',
    beschreibung: 'Regelmäßiger WCS-Kurs.',
    hinzugefuegt_am: '2026-01-01',
    wsdc: false,
    pro: false,
    website: 'https://example.org',
    anmeldung: '',
    wiederholung: 'Dienstags',
    lat: 52.3759,
    lng: 9.732,
    ...overrides,
  };
}

describe('buildOrganizerSlug & getOrganizerAnchorHref', () => {
  it('erzeugt stabile Slugs inkl. Umlaut-Umschrift', () => {
    expect(buildOrganizerSlug('ADTV Tanzschule Stüwe-Weissenberg')).toBe(
      'adtv-tanzschule-stuewe-weissenberg',
    );
    expect(buildOrganizerSlug('Hannover 96 – Abteilung Tanzen')).toBe(
      'hannover-96-abteilung-tanzen',
    );
    expect(getOrganizerAnchorHref('TSC in Hannover e.V.')).toBe(
      '/veranstalter/#org-tsc-in-hannover-e-v',
    );
    expect(getOrganizerAnchorHref('')).toBe('/veranstalter/');
  });
});

describe('aggregateRegionalOrganizers', () => {
  it('aggregiert regionale Veranstalter, dedupliziert Mitgliedschafts-Infos & Quellen und ignoriert WSDC/Überregional', () => {
    const events: WcsEvent[] = [
      makeEvent({
        id: 'k1',
        veranstalter: 'TanzCentrum Kressler',
        region: 'garbsen',
        regionLabel: 'Garbsen · ~15 km',
        distanceKm: 15,
        preis: 'ab 59 €/Monat',
        mitgliedschaft: 'Paartanz-Abo: 59 €/Monat (12 Mon.)',
        mitgliedschaftQuelle:
          'https://kressler.de/preise | https://kressler.de/agb',
        website: 'https://kressler.de',
      }),
      makeEvent({
        id: 'k2',
        veranstalter: 'TanzCentrum Kressler',
        region: 'neustadt',
        regionLabel: 'Neustadt · ~28 km',
        distanceKm: 28,
        preis: 'ab 59 €/Monat',
        mitgliedschaft: 'Paartanz-Abo: 59 €/Monat (12 Mon.)',
        mitgliedschaftQuelle: 'https://kressler.de/preise',
        website: 'https://kressler.de',
      }),
      makeEvent({
        id: 'p1',
        veranstalter: 'Dance Dates',
        kategorie: 'party',
        region: 'hannover',
        regionLabel: 'Hannover · 0 km',
        distanceKm: 0,
        preis: '12 € Abendkasse',
        wiederholung: '',
        website: 'https://dancedates.de',
      }),
      makeEvent({
        id: 'wsdc-1',
        veranstalter: 'German Open Team',
        wsdc: true,
        distanceKm: 320,
      }),
      makeEvent({
        id: 'overregional-pro',
        veranstalter: 'München Pro Studio',
        pro: true,
        distanceKm: 500,
      }),
    ];

    const organizers = aggregateRegionalOrganizers(events);
    expect(organizers).toHaveLength(2);

    // Anbieter mit Mitgliedschafts-Infos kommt im Standard-Sort zuerst
    expect(organizers[0].name).toBe('TanzCentrum Kressler');
    expect(organizers[0].eventCount).toBe(2);
    expect(organizers[0].regions).toEqual(['Garbsen', 'Neustadt a. Rbge.']);
    expect(organizers[0].minDistanceKm).toBe(15);
    expect(organizers[0].hasMembershipInfo).toBe(true);
    expect(organizers[0].mitgliedschaft).toBe('Paartanz-Abo: 59 €/Monat (12 Mon.)');
    expect(organizers[0].membershipSources).toHaveLength(2);
    expect(organizers[0].priceHints).toEqual(['ab 59 €/Monat']);
    expect(organizers[0].eventsUrl).toBe(
      '/?city=all&club=TanzCentrum%20Kressler#veranstaltungen',
    );

    expect(organizers[1].name).toBe('Dance Dates');
    expect(organizers[1].hasMembershipInfo).toBe(false);
    expect(organizers[1].partyCount).toBe(1);
    expect(organizers[1].kursCount).toBe(0);
  });

  it('filtert nach Mitgliedschaft, Kategorie, Umkreis und Suchtext sowie sortiert korrekt', () => {
    const organizers = aggregateRegionalOrganizers([
      makeEvent({
        id: '1',
        veranstalter: 'TSC in Hannover e.V.',
        distanceKm: 0,
        kategorie: 'kurs',
        mitgliedschaft: '32,50 €/Monat',
      }),
      makeEvent({
        id: '2',
        veranstalter: 'Tanzschule Bodscheller',
        region: 'hildesheim',
        regionLabel: 'Hildesheim · ~30 km',
        distanceKm: 30,
        kategorie: 'party',
      }),
      makeEvent({
        id: '3',
        veranstalter: 'Tanzschule Bremen',
        region: 'bremen',
        regionLabel: 'Bremen · ~100 km',
        distanceKm: 100,
        kategorie: 'workshop',
      }),
    ]);

    expect(
      filterOrganizers(organizers, { ...DEFAULT_ORGANIZER_FILTER, scope: 'membership' }).map(
        (o) => o.name,
      ),
    ).toEqual(['TSC in Hannover e.V.']);

    expect(
      filterOrganizers(organizers, { ...DEFAULT_ORGANIZER_FILTER, maxRadius: 40 }).map(
        (o) => o.name,
      ),
    ).toEqual(['TSC in Hannover e.V.', 'Tanzschule Bodscheller']);

    expect(
      filterOrganizers(organizers, { ...DEFAULT_ORGANIZER_FILTER, search: 'hildesheim' }).map(
        (o) => o.name,
      ),
    ).toEqual(['Tanzschule Bodscheller']);

    expect(
      filterOrganizers(organizers, { ...DEFAULT_ORGANIZER_FILTER, sortBy: 'name' }).map(
        (o) => o.name,
      ),
    ).toEqual(['Tanzschule Bodscheller', 'Tanzschule Bremen', 'TSC in Hannover e.V.']);

    expect(getOrganizerCityOptions(organizers)).toEqual([
      { label: 'Hannover', count: 1, minDistanceKm: 0 },
      { label: 'Hildesheim', count: 1, minDistanceKm: 30 },
      { label: 'Bremen', count: 1, minDistanceKm: 100 },
    ]);
    expect(filterOrganizersByCity(organizers, 'all')).toHaveLength(3);
    expect(filterOrganizersByCity(organizers, 'Hannover').map((o) => o.name)).toEqual([
      'TSC in Hannover e.V.',
    ]);
  });
});
