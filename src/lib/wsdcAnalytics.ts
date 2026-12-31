/**
 * Reine, anonyme Kernlogik für die WSDC-Community-Analytics-Zeitreihenbasis
 * (`wcs-private/wsdc-analytics/snapshot.json.gz`, siehe `docs/wsdc-community-analytics-konzept.md`).
 *
 * Wichtige Invarianten:
 * - Strikte Null-Namen-Regel: `dancer_first`, `dancer_last` und `registryName` werden
 *   sofort verworfen und verlassen niemals den Arbeitsspeicher.
 * - Erasable TypeScript (keine enums / Parameter-Properties), damit Node 22,
 *   Vitest und Vite das Modul identisch importieren können.
 */
import { parseWsdcLookupResponse } from './wsdcPoints.ts';

export type WsdcGeoRegion = 'EU' | 'NA' | 'APAC' | 'LATAM' | 'OTHER';

export type UsSubRegion = 'US_WEST' | 'US_EAST' | 'US_MIDWEST' | 'US_SOUTH' | '';

export type WsdcAnalyticsEventEntry = [
  countryCode: string,
  region: WsdcGeoRegion,
  locationRaw: string,
  usRegion: UsSubRegion,
];

export type WsdcAnalyticsRow = [
  ym: number,
  eventId: number,
  div: string,
  role: 'L' | 'F',
  result: string,
  points: number,
];

export interface WsdcAnalyticsDancer {
  r: 'L' | 'F';
  req: string;
  ry: number;
  c: WsdcAnalyticsRow[];
}

export interface WsdcAnalyticsSnapshot {
  version: 1;
  generatedAt: string;
  maxId: number;
  dancerCount: number;
  events: Record<string, WsdcAnalyticsEventEntry>;
  dancers: Record<string, WsdcAnalyticsDancer>;
}

export interface WsdcAnalyticsRunSummary {
  mode: string;
  checked: number;
  updated: number;
  missing: number;
  errors: number;
  rateLimited: boolean;
  durationSec: number;
}

export interface WsdcAnalyticsState {
  version: 1;
  phase: 'backfill' | 'rolling';
  backfillNextId: number;
  backfillDone: boolean;
  maxKnownId: number;
  consecutiveMissingTail: number;
  rollingActiveCursorIdx: number;
  rollingInactiveCursorIdx: number;
  lastRunAt: string;
  lastNewIdsCheckAt: string;
  lastStatus: 'ok' | 'paused_rate_limit' | 'paused_error';
  lastRunSummary: WsdcAnalyticsRunSummary;
}

const ALLOWED_DANCER_KEYS = new Set(['r', 'req', 'ry', 'c']);

const COUNTRY_NAME_TO_ISO: Readonly<Record<string, string>> = {
  usa: 'US',
  us: 'US',
  'u.s.': 'US',
  'u.s.a.': 'US',
  'united states': 'US',
  'united states of america': 'US',
  canada: 'CA',
  mexico: 'MX',
  germany: 'DE',
  deutschland: 'DE',
  france: 'FR',
  poland: 'PL',
  polska: 'PL',
  'united kingdom': 'GB',
  uk: 'GB',
  'u.k.': 'GB',
  england: 'GB',
  scotland: 'GB',
  wales: 'GB',
  'northern ireland': 'GB',
  ireland: 'IE',
  sweden: 'SE',
  norway: 'NO',
  denmark: 'DK',
  finland: 'FI',
  iceland: 'IS',
  switzerland: 'CH',
  schweiz: 'CH',
  austria: 'AT',
  österreich: 'AT',
  netherlands: 'NL',
  'the netherlands': 'NL',
  holland: 'NL',
  belgium: 'BE',
  luxembourg: 'LU',
  spain: 'ES',
  italy: 'IT',
  portugal: 'PT',
  'czech republic': 'CZ',
  czechia: 'CZ',
  slovakia: 'SK',
  hungary: 'HU',
  romania: 'RO',
  bulgaria: 'BG',
  croatia: 'HR',
  slovenia: 'SI',
  serbia: 'RS',
  greece: 'GR',
  estonia: 'EE',
  latvia: 'LV',
  lithuania: 'LT',
  ukraine: 'UA',
  belarus: 'BY',
  russia: 'RU',
  'russian federation': 'RU',
  turkey: 'TR',
  türkiye: 'TR',
  israel: 'IL',
  australia: 'AU',
  'new zealand': 'NZ',
  japan: 'JP',
  'south korea': 'KR',
  korea: 'KR',
  'republic of korea': 'KR',
  singapore: 'SG',
  taiwan: 'TW',
  china: 'CN',
  'hong kong': 'HK',
  malaysia: 'MY',
  thailand: 'TH',
  indonesia: 'ID',
  philippines: 'PH',
  vietnam: 'VN',
  india: 'IN',
  brazil: 'BR',
  brasil: 'BR',
  argentina: 'AR',
  chile: 'CL',
  colombia: 'CO',
  peru: 'PE',
  uruguay: 'UY',
  'costa rica': 'CR',
  'south africa': 'ZA',
};

const COUNTRY_TO_REGION: Readonly<Record<string, WsdcGeoRegion>> = {
  US: 'NA',
  CA: 'NA',
  DE: 'EU',
  FR: 'EU',
  PL: 'EU',
  GB: 'EU',
  IE: 'EU',
  SE: 'EU',
  NO: 'EU',
  DK: 'EU',
  FI: 'EU',
  IS: 'EU',
  CH: 'EU',
  AT: 'EU',
  NL: 'EU',
  BE: 'EU',
  LU: 'EU',
  ES: 'EU',
  IT: 'EU',
  PT: 'EU',
  CZ: 'EU',
  SK: 'EU',
  HU: 'EU',
  RO: 'EU',
  BG: 'EU',
  HR: 'EU',
  SI: 'EU',
  RS: 'EU',
  GR: 'EU',
  EE: 'EU',
  LV: 'EU',
  LT: 'EU',
  UA: 'EU',
  BY: 'EU',
  RU: 'EU',
  TR: 'EU',
  AU: 'APAC',
  NZ: 'APAC',
  JP: 'APAC',
  KR: 'APAC',
  SG: 'APAC',
  TW: 'APAC',
  CN: 'APAC',
  HK: 'APAC',
  MY: 'APAC',
  TH: 'APAC',
  ID: 'APAC',
  PH: 'APAC',
  VN: 'APAC',
  IN: 'APAC',
  BR: 'LATAM',
  MX: 'LATAM',
  AR: 'LATAM',
  CL: 'LATAM',
  CO: 'LATAM',
  PE: 'LATAM',
  UY: 'LATAM',
  CR: 'LATAM',
};

const US_STATE_TO_SUBREGION: Readonly<Record<string, UsSubRegion>> = {
  // West
  AK: 'US_WEST',
  ALASKA: 'US_WEST',
  AZ: 'US_WEST',
  ARIZONA: 'US_WEST',
  CA: 'US_WEST',
  CALIFORNIA: 'US_WEST',
  CO: 'US_WEST',
  COLORADO: 'US_WEST',
  HI: 'US_WEST',
  HAWAII: 'US_WEST',
  ID: 'US_WEST',
  IDAHO: 'US_WEST',
  MT: 'US_WEST',
  MONTANA: 'US_WEST',
  NM: 'US_WEST',
  'NEW MEXICO': 'US_WEST',
  NV: 'US_WEST',
  NEVADA: 'US_WEST',
  OR: 'US_WEST',
  OREGON: 'US_WEST',
  UT: 'US_WEST',
  UTAH: 'US_WEST',
  WA: 'US_WEST',
  WASHINGTON: 'US_WEST',
  WY: 'US_WEST',
  WYOMING: 'US_WEST',
  // East / Northeast / Mid-Atlantic
  CT: 'US_EAST',
  CONNECTICUT: 'US_EAST',
  DC: 'US_EAST',
  'DISTRICT OF COLUMBIA': 'US_EAST',
  'WASHINGTON DC': 'US_EAST',
  'WASHINGTON D.C.': 'US_EAST',
  DE: 'US_EAST',
  DELAWARE: 'US_EAST',
  MA: 'US_EAST',
  MASSACHUSETTS: 'US_EAST',
  MD: 'US_EAST',
  MARYLAND: 'US_EAST',
  ME: 'US_EAST',
  MAINE: 'US_EAST',
  NH: 'US_EAST',
  'NEW HAMPSHIRE': 'US_EAST',
  NJ: 'US_EAST',
  'NEW JERSEY': 'US_EAST',
  NY: 'US_EAST',
  'NEW YORK': 'US_EAST',
  PA: 'US_EAST',
  PENNSYLVANIA: 'US_EAST',
  RI: 'US_EAST',
  'RHODE ISLAND': 'US_EAST',
  VA: 'US_EAST',
  VIRGINIA: 'US_EAST',
  VT: 'US_EAST',
  VERMONT: 'US_EAST',
  // Midwest
  IA: 'US_MIDWEST',
  IOWA: 'US_MIDWEST',
  IL: 'US_MIDWEST',
  ILLINOIS: 'US_MIDWEST',
  IN: 'US_MIDWEST',
  INDIANA: 'US_MIDWEST',
  KS: 'US_MIDWEST',
  KANSAS: 'US_MIDWEST',
  MI: 'US_MIDWEST',
  MICHIGAN: 'US_MIDWEST',
  MN: 'US_MIDWEST',
  MINNESOTA: 'US_MIDWEST',
  MO: 'US_MIDWEST',
  MISSOURI: 'US_MIDWEST',
  ND: 'US_MIDWEST',
  'NORTH DAKOTA': 'US_MIDWEST',
  NE: 'US_MIDWEST',
  NEBRASKA: 'US_MIDWEST',
  OH: 'US_MIDWEST',
  OHIO: 'US_MIDWEST',
  SD: 'US_MIDWEST',
  'SOUTH DAKOTA': 'US_MIDWEST',
  WI: 'US_MIDWEST',
  WISCONSIN: 'US_MIDWEST',
  // South
  AL: 'US_SOUTH',
  ALABAMA: 'US_SOUTH',
  AR: 'US_SOUTH',
  ARKANSAS: 'US_SOUTH',
  FL: 'US_SOUTH',
  FLORIDA: 'US_SOUTH',
  GA: 'US_SOUTH',
  GEORGIA: 'US_SOUTH',
  KY: 'US_SOUTH',
  KENTUCKY: 'US_SOUTH',
  LA: 'US_SOUTH',
  LOUISIANA: 'US_SOUTH',
  MS: 'US_SOUTH',
  MISSISSIPPI: 'US_SOUTH',
  NC: 'US_SOUTH',
  'NORTH CAROLINA': 'US_SOUTH',
  OK: 'US_SOUTH',
  OKLAHOMA: 'US_SOUTH',
  SC: 'US_SOUTH',
  'SOUTH CAROLINA': 'US_SOUTH',
  TN: 'US_SOUTH',
  TENNESSEE: 'US_SOUTH',
  TX: 'US_SOUTH',
  TEXAS: 'US_SOUTH',
  WV: 'US_SOUTH',
  'WEST VIRGINIA': 'US_SOUTH',
};

const WSDC_TIER_TABLE: Readonly<Record<string, Readonly<Record<number, number>>>> = {
  '1': { 10: 1, 15: 2, 20: 3, 25: 4, 30: 5 },
  '2': { 8: 1, 12: 2, 16: 3, 20: 4, 24: 5 },
  '3': { 6: 1, 10: 2, 14: 3, 18: 4, 22: 5 },
  '4': { 4: 1, 8: 2, 12: 3, 16: 4, 20: 5 },
  '5': { 2: 1, 6: 2, 10: 3, 14: 4, 18: 5 },
  F: { 1: 1, 2: 3, 3: 4, 4: 5 },
};

function findUsSubRegion(parts: string[]): UsSubRegion {
  for (let i = parts.length - 1; i >= 0; i--) {
    const upper = parts[i].trim().replace(/\.$/, '').toUpperCase();
    if (!upper) continue;
    const match = US_STATE_TO_SUBREGION[upper];
    if (match) return match;
  }
  return '';
}

/**
 * Klassifiziert einen WSDC-Ortsstring (`"City, State, Country"` oder `"City, Country"`)
 * in `[countryCode, region, locationRaw, usRegion]`.
 */
export function classifyEventLocation(locationRaw: string): WsdcAnalyticsEventEntry {
  const cleaned = String(locationRaw || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return ['', 'OTHER', '', ''];

  const parts = cleaned
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  let countryCode = '';
  for (let i = parts.length - 1; i >= 0; i--) {
    const key = parts[i].toLowerCase().replace(/\s+/g, ' ');
    if (COUNTRY_NAME_TO_ISO[key]) {
      countryCode = COUNTRY_NAME_TO_ISO[key];
      break;
    }
  }

  let usRegion: UsSubRegion = '';
  if (countryCode === 'US') {
    usRegion = findUsSubRegion(parts.slice(0, -1));
  } else if (!countryCode) {
    // Viele ältere US-Events schreiben nur "Burbank, CA" ohne "USA"
    usRegion = findUsSubRegion(parts);
    if (usRegion) countryCode = 'US';
  }

  const region: WsdcGeoRegion = countryCode ? (COUNTRY_TO_REGION[countryCode] ?? 'OTHER') : 'OTHER';
  return [countryCode, region, cleaned, usRegion];
}

/**
 * Liefert die kanonische Makroregion für einen ISO-Ländercode (z. B. `BE` → `EU`).
 * Wird in der Aggregation auch genutzt, um ältere Snapshot-Eventeinträge konsistent zuzuordnen.
 */
export function getRegionForCountryCode(countryCode: string): WsdcGeoRegion {
  const cc = String(countryCode || '').trim().toUpperCase();
  return cc ? (COUNTRY_TO_REGION[cc] ?? 'OTHER') : 'OTHER';
}

const LARGE_TIER_TOP5_MIN_POINTS: Readonly<Record<string, number>> = {
  '1': 15, // Tier 4+: 15/20/25 vs. Tier 1–3: 3/5/6/10
  '2': 12, // Tier 4+: 12/16/20 vs. Tier 1–3: 2/4/6/8
  '3': 10, // Tier 4+: 10/14/18 vs. Tier 1–3: 1/3/4/6
  '4': 8,  // Tier 4+: 8/12/16 vs. Tier 1–3: 2/3/4
  '5': 6,  // Tier 4+: 6/10/14 vs. Tier 1–3: 1/2
};

/**
 * Klassifiziert eine eindeutige Top-5-Platzierung (`'1'..'5'`) anhand der echten
 * WSDC-Punktetabelle als Großevent (`Tier 4+`, `true`) oder kleiner/mittel (`Tier 1–3`, `false`).
 * Für `'F'` (Finalist ohne Top-5) oder ungültige Werte wird `null` zurückgegeben.
 */
export function isLargeTierTop5Result(place: string, points: number): boolean | null {
  const p = String(place || '').trim().toUpperCase();
  const threshold = LARGE_TIER_TOP5_MIN_POINTS[p];
  if (threshold === undefined) return null;
  const pts = Number(points);
  if (!Number.isFinite(pts) || pts <= 0) return null;
  return pts >= threshold;
}

function parseYmToInt(ym: string): number {
  const match = /^(\d{4})-(\d{2})$/.exec(String(ym || '').trim());
  if (!match) return 0;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return 0;
  return year * 100 + month;
}

export interface ExtractedAnonymousDancer {
  wsdcId: number;
  dancer: WsdcAnalyticsDancer;
  events: Record<string, WsdcAnalyticsEventEntry>;
}

/**
 * Parst eine Antwort von `points.worldsdc.com/lookup2020/find` und verwirft sofort
 * sämtliche Namensfelder (`dancer_first`, `dancer_last`, `registryName`).
 */
export function extractAnonymousDancerRecord(raw: unknown): ExtractedAnonymousDancer | null {
  const parsed = parseWsdcLookupResponse(raw);
  if (!parsed) return null;

  const { summary, events: rawEvents, rows: rawRows } = parsed;
  const wsdcId = summary.wsdcId;
  if (!Number.isFinite(wsdcId) || wsdcId <= 0) return null;

  const primaryRoleCode: 'L' | 'F' = summary.primaryRole === 'follower' ? 'F' : 'L';
  const req = String(summary.primary.required || summary.primary.highestDivision || '')
    .trim()
    .slice(0, 10);
  const ryRaw = Number.parseInt(summary.recentYear || '0', 10);
  const ry = Number.isFinite(ryRaw) && ryRaw >= 1990 && ryRaw <= 2100 ? ryRaw : 0;

  const rows: WsdcAnalyticsRow[] = rawRows.map((row) => [
    parseYmToInt(row[0]),
    row[1],
    row[2],
    row[3],
    row[4],
    row[5],
  ]);

  const events: Record<string, WsdcAnalyticsEventEntry> = {};
  for (const [eventId, entry] of Object.entries(rawEvents)) {
    const locationRaw = Array.isArray(entry) ? String(entry[1] || '') : '';
    events[eventId] = classifyEventLocation(locationRaw);
  }

  return {
    wsdcId,
    dancer: {
      r: primaryRoleCode,
      req,
      ry,
      c: rows,
    },
    events,
  };
}

/**
 * Harter Laufzeit-Datenschutz-Check vor jedem Schreibvorgang nach R2 oder Disk:
 * stellt sicher, dass kein Tänzer-Datensatz unerwartete Felder (z. B. Namen) enthält.
 */
export function assertSnapshotHasNoNames(snapshot: WsdcAnalyticsSnapshot): void {
  if (!snapshot || typeof snapshot !== 'object') {
    throw new Error('WSDC-Analytics-Privacy-Fehler: Snapshot ist kein Objekt.');
  }
  const dancers = snapshot.dancers;
  if (!dancers || typeof dancers !== 'object') {
    throw new Error('WSDC-Analytics-Privacy-Fehler: snapshot.dancers fehlt.');
  }
  for (const [id, dancer] of Object.entries(dancers)) {
    if (!dancer || typeof dancer !== 'object') {
      throw new Error(`WSDC-Analytics-Privacy-Fehler: Ungültiger Eintrag für ID ${id}.`);
    }
    for (const key of Object.keys(dancer)) {
      if (!ALLOWED_DANCER_KEYS.has(key)) {
        throw new Error(
          `WSDC-Analytics-Privacy-Fehler: Unerlaubtes Feld "${key}" bei ID ${id} entdeckt.`,
        );
      }
    }
    if (dancer.r !== 'L' && dancer.r !== 'F') {
      throw new Error(`WSDC-Analytics-Privacy-Fehler: Ungültige Rolle "${String(dancer.r)}" bei ID ${id}.`);
    }
    if (typeof dancer.req !== 'string' || dancer.req.length > 10) {
      throw new Error(`WSDC-Analytics-Privacy-Fehler: Ungültiges req-Feld bei ID ${id}.`);
    }
    if (typeof dancer.ry !== 'number' || !Number.isFinite(dancer.ry)) {
      throw new Error(`WSDC-Analytics-Privacy-Fehler: Ungültiges ry-Feld bei ID ${id}.`);
    }
    if (!Array.isArray(dancer.c)) {
      throw new Error(`WSDC-Analytics-Privacy-Fehler: Feld c ist kein Array bei ID ${id}.`);
    }
  }
}

/**
 * Leitet das offizielle WSDC-Event-Tier (1–5) aus Platzierung und vergebenen Punkten ab.
 * Gibt `null` zurück, wenn die Kombination keiner Standard-Tier-Zeile entspricht.
 */
export function inferEventTierFromResult(result: string, points: number): number | null {
  const normResult = String(result || '').trim().toUpperCase();
  const key = normResult === 'FINAL' || normResult === 'FIN' ? 'F' : normResult;
  const table = WSDC_TIER_TABLE[key];
  if (!table) return null;
  const pts = Number(points);
  if (!Number.isFinite(pts)) return null;
  return table[pts] ?? null;
}

export function createEmptySnapshot(nowIso = new Date().toISOString()): WsdcAnalyticsSnapshot {
  return {
    version: 1,
    generatedAt: nowIso,
    maxId: 0,
    dancerCount: 0,
    events: {},
    dancers: {},
  };
}

export function createInitialState(): WsdcAnalyticsState {
  return {
    version: 1,
    phase: 'backfill',
    backfillNextId: 1,
    backfillDone: false,
    maxKnownId: 0,
    consecutiveMissingTail: 0,
    rollingActiveCursorIdx: 0,
    rollingInactiveCursorIdx: 0,
    lastRunAt: '',
    lastNewIdsCheckAt: '',
    lastStatus: 'ok',
    lastRunSummary: {
      mode: 'init',
      checked: 0,
      updated: 0,
      missing: 0,
      errors: 0,
      rateLimited: false,
      durationSec: 0,
    },
  };
}

/**
 * Rückt den zusammenhängenden Resume-Cursor nur über tatsächlich abgeschlossene IDs vor,
 * damit ein abgebrochener paralleler Chunk niemals eine ungeprüfte ID überspringt.
 */
export function computeSafeContiguousCursor(
  startId: number,
  completedIds: ReadonlySet<number>,
  maxIdInclusive: number,
): number {
  let cursor = startId;
  while (cursor <= maxIdInclusive && completedIds.has(cursor)) {
    cursor++;
  }
  return cursor;
}

export interface PlanRollingIdsOptions {
  currentYear: number;
  activeQuota: number;
  inactiveQuota: number;
}

export interface PlannedRollingIds {
  ids: number[];
  nextActiveCursorIdx: number;
  nextInactiveCursorIdx: number;
  activeTotal: number;
  inactiveTotal: number;
}

function sliceWrapping(
  list: number[],
  startIdx: number,
  quota: number,
): { items: number[]; nextIdx: number } {
  const total = list.length;
  if (total === 0 || quota <= 0) {
    return { items: [], nextIdx: total === 0 ? 0 : startIdx % total };
  }
  const take = Math.min(total, quota);
  const start = ((startIdx % total) + total) % total;
  const items: number[] = [];
  for (let i = 0; i < take; i++) {
    items.push(list[(start + i) % total]);
  }
  return { items, nextIdx: (start + take) % total };
}

/**
 * Plant die nächste deterministische Aktualisierungs-Scheibe für das rollierende Update:
 * - aktive Tänzer:innen (`ry >= currentYear - 2`)
 * - historisch inaktive Tänzer:innen (`ry < currentYear - 2`)
 */
export function planRollingIds(
  snapshot: WsdcAnalyticsSnapshot,
  state: WsdcAnalyticsState,
  options: PlanRollingIdsOptions,
): PlannedRollingIds {
  const activeThreshold = options.currentYear - 2;
  const activeIds: number[] = [];
  const inactiveIds: number[] = [];

  for (const [idStr, dancer] of Object.entries(snapshot.dancers)) {
    const id = Number(idStr);
    if (!Number.isFinite(id) || id <= 0) continue;
    if (dancer.ry >= activeThreshold) activeIds.push(id);
    else inactiveIds.push(id);
  }

  activeIds.sort((a, b) => a - b);
  inactiveIds.sort((a, b) => a - b);

  const activeSlice = sliceWrapping(activeIds, state.rollingActiveCursorIdx, options.activeQuota);
  const inactiveSlice = sliceWrapping(
    inactiveIds,
    state.rollingInactiveCursorIdx,
    options.inactiveQuota,
  );

  return {
    ids: [...activeSlice.items, ...inactiveSlice.items],
    nextActiveCursorIdx: activeSlice.nextIdx,
    nextInactiveCursorIdx: inactiveSlice.nextIdx,
    activeTotal: activeIds.length,
    inactiveTotal: inactiveIds.length,
  };
}
