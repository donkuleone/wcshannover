import {
  buildCalendarPayload,
  detectWeekdayRule,
  escapeIcsText,
  parseTimeRange,
} from './calendar.ts';
import { HANNOVER_BRAND_CONFIG } from '../brands/hannover/config.ts';
import { SUGARPUSH_BRAND_CONFIG } from '../brands/sugarpush/config.ts';
import { ACTIVE_BRAND, SITE_CONFIG } from './config.ts';
import { getEventLinks, pad2 } from './events.ts';
import { isProEvent, isRegionalEvent, eventMatchesWsdcRegion } from './filter.ts';
import type { Locale } from './i18n.ts';
import { getEventDetailUrl } from './seo.ts';
import type { WcsEvent } from './types.ts';

export type CalendarFeedId =
  | 'region-termine'
  | 'region-partys'
  | 'pro-events-de'
  | 'wsdc-de'
  | 'wsdc-dach'
  | 'wsdc-europa'
  | 'wsdc-world'
  | 'pro-events-eu'
  | 'socials-eu';

export type CalendarFeedGroup = 'region' | 'overregional' | 'wsdc' | 'community';

export interface CalendarFeedDefinition {
  id: CalendarFeedId;
  filename: `${CalendarFeedId}.ics`;
  group: CalendarFeedGroup;
  title: string;
  titleEn?: string;
  calendarName: string;
  description: string;
  descriptionEn?: string;
  recommended?: boolean;
  matches: (ev: WcsEvent) => boolean;
}

export function getCalendarFeedTitle(feed: CalendarFeedDefinition, locale: Locale): string {
  return locale === 'en' && feed.titleEn ? feed.titleEn : feed.title;
}

export function getCalendarFeedDescription(feed: CalendarFeedDefinition, locale: Locale): string {
  return locale === 'en' && feed.descriptionEn ? feed.descriptionEn : feed.description;
}

const CANONICAL_BASE = SITE_CONFIG.canonicalUrl.replace(/\/$/, '');
const IS_SUGARPUSH = ACTIVE_BRAND.id === 'sugarpush';
const FEED_DOMAIN = IS_SUGARPUSH ? 'sugarpush.dance' : 'wcs-hannover.de';
const FEED_PRODID = IS_SUGARPUSH
  ? '-//Sugar Push//West Coast Swing Event Calendar//EN'
  : '-//WCS Hannover & Region//Veranstaltungskalender//DE';

const EUROPE_BERLIN_VTIMEZONE: readonly string[] = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Berlin',
  'X-LIC-LOCATION:Europe/Berlin',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

/**
 * Prüft, ob ein Event konkret terminierbar ist (gültiges ISO-Datum oder erkennbare
 * Wochentags-Wiederholung). Undatierte Angebote ohne Wochentag werden nicht in
 * abonnierbare Feeds aufgenommen, da sie sonst täglich auf "heute" wandern würden.
 */
export function isSchedulableForCalendarFeed(ev: WcsEvent): boolean {
  if (ev.datum && /^\d{4}-\d{2}-\d{2}$/.test(ev.datum)) return true;
  return detectWeekdayRule(ev.wiederholung, ev.uhrzeit) !== null;
}

/**
 * Kuratiertes Set abonnierbarer .ics-Kalender-Feeds für wcs-hannover.de.
 */
export const HANNOVER_CALENDAR_FEEDS: readonly CalendarFeedDefinition[] = [
  {
    id: 'region-termine',
    filename: 'region-termine.ics',
    group: 'region',
    title: 'Region Hannover – Termine',
    calendarName: 'WCS Hannover – Termine (Region)',
    description:
      'Alle regionalen Partys, Workshops, Pro-Events & Festivals (≤ 175 km) – ohne reguläre wöchentliche Kurse.',
    recommended: true,
    matches: (ev) => isRegionalEvent(ev) && ev.kategorie !== 'kurs',
  },
  {
    id: 'region-partys',
    filename: 'region-partys.ics',
    group: 'region',
    title: 'Nur Partys & Socials (Region)',
    calendarName: 'WCS Hannover – Partys & Socials',
    description:
      'Regionale Partys & Socials sowie Workshops/Festivals mit nachweislich offener Party.',
    matches: (ev) =>
      isRegionalEvent(ev) && (ev.kategorie === 'party' || ev.inklParty === 'offen'),
  },
  {
    id: 'pro-events-de',
    filename: 'pro-events-de.ics',
    group: 'overregional',
    title: 'Pro-Events & Workshops (DE-weit)',
    calendarName: 'WCS Pro-Events (Deutschland)',
    description:
      'Verifizierte Pro-Events & Intensives mit Gast-Pros in ganz Deutschland (regional & überregional).',
    matches: (ev) => isProEvent(ev) && eventMatchesWsdcRegion(ev, 'de'),
  },
  {
    id: 'wsdc-de',
    filename: 'wsdc-de.ics',
    group: 'overregional',
    title: 'WSDC-Festivals (Deutschland)',
    calendarName: 'WCS WSDC-Festivals (Deutschland)',
    description: 'Offizielle WSDC-Events in Deutschland.',
    matches: (ev) => Boolean(ev.wsdc) && eventMatchesWsdcRegion(ev, 'de'),
  },
  {
    id: 'wsdc-dach',
    filename: 'wsdc-dach.ics',
    group: 'overregional',
    title: 'WSDC-Festivals (DACH)',
    calendarName: 'WCS WSDC-Festivals (DACH)',
    description: 'Offizielle WSDC-Events in Deutschland, Österreich und der Schweiz.',
    matches: (ev) => Boolean(ev.wsdc) && eventMatchesWsdcRegion(ev, 'dach'),
  },
  {
    id: 'wsdc-europa',
    filename: 'wsdc-europa.ics',
    group: 'overregional',
    title: 'WSDC-Festivals (Europa)',
    calendarName: 'WCS WSDC-Festivals (Europa)',
    description: 'Alle offiziellen WSDC-Events in Europa auf einen Blick.',
    matches: (ev) => Boolean(ev.wsdc) && eventMatchesWsdcRegion(ev, 'eu'),
  },
];

/**
 * Kuratiertes Set abonnierbarer .ics-Kalender-Feeds für sugarpush.dance (Europe & beyond).
 */
export const SUGARPUSH_CALENDAR_FEEDS: readonly CalendarFeedDefinition[] = [
  {
    id: 'wsdc-europa',
    filename: 'wsdc-europa.ics',
    group: 'wsdc',
    title: 'WSDC-Festivals (Europa)',
    titleEn: 'WSDC Festivals (Europe)',
    calendarName: 'Sugar Push – WSDC Festivals (Europe)',
    description: 'Alle offiziellen WSDC-Events in Europa auf einen Blick.',
    descriptionEn: 'All official WSDC registry events across Europe at a glance.',
    recommended: true,
    matches: (ev) => Boolean(ev.wsdc) && eventMatchesWsdcRegion(ev, 'eu'),
  },
  {
    id: 'wsdc-world',
    filename: 'wsdc-world.ics',
    group: 'wsdc',
    title: 'WSDC-Festivals (Weltweit)',
    titleEn: 'WSDC Festivals (Worldwide)',
    calendarName: 'Sugar Push – WSDC Festivals (Worldwide)',
    description: 'Alle offiziellen WSDC-Events weltweit (Europa, Amerika, Asien-Pazifik & mehr).',
    descriptionEn: 'All official WSDC registry events worldwide (Europe, Americas, Asia-Pacific & more).',
    matches: (ev) => Boolean(ev.wsdc),
  },
  {
    id: 'wsdc-dach',
    filename: 'wsdc-dach.ics',
    group: 'wsdc',
    title: 'WSDC-Festivals (DACH)',
    titleEn: 'WSDC Festivals (DACH)',
    calendarName: 'Sugar Push – WSDC Festivals (DACH)',
    description: 'Offizielle WSDC-Events in Deutschland, Österreich und der Schweiz.',
    descriptionEn: 'Official WSDC events in Germany, Austria, and Switzerland.',
    matches: (ev) => Boolean(ev.wsdc) && eventMatchesWsdcRegion(ev, 'dach'),
  },
  {
    id: 'wsdc-de',
    filename: 'wsdc-de.ics',
    group: 'wsdc',
    title: 'WSDC-Festivals (Deutschland)',
    titleEn: 'WSDC Festivals (Germany)',
    calendarName: 'Sugar Push – WSDC Festivals (Germany)',
    description: 'Offizielle WSDC-Events in Deutschland.',
    descriptionEn: 'Official WSDC events in Germany.',
    matches: (ev) => Boolean(ev.wsdc) && eventMatchesWsdcRegion(ev, 'de'),
  },
  {
    id: 'pro-events-eu',
    filename: 'pro-events-eu.ics',
    group: 'community',
    title: 'Pro-Events & Intensives (Europa)',
    titleEn: 'Pro Events & Intensives (Europe)',
    calendarName: 'Sugar Push – Pro Events (Europe)',
    description: 'Verifizierte Pro-Events & Intensives mit Gast-Pros in ganz Europa.',
    descriptionEn: 'Verified Pro workshops and intensives with guest pros across Europe.',
    matches: (ev) => isProEvent(ev) && eventMatchesWsdcRegion(ev, 'eu'),
  },
  {
    id: 'socials-eu',
    filename: 'socials-eu.ics',
    group: 'community',
    title: 'Socials & Partys (Europa)',
    titleEn: 'Socials & Parties (Europe)',
    calendarName: 'Sugar Push – Socials & Parties (Europe)',
    description: 'Offene WCS-Socials, Partys und Events mit offener Party in Europa (ohne Kurse).',
    descriptionEn: 'Open WCS socials, parties, and events with open party access across Europe (no classes).',
    matches: (ev) =>
      eventMatchesWsdcRegion(ev, 'eu') && (ev.kategorie === 'party' || ev.inklParty === 'offen'),
  },
];

export const CALENDAR_FEEDS: readonly CalendarFeedDefinition[] = IS_SUGARPUSH
  ? SUGARPUSH_CALENDAR_FEEDS
  : HANNOVER_CALENDAR_FEEDS;

export function getCalendarFeedById(id: string): CalendarFeedDefinition | undefined {
  return CALENDAR_FEEDS.find((feed) => feed.id === id);
}

export function getCalendarFeedEvents(
  events: readonly WcsEvent[],
  feed: CalendarFeedDefinition,
): WcsEvent[] {
  return events.filter((ev) => isSchedulableForCalendarFeed(ev) && feed.matches(ev));
}

export function getCalendarFeedHttpsUrl(feed: Pick<CalendarFeedDefinition, 'filename'>): string {
  return `${CANONICAL_BASE}/feeds/${feed.filename}`;
}

export function getCalendarFeedWebcalUrl(feed: Pick<CalendarFeedDefinition, 'filename'>): string {
  return getCalendarFeedHttpsUrl(feed).replace(/^https?:\/\//i, 'webcal://');
}

export function getCalendarFeedGoogleUrl(feed: Pick<CalendarFeedDefinition, 'filename'>): string {
  const webcalUrl = getCalendarFeedWebcalUrl(feed);
  return `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`;
}

/**
 * Faltet eine einzelne ICS-Zeile gemäß RFC 5545 §3.1 auf maximal 75 UTF-8-Oktette.
 */
export function foldIcsLine(line: string, maxOctets = 75): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= maxOctets) return line;

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    const limit = chunks.length === 0 ? maxOctets : maxOctets - 1; // führendes Leerzeichen zählt mit
    if (currentBytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks.join('\r\n ');
}

function getCategoryLabel(ev: WcsEvent): string {
  if (ev.wsdc) return 'WSDC-Festival';
  if (ev.pro) return 'Pro-Event';
  switch (ev.kategorie) {
    case 'party':
      return 'Party';
    case 'kurs':
      return 'Kurs';
    case 'workshop':
      return 'Workshop';
    case 'festival':
      return 'Festival';
    default:
      return 'Sonstiges';
  }
}

function formatUtcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

function sanitizeUidPart(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'wcs-event';
}

function buildVEventLines(
  ev: WcsEvent,
  stamp: string,
  now: Date,
  overrides?: { domain?: string; isSugarPush?: boolean; locale?: Locale },
): string[] {
  const domain = overrides?.domain ?? FEED_DOMAIN;
  const isSugarPush = overrides?.isSugarPush ?? IS_SUGARPUSH;
  const payload = buildCalendarPayload(ev, now);
  let dtEnd = payload.dtEnd;
  let rrule = payload.rrule;

  // Bei wiederkehrenden Terminen mit explizitem endDatum markiert endDatum das Serienende (UNTIL),
  // nicht die Dauer eines einzelnen Termins.
  if (rrule && ev.endDatum && /^\d{4}-\d{2}-\d{2}$/.test(ev.endDatum)) {
    const startDatePart = payload.dtStart.slice(0, 8);
    const timeInfo = parseTimeRange(ev.uhrzeit);
    const endDateObj = new Date(
      Number(startDatePart.slice(0, 4)),
      Number(startDatePart.slice(4, 6)) - 1,
      Number(startDatePart.slice(6, 8)),
    );
    if (timeInfo.nextDay) {
      endDateObj.setDate(endDateObj.getDate() + 1);
    }
    dtEnd =
      `${endDateObj.getFullYear()}${pad2(endDateObj.getMonth() + 1)}${pad2(endDateObj.getDate())}` +
      `T${pad2(timeInfo.endH)}${pad2(timeInfo.endM)}00`;
    const untilCompact = ev.endDatum.replace(/-/g, '');
    rrule = `${rrule};UNTIL=${untilCompact}T235959Z`;
  }

  const detailUrl = getEventDetailUrl(
    ev,
    overrides?.locale,
    overrides?.isSugarPush === undefined
      ? undefined
      : overrides.isSugarPush
        ? SUGARPUSH_BRAND_CONFIG
        : HANNOVER_BRAND_CONFIG,
  );
  const links = getEventLinks(ev);
  const primaryUrl = detailUrl || links.anmeldung || links.website || links.quelle || '';

  const descParts: string[] = [];
  if (payload.description) descParts.push(payload.description);
  if (detailUrl) {
    descParts.push(
      isSugarPush
        ? `Details on sugarpush.dance: ${detailUrl}`
        : `Details auf wcs-hannover.de: ${detailUrl}`,
    );
  }

  const lines: string[] = [
    'BEGIN:VEVENT',
    `UID:${sanitizeUidPart(ev.id)}@${domain}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Europe/Berlin:${payload.dtStart}`,
    `DTEND;TZID=Europe/Berlin:${dtEnd}`,
  ];
  if (rrule) {
    lines.push(rrule);
  }
  lines.push(
    `SUMMARY:${escapeIcsText(payload.title)}`,
    `LOCATION:${escapeIcsText(payload.location)}`,
    `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
    `CATEGORIES:${escapeIcsText(getCategoryLabel(ev))}`,
    'STATUS:CONFIRMED',
  );
  if (primaryUrl) {
    lines.push(`URL:${primaryUrl}`);
  }
  lines.push('END:VEVENT');
  return lines;
}

/**
 * Erzeugt eine vollständige, RFC-5545-konforme .ics-Datei für einen abonnierten Feed.
 */
export function buildCalendarFeedIcs(
  feed: CalendarFeedDefinition,
  events: readonly WcsEvent[],
  now = new Date(),
): string {
  const stamp = formatUtcStamp(now);
  const matchingEvents = getCalendarFeedEvents(events, feed);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${FEED_PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `NAME:${escapeIcsText(feed.calendarName)}`,
    `X-WR-CALNAME:${escapeIcsText(feed.calendarName)}`,
    `X-WR-CALDESC:${escapeIcsText(feed.description)}`,
    'X-WR-TIMEZONE:Europe/Berlin',
    'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
    'X-PUBLISHED-TTL:PT12H',
    ...EUROPE_BERLIN_VTIMEZONE,
  ];

  for (const ev of matchingEvents) {
    lines.push(...buildVEventLines(ev, stamp, now));
  }

  lines.push('END:VCALENDAR');
  return `${lines.map((line) => foldIcsLine(line)).join('\r\n')}\r\n`;
}

/**
 * Erzeugt eine vollständige, RFC-5545-konforme .ics-Datei für eine beliebige Auswahl
 * von Events (z. B. die persönliche Merkliste / „Mein WCS-Jahr“ oder dynamische Abo-Feeds).
 */
export function buildMultiEventIcsContent(
  events: readonly WcsEvent[],
  options?: {
    calendarName?: string;
    description?: string;
    now?: Date;
    refreshIntervalHours?: number;
    domain?: string;
    prodId?: string;
    isSugarPush?: boolean;
    locale?: Locale;
  },
): { content: string; exportedCount: number; skippedCount: number } {
  const now = options?.now ?? new Date();
  const stamp = formatUtcStamp(now);
  const isSugarPush = options?.isSugarPush ?? IS_SUGARPUSH;
  const prodId = options?.prodId ?? FEED_PRODID;
  const calendarName =
    options?.calendarName ||
    (isSugarPush ? 'My WCS Year (sugarpush.dance)' : 'Mein WCS-Jahr (wcs-hannover.de)');
  const description =
    options?.description ||
    (isSugarPush
      ? 'Personal West Coast Swing watchlist from Sugar Push.'
      : 'Persönliche Merkliste von West Coast Swing Hannover & Region.');

  const schedulable = events.filter((ev) => isSchedulableForCalendarFeed(ev));
  const skippedCount = Math.max(0, events.length - schedulable.length);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${prodId}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `NAME:${escapeIcsText(calendarName)}`,
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    `X-WR-CALDESC:${escapeIcsText(description)}`,
    'X-WR-TIMEZONE:Europe/Berlin',
  ];
  if (options?.refreshIntervalHours && options.refreshIntervalHours > 0) {
    const hours = Math.round(options.refreshIntervalHours);
    lines.push(`REFRESH-INTERVAL;VALUE=DURATION:PT${hours}H`);
    lines.push(`X-PUBLISHED-TTL:PT${hours}H`);
  }
  lines.push(...EUROPE_BERLIN_VTIMEZONE);

  for (const ev of schedulable) {
    lines.push(
      ...buildVEventLines(ev, stamp, now, {
        domain: options?.domain,
        isSugarPush,
        locale: options?.locale,
      }),
    );
  }

  lines.push('END:VCALENDAR');
  return {
    content: `${lines.map((line) => foldIcsLine(line)).join('\r\n')}\r\n`,
    exportedCount: schedulable.length,
    skippedCount,
  };
}

/**
 * Löst im Browser den Download einer Sammel-.ics-Datei für mehrere Events aus.
 */
export function downloadMultiEventIcs(
  events: readonly WcsEvent[],
  filename = 'mein-wcs-jahr.ics',
  options?: { calendarName?: string; description?: string },
): { exportedCount: number; skippedCount: number } {
  const { content, exportedCount, skippedCount } = buildMultiEventIcsContent(events, options);
  if (exportedCount === 0 || typeof document === 'undefined') {
    return { exportedCount, skippedCount };
  }
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { exportedCount, skippedCount };
}

/**
 * Erzeugt alle konfigurierten Kalender-Feeds als Map (Dateiname -> .ics-Inhalt + Anzahl).
 */
export function buildAllCalendarFeeds(
  events: readonly WcsEvent[],
  now = new Date(),
): Array<{ feed: CalendarFeedDefinition; count: number; content: string }> {
  return CALENDAR_FEEDS.map((feed) => {
    const count = getCalendarFeedEvents(events, feed).length;
    const content = buildCalendarFeedIcs(feed, events, now);
    return { feed, count, content };
  });
}
