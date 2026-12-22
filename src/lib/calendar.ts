import { ACTIVE_BRAND } from '../brands/index.ts';
import { getEventLinks, pad2 } from './events.ts';
import { formatCityDisplayName } from './geo.ts';
import type { WcsEvent } from './types.ts';

export interface CalendarPayload {
  title: string;
  location: string;
  description: string;
  dtStart: string;
  dtEnd: string;
  rrule: string;
}

export function parseTimeRange(uhrzeitStr: string) {
  const raw = String(uhrzeitStr || '');
  const matches = raw.match(/(\d{1,2}):(\d{2})/g);
  if (!matches || matches.length === 0) {
    return { startH: 20, startM: 0, endH: 23, endM: 0, nextDay: false };
  }
  const [sH, sM] = matches[0].split(':').map(Number);
  let eH = sH + 2;
  let eM = sM;
  let nextDay = false;
  if (matches.length >= 2) {
    [eH, eM] = matches[1].split(':').map(Number);
    if (eH < sH || (eH === sH && eM <= sM)) {
      nextDay = true;
    }
  } else if (eH >= 24) {
    eH -= 24;
    nextDay = true;
  }
  return { startH: sH, startM: sM, endH: eH, endM: eM, nextDay };
}

export function detectWeekdayRule(
  wiederholung: string,
  uhrzeitStr: string,
): { jsDay: number; rrule: string } | null {
  const raw = `${wiederholung || ''} ${uhrzeitStr || ''}`.toLowerCase();
  if (raw.includes('montag')) return { jsDay: 1, rrule: 'MO' };
  if (raw.includes('dienstag')) return { jsDay: 2, rrule: 'TU' };
  if (raw.includes('mittwoch')) return { jsDay: 3, rrule: 'WE' };
  if (raw.includes('donnerstag')) return { jsDay: 4, rrule: 'TH' };
  if (raw.includes('freitag')) return { jsDay: 5, rrule: 'FR' };
  if (raw.includes('samstag')) return { jsDay: 6, rrule: 'SA' };
  if (raw.includes('sonntag')) return { jsDay: 0, rrule: 'SU' };
  return null;
}

function getNextOccurrenceDate(targetJsDay: number, now = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = (targetJsDay - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + diff);
  return d;
}

function formatLocalCalStamp(dateObj: Date, hour: number, minute: number): string {
  return (
    `${dateObj.getFullYear()}${pad2(dateObj.getMonth() + 1)}${pad2(dateObj.getDate())}` +
    `T${pad2(hour)}${pad2(minute)}00`
  );
}

export function buildCalendarPayload(ev: WcsEvent, now = new Date()): CalendarPayload {
  const timeInfo = parseTimeRange(ev.uhrzeit);
  let baseDate: Date;
  let rrule = '';

  const wd = detectWeekdayRule(ev.wiederholung, ev.uhrzeit);
  const hasExplicitRecurrence = Boolean(ev.wiederholung && wd);
  const todayIso = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  if (ev.datum && (!hasExplicitRecurrence || ev.datum >= todayIso)) {
    const [y, m, d] = ev.datum.split('-').map(Number);
    baseDate = new Date(y, m - 1, d);
    if (hasExplicitRecurrence && wd) {
      rrule = `RRULE:FREQ=WEEKLY;BYDAY=${wd.rrule}`;
    }
  } else if (wd) {
    baseDate = getNextOccurrenceDate(wd.jsDay, now);
    rrule = `RRULE:FREQ=WEEKLY;BYDAY=${wd.rrule}`;
  } else {
    baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  const endDate = new Date(baseDate.getTime());
  const isMultiDay = Boolean(ev.datum && ev.endDatum && ev.endDatum > ev.datum);
  if (isMultiDay) {
    const [ey, em, ed] = ev.endDatum.split('-').map(Number);
    endDate.setFullYear(ey, em - 1, ed);
  } else if (timeInfo.nextDay) {
    endDate.setDate(endDate.getDate() + 1);
  }

  const hasExplicitTime = /\d{1,2}:\d{2}/.test(String(ev.uhrzeit || ''));
  const startH = isMultiDay && !hasExplicitTime ? 10 : timeInfo.startH;
  const startM = isMultiDay && !hasExplicitTime ? 0 : timeInfo.startM;
  const endH = isMultiDay && !hasExplicitTime ? 20 : timeInfo.endH;
  const endM = isMultiDay && !hasExplicitTime ? 0 : timeInfo.endM;

  const dtStart = formatLocalCalStamp(baseDate, startH, startM);
  const dtEnd = formatLocalCalStamp(endDate, endH, endM);

  const descParts: string[] = [];
  if (ev.wsdc) {
    descParts.push('Offizielles WSDC-Event (World Swing Dance Council – Competition-Punkte)');
  }
  if (ev.veranstalter) descParts.push(`Veranstalter: ${ev.veranstalter}`);
  if (ev.preis) descParts.push(`Preis: ${ev.preis}`);
  if (ev.beschreibung) descParts.push(ev.beschreibung);
  const links = getEventLinks(ev);
  if (links.website) descParts.push(`Website: ${links.website}`);
  if (links.anmeldung) descParts.push(`Anmeldung: ${links.anmeldung}`);
  if (links.quelle) descParts.push(`Quelle: ${links.quelle}`);

  return {
    title: ev.titel || 'West Coast Swing Veranstaltung',
    location: ev.ort || formatCityDisplayName(ev.region, ev.regionLabel),
    description: descParts.join('\n'),
    dtStart,
    dtEnd,
    rrule,
  };
}

export function buildGoogleCalendarUrl(ev: WcsEvent, now = new Date()): string {
  const p = buildCalendarPayload(ev, now);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: p.title,
    dates: `${p.dtStart}/${p.dtEnd}`,
    ctz: 'Europe/Berlin',
    details: p.description,
    location: p.location,
  });
  if (p.rrule) {
    params.set('recur', p.rrule);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function escapeIcsText(str: string): string {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildEventIcsContent(ev: WcsEvent, now = new Date()): string {
  const p = buildCalendarPayload(ev, now);
  const stamp =
    `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}` +
    `T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;

  const isSugarPush = ACTIVE_BRAND.id === 'sugarpush';
  const prodId = isSugarPush
    ? '-//Sugar Push//West Coast Swing Event Calendar//EN'
    : '-//WCS Hannover & Region//Veranstaltungskalender//DE';
  const uidDomain = isSugarPush ? 'sugarpush.dance' : 'wcs-hannover.de';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${prodId}`,
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(ev.id || `wcs-${Date.now()}`)}@${uidDomain}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Europe/Berlin:${p.dtStart}`,
    `DTEND;TZID=Europe/Berlin:${p.dtEnd}`,
    ...(p.rrule ? [p.rrule] : []),
    `SUMMARY:${escapeIcsText(p.title)}`,
    `LOCATION:${escapeIcsText(p.location)}`,
    `DESCRIPTION:${escapeIcsText(p.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

export function triggerEventIcsDownload(ev: WcsEvent): void {
  const content = buildEventIcsContent(ev);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug = String(ev.titel || 'wcs-event')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'wcs-event'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildGoogleMapsPlaceUrl(ev: WcsEvent): string {
  const city = formatCityDisplayName(ev.region, ev.regionLabel);
  const query = ev.ort && ev.ort.toLowerCase().includes(city.toLowerCase())
    ? ev.ort
    : ev.ort
      ? `${ev.ort}, ${city}`
      : city;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildGoogleMapsDirectionsUrl(ev: WcsEvent): string {
  const city = formatCityDisplayName(ev.region, ev.regionLabel);
  const dest =
    ev.lat !== null && ev.lng !== null && (ev.coordSource === 'sheet' || ev.coordSource === 'nominatim')
      ? `${ev.lat},${ev.lng}`
      : ev.ort
        ? `${ev.ort}, ${city}`
        : city;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

export type CalendarSwipeDirection = 'prev' | 'next';

export interface CalendarSwipeThresholds {
  minDistancePx?: number;
  minFlickDistancePx?: number;
  maxFlickDurationMs?: number;
  horizontalRatio?: number;
  flickHorizontalRatio?: number;
}

/**
 * Erkennt eine horizontale Wischgeste zum Monatswechsel:
 * - Nach links wischen (deltaX < 0) -> nächster Monat ('next')
 * - Nach rechts wischen (deltaX > 0) -> vorheriger Monat ('prev')
 * Vertikale Scroll-Bewegungen oder zu kurze Gesten liefern null.
 */
export function detectCalendarSwipeDirection(
  deltaX: number,
  deltaY: number,
  durationMs: number,
  options: CalendarSwipeThresholds = {},
): CalendarSwipeDirection | null {
  const {
    minDistancePx = 48,
    minFlickDistancePx = 32,
    maxFlickDurationMs = 260,
    horizontalRatio = 1.25,
    flickHorizontalRatio = 1.5,
  } = options;

  if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) return null;

  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  const isStandardSwipe = absX >= minDistancePx && absX >= absY * horizontalRatio;
  const isQuickFlick =
    absX >= minFlickDistancePx &&
    Number.isFinite(durationMs) &&
    durationMs >= 0 &&
    durationMs <= maxFlickDurationMs &&
    absX >= absY * flickHorizontalRatio;

  if (!isStandardSwipe && !isQuickFlick) return null;
  return deltaX < 0 ? 'next' : 'prev';
}

/**
 * Dämpft den visuellen Versatz beim Ziehen, damit der Kalender spürbar mitläuft,
 * aber innerhalb seines Rahmens bleibt.
 */
export function clampCalendarSwipeOffset(deltaX: number, maxOffsetPx = 72): number {
  if (!Number.isFinite(deltaX) || deltaX === 0 || maxOffsetPx <= 0) return 0;
  const sign = deltaX < 0 ? -1 : 1;
  const abs = Math.abs(deltaX);
  const damped = maxOffsetPx * (1 - Math.exp(-abs / (maxOffsetPx * 1.4)));
  return Math.round(sign * damped);
}

