import { isValidHttpUrl, pad2 } from './events.ts';
import { formatCityDisplayName } from './geo.ts';
import type { WcsEvent } from './types.ts';

export type TicketStatusTone = 'positive' | 'warning' | 'danger' | 'neutral';

export interface TicketStatusBadge {
  label: string;
  tone: TicketStatusTone;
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

export const WSDC_POINTS_LOOKUP_URL = 'https://points.worldsdc.com/lookup2020';
export const WSDC_EVENTS_REGISTRY_URL = 'https://www.worldsdc.com/events/';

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
): string {
  const stay = resolveHotelStayDates(ev);
  const location = buildLocationQuery(ev);
  const query = hasSpecificVenue(ev) ? `Hotels nahe ${location}` : `Hotels ${location}`;
  const params = new URLSearchParams({
    q: query,
  });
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
  return `https://www.booking.com/searchresults.de.html?${params.toString()}`;
}

/**
 * Erzeugt einen vorbefüllten bahn.de-Verbindungs-Deep-Link mit Zielort,
 * Anreisedatum und `Hannover Hbf` als Standard-Startort für auswärtige Events
 * (`sts=false` verhindert Fehlermeldungen bei fehlendem Startort oder weit entfernten Daten).
 */
export function buildBahnDeUrl(
  ev: Pick<WcsEvent, 'datum' | 'region' | 'regionLabel'>,
): string {
  const city = getCleanCityName(ev);
  const isHannover = city.toLowerCase() === 'hannover';
  const hashParams = new URLSearchParams({
    sts: 'false',
  });
  if (!isHannover) {
    hashParams.set('so', 'Hannover Hbf');
  }
  hashParams.set('z', isHannover ? 'Hannover Hbf' : city);
  if (ev.datum) {
    hashParams.set('hd', `${ev.datum}T12:00:00`);
  }
  return `https://www.bahn.de/buchung/fahrplan/suche#${hashParams.toString()}`;
}

/**
 * Liefert den offiziellen WSDC-Registry-Link für WSDC-Events.
 * Nutzt `quelle`, falls es bereits eine worldsdc.com-URL ist, sonst die offizielle WSDC-Event-Liste.
 */
export function buildWsdcRegistryUrl(
  ev: Pick<WcsEvent, 'wsdc' | 'quelle'>,
): string {
  if (!ev.wsdc) return '';
  if (isValidHttpUrl(ev.quelle) && /worldsdc\.com/i.test(ev.quelle)) {
    return ev.quelle.trim();
  }
  return WSDC_EVENTS_REGISTRY_URL;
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
 * Liefert den Link zur offiziellen WSDC-Points-Registry-Suche.
 */
export function buildWsdcPointsLookupUrl(): string {
  return WSDC_POINTS_LOOKUP_URL;
}

/**
 * Klassifiziert den Ticket- & Role-Balance-Status für einheitliche Badge-Farben.
 */
export function classifyTicketStatus(raw?: string): TicketStatusBadge | null {
  const label = String(raw || '').trim();
  if (!label) return null;
  const lower = label.toLowerCase();

  if (/(ausverkauft|sold\s*out|ausgebucht|geschlossen|closed)/.test(lower)) {
    return { label, tone: 'danger' };
  }
  if (/(warteliste|waitlist|restpl|wenige|fast\s*voll|limited|knapp)/.test(lower)) {
    return { label, tone: 'warning' };
  }
  if (/(early\s*bird|verfügbar|verfuegbar|offen|abendkasse|available|frei)/.test(lower)) {
    return { label, tone: 'positive' };
  }
  return { label, tone: 'neutral' };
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
export function parseVideoLink(raw?: string): VideoLinkInfo | null {
  if (!isValidHttpUrl(raw)) return null;
  const url = String(raw).trim();
  if (/(youtube\.com|youtu\.be)/i.test(url)) {
    return { url, label: 'Aftermovie / Video auf YouTube', platform: 'youtube' };
  }
  if (/vimeo\.com/i.test(url)) {
    return { url, label: 'Event-Video auf Vimeo', platform: 'vimeo' };
  }
  return { url, label: 'Aftermovie / Event-Video ansehen', platform: 'other' };
}
