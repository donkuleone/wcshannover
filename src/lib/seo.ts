import { ACTIVE_BRAND, SITE_CONFIG, type BrandConfig } from './config.ts';
import { extractShortTime, formatEventDateDisplay, getEventLinks } from './events.ts';
import { isRegionalEvent } from './filter.ts';
import {
  CITY_COORDS,
  formatCityDisplayName,
  isDachCountryCode,
  resolveEventCountryCode,
} from './geo.ts';
import { getRouteMappings } from './i18n.ts';
import { shouldBuildExtraLocaleEventPage } from './localeScope.ts';
import { classifyTicketStatus, parseTrainerList } from './travel.ts';
import type { WcsEvent } from './types.ts';

export const SEO_TITLE_MIN_LEN = 15;
export const SEO_TITLE_MAX_LEN = 70;
export const SEO_DESC_MIN_LEN = 45;
export const SEO_DESC_MAX_LEN = 160;

/**
 * Kurzer Markenname für SEO-<title>-Suffixe (verhindert abgeschnittene Titel).
 */
export function getShortBrandTitle(brand: Pick<BrandConfig, 'id' | 'title'>): string {
  return brand.id === 'sugarpush' ? 'Sugar Push' : 'WCS Hannover';
}

/**
 * Wählt den ersten Kandidaten innerhalb von `maxLen` Zeichen oder kürzt
 * `fallbackPrimary` sauber an Wortgrenzen inkl. Ellipsis und `suffix`.
 */
export function fitSeoTitle(
  candidates: readonly string[],
  fallbackPrimary: string,
  suffix: string,
  maxLen = SEO_TITLE_MAX_LEN,
): string {
  for (const raw of candidates) {
    const cleaned = String(raw || '').replace(/\s+/g, ' ').trim();
    if (cleaned && cleaned.length <= maxLen) return cleaned;
  }

  const primary = String(fallbackPrimary || '').replace(/\s+/g, ' ').trim();
  const cleanSuffix = String(suffix || '');
  if (cleanSuffix.length < maxLen - 8) {
    const budget = maxLen - cleanSuffix.length;
    if (primary.length <= budget) {
      return `${primary}${cleanSuffix}`;
    }
    const hardLimit = Math.max(1, budget - 1);
    let truncated = primary.slice(0, hardLimit);
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace >= Math.floor(budget * 0.5)) {
      truncated = truncated.slice(0, lastSpace);
    }
    truncated = truncated.replace(/[\s–—·,;:|-]+$/g, '').trim();
    if (!truncated) {
      truncated = primary.slice(0, hardLimit).trim();
    }
    return `${truncated}…${cleanSuffix}`;
  }

  if (primary.length <= maxLen) return primary;
  return `${primary.slice(0, Math.max(1, maxLen - 1)).trim()}…`;
}

/**
 * Baut einen Suchmaschinen-konformen Event-<title> (≤ 70 Zeichen) mit
 * schrittweisem Wegfall von Datum/Ort vor einer Wortgrenzen-Kürzung.
 */
export function buildEventSeoTitle(params: {
  titel: string;
  cityName?: string;
  dateDisplay?: string;
  isDated?: boolean;
  brand: Pick<BrandConfig, 'id' | 'title'>;
}): string {
  const shortBrand = getShortBrandTitle(params.brand);
  const suffix = ` | ${shortBrand}`;
  const titel = String(params.titel || '').replace(/\s+/g, ' ').trim();
  const city = String(params.cityName || '').replace(/\s+/g, ' ').trim();
  const date = String(params.dateDisplay || '').replace(/\s+/g, ' ').trim();

  const candidates: string[] = [];
  if (params.isDated && date && city) {
    candidates.push(`${titel} – ${date}, ${city}${suffix}`);
    candidates.push(`${titel} – ${city}${suffix}`);
    candidates.push(`${titel}${suffix}`);
  } else if (city) {
    candidates.push(`${titel} – ${city}${suffix}`);
    candidates.push(`${titel}${suffix}`);
  } else {
    candidates.push(`${titel}${suffix}`);
  }

  return fitSeoTitle(candidates, titel, suffix, SEO_TITLE_MAX_LEN);
}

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
 * Prüft, ob ein Event ein lokales Non-WSDC/Non-Pro-Angebot außerhalb des DACH-Raums
 * (und außerhalb des regionalen Hannover-Radius <= 175 km) ist.
 */
export function isNonDachLocalSocial(
  ev: Pick<WcsEvent, 'wsdc'> &
    Partial<Pick<WcsEvent, 'pro' | 'countryCode' | 'region' | 'regionLabel' | 'ort' | 'distanceKm'>>,
): boolean {
  if (ev.wsdc || ev.pro) return false;
  const cc = resolveEventCountryCode(ev);
  if (!cc || isDachCountryCode(cc)) return false;
  // Every event within the 175 km Hannover radius is in DE (DACH). Checking
  // countryCode first protects against client-side distanceKm remapping when
  // the user chooses a non-Hannover home city (e.g. home=krakow -> distanceKm=0).
  return true;
}

/**
 * Liefert die Sprachversionen, für die eine statische Event-Detailseite auf dem jeweiligen Brand
 * tatsächlich gebaut wird (Stufe 0 Split-Indexing & „Global × Alle Sprachen, Lokal × 2“):
 * - hannover: Regionale Events (<= 175 km), DACH-Angebote, WSDC & Pro in DE + EN;
 *   ausländische Non-WSDC/Non-Pro-Socials werden nicht mehr auf wcs-hannover.de erzeugt.
 * - sugarpush: Ausländische Non-WSDC/Non-Pro-Socials vorerst nur in EN (ohne überflüssiges /de/);
 *   alle übrigen Events (DACH, WSDC, Pro, regionale Cross-Domain-Canonicals) in EN + DE.
 */
export function getEventGeneratedLocales(
  ev: Pick<WcsEvent, 'wsdc'> &
    Partial<Pick<WcsEvent, 'pro' | 'countryCode' | 'region' | 'regionLabel' | 'ort' | 'distanceKm'>>,
  brand: BrandConfig = ACTIVE_BRAND,
): Array<'de' | 'en'> {
  if (isNonDachLocalSocial(ev)) {
    return brand.id === 'sugarpush' ? ['en'] : [];
  }
  return ['de', 'en'];
}

/**
 * Prüft, ob eine statische Event-Detailseite auf dem jeweiligen Brand in die Sitemap
 * aufgenommen & als self-canonical indexiert wird:
 * - hannover: Alle aktiven regionalen Angebote (<= 175 km), DACH-Angebote, Pro-Events &
 *   WSDC-Festivals im DACH-Raum (DE, AT, CH); ausländische Non-WSDC/Non-Pro-Socials werden
 *   ausgeschlossen (Split-Indexing -> sugarpush.dance), EU-WSDC außerhalb DACH -> noindex, follow.
 * - sugarpush: Alle überregionalen Angebote (> 175 km), EU-Socials, Pro-Events & alle WSDC-Festivals;
 *   rein regionale Non-WSDC-Events (<= 175 km) verweisen per Cross-Domain-Canonical auf wcs-hannover.de
 *   (index, follow, nicht in sugarpush sitemap.xml).
 */
export function isIndexableEventPage(
  ev: Pick<WcsEvent, 'wsdc'> &
    Partial<Pick<WcsEvent, 'pro' | 'countryCode' | 'region' | 'regionLabel' | 'ort' | 'distanceKm'>>,
  brand: BrandConfig = ACTIVE_BRAND,
): boolean {
  if (brand.id === 'sugarpush') {
    return !isRegionalEvent({ wsdc: ev.wsdc, distanceKm: ev.distanceKm ?? null });
  }
  if (isNonDachLocalSocial(ev)) return false;
  if (!ev.wsdc) return true;
  return isDachCountryCode(resolveEventCountryCode(ev));
}

/**
 * Liefert die kanonische URL für eine Event-Detailseite unter Berücksichtigung von
 * Cross-Domain-Canonicals im Multi-Brand-Setup.
 */
export function getEventCanonicalUrl(
  ev: Pick<WcsEvent, 'wsdc' | 'id' | 'datum' | 'titel' | 'region' | 'regionLabel'> &
    Partial<Pick<WcsEvent, 'kategorie' | 'distanceKm'>>,
  brand: BrandConfig = ACTIVE_BRAND,
  locale: 'de' | 'en' = 'de',
): string | null {
  if (!hasEventDetailPage(ev)) return null;
  if (
    brand.id === 'sugarpush' &&
    isRegionalEvent({ wsdc: ev.wsdc, distanceKm: ev.distanceKm ?? null })
  ) {
    const slug = buildEventSlug(ev);
    const partnerPath = locale === 'en' ? `/en/events/${slug}/` : `/events/${slug}/`;
    return `${brand.seo.partnerCanonicalUrl.replace(/\/$/, '')}${partnerPath}`;
  }
  const relPath = getEventDetailPath(ev, locale, brand);
  if (!relPath) return null;
  return `${brand.canonicalUrl.replace(/\/$/, '')}${relPath}`;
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

const EVENT_SLUG_RE = /^[a-z0-9][a-z0-9-]{4,140}$/;

export function isValidEventSlug(value: string): boolean {
  return EVENT_SLUG_RE.test(value);
}

/**
 * Berechnet einen deterministischen, lesbaren, kollisionsfreien URL-Slug für ein Angebot.
 * - Datiert: "2026-12-19-wcs-party-hannover-k4m9x2"
 * - Fortlaufender Kurs: "kurs-wcs-level-1-paderborn-a1b2c3"
 * - Fortlaufendes Angebot/Social: "laufend-wcs-practice-lounge-braunschweig-d4e5f6"
 */
export function computeEventSlug(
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

/**
 * Liefert den stabilen URL-Slug für ein Event: bevorzugt den persistierten `ev.slug`
 * (D1 Migration 036), fällt sonst deterministisch auf `computeEventSlug(ev)` zurück.
 */
export function buildEventSlug(
  ev: Pick<WcsEvent, 'id' | 'datum' | 'titel' | 'region' | 'regionLabel'> & {
    kategorie?: WcsEvent['kategorie'];
    slug?: string;
  },
): string {
  const persisted = typeof ev.slug === 'string' ? ev.slug.trim() : '';
  if (persisted && isValidEventSlug(persisted)) {
    return persisted;
  }
  return computeEventSlug(ev);
}

export function getEventDetailPath(
  ev: Pick<WcsEvent, 'wsdc' | 'id' | 'datum' | 'titel' | 'region' | 'regionLabel'> &
    Partial<Pick<WcsEvent, 'kategorie' | 'pro' | 'countryCode' | 'ort' | 'distanceKm' | 'sourceLang' | 'slug'>>,
  locale: 'de' | 'en' | 'fr' | 'pl' = 'de',
  brand: BrandConfig = ACTIVE_BRAND,
): string | null {
  if (!hasEventDetailPage(ev)) return null;
  const slug = buildEventSlug(ev);
  if (brand.id === 'sugarpush' && (locale === 'fr' || locale === 'pl')) {
    if (shouldBuildExtraLocaleEventPage(ev, locale)) {
      return `/${locale}/events/${slug}/`;
    }
    return `/events/${slug}/`;
  }
  if (isNonDachLocalSocial(ev)) {
    if (brand.id === 'sugarpush') {
      // Stufe 0: EN-only auf sugarpush.dance (kein totes /de/events/<slug>/)
      return `/events/${slug}/`;
    }
    // Split-Indexing: wcs-hannover.de verweist für ausländische Socials direkt auf sugarpush.dance
    return `${brand.seo.partnerCanonicalUrl.replace(/\/$/, '')}/events/${slug}/`;
  }
  const prefix =
    brand.id === 'sugarpush'
      ? locale === 'de'
        ? '/de/events/'
        : '/events/'
      : locale === 'en'
        ? '/en/events/'
        : '/events/';
  return `${prefix}${slug}/`;
}

export function getEventDetailUrl(
  ev: Pick<WcsEvent, 'wsdc' | 'id' | 'datum' | 'titel' | 'region' | 'regionLabel'> &
    Partial<Pick<WcsEvent, 'kategorie' | 'pro' | 'countryCode' | 'ort' | 'distanceKm' | 'sourceLang' | 'slug'>>,
  locale: 'de' | 'en' | 'fr' | 'pl' = 'de',
  brand: BrandConfig = ACTIVE_BRAND,
): string | null {
  const relPath = getEventDetailPath(ev, locale, brand);
  if (!relPath) return null;
  if (/^https?:\/\//i.test(relPath)) return relPath;
  return `${brand.canonicalUrl.replace(/\/$/, '')}${relPath}`;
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

function addDaysIso(isoDate: string, days: number): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Erzeugt ein gültiges ISO-8601-Enddatum für Schema.org DanceEvent:
 * - Mehrtages-Event (`endDatum`): direkt `endDatum` (YYYY-MM-DD)
 * - Eintages-Event mit erkannter Endzeit (z. B. "19:30 – 23:30 Uhr" oder "20:00 – 01:00"):
 *   ISO-Zeitstempel mit Europe/Berlin-Offset (inkl. Mitternachtsübergang +1 Tag)
 * - Eintages-Event ohne Endzeit: `datum` (YYYY-MM-DD)
 */
export function buildEventEndDateIso(datum: string, endDatum: string, uhrzeit: string): string {
  if (endDatum && /^\d{4}-\d{2}-\d{2}$/.test(endDatum)) {
    return endDatum;
  }
  if (!datum || !/^\d{4}-\d{2}-\d{2}$/.test(datum)) return '';

  const text = String(uhrzeit || '');
  const rangeMatch = text.match(/(\d{1,2})[:.](\d{2})\s*(?:[-–—]|bis)\s*(\d{1,2})[:.](\d{2})/i);
  if (rangeMatch) {
    const startH = Number(rangeMatch[1]);
    const startM = Number(rangeMatch[2]);
    let endH = Number(rangeMatch[3]);
    const endM = Number(rangeMatch[4]);
    if (
      startH >= 0 &&
      startH <= 23 &&
      startM >= 0 &&
      startM <= 59 &&
      endH >= 0 &&
      endH <= 24 &&
      endM >= 0 &&
      endM <= 59 &&
      !(endH === 24 && endM > 0)
    ) {
      let targetDate = datum;
      if (endH === 24) {
        endH = 0;
        targetDate = addDaysIso(datum, 1);
      } else if (endH * 60 + endM <= startH * 60 + startM) {
        targetDate = addDaysIso(datum, 1);
      }
      const hh = String(endH).padStart(2, '0');
      const mm = String(endM).padStart(2, '0');
      return `${targetDate}T${hh}:${mm}:00${getBerlinOffsetForDate(targetDate)}`;
    }
  }

  return datum;
}

function resolveOfferValidFrom(ev: Pick<WcsEvent, 'hinzugefuegt_am' | 'datum'>): string | undefined {
  const added = /^\d{4}-\d{2}-\d{2}$/.test(ev.hinzugefuegt_am || '') ? ev.hinzugefuegt_am : '';
  const start = /^\d{4}-\d{2}-\d{2}$/.test(ev.datum || '') ? ev.datum : '';
  if (added && start) {
    return added <= start ? added : start;
  }
  return added || start || undefined;
}

function buildEventPerformer(ev: Pick<WcsEvent, 'trainer' | 'veranstalter'>): Record<string, unknown> | Record<string, unknown>[] {
  const trainers = parseTrainerList(ev.trainer);
  if (trainers.length > 0) {
    return trainers.map((name) => ({
      '@type': 'Person',
      name,
    }));
  }
  return {
    '@type': 'PerformingGroup',
    name: ev.veranstalter || SITE_CONFIG.title,
  };
}

/**
 * Extrahiert nach Möglichkeit ein strukturiertes Schema.org Offer aus dem Freitext-Preisfeld.
 */
export function parseOfferFromPrice(
  preis: string,
  offerUrl: string,
  options?: { validFrom?: string; ticketStatus?: string },
): Record<string, unknown> | null {
  const text = String(preis || '').trim();
  if (!text) return null;

  const badge = options?.ticketStatus ? classifyTicketStatus(options.ticketStatus) : null;
  const availability =
    badge?.tone === 'danger' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock';
  const validFromField =
    options?.validFrom && /^\d{4}-\d{2}-\d{2}/.test(options.validFrom)
      ? { validFrom: options.validFrom }
      : {};

  if (/\b(kostenlos|eintritt\s*frei|frei|gratis|kostenfrei|0\s*(€|eur))\b/i.test(text)) {
    return {
      '@type': 'Offer',
      price: 0,
      priceCurrency: 'EUR',
      availability,
      url: offerUrl,
      ...validFromField,
    };
  }

  const currencyPatterns: Array<{ regex: RegExp; currency: string }> = [
    { regex: /(\d+(?:[.,]\d{1,2})?)\s*(?:[-–—]\s*\d+(?:[.,]\d{1,2})?\s*)?(?:€|(?:eur|euro)\b)/i, currency: 'EUR' },
    { regex: /(?:€|\beur)\s*(\d+(?:[.,]\d{1,2})?)/i, currency: 'EUR' },
    { regex: /(\d+(?:[.,]\d{1,2})?)\s*(?:[-–—]\s*\d+(?:[.,]\d{1,2})?\s*)?chf\b/i, currency: 'CHF' },
    { regex: /\bchf\s*(\d+(?:[.,]\d{1,2})?)/i, currency: 'CHF' },
    { regex: /(\d+(?:[.,]\d{1,2})?)\s*(?:[-–—]\s*\d+(?:[.,]\d{1,2})?\s*)?(?:£|gbp\b)/i, currency: 'GBP' },
    { regex: /£\s*(\d+(?:[.,]\d{1,2})?)/i, currency: 'GBP' },
    { regex: /(\d+(?:[.,]\d{1,2})?)\s*(?:[-–—]\s*\d+(?:[.,]\d{1,2})?\s*)?(?:pln\b|zł)/i, currency: 'PLN' },
  ];

  for (const { regex, currency } of currencyPatterns) {
    const priceMatch = text.match(regex);
    if (priceMatch) {
      const num = Number(priceMatch[1].replace(',', '.'));
      if (Number.isFinite(num) && num >= 0) {
        return {
          '@type': 'Offer',
          price: num,
          priceCurrency: currency,
          availability,
          url: offerUrl,
          ...validFromField,
        };
      }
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
  options?: { includeContext?: boolean; locale?: 'de' | 'en'; brand?: BrandConfig },
): Record<string, unknown> {
  const locale = options?.locale ?? 'de';
  const brand = options?.brand ?? ACTIVE_BRAND;
  const cityName = formatCityDisplayName(ev.region, ev.regionLabel);
  const detailUrl = getEventDetailUrl(ev, locale, brand);
  const links = getEventLinks(ev);
  const canonicalEventUrl = detailUrl || links.infoUrl || brand.canonicalUrl;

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
    eventStatus: /abgesagt|cancel+ed/i.test(String(ev.ticketStatus ?? ''))
      ? 'https://schema.org/EventCancelled'
      : 'https://schema.org/EventScheduled',
    inLanguage: locale === 'en' ? 'en-GB' : 'de-DE',
    image: [brand.seo.defaultOgImage],
    url: canonicalEventUrl,
    location,
    performer: buildEventPerformer(ev),
  };

  const endDateIso = buildEventEndDateIso(ev.datum, ev.endDatum, ev.uhrzeit);
  if (endDateIso) {
    eventObj.endDate = endDateIso;
  }

  const fallbackDesc =
    locale === 'en'
      ? ev.wsdc
        ? `${ev.titel} (${formatEventDateDisplay(ev, locale)}) in ${cityName} – West Coast Swing WSDC festival listed on ${brand.title}.`
        : `${ev.titel} (${formatEventDateDisplay(ev, locale)}) in ${cityName} – ${brand.title}.`
      : ev.wsdc
        ? `${ev.titel} (${formatEventDateDisplay(ev)}) in ${cityName} – West Coast Swing WSDC-Festival im Kalender von ${brand.title}.`
        : `${ev.titel} (${formatEventDateDisplay(ev)}) in ${cityName} – ${brand.title}.`;
  eventObj.description = ev.beschreibung || fallbackDesc;

  if (ev.veranstalter) {
    eventObj.organizer = {
      '@type': 'Organization',
      name: ev.veranstalter,
      ...(links.website ? { url: links.website } : {}),
    };
  }

  const offer = parseOfferFromPrice(ev.preis, links.anmeldung || canonicalEventUrl, {
    validFrom: resolveOfferValidFrom(ev),
    ticketStatus: ev.ticketStatus,
  });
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
  options?: { includeContext?: boolean; locale?: 'de' | 'en'; brand?: BrandConfig },
): Record<string, unknown> {
  if (isDatedEvent(ev)) {
    return buildSingleDanceEventJsonLd(ev, options);
  }

  const locale = options?.locale ?? 'de';
  const brand = options?.brand ?? ACTIVE_BRAND;
  const cityName = formatCityDisplayName(ev.region, ev.regionLabel);
  const detailUrl = getEventDetailUrl(ev, locale, brand);
  const links = getEventLinks(ev);
  const canonicalEventUrl = detailUrl || links.infoUrl || brand.canonicalUrl;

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
  const fallbackDesc =
    locale === 'en'
      ? `${ev.titel}${scheduleText ? ` (${scheduleText})` : ''} in ${cityName} – ${brand.title}.`
      : `${ev.titel}${scheduleText ? ` (${scheduleText})` : ''} in ${cityName} – ${brand.title}.`;
  const offer = parseOfferFromPrice(ev.preis, links.anmeldung || canonicalEventUrl, {
    validFrom: resolveOfferValidFrom(ev),
    ticketStatus: ev.ticketStatus,
  });

  if (ev.kategorie === 'kurs') {
    const courseObj: Record<string, unknown> = {
      ...(options?.includeContext ? { '@context': 'https://schema.org' } : {}),
      '@type': 'Course',
      name: ev.titel,
      description: ev.beschreibung || fallbackDesc,
      url: canonicalEventUrl,
      image: [brand.seo.defaultOgImage],
      inLanguage: locale === 'en' ? 'en-GB' : 'de-DE',
      provider: {
        '@type': 'Organization',
        name: ev.veranstalter || brand.title,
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
    image: [brand.seo.defaultOgImage],
    inLanguage: locale === 'en' ? 'en-GB' : 'de-DE',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: /abgesagt|cancel+ed/i.test(String(ev.ticketStatus ?? ''))
      ? 'https://schema.org/EventCancelled'
      : 'https://schema.org/EventScheduled',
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
 * Erzeugt die angereicherte Schema.org ItemList für die Startseite (bis zu 25 datierte Events)
 * mit Verlinkung auf die eigenen Detailseiten.
 */
export function buildHomepageEventsJsonLd(
  events: readonly WcsEvent[],
  options?: { locale?: 'de' | 'en'; brand?: BrandConfig },
) {
  const locale = options?.locale ?? 'de';
  const brand = options?.brand ?? ACTIVE_BRAND;
  const listEvents =
    brand.id === 'sugarpush'
      ? events
          .filter((ev) => isDatedEvent(ev) && !isRegionalEvent({ wsdc: ev.wsdc, distanceKm: ev.distanceKm ?? null }))
          .sort((a, b) => a.datum.localeCompare(b.datum) || a.titel.localeCompare(b.titel, 'en'))
          .slice(0, 25)
      : events.filter((ev) => isDatedRegionalEvent(ev)).slice(0, 25);
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name:
      brand.id === 'sugarpush'
        ? locale === 'en'
          ? 'West Coast Swing Events & WSDC Festivals in Europe & beyond'
          : 'West Coast Swing Events & WSDC-Festivals in Europa & weltweit'
        : locale === 'en'
          ? 'West Coast Swing Events Hannover & Region'
          : 'West Coast Swing Veranstaltungen Hannover & Region',
    itemListElement: listEvents.map((ev, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      item: buildSingleDanceEventJsonLd(ev, { locale, brand }),
    })),
  };
}

/**
 * Erzeugt die Schema.org ItemList für die /wsdc/-Jahresübersicht (bis zu 40 datierte WSDC- & Pro-Events)
 * mit Verlinkung auf die jeweiligen /events/<slug>/-Detailseiten.
 * Auf wcs-hannover.de begrenzt auf den DACH-Raum, auf sugarpush.dance international.
 */
export function buildWsdcTimelineJsonLd(
  events: readonly WcsEvent[],
  options?: { locale?: 'de' | 'en'; brand?: BrandConfig },
) {
  const locale = options?.locale ?? 'de';
  const brand = options?.brand ?? ACTIVE_BRAND;
  const timelineEvents = events
    .filter(
      (ev) =>
        isDatedEvent(ev) &&
        (ev.wsdc || ev.pro) &&
        (brand.id === 'sugarpush' || isDachCountryCode(resolveEventCountryCode(ev))),
    )
    .sort(
      (a, b) =>
        a.datum.localeCompare(b.datum) || a.titel.localeCompare(b.titel, locale === 'en' ? 'en' : 'de'),
    )
    .slice(0, 40);

  const name =
    brand.id === 'sugarpush'
      ? locale === 'en'
        ? 'WSDC Festivals & West Coast Swing Pro Workshops Worldwide'
        : 'WSDC-Festivals & West Coast Swing Pro-Workshops weltweit'
      : locale === 'en'
        ? 'WSDC Events Germany & DACH and West Coast Swing Pro Workshops'
        : 'WSDC Events Deutschland & DACH sowie West Coast Swing Pro-Workshops';

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    itemListElement: timelineEvents.map((ev, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      item: buildSingleDanceEventJsonLd(ev, { locale, brand }),
    })),
  };
}

/**
 * Erzeugt die vollständige XML-Sitemap für /, /planer/, /events/, /karte/, /kalender/, /wsdc/, /veranstalter/, /bpm/, /netzwerk/
 * sowie alle indexierbaren Event-Detailseiten (/events/<slug>/):
 * regionale Angebote (datiert & fortlaufend) + WSDC-Festivals im DACH-Raum (DE, AT, CH).
 * EU-WSDC-Events außerhalb DACH erhalten noindex und bleiben bewusst außerhalb der Sitemap.
 */
export interface SitemapExtraEntry {
  loc: string;
  changefreq: string;
  priority: string;
  alternates?: Array<{ hreflang: string; href: string }>;
}

export function buildSitemapXml(
  events: readonly WcsEvent[],
  todayIso: string,
  brand: BrandConfig = ACTIVE_BRAND,
  extraEntries: readonly SitemapExtraEntry[] = [],
): string {
  const base = brand.canonicalUrl.replace(/\/$/, '');
  const staticEntries: Array<{
    loc: string;
    changefreq: string;
    priority: string;
    alternates?: Array<{ hreflang: string; href: string }>;
  }> = [];

  const routeMappings = getRouteMappings(brand.id);
  for (const route of routeMappings) {
    if (route.key === 'stats' || route.key === 'planer') continue;
    if (route.key === 'pros' && brand.id !== 'sugarpush') continue;
    if ((route.key === 'insights' || route.key === 'wsdcProgression') && brand.id !== 'sugarpush') continue;
    if (route.key === 'worldMap' && brand.id !== 'sugarpush') continue;
    if (route.key === 'about' && brand.id !== 'sugarpush') continue;
    if (route.key === 'netzwerk' && brand.id === 'sugarpush') continue;
    if (route.key === 'veranstalter' && !brand.features.organizersDirectory) continue;
    const deHref = `${base}${route.de}`;
    if (route.en) {
      const enHref = `${base}${route.en}`;
      const xDefaultHref = brand.id === 'sugarpush' ? enHref : deHref;
      const alternates = [
        { hreflang: 'de', href: deHref },
        { hreflang: 'en', href: enHref },
        { hreflang: 'x-default', href: xDefaultHref },
      ];
      staticEntries.push({
        loc: brand.id === 'sugarpush' ? enHref : deHref,
        changefreq: route.changefreq,
        priority: route.priority,
        alternates,
      });
      staticEntries.push({
        loc: brand.id === 'sugarpush' ? deHref : enHref,
        changefreq: route.changefreq,
        priority: route.priority,
        alternates,
      });
    } else {
      staticEntries.push({
        loc: deHref,
        changefreq: route.changefreq,
        priority: route.priority,
      });
    }
  }

  const eventUrls = events
    .filter((ev) => hasEventDetailPage(ev) && isIndexableEventPage(ev, brand))
    .flatMap((ev) => {
      const generatedLocales = getEventGeneratedLocales(ev, brand);
      if (generatedLocales.length === 0) return [];
      const slug = buildEventSlug(ev);
      const deHref =
        brand.id === 'sugarpush' ? `${base}/de/events/${slug}/` : `${base}/events/${slug}/`;
      const enHref =
        brand.id === 'sugarpush' ? `${base}/events/${slug}/` : `${base}/en/events/${slug}/`;
      const hasBoth = generatedLocales.includes('de') && generatedLocales.includes('en');
      const xDefaultHref = brand.id === 'sugarpush' ? enHref : deHref;
      const alternates = hasBoth
        ? [
            { hreflang: 'de', href: deHref },
            { hreflang: 'en', href: enHref },
            { hreflang: 'x-default', href: xDefaultHref },
          ]
        : undefined;
      const changefreq = isDatedEvent(ev) ? 'weekly' : 'monthly';
      const priority = ev.wsdc ? '0.65' : isDatedEvent(ev) ? '0.7' : '0.75';
      const ordered = brand.id === 'sugarpush' ? ['en', 'de'] : ['de', 'en'];
      return ordered
        .filter((loc): loc is 'de' | 'en' => generatedLocales.includes(loc as 'de' | 'en'))
        .map((loc) => ({
          loc: loc === 'en' ? enHref : deHref,
          changefreq,
          priority,
          alternates,
        }));
    });

  const mergedAlternatesByLoc = new Map<string, Array<{ hreflang: string; href: string }>>();
  for (const extra of extraEntries) {
    if (!extra.alternates?.length) continue;
    for (const alt of extra.alternates) {
      if (alt.hreflang === 'x-default') continue;
      mergedAlternatesByLoc.set(alt.href, extra.alternates);
    }
  }

  const entries = [...staticEntries, ...extraEntries, ...eventUrls]
    .map((u) => {
      const effectiveAlts = mergedAlternatesByLoc.get(u.loc) ?? u.alternates;
      const altLines = effectiveAlts
        ? '\n' +
          effectiveAlts
            .map(
              (alt) =>
                `    <xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${alt.href}" />`,
            )
            .join('\n')
        : '';
      return `  <url>
    <loc>${u.loc}</loc>${altLines}
    <lastmod>${todayIso}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries}
</urlset>
`;
}
