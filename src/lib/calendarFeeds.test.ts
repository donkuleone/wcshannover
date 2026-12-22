import { describe, expect, it } from 'vitest';
import {
  CALENDAR_FEEDS,
  SUGARPUSH_CALENDAR_FEEDS,
  buildAllCalendarFeeds,
  buildCalendarFeedIcs,
  foldIcsLine,
  getCalendarFeedById,
  getCalendarFeedDescription,
  getCalendarFeedEvents,
  getCalendarFeedGoogleUrl,
  getCalendarFeedHttpsUrl,
  getCalendarFeedTitle,
  getCalendarFeedWebcalUrl,
} from './calendarFeeds.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent>): WcsEvent {
  return {
    id: 'ev-1',
    status: 'aktiv',
    datum: '2026-12-19',
    endDatum: '',
    uhrzeit: '20:00 – 23:30 Uhr',
    titel: 'WCS Party Hannover',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover',
    distanceKm: 4,
    countryCode: 'DE',
    ort: 'Tanzhaus Hannover',
    veranstalter: 'WCS Hannover',
    preis: '10 €',
    quelle: '',
    beschreibung: 'Monatliche Social Party.',
    hinzugefuegt_am: '2026-12-01',
    wsdc: false,
    pro: false,
    inklParty: '',
    website: 'https://www.wcs-hannover.de/',
    anmeldung: '',
    wiederholung: '',
    lat: 52.3759,
    lng: 9.732,
    coordSource: 'sheet',
    ...overrides,
  };
}

const SAMPLE_EVENTS: WcsEvent[] = [
  makeEvent({ id: 'reg-party', kategorie: 'party', titel: 'Hannover Social' }),
  makeEvent({
    id: 'reg-ws-open-party',
    kategorie: 'workshop',
    titel: 'Garbsen Weekend Workshop',
    inklParty: 'offen',
    datum: '2026-12-20',
  }),
  makeEvent({
    id: 'reg-kurs-weekly',
    kategorie: 'kurs',
    titel: 'Dienstags-Training Hannover',
    datum: '',
    uhrzeit: '19:30 – 21:00 Uhr',
    wiederholung: 'Dienstags',
  }),
  makeEvent({
    id: 'reg-kurs-undated',
    kategorie: 'kurs',
    titel: 'Privatstunden auf Anfrage',
    datum: '',
    uhrzeit: 'nach Vereinbarung',
    wiederholung: '',
  }),
  makeEvent({
    id: 'reg-pro',
    kategorie: 'workshop',
    titel: 'Braunschweig Pro Intensive',
    region: 'braunschweig',
    distanceKm: 60,
    pro: true,
    datum: '2027-01-16',
  }),
  makeEvent({
    id: 'de-pro',
    kategorie: 'workshop',
    titel: 'München Pro Intensive',
    region: 'muenchen',
    distanceKm: 490,
    pro: true,
    datum: '2027-02-14',
  }),
  makeEvent({
    id: 'wsdc-de',
    kategorie: 'festival',
    titel: 'German Open WCS',
    region: 'frankfurt',
    distanceKm: 260,
    countryCode: 'DE',
    wsdc: true,
    datum: '2027-03-19',
    endDatum: '2027-03-21',
  }),
  makeEvent({
    id: 'wsdc-at',
    kategorie: 'festival',
    titel: 'Vienna Swing Open',
    region: 'wien',
    distanceKm: 640,
    countryCode: 'AT',
    wsdc: true,
    datum: '2027-05-07',
    endDatum: '2027-05-09',
  }),
  makeEvent({
    id: 'wsdc-fr',
    kategorie: 'festival',
    titel: 'French Open WCS',
    region: 'paris',
    distanceKm: 750,
    countryCode: 'FR',
    wsdc: true,
    datum: '2027-04-09',
    endDatum: '2027-04-11',
  }),
];

describe('calendarFeeds', () => {
  it('defines 6 curated feeds with valid webcal, https and Google Calendar URLs', () => {
    expect(CALENDAR_FEEDS).toHaveLength(6);
    const mainFeed = getCalendarFeedById('region-termine')!;
    expect(mainFeed.recommended).toBe(true);
    expect(getCalendarFeedHttpsUrl(mainFeed)).toBe(
      'https://www.wcs-hannover.de/feeds/region-termine.ics',
    );
    expect(getCalendarFeedWebcalUrl(mainFeed)).toBe(
      'webcal://www.wcs-hannover.de/feeds/region-termine.ics',
    );
    expect(getCalendarFeedGoogleUrl(mainFeed)).toBe(
      'https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fwww.wcs-hannover.de%2Ffeeds%2Fregion-termine.ics',
    );
    expect(getCalendarFeedById('wsdc-de')?.filename).toBe('wsdc-de.ics');
  });

  it('filters events accurately per feed and excludes courses & undated non-recurring entries', () => {
    const idsFor = (feedId: string) =>
      getCalendarFeedEvents(SAMPLE_EVENTS, getCalendarFeedById(feedId)!).map((e) => e.id);

    // Region Termine: Party + Workshop + regional Pro, aber KEINE Kurse, KEIN überregionales Pro, KEIN WSDC
    expect(idsFor('region-termine')).toEqual(['reg-party', 'reg-ws-open-party', 'reg-pro']);

    // Region Partys: Party + Workshop mit inkl_party=offen
    expect(idsFor('region-partys')).toEqual(['reg-party', 'reg-ws-open-party']);

    // Pro-Events DE: regional + überregional DE Pro, ohne WSDC
    expect(idsFor('pro-events-de')).toEqual(['reg-pro', 'de-pro']);

    // WSDC DE vs DACH vs Europa
    expect(idsFor('wsdc-de')).toEqual(['wsdc-de']);
    expect(idsFor('wsdc-dach')).toEqual(['wsdc-de', 'wsdc-at']);
    expect(idsFor('wsdc-europa')).toEqual(['wsdc-de', 'wsdc-at', 'wsdc-fr']);
  });

  it('builds RFC-5545 compliant ICS with VTIMEZONE, stable UIDs, detail URLs and UNTIL for bounded recurring socials', () => {
    const feed = getCalendarFeedById('region-partys')!;
    const boundedSocial = makeEvent({
      id: 'social-bounded',
      kategorie: 'party',
      titel: 'WCS Sommer-Social',
      datum: '2027-01-12',
      endDatum: '2027-03-30',
      uhrzeit: 'Dienstags, 19:00 – 20:00 Uhr',
      wiederholung: 'Dienstags',
    });

    const ics = buildCalendarFeedIcs(feed, [boundedSocial], new Date('2026-12-16T12:00:00Z'));
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('METHOD:PUBLISH\r\n');
    expect(ics).toContain('X-WR-CALNAME:WCS Hannover – Partys & Socials\r\n');
    expect(ics).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT12H\r\n');
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:Europe/Berlin\r\n');
    expect(ics).toContain('UID:social-bounded@wcs-hannover.de\r\n');
    expect(ics).toContain('DTSTART;TZID=Europe/Berlin:20270112T190000\r\n');
    expect(ics).toContain('DTEND;TZID=Europe/Berlin:20270112T200000\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20270330T235959Z\r\n');
    expect(ics).toContain('URL:https://www.wcs-hannover.de/events/');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('folds long UTF-8 lines at <= 75 octets without corrupting multi-byte characters', () => {
    const longLine = `DESCRIPTION:${'Übung mit Äpfeln und Öl – '.repeat(8)}`;
    const folded = foldIcsLine(longLine);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(2);
    const encoder = new TextEncoder();
    for (const part of parts) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(folded.replace(/\r\n /g, '')).toBe(longLine);
  });

  it('generates all 6 feeds via buildAllCalendarFeeds', () => {
    const results = buildAllCalendarFeeds(SAMPLE_EVENTS, new Date('2026-12-16T12:00:00Z'));
    expect(results).toHaveLength(6);
    expect(results.every((r) => r.content.startsWith('BEGIN:VCALENDAR\r\n'))).toBe(true);
  });

  it('builds a multi-event ICS for custom selections and skips unschedulable entries', async () => {
    const { buildMultiEventIcsContent } = await import('./calendarFeeds.ts');
    const result = buildMultiEventIcsContent(SAMPLE_EVENTS, {
      calendarName: 'Mein WCS-Jahr (wcs-hannover.de)',
      now: new Date('2026-12-16T12:00:00Z'),
    });
    expect(result.exportedCount).toBe(SAMPLE_EVENTS.length - 1);
    expect(result.skippedCount).toBe(1);
    expect(result.content).toContain('X-WR-CALNAME:Mein WCS-Jahr (wcs-hannover.de)\r\n');
    expect(result.content).toContain('UID:wsdc-de@wcs-hannover.de\r\n');
    expect(result.content).not.toContain('UID:undated@wcs-hannover.de\r\n');
  });

  it('defines Sugar Push international feeds with WSDC Europe recommended and no Hannover region feeds', () => {
    expect(SUGARPUSH_CALENDAR_FEEDS).toHaveLength(6);
    expect(SUGARPUSH_CALENDAR_FEEDS.map((f) => f.id)).toEqual([
      'wsdc-europa',
      'wsdc-world',
      'wsdc-dach',
      'wsdc-de',
      'pro-events-eu',
      'socials-eu',
    ]);
    const first = SUGARPUSH_CALENDAR_FEEDS[0];
    expect(first.id).toBe('wsdc-europa');
    expect(first.recommended).toBe(true);
    expect(getCalendarFeedTitle(first, 'en')).toBe('WSDC Festivals (Europe)');
    expect(getCalendarFeedDescription(first, 'en')).toContain('Europe');
    expect(SUGARPUSH_CALENDAR_FEEDS.some((f) => f.id.startsWith('region-'))).toBe(false);

    const idsFor = (feedId: string) =>
      getCalendarFeedEvents(
        SAMPLE_EVENTS,
        SUGARPUSH_CALENDAR_FEEDS.find((f) => f.id === feedId)!,
      ).map((e) => e.id);

    expect(idsFor('wsdc-europa')).toEqual(['wsdc-de', 'wsdc-at', 'wsdc-fr']);
    expect(idsFor('wsdc-world')).toEqual(['wsdc-de', 'wsdc-at', 'wsdc-fr']);
    expect(idsFor('pro-events-eu')).toEqual(['reg-pro', 'de-pro']);
    expect(idsFor('socials-eu')).toEqual(['reg-party', 'reg-ws-open-party']);
  });
});
