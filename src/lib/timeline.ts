import { getTodayIso } from './events.ts';
import {
  eventMatchesWsdcRegion,
  getEventDatesInMonth,
  getEventDateSpan,
  isProEvent,
  parseRecurrenceRule,
} from './filter.ts';
import { resolveEventCountryCode } from './geo.ts';
import {
  getCountryName,
  getMonthNames,
  getMonthShortNames,
  getWeekdayShortNames,
  pickPublic,
  type Locale,
  type PublicLocale,
} from './i18n.ts';
import { getCleanCityName } from './travel.ts';
import type { WcsEvent, WsdcRegion } from './types.ts';

export type TimelineTypeFilter = 'all' | 'wsdc' | 'pro';

export interface TimelineFilterState {
  type: TimelineTypeFilter;
  region: WsdcRegion;
  year: number | 'all';
  search: string;
}

export const DEFAULT_TIMELINE_FILTER: TimelineFilterState = {
  type: 'all',
  region: 'dach',
  year: 'all',
  search: '',
};

export interface TimelineDateBadge {
  dateText: string;
  weekdayText: string;
}

export interface TimelineConflictPeer {
  id: string;
  titel: string;
  city: string;
  countryCode: string;
  countryFlag: string;
  wsdc: boolean;
  pro: boolean;
}

export interface TimelineConflictInfo {
  peers: TimelineConflictPeer[];
  sameWeekend: boolean;
}

export interface TimelineOccurrence {
  instanceKey: string;
  event: WcsEvent;
  sourceEvent: WcsEvent;
  occurrenceLabel?: string;
}

export interface TimelineEventItem {
  instanceKey: string;
  event: WcsEvent;
  sourceEvent: WcsEvent;
  occurrenceLabel?: string;
  countryCode: string;
  countryFlag: string;
  countryName: string;
  city: string;
  dateBadge: TimelineDateBadge;
  conflict: TimelineConflictInfo | null;
}

export interface TimelineMonthGroup {
  monthKey: string;
  year: number;
  monthIndex: number;
  label: string;
  shortLabel: string;
  items: TimelineEventItem[];
  regionalCount: number;
  wsdcCount: number;
  proCount: number;
  conflictCount: number;
}

export type TimelineMonthBlock =
  | {
      kind: 'single';
      item: TimelineEventItem;
    }
  | {
      kind: 'conflict-cluster';
      key: string;
      sameWeekend: boolean;
      items: TimelineEventItem[];
      /** Original cluster length when truncated by pagination. */
      totalCount?: number;
    };

/**
 * Wandelt einen ISO-2-Ländercode (inkl. 'UK' -> 'GB' und 'EU') in die passende Flaggen-Emoji um.
 */
export function getCountryFlag(countryCode: string): string {
  const raw = String(countryCode || '').trim().toUpperCase();
  if (!raw) return '🌍';
  if (raw === 'EU') return '🇪🇺';
  const iso = raw === 'UK' ? 'GB' : raw;
  if (!/^[A-Z]{2}$/.test(iso)) return '🌍';
  const base = 0x1f1e6;
  return String.fromCodePoint(base + iso.charCodeAt(0) - 65, base + iso.charCodeAt(1) - 65);
}

/**
 * Liefert den lokalisierten Ländernamen zu einem ISO-2-Code (Standard: Deutsch).
 */
export function getCountryNameDe(countryCode: string, locale: Locale = 'de'): string {
  return getCountryName(countryCode, locale);
}

/**
 * Prüft, ob ein Event für die WSDC- & Pro-Event-Jahresübersicht relevant ist:
 * datiert (YYYY-MM-DD) und entweder WSDC-Festival oder redaktionell verifiziertes Pro-Event.
 */
export function isTimelineEligibleEvent(
  ev: Pick<WcsEvent, 'datum' | 'wsdc' | 'pro'>,
): boolean {
  if (!ev.datum || !/^\d{4}-\d{2}-\d{2}$/.test(ev.datum)) return false;
  return Boolean(ev.wsdc || isProEvent(ev));
}

function parseIsoUtc(isoDate: string): Date | null {
  const match = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatUtcIso(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Ordnet ein Datum (Fr, Sa oder So) dem Samstag desselben Wochenendes (YYYY-MM-DD) zu.
 * Für Mo–Do wird null zurückgegeben.
 */
export function getWeekendKey(isoDate: string): string | null {
  const d = parseIsoUtc(isoDate);
  if (!d) return null;
  const day = d.getUTCDay();
  if (day === 5) {
    d.setUTCDate(d.getUTCDate() + 1);
    return formatUtcIso(d);
  }
  if (day === 6) {
    return formatUtcIso(d);
  }
  if (day === 0) {
    d.setUTCDate(d.getUTCDate() - 1);
    return formatUtcIso(d);
  }
  return null;
}

export interface EventTimeRangeMinutes {
  startMin: number;
  endMin: number;
}

const TIME_RANGE_REGEX =
  /(\d{1,2})[:.](\d{2})\s*(?:Uhr\s*)?(?:–|—|-|bis)\s*(\d{1,2})[:.](\d{2})/gi;

function normalizeVenueKey(value: string | undefined): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function isWeekendBlockingEvent(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'> &
    Partial<Pick<WcsEvent, 'wsdc' | 'pro' | 'kategorie'>>,
): boolean {
  const span = getEventDateSpan(ev);
  return (
    span.length > 1 ||
    Boolean(ev.wsdc) ||
    Boolean(ev.pro && !ev.wsdc) ||
    ev.kategorie === 'festival'
  );
}

/**
 * Extrahiert ein einzelnes eindeutiges Zeitfenster (`HH:MM – HH:MM`) in Minuten seit 00:00 Uhr.
 * Gibt `null` zurück, wenn keine Endzeit angegeben ist oder mehrere Zeitfenster vorkommen
 * (konservativer Fallback, damit keine echten Konflikte übersehen werden).
 */
export function parseEventTimeRangeMinutes(uhrzeit: string | undefined): EventTimeRangeMinutes | null {
  if (!uhrzeit) return null;
  const matches = Array.from(uhrzeit.matchAll(TIME_RANGE_REGEX));
  if (matches.length !== 1) return null;

  const [, sh, sm, eh, em] = matches[0];
  const startH = Number(sh);
  const startM = Number(sm);
  const endH = Number(eh);
  const endM = Number(em);
  if (
    startH > 23 ||
    startM > 59 ||
    endH > 24 ||
    endM > 59 ||
    (endH === 24 && endM > 0)
  ) {
    return null;
  }

  const startMin = startH * 60 + startM;
  let endMin = endH * 60 + endM;
  if (endMin <= startMin) {
    endMin += 24 * 60;
  }
  return { startMin, endMin };
}

/**
 * Prüft, ob zwei eintägige Termine am selben Tag zeitlich konfliktfrei hintereinander liegen:
 * - Nur für eintägige, nicht-wochenendblockierende Termine mit eindeutigem Start- & Endzeitpunkt.
 * - Gleicher Veranstalter oder gleicher Ort: 0 min Puffer (direkt hintereinander besuchbar, z. B. Kurse).
 * - Gleiche Stadt (anderer Ort): mind. 30 min Wechselpuffer.
 * - Unterschiedliche Städte: mind. 90 min Fahrzeitpuffer.
 */
export function areSameDayEventsTimeCompatible(
  a: Pick<WcsEvent, 'datum' | 'endDatum' | 'uhrzeit' | 'veranstalter' | 'ort' | 'region'> &
    Partial<Pick<WcsEvent, 'wsdc' | 'pro' | 'kategorie'>>,
  b: Pick<WcsEvent, 'datum' | 'endDatum' | 'uhrzeit' | 'veranstalter' | 'ort' | 'region'> &
    Partial<Pick<WcsEvent, 'wsdc' | 'pro' | 'kategorie'>>,
): boolean {
  if (isWeekendBlockingEvent(a) || isWeekendBlockingEvent(b)) return false;

  const rangeA = parseEventTimeRangeMinutes(a.uhrzeit);
  const rangeB = parseEventTimeRangeMinutes(b.uhrzeit);
  if (!rangeA || !rangeB) return false;

  let gapMin: number;
  if (rangeA.endMin <= rangeB.startMin) {
    gapMin = rangeB.startMin - rangeA.endMin;
  } else if (rangeB.endMin <= rangeA.startMin) {
    gapMin = rangeA.startMin - rangeB.endMin;
  } else {
    return false;
  }

  const orgA = normalizeVenueKey(a.veranstalter);
  const orgB = normalizeVenueKey(b.veranstalter);
  const ortA = normalizeVenueKey(a.ort);
  const ortB = normalizeVenueKey(b.ort);
  if ((orgA && orgA === orgB) || (ortA && ortA === ortB)) {
    return gapMin >= 0;
  }

  const cityA = normalizeVenueKey(a.region);
  const cityB = normalizeVenueKey(b.region);
  if (cityA && cityA === cityB) {
    return gapMin >= 30;
  }

  return gapMin >= 90;
}

/**
 * Erzeugt alle Überschneidungs-Schlüssel für ein Event:
 * - exakte Kalendertage (`d:YYYY-MM-DD`) für alle Termine
 * - berührte Wochenenden (`w:YYYY-MM-DD`, normiert auf den Samstag) nur für Mehrtages-Events,
 *   Festivals sowie WSDC-/Pro-Events – damit zwei eintägige regionale Termine an verschiedenen
 *   Tagen desselben Wochenendes (z. B. Freitag vs. Sonntag) nicht fälschlich als Konflikt gelten.
 */
export function getEventOverlapKeys(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'> &
    Partial<Pick<WcsEvent, 'wsdc' | 'pro' | 'kategorie'>>,
): Set<string> {
  const keys = new Set<string>();
  const span = getEventDateSpan(ev);
  const isWeekendBlocking = isWeekendBlockingEvent(ev);

  for (const iso of span) {
    keys.add(`d:${iso}`);
    if (isWeekendBlocking) {
      const wk = getWeekendKey(iso);
      if (wk) keys.add(`w:${wk}`);
    }
  }
  return keys;
}

interface OccurrenceConflictMeta {
  id: string;
  parentId: string;
  weekendBlocking: boolean;
  timeRange: EventTimeRangeMinutes | null;
  orgKey: string;
  ortKey: string;
  cityKey: string;
}

function arePrecomputedSameDayCompatible(
  a: OccurrenceConflictMeta,
  b: OccurrenceConflictMeta,
): boolean {
  if (a.weekendBlocking || b.weekendBlocking || !a.timeRange || !b.timeRange) return false;

  let gapMin: number;
  if (a.timeRange.endMin <= b.timeRange.startMin) {
    gapMin = b.timeRange.startMin - a.timeRange.endMin;
  } else if (b.timeRange.endMin <= a.timeRange.startMin) {
    gapMin = a.timeRange.startMin - b.timeRange.endMin;
  } else {
    return false;
  }

  if ((a.orgKey && a.orgKey === b.orgKey) || (a.ortKey && a.ortKey === b.ortKey)) {
    return gapMin >= 0;
  }
  if (a.cityKey && a.cityKey === b.cityKey) {
    return gapMin >= 30;
  }
  return gapMin >= 90;
}

/**
 * Erkennt Termin- und Wochenend-Überschneidungen auf Basis konkreter Timeline-Instanzen
 * (inkl. expandierter Monats-Serien und befristeter Kurstermine). Schlüssel ist `instanceKey`.
 */
export function detectTimelineOccurrenceConflicts(
  occurrences: readonly TimelineOccurrence[],
): Map<string, TimelineConflictInfo> {
  const n = occurrences.length;
  const bucketMap = new Map<string, number[]>();
  const eventKeys: string[][] = new Array(n);
  const meta: OccurrenceConflictMeta[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const ev = occurrences[i].event;
    const span = getEventDateSpan(ev);
    const weekendBlocking =
      span.length > 1 ||
      Boolean(ev.wsdc) ||
      Boolean(ev.pro && !ev.wsdc) ||
      ev.kategorie === 'festival';

    meta[i] = {
      id: ev.id,
      parentId: ev.parentId || '',
      weekendBlocking,
      timeRange: weekendBlocking ? null : parseEventTimeRangeMinutes(ev.uhrzeit),
      orgKey: weekendBlocking ? '' : normalizeVenueKey(ev.veranstalter),
      ortKey: weekendBlocking ? '' : normalizeVenueKey(ev.ort),
      cityKey: weekendBlocking ? '' : normalizeVenueKey(ev.region),
    };

    const keys: string[] = [];
    let seenWeekends: Set<string> | null = null;
    for (let s = 0; s < span.length; s++) {
      const iso = span[s];
      const dayKey = `d:${iso}`;
      keys.push(dayKey);
      let list = bucketMap.get(dayKey);
      if (!list) {
        list = [];
        bucketMap.set(dayKey, list);
      }
      list.push(i);

      if (weekendBlocking) {
        const wk = getWeekendKey(iso);
        if (wk) {
          if (span.length > 1) {
            if (!seenWeekends) seenWeekends = new Set<string>();
            if (seenWeekends.has(wk)) continue;
            seenWeekends.add(wk);
          }
          const wkKey = `w:${wk}`;
          keys.push(wkKey);
          let wkList = bucketMap.get(wkKey);
          if (!wkList) {
            wkList = [];
            bucketMap.set(wkKey, wkList);
          }
          wkList.push(i);
        }
      }
    }
    eventKeys[i] = keys;
  }

  const peerCache: Array<TimelineConflictPeer | undefined> = new Array(n);
  const getPeer = (idx: number): TimelineConflictPeer => {
    const cached = peerCache[idx];
    if (cached) return cached;
    const peer = occurrences[idx].event;
    const cc = resolveEventCountryCode(peer);
    const built: TimelineConflictPeer = {
      id: peer.id,
      titel: peer.titel,
      city: getCleanCityName(peer),
      countryCode: cc,
      countryFlag: getCountryFlag(cc),
      wsdc: peer.wsdc,
      pro: isProEvent(peer),
    };
    peerCache[idx] = built;
    return built;
  };

  const conflicts = new Map<string, TimelineConflictInfo>();

  for (let i = 0; i < n; i++) {
    const currentOcc = occurrences[i];
    const currentMeta = meta[i];
    const keys = eventKeys[i];
    let hasWeekendCollision = false;

    if (keys.length === 1) {
      const key = keys[0];
      const indices = bucketMap.get(key);
      if (!indices || indices.length < 2) continue;
      const seenPeerIds = new Set<string>();
      const peerIndices: number[] = [];
      for (let k = 0; k < indices.length; k++) {
        const idx = indices[k];
        if (idx === i) continue;
        const peerMeta = meta[idx];
        if (peerMeta.id === currentMeta.id) continue;
        if (
          (currentMeta.parentId && currentMeta.parentId === peerMeta.id) ||
          (peerMeta.parentId && peerMeta.parentId === currentMeta.id)
        ) {
          continue;
        }
        if (arePrecomputedSameDayCompatible(currentMeta, peerMeta)) {
          continue;
        }
        if (!seenPeerIds.has(peerMeta.id)) {
          seenPeerIds.add(peerMeta.id);
          peerIndices.push(idx);
        }
      }
      if (peerIndices.length === 0) continue;
      const sortedPeers = peerIndices.map(getPeer);
      conflicts.set(currentOcc.instanceKey, { peers: sortedPeers, sameWeekend: false });
      continue;
    }

    const peerIndices = new Set<number>();
    const seenPeerIds = new Set<string>();

    for (let j = 0; j < keys.length; j++) {
      const key = keys[j];
      const indices = bucketMap.get(key);
      if (!indices || indices.length < 2) continue;
      const isDayKey = key.charCodeAt(0) === 100; // 'd'
      for (let k = 0; k < indices.length; k++) {
        const idx = indices[k];
        if (idx === i) continue;
        const peerMeta = meta[idx];
        if (peerMeta.id === currentMeta.id) continue;
        if (
          (currentMeta.parentId && currentMeta.parentId === peerMeta.id) ||
          (peerMeta.parentId && peerMeta.parentId === currentMeta.id)
        ) {
          continue;
        }
        if (isDayKey && arePrecomputedSameDayCompatible(currentMeta, peerMeta)) {
          continue;
        }
        if (!isDayKey) hasWeekendCollision = true;
        if (!seenPeerIds.has(peerMeta.id)) {
          seenPeerIds.add(peerMeta.id);
          peerIndices.add(idx);
        }
      }
    }

    if (peerIndices.size === 0) continue;

    const sortedPeers = Array.from(peerIndices)
      .sort((a, b) => a - b)
      .map(getPeer);

    conflicts.set(currentOcc.instanceKey, { peers: sortedPeers, sameWeekend: hasWeekendCollision });
  }

  return conflicts;
}

/**
 * Erkennt Termin- und Wochenend-Überschneidungen innerhalb einer Liste sichtbarer Timeline-Events.
 */
export function detectTimelineConflicts(
  events: readonly WcsEvent[],
): Map<string, TimelineConflictInfo> {
  const occurrences: TimelineOccurrence[] = events.map((ev) => ({
    instanceKey: ev.id,
    event: ev,
    sourceEvent: ev,
  }));
  return detectTimelineOccurrenceConflicts(occurrences);
}

/**
 * Formatiert den kompakten Datums-Block einer Timeline-Zeile (z. B. `22.–24.01.` + `Fr–So`).
 */
export function formatTimelineDateBadge(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'>,
  locale: PublicLocale = 'de',
): TimelineDateBadge {
  const start = parseIsoUtc(ev.datum);
  if (!start) return { dateText: ev.datum || '—', weekdayText: '' };

  const sd = String(start.getUTCDate()).padStart(2, '0');
  const sm = String(start.getUTCMonth() + 1).padStart(2, '0');
  const weekdays = getWeekdayShortNames(locale);
  const monthsShort = getMonthShortNames(locale);
  const sDay = weekdays[start.getUTCDay()];
  const sMon = monthsShort[start.getUTCMonth()] ?? sm;

  if (ev.endDatum && ev.endDatum > ev.datum) {
    const end = parseIsoUtc(ev.endDatum);
    if (end) {
      const ed = String(end.getUTCDate()).padStart(2, '0');
      const em = String(end.getUTCMonth() + 1).padStart(2, '0');
      const eDay = weekdays[end.getUTCDay()];
      const eMon = monthsShort[end.getUTCMonth()] ?? em;
      const sameMonth =
        start.getUTCMonth() === end.getUTCMonth() &&
        start.getUTCFullYear() === end.getUTCFullYear();
      const dateText =
        locale === 'de'
          ? sameMonth
            ? `${sd}.–${ed}.${sm}.`
            : `${sd}.${sm}.–${ed}.${em}.`
          : sameMonth
            ? `${start.getUTCDate()}–${end.getUTCDate()} ${sMon}`
            : `${start.getUTCDate()} ${sMon}–${end.getUTCDate()} ${eMon}`;
      return {
        dateText,
        weekdayText: `${sDay}–${eDay}`,
      };
    }
  }

  return {
    dateText: locale === 'de' ? `${sd}.${sm}.` : `${start.getUTCDate()} ${sMon}`,
    weekdayText: sDay,
  };
}

/**
 * Liefert alle Jahre, für die passende Timeline-Events vorliegen (aufsteigend sortiert).
 */
export function getAvailableTimelineYears(
  events: readonly WcsEvent[],
  region?: WsdcRegion,
  type?: TimelineTypeFilter,
): number[] {
  const years = new Set<number>();
  for (const ev of events) {
    if (!isTimelineEligibleEvent(ev)) continue;
    if (type === 'wsdc' && !ev.wsdc) continue;
    if (type === 'pro' && !isProEvent(ev)) continue;
    if (region && !eventMatchesWsdcRegion(ev, region)) continue;
    const year = Number(ev.datum.slice(0, 4));
    if (Number.isFinite(year)) years.add(year);
  }
  return Array.from(years).sort((a, b) => a - b);
}

function eventMatchesTimelineSearch(ev: WcsEvent, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const cc = resolveEventCountryCode(ev);
  const haystack = [
    ev.titel,
    ev.ort,
    ev.regionLabel,
    ev.veranstalter,
    ev.trainer ?? '',
    ev.ticketStatus ?? '',
    cc,
    getCountryNameDe(cc),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

/**
 * Filtert und sortiert alle WSDC- & Pro-Events für die Jahres-Timeline.
 */
export function filterTimelineEvents(
  events: readonly WcsEvent[],
  filter: TimelineFilterState,
): WcsEvent[] {
  return events
    .filter((ev) => {
      if (!isTimelineEligibleEvent(ev)) return false;
      if (filter.type === 'wsdc' && !ev.wsdc) return false;
      if (filter.type === 'pro' && !isProEvent(ev)) return false;
      if (!eventMatchesWsdcRegion(ev, filter.region)) return false;
      if (filter.year !== 'all' && Number(ev.datum.slice(0, 4)) !== filter.year) return false;
      if (filter.search && !eventMatchesTimelineSearch(ev, filter.search)) return false;
      return true;
    })
    .sort((a, b) => {
      const byStart = a.datum.localeCompare(b.datum);
      if (byStart !== 0) return byStart;
      const byEnd = (a.endDatum || a.datum).localeCompare(b.endDatum || b.datum);
      if (byEnd !== 0) return byEnd;
      return a.titel.localeCompare(b.titel, 'de');
    });
}

const DEFAULT_MONTHLY_HORIZON_MONTHS = 9;
const DEFAULT_WEEKLY_HORIZON_MONTHS = 3;
const MAX_BOUNDED_COURSE_MONTHS = 18;

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
}

function expandMonthlyOccurrences(
  ev: WcsEvent,
  todayIso: string,
  horizonMonths: number,
  locale: PublicLocale = 'de',
): TimelineOccurrence[] {
  const minIso =
    isIsoDate(ev.datum) && (!todayIso || ev.datum > todayIso) ? ev.datum : todayIso || ev.datum;
  if (!isIsoDate(minIso)) return [];

  const startYear = Number(minIso.slice(0, 4));
  const startMonthIndex = Number(minIso.slice(5, 7)) - 1;
  const endBound = isIsoDate(ev.endDatum) ? ev.endDatum : '';
  const result: TimelineOccurrence[] = [];

  for (let offset = 0; offset < horizonMonths; offset++) {
    const totalMonths = startYear * 12 + startMonthIndex + offset;
    const y = Math.floor(totalMonths / 12);
    const m = totalMonths % 12;
    const monthStart = `${y}-${String(m + 1).padStart(2, '0')}-01`;
    if (endBound && monthStart > endBound) break;

    const dates = getEventDatesInMonth(ev, y, m, minIso);
    for (const iso of dates) {
      if (iso < minIso) continue;
      if (endBound && iso > endBound) continue;
      result.push({
        instanceKey: `${ev.id}@${iso}`,
        event: { ...ev, datum: iso, endDatum: '', wiederholung: '' },
        sourceEvent: ev,
        occurrenceLabel: pickPublic(
          { de: 'Monatlich', en: 'Monthly', fr: 'Mensuel', pl: 'Co miesiąc' },
          locale,
        ),
      });
    }
  }
  return result;
}

function expandBoundedWeeklyOccurrences(
  ev: WcsEvent,
  todayIso: string,
  locale: PublicLocale = 'de',
): TimelineOccurrence[] {
  if (!isIsoDate(ev.datum) || !isIsoDate(ev.endDatum) || ev.endDatum < ev.datum) {
    return [];
  }

  const startYear = Number(ev.datum.slice(0, 4));
  const startMonthIndex = Number(ev.datum.slice(5, 7)) - 1;
  const endYear = Number(ev.endDatum.slice(0, 4));
  const endMonthIndex = Number(ev.endDatum.slice(5, 7)) - 1;
  const spanMonths = Math.min(
    MAX_BOUNDED_COURSE_MONTHS,
    Math.max(1, (endYear - startYear) * 12 + (endMonthIndex - startMonthIndex) + 1),
  );

  const allDates: string[] = [];
  for (let offset = 0; offset < spanMonths; offset++) {
    const totalMonths = startYear * 12 + startMonthIndex + offset;
    const y = Math.floor(totalMonths / 12);
    const m = totalMonths % 12;
    const dates = getEventDatesInMonth(ev, y, m, ev.datum);
    for (const iso of dates) {
      allDates.push(iso);
    }
  }

  const totalCount = allDates.length;
  const result: TimelineOccurrence[] = [];
  for (let i = 0; i < totalCount; i++) {
    const iso = allDates[i];
    if (todayIso && iso < todayIso) continue;
    result.push({
      instanceKey: `${ev.id}@${iso}`,
      event: { ...ev, datum: iso, endDatum: '', wiederholung: '' },
      sourceEvent: ev,
      occurrenceLabel:
        totalCount > 1
          ? pickPublic(
              {
                de: `Termin ${i + 1}/${totalCount}`,
                en: `Session ${i + 1}/${totalCount}`,
                fr: `Séance ${i + 1}/${totalCount}`,
                pl: `Zajęcia ${i + 1}/${totalCount}`,
              },
              locale,
            )
          : undefined,
    });
  }
  return result;
}

function expandUnboundedWeeklyOccurrences(
  ev: WcsEvent,
  todayIso: string,
  horizonMonths: number,
  locale: PublicLocale = 'de',
): TimelineOccurrence[] {
  const minIso =
    isIsoDate(ev.datum) && (!todayIso || ev.datum > todayIso) ? ev.datum : todayIso || ev.datum;
  if (!isIsoDate(minIso)) return [];

  const startYear = Number(minIso.slice(0, 4));
  const startMonthIndex = Number(minIso.slice(5, 7)) - 1;
  const result: TimelineOccurrence[] = [];

  for (let offset = 0; offset < horizonMonths; offset++) {
    const totalMonths = startYear * 12 + startMonthIndex + offset;
    const y = Math.floor(totalMonths / 12);
    const m = totalMonths % 12;
    const dates = getEventDatesInMonth(ev, y, m, minIso);
    for (const iso of dates) {
      if (iso < minIso) continue;
      result.push({
        instanceKey: `${ev.id}@${iso}`,
        event: { ...ev, datum: iso, endDatum: '', wiederholung: '' },
        sourceEvent: ev,
        occurrenceLabel: pickPublic(
          { de: 'Wöchentlich', en: 'Weekly', fr: 'Hebdomadaire', pl: 'Co tydzień' },
          locale,
        ),
      });
    }
  }
  return result;
}

/**
 * Bereitet eine bereits über die gemeinsame Filterleiste gefilterte Event-Liste
 * für die Monats-Timeline auf (alle datierten Events: regional, Pro & WSDC):
 * - Monatliche Serien (`monthly-nth`, z. B. „Jeden 3. Freitag im Monat“) werden automatisch
 *   für die nächsten ~9 Monate auf konkrete Einzeltermine ausgerollt.
 * - Befristete wöchentliche Kurse (`weekly` mit Start- & Enddatum) werden bei
 *   `includeRecurring = true` auf alle tatsächlichen Kurstermine (`Termin X/Y`) ausgerollt.
 * - Unbefristete wöchentliche Kurse (`weekly` ohne Enddatum) werden bei
 *   `includeRecurring = true` für die nächsten ~3 Monate auf konkrete Einzeltermine
 *   (`Wöchentlich`) ausgerollt, sodass sie inkl. Konflikterkennung in der Timeline erscheinen
 *   und über den Kategorie-Filter `Kurse` jederzeit ein-/ausblendbar sind.
 */
export function prepareTimelineEvents(
  events: readonly WcsEvent[],
  options?: {
    year?: number | 'all';
    includeRecurring?: boolean;
    todayIso?: string;
    monthlyHorizonMonths?: number;
    weeklyHorizonMonths?: number;
    locale?: PublicLocale;
  },
): {
  items: TimelineOccurrence[];
  hiddenRecurringCount: number;
  hiddenUndatedCount: number;
} {
  const year = options?.year ?? 'all';
  const includeRecurring = options?.includeRecurring ?? false;
  const todayIso = options?.todayIso ?? getTodayIso();
  const monthlyHorizonMonths = options?.monthlyHorizonMonths ?? DEFAULT_MONTHLY_HORIZON_MONTHS;
  const weeklyHorizonMonths = options?.weeklyHorizonMonths ?? DEFAULT_WEEKLY_HORIZON_MONTHS;
  const locale = options?.locale ?? 'de';
  let hiddenRecurringCount = 0;
  let hiddenUndatedCount = 0;
  const items: TimelineOccurrence[] = [];

  for (const ev of events) {
    const rule = ev.wiederholung ? parseRecurrenceRule(ev.wiederholung) : null;

    if (rule?.kind === 'monthly-nth') {
      const expanded = expandMonthlyOccurrences(ev, todayIso, monthlyHorizonMonths, locale);
      for (const occ of expanded) {
        if (year !== 'all' && Number(occ.event.datum.slice(0, 4)) !== year) continue;
        items.push(occ);
      }
      continue;
    }

    if (rule?.kind === 'weekly') {
      const hasBoundedRange =
        isIsoDate(ev.datum) && isIsoDate(ev.endDatum) && ev.endDatum >= ev.datum;
      const expanded = (
        hasBoundedRange
          ? expandBoundedWeeklyOccurrences(ev, todayIso, locale)
          : expandUnboundedWeeklyOccurrences(ev, todayIso, weeklyHorizonMonths, locale)
      ).filter((occ) => year === 'all' || Number(occ.event.datum.slice(0, 4)) === year);
      if (expanded.length === 0) continue;
      if (!includeRecurring) {
        hiddenRecurringCount += 1;
        continue;
      }
      for (const occ of expanded) {
        items.push(occ);
      }
      continue;
    }

    if (!isIsoDate(ev.datum)) {
      hiddenUndatedCount += 1;
      continue;
    }
    if (year !== 'all' && Number(ev.datum.slice(0, 4)) !== year) {
      continue;
    }
    items.push({
      instanceKey: `${ev.id}@${ev.datum}`,
      event: ev,
      sourceEvent: ev,
    });
  }

  items.sort((a, b) => {
    const byStart = a.event.datum.localeCompare(b.event.datum);
    if (byStart !== 0) return byStart;
    const byEnd = (a.event.endDatum || a.event.datum).localeCompare(
      b.event.endDatum || b.event.datum,
    );
    if (byEnd !== 0) return byEnd;
    return a.event.titel.localeCompare(b.event.titel, 'de');
  });

  return { items, hiddenRecurringCount, hiddenUndatedCount };
}

/**
 * Liefert alle Jahre, für die datierte Events (inkl. ausgerollter Serien) vorliegen.
 */
export function getTimelineYearsFromEvents(
  events: readonly WcsEvent[],
  includeRecurring = false,
  todayIso?: string,
): number[] {
  const prepared = prepareTimelineEvents(events, {
    year: 'all',
    includeRecurring,
    todayIso,
  });
  const years = new Set<number>();
  for (const occ of prepared.items) {
    const yr = Number(occ.event.datum.slice(0, 4));
    if (Number.isFinite(yr)) years.add(yr);
  }
  return Array.from(years).sort((a, b) => a - b);
}

function isTimelineOccurrence(entry: WcsEvent | TimelineOccurrence): entry is TimelineOccurrence {
  return 'sourceEvent' in entry && 'instanceKey' in entry;
}

/**
 * Gruppiert gefilterte Timeline-Events oder ausgerollte Timeline-Instanzen nach Monaten (YYYY-MM)
 * inkl. Überschneidungserkennung.
 */
export function groupTimelineEventsByMonth(
  entries: readonly (WcsEvent | TimelineOccurrence)[],
  locale: PublicLocale = 'de',
): TimelineMonthGroup[] {
  const occurrences: TimelineOccurrence[] = entries.map((entry) =>
    isTimelineOccurrence(entry)
      ? entry
      : {
          instanceKey: `${entry.id}@${entry.datum}`,
          event: entry,
          sourceEvent: entry,
        },
  );
  const conflicts = detectTimelineOccurrenceConflicts(occurrences);
  const groupMap = new Map<string, TimelineMonthGroup>();

  for (const occ of occurrences) {
    const ev = occ.event;
    const match = ev.datum.match(/^(\d{4})-(\d{2})-\d{2}$/);
    if (!match) continue;
    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    const monthKey = `${match[1]}-${match[2]}`;

    let group = groupMap.get(monthKey);
    if (!group) {
      group = {
        monthKey,
        year,
        monthIndex,
        label: `${getMonthNames(locale)[monthIndex] ?? match[2]} ${year}`,
        shortLabel: `${getMonthShortNames(locale)[monthIndex] ?? match[2]} ${String(year).slice(-2)}`,
        items: [],
        regionalCount: 0,
        wsdcCount: 0,
        proCount: 0,
        conflictCount: 0,
      };
      groupMap.set(monthKey, group);
    }

    const countryCode = resolveEventCountryCode(ev);
    const conflict = conflicts.get(occ.instanceKey) ?? null;

    group.items.push({
      instanceKey: occ.instanceKey,
      event: ev,
      sourceEvent: occ.sourceEvent,
      occurrenceLabel: occ.occurrenceLabel,
      countryCode,
      countryFlag: getCountryFlag(countryCode),
      countryName: getCountryName(countryCode, locale === 'de' ? 'de' : 'en'),
      city: getCleanCityName(ev),
      dateBadge: formatTimelineDateBadge(ev, locale),
      conflict,
    });

    if (ev.wsdc) group.wsdcCount += 1;
    else if (isProEvent(ev)) group.proCount += 1;
    else group.regionalCount += 1;
    if (conflict) group.conflictCount += 1;
  }

  return Array.from(groupMap.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
}

/**
 * Fasst aufeinanderfolgende konkurrierende Termine innerhalb eines Monats zu kompakten
 * Überschneidungs-Clustern zusammen, damit keine redundanten gegenseitigen Hinweistexte
 * in jeder Einzelkarte wiederholt werden müssen.
 */
export function buildTimelineMonthBlocks(
  items: readonly TimelineEventItem[],
): TimelineMonthBlock[] {
  const blocks: TimelineMonthBlock[] = [];
  let i = 0;

  while (i < items.length) {
    const current = items[i];
    if (!current.conflict) {
      blocks.push({ kind: 'single', item: current });
      i += 1;
      continue;
    }

    const cluster: TimelineEventItem[] = [current];
    const clusterIds = new Set<string>([current.event.id]);
    const clusterPeerIds = new Set<string>();
    for (const p of current.conflict.peers) clusterPeerIds.add(p.id);
    let j = i + 1;

    while (j < items.length) {
      const candidate = items[j];
      if (!candidate.conflict) break;
      const connectsToCluster =
        clusterPeerIds.has(candidate.event.id) ||
        candidate.conflict.peers.some((p) => clusterIds.has(p.id));
      if (!connectsToCluster) break;
      cluster.push(candidate);
      clusterIds.add(candidate.event.id);
      for (const p of candidate.conflict.peers) clusterPeerIds.add(p.id);
      j += 1;
    }

    if (cluster.length >= 2) {
      const sameWeekend = cluster.some((m) => m.conflict?.sameWeekend);
      blocks.push({
        kind: 'conflict-cluster',
        key: cluster.map((m) => m.instanceKey).join('+'),
        sameWeekend,
        items: cluster,
      });
    } else {
      blocks.push({ kind: 'single', item: current });
    }
    i = j;
  }

  return blocks;
}

export interface SlicedTimelineMonthGroup {
  group: TimelineMonthGroup;
  blocks: TimelineMonthBlock[];
  renderedCount: number;
}

export interface SlicedTimelineResult {
  months: SlicedTimelineMonthGroup[];
  renderedCount: number;
}

/**
 * Begrenzt nach Monaten gruppierte Timeline-Blöcke deterministisch auf maximal `limit`
 * gerenderte Einträge (für progressives „Weitere 50 anzeigen“-Paging).
 */
export function sliceTimelineMonthBlocks(
  monthBlocks: ReadonlyArray<{ group: TimelineMonthGroup; blocks: readonly TimelineMonthBlock[] }>,
  limit: number,
): SlicedTimelineResult {
  let remaining = Math.max(0, limit);
  const months: SlicedTimelineMonthGroup[] = [];
  let renderedCount = 0;

  for (const entry of monthBlocks) {
    if (remaining <= 0) break;
    const outBlocks: TimelineMonthBlock[] = [];
    let monthRendered = 0;

    for (const block of entry.blocks) {
      if (remaining <= 0) break;
      if (block.kind === 'single') {
        outBlocks.push(block);
        monthRendered += 1;
        remaining -= 1;
      } else if (block.items.length <= remaining) {
        outBlocks.push(block);
        monthRendered += block.items.length;
        remaining -= block.items.length;
      } else {
        outBlocks.push({
          ...block,
          items: block.items.slice(0, remaining),
          totalCount: block.items.length,
        });
        monthRendered += remaining;
        remaining = 0;
      }
    }

    if (monthRendered > 0) {
      months.push({ group: entry.group, blocks: outBlocks, renderedCount: monthRendered });
      renderedCount += monthRendered;
    }
  }

  return { months, renderedCount };
}

export interface TimelineFacetCounts {
  byType: Record<TimelineTypeFilter, number>;
  byRegion: Record<WsdcRegion, number>;
}

/**
 * Berechnet Live-Zähler für Typ- und Raum-Filter der Jahres-Timeline.
 */
export function getTimelineFacetCounts(
  events: readonly WcsEvent[],
  filter: TimelineFilterState,
): TimelineFacetCounts {
  const eligible = events.filter((ev) => {
    if (!isTimelineEligibleEvent(ev)) return false;
    if (filter.year !== 'all' && Number(ev.datum.slice(0, 4)) !== filter.year) return false;
    if (filter.search && !eventMatchesTimelineSearch(ev, filter.search)) return false;
    return true;
  });

  const inRegion = eligible.filter((ev) => eventMatchesWsdcRegion(ev, filter.region));
  const byType: Record<TimelineTypeFilter, number> = {
    all: inRegion.length,
    wsdc: inRegion.filter((ev) => ev.wsdc).length,
    pro: inRegion.filter((ev) => isProEvent(ev)).length,
  };

  const inType = eligible.filter((ev) => {
    if (filter.type === 'wsdc') return ev.wsdc;
    if (filter.type === 'pro') return isProEvent(ev);
    return true;
  });
  const byRegion: Record<WsdcRegion, number> = {
    de: inType.filter((ev) => eventMatchesWsdcRegion(ev, 'de')).length,
    dach: inType.filter((ev) => eventMatchesWsdcRegion(ev, 'dach')).length,
    eu: inType.filter((ev) => eventMatchesWsdcRegion(ev, 'eu')).length,
    all: inType.length,
  };

  return { byType, byRegion };
}

/**
 * Liest den Timeline-Filterzustand aus einem URL-Query-String (z. B. ?type=wsdc&region=de&year=2027).
 */
export function readTimelineFilterFromSearch(search: string): TimelineFilterState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawType = (params.get('type') || '').toLowerCase();
  const type: TimelineTypeFilter =
    rawType === 'wsdc' || rawType === 'pro' || rawType === 'all'
      ? rawType
      : DEFAULT_TIMELINE_FILTER.type;

  const rawRegion = (params.get('region') || '').toLowerCase();
  const region: WsdcRegion =
    rawRegion === 'de' || rawRegion === 'dach' || rawRegion === 'eu' || rawRegion === 'all'
      ? rawRegion
      : DEFAULT_TIMELINE_FILTER.region;

  const rawYear = (params.get('year') || '').trim();
  const parsedYear = /^\d{4}$/.test(rawYear) ? Number(rawYear) : null;
  const year: number | 'all' = parsedYear !== null ? parsedYear : 'all';

  const q = (params.get('q') || '').trim();

  return { type, region, year, search: q };
}

/**
 * Erzeugt einen kompakten URL-Query-String für den Timeline-Filterzustand.
 */
export function buildTimelineSearch(filter: TimelineFilterState): string {
  const params = new URLSearchParams();
  if (filter.type !== DEFAULT_TIMELINE_FILTER.type) params.set('type', filter.type);
  if (filter.region !== DEFAULT_TIMELINE_FILTER.region) params.set('region', filter.region);
  if (filter.year !== 'all') params.set('year', String(filter.year));
  if (filter.search.trim()) params.set('q', filter.search.trim());
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}
