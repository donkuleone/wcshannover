import { SITE_CONFIG } from './config.ts';
import { extractShortTime, formatEventDateDisplay, getEventLinks } from './events.ts';
import { isRegionalEvent } from './filter.ts';
import {
  CITY_COORDS,
  formatCityDisplayName,
  isDachCountryCode,
  resolveEventCountryCode,
} from './geo.ts';
import type { WcsEvent } from './types.ts';

/**
 * Prüft, ob eine Veranstaltung ein gültiges ISO-Startdatum besitzt (regional oder WSDC).
 */
export function isDatedEvent(ev: Pick<WcsEvent, 'datum'>): boolean {
  return Boolean(ev.datum && /^\d{4}-\d{2}-\d{2}$/.test(ev.datum));
}

/**
 * Prüft, ob eine Veranstaltung ein datiertes regionales Event (<= 175 km, ohne WSDC) ist.
 */
export function isDatedRegionalEvent(
  ev: Pick<WcsEvent, 'wsdc' | 'datum'> & Partial<Pick<WcsEvent, 'distanceKm'>>,
): boolean {
  return isRegionalEvent({ wsdc: ev.wsdc, distanceKm: ev.distanceKm ?? null }) && isDatedEvent(ev);
}

/**
 * Prüft, ob eine Veranstaltung eine regionale (nicht-WSDC) Veranstaltung ist.
 */
export function isIndexableRegionalEvent(ev: Pick<WcsEvent, 'wsdc'>): boolean {
  return !ev.wsdc;
}

/**
 * Prüft, ob eine Veranstaltung eine eigene statische Detailseite (/events/<slug>/) erhält:
 * alle aktiven Angebote (regional datiert & fortlaufend sowie alle WSDC-Festivals).
 */
export function hasEventDetailPage(ev: Pick<WcsEvent, 'titel'>): boolean {
  return Boolean(ev && String(ev.titel || '').trim());
}

/**
 * Prüft, ob eine statische Event-Detailseite indexiert (index, follow + sitemap.xml)
 * oder nur zum Teilen mit noindex, follow ausgeliefert wird:
 * - Alle aktiven regionalen Angebote -> index, follow
 * - WSDC-Festivals im DACH-Raum (DE, AT, CH) -> index, follow
 * - WSDC-Festivals im übrigen EU-Ausland -> noindex, follow (nicht in sitemap.xml)
 */
export function isIndexableEventPage(
  ev: Pick<WcsEvent, 'wsdc'> &
    Partial<Pick<WcsEvent, 'countryCode' | 'region' | 'regionLabel' | 'ort'>>,
): boolean {
  if (!ev.wsdc) return true;
  return isDachCountryCode(resolveEventCountryCode(ev));
}

function slugifyDe(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function stableShortHash(str: string): string {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).slice(0, 6);
}

/**
 * Erzeugt einen deterministischen, lesbaren, kollisionsfreien URL-Slug für ein Angebot.
 * - Datiert: "2026-12-19-wcs-party-hannover-k4m9x2"
 * - Fortlaufender Kurs: "kurs-wcs-level-1-paderborn-a1b2c3"
 * - Fortlaufendes Angebot/Social: "laufend-wcs-practice-lounge-braunschweig-d4e5f6"
 */
export function buildEventSlug(
  ev: Pick<WcsEvent, 'id' | 'datum' | 'titel' | 'region' | 'regionLabel'> & {
    kategorie?: WcsEvent['kategorie'];
  },
): string {
  const prefix = /^\d{4}-\d{2}-\d{2}$/.test(ev.datum)
    ? ev.datum
    : ev.kategorie === 'kurs'
      ? 'kurs'
      : 'laufend';
  const titleSlug = slugifyDe(ev.titel).slice(0, 48).replace(/-+$/, '');
  const citySlug = slugifyDe(formatCityDisplayName(ev.region, ev.regionLabel)).slice(0, 20);
  const idPart = stableShortHash(`${ev.id}|${ev.datum}|${ev.titel}`);

  const parts = [prefix, titleSlug || 'wcs-event'];
  if (citySlug && !titleSlug.includes(citySlug)) {
    parts.push(citySlug);
  }
  parts.push(idPart);
  return parts.join('-');
}

export function getEventDetailPath(
  ev: Pick<WcsEvent, 'wsdc' | 'id' | 'datum' | 'titel' | 'region' | 'regionLabel'> & {
    kategorie?: WcsEvent['kategorie'];
  },
): string | null {
  if (!hasEventDetailPage(ev)) return null;
  return `/events/${buildEventSlug(ev)}/`;
}

export function getEventDetailUrl(
  ev: Pick<WcsEvent, 'wsdc' | 'id' | 'datum' | 'titel' | 'region' | 'regionLabel'> & {
    kategorie?: WcsEvent['kategorie'];
  },
): string | null {
  const relPath = getEventDetailPath(ev);
  if (!relPath) return null;
  return `${SITE_CONFIG.canonicalUrl.replace(/\/$/, '')}${relPath}`;
}

/**
 * Berechnet den deutschen Zeitzonen-Offset (+01:00 MEZ oder +02:00 MESZ) für ein ISO-Datum.
 * MESZ gilt vom letzten Sonntag im März bis zum letzten Sonntag im Oktober.
 */
export function getBerlinOffsetForDate(isoDate: string): '+01:00' | '+02:00' {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '+01:00';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 3 || month > 10) return '+01:00';
  if (month > 3 && month < 10) return '+02:00';

  const lastDayOfMonth = new Date(Date.UTC(year, month, 0));
  const lastSunday = lastDayOfMonth.getUTCDate() - lastDayOfMonth.getUTCDay();
  if (month === 3) return day >= lastSunday ? '+02:00' : '+01:00';
  return day < lastSunday ? '+02:00' : '+01:00';
}

/**
 * Kombiniert ISO-Datum und optional erkannte Uhrzeit zu ISO-8601 mit Europe/Berlin-Offset.
 */
export function buildEventStartDateIso(datum: string, uhrzeit: string): string {
  if (!datum) return '';
  const shortTime = extractShortTime(uhrzeit);
  if (!shortTime) return datum;
  return `${datum}T${shortTime}:00${getBerlinOffsetForDate(datum)}`;
}

/**
 * Extrahiert nach Möglichkeit ein strukturiertes Schema.org Offer aus dem Freitext-Preisfeld.
 */
export function parseOfferFromPrice(
  preis: string,
  offerUrl: string,
): Record<string, unknown> | null {
  const text = String(preis || '').trim();
  if (!text) return null;

  if (/\b(kostenlos|eintritt\s*frei|frei|gratis|kostenfrei|0\s*(€|eur))\b/i.test(text)) {
    return {
      '@type': 'Offer',
      price: 0,
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
      url: offerUrl,
    };
  }

  const priceMatch = text.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|eur|euro)/i);
  if (priceMatch) {
    const num = Number(priceMatch[1].replace(',', '.'));
    if (Number.isFinite(num) && num >= 0) {
      return {
        '@type': 'Offer',
        price: num,
        priceCurrency: 'EUR',
        availability: 'https://schema.org/InStock',
        url: offerUrl,
      };
    }
  }

  return null;
}

function toSchemaCountryCode(countryCode: string): string {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (cc === 'UK') return 'GB';
  if (/^[A-Z]{2}$/.test(cc) && cc !== 'EU') return cc;
  return 'DE';
}

/**
 * Erzeugt ein vollständiges Schema.org DanceEvent-Objekt für Rich Results.
 */
export function buildSingleDanceEventJsonLd(
  ev: WcsEvent,
  options?: { includeContext?: boolean },
): Record<string, unknown> {
  const cityName = formatCityDisplayName(ev.region, ev.regionLabel);
  const detailUrl = getEventDetailUrl(ev);
  const links = getEventLinks(ev);
  const canonicalEventUrl = detailUrl || links.infoUrl || SITE_CONFIG.canonicalUrl;

  const fallbackCoords = CITY_COORDS[ev.region] ?? null;
  const lat = ev.lat ?? fallbackCoords?.[0] ?? null;
  const lng = ev.lng ?? fallbackCoords?.[1] ?? null;

  const address: Record<string, unknown> = {
    '@type': 'PostalAddress',
    addressLocality: cityName,
    addressCountry: toSchemaCountryCode(resolveEventCountryCode(ev)),
  };
  if (ev.ort && ev.ort.toLowerCase() !== cityName.toLowerCase()) {
    address.streetAddress = ev.ort;
  }

  const location: Record<string, unknown> = {
    '@type': 'Place',
    name: ev.ort || cityName,
    address,
  };
  if (lat !== null && lng !== null) {
    location.geo = {
      '@type': 'GeoCoordinates',
      latitude: lat,
      longitude: lng,
    };
  }

  const eventObj: Record<string, unknown> = {
    ...(options?.includeContext ? { '@context': 'https://schema.org' } : {}),
    '@type': 'DanceEvent',
    name: ev.titel,
    startDate: buildEventStartDateIso(ev.datum, ev.uhrzeit),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    image: ['https://www.wcs-hannover.de/og/home.png'],
    url: canonicalEventUrl,
    location,
  };

  if (ev.endDatum) {
    eventObj.endDate = ev.endDatum;
  }

  const fallbackDesc = ev.wsdc
    ? `${ev.titel} (${formatEventDateDisplay(ev)}) in ${cityName} – West Coast Swing WSDC-Festival im Kalender von WCS Hannover.`
    : `${ev.titel} (${formatEventDateDisplay(ev)}) in ${cityName} – West Coast Swing Hannover & Region.`;
  eventObj.description = ev.beschreibung || fallbackDesc;

  if (ev.veranstalter) {
    eventObj.organizer = {
      '@type': 'Organization',
      name: ev.veranstalter,
      ...(links.website ? { url: links.website } : {}),
    };
  }

  const offer = parseOfferFromPrice(ev.preis, links.anmeldung || canonicalEventUrl);
  if (offer) {
    eventObj.offers = offer;
  }

  return eventObj;
}

/**
 * Erzeugt das passende Schema.org JSON-LD für eine Event-Detailseite:
 * - Datiertes Event (regional oder WSDC) -> DanceEvent (inkl. startDate + TZ)
 * - Fortlaufender Kurs ohne Datum -> Course + CourseInstance (ohne fehlerhaftes leeres startDate)
 * - Fortlaufende Party / Social ohne Datum -> EventSeries
 */
export function buildSingleEventDetailJsonLd(
  ev: WcsEvent,
  options?: { includeContext?: boolean },
): Record<string, unknown> {
  if (isDatedEvent(ev)) {
    return buildSingleDanceEventJsonLd(ev, options);
  }

  const cityName = formatCityDisplayName(ev.region, ev.regionLabel);
  const detailUrl = getEventDetailUrl(ev);
  const links = getEventLinks(ev);
  const canonicalEventUrl = detailUrl || links.infoUrl || SITE_CONFIG.canonicalUrl;

  const fallbackCoords = CITY_COORDS[ev.region] ?? null;
  const lat = ev.lat ?? fallbackCoords?.[0] ?? null;
  const lng = ev.lng ?? fallbackCoords?.[1] ?? null;

  const address: Record<string, unknown> = {
    '@type': 'PostalAddress',
    addressLocality: cityName,
    addressCountry: toSchemaCountryCode(resolveEventCountryCode(ev)),
  };
  if (ev.ort && ev.ort.toLowerCase() !== cityName.toLowerCase()) {
    address.streetAddress = ev.ort;
  }

  const location: Record<string, unknown> = {
    '@type': 'Place',
    name: ev.ort || cityName,
    address,
    ...(lat !== null && lng !== null
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: lat,
            longitude: lng,
          },
        }
      : {}),
  };

  const scheduleText = [ev.wiederholung, ev.uhrzeit].filter(Boolean).join(' · ');
  const fallbackDesc = `${ev.titel}${scheduleText ? ` (${scheduleText})` : ''} in ${cityName} – West Coast Swing Hannover & Region.`;
  const offer = parseOfferFromPrice(ev.preis, links.anmeldung || canonicalEventUrl);

  if (ev.kategorie === 'kurs') {
    const courseObj: Record<string, unknown> = {
      ...(options?.includeContext ? { '@context': 'https://schema.org' } : {}),
      '@type': 'Course',
      name: ev.titel,
      description: ev.beschreibung || fallbackDesc,
      url: canonicalEventUrl,
      image: ['https://www.wcs-hannover.de/og/home.png'],
      inLanguage: 'de-DE',
      provider: {
        '@type': 'Organization',
        name: ev.veranstalter || SITE_CONFIG.title,
        ...(links.website ? { sameAs: links.website } : {}),
      },
      hasCourseInstance: {
        '@type': 'CourseInstance',
        courseMode: 'onsite',
        location,
        ...(scheduleText
          ? {
              courseSchedule: {
                '@type': 'Schedule',
                scheduleTimezone: 'Europe/Berlin',
                description: scheduleText,
              },
            }
          : {}),
      },
    };
    if (offer) courseObj.offers = offer;
    return courseObj;
  }

  const seriesObj: Record<string, unknown> = {
    ...(options?.includeContext ? { '@context': 'https://schema.org' } : {}),
    '@type': 'EventSeries',
    name: ev.titel,
    description: ev.beschreibung || fallbackDesc,
    url: canonicalEventUrl,
    image: ['https://www.wcs-hannover.de/og/home.png'],
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location,
  };
  if (ev.veranstalter) {
    seriesObj.organizer = {
      '@type': 'Organization',
      name: ev.veranstalter,
      ...(links.website ? { url: links.website } : {}),
    };
  }
  if (offer) seriesObj.offers = offer;
  return seriesObj;
}

/**
 * Erzeugt die angereicherte Schema.org ItemList für die Startseite (bis zu 25 datierte regionale Events,
 * ohne WSDC) mit Verlinkung auf die eigenen /events/<slug>/-Detailseiten.
 */
export function buildHomepageEventsJsonLd(events: readonly WcsEvent[]) {
  const datedRegional = events.filter((ev) => isDatedRegionalEvent(ev)).slice(0, 25);
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'West Coast Swing Veranstaltungen Hannover & Region',
    itemListElement: datedRegional.map((ev, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      item: buildSingleDanceEventJsonLd(ev),
    })),
  };
}

/**
 * Erzeugt die Schema.org ItemList für die /wsdc/-Jahresübersicht (bis zu 40 datierte DACH WSDC- & Pro-Events)
 * mit Verlinkung auf die jeweiligen /events/<slug>/-Detailseiten.
 */
export function buildWsdcTimelineJsonLd(events: readonly WcsEvent[]) {
  const timelineEvents = events
    .filter(
      (ev) =>
        isDatedEvent(ev) &&
        (ev.wsdc || ev.pro) &&
        isDachCountryCode(resolveEventCountryCode(ev)),
    )
    .sort((a, b) => a.datum.localeCompare(b.datum) || a.titel.localeCompare(b.titel, 'de'))
    .slice(0, 40);

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'WSDC Events Deutschland & DACH sowie West Coast Swing Pro-Workshops',
    itemListElement: timelineEvents.map((ev, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      item: buildSingleDanceEventJsonLd(ev),
    })),
  };
}

/**
 * Erzeugt die vollständige XML-Sitemap für /, /karte/, /kalender/, /wsdc/, /veranstalter/, /bpm/
 * sowie alle indexierbaren Event-Detailseiten (/events/<slug>/):
 * regionale Angebote (datiert & fortlaufend) + WSDC-Festivals im DACH-Raum (DE, AT, CH).
 * EU-WSDC-Events außerhalb DACH erhalten noindex und bleiben bewusst außerhalb der Sitemap.
 */
export function buildSitemapXml(events: readonly WcsEvent[], todayIso: string): string {
  const base = SITE_CONFIG.canonicalUrl.replace(/\/$/, '');
  const staticUrls: Array<{ loc: string; changefreq: string; priority: string }> = [
    { loc: `${base}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${base}/karte/`, changefreq: 'daily', priority: '0.9' },
    { loc: `${base}/kalender/`, changefreq: 'daily', priority: '0.9' },
    { loc: `${base}/wsdc/`, changefreq: 'daily', priority: '0.9' },
    { loc: `${base}/veranstalter/`, changefreq: 'weekly', priority: '0.85' },
    { loc: `${base}/bpm/`, changefreq: 'monthly', priority: '0.8' },
  ];

  const eventUrls = events
    .filter((ev) => hasEventDetailPage(ev) && isIndexableEventPage(ev))
    .map((ev) => ({
      loc: `${base}/events/${buildEventSlug(ev)}/`,
      changefreq: isDatedEvent(ev) ? 'weekly' : 'monthly',
      priority: ev.wsdc ? '0.65' : isDatedEvent(ev) ? '0.7' : '0.75',
    }));

  const entries = [...staticUrls, ...eventUrls]
    .map(
      (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${todayIso}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}
