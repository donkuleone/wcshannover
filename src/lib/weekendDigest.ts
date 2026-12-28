import { ACTIVE_BRAND, type BrandConfig } from '../brands/index.ts';
import { eventOccursOnDate } from './filter.ts';
import { cleanRegionLabel, formatCityDisplayName } from './geo.ts';
import { getMonthShortNames, getWeekdayShortNames, pickPublic, type Locale, type PublicLocale } from './i18n.ts';
import { getCityLandingPath } from './landingPages.ts';
import { getEventDetailUrl } from './seo.ts';
import type { WcsEvent } from './types.ts';

export type DigestMode = 'weekend' | 'next7days' | 'next14days' | 'next30days' | 'all';

export const DIGEST_MAX_ITEMS: Record<DigestMode, number> = {
  weekend: 12,
  next7days: 12,
  next14days: 18,
  next30days: 25,
  all: 40,
};

export function getDigestMaxItems(mode: DigestMode): number {
  return DIGEST_MAX_ITEMS[mode] ?? DEFAULT_MAX_ITEMS;
}

export interface DigestWindow {
  mode: DigestMode;
  startIso: string;
  endIso: string;
}

export interface DigestEventEntry {
  event: WcsEvent;
  /** First relevant ISO date (YYYY-MM-DD) inside the selected window. */
  occurrenceIso: string;
  /** Optional short span label for multi-day events, e.g. "Fr–So" or "Fri–Sun". */
  spanLabel: string;
  /** Extracted HH:MM start time or empty string. */
  timeLabel: string;
  /** Compact city / venue label. */
  placeLabel: string;
  /** Optional single status/category tag (WSDC, Pro, Ausverkauft, Abgesagt, ...). */
  tag: string;
  /** Optional direct URL to the event detail page or official website. */
  eventUrl: string | null;
}

export interface DigestDayGroup {
  isoDate: string;
  heading: string;
  entries: DigestEventEntry[];
}

export interface DigestSelection {
  window: DigestWindow;
  groups: DigestDayGroup[];
  totalCount: number;
  shownCount: number;
  omittedCount: number;
}

export interface SelectDigestOptions {
  maxItems?: number;
  partiesOnly?: boolean;
  locale?: PublicLocale;
  brand?: BrandConfig;
}

export interface FormatDigestMeta {
  locale: PublicLocale;
  brand?: BrandConfig;
  footerUrl: string;
  /** Area label shown in the header, e.g. "Hannover & Region" or "Berlin & Area". */
  areaLabel?: string;
  includeEventLinks?: boolean;
  /** Formats the message as a personal shared watchlist ("Mein WCS-Plan"). */
  isWatchlist?: boolean;
  /** Optional short invite line prepended above the heading. */
  introLine?: string;
}

const DEFAULT_MAX_ITEMS = 12;

const WEEKDAYS_LONG_DE = [
  'Sonntag',
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
];
const WEEKDAYS_SHORT_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WEEKDAYS_LONG_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const WEEKDAYS_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseIsoDateLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDaysLocal(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * Resolves the local date window for the WhatsApp digest.
 * - `weekend`: Mon–Thu -> upcoming Fri–Sun; Fri–Sun -> today–Sun
 * - `next7days` / `next14days` / `next30days`: today through today + N days (inclusive)
 */
export function resolveDigestWindow(now: Date, mode: DigestMode): DigestWindow {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startIso = toLocalIsoDate(today);

  if (mode === 'all') {
    return {
      mode,
      startIso,
      endIso: '9999-12-31',
    };
  }

  if (mode === 'next7days' || mode === 'next14days' || mode === 'next30days') {
    const days = mode === 'next7days' ? 7 : mode === 'next14days' ? 14 : 30;
    return {
      mode,
      startIso,
      endIso: toLocalIsoDate(addDaysLocal(today, days)),
    };
  }

  const jsDay = today.getDay(); // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
  if (jsDay >= 1 && jsDay <= 4) {
    const daysToFriday = 5 - jsDay;
    const friday = addDaysLocal(today, daysToFriday);
    const sunday = addDaysLocal(friday, 2);
    return {
      mode,
      startIso: toLocalIsoDate(friday),
      endIso: toLocalIsoDate(sunday),
    };
  }

  // Friday, Saturday, Sunday -> today through Sunday
  const daysToSunday = jsDay === 0 ? 0 : 7 - jsDay;
  return {
    mode,
    startIso,
    endIso: toLocalIsoDate(addDaysLocal(today, daysToSunday)),
  };
}

function enumerateIsoDates(startIso: string, endIso: string): string[] {
  const dates: string[] = [];
  let cursor = parseIsoDateLocal(startIso);
  const end = parseIsoDateLocal(endIso);
  for (let i = 0; i < 45 && cursor <= end; i += 1) {
    dates.push(toLocalIsoDate(cursor));
    cursor = addDaysLocal(cursor, 1);
  }
  return dates;
}

const WEEKDAYS_LONG_FR = [
  'Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi',
] as const;
const WEEKDAYS_LONG_PL = [
  'Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota',
] as const;

export function formatDayHeading(iso: string, locale: PublicLocale): string {
  const d = parseIsoDateLocal(iso);
  if (locale === 'en') {
    return `${WEEKDAYS_LONG_EN[d.getDay()]}, ${MONTHS_SHORT_EN[d.getMonth()]} ${d.getDate()}`;
  }
  if (locale === 'fr') {
    return `${WEEKDAYS_LONG_FR[d.getDay()]} ${d.getDate()} ${getMonthShortNames('fr')[d.getMonth()]}`;
  }
  if (locale === 'pl') {
    return `${WEEKDAYS_LONG_PL[d.getDay()]}, ${d.getDate()} ${getMonthShortNames('pl')[d.getMonth()]}`;
  }
  return `${WEEKDAYS_LONG_DE[d.getDay()]}, ${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.`;
}

export function formatWindowRangeLabel(window: DigestWindow, locale: PublicLocale): string {
  const start = parseIsoDateLocal(window.startIso);
  const end = parseIsoDateLocal(window.endIso);
  const wdNames = getWeekdayShortNames(locale);
  const monNames = getMonthShortNames(locale);
  if (window.startIso === window.endIso) {
    return locale === 'de'
      ? `${WEEKDAYS_SHORT_DE[start.getDay()]} ${pad2(start.getDate())}.${pad2(start.getMonth() + 1)}.`
      : `${wdNames[start.getDay()]} ${start.getDate()} ${monNames[start.getMonth()]}`;
  }
  if (locale === 'de') {
    return `${WEEKDAYS_SHORT_DE[start.getDay()]} ${pad2(start.getDate())}.${pad2(start.getMonth() + 1)}. – ${WEEKDAYS_SHORT_DE[end.getDay()]} ${pad2(end.getDate())}.${pad2(end.getMonth() + 1)}.`;
  }
  if (locale === 'en') {
    return `${WEEKDAYS_SHORT_EN[start.getDay()]} ${MONTHS_SHORT_EN[start.getMonth()]} ${start.getDate()} – ${WEEKDAYS_SHORT_EN[end.getDay()]} ${MONTHS_SHORT_EN[end.getMonth()]} ${end.getDate()}`;
  }
  return `${wdNames[start.getDay()]} ${start.getDate()} ${monNames[start.getMonth()]} – ${wdNames[end.getDay()]} ${end.getDate()} ${monNames[end.getMonth()]}`;
}

function extractStartTime(uhrzeit: string): string {
  const match = String(uhrzeit || '').match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!match) return '';
  return `${pad2(Number(match[1]))}:${match[2]}`;
}

function formatPlaceLabel(ev: WcsEvent): string {
  const city = cleanRegionLabel(ev.regionLabel) || (ev.region ? formatCityDisplayName(ev.region, '') : '');
  const venueRaw = (ev.ort || '').trim();
  if (city) {
    // Keep venue hint concise when clearly distinct from city (e.g. "Hannover (SPOKUSA)")
    const firstPart = venueRaw.split(',')[0]?.trim() || '';
    if (
      firstPart &&
      firstPart.length <= 24 &&
      !firstPart.toLowerCase().includes(city.toLowerCase()) &&
      !/\d/.test(firstPart)
    ) {
      return `${city} (${firstPart})`;
    }
    return city;
  }
  return venueRaw.split(',')[0]?.trim() || '';
}

function resolveCompactTag(ev: WcsEvent, locale: PublicLocale): string {
  const status = String(ev.ticketStatus || '')
    .trim()
    .toLowerCase();
  if (status.includes('abgesagt') || status.includes('cancel')) {
    return pickPublic(
      { de: 'Abgesagt', en: 'Cancelled', fr: 'Annulé', pl: 'Odwołane' },
      locale,
    );
  }
  if (status.includes('ausverkauft') || status.includes('sold out')) {
    return pickPublic(
      { de: 'Ausverkauft', en: 'Sold out', fr: 'Complet', pl: 'Wyprzedane' },
      locale,
    );
  }
  if (ev.wsdc) return 'WSDC';
  if (ev.pro) return 'Pro';
  if (status.includes('abendkasse') || status.includes('door')) {
    return pickPublic(
      { de: 'Abendkasse', en: 'Door tickets', fr: 'Billets sur place', pl: 'Bilety na miejscu' },
      locale,
    );
  }
  return '';
}

function buildMultiDaySpanLabel(ev: WcsEvent, locale: PublicLocale): string {
  if (ev.wiederholung) return '';
  if (!ev.datum || !ev.endDatum || ev.endDatum <= ev.datum) return '';
  const start = parseIsoDateLocal(ev.datum);
  const end = parseIsoDateLocal(ev.endDatum);
  const names = getWeekdayShortNames(locale);
  const startDay = names[start.getDay()];
  const endDay = names[end.getDay()];
  return startDay && endDay ? `${startDay}–${endDay}` : '';
}

function resolveEventUrl(ev: WcsEvent, locale: PublicLocale, brand: BrandConfig): string | null {
  const detailUrl = getEventDetailUrl(ev, locale, brand);
  if (detailUrl) return detailUrl;
  const external = (ev.website || ev.anmeldung || '').trim();
  return /^https?:\/\//i.test(external) ? external : null;
}

/**
 * Selects, deduplicates (multi-day events appear once), sorts, and groups events
 * inside the given digest window.
 */
export function selectDigestEvents(
  events: readonly WcsEvent[],
  window: DigestWindow,
  options: SelectDigestOptions = {},
): DigestSelection {
  const {
    maxItems = DEFAULT_MAX_ITEMS,
    partiesOnly = false,
    locale = 'de',
    brand = ACTIVE_BRAND,
  } = options;

  const days = window.mode === 'all' ? [] : enumerateIsoDates(window.startIso, window.endIso);
  const candidates: DigestEventEntry[] = [];

  for (const ev of events) {
    if (ev.status !== 'aktiv' && ev.status !== 'manuell') continue;
    if (partiesOnly && ev.kategorie !== 'party') continue;

    if (window.mode === 'all') {
      const effectiveEnd = ev.endDatum || ev.datum;
      if (!ev.wiederholung && effectiveEnd && effectiveEnd < window.startIso) continue;
      const occurrenceIso =
        ev.datum && ev.datum >= window.startIso ? ev.datum : window.startIso;
      candidates.push({
        event: ev,
        occurrenceIso,
        spanLabel: buildMultiDaySpanLabel(ev, locale),
        timeLabel: extractStartTime(ev.uhrzeit),
        placeLabel: formatPlaceLabel(ev),
        tag: resolveCompactTag(ev, locale),
        eventUrl: resolveEventUrl(ev, locale, brand),
      });
      continue;
    }

    // For recurring events, pick each occurrence in the window; for single/multi-day, pick ONLY the first occurrence in the window
    if (ev.wiederholung) {
      for (const iso of days) {
        if (eventOccursOnDate(ev, iso, window.startIso)) {
          candidates.push({
            event: ev,
            occurrenceIso: iso,
            spanLabel: '',
            timeLabel: extractStartTime(ev.uhrzeit),
            placeLabel: formatPlaceLabel(ev),
            tag: resolveCompactTag(ev, locale),
            eventUrl: resolveEventUrl(ev, locale, brand),
          });
        }
      }
    } else {
      const firstIso = days.find((iso) => eventOccursOnDate(ev, iso, window.startIso));
      if (!firstIso) continue;
      candidates.push({
        event: ev,
        occurrenceIso: firstIso,
        spanLabel: buildMultiDaySpanLabel(ev, locale),
        timeLabel: extractStartTime(ev.uhrzeit),
        placeLabel: formatPlaceLabel(ev),
        tag: resolveCompactTag(ev, locale),
        eventUrl: resolveEventUrl(ev, locale, brand),
      });
    }
  }

  candidates.sort((a, b) => {
    if (a.occurrenceIso !== b.occurrenceIso) {
      return a.occurrenceIso.localeCompare(b.occurrenceIso);
    }
    const ta = a.timeLabel || '99:99';
    const tb = b.timeLabel || '99:99';
    if (ta !== tb) return ta.localeCompare(tb);
    const da = a.event.distanceKm ?? Number.POSITIVE_INFINITY;
    const db = b.event.distanceKm ?? Number.POSITIVE_INFINITY;
    if (da !== db) return da - db;
    return a.event.titel.localeCompare(b.event.titel, locale);
  });

  const totalCount = candidates.length;
  const shown = candidates.slice(0, Math.max(0, maxItems));
  const omittedCount = Math.max(0, totalCount - shown.length);

  const groupMap = new Map<string, DigestEventEntry[]>();
  for (const entry of shown) {
    const existing = groupMap.get(entry.occurrenceIso);
    if (existing) {
      existing.push(entry);
    } else {
      groupMap.set(entry.occurrenceIso, [entry]);
    }
  }

  const groups: DigestDayGroup[] = Array.from(groupMap.entries()).map(([isoDate, entries]) => ({
    isoDate,
    heading: formatDayHeading(isoDate, locale),
    entries,
  }));

  return {
    window,
    groups,
    totalCount,
    shownCount: shown.length,
    omittedCount,
  };
}

/**
 * Resolves the single clean footer URL (link-preview hygiene):
 * prefers a city landing page when a specific city filter is active.
 */
export function buildDigestFooterUrl(
  brand: BrandConfig,
  locale: PublicLocale,
  options: { city?: string; homeCity?: string; currentUrl?: string; savedIds?: readonly string[] } = {},
): string {
  const base = brand.canonicalUrl.replace(/\/$/, '');
  if (options.savedIds && options.savedIds.length > 0) {
    const plannerPath =
      brand.id === 'sugarpush'
        ? locale === 'de'
          ? '/de/events/'
          : locale === 'fr'
            ? '/fr/evenements/'
            : locale === 'pl'
              ? '/pl/wydarzenia/'
              : '/events/'
        : '/events/';
    const uniqueIds = Array.from(
      new Set(options.savedIds.map((id) => id.trim()).filter(Boolean)),
    ).slice(0, 120);
    if (uniqueIds.length > 0) {
      return `${base}${plannerPath}?saved=${uniqueIds.map(encodeURIComponent).join(',')}`;
    }
  }
  const city = (options.city || '').trim().toLowerCase();
  if (city && city !== 'all') {
    const landingLocale: Locale = locale === 'de' ? 'de' : 'en';
    return `${base}${getCityLandingPath(city, landingLocale, brand)}`;
  }
  if (options.currentUrl && /^https?:\/\//i.test(options.currentUrl)) {
    const homeCity = (options.homeCity || '').trim().toLowerCase();
    if (homeCity && homeCity !== 'all') {
      try {
        const parsed = new URL(options.currentUrl);
        if (!parsed.searchParams.has('home')) {
          parsed.searchParams.set('home', homeCity);
          return parsed.toString();
        }
      } catch {
        // Fall through to raw currentUrl
      }
    }
    return options.currentUrl;
  }
  if (brand.id === 'sugarpush') {
    if (locale === 'de') return `${base}/de/`;
    if (locale === 'fr') return `${base}/fr/`;
    if (locale === 'pl') return `${base}/pl/`;
    return `${base}/`;
  }
  return locale === 'en' ? `${base}/en/` : `${base}/`;
}

/**
 * Formats the digest selection into WhatsApp-ready text.
 */
export function formatWhatsAppDigest(selection: DigestSelection, meta: FormatDigestMeta): string {
  if (selection.shownCount === 0) return '';

  const {
    locale,
    footerUrl,
    includeEventLinks = false,
    isWatchlist = false,
    introLine = '',
  } = meta;
  const area = (meta.areaLabel || '').trim();
  const areaSuffix = area ? ` – ${area}` : '';
  const rangeLabel = formatWindowRangeLabel(selection.window, locale);

  const count = selection.totalCount;
  const title = isWatchlist
    ? pickPublic(
        {
          de: `⭐ *Mein WCS-Plan* (${count} Termin${count === 1 ? '' : 'e'})`,
          en: `⭐ *My WCS Plan* (${count} event${count === 1 ? '' : 's'})`,
          fr: `⭐ *Mon programme WCS* (${count} événement${count === 1 ? '' : 's'})`,
          pl: `⭐ *Mój plan WCS* (${count})`,
        },
        locale,
      )
    : selection.window.mode === 'weekend'
      ? pickPublic(
          {
            de: `🕺 *WCS Wochenende${areaSuffix}* (${rangeLabel})`,
            en: `🕺 *WCS Weekend${areaSuffix}* (${rangeLabel})`,
            fr: `🕺 *Week-end WCS${areaSuffix}* (${rangeLabel})`,
            pl: `🕺 *Weekend WCS${areaSuffix}* (${rangeLabel})`,
          },
          locale,
        )
      : selection.window.mode === 'next14days'
        ? pickPublic(
            {
              de: `🕺 *WCS in den nächsten 14 Tagen${areaSuffix}* (${rangeLabel})`,
              en: `🕺 *WCS Next 14 Days${areaSuffix}* (${rangeLabel})`,
              fr: `🕺 *WCS – 14 prochains jours${areaSuffix}* (${rangeLabel})`,
              pl: `🕺 *WCS – najbliższe 14 dni${areaSuffix}* (${rangeLabel})`,
            },
            locale,
          )
        : selection.window.mode === 'next30days'
          ? pickPublic(
              {
                de: `🕺 *WCS in den nächsten 30 Tagen${areaSuffix}* (${rangeLabel})`,
                en: `🕺 *WCS Next 30 Days${areaSuffix}* (${rangeLabel})`,
                fr: `🕺 *WCS – 30 prochains jours${areaSuffix}* (${rangeLabel})`,
                pl: `🕺 *WCS – najbliższe 30 dni${areaSuffix}* (${rangeLabel})`,
              },
              locale,
            )
          : selection.window.mode === 'all'
            ? pickPublic(
                {
                  de: `🕺 *Kommende WCS-Termine${areaSuffix}*`,
                  en: `🕺 *Upcoming WCS Events${areaSuffix}*`,
                  fr: `🕺 *Prochains événements WCS${areaSuffix}*`,
                  pl: `🕺 *Nadchodzące wydarzenia WCS${areaSuffix}*`,
                },
                locale,
              )
            : pickPublic(
                {
                  de: `🕺 *WCS in den nächsten 7 Tagen${areaSuffix}* (${rangeLabel})`,
                  en: `🕺 *WCS Next 7 Days${areaSuffix}* (${rangeLabel})`,
                  fr: `🕺 *WCS – 7 prochains jours${areaSuffix}* (${rangeLabel})`,
                  pl: `🕺 *WCS – najbliższe 7 dni${areaSuffix}* (${rangeLabel})`,
                },
                locale,
              );

  const lines: string[] = [];
  const trimmedIntro = (introLine || '').trim();
  if (trimmedIntro) {
    lines.push(trimmedIntro, '');
  }
  lines.push(title, '');

  for (const group of selection.groups) {
    lines.push(`*${group.heading}*`);
    for (const entry of group.entries) {
      const prefix = entry.timeLabel ? `${entry.timeLabel} · ` : '';
      const span = entry.spanLabel ? ` (${entry.spanLabel})` : '';
      const place = entry.placeLabel ? ` – ${entry.placeLabel}` : '';
      const tag = entry.tag ? ` · ${entry.tag}` : '';
      lines.push(`• ${prefix}*${entry.event.titel}*${span}${place}${tag}`);
      if (includeEventLinks && entry.eventUrl) {
        lines.push(`  ${entry.eventUrl}`);
      }
    }
    lines.push('');
  }

  if (selection.omittedCount > 0) {
    lines.push(
      pickPublic(
        {
          de: `… und ${selection.omittedCount} weitere${selection.omittedCount === 1 ? 'r Termin' : ' Termine'} im Kalender.`,
          en: `… and ${selection.omittedCount} more event${selection.omittedCount === 1 ? '' : 's'} in the calendar.`,
          fr: `… et ${selection.omittedCount} autre(s) événement(s) dans le calendrier.`,
          pl: `… i jeszcze ${selection.omittedCount} wydarzeń w kalendarzu.`,
        },
        locale,
      ),
    );
    lines.push('');
  }

  lines.push(
    isWatchlist
      ? pickPublic(
          {
            de: '📌 Plan öffnen, übernehmen & als .ics exportieren:',
            en: '📌 Open plan, copy to yours & export .ics:',
            fr: '📌 Ouvrir le programme, copier & exporter en .ics :',
            pl: '📌 Otwórz plan, skopiuj i eksportuj .ics:',
          },
          locale,
        )
      : pickPublic(
          {
            de: '📍 Alle Details, Karte & Kalender-Export:',
            en: '📍 Full details, map & calendar export:',
            fr: '📍 Détails, carte & export calendrier :',
            pl: '📍 Szczegóły, mapa i eksport do kalendarza:',
          },
          locale,
        ),
  );
  lines.push(footerUrl);

  return lines.join('\n');
}

const CATEGORY_LABEL_DE: Record<string, string> = {
  party: 'Partys',
  kurs: 'Kurse',
  workshop: 'Workshops',
  sonstiges: 'Sonstiges',
};

const CATEGORY_LABEL_EN: Record<string, string> = {
  party: 'Parties',
  kurs: 'Classes',
  workshop: 'Workshops',
  sonstiges: 'Other',
};

const CATEGORY_LABEL_FR: Record<string, string> = {
  party: 'Soirées',
  kurs: 'Cours',
  workshop: 'Stages',
  sonstiges: 'Autre',
};

const CATEGORY_LABEL_PL: Record<string, string> = {
  party: 'Imprezy',
  kurs: 'Kursy',
  workshop: 'Warsztaty',
  sonstiges: 'Inne',
};

/**
 * Builds a calm 1-line description of the active page filter for the digest modal header.
 */
export function formatDigestFilterSummary(
  categories: readonly string[],
  locale: PublicLocale,
  options: { areaLabel?: string } = {},
): string {
  const parts: string[] = [];
  const isNoKurs =
    categories.length === 3 &&
    categories.includes('party') &&
    categories.includes('workshop') &&
    categories.includes('sonstiges');

  if (categories.length === 0) {
    parts.push(
      pickPublic(
        {
          de: 'Alle Kategorien',
          en: 'All categories',
          fr: 'Toutes catégories',
          pl: 'Wszystkie kategorie',
        },
        locale,
      ),
    );
  } else if (isNoKurs) {
    parts.push(
      pickPublic(
        {
          de: 'Ohne Kurse',
          en: 'No classes',
          fr: 'Sans cours',
          pl: 'Bez kursów',
        },
        locale,
      ),
    );
  } else {
    const labels =
      locale === 'fr'
        ? CATEGORY_LABEL_FR
        : locale === 'pl'
          ? CATEGORY_LABEL_PL
          : locale === 'en'
            ? CATEGORY_LABEL_EN
            : CATEGORY_LABEL_DE;
    parts.push(categories.map((c) => labels[c] || c).join(', '));
  }

  const area = (options.areaLabel || '').trim();
  if (area) {
    parts.push(area);
  }
  return parts.join(' · ');
}
