/**
 * Gemeinsame Hilfsfunktionen für die Cloudflare-D1-Integration
 * (D1 → events.json-Export & lesende Pages-Function-API).
 */

export const D1_EVENT_COLUMNS = [
  'id',
  'status',
  'datum',
  'end_datum',
  'uhrzeit',
  'titel',
  'kategorie',
  'region',
  'region_label',
  'distance_km',
  'country_code',
  'ort',
  'veranstalter',
  'preis',
  'quelle',
  'beschreibung',
  'hinzugefuegt_am',
  'wsdc',
  'pro',
  'inkl_party',
  'parent_id',
  'mitgliedschaft',
  'mitgliedschaft_quelle',
  'hotel_url',
  'trainer',
  'ticket_status',
  'video_url',
  'anmeldung_modus',
  'location_details',
  'highlight',
  'website',
  'anmeldung',
  'wiederholung',
  'lat',
  'lng',
  'coord_source',
  'course_weekday',
  'course_start_time',
  'course_end_time',
  'course_level',
  'course_format',
  'course_entry',
  'course_partner',
  'course_language',
  'last_verified_at',
  'verify_status',
  'source_lang',
  'slug',
] as const;

export type D1EventColumn = (typeof D1_EVENT_COLUMNS)[number];

export interface D1EventRow {
  id: string;
  status: string;
  datum: string;
  end_datum: string;
  uhrzeit: string;
  titel: string;
  kategorie: string;
  region: string;
  region_label: string;
  distance_km: number | null;
  country_code: string;
  ort: string;
  veranstalter: string;
  preis: string;
  quelle: string;
  beschreibung: string;
  hinzugefuegt_am: string;
  wsdc: 0 | 1;
  pro: 0 | 1;
  inkl_party: string;
  parent_id: string;
  mitgliedschaft: string;
  mitgliedschaft_quelle: string;
  hotel_url: string;
  trainer: string;
  ticket_status: string;
  video_url: string;
  anmeldung_modus: string;
  location_details: string;
  highlight: string;
  website: string;
  anmeldung: string;
  wiederholung: string;
  lat: number | null;
  lng: number | null;
  coord_source: string;
  course_weekday: string;
  course_start_time: string;
  course_end_time: string;
  course_level: string;
  course_format: string;
  course_entry: string;
  course_partner: string;
  course_language: string;
  last_verified_at: string;
  verify_status: string;
  source_lang: string;
  slug: string;
}

export interface D1ApiEvent {
  id: string;
  status: string;
  datum: string;
  endDatum: string;
  uhrzeit: string;
  titel: string;
  kategorie: string;
  region: string;
  regionLabel: string;
  distanceKm: number | null;
  countryCode: string;
  ort: string;
  veranstalter: string;
  preis: string;
  quelle: string;
  beschreibung: string;
  hinzugefuegt_am: string;
  wsdc: boolean;
  pro: boolean;
  inklParty: string;
  parentId: string;
  mitgliedschaft: string;
  mitgliedschaftQuelle: string;
  hotelUrl: string;
  trainer: string;
  ticketStatus: string;
  videoUrl: string;
  anmeldungModus: string;
  locationDetails: string;
  highlight: string;
  website: string;
  anmeldung: string;
  wiederholung: string;
  lat: number | null;
  lng: number | null;
  coordSource: string;
  /** Community-Hero-Badge (nur gesetzt, wenn true). */
  hero?: boolean;
  /** Strukturierte Kursfelder (Migration 027, nur gesetzt wenn nicht leer). */
  courseWeekday?: string;
  courseStartTime?: string;
  courseEndTime?: string;
  courseLevel?: string;
  courseFormat?: string;
  courseEntry?: string;
  coursePartner?: string;
  courseLanguage?: string;
  lastVerifiedAt?: string;
  verifyStatus?: string;
  /** Originalsprache der Event-Beschreibung (Migration 029, nur gesetzt wenn nicht leer). */
  sourceLang?: string;
  /** Persistenter stabiler URL-Slug (Migration 036, nur gesetzt wenn nicht leer). */
  slug?: string;
}

export type EventMissingFilter = 'trainer' | 'verified' | 'course_fields' | 'exact_coords';

export interface EventQueryFilters {
  region?: string;
  kategorie?: string;
  country?: string;
  countries?: string[];
  wsdc?: boolean;
  pro?: boolean;
  missing?: EventMissingFilter;
  q?: string;
  limit: number;
  offset: number;
}

export const ALLOWED_CORS_ORIGINS = new Set<string>([
  'https://www.wcs-hannover.de',
  'https://wcs-hannover.de',
  'https://sugarpush.dance',
  'https://www.sugarpush.dance',
]);

function str(value: unknown): string {
  return value == null ? '' : String(value).trim();
}

function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function boolToInt(value: unknown): 0 | 1 {
  return value === true || value === 1 || value === '1' || String(value).toLowerCase() === 'ja'
    ? 1
    : 0;
}

/**
 * Konvertiert einen Event-Eintrag aus public/data/events.json in ein D1-Zeilenobjekt.
 */
export function mapEventToD1Row(event: Record<string, unknown>): D1EventRow {
  const id = str(event.id);
  const titel = str(event.titel);
  if (!id) {
    throw new Error(`Event ohne id kann nicht nach D1 synchronisiert werden (titel="${titel}").`);
  }
  const distanceKm = numOrNull(event.distanceKm);
  return {
    id,
    status: str(event.status) || 'aktiv',
    datum: str(event.datum),
    end_datum: str(event.endDatum),
    uhrzeit: str(event.uhrzeit),
    titel,
    kategorie: str(event.kategorie) || 'sonstiges',
    region: str(event.region),
    region_label: str(event.regionLabel),
    distance_km: distanceKm === null ? null : Math.round(distanceKm),
    country_code: str(event.countryCode).toUpperCase(),
    ort: str(event.ort),
    veranstalter: str(event.veranstalter),
    preis: str(event.preis),
    quelle: str(event.quelle),
    beschreibung: str(event.beschreibung),
    hinzugefuegt_am: str(event.hinzugefuegt_am),
    wsdc: boolToInt(event.wsdc),
    pro: boolToInt(event.pro),
    inkl_party: str(event.inklParty),
    parent_id: str(event.parentId),
    mitgliedschaft: str(event.mitgliedschaft),
    mitgliedschaft_quelle: str(event.mitgliedschaftQuelle),
    hotel_url: str(event.hotelUrl),
    trainer: str(event.trainer),
    ticket_status: str(event.ticketStatus),
    video_url: str(event.videoUrl),
    anmeldung_modus: str(event.anmeldungModus),
    location_details: str(event.locationDetails),
    highlight: str(event.highlight),
    website: str(event.website),
    anmeldung: str(event.anmeldung),
    wiederholung: str(event.wiederholung),
    lat: numOrNull(event.lat),
    lng: numOrNull(event.lng),
    coord_source: str(event.coordSource),
    course_weekday: str(event.courseWeekday),
    course_start_time: str(event.courseStartTime),
    course_end_time: str(event.courseEndTime),
    course_level: str(event.courseLevel),
    course_format: str(event.courseFormat),
    course_entry: str(event.courseEntry),
    course_partner: str(event.coursePartner),
    course_language: str(event.courseLanguage),
    last_verified_at: str(event.lastVerifiedAt),
    verify_status: str(event.verifyStatus),
    source_lang: str(event.sourceLang).toLowerCase(),
    slug: str(event.slug).toLowerCase(),
  };
}

/**
 * Konvertiert eine D1-Datenbankzeile zurück in das JSON-Format der Frontend-App.
 */
export function mapD1RowToApiEvent(row: Record<string, unknown>): D1ApiEvent {
  const courseWeekday = str(row.course_weekday);
  const courseStartTime = str(row.course_start_time);
  const courseEndTime = str(row.course_end_time);
  const courseLevel = str(row.course_level);
  const courseFormat = str(row.course_format);
  const courseEntry = str(row.course_entry);
  const coursePartner = str(row.course_partner);
  const courseLanguage = str(row.course_language);
  const lastVerifiedAt = str(row.last_verified_at);
  const verifyStatus = str(row.verify_status);
  const sourceLang = str(row.source_lang).toLowerCase();
  const slug = str(row.slug).toLowerCase();
  return {
    id: str(row.id),
    status: str(row.status),
    datum: str(row.datum),
    endDatum: str(row.end_datum),
    uhrzeit: str(row.uhrzeit),
    titel: str(row.titel),
    kategorie: str(row.kategorie),
    region: str(row.region),
    regionLabel: str(row.region_label),
    distanceKm: numOrNull(row.distance_km),
    countryCode: str(row.country_code),
    ort: str(row.ort),
    veranstalter: str(row.veranstalter),
    preis: str(row.preis),
    quelle: str(row.quelle),
    beschreibung: str(row.beschreibung),
    hinzugefuegt_am: str(row.hinzugefuegt_am),
    wsdc: Number(row.wsdc) === 1,
    pro: Number(row.pro) === 1,
    inklParty: str(row.inkl_party),
    parentId: str(row.parent_id),
    mitgliedschaft: str(row.mitgliedschaft),
    mitgliedschaftQuelle: str(row.mitgliedschaft_quelle),
    hotelUrl: str(row.hotel_url),
    trainer: str(row.trainer),
    ticketStatus: str(row.ticket_status),
    videoUrl: str(row.video_url),
    anmeldungModus: str(row.anmeldung_modus),
    locationDetails: str(row.location_details),
    highlight: str(row.highlight),
    website: str(row.website),
    anmeldung: str(row.anmeldung),
    wiederholung: str(row.wiederholung),
    lat: numOrNull(row.lat),
    lng: numOrNull(row.lng),
    coordSource: str(row.coord_source),
    // Community-Hero-Badge (Spalte `events.hero`, nur gesetzt wenn 1 – Migration 008)
    ...(Number(row.hero) === 1 ? { hero: true } : {}),
    // Strukturierte Kursfelder (Migration 027, nur gesetzt wenn nicht leer)
    ...(courseWeekday ? { courseWeekday } : {}),
    ...(courseStartTime ? { courseStartTime } : {}),
    ...(courseEndTime ? { courseEndTime } : {}),
    ...(courseLevel ? { courseLevel } : {}),
    ...(courseFormat ? { courseFormat } : {}),
    ...(courseEntry ? { courseEntry } : {}),
    ...(coursePartner ? { coursePartner } : {}),
    ...(courseLanguage ? { courseLanguage } : {}),
    ...(lastVerifiedAt ? { lastVerifiedAt } : {}),
    ...(verifyStatus ? { verifyStatus } : {}),
    // Originalsprache der Beschreibung (Migration 029, nur gesetzt wenn nicht leer)
    ...(sourceLang ? { sourceLang } : {}),
    // Persistenter stabiler URL-Slug (Migration 036, nur gesetzt wenn nicht leer)
    ...(slug ? { slug } : {}),
  };
}

/**
 * Escape für SQLite-Literale (für lokale SQL-Exporte / --sql-out).
 */
export function toSqlLiteral(value: string | number | null): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }
  return `'${String(value).replace(/'/g, "''")}'`;
}

/**
 * Baut einen parametrisierten INSERT ... ON CONFLICT DO UPDATE Satz für D1 HTTP API.
 * Schützt einen bestehenden nicht-leeren `events.slug` standardmäßig vor versehentlichem Überschreiben.
 */
export function buildUpsertEventQuery(
  row: D1EventRow,
  options: { forceSlugUpdate?: boolean } = {},
): {
  sql: string;
  params: (string | number | null)[];
} {
  const cols = D1_EVENT_COLUMNS.join(', ');
  const placeholders = D1_EVENT_COLUMNS.map(() => '?').join(', ');
  const updates = D1_EVENT_COLUMNS.filter((c) => c !== 'id')
    .map((c) =>
      c === 'slug' && !options.forceSlugUpdate
        ? "slug = CASE WHEN events.slug != '' THEN events.slug ELSE excluded.slug END"
        : `${c} = excluded.${c}`,
    )
    .join(', ');
  const sql = `INSERT INTO events (${cols}, updated_at) VALUES (${placeholders}, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) ON CONFLICT(id) DO UPDATE SET ${updates}, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`;
  const params = D1_EVENT_COLUMNS.map((c) => row[c]);
  return { sql, params };
}

/**
 * Baut ein vollständiges idempotentes SQL-Skript (z. B. für --sql-out oder wrangler d1 execute).
 */
export function buildSyncSqlScript(
  rows: D1EventRow[],
  meta: Record<string, string> = {},
): string {
  const cols = D1_EVENT_COLUMNS.join(', ');
  const updates = D1_EVENT_COLUMNS.filter((c) => c !== 'id')
    .map((c) =>
      c === 'slug'
        ? "slug = CASE WHEN events.slug != '' THEN events.slug ELSE excluded.slug END"
        : `${c} = excluded.${c}`,
    )
    .join(', ');

  const lines: string[] = [
    '-- Generiert von buildSyncSqlScript (idempotenter Snapshot-Sync)',
    'DELETE FROM events;',
  ];

  for (const row of rows) {
    const values = D1_EVENT_COLUMNS.map((c) => toSqlLiteral(row[c])).join(', ');
    lines.push(
      `INSERT INTO events (${cols}, updated_at) VALUES (${values}, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) ON CONFLICT(id) DO UPDATE SET ${updates}, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`,
    );
  }

  for (const [key, value] of Object.entries(meta)) {
    lines.push(
      `INSERT INTO sync_meta (key, value, updated_at) VALUES (${toSqlLiteral(key)}, ${toSqlLiteral(value)}, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`,
    );
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Parst und validiert URL-Query-Parameter für GET /api/events.
 */
export function parseEventQueryFilters(searchParams: URLSearchParams): EventQueryFilters {
  const rawLimit = Number(searchParams.get('limit') || '100');
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(500, Math.floor(rawLimit)))
    : 100;

  const rawOffset = Number(searchParams.get('offset') || '0');
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;

  const region = str(searchParams.get('region')).toLowerCase() || undefined;
  const kategorie = str(searchParams.get('kategorie')).toLowerCase() || undefined;
  const country = str(searchParams.get('country') || searchParams.get('land')).toUpperCase() || undefined;
  const q = str(searchParams.get('q')) || undefined;

  const wsdcParam = str(searchParams.get('wsdc')).toLowerCase();
  const wsdc =
    wsdcParam === '1' || wsdcParam === 'true' || wsdcParam === 'ja'
      ? true
      : wsdcParam === '0' || wsdcParam === 'false'
        ? false
        : undefined;

  const proParam = str(searchParams.get('pro')).toLowerCase();
  const pro =
    proParam === '1' || proParam === 'true' || proParam === 'ja'
      ? true
      : proParam === '0' || proParam === 'false'
        ? false
        : undefined;

  const ALLOWED_MISSING_FILTERS = new Set<EventMissingFilter>([
    'trainer',
    'verified',
    'course_fields',
    'exact_coords',
  ]);
  const rawMissing = str(searchParams.get('missing')).toLowerCase() as EventMissingFilter;
  const missing = ALLOWED_MISSING_FILTERS.has(rawMissing) ? rawMissing : undefined;

  const rawCountries = str(searchParams.get('countries'));
  const parsedCountries = rawCountries
    ? Array.from(
        new Set(
          rawCountries
            .split(',')
            .map((c) => c.trim().toUpperCase())
            .filter((c) => /^[A-Z]{2}$/.test(c)),
        ),
      ).slice(0, 60)
    : [];
  const countries = parsedCountries.length > 0 ? parsedCountries : undefined;

  return {
    region,
    kategorie,
    country,
    ...(countries ? { countries } : {}),
    wsdc,
    pro,
    ...(missing ? { missing } : {}),
    q,
    limit,
    offset,
  };
}

/**
 * Baut parametrisierte SELECT- und COUNT-Abfragen für GET /api/events.
 */
export function buildEventListQuery(filters: EventQueryFilters): {
  sql: string;
  countSql: string;
  params: (string | number)[];
  countParams: (string | number)[];
} {
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (filters.region) {
    where.push('LOWER(region) = ?');
    params.push(filters.region);
  }
  if (filters.kategorie) {
    where.push('LOWER(kategorie) = ?');
    params.push(filters.kategorie);
  }
  if (filters.country) {
    where.push('UPPER(country_code) = ?');
    params.push(filters.country);
  }
  if (filters.countries && filters.countries.length > 0) {
    const placeholders = filters.countries.map(() => '?').join(', ');
    where.push(`UPPER(country_code) IN (${placeholders})`);
    params.push(...filters.countries);
  }
  if (filters.wsdc !== undefined) {
    where.push('wsdc = ?');
    params.push(filters.wsdc ? 1 : 0);
  }
  if (filters.pro !== undefined) {
    where.push('pro = ?');
    params.push(filters.pro ? 1 : 0);
  }
  if (filters.missing) {
    where.push("LOWER(status) != 'archiv'");
    if (filters.missing === 'trainer') {
      where.push("(trainer IS NULL OR TRIM(trainer) = '')");
    } else if (filters.missing === 'verified') {
      where.push("(last_verified_at IS NULL OR TRIM(last_verified_at) = '')");
    } else if (filters.missing === 'course_fields') {
      where.push(
        "LOWER(kategorie) = 'kurs' AND TRIM(COALESCE(course_weekday, '')) = '' AND TRIM(COALESCE(course_level, '')) = '' AND TRIM(COALESCE(course_format, '')) = '' AND TRIM(COALESCE(course_start_time, '')) = '' AND TRIM(COALESCE(course_entry, '')) = ''",
      );
    } else if (filters.missing === 'exact_coords') {
      where.push(
        "(lat IS NULL OR lng IS NULL OR LOWER(COALESCE(coord_source, '')) = 'city-fallback')",
      );
    }
  }
  if (filters.q) {
    const like = `%${filters.q.toLowerCase()}%`;
    where.push(
      '(LOWER(titel) LIKE ? OR LOWER(ort) LIKE ? OR LOWER(veranstalter) LIKE ? OR LOWER(beschreibung) LIKE ?)',
    );
    params.push(like, like, like, like);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const countSql = `SELECT COUNT(*) AS total FROM events ${whereClause};`;
  const sql = `SELECT * FROM events ${whereClause} ORDER BY CASE WHEN datum = '' THEN 1 ELSE 0 END ASC, datum ASC, titel COLLATE NOCASE ASC LIMIT ? OFFSET ?;`;

  return {
    sql,
    countSql,
    params: [...params, filters.limit, filters.offset],
    countParams: [...params],
  };
}

/**
 * Erzeugt CORS-Header für die freigegebenen Domains (inkl. localhost für lokale Tests).
 */
export function getCorsHeaders(originHeader: string | null): Record<string, string> {
  const origin = originHeader || '';
  const isLocalDev =
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const allowOrigin =
    ALLOWED_CORS_ORIGINS.has(origin) || isLocalDev ? origin : 'https://sugarpush.dance';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
