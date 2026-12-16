import { describe, expect, it } from 'vitest';
import {
  buildCalendarPayload,
  buildEventIcsContent,
  buildGoogleCalendarUrl,
  buildGoogleMapsDirectionsUrl,
  clampCalendarSwipeOffset,
  detectCalendarSwipeDirection,
} from './calendar.ts';
import { buildEventsCsv, CSV_HEADERS } from './csv.ts';
import type { WcsEvent } from './types.ts';

const BASE_EVENT: WcsEvent = {
  id: 'ev-test-1',
  status: 'aktiv',
  datum: '2026-12-19',
  endDatum: '2026-12-22',
  uhrzeit: '',
  titel: 'Hamburg Christmas Swing',
  kategorie: 'festival',
  region: 'hamburg',
  regionLabel: 'Hamburg · ~155 km',
  distanceKm: 155,
  countryCode: 'DE',
  ort: 'Tanzschule Heiko Stender, Tibarg 40, Hamburg',
  veranstalter: 'Hamburg Swing',
  preis: '120 €',
  quelle: 'https://source.example.com',
  beschreibung: 'Tolles Festival',
  hinzugefuegt_am: '2026-12-14',
  wsdc: false,
  pro: false,
  website: 'https://hamburgswing.example.com',
  anmeldung: 'https://tickets.example.com',
  wiederholung: '',
  lat: 53.621,
  lng: 9.951,
  coordSource: 'sheet',
};

describe('calendar export & CSV helpers', () => {
  it('builds multi-day .ics and Google Calendar URLs with TZID=Europe/Berlin', () => {
    const payload = buildCalendarPayload(BASE_EVENT, new Date(2026, 11, 14));
    expect(payload.dtStart).toBe('20261219T100000');
    expect(payload.dtEnd).toBe('20261222T200000');

    const ics = buildEventIcsContent(BASE_EVENT, new Date(2026, 11, 14));
    expect(ics).toContain('DTSTART;TZID=Europe/Berlin:20261219T100000');
    expect(ics).toContain('DTEND;TZID=Europe/Berlin:20261222T200000');
    expect(ics).toContain('SUMMARY:Hamburg Christmas Swing');

    const gcal = buildGoogleCalendarUrl(BASE_EVENT, new Date(2026, 11, 14));
    expect(gcal).toContain('calendar.google.com/calendar/render');
    expect(gcal).toContain('ctz=Europe%2FBerlin');
  });

  it('uses structured wiederholung column for recurring undated courses', () => {
    const course: WcsEvent = {
      ...BASE_EVENT,
      datum: '',
      endDatum: '',
      uhrzeit: '19:30 – 20:45 Uhr',
      wiederholung: 'dienstags',
    };
    const payload = buildCalendarPayload(course, new Date(2026, 11, 14));
    expect(payload.rrule).toBe('RRULE:FREQ=WEEKLY;BYDAY=TU');
    expect(payload.dtStart).toMatch(/T193000$/);
    expect(payload.dtEnd).toMatch(/T204500$/);
  });

  it('builds exact coordinate Google Maps directions URL when sheet/nominatim coords exist', () => {
    expect(buildGoogleMapsDirectionsUrl(BASE_EVENT)).toContain('destination=53.621%2C9.951');
  });

  it('exports UTF-8 BOM CSV with exact 18 columns A-R', () => {
    const csv = buildEventsCsv([BASE_EVENT]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const headerLine = csv.slice(1).split('\r\n')[0];
    expect(headerLine.split(';')).toEqual([...CSV_HEADERS]);
    expect(CSV_HEADERS).toHaveLength(18);
  });

  it('keeps RRULE and uses start date as DTSTART when recurring event has future datum', () => {
    const recurringWithStart: WcsEvent = {
      ...BASE_EVENT,
      id: 'kurs-hannover-tsc-l3',
      datum: '2027-01-12',
      endDatum: '',
      uhrzeit: 'Dienstags, 19:00 – 20:00 Uhr',
      wiederholung: 'Dienstags',
    };
    const payload = buildCalendarPayload(recurringWithStart, new Date(2026, 11, 16));
    expect(payload.dtStart).toBe('20270112T190000');
    expect(payload.dtEnd).toBe('20270112T200000');
    expect(payload.rrule).toBe('RRULE:FREQ=WEEKLY;BYDAY=TU');
  });
});

describe('calendar swipe gesture helpers', () => {
  it('detects left swipe as next month and right swipe as previous month', () => {
    expect(detectCalendarSwipeDirection(-72, 10, 320)).toBe('next');
    expect(detectCalendarSwipeDirection(72, -12, 320)).toBe('prev');
  });

  it('detects quick horizontal flicks above flick threshold', () => {
    expect(detectCalendarSwipeDirection(-38, 8, 150)).toBe('next');
    expect(detectCalendarSwipeDirection(38, -8, 150)).toBe('prev');
    expect(detectCalendarSwipeDirection(-38, 8, 450)).toBeNull();
  });

  it('ignores short taps and predominantly vertical scroll gestures', () => {
    expect(detectCalendarSwipeDirection(-15, 2, 120)).toBeNull();
    expect(detectCalendarSwipeDirection(-60, 75, 200)).toBeNull();
    expect(detectCalendarSwipeDirection(50, 50, 300)).toBeNull();
    expect(detectCalendarSwipeDirection(Number.NaN, 0, 100)).toBeNull();
  });

  it('smoothly damps drag offset within bounds', () => {
    expect(clampCalendarSwipeOffset(0)).toBe(0);
    expect(clampCalendarSwipeOffset(-40)).toBeLessThan(0);
    expect(clampCalendarSwipeOffset(40)).toBeGreaterThan(0);
    expect(Math.abs(clampCalendarSwipeOffset(500, 72))).toBeLessThanOrEqual(72);
    expect(Math.abs(clampCalendarSwipeOffset(-500, 72))).toBeLessThanOrEqual(72);
  });
});

