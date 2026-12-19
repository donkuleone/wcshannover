import { describe, expect, it } from 'vitest';
import {
  SHEET_EVENT_HEADERS,
  chunkArray,
  isEventVisibleInExport,
  mapEventToSheetRow,
  normalizeExportEvent,
  sortExportEvents,
} from './d1Mirror.ts';
import type { D1ApiEvent } from './d1.ts';

function makeEvent(overrides: Partial<D1ApiEvent> = {}): D1ApiEvent {
  return {
    id: 'ev-test-1',
    status: 'aktiv',
    datum: '2026-12-20',
    endDatum: '',
    uhrzeit: '20:00 Uhr',
    titel: 'Hannover Social',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Hannover',
    veranstalter: 'WCS Hannover',
    preis: '10 €',
    quelle: 'https://example.com/quelle',
    beschreibung: 'Testbeschreibung',
    hinzugefuegt_am: '2026-12-01',
    wsdc: false,
    pro: false,
    inklParty: '',
    parentId: '',
    mitgliedschaft: '',
    mitgliedschaftQuelle: '',
    hotelUrl: '',
    trainer: '',
    ticketStatus: '',
    videoUrl: '',
    anmeldungModus: '',
    locationDetails: '',
    highlight: '',
    website: 'https://example.com',
    anmeldung: '',
    wiederholung: '',
    lat: 52.3759,
    lng: 9.732,
    coordSource: 'nominatim',
    ...overrides,
  };
}

describe('d1Mirror', () => {
  it('wendet die Sichtbarkeitsregeln für Export-Events korrekt an', () => {
    const today = '2026-12-19';
    expect(isEventVisibleInExport(makeEvent({ status: 'aktiv', datum: '2026-12-19' }), today)).toBe(true);
    expect(isEventVisibleInExport(makeEvent({ status: 'manuell', datum: '2026-12-25' }), today)).toBe(true);
    expect(isEventVisibleInExport(makeEvent({ status: 'archiv', datum: '2026-12-25' }), today)).toBe(false);
    expect(isEventVisibleInExport(makeEvent({ status: 'prüfen', datum: '2026-12-25' }), today)).toBe(false);
    expect(isEventVisibleInExport(makeEvent({ status: 'aktiv', datum: '2026-12-18' }), today)).toBe(false);
    expect(isEventVisibleInExport(makeEvent({ status: 'aktiv', datum: '2026-12-18', endDatum: '2026-12-20' }), today)).toBe(true);
    expect(isEventVisibleInExport(makeEvent({ status: 'aktiv', datum: '2026-01-01', wiederholung: 'Dienstags' }), today)).toBe(true);
    expect(isEventVisibleInExport(makeEvent({ status: 'aktiv', datum: '2026-01-01', endDatum: '2026-12-18', wiederholung: 'Dienstags' }), today)).toBe(false);
  });

  it('sortiert datierte Termine vor laufenden Wiederholungen/undatierten Angeboten', () => {
    const today = '2026-12-19';
    const sorted = sortExportEvents(
      [
        makeEvent({ id: 'undated', datum: '', titel: 'Alpha Kurs' }),
        makeEvent({ id: 'running', datum: '2026-09-01', wiederholung: 'Mittwochs', titel: 'Beta Club' }),
        makeEvent({ id: 'future2', datum: '2026-12-22', titel: 'Zeta Party' }),
        makeEvent({ id: 'future1', datum: '2026-12-20', titel: 'Gamma Party' }),
        makeEvent({ id: 'futureRec', datum: '2027-01-12', wiederholung: 'Dienstags', titel: 'Neuer Kurs' }),
      ],
      today,
    );
    expect(sorted.map((e) => e.id)).toEqual(['future1', 'future2', 'futureRec', 'undated', 'running']);
  });

  it('erzeugt genau 34 Spalten A–AH passend zu Code.gs und hält wsdc vor pro', () => {
    expect(SHEET_EVENT_HEADERS).toHaveLength(34);
    const row = mapEventToSheetRow(
      makeEvent({
        wsdc: true,
        pro: true,
        inklParty: 'teilnehmer',
        trainer: 'Pro A, Pro B',
        highlight: 'Live-Musik am Samstag',
        countryCode: 'de',
      }),
    );
    expect(row).toHaveLength(34);
    expect(row[0]).toBe('aktiv'); // status
    expect(row[13]).toBe('ev-test-1'); // id
    expect(row[15]).toBe('ja'); // wsdc
    expect(row[18]).toBe('DE'); // land
    expect(row[22]).toBe(''); // pro bleibt leer bei wsdc=ja
    expect(row[23]).toBe('teilnehmer'); // inkl_party
    expect(row[28]).toBe('Pro A, Pro B'); // trainer
    expect(row[33]).toBe('Live-Musik am Samstag'); // highlight
  });

  it('setzt pro = ja für Non-WSDC Pro-Events und lässt leere optionale Felder aus Export-JSON weg', () => {
    const row = mapEventToSheetRow(makeEvent({ wsdc: false, pro: true }));
    expect(row[15]).toBe('');
    expect(row[22]).toBe('ja');

    const exported = normalizeExportEvent(makeEvent({ wsdc: true, pro: true, trainer: 'Max Mustermann' }));
    expect(exported.wsdc).toBe(true);
    expect(exported.pro).toBe(false);
    expect(exported.trainer).toBe('Max Mustermann');
    expect('hotelUrl' in exported).toBe(false);
  });

  it('teilt Zeilen sauber in Chunks auf', () => {
    expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunkArray([], 100)).toEqual([]);
  });
});
