import { getTodayIso, isValidHttpUrl, pad2 } from './events.ts';
import { formatCityDisplayName, isDachCountryCode, resolveEventCountryCode } from './geo.ts';
import { MONTH_SHORT, pickPublic, type Locale, type PublicLocale } from './i18n.ts';
import type { WcsEvent } from './types.ts';

export type TicketStatusTone = 'positive' | 'warning' | 'danger' | 'neutral';

export interface TicketStatusBadge {
  label: string;
  fullLabel: string;
  tone: TicketStatusTone;
  deadlineIso?: string;
  daysLeft?: number;
}

export interface HotelStayDates {
  checkIn: string;
  checkOut: string;
  nights: number;
}

export interface VideoLinkInfo {
  url: string;
  label: string;
  platform: 'youtube' | 'vimeo' | 'other';
}

/**
 * Addiert eine Anzahl Tage zu einem ISO-Datum (YYYY-MM-DD).
 */
export function addDaysIso(isoDate: string, days: number): string {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/**
 * Berechnet Check-in und Check-out (ISO YYYY-MM-DD) für die Hotelsuche.
 * Mehrtages-Events nutzen datum -> endDatum, Eintages-Events datum -> datum + 1 Tag.
 */
export function resolveHotelStayDates(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'>,
): HotelStayDates | null {
  if (!ev.datum) return null;
  const checkIn = ev.datum;
  const checkOut =
    ev.endDatum && ev.endDatum > ev.datum ? ev.endDatum : addDaysIso(ev.datum, 1);
  if (!checkOut) return null;

  const startMs = Date.parse(`${checkIn}T00:00:00Z`);
  const endMs = Date.parse(`${checkOut}T00:00:00Z`);
  const nights =
    Number.isFinite(startMs) && Number.isFinite(endMs)
      ? Math.max(1, Math.round((endMs - startMs) / 86_400_000))
      : 1;

  return { checkIn, checkOut, nights };
}

/**
 * Entscheidet, ob für ein Event die Hotelsuche angezeigt werden soll.
 * Aktiv bei explizitem Event-Hotel, WSDC-/Pro-Events, Festivals, Mehrtages-Events oder > 50 km Entfernung.
 */
export function shouldShowHotelSearch(
  ev: Pick<
    WcsEvent,
    'datum' | 'endDatum' | 'wsdc' | 'pro' | 'kategorie' | 'distanceKm' | 'hotelUrl'
  >,
): boolean {
  if (isValidHttpUrl(ev.hotelUrl)) return true;
  if (!ev.datum) return false;
  if (ev.wsdc || ev.pro || ev.kategorie === 'festival') return true;
  if (ev.endDatum && ev.endDatum > ev.datum) return true;
  if (ev.distanceKm !== null && ev.distanceKm > 50) return true;
  return false;
}

/**
 * Extrahiert den reinen Stadtnamen ohne Entfernungs- oder Länderklammerzusatz.
 */
export function getCleanCityName(
  ev: Pick<WcsEvent, 'region' | 'regionLabel'>,
): string {
  const display = formatCityDisplayName(ev.region, ev.regionLabel);
  return display.replace(/\s*\([A-Z]{2}\)\s*$/i, '').trim() || display;
}

function buildLocationQuery(ev: Pick<WcsEvent, 'ort' | 'region' | 'regionLabel'>): string {
  const city = getCleanCityName(ev);
  const ort = String(ev.ort || '').trim();
  if (!ort) return city;
  if (city && ort.toLowerCase().includes(city.toLowerCase())) {
    return ort;
  }
  return city ? `${ort}, ${city}` : ort;
}

/**
 * Prüft, ob `ort` spezifischer als der reine Stadtname ist (z. B. Venue-Name oder Straßenadresse).
 */
function hasSpecificVenue(ev: Pick<WcsEvent, 'ort' | 'region' | 'regionLabel'>): boolean {
  const ort = String(ev.ort || '').trim().toLowerCase();
  const city = getCleanCityName(ev).toLowerCase();
  return Boolean(ort) && ort !== city;
}

/**
 * Erzeugt einen neutralen, cookie-freien Google-Hotels-Deep-Link
 * vorbefüllt mit konkreter Venue/Adresse (falls vorhanden) sowie Check-in & Check-out.
 */
export function buildGoogleHotelsUrl(
  ev: Pick<WcsEvent, 'datum' | 'endDatum' | 'ort' | 'region' | 'regionLabel'>,
  locale: Locale = 'de',
): string {
  const stay = resolveHotelStayDates(ev);
  const location = buildLocationQuery(ev);
  const query = hasSpecificVenue(ev)
    ? locale === 'en'
      ? `Hotels near ${location}`
      : `Hotels nahe ${location}`
    : `Hotels ${location}`;
  const params = new URLSearchParams({
    q: query,
  });
  if (locale === 'en') {
    params.set('hl', 'en');
  }
  if (stay) {
    params.set('checkin', stay.checkIn);
    params.set('checkout', stay.checkOut);
  }
  return `https://www.google.com/travel/hotels?${params.toString()}`;
}

/**
 * Erzeugt einen neutralen, cookie- und affiliate-freien Booking.com-Deep-Link
 * vorbefüllt mit konkreter Venue/Adresse, optionalen Koordinaten (lat/lng),
 * Entfernungssortierung sowie Check-in & Check-out.
 */
export function buildBookingComUrl(
  ev: Pick<WcsEvent, 'datum' | 'endDatum' | 'ort' | 'region' | 'regionLabel'> &
    Partial<Pick<WcsEvent, 'lat' | 'lng' | 'coordSource'>>,
  locale: Locale = 'de',
): string {
  const stay = resolveHotelStayDates(ev);
  const location = buildLocationQuery(ev);
  const specificVenue = hasSpecificVenue(ev);
  const hasExactCoords =
    typeof ev.lat === 'number' &&
    typeof ev.lng === 'number' &&
    (ev.coordSource === 'sheet' || ev.coordSource === 'nominatim');

  const params = new URLSearchParams({
    ss: location || getCleanCityName(ev),
    group_adults: '1',
    no_rooms: '1',
  });
  if (hasExactCoords) {
    params.set('latitude', String(ev.lat));
    params.set('longitude', String(ev.lng));
  }
  if (hasExactCoords || specificVenue) {
    params.set('order', 'distance_from_search');
  }
  if (stay) {
    params.set('checkin', stay.checkIn);
    params.set('checkout', stay.checkOut);
  }
  const page = locale === 'en' ? 'searchresults.en-gb.html' : 'searchresults.de.html';
  return `https://www.booking.com/${page}?${params.toString()}`;
}

interface DbStation {
  name: string;
  ibnr: string;
}

const HANNOVER_HBF: DbStation = { name: 'Hannover Hbf', ibnr: '8000152' };

/**
 * Offizielle DB-IBNR-Bahnhofsnummern für die wichtigsten DE-/DACH-Eventstädte.
 * bahn.de benötigt `soid`/`zoid` (mit IBNR) und `zo` (statt `z`), um direkt Verbindungen anzuzeigen.
 */
const CITY_STATION_IBNR: Record<string, DbStation> = {
  hannover: HANNOVER_HBF,
  hamburg: { name: 'Hamburg Hbf', ibnr: '8002549' },
  bielefeld: { name: 'Bielefeld Hbf', ibnr: '8000036' },
  bremen: { name: 'Bremen Hbf', ibnr: '8000050' },
  muenster: { name: 'Münster(Westf)Hbf', ibnr: '8000263' },
  braunschweig: { name: 'Braunschweig Hbf', ibnr: '8000049' },
  muenchen: { name: 'München Hbf', ibnr: '8000261' },
  guetersloh: { name: 'Gütersloh Hbf', ibnr: '8000139' },
  hildesheim: { name: 'Hildesheim Hbf', ibnr: '8000169' },
  koeln: { name: 'Köln Hbf', ibnr: '8000207' },
  freiburg: { name: 'Freiburg(Breisgau) Hbf', ibnr: '8000107' },
  duesseldorf: { name: 'Düsseldorf Hbf', ibnr: '8000085' },
  oldenburg: { name: 'Oldenburg(Oldb)Hbf', ibnr: '8000291' },
  hameln: { name: 'Hameln', ibnr: '8000147' },
  berlin: { name: 'Berlin Hbf', ibnr: '8011160' },
  wolfsburg: { name: 'Wolfsburg Hbf', ibnr: '8006552' },
  bonn: { name: 'Bonn Hbf', ibnr: '8000044' },
  paderborn: { name: 'Paderborn Hbf', ibnr: '8000297' },
  kassel: { name: 'Kassel-Wilhelmshöhe', ibnr: '8003200' },
  osnabrueck: { name: 'Osnabrück Hbf', ibnr: '8000294' },
  dresden: { name: 'Dresden Hbf', ibnr: '8010085' },
  frankfurt: { name: 'Frankfurt(Main)Hbf', ibnr: '8000105' },
  stuttgart: { name: 'Stuttgart Hbf', ibnr: '8000096' },
  leipzig: { name: 'Leipzig Hbf', ibnr: '8010205' },
  nuernberg: { name: 'Nürnberg Hbf', ibnr: '8000284' },
  ulm: { name: 'Ulm Hbf', ibnr: '8000170' },
  augsburg: { name: 'Augsburg Hbf', ibnr: '8000013' },
  goettingen: { name: 'Göttingen', ibnr: '8000128' },
  lueneburg: { name: 'Lüneburg', ibnr: '8000238' },
  celle: { name: 'Celle', ibnr: '8000064' },
  wien: { name: 'Wien Hbf', ibnr: '8103000' },
  wels: { name: 'Wels Hbf', ibnr: '8100014' },
  zuerich: { name: 'Zürich HB', ibnr: '8503000' },
  geneva: { name: 'Genève', ibnr: '8501008' },
  genf: { name: 'Genève', ibnr: '8501008' },
};

function buildDbStationId(station: DbStation): string {
  return `A=1@O=${station.name}@L=${station.ibnr}`;
}

function encodeHashPairs(pairs: Array<[string, string]>): string {
  return pairs
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
}

export interface BahnDeOptions {
  /** Startbahnhof Hannover Hbf vorbelegen (Standard: true für wcs-hannover.de, false für sugarpush.dance). */
  preselectOriginHannover?: boolean;
}

/**
 * Entscheidet, ob der bahn.de-Anreiselink für ein Event angezeigt werden soll.
 * Auf wcs-hannover.de immer sichtbar; auf sugarpush.dance nur für DE-/DACH-Events.
 */
export function shouldShowBahnDeLink(
  ev: Pick<WcsEvent, 'region' | 'regionLabel' | 'countryCode'>,
  brandId: 'hannover' | 'sugarpush' = 'hannover',
): boolean {
  if (brandId === 'sugarpush') {
    return isDachCountryCode(resolveEventCountryCode(ev));
  }
  return true;
}

/**
 * Erzeugt einen vorbefüllten bahn.de-Verbindungs-Deep-Link mit korrekten
 * DB-Parametern (`so`, `zo`, `soid`, `zoid`, `soei`, `zoei`, `hd`).
 * Bei bekannten DE-/DACH-Zielbahnhöfen außerhalb Hannovers startet die Suche
 * ab `Hannover Hbf` direkt mit Ergebnissen (falls `preselectOriginHannover` nicht `false`);
 * sonst öffnet das vorbefüllte Formular nur mit dem Zielbahnhof.
 */
export function buildBahnDeUrl(
  ev: Pick<WcsEvent, 'datum' | 'region' | 'regionLabel'>,
  locale: Locale = 'de',
  options: BahnDeOptions = {},
): string {
  const preselectOrigin = options.preselectOriginHannover ?? true;
  const city = getCleanCityName(ev);
  const regionKey = String(ev.region || '').trim().toLowerCase();
  const isHannover = regionKey === 'hannover' || city.toLowerCase() === 'hannover';
  const targetStation = CITY_STATION_IBNR[regionKey];

  const pairs: Array<[string, string]> = [];

  if (preselectOrigin && !isHannover && targetStation) {
    pairs.push(
      ['sts', 'true'],
      ['so', HANNOVER_HBF.name],
      ['zo', targetStation.name],
      ['soid', buildDbStationId(HANNOVER_HBF)],
      ['zoid', buildDbStationId(targetStation)],
      ['sot', 'ST'],
      ['zot', 'ST'],
      ['soei', HANNOVER_HBF.ibnr],
      ['zoei', targetStation.ibnr],
    );
  } else if (isHannover) {
    pairs.push(
      ['sts', 'false'],
      ['zo', HANNOVER_HBF.name],
      ['zoid', buildDbStationId(HANNOVER_HBF)],
      ['zot', 'ST'],
      ['zoei', HANNOVER_HBF.ibnr],
    );
  } else if (!preselectOrigin && targetStation) {
    pairs.push(
      ['sts', 'false'],
      ['zo', targetStation.name],
      ['zoid', buildDbStationId(targetStation)],
      ['zot', 'ST'],
      ['zoei', targetStation.ibnr],
    );
  } else if (preselectOrigin) {
    pairs.push(
      ['sts', 'false'],
      ['so', HANNOVER_HBF.name],
      ['soid', buildDbStationId(HANNOVER_HBF)],
      ['sot', 'ST'],
      ['soei', HANNOVER_HBF.ibnr],
      ['zo', city],
    );
  } else {
    pairs.push(
      ['sts', 'false'],
      ['zo', city],
    );
  }

  if (ev.datum) {
    pairs.push(['hd', `${ev.datum}T12:00:00`], ['hza', 'D']);
  }

  const baseUrl =
    locale === 'en'
      ? 'https://int.bahn.de/en/buchung/fahrplan/suche'
      : 'https://www.bahn.de/buchung/fahrplan/suche';
  return `${baseUrl}#${encodeHashPairs(pairs)}`;
}

/**
 * Parst eine kommagetrennte (oder per `|`, `;`, Zeilenumbruch getrennte) Trainer-Liste.
 */
export function parseTrainerList(raw?: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of String(raw).split(/[,;|\n]+/)) {
    const clean = part.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

/**
 * Erzeugt eine vorbefüllte YouTube-Suche nach `<Trainername> West Coast Swing`
 * (entfernt optionale Klammerzusätze wie `(Champion)` für bessere Suchtreffer).
 */
export function buildTrainerYoutubeSearchUrl(trainerName: string): string {
  const cleanName = String(trainerName || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const query = cleanName ? `${cleanName} West Coast Swing` : 'West Coast Swing';
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

function parseTicketDeadline(raw: string): {
  deadlineIso: string;
  shortDe: string;
  fullDe: string;
  shortEn: string;
  fullEn: string;
  prefix: string;
} | null {
  const deMatch = raw.match(/^(.*?)\bbis\s+(\d{1,2})\.(\d{1,2})\.(\d{4})\b/i);
  if (deMatch) {
    const day = Number(deMatch[2]);
    const month = Number(deMatch[3]);
    const year = Number(deMatch[4]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const monEn = MONTH_SHORT.en[month - 1] ?? pad2(month);
      return {
        deadlineIso: `${year}-${pad2(month)}-${pad2(day)}`,
        shortDe: `${pad2(day)}.${pad2(month)}.`,
        fullDe: `${pad2(day)}.${pad2(month)}.${year}`,
        shortEn: `${day} ${monEn}`,
        fullEn: `${day} ${monEn} ${year}`,
        prefix: deMatch[1].replace(/[(\s–-]+$/, '').trim(),
      };
    }
  }

  const isoMatch = raw.match(/^(.*?)\bbis\s+(\d{4})-(\d{1,2})-(\d{1,2})\b/i);
  if (isoMatch) {
    const year = Number(isoMatch[2]);
    const month = Number(isoMatch[3]);
    const day = Number(isoMatch[4]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const monEn = MONTH_SHORT.en[month - 1] ?? pad2(month);
      return {
        deadlineIso: `${year}-${pad2(month)}-${pad2(day)}`,
        shortDe: `${pad2(day)}.${pad2(month)}.`,
        fullDe: `${pad2(day)}.${pad2(month)}.${year}`,
        shortEn: `${day} ${monEn}`,
        fullEn: `${day} ${monEn} ${year}`,
        prefix: isoMatch[1].replace(/[(\s–-]+$/, '').trim(),
      };
    }
  }

  return null;
}

function translateTicketLabelEn(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (lower === 'ausverkauft' || lower === 'ausgebucht') return 'Sold out';
  if (lower === 'warteliste follower') return 'Waitlist Follower';
  if (lower === 'warteliste leader') return 'Waitlist Leader';
  if (lower === 'warteliste') return 'Waitlist';
  if (lower === 'restplätze' || lower === 'restplaetze') return 'Limited spots';
  if (lower === 'abendkasse') return 'Door tickets';
  if (/^abgesagt\b/.test(lower)) {
    return raw
      .replace(/\bAbgesagt\b/i, 'Cancelled')
      .replace(/\(wird gepr(?:ü|ue)ft\)/i, '(under review)');
  }
  return raw
    .replace(/\bWarteliste\b/gi, 'Waitlist')
    .replace(/\bAusverkauft\b/gi, 'Sold out')
    .replace(/\bRestplätze\b/gi, 'Limited spots')
    .replace(/\bAbendkasse\b/gi, 'Door tickets')
    .replace(/\bAnmeldung offen\b/gi, 'Registration open')
    .replace(/\bFrist\b/gi, 'Deadline');
}

/**
 * Klassifiziert den Ticket- & Role-Balance-Status für einheitliche Badge-Farben.
 * Erkennt optionale Fristen wie `Early Bird bis 15.02.2027`:
 * - Abgelaufene Fristen (`deadlineIso < todayIso`) liefern `null` (automatischer Verfallsschutz).
 * - In den letzten 7 Tagen vor Ablauf wechselt das Badge auf `warning` (Amber), ohne Icon.
 */
export function classifyTicketStatus(
  raw?: string,
  todayIso = getTodayIso(),
  locale: Locale = 'de',
): TicketStatusBadge | null {
  const fullLabel = String(raw || '').trim();
  if (!fullLabel) return null;
  const lower = fullLabel.toLowerCase();
  // Normalzustand („Tickets regulär verfügbar“) bewusst nicht als Badge anzeigen
  if (/^(verfügbar|verfuegbar|available)$/.test(lower)) return null;

  const deadline = parseTicketDeadline(fullLabel);
  let daysLeft: number | undefined;
  let compactLabel = locale === 'en' ? translateTicketLabelEn(fullLabel) : fullLabel;

  if (deadline) {
    if (deadline.deadlineIso < todayIso) {
      return null;
    }
    const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
    const deadlineMs = Date.parse(`${deadline.deadlineIso}T00:00:00Z`);
    if (Number.isFinite(todayMs) && Number.isFinite(deadlineMs)) {
      daysLeft = Math.round((deadlineMs - todayMs) / 86_400_000);
    }
    const baseText =
      locale === 'en'
        ? translateTicketLabelEn(deadline.prefix || 'Deadline')
        : deadline.prefix || 'Frist';
    compactLabel =
      locale === 'en'
        ? `${baseText} until ${deadline.shortEn}`
        : `${baseText} bis ${deadline.shortDe}`;
    const fullDeadlineLabel =
      locale === 'en'
        ? `${baseText} until ${deadline.fullEn}`
        : `${baseText} bis ${deadline.fullDe}`;
    if (daysLeft !== undefined && daysLeft <= 7) {
      return {
        label: compactLabel,
        fullLabel: fullDeadlineLabel,
        tone: 'warning',
        deadlineIso: deadline.deadlineIso,
        daysLeft,
      };
    }
  }

  let tone: TicketStatusTone = 'neutral';
  if (/(ausverkauft|sold\s*out|ausgebucht|geschlossen|closed|abgesagt|cancel+ed)/.test(lower)) {
    tone = 'danger';
  } else if (/(warteliste|waitlist|restpl|wenige|fast\s*voll|limited|knapp)/.test(lower)) {
    tone = 'warning';
  } else if (
    /(early\s*bird|tier\s*\d|verfügbar|verfuegbar|offen|abendkasse|available|frei)/.test(lower)
  ) {
    tone = 'positive';
  }

  return {
    label: compactLabel,
    fullLabel: deadline
      ? locale === 'en'
        ? `${translateTicketLabelEn(deadline.prefix || 'Deadline')} until ${deadline.fullEn}`
        : `${deadline.prefix || 'Frist'} bis ${deadline.fullDe}`
      : compactLabel,
    tone,
    ...(deadline ? { deadlineIso: deadline.deadlineIso } : {}),
    ...(daysLeft !== undefined ? { daysLeft } : {}),
  };
}

/**
 * Prüft, ob ein Ticket-Status-Text ein Early-Bird-Angebot beschreibt
 * (gilt auch in den letzten 7 Tagen vor Fristende, wenn der Ton auf `warning` wechselt).
 */
export function isEarlyBirdStatus(raw?: string): boolean {
  return /early\s*bird/i.test(String(raw || ''));
}

/**
 * Parst Location-Details (z. B. `Parkett | Parkplätze | Klimaanlage`) in kompakte Tags.
 */
export function parseLocationDetails(raw?: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of String(raw).split(/[|·;,\n]+/)) {
    const clean = part.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

/**
 * Parst einen optionalen Video-/Aftermovie-Link (`video_url`) mit passendem Label.
 */
export function parseVideoLink(raw?: string, locale: PublicLocale = 'de'): VideoLinkInfo | null {
  if (!isValidHttpUrl(raw)) return null;
  const url = String(raw).trim();
  if (/(youtube\.com|youtu\.be)/i.test(url)) {
    return {
      url,
      label: pickPublic(
        {
          de: 'Aftermovie / Video auf YouTube',
          en: 'Aftermovie / Video on YouTube',
          fr: 'Aftermovie / Vidéo sur YouTube',
          pl: 'Aftermovie / Wideo na YouTube',
        },
        locale,
      ),
      platform: 'youtube',
    };
  }
  if (/vimeo\.com/i.test(url)) {
    return {
      url,
      label: pickPublic(
        {
          de: 'Event-Video auf Vimeo',
          en: 'Event video on Vimeo',
          fr: 'Vidéo de l’événement sur Vimeo',
          pl: 'Wideo z wydarzenia na Vimeo',
        },
        locale,
      ),
      platform: 'vimeo',
    };
  }
  return {
    url,
    label: pickPublic(
      {
        de: 'Aftermovie / Event-Video ansehen',
        en: 'Watch aftermovie / event video',
        fr: 'Voir l’aftermovie / la vidéo',
        pl: 'Obejrzyj aftermovie / wideo',
      },
      locale,
    ),
    platform: 'other',
  };
}
