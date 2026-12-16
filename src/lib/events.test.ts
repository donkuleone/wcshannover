import { describe, expect, it } from 'vitest';
import {
  buildEventsJsonLd,
  extractShortTime,
  formatEventDateDisplay,
  getEventLinks,
  getRegistrationLinkLabel,
  isOrganizerInLocation,
  normalizeCategory,
  normalizeIsoDate,
  parseEventEndDate,
  parseInklParty,
  parseMembershipSources,
  parseRowsToEvents,
  parseWsdcFlag,
} from './events.ts';

const HEADER = [
  'status',
  'datum',
  'enddatum',
  'uhrzeit',
  'titel',
  'kategorie',
  'region',
  'regionLabel',
  'ort',
  'veranstalter',
  'preis',
  'quelle',
  'beschreibung',
  'id',
  'hinzugefuegt_am',
  'wsdc',
  'website',
  'anmeldung',
  'land',
  'lat',
  'lng',
  'wiederholung',
];

describe('event parser and helpers', () => {
  it('normalizes ISO, German, and GViz dates', () => {
    expect(normalizeIsoDate('2026-12-16')).toBe('2026-12-16');
    expect(normalizeIsoDate('16.12.2026')).toBe('2026-12-16');
    expect(normalizeIsoDate('Date(2026, 11, 16)')).toBe('2026-12-16');
    expect(normalizeIsoDate('')).toBe('');
  });

  it('parses multi-day end dates from schedule fallback across year boundaries', () => {
    expect(parseEventEndDate('2026-12-10', 'Do 10.12. – So 13.12.')).toBe('2026-12-13');
    expect(parseEventEndDate('2026-12-30', '30.12. – 02.01.')).toBe('2027-01-02');
  });

  it('formats single-day, multi-day, and ongoing event dates cleanly', () => {
    expect(formatEventDateDisplay({ datum: '', endDatum: '' })).toBe('Laufend / regelmäßig');
    expect(formatEventDateDisplay({ datum: '2026-12-16', endDatum: '' })).toBe('Mi. 16.12.2026');
    expect(formatEventDateDisplay({ datum: '2026-12-10', endDatum: '2026-12-14' })).toBe(
      'Do. 10.12. – Mo. 14.12.2026',
    );
  });

  it('extracts concise HH:MM start times for calendar chips', () => {
    expect(extractShortTime('18:00 – 19:15 Uhr')).toBe('18:00');
    expect(extractShortTime('ab 9:30 Uhr')).toBe('09:30');
    expect(extractShortTime('19.–22.12.2026')).toBe('');
    expect(extractShortTime('')).toBe('');
  });

  it('normalizes categories and WSDC flags tolerantly', () => {
    expect(normalizeCategory('weekender')).toBe('festival');
    expect(normalizeCategory('WSDC')).toBe('festival');
    expect(normalizeCategory('party')).toBe('party');
    expect(normalizeCategory('unbekannt')).toBe('sonstiges');
    expect(parseWsdcFlag('ja')).toBe(true);
    expect(parseWsdcFlag('WSDC')).toBe(true);
    expect(parseWsdcFlag('')).toBe(false);
  });

  it('deduplicates links in fixed hierarchy (anmeldung vs website vs quelle)', () => {
    const links = getEventLinks({
      website: 'https://example.com/event/',
      anmeldung: 'https://example.com/event',
      quelle: 'https://source.example.com/list',
    });
    expect(links.website).toBe('https://example.com/event/');
    expect(links.anmeldung).toBe('');
    expect(links.quelle).toBe('https://source.example.com/list');
    expect(links.infoUrl).toBe('https://example.com/event/');
  });

  it('enforces strict visibility rules, Phase-3 optional columns, and sorting', () => {
    const rows = [
      HEADER,
      // Past active event -> excluded
      ['aktiv', '2026-12-10', '', '19:00', 'Vergangene Party', 'party', 'hannover', '', '', '', '', '', '', 'past-1', '', '', '', '', '', '', '', ''],
      // Non-active status -> excluded
      ['prüfen', '2026-12-20', '', '19:00', 'Ungeprüfte Party', 'party', 'hannover', '', '', '', '', '', '', 'draft-1', '', '', '', '', '', '', '', ''],
      // Ongoing course without date -> included after dated events
      ['aktiv', '', '', 'dienstags 19:30', 'WCS Kurs Dienstags', 'kurs', 'hannover', 'Hannover · 0 km', 'Hannover', 'Verein', '', '', '', 'ongoing-1', '', '', '', '', 'DE', '52.38', '9.74', 'dienstags'],
      // Active multi-day WSDC event ending today -> included
      ['aktiv', '2026-12-10', '2026-12-14', '', 'Santa Swing', 'festival', 'krakow', 'Kraków (PL) · ~820 km', 'Kraków', 'Santa Swing', '', 'https://worldsdc.com', '', 'wsdc-1', '', 'ja', 'https://santaswing.pl', '', 'PL', '', '', ''],
      // Active upcoming regional party -> included after 2026-12-10
      ['aktiv', '2026-12-18', '', '20:00', 'Weihnachts-Social', 'party', 'hannover', 'Hannover · 0 km', 'Hannover', 'WCS Hannover', '10 €', '', '', 'party-1', '', '', 'https://wcs-hannover.de', '', '', '', '', ''],
    ];

    const events = parseRowsToEvents(rows, { todayIso: '2026-12-14' });
    expect(events.map((e) => e.id)).toEqual(['wsdc-1', 'party-1', 'ongoing-1']);
    expect(events[0].wsdc).toBe(true);
    expect(events[0].countryCode).toBe('PL');
    expect(events[2].lat).toBe(52.38);
    expect(events[2].lng).toBe(9.74);
    expect(events[2].coordSource).toBe('sheet');
    expect(events[2].wiederholung).toBe('dienstags');

    const jsonLd = buildEventsJsonLd(events);
    expect(jsonLd['@type']).toBe('ItemList');
    // Nur regionale datierte Events im JSON-LD (WSDC-Events wie Santa Swing ausgeschlossen)
    expect(jsonLd.itemListElement).toHaveLength(1);
    expect((jsonLd.itemListElement[0].item as Record<string, unknown>).name).toBe(
      'Weihnachts-Social',
    );
  });

  it('accepts German decimal commas and safely rejects malformed multi-dot coordinates', () => {
    const rows = [
      HEADER,
      ['aktiv', '2026-12-20', '', '19:00', 'Komma-Event', 'party', 'hannover', '', '', '', '', '', '', 'c-1', '', '', '', '', 'DE', '52,375900', '9,732000', ''],
      ['aktiv', '2026-12-21', '', '19:00', 'Kaputte-Coords', 'party', 'hannover', '', '', '', '', '', '', 'c-2', '', '', '', '', 'DE', '52.504.725', '9.458.315', ''],
    ];

    const events = parseRowsToEvents(rows, { todayIso: '2026-12-14' });
    expect(events[0].lat).toBe(52.3759);
    expect(events[0].lng).toBe(9.732);
    expect(events[0].coordSource).toBe('sheet');
    expect(events[1].lat).toBeNull();
    expect(events[1].lng).toBeNull();
  });

  it('detects when organizer name is already included in location text', () => {
    expect(
      isOrganizerInLocation(
        'TanzCentrum Kressler',
        'TanzCentrum Kressler, Havelser Straße 3, 30823 Garbsen',
      ),
    ).toBe(true);
    expect(
      isOrganizerInLocation('SPOKUSA e.V. Hannover', 'Lilienthalstraße 2, 30179 Hannover'),
    ).toBe(false);
    expect(isOrganizerInLocation('', 'Hannover')).toBe(false);
  });

  it('parses optional column W (pro) and prioritizes wsdc over pro', () => {
    const rows = [
      [...HEADER, 'pro'],
      ['aktiv', '2027-04-17', '2027-04-18', '', 'Dance Dates Hannover', 'workshop', 'hannover', 'Hannover · 0 km', 'Hannover', 'Dance Dates', '', '', '', 'pro-reg', '', '', '', '', 'DE', '', '', '', 'ja'],
      ['aktiv', '2027-05-01', '2027-05-03', '', 'WSDC Event mit versehentlichem pro', 'festival', 'berlin', 'Berlin · ~285 km', 'Berlin', 'WSDC', '', '', '', 'wsdc-both', '', 'ja', '', '', 'DE', '', '', '', 'ja'],
    ];

    const events = parseRowsToEvents(rows, { todayIso: '2026-12-14' });
    expect(events).toHaveLength(2);
    expect(events[0].id).toBe('pro-reg');
    expect(events[0].pro).toBe(true);
    expect(events[0].wsdc).toBe(false);
    expect(events[1].id).toBe('wsdc-both');
    expect(events[1].wsdc).toBe(true);
    expect(events[1].pro).toBe(false);
  });

  it('drops implausible shifted sheet coordinates that do not match the event city', () => {
    const rows = [
      HEADER,
      ['aktiv', '2027-02-09', '2027-02-14', '', 'Euro Dance Festival', 'festival', 'rust', 'Rust · ~565 km', 'Rust (Europa-Park)', 'EDF', '', '', '', 'edf-shifted', '', 'ja', '', '', 'DE', '52.249799', '10.530656', ''],
      ['aktiv', '2027-02-09', '2027-02-14', '', 'Euro Dance Festival OK', 'festival', 'rust', 'Rust · ~565 km', 'Rust (Europa-Park)', 'EDF', '', '', '', 'edf-ok', '', 'ja', '', '', 'DE', '48.266000', '7.722000', ''],
    ];

    const events = parseRowsToEvents(rows, { todayIso: '2026-12-14' });
    const shifted = events.find((e) => e.id === 'edf-shifted')!;
    const ok = events.find((e) => e.id === 'edf-ok')!;
    expect(shifted.lat).toBeNull();
    expect(shifted.lng).toBeNull();
    expect(shifted.coordSource).toBeUndefined();
    expect(ok.lat).toBe(48.266);
    expect(ok.lng).toBe(7.722);
    expect(ok.coordSource).toBe('sheet');
  });

  it('includes status "manuell" as visible, keeps "noinfo" hidden, and preserves recurring courses after start date', () => {
    const rows = [
      HEADER,
      ['manuell', '2027-01-12', '', 'Dienstags, 19:00 – 20:00 Uhr', 'WCS Level 3 (TSC)', 'kurs', 'hannover', 'Hannover · 0 km', 'TSC in Hannover', 'TSC', '', '', '', 'tsc-l3', '', '', '', '', 'DE', '', '', 'Dienstags'],
      ['noinfo', '2027-01-24', '', '18:00', 'Hidden NoInfo Social', 'party', 'hannover', 'Hannover · 0 km', 'Hannover', 'Org', '', '', '', 'noinfo-1', '', '', '', '', 'DE', '', '', ''],
      ['manuell', '2027-01-12', '2027-02-01', 'Dienstags, 20:00 – 21:00 Uhr', 'Befristeter Kurs', 'kurs', 'hannover', 'Hannover · 0 km', 'TSC', 'TSC', '', '', '', 'tsc-ended', '', '', '', '', 'DE', '', '', 'Dienstags'],
    ];

    // Vor Startdatum: alle aktiven/manuellen sichtbar, noinfo ausgeblendet
    const beforeStart = parseRowsToEvents(rows, { todayIso: '2026-12-16' });
    expect(beforeStart.map((e) => e.id)).toEqual(['tsc-ended', 'tsc-l3']);
    expect(beforeStart[1].status).toBe('manuell');
    expect(formatEventDateDisplay(beforeStart[1])).toBe('Ab Di. 12.01.2027 · regelmäßig');

    // Nach Startdatum (und nach endDatum des befristeten Kurses): unbefristeter Kurs bleibt sichtbar!
    const afterStart = parseRowsToEvents(rows, { todayIso: '2027-03-01' });
    expect(afterStart.map((e) => e.id)).toEqual(['tsc-l3']);
  });

  it('parses inkl_party (offen/teilnehmer) and parent_id while ignoring party-on-party and self-links', () => {
    expect(parseInklParty('offen')).toBe('offen');
    expect(parseInklParty('ja')).toBe('offen');
    expect(parseInklParty('teilnehmer')).toBe('teilnehmer');
    expect(parseInklParty('fullpass')).toBe('teilnehmer');
    expect(parseInklParty('')).toBe('');

    const extendedHeader = [...HEADER, 'pro', 'inkl_party', 'parent_id', 'mitgliedschaft'];
    const rows = [
      extendedHeader,
      ['aktiv', '2027-01-16', '', '14:00', 'Dance Dates Workshop', 'workshop', 'hannover', 'Hannover · 0 km', 'Hannover', 'DD', '', '', '', 'ws-1', '', '', '', '', 'DE', '', '', '', 'ja', 'offen', '', ''],
      ['aktiv', '2027-01-17', '', '14:00', 'Closed Pro Intensive', 'workshop', 'hannover', 'Hannover · 0 km', 'Hannover', 'DD', '', '', '', 'ws-2', '', '', '', '', 'DE', '', '', '', 'ja', 'teilnehmer', 'ws-2', '32,50 €/Monat, 6 Wochen zum Quartalsende'],
      ['aktiv', '2027-01-16', '', '21:00', 'Festival-Party', 'party', 'hannover', 'Hannover · 0 km', 'Hannover', 'DD', '', '', '', 'party-1', '', '', '', '', 'DE', '', '', '', '', 'offen', 'ws-1', ''],
    ];

    const events = parseRowsToEvents(rows, { todayIso: '2026-12-16' });
    const ws1 = events.find((e) => e.id === 'ws-1')!;
    const ws2 = events.find((e) => e.id === 'ws-2')!;
    const party1 = events.find((e) => e.id === 'party-1')!;

    expect(ws1.inklParty).toBe('offen');
    expect(ws1.parentId).toBeUndefined();
    expect(ws1.mitgliedschaft).toBeUndefined();
    expect(ws2.inklParty).toBe('teilnehmer');
    // Self-reference parent_id === id is ignored
    expect(ws2.parentId).toBeUndefined();
    expect(ws2.mitgliedschaft).toBe('32,50 €/Monat, 6 Wochen zum Quartalsende');
    // Pure party events do not carry redundant inklParty flag, but preserve parentId
    expect(party1.inklParty).toBeUndefined();
    expect(party1.parentId).toBe('ws-1');
  });

  it('derives clear registration button labels for membership and trial URLs', () => {
    expect(getRegistrationLinkLabel('https://wp.tsc-in-hannover.com/unser-aufnahmeantrag')).toBe(
      'Mitgliedschaft',
    );
    expect(getRegistrationLinkLabel('https://verein.de/mitglied-werden/')).toBe('Mitgliedschaft');
    expect(getRegistrationLinkLabel('https://tanzschule.de/probetraining')).toBe('Probetraining');
    expect(getRegistrationLinkLabel('https://www.yesticket.org/events/de/wcs/')).toBe('Anmeldung');
    expect(getRegistrationLinkLabel('')).toBe('Anmeldung');
  });

  it('parses and labels membership source URLs from column AA (mitgliedschaft_quelle)', () => {
    const sources = parseMembershipSources(
      'https://www.96mitgliedschaft.de/beitragsordnung/ | https://www.hannover96.de/verein/satzung-1 | https://kressler.de/Kressler_AGB_Stand_August_2020.pdf',
    );
    expect(sources).toEqual([
      { url: 'https://www.96mitgliedschaft.de/beitragsordnung/', label: 'Beitragsordnung' },
      { url: 'https://www.hannover96.de/verein/satzung-1', label: 'Satzung' },
      { url: 'https://kressler.de/Kressler_AGB_Stand_August_2020.pdf', label: 'AGB' },
    ]);
    expect(parseMembershipSources('invalid-url')).toEqual([]);
  });
});
