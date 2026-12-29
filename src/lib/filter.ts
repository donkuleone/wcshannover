import { getTodayIso } from './events.ts';
import {
  CITY_COORDS,
  HANNOVER_COORDS,
  calculateHaversineKm,
  formatCityDisplayName,
  isDachCountryCode,
  isEuropeanCountryCode,
  normalizeKey,
  resolveEventCountryCode,
} from './geo.ts';
import type { PublicLocale } from './i18n.ts';
import type { EventCategory, WcsEvent, WsdcRegion } from './types.ts';

export type WsdcMode = 'off' | 'include' | 'only';
export type ProWorkshopMode = 'off' | 'include' | 'only';
export type CategoryFilter = 'all' | 'party' | 'kurs' | 'workshop' | 'sonstiges';

/** Regionaler Radius um Hannover in km (entspricht der 175-km-Recherchegrenze). */
export const REGIONAL_RADIUS_KM = 175;

/**
 * Erkennt redaktionell markierte Pro-Events (Spalte W `pro = ja`, nicht-WSDC) –
 * unabhängig von der Entfernung (sowohl regional <= 175 km als auch deutschlandweit > 175 km).
 */
export function isProEvent(ev: Pick<WcsEvent, 'wsdc' | 'pro'>): boolean {
  if (ev.wsdc) return false;
  return Boolean(ev.pro);
}

/**
 * Erkennt überregionale Pro-Events (> 175 km ab Hannover, nicht-WSDC), die im
 * Standardmodus ausgeblendet bleiben und per Pro-Overlay/+ Einblenden oder Nur Pro sichtbar werden.
 */
export function isOverregionalProEvent(
  ev: Pick<WcsEvent, 'wsdc' | 'pro' | 'distanceKm'>,
): boolean {
  if (!isProEvent(ev)) return false;
  return ev.distanceKm !== null && ev.distanceKm !== undefined && ev.distanceKm > REGIONAL_RADIUS_KM;
}

/**
 * Prüft, ob ein Event zur lokalen/regionalen Hannover-Szene (<= 175 km, nicht-WSDC) gehört.
 * Regionale Pro-Events (<= 175 km) sind ebenfalls regional und erscheinen u. a. in den Hero-Highlights.
 * Events ohne bekannte Entfernung (distanceKm === null) bleiben sicherheitshalber regional.
 */
export function isRegionalEvent(
  ev: Pick<WcsEvent, 'wsdc' | 'distanceKm'> & Partial<Pick<WcsEvent, 'region' | 'regionLabel' | 'countryCode'>>,
): boolean {
  if (ev.wsdc) return false;
  if (ev.distanceKm !== null && ev.distanceKm !== undefined) {
    return ev.distanceKm <= REGIONAL_RADIUS_KM;
  }
  const regionKey = normalizeKey(ev.region || '');
  const cityCoords = regionKey ? CITY_COORDS[regionKey] : undefined;
  if (cityCoords) {
    return calculateHaversineKm(HANNOVER_COORDS, cityCoords) <= REGIONAL_RADIUS_KM;
  }
  const cc = String(ev.countryCode || '').trim().toUpperCase();
  if (cc && cc !== 'DE') return false;
  return true;
}

export interface FilterState {
  city: string;
  wsdcCity: string;
  proWorkshopCity: string;
  category: CategoryFilter;
  wsdcMode: WsdcMode;
  wsdcRegion: WsdcRegion;
  proWorkshopMode: ProWorkshopMode;
  maxRadius: number | null;
  club: string;
  search: string;
  selectedDate: string | null;
}

export const DEFAULT_FILTER_STATE: FilterState = {
  city: 'hannover',
  wsdcCity: 'all',
  proWorkshopCity: 'all',
  category: 'all',
  wsdcMode: 'off',
  wsdcRegion: 'de',
  proWorkshopMode: 'off',
  maxRadius: null,
  club: 'all',
  search: '',
  selectedDate: null,
};

export const RESET_FILTER_STATE: FilterState = {
  city: 'all',
  wsdcCity: 'all',
  proWorkshopCity: 'all',
  category: 'all',
  wsdcMode: 'off',
  wsdcRegion: 'de',
  proWorkshopMode: 'off',
  maxRadius: null,
  club: 'all',
  search: '',
  selectedDate: null,
};

export const RADIUS_OPTIONS: readonly number[] = [0, 20, 40, 70, 100, 300, 500, 1000];

export function eventMatchesWsdcRegion(
  ev: Pick<WcsEvent, 'countryCode'> & Partial<Pick<WcsEvent, 'region' | 'regionLabel' | 'ort'>>,
  scope: WsdcRegion,
): boolean {
  if (scope === 'all') return true;
  const cc = resolveEventCountryCode(ev);
  if (scope === 'de') return cc === 'DE';
  if (scope === 'dach') return isDachCountryCode(cc);
  if (scope === 'eu') return isEuropeanCountryCode(cc);
  return true;
}

export function eventMatchesMaxRadius(ev: Pick<WcsEvent, 'distanceKm'>, maxRadius: number | null): boolean {
  if (maxRadius === null) return true;
  if (ev.distanceKm === null || ev.distanceKm === undefined) return false;
  return ev.distanceKm <= maxRadius;
}

export type RecurrenceRule =
  | { kind: 'weekly'; jsDays: number[] }
  | { kind: 'monthly-nth'; nth: number; jsDay: number };

const WEEKDAY_PATTERNS: ReadonlyArray<{ pattern: RegExp; jsDay: number }> = [
  { pattern: /\b(montags?|mo\b)/i, jsDay: 1 },
  { pattern: /\b(dienstags?|di\b)/i, jsDay: 2 },
  { pattern: /\b(mittwochs?|mi\b)/i, jsDay: 3 },
  { pattern: /\b(donnerstags?|do\b)/i, jsDay: 4 },
  { pattern: /\b(freitags?|fr\b)/i, jsDay: 5 },
  { pattern: /\b(samstags?|sa\b)/i, jsDay: 6 },
  { pattern: /\b(sonntags?|so\b)/i, jsDay: 0 },
];

export function parseRecurrenceRule(wiederholung: string): RecurrenceRule | null {
  const raw = String(wiederholung || '').trim();
  if (!raw) return null;

  const monthlyMatch = raw.match(/jeden\s+([1-5])\.\s*([a-zäöüß]+)/i);
  if (monthlyMatch) {
    const nth = Number(monthlyMatch[1]);
    const dayToken = monthlyMatch[2];
    const matched = WEEKDAY_PATTERNS.find((w) => w.pattern.test(dayToken));
    if (matched) {
      return { kind: 'monthly-nth', nth, jsDay: matched.jsDay };
    }
  }

  const jsDays: number[] = [];
  for (const { pattern, jsDay } of WEEKDAY_PATTERNS) {
    if (pattern.test(raw) && !jsDays.includes(jsDay)) {
      jsDays.push(jsDay);
    }
  }
  if (jsDays.length > 0) {
    return { kind: 'weekly', jsDays };
  }
  return null;
}

export function eventOccursOnDate(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'> & Partial<Pick<WcsEvent, 'wiederholung'>>,
  isoDate: string,
  todayIso?: string,
): boolean {
  if (!isoDate) return false;
  const rule = ev.wiederholung ? parseRecurrenceRule(ev.wiederholung) : null;
  if (rule) {
    const minIso = ev.datum || todayIso || '';
    if (minIso && isoDate < minIso) return false;
    if (ev.endDatum && isoDate > ev.endDatum) return false;

    const [y, m, d] = isoDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    if (Number.isNaN(dateObj.getTime())) return false;
    const jsDay = dateObj.getDay();

    if (rule.kind === 'weekly') {
      return rule.jsDays.includes(jsDay);
    }
    const nthOfMonth = Math.floor((d - 1) / 7) + 1;
    return jsDay === rule.jsDay && nthOfMonth === rule.nth;
  }

  if (!ev.datum) return false;
  if (ev.endDatum && ev.endDatum > ev.datum) {
    return isoDate >= ev.datum && isoDate <= ev.endDatum;
  }
  return ev.datum === isoDate;
}

export function eventMatchesDate(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'> & Partial<Pick<WcsEvent, 'wiederholung'>>,
  isoDate: string,
): boolean {
  return eventOccursOnDate(ev, isoDate);
}

export function getEventDateSpan(ev: Pick<WcsEvent, 'datum' | 'endDatum'>): string[] {
  if (!ev.datum) return [];
  if (!ev.endDatum || ev.endDatum <= ev.datum) return [ev.datum];

  const dates: string[] = [];
  const [sy, sm, sd] = ev.datum.split('-').map(Number);
  const [ey, em, ed] = ev.endDatum.split('-').map(Number);
  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [ev.datum];

  // Sicherheitsbegrenzung auf max. 31 Tage für Mehrtages-Spannen
  for (let i = 0; i < 31 && start <= end; i++) {
    const iso = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    dates.push(iso);
    start.setDate(start.getDate() + 1);
  }
  return dates;
}

export function getEventDatesInMonth(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'> & Partial<Pick<WcsEvent, 'wiederholung'>>,
  year: number,
  monthIndex: number,
  todayIso?: string,
): string[] {
  const rule = ev.wiederholung ? parseRecurrenceRule(ev.wiederholung) : null;
  if (!rule) {
    return getEventDateSpan(ev);
  }

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const monthStartIso = `${monthPrefix}-01`;
  const monthEndIso = `${monthPrefix}-${String(daysInMonth).padStart(2, '0')}`;
  const minIso = ev.datum || todayIso || '';
  const maxIso = ev.endDatum || '';

  if ((minIso && monthEndIso < minIso) || (maxIso && monthStartIso > maxIso)) {
    return [];
  }

  const firstDow = new Date(year, monthIndex, 1).getDay();

  if (rule.kind === 'monthly-nth') {
    const day = 1 + ((rule.jsDay - firstDow + 7) % 7) + (rule.nth - 1) * 7;
    if (day > daysInMonth) return [];
    const iso = `${monthPrefix}-${String(day).padStart(2, '0')}`;
    if (minIso && iso < minIso) return [];
    if (maxIso && iso > maxIso) return [];
    return [iso];
  }

  const dates: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const jsDay = (firstDow + day - 1) % 7;
    if (!rule.jsDays.includes(jsDay)) continue;
    const iso = `${monthPrefix}-${String(day).padStart(2, '0')}`;
    if (minIso && iso < minIso) continue;
    if (maxIso && iso > maxIso) continue;
    dates.push(iso);
  }
  return dates;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Liefert alle regulären Einzeltermine (ISO-Daten `YYYY-MM-DD`) eines befristeten
 * wöchentlichen Kurses (`wiederholung` wöchentlich + gültiges `datum` und `endDatum >= datum`).
 */
export function getBoundedCourseDates(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'> & Partial<Pick<WcsEvent, 'wiederholung'>>,
): string[] {
  if (!ev.wiederholung || !ISO_DATE_RE.test(ev.datum) || !ISO_DATE_RE.test(ev.endDatum)) {
    return [];
  }
  if (ev.endDatum < ev.datum) return [];
  const rule = parseRecurrenceRule(ev.wiederholung);
  if (!rule || rule.kind !== 'weekly') return [];

  const startYear = Number(ev.datum.slice(0, 4));
  const startMonthIndex = Number(ev.datum.slice(5, 7)) - 1;
  const endYear = Number(ev.endDatum.slice(0, 4));
  const endMonthIndex = Number(ev.endDatum.slice(5, 7)) - 1;
  const spanMonths = Math.min(
    18,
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
  return allDates;
}

/**
 * Zählt alle regulären Einzeltermine eines befristeten wöchentlichen Kurses
 * (`wiederholung` wöchentlich + gültiges `datum` und `endDatum >= datum`).
 * Gibt `null` zurück, wenn kein befristeter Kurs vorliegt oder weniger als 2 Termine entstehen.
 */
export function getBoundedCourseSessionCount(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'> & Partial<Pick<WcsEvent, 'wiederholung'>>,
): number | null {
  const dates = getBoundedCourseDates(ev);
  return dates.length > 1 ? dates.length : null;
}

export interface EventListEntry {
  instanceKey: string;
  event: WcsEvent;
  sourceEvent: WcsEvent;
  occurrenceIndex?: number;
  occurrenceTotal?: number;
  isFirstForEvent: boolean;
}

/**
 * Rollt befristete wöchentliche Kurse (`datum` + `endDatum` + wöchentliche `wiederholung`)
 * für die Hauptliste auf ihre einzelnen, noch ausstehenden Kurstermine aus (`Termin X von Y`)
 * und sortiert das Ergebnis chronologisch (datierte Termine zuerst, laufende Angebote ohne Datum dahinter).
 */
export function expandBoundedCoursesForList(
  events: readonly WcsEvent[],
  options?: { todayIso?: string; selectedDate?: string | null },
): EventListEntry[] {
  const todayIso = options?.todayIso ?? getTodayIso();
  const selectedDate = options?.selectedDate ?? null;
  const entries: EventListEntry[] = [];

  for (const ev of events) {
    const courseDates = getBoundedCourseDates(ev);
    if (courseDates.length >= 2) {
      const total = courseDates.length;
      for (let i = 0; i < total; i++) {
        const iso = courseDates[i];
        if (todayIso && iso < todayIso) continue;
        if (selectedDate && iso !== selectedDate) continue;
        entries.push({
          instanceKey: `${ev.id}@${iso}`,
          event: { ...ev, datum: iso, endDatum: '', wiederholung: '' },
          sourceEvent: ev,
          occurrenceIndex: i + 1,
          occurrenceTotal: total,
          isFirstForEvent: false,
        });
      }
      continue;
    }

    entries.push({
      instanceKey: ev.id,
      event: ev,
      sourceEvent: ev,
      isFirstForEvent: false,
    });
  }

  const sortDateFor = (entry: EventListEntry): string => {
    const ev = entry.event;
    return ev.wiederholung && ev.datum && ev.datum < todayIso ? '' : ev.datum;
  };

  entries.sort((a, b) => {
    const da = sortDateFor(a);
    const db = sortDateFor(b);
    if (da && db) {
      if (da !== db) return da.localeCompare(db);
      return a.event.titel.localeCompare(b.event.titel, 'de');
    }
    if (da && !db) return -1;
    if (!da && db) return 1;
    return a.event.titel.localeCompare(b.event.titel, 'de');
  });

  const seenIds = new Set<string>();
  for (const entry of entries) {
    if (!seenIds.has(entry.sourceEvent.id)) {
      seenIds.add(entry.sourceEvent.id);
      entry.isFirstForEvent = true;
    }
  }

  return entries;
}

function eventMatchesCategory(
  ev: Pick<WcsEvent, 'kategorie' | 'inklParty'>,
  category: CategoryFilter,
): boolean {
  if (category === 'all') return true;
  // Hybrid-Ansatz: Workshops/Festivals/Pro-Events mit offener Party erscheinen auch unter „Partys“
  if (category === 'party' && ev.inklParty === 'offen') return true;
  // Regionale Non-WSDC-Festivals erscheinen unter „Alle Kategorien“ und „Workshops“ (GEMINI.md)
  if (category === 'workshop' && ev.kategorie === 'festival') return true;
  return ev.kategorie === category;
}

function eventMatchesSearch(ev: WcsEvent, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    ev.titel,
    ev.ort,
    ev.veranstalter,
    ev.regionLabel,
    ev.beschreibung,
    ev.mitgliedschaft ?? '',
    ev.trainer ?? '',
    ev.ticketStatus ?? '',
    ev.anmeldungModus ?? '',
    ev.locationDetails ?? '',
    ev.highlight ?? '',
    ev.preis,
    ev.uhrzeit,
    ev.kategorie,
    ev.wsdc ? 'wsdc festival' : '',
    isProEvent(ev) ? 'pro event workshop deutschland' : '',
    ev.inklParty === 'offen'
      ? 'inkl party offene party social'
      : ev.inklParty === 'teilnehmer'
        ? 'inkl social party'
        : '',
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

export function filterEvents(
  events: readonly WcsEvent[],
  state: FilterState,
  options: { ignoreDate?: boolean } = {},
): WcsEvent[] {
  const ignoreDate = Boolean(options.ignoreDate);

  return events.filter((ev) => {
    if (!ignoreDate && state.selectedDate && !eventMatchesDate(ev, state.selectedDate)) {
      return false;
    }

    if (state.club !== 'all' && ev.veranstalter !== state.club) {
      return false;
    }

    if (!eventMatchesSearch(ev, state.search)) {
      return false;
    }

    // Modus 1: Nur WSDC
    if (state.wsdcMode === 'only') {
      if (!ev.wsdc) return false;
      if (!eventMatchesWsdcRegion(ev, state.wsdcRegion)) return false;
      if (!eventMatchesMaxRadius(ev, state.maxRadius)) return false;
      if (state.wsdcCity !== 'all' && ev.region !== state.wsdcCity) return false;
      return true;
    }

    // Modus 2: Nur Pro-Events (alle Pro-Events: regional <= 175 km & deutschlandweit > 175 km)
    if (state.proWorkshopMode === 'only') {
      if (!isProEvent(ev)) return false;
      if (!eventMatchesMaxRadius(ev, state.maxRadius)) return false;
      if (state.proWorkshopCity !== 'all' && ev.region !== state.proWorkshopCity) return false;
      return true;
    }

    // Overlay 1: WSDC (+ Einblenden, unabhängig von Stadt/Umkreis/Kategorie)
    if (ev.wsdc) {
      if (state.wsdcMode !== 'include') return false;
      return eventMatchesWsdcRegion(ev, state.wsdcRegion);
    }

    // Overlay 2: Pro-Events (+ Einblenden, unabhängig von Stadt/Umkreis/Kategorie – regional & überregional)
    if (isProEvent(ev) && state.proWorkshopMode === 'include') {
      return true;
    }

    // Überregionale Nicht-WSDC-Events (> 175 km) bleiben außerhalb von Pro-Overlay/Nur-Pro ausgeblendet
    if (!isRegionalEvent(ev)) {
      return false;
    }

    // Reguläre regionale Events (<= 175 km, inkl. regionaler Pro-Events)
    if (!eventMatchesCategory(ev, state.category)) return false;
    if (!eventMatchesMaxRadius(ev, state.maxRadius)) return false;
    if (state.city !== 'all' && ev.region !== state.city) return false;
    return true;
  });
}

export interface CityOption {
  key: string;
  label: string;
  count: number;
  distanceKm: number | null;
}

/**
 * Liefert die verfügbaren Städte-Optionen inkl. Live-Zählern:
 * - In 'off' / 'include': nur reguläre regionale Städte (<= 175 km), Hannover zuerst, danach nach Entfernung.
 * - In 'wsdcMode: only': alle WSDC-Orte im gewählten WSDC-Raum (und ggf. Umkreis), alphabetisch sortiert.
 * - In 'proWorkshopMode: only': alle Pro-Event-Orte (regional & deutschlandweit, ggf. im Umkreis), alphabetisch sortiert.
 */
export function buildCityOptions(events: readonly WcsEvent[], state: FilterState): CityOption[] {
  const map = new Map<string, CityOption>();

  if (state.wsdcMode === 'only') {
    for (const ev of events) {
      if (!ev.wsdc) continue;
      if (!eventMatchesWsdcRegion(ev, state.wsdcRegion)) continue;
      if (!eventMatchesMaxRadius(ev, state.maxRadius)) continue;
      const existing = map.get(ev.region);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(ev.region, {
          key: ev.region,
          label: formatCityDisplayName(ev.region, ev.regionLabel),
          count: 1,
          distanceKm: ev.distanceKm,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, 'de'));
  }

  if (state.proWorkshopMode === 'only') {
    for (const ev of events) {
      if (!isProEvent(ev)) continue;
      if (!eventMatchesMaxRadius(ev, state.maxRadius)) continue;
      const existing = map.get(ev.region);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(ev.region, {
          key: ev.region,
          label: formatCityDisplayName(ev.region, ev.regionLabel),
          count: 1,
          distanceKm: ev.distanceKm,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, 'de'));
  }

  for (const ev of events) {
    if (!isRegionalEvent(ev)) continue;
    if (!eventMatchesMaxRadius(ev, state.maxRadius)) continue;
    const existing = map.get(ev.region);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(ev.region, {
        key: ev.region,
        label: formatCityDisplayName(ev.region, ev.regionLabel),
        count: 1,
        distanceKm: ev.distanceKm,
      });
    }
  }

  return [...map.values()].sort((a, b) => {
    if (a.key === 'hannover') return -1;
    if (b.key === 'hannover') return 1;
    const da = a.distanceKm ?? 99999;
    const db = b.distanceKm ?? 99999;
    if (da !== db) return da - db;
    return a.label.localeCompare(b.label, 'de');
  });
}

export function getWsdcRegionCounts(events: readonly WcsEvent[]): Record<WsdcRegion, number> {
  let de = 0;
  let dach = 0;
  let eu = 0;
  let all = 0;
  for (const ev of events) {
    if (!ev.wsdc) continue;
    all += 1;
    if (eventMatchesWsdcRegion(ev, 'eu')) eu += 1;
    if (eventMatchesWsdcRegion(ev, 'dach')) dach += 1;
    if (eventMatchesWsdcRegion(ev, 'de')) de += 1;
  }
  return { de, dach, eu, all };
}

export function getProWorkshopCount(events: readonly WcsEvent[]): number {
  let count = 0;
  for (const ev of events) {
    if (isProEvent(ev)) count += 1;
  }
  return count;
}

export function getClubOptions(events: readonly WcsEvent[], state?: FilterState): string[] {
  const scoped = state
    ? filterEvents(events, { ...state, club: 'all', selectedDate: null }, { ignoreDate: true })
    : events;
  const clubs = new Set<string>();
  for (const ev of scoped) {
    if (ev.veranstalter) clubs.add(ev.veranstalter);
  }
  return [...clubs].sort((a, b) => a.localeCompare(b, 'de'));
}

export function getRadiusCount(
  events: readonly WcsEvent[],
  state: FilterState,
  radiusKm: number | null,
): number {
  const nextState: FilterState = { ...state, maxRadius: radiusKm };
  if (state.wsdcMode === 'only') {
    return events.filter(
      (ev) =>
        ev.wsdc &&
        eventMatchesWsdcRegion(ev, state.wsdcRegion) &&
        eventMatchesMaxRadius(ev, radiusKm),
    ).length;
  }
  if (state.proWorkshopMode === 'only') {
    return events.filter(
      (ev) => isProEvent(ev) && eventMatchesMaxRadius(ev, radiusKm),
    ).length;
  }
  return events.filter(
    (ev) =>
      isRegionalEvent(ev) &&
      eventMatchesCategory(ev, nextState.category) &&
      eventMatchesMaxRadius(ev, radiusKm),
  ).length;
}

export function getCategoryLabel(cat: EventCategory, locale: PublicLocale = 'de'): string {
  if (locale === 'fr') {
    switch (cat) {
      case 'party':
        return 'Soirée / Social';
      case 'kurs':
        return 'Cours';
      case 'workshop':
        return 'Workshop';
      case 'festival':
        return 'Festival';
      default:
        return 'Autre';
    }
  }
  if (locale === 'pl') {
    switch (cat) {
      case 'party':
        return 'Impreza / Social';
      case 'kurs':
        return 'Kurs';
      case 'workshop':
        return 'Warsztaty';
      case 'festival':
        return 'Festiwal';
      default:
        return 'Inne';
    }
  }
  if (locale === 'en') {
    switch (cat) {
      case 'party':
        return 'Social';
      case 'kurs':
        return 'Class';
      case 'workshop':
        return 'Workshop';
      case 'festival':
        return 'Festival';
      default:
        return 'Other';
    }
  }
  switch (cat) {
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

export function getInklPartyLabel(
  inklParty?: WcsEvent['inklParty'],
  locale: PublicLocale = 'de',
): string {
  if (locale === 'fr') {
    if (inklParty === 'offen') return '♪ Social ouvert';
    if (inklParty === 'teilnehmer') return '♪ social inclus';
    return '';
  }
  if (locale === 'pl') {
    if (inklParty === 'offen') return '♪ Otwarty social';
    if (inklParty === 'teilnehmer') return '♪ w tym social';
    return '';
  }
  if (locale === 'en') {
    if (inklParty === 'offen') return '♪ Open social';
    if (inklParty === 'teilnehmer') return '♪ incl. social';
    return '';
  }
  if (inklParty === 'offen') return '♪ Offene Party';
  if (inklParty === 'teilnehmer') return '♪ inkl. Party';
  return '';
}

export function getInklPartyTooltip(
  inklParty?: WcsEvent['inklParty'],
  locale: PublicLocale = 'de',
): string {
  if (locale === 'fr') {
    if (inklParty === 'offen') {
      return 'Soirée ouverte pendant cet événement – accessible sans pass workshop.';
    }
    if (inklParty === 'teilnehmer') {
      return 'Soirée réservée aux participants de l’événement.';
    }
    return '';
  }
  if (locale === 'pl') {
    if (inklParty === 'offen') {
      return 'Otwarta impreza w ramach tego wydarzenia – dostępna również bez karnetu na warsztaty.';
    }
    if (inklParty === 'teilnehmer') {
      return 'Impreza w ramach tego wydarzenia dla uczestników.';
    }
    return '';
  }
  if (locale === 'en') {
    if (inklParty === 'offen') {
      return 'Open social during this event – accessible without a workshop pass.';
    }
    if (inklParty === 'teilnehmer') {
      return 'Social for event participants.';
    }
    return '';
  }
  if (inklParty === 'offen') {
    return 'Offene Party im Rahmen dieser Veranstaltung – auch ohne Workshop-Ticket besuchbar.';
  }
  if (inklParty === 'teilnehmer') {
    return 'Party im Rahmen dieser Veranstaltung für Teilnehmende.';
  }
  return '';
}

export function getParentEvent(
  ev: Pick<WcsEvent, 'id' | 'parentId'>,
  allEvents: readonly WcsEvent[],
): WcsEvent | null {
  const pid = String(ev.parentId ?? '').trim();
  if (!pid || pid === ev.id) return null;
  return allEvents.find((candidate) => candidate.id === pid) ?? null;
}

export function getChildEvents(
  ev: Pick<WcsEvent, 'id'>,
  allEvents: readonly WcsEvent[],
): WcsEvent[] {
  if (!ev.id) return [];
  return allEvents.filter(
    (candidate) => candidate.id !== ev.id && String(candidate.parentId ?? '').trim() === ev.id,
  );
}

export interface EventRelationIndex {
  byId: Map<string, WcsEvent>;
  childrenByParentId: Map<string, WcsEvent[]>;
}

/**
 * Baut einen O(N)-Lookup-Index für Eltern-/Kind-Beziehungen zwischen Events,
 * damit EventCard-Listen nicht für jede Karte über das gesamte Array scannen.
 */
export function buildEventRelationIndex(allEvents: readonly WcsEvent[]): EventRelationIndex {
  const byId = new Map<string, WcsEvent>();
  const childrenByParentId = new Map<string, WcsEvent[]>();
  for (const candidate of allEvents) {
    byId.set(candidate.id, candidate);
    const pid = String(candidate.parentId ?? '').trim();
    if (pid && pid !== candidate.id) {
      const list = childrenByParentId.get(pid);
      if (list) {
        list.push(candidate);
      } else {
        childrenByParentId.set(pid, [candidate]);
      }
    }
  }
  return { byId, childrenByParentId };
}

export function normalizeCityParam(raw: string | null): string {
  if (!raw) return 'hannover';
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'all' || trimmed === 'alle') return 'all';
  return normalizeKey(trimmed) || 'hannover';
}
