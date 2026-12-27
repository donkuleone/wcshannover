import { ACTIVE_BRAND } from '../brands/index.ts';
import {
  detectEventCountryCode,
  extractDistanceKm,
  formatCityDisplayName,
  isCoordPlausibleForRegion,
  normalizeKey,
} from './geo.ts';
import { getMonthShortNames, getWeekdayShortNames, pickPublic, type Locale, type PublicLocale } from './i18n.ts';
import type {
  EventCategory,
  EventLinks,
  InklPartyValue,
  MembershipSourceLink,
  WcsEvent,
} from './types.ts';

export function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

export function getTodayIso(now = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function isValidHttpUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return /^https?:\/\/.+/i.test(trimmed);
}

export function normalizeUrlForCompare(url: string): string {
  return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
}

export function getEventLinks(
  ev: Pick<WcsEvent, 'quelle' | 'website' | 'anmeldung'>,
): EventLinks {
  const rawWebsite = isValidHttpUrl(ev.website) ? ev.website.trim() : '';
  const rawAnmeldung = isValidHttpUrl(ev.anmeldung) ? ev.anmeldung.trim() : '';
  const rawQuelle = isValidHttpUrl(ev.quelle) ? ev.quelle.trim() : '';

  const website = rawWebsite;
  const anmeldung =
    rawAnmeldung && normalizeUrlForCompare(rawAnmeldung) !== normalizeUrlForCompare(website)
      ? rawAnmeldung
      : '';
  const quelle =
    rawQuelle &&
    normalizeUrlForCompare(rawQuelle) !== normalizeUrlForCompare(website) &&
    normalizeUrlForCompare(rawQuelle) !== normalizeUrlForCompare(anmeldung)
      ? rawQuelle
      : '';

  return {
    quelle,
    website,
    anmeldung,
    infoUrl: website || anmeldung || quelle || '',
  };
}

/**
 * Liefert ein passendes Button-Label für Spalte R (`anmeldung`):
 * Bei Vereins-Mitgliedschafts-/Aufnahmeantrags-Links „Mitgliedschaft“ / „Membership“,
 * bei Probetraining-/Schnupper-Links „Probetraining“ / „Trial class“, sonst „Anmeldung“ / „Register“.
 */
export function getRegistrationLinkLabel(url: string, locale: PublicLocale = 'de'): string {
  const normalized = String(url || '').trim().toLowerCase();
  if (!normalized) {
    return pickPublic(
      { de: 'Anmeldung', en: 'Register', fr: 'Inscription', pl: 'Zapisy' },
      locale,
    );
  }
  if (
    /(mitglied|beitritt|aufnahmeantrag|aufnahme-antrag|membership|vereinsbeitritt)/i.test(
      normalized,
    )
  ) {
    return pickPublic(
      { de: 'Mitgliedschaft', en: 'Membership', fr: 'Adhésion', pl: 'Członkostwo' },
      locale,
    );
  }
  if (/(probetraining|schnupperstunde|probestunde)/i.test(normalized)) {
    return pickPublic(
      { de: 'Probetraining', en: 'Trial class', fr: 'Cours d’essai', pl: 'Zajęcia próbne' },
      locale,
    );
  }
  return pickPublic(
    { de: 'Anmeldung', en: 'Register', fr: 'Inscription', pl: 'Zapisy' },
    locale,
  );
}

function deriveMembershipSourceLabel(url: string, locale: PublicLocale = 'de'): string {
  const lower = url.toLowerCase();
  if (/satzung/.test(lower)) {
    return pickPublic(
      { de: 'Satzung', en: 'Bylaws (DE)', fr: 'Statuts (DE)', pl: 'Statut (DE)' },
      locale,
    );
  }
  if (/beitragsordnung|beitraege|beitrag/.test(lower)) {
    return pickPublic(
      { de: 'Beitragsordnung', en: 'Fee schedule (DE)', fr: 'Barème des cotisations (DE)', pl: 'Tabela opłat (DE)' },
      locale,
    );
  }
  if (/agb|geschaeftsbedingung/.test(lower)) {
    return pickPublic(
      { de: 'AGB', en: 'Terms (DE)', fr: 'CGV (DE)', pl: 'Regulamin (DE)' },
      locale,
    );
  }
  if (/preis|tarif/.test(lower)) {
    return pickPublic(
      { de: 'Preise & Tarife', en: 'Pricing & Fees', fr: 'Tarifs', pl: 'Ceny i opłaty' },
      locale,
    );
  }
  if (/aufnahme|beitritt|mitglied/.test(lower)) {
    return pickPublic(
      { de: 'Mitgliedschafts-Infos', en: 'Membership info', fr: 'Infos d’adhésion', pl: 'Informacje o członkostwie' },
      locale,
    );
  }
  return pickPublic(
    { de: 'Tarife & Infos', en: 'Fees & Info', fr: 'Tarifs et infos', pl: 'Opłaty i informacje' },
    locale,
  );
}

/**
 * Parst eine oder mehrere (durch `|` oder Zeilenumbruch getrennte) Quellen-URLs
 * aus Spalte AA (`mitgliedschaft_quelle`) in deduplizierte, sprechend beschriftete Links.
 */
export function parseMembershipSources(
  raw?: string,
  locale: Locale = 'de',
): MembershipSourceLink[] {
  if (!raw) return [];
  const parts = String(raw)
    .split(/[\n|]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const links: MembershipSourceLink[] = [];
  for (const part of parts) {
    if (!isValidHttpUrl(part)) continue;
    const norm = normalizeUrlForCompare(part);
    if (seen.has(norm)) continue;
    seen.add(norm);
    links.push({ url: part, label: deriveMembershipSourceLabel(part, locale) });
  }
  return links;
}

export function normalizeIsoDate(raw: unknown): string {
  if (!raw) return '';
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return `${raw.getFullYear()}-${pad2(raw.getMonth() + 1)}-${pad2(raw.getDate())}`;
  }
  const str = String(raw).trim();
  if (!str) return '';

  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${pad2(Number(isoMatch[2]))}-${pad2(Number(isoMatch[3]))}`;
  }

  const deMatch = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (deMatch) {
    return `${deMatch[3]}-${pad2(Number(deMatch[2]))}-${pad2(Number(deMatch[1]))}`;
  }

  const gvizDate = str.match(/^Date\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})/);
  if (gvizDate) {
    return `${gvizDate[1]}-${pad2(Number(gvizDate[2]) + 1)}-${pad2(Number(gvizDate[3]))}`;
  }

  return '';
}

export function parseWsdcFlag(raw: unknown): boolean {
  const val = String(raw ?? '').trim().toLowerCase();
  return ['ja', 'yes', 'true', '1', 'x', 'wsdc'].includes(val);
}

export function parseProFlag(raw: unknown): boolean {
  const val = String(raw ?? '').trim().toLowerCase();
  return ['ja', 'yes', 'true', '1', 'x', 'pro'].includes(val);
}

export function parseInklParty(raw: unknown): InklPartyValue {
  const val = String(raw ?? '').trim().toLowerCase();
  if (!val) return '';
  if (['offen', 'open', 'ja', 'yes', 'public', 'extern', 'abendkasse', 'ja_offen'].includes(val)) {
    return 'offen';
  }
  if (
    ['teilnehmer', 'intern', 'pass', 'fullpass', 'ja_intern', 'closed', 'geschlossen'].includes(val)
  ) {
    return 'teilnehmer';
  }
  return '';
}

export function parseEventEndDate(startIso: string, uhrzeitStr: string): string {
  if (!startIso || !uhrzeitStr) return '';
  const startParts = startIso.split('-').map(Number);
  if (startParts.length !== 3) return '';
  const startYear = startParts[0];

  const rangeMatch = String(uhrzeitStr).match(
    /(?:bis|–|-)\s*(?:[A-Za-zÄÖÜäöüß]{2,3}\.?\s*)?(\d{1,2})\.(\d{1,2})\.(?:(\d{4}))?/i,
  );
  if (!rangeMatch) return '';

  const endDay = parseInt(rangeMatch[1], 10);
  const endMonth = parseInt(rangeMatch[2], 10);
  let endYear = rangeMatch[3] ? parseInt(rangeMatch[3], 10) : startYear;
  if (endMonth < 1 || endMonth > 12 || endDay < 1 || endDay > 31) return '';

  let candidate = `${endYear}-${pad2(endMonth)}-${pad2(endDay)}`;
  if (!rangeMatch[3] && candidate < startIso) {
    endYear += 1;
    candidate = `${endYear}-${pad2(endMonth)}-${pad2(endDay)}`;
  }

  return candidate > startIso ? candidate : '';
}

export function formatDateDe(isoDate: string, locale: PublicLocale = 'de'): string {
  if (!isoDate) {
    return pickPublic(
      {
        de: 'Laufend / regelmäßig',
        en: 'Ongoing / regular',
        fr: 'En continu / régulier',
        pl: 'Regularnie / cyklicznie',
      },
      locale,
    );
  }
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(d.getTime())) return isoDate;
  const rawWd = getWeekdayShortNames(locale)[d.getDay()];
  const weekday = locale === 'de' ? `${rawWd}.` : rawWd;
  if (locale !== 'de') {
    const mon = getMonthShortNames(locale)[parts[1] - 1] ?? pad2(parts[1]);
    return `${weekday} ${parts[2]} ${mon} ${parts[0]}`;
  }
  return `${weekday} ${pad2(parts[2])}.${pad2(parts[1])}.${parts[0]}`;
}

export function extractShortTime(uhrzeit: string): string {
  const match = String(uhrzeit ?? '').match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!match) return '';
  return `${pad2(Number(match[1]))}:${match[2]}`;
}

function formatDateShortNoYear(isoDate: string, locale: PublicLocale = 'de'): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(d.getTime())) return isoDate;
  const rawWd = getWeekdayShortNames(locale)[d.getDay()];
  const weekday = locale === 'de' ? `${rawWd}.` : rawWd;
  if (locale !== 'de') {
    const mon = getMonthShortNames(locale)[parts[1] - 1] ?? pad2(parts[1]);
    return `${weekday} ${parts[2]} ${mon}`;
  }
  return `${weekday} ${pad2(parts[2])}.${pad2(parts[1])}.`;
}

export function formatEventDateDisplay(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'> & Partial<Pick<WcsEvent, 'wiederholung'>>,
  locale: PublicLocale = 'de',
): string {
  if (!ev.datum) {
    return pickPublic(
      {
        de: 'Laufend / regelmäßig',
        en: 'Ongoing / regular',
        fr: 'En continu / régulier',
        pl: 'Regularnie / cyklicznie',
      },
      locale,
    );
  }
  if (ev.wiederholung) {
    if (ev.endDatum && ev.endDatum > ev.datum) {
      const startText = formatDateDe(ev.datum, locale);
      const endText = formatDateDe(ev.endDatum, locale);
      return pickPublic(
        {
          de: `Ab ${startText} (bis ${endText})`,
          en: `From ${startText} (until ${endText})`,
          fr: `À partir du ${startText} (jusqu’au ${endText})`,
          pl: `Od ${startText} (do ${endText})`,
        },
        locale,
      );
    }
    const startText = formatDateDe(ev.datum, locale);
    return pickPublic(
      {
        de: `Ab ${startText} · regelmäßig`,
        en: `From ${startText} · recurring`,
        fr: `À partir du ${startText} · récurrent`,
        pl: `Od ${startText} · cyklicznie`,
      },
      locale,
    );
  }
  if (ev.endDatum && ev.endDatum > ev.datum) {
    const startYear = ev.datum.slice(0, 4);
    const endYear = ev.endDatum.slice(0, 4);
    if (startYear === endYear) {
      return `${formatDateShortNoYear(ev.datum, locale)} – ${formatDateDe(ev.endDatum, locale)}`;
    }
    return `${formatDateDe(ev.datum, locale)} – ${formatDateDe(ev.endDatum, locale)}`;
  }
  return formatDateDe(ev.datum, locale);
}

function parseOptionalCoord(raw: unknown, min: number, max: number): number | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim().replace(',', '.');
  if (!str) return null;
  // Reject values with multiple dots (e.g. German thousands separators like 52.504.725)
  if ((str.match(/\./g) || []).length > 1) return null;
  const num = Number(str);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

const VALID_CATEGORIES = new Set<EventCategory>([
  'party',
  'kurs',
  'workshop',
  'festival',
  'sonstiges',
]);

export function normalizeCategory(raw: unknown): EventCategory {
  const val = String(raw ?? 'sonstiges').trim().toLowerCase();
  if (VALID_CATEGORIES.has(val as EventCategory)) {
    return val as EventCategory;
  }
  if (['convention', 'weekender', 'wsdc', 'event'].includes(val)) {
    return 'festival';
  }
  return 'sonstiges';
}

export interface ParseRowsOptions {
  todayIso?: string;
}

/**
 * Parst Tabellenzeilen (exakt 18 Basisspalten A–R plus optionale v2-Spalten S–Z:
 * land, lat, lng, wiederholung, pro, inkl_party, parent_id, mitgliedschaft) in typisierte, gefilterte und sortierte WcsEvent-Einträge.
 */
export function parseRowsToEvents(
  rawRows: unknown[][],
  options: ParseRowsOptions = {},
): WcsEvent[] {
  if (!Array.isArray(rawRows) || rawRows.length === 0) return [];

  const today = options.todayIso ?? getTodayIso();
  const parsed: WcsEvent[] = [];

  let colMap = {
    status: 0,
    datum: 1,
    enddatum: 2,
    uhrzeit: 3,
    titel: 4,
    kategorie: 5,
    region: 6,
    regionLabel: 7,
    ort: 8,
    veranstalter: 9,
    preis: 10,
    quelle: 11,
    beschreibung: 12,
    id: 13,
    hinzugefuegt_am: 14,
    wsdc: 15,
    website: 16,
    anmeldung: 17,
    land: -1,
    lat: -1,
    lng: -1,
    wiederholung: -1,
    pro: -1,
    inklParty: -1,
    parentId: -1,
    mitgliedschaft: -1,
    mitgliedschaftQuelle: -1,
    hotelUrl: -1,
    trainer: -1,
    ticketStatus: -1,
    videoUrl: -1,
    anmeldungModus: -1,
    locationDetails: -1,
    highlight: -1,
  };

  const firstRowNormalized = rawRows[0].map((cell) => normalizeKey(cell));
  if (firstRowNormalized.includes('status') && firstRowNormalized.includes('titel')) {
    const findCol = (key: string, fallback: number) => {
      const idx = firstRowNormalized.indexOf(key);
      return idx !== -1 ? idx : fallback;
    };
    const findColAny = (keys: string[], fallback: number) => {
      for (const key of keys) {
        const idx = firstRowNormalized.indexOf(key);
        if (idx !== -1) return idx;
      }
      return fallback;
    };

    colMap = {
      status: findCol('status', 0),
      datum: findCol('datum', 1),
      enddatum: findColAny(['enddatum', 'enddate', 'bisdatum', 'bis'], -1),
      uhrzeit: findCol('uhrzeit', 3),
      titel: findCol('titel', 4),
      kategorie: findCol('kategorie', 5),
      region: findCol('region', 6),
      regionLabel: findCol('regionlabel', 7),
      ort: findCol('ort', 8),
      veranstalter: findCol('veranstalter', 9),
      preis: findCol('preis', 10),
      quelle: findCol('quelle', 11),
      beschreibung: findCol('beschreibung', 12),
      id: findCol('id', 13),
      hinzugefuegt_am: findCol('hinzugefuegtam', 14),
      wsdc: findCol('wsdc', 15),
      website: findColAny(['website', 'eventwebsite', 'eventurl', 'veranstalterurl', 'webseite'], 16),
      anmeldung: findColAny(
        ['anmeldung', 'registrierung', 'registration', 'tickets', 'anmeldelink', 'anmeldeurl'],
        17,
      ),
      land: findColAny(['land', 'country', 'countrycode'], -1),
      lat: findColAny(['lat', 'latitude', 'breitengrad'], -1),
      lng: findColAny(['lng', 'lon', 'longitude', 'laengengrad'], -1),
      wiederholung: findColAny(['wiederholung', 'recurrence', 'rhythmus'], -1),
      pro: findColAny(['pro', 'proevent', 'proworkshop', 'proevents'], -1),
      inklParty: findColAny(['inklparty', 'social', 'partyinkl', 'mitparty'], -1),
      parentId: findColAny(['parentid', 'gehoertzu', 'verbundenmit', 'parent'], -1),
      mitgliedschaft: findColAny(['mitgliedschaft', 'membership', 'mitgliedsbedingungen'], -1),
      mitgliedschaftQuelle: findColAny(
        ['mitgliedschaftquelle', 'mitgliedschafturl', 'mitgliedschaftlink', 'membershipsource'],
        -1,
      ),
      hotelUrl: findColAny(['hotelurl', 'eventhotel', 'hotel', 'hotellink'], -1),
      trainer: findColAny(['trainer', 'pros', 'gastpros', 'lineup', 'teachers', 'instructors'], -1),
      ticketStatus: findColAny(['ticketstatus', 'statusinfo', 'rolebalance', 'ticketsstatus'], -1),
      videoUrl: findColAny(['videourl', 'aftermovie', 'video', 'youtube'], -1),
      anmeldungModus: findColAny(
        ['anmeldungmodus', 'partnermodus', 'partner', 'anmeldeart', 'solopaar'],
        -1,
      ),
      locationDetails: findColAny(
        ['locationdetails', 'venueinfos', 'locationinfos', 'ausstattung', 'boden'],
        -1,
      ),
      highlight: findColAny(['highlight', 'besonderheit', 'communityhighlight', 'special'], -1),
    };
  }

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!Array.isArray(row)) continue;

    const status = String(row[colMap.status] ?? '').trim().toLowerCase();
    if (status === 'status' || (status !== 'aktiv' && status !== 'manuell')) continue;

    const datum = normalizeIsoDate(row[colMap.datum]);
    const explicitEndDatum =
      colMap.enddatum >= 0 ? normalizeIsoDate(row[colMap.enddatum]) : '';
    const uhrzeit = String(row[colMap.uhrzeit] ?? '').trim();
    const endDatum =
      explicitEndDatum && (!datum || explicitEndDatum > datum)
        ? explicitEndDatum
        : parseEventEndDate(datum, uhrzeit);

    const titel = String(row[colMap.titel] ?? '').trim();
    if (!titel || titel.toLowerCase() === 'titel') continue;

    const wiederholung =
      colMap.wiederholung >= 0 ? String(row[colMap.wiederholung] ?? '').trim() : '';

    if (wiederholung) {
      if (endDatum && endDatum < today) continue;
    } else {
      const effectiveEndDate = endDatum || datum;
      if (effectiveEndDate && effectiveEndDate < today) continue;
    }

    const kategorie = normalizeCategory(row[colMap.kategorie]);
    const rawRegion = String(row[colMap.region] ?? '').trim();
    const rawRegionLabel = String(row[colMap.regionLabel] ?? '').trim();
    const regionKey =
      normalizeKey(rawRegion || rawRegionLabel.split('·')[0]) ||
      (ACTIVE_BRAND.id === 'sugarpush' ? 'sonstige' : 'hannover');

    const rawLat = colMap.lat >= 0 ? parseOptionalCoord(row[colMap.lat], -90, 90) : null;
    const rawLng = colMap.lng >= 0 ? parseOptionalCoord(row[colMap.lng], -180, 180) : null;
    const hasPlausibleSheetCoords =
      rawLat !== null &&
      rawLng !== null &&
      isCoordPlausibleForRegion([rawLat, rawLng], regionKey);
    const lat = hasPlausibleSheetCoords ? rawLat : null;
    const lng = hasPlausibleSheetCoords ? rawLng : null;
    const explicitCoords = lat !== null && lng !== null ? { lat, lng } : null;

    const distanceKm = extractDistanceKm(regionKey, rawRegionLabel, explicitCoords);
    const ort = String(row[colMap.ort] ?? '').trim();
    const veranstalter = String(row[colMap.veranstalter] ?? '').trim();
    const preis = String(row[colMap.preis] ?? '').trim();
    const quelle = String(row[colMap.quelle] ?? '').trim();
    const beschreibung = String(row[colMap.beschreibung] ?? '').trim();
    const id = String(row[colMap.id] ?? `row-${i}`).trim() || `row-${i}`;
    const hinzugefuegt_am = String(row[colMap.hinzugefuegt_am] ?? '').trim();
    const wsdc = parseWsdcFlag(row[colMap.wsdc]);
    const pro = !wsdc && (colMap.pro >= 0 ? parseProFlag(row[colMap.pro]) : false);
    const rawInklParty = colMap.inklParty >= 0 ? parseInklParty(row[colMap.inklParty]) : '';
    const inklParty: InklPartyValue = kategorie === 'party' ? '' : rawInklParty;
    const rawParentId = colMap.parentId >= 0 ? String(row[colMap.parentId] ?? '').trim() : '';
    const parentId = rawParentId && rawParentId !== id ? rawParentId : '';
    const mitgliedschaft =
      colMap.mitgliedschaft >= 0 ? String(row[colMap.mitgliedschaft] ?? '').trim() : '';
    const mitgliedschaftQuelle =
      colMap.mitgliedschaftQuelle >= 0
        ? String(row[colMap.mitgliedschaftQuelle] ?? '').trim()
        : '';
    const rawHotelUrl = colMap.hotelUrl >= 0 ? String(row[colMap.hotelUrl] ?? '').trim() : '';
    const hotelUrl = isValidHttpUrl(rawHotelUrl) ? rawHotelUrl : '';
    const trainer = colMap.trainer >= 0 ? String(row[colMap.trainer] ?? '').trim() : '';
    const ticketStatus =
      colMap.ticketStatus >= 0 ? String(row[colMap.ticketStatus] ?? '').trim() : '';
    const rawVideoUrl = colMap.videoUrl >= 0 ? String(row[colMap.videoUrl] ?? '').trim() : '';
    const videoUrl = isValidHttpUrl(rawVideoUrl) ? rawVideoUrl : '';
    const anmeldungModus =
      colMap.anmeldungModus >= 0 ? String(row[colMap.anmeldungModus] ?? '').trim() : '';
    const locationDetails =
      colMap.locationDetails >= 0 ? String(row[colMap.locationDetails] ?? '').trim() : '';
    const highlight = colMap.highlight >= 0 ? String(row[colMap.highlight] ?? '').trim() : '';
    const explicitCountry = colMap.land >= 0 ? String(row[colMap.land] ?? '').trim() : '';
    const countryCode = detectEventCountryCode(regionKey, rawRegionLabel, ort, explicitCountry);
    const website = String(row[colMap.website] ?? '').trim();
    const anmeldung = String(row[colMap.anmeldung] ?? '').trim();

    const regionLabel =
      rawRegionLabel || formatCityDisplayName(regionKey, '');

    parsed.push({
      status: status === 'manuell' ? 'manuell' : 'aktiv',
      id,
      datum,
      endDatum,
      uhrzeit,
      titel,
      kategorie,
      region: regionKey,
      regionLabel,
      distanceKm,
      countryCode,
      ort,
      veranstalter,
      preis,
      quelle,
      beschreibung,
      hinzugefuegt_am,
      wsdc,
      pro,
      ...(inklParty ? { inklParty } : {}),
      ...(parentId ? { parentId } : {}),
      ...(mitgliedschaft ? { mitgliedschaft } : {}),
      ...(mitgliedschaftQuelle ? { mitgliedschaftQuelle } : {}),
      ...(hotelUrl ? { hotelUrl } : {}),
      ...(trainer ? { trainer } : {}),
      ...(ticketStatus ? { ticketStatus } : {}),
      ...(videoUrl ? { videoUrl } : {}),
      ...(anmeldungModus ? { anmeldungModus } : {}),
      ...(locationDetails ? { locationDetails } : {}),
      ...(highlight ? { highlight } : {}),
      website,
      anmeldung,
      wiederholung,
      lat,
      lng,
      ...(explicitCoords ? { coordSource: 'sheet' as const } : {}),
    });
  }

  const sortDateFor = (ev: WcsEvent): string =>
    ev.wiederholung && ev.datum && ev.datum < today ? '' : ev.datum;

  parsed.sort((a, b) => {
    const da = sortDateFor(a);
    const db = sortDateFor(b);
    if (da && db) {
      if (da !== db) return da.localeCompare(db);
      return a.titel.localeCompare(b.titel, 'de');
    }
    if (da && !db) return -1;
    if (!da && db) return 1;
    return a.titel.localeCompare(b.titel, 'de');
  });

  return parsed;
}

/**
 * Erzeugt Schema.org ItemList JSON-LD für bis zu 25 datierte Veranstaltungen.
 */
export function buildEventsJsonLd(eventsList: WcsEvent[]) {
  const datedEvents = eventsList.filter((ev) => !ev.wsdc && Boolean(ev.datum)).slice(0, 25);
  const itemListElement = datedEvents.map((ev, idx) => {
    const cityName = formatCityDisplayName(ev.region, ev.regionLabel);
    const eventObj: Record<string, unknown> = {
      '@type': 'DanceEvent',
      name: ev.titel,
      startDate: ev.datum,
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus: 'https://schema.org/EventScheduled',
      location: {
        '@type': 'Place',
        name: ev.ort || cityName,
        address: {
          '@type': 'PostalAddress',
          addressLocality: cityName,
          addressCountry: ev.countryCode && ev.countryCode !== 'EU' ? ev.countryCode : 'DE',
        },
      },
    };

    if (ev.endDatum) eventObj.endDate = ev.endDatum;
    if (ev.beschreibung) eventObj.description = ev.beschreibung;
    if (ev.veranstalter) {
      eventObj.organizer = {
        '@type': 'Organization',
        name: ev.veranstalter,
      };
    }
    const links = getEventLinks(ev);
    if (links.infoUrl) eventObj.url = links.infoUrl;

    return {
      '@type': 'ListItem',
      position: idx + 1,
      item: eventObj,
    };
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'West Coast Swing Veranstaltungen Hannover & Region',
    itemListElement,
  };
}

/**
 * Erkennt case-insensitiv, ob der Veranstaltername bereits im Orts-String enthalten ist
 * (z. B. „TanzCentrum Kressler“ in „TanzCentrum Kressler, Havelser Straße 3, 30823 Garbsen“).
 */
export function isOrganizerInLocation(veranstalter: string, ort: string): boolean {
  const org = veranstalter.trim().toLowerCase().replace(/\s+/g, ' ');
  const loc = ort.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!org || !loc) return false;
  return loc.includes(org);
}

/**
 * Ergänzt auf Event-Cards ohne eigene Preis-Überschrift bei Platzhaltern wie
 * „Siehe Veranstalterseite“ automatisch das Präfix „Preis: …“.
 */
export function formatInlinePrice(preis: string): string {
  const clean = String(preis || '').trim();
  if (!clean) return '';
  if (/^siehe\b/i.test(clean)) {
    return `Preis: ${clean}`;
  }
  return clean;
}
