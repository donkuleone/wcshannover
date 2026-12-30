/**
 * Reine Kernlogik für die Anbindung an die offizielle WSDC Points Registry
 * (https://points.worldsdc.com/lookup2020/*).
 *
 * Bewusst erasable TypeScript (keine enums / Parameter-Properties), damit
 * Node 22 (`node scripts/sync-wsdc-points.mjs`), Vite, Vitest und Cloudflare Workers
 * das Modul identisch importieren können.
 */

export type WsdcRole = 'leader' | 'follower';

export type WsdcMainDivisionCode = 'CHMP' | 'ALS' | 'ADV' | 'INT' | 'NOV' | 'NEW';

export type WsdcDivisionCode = WsdcMainDivisionCode | 'INV' | 'PRO' | 'SOP' | 'MAS' | 'JRS';

export type WsdcMatchStatus = '' | 'auto_verified' | 'manual' | 'ambiguous' | 'not_found';

export interface WsdcAutocompleteSuggestion {
  name: string;
  wscid: number;
}

export interface WsdcMatchCandidate {
  wscid: number;
  name: string;
  primaryRole?: WsdcRole;
  division?: string;
  points?: number;
  reason: string;
}

export interface WsdcDivisionSummary {
  code: string;
  name: string;
  points: number;
  comps: number;
}

export interface WsdcRoleSummary {
  role: WsdcRole;
  required: string;
  allowed: string;
  highestDivision: WsdcMainDivisionCode | '';
  highestDivisionName: string;
  highestPoints: number;
  totalPoints: number;
  totalComps: number;
  divisions: WsdcDivisionSummary[];
}

export interface WsdcPointsSummary {
  wsdcId: number;
  registryName: string;
  primaryRole: WsdcRole;
  primary: WsdcRoleSummary;
  /** Strikt gemäß WSDC-E6: nur gesetzt, wenn die Nebenrolle echte Turnierpunkte hat. */
  secondary?: WsdcRoleSummary;
  recentYear: string;
  syncedAt: string;
}

export type WsdcHistoryEventEntry = [name: string, location: string];

export type WsdcHistoryRow = [
  ym: string,
  eventId: number,
  div: string,
  role: 'L' | 'F',
  result: string,
  points: number,
];

export interface WsdcHistoryPayload {
  generatedAt: string;
  events: Record<string, WsdcHistoryEventEntry>;
  pros: Record<string, { id: number; rows: WsdcHistoryRow[] }>;
}

export type WsdcMatchDecision =
  | {
      status: 'auto_verified';
      wscid: number;
      summary: WsdcPointsSummary;
      candidates: [];
    }
  | {
      status: 'ambiguous';
      wscid: null;
      reason: 'below_auto_match_threshold' | 'multiple_exact_matches' | 'partial_name_match';
      candidates: WsdcMatchCandidate[];
    }
  | {
      status: 'not_found';
      wscid: null;
      candidates: [];
    };

export interface WsdcDivisionThreshold {
  code: WsdcMainDivisionCode;
  advanceAt: number | null;
  mandatoryAt: number | null;
  next: WsdcMainDivisionCode | null;
}

export interface WsdcDivisionProgress {
  code: WsdcMainDivisionCode;
  points: number;
  toAdvance: number;
  toMandatory: number;
  fraction: number;
  canMoveUp: boolean;
  next: WsdcMainDivisionCode | null;
}

export const WSDC_MAIN_DIVISION_RANK: Record<WsdcMainDivisionCode, number> = {
  NEW: 1,
  NOV: 2,
  INT: 3,
  ADV: 4,
  ALS: 5,
  CHMP: 6,
};

export const WSDC_MAIN_DIVISION_LABEL: Record<WsdcMainDivisionCode, string> = {
  CHMP: 'Champion',
  ALS: 'All-Star',
  ADV: 'Advanced',
  INT: 'Intermediate',
  NOV: 'Novice',
  NEW: 'Newcomer',
};

const DIVISION_SORT_ORDER: Record<string, number> = {
  CHMP: 1,
  INV: 2,
  ALS: 3,
  ADV: 4,
  INT: 5,
  NOV: 6,
  NEW: 7,
  PRO: 8,
  SOP: 9,
  MAS: 10,
  JRS: 11,
};

export const WSDC_DIVISION_THRESHOLDS: Record<WsdcMainDivisionCode, WsdcDivisionThreshold> = {
  NEW: { code: 'NEW', advanceAt: 1, mandatoryAt: 1, next: 'NOV' },
  NOV: { code: 'NOV', advanceAt: 16, mandatoryAt: 30, next: 'INT' },
  INT: { code: 'INT', advanceAt: 30, mandatoryAt: 45, next: 'ADV' },
  ADV: { code: 'ADV', advanceAt: 60, mandatoryAt: 90, next: 'ALS' },
  ALS: { code: 'ALS', advanceAt: null, mandatoryAt: null, next: 'CHMP' },
  CHMP: { code: 'CHMP', advanceAt: null, mandatoryAt: null, next: null },
};

const MONTH_NAME_TO_MM: Record<string, string> = {
  january: '01',
  jan: '01',
  february: '02',
  feb: '02',
  march: '03',
  mar: '03',
  april: '04',
  apr: '04',
  may: '05',
  june: '06',
  jun: '06',
  july: '07',
  jul: '07',
  august: '08',
  aug: '08',
  september: '09',
  sep: '09',
  sept: '09',
  october: '10',
  oct: '10',
  november: '11',
  nov: '11',
  december: '12',
  dec: '12',
};

const VALID_ROLES = new Set<string>(['leader', 'follower']);

/**
 * Normalisiert Personennamen ASCII-kompatibel für die WSDC-Autocomplete-API.
 * Die WSDC-Suche matcht keine Umlaute/Akzente (z. B. "Florian Gräbe" → []).
 */
export function normalizeWsdcSearchName(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/ø/gi, 'o')
    .replace(/ł/gi, 'l')
    .replace(/ß/g, 'ss')
    .replace(/æ/gi, 'ae')
    .replace(/œ/gi, 'oe')
    .replace(/đ/gi, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripParentheticalSuffix(raw: string): string {
  return String(raw || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Wie `normalizeWsdcSearchName`, erweitert deutsche Umlaute aber als Digraphe
 * (`ä→ae`, `ö→oe`, `ü→ue`), da manche Profile in der WSDC-Registry so erfasst sind
 * (z. B. "Katja Röß" → "Katja Roess", "Bianca Schöttler" → "Bianca Schoettler").
 */
export function normalizeWsdcGermanDigraphName(raw: string): string {
  const expanded = String(raw || '')
    .replace(/ä/gi, 'ae')
    .replace(/ö/gi, 'oe')
    .replace(/ü/gi, 'ue');
  return normalizeWsdcSearchName(expanded);
}

/**
 * Erzeugt eine deduplizierte, geordnete Liste ASCII-normalisierter Suchanfragen
 * für `/lookup2020/autocomplete` inkl. Klammerbereinigung, deutscher `ae/oe/ue`-Variante
 * und 2-Wort-Fallbacks für 3+-Wort-Namen (WSDC-Autocomplete-Eigenheit).
 */
export function buildWsdcAutocompleteQueries(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const queries: string[] = [];

  const addQuery = (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    if (clean.split(' ').filter(Boolean).length < 2) return;
    if (seen.has(clean)) return;
    seen.add(clean);
    queries.push(clean);
  };

  const addWithTwoWordFallbacks = (folded: string) => {
    const tokens = folded.split(' ').filter(Boolean);
    if (tokens.length < 2) return;
    addQuery(folded);
    if (tokens.length >= 3) {
      addQuery(`${tokens[0]} ${tokens[1]}`);
      addQuery(`${tokens[0]} ${tokens[tokens.length - 1]}`);
    }
  };

  for (const raw of names) {
    const stripped = stripParentheticalSuffix(raw);
    const variants = stripped && stripped !== String(raw || '').trim() ? [stripped, String(raw || '').trim()] : [String(raw || '').trim()];
    for (const variant of variants) {
      if (!variant) continue;
      const norm = normalizeWsdcSearchName(variant);
      addWithTwoWordFallbacks(norm);
      if (/[äöüÄÖÜ]/.test(variant)) {
        const digraph = normalizeWsdcGermanDigraphName(variant);
        if (digraph !== norm) {
          addWithTwoWordFallbacks(digraph);
        }
      }
    }
  }

  return queries;
}

/**
 * Findet exakte Namens-Treffer unter Autocomplete-Vorschlägen unter Berücksichtigung von
 * Aliasen, Klammerzusätzen, deutschen `ae/oe/ue`-Varianten sowie identischen Wortmengen
 * in umgekehrter Reihenfolge (z. B. "Wee Tze Yi" ↔ "Tze Yi Wee", "Benedetta Fighera" ↔ "Fighera Benedetta").
 */
export function findExactWsdcSuggestions(
  suggestions: readonly WsdcAutocompleteSuggestion[],
  queryName: string,
  aliasNames: readonly string[] = [],
): WsdcAutocompleteSuggestion[] {
  const queryForms = new Set<string>();
  const sortedTokenForms = new Set<string>();

  for (const candidateName of [queryName, ...aliasNames]) {
    const stripped = stripParentheticalSuffix(candidateName);
    const variants =
      stripped && stripped !== String(candidateName || '').trim()
        ? [candidateName, stripped]
        : [candidateName];
    for (const variant of variants) {
      for (const folded of [
        normalizeWsdcSearchName(variant),
        normalizeWsdcGermanDigraphName(variant),
      ]) {
        if (!folded) continue;
        queryForms.add(folded);
        const tokens = folded.split(' ').filter(Boolean);
        if (tokens.length >= 2 && tokens.every((t) => t.length >= 2)) {
          sortedTokenForms.add([...tokens].sort().join(' '));
        }
      }
    }
  }

  return suggestions.filter((s) => {
    const sNorm = normalizeWsdcSearchName(stripWsdcSuggestionId(s.name));
    if (!sNorm) return false;
    if (queryForms.has(sNorm)) return true;
    const sTokens = sNorm.split(' ').filter(Boolean);
    return (
      sTokens.length >= 2 &&
      sTokens.every((t) => t.length >= 2) &&
      sortedTokenForms.has([...sTokens].sort().join(' '))
    );
  });
}

/** Entfernt den angehängten WSDC-ID-Suffix aus Autocomplete-Einträgen ("First Last (12345)"). */
export function stripWsdcSuggestionId(raw: string): string {
  return String(raw || '').replace(/\s*\(\d+\)\s*$/, '').trim();
}

/** Wandelt englische Monats-/Jahresangaben ("December 2026") in "2026-12" um. */
export function parseWsdcMonthDate(raw: string): string {
  const cleaned = String(raw || '').trim();
  const match = cleaned.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return '';
  const mm = MONTH_NAME_TO_MM[match[1].toLowerCase()];
  if (!mm) return '';
  return `${match[2]}-${mm}`;
}

export function isWsdcMainDivisionCode(code: string): code is WsdcMainDivisionCode {
  return Object.prototype.hasOwnProperty.call(WSDC_MAIN_DIVISION_RANK, code);
}

/** Berechnet den Fortschritt bis zur optionalen/verbindlichen Aufstiegsgrenze; null für ALS/CHMP. */
export function getWsdcDivisionProgress(
  code: string,
  points: number,
): WsdcDivisionProgress | null {
  if (!isWsdcMainDivisionCode(code)) return null;
  const threshold = WSDC_DIVISION_THRESHOLDS[code];
  if (threshold.advanceAt === null || threshold.mandatoryAt === null) return null;
  const safePts = Math.max(0, Number(points) || 0);
  const toAdvance = Math.max(0, threshold.advanceAt - safePts);
  const toMandatory = Math.max(0, threshold.mandatoryAt - safePts);
  return {
    code,
    points: safePts,
    toAdvance,
    toMandatory,
    fraction: Math.min(1, safePts / threshold.mandatoryAt),
    canMoveUp: toAdvance === 0 && toMandatory > 0,
    next: threshold.next,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function extractRoleData(
  roleObj: unknown,
  role: WsdcRole,
  eventsOut: Record<string, WsdcHistoryEventEntry>,
  rowsOut: WsdcHistoryRow[],
): WsdcRoleSummary | null {
  const rec = asRecord(roleObj);
  if (!rec) return null;

  // Die WSDC-API liefert bei leeren Placements ein PHP-Leerray `[]` statt `{}`.
  const placements = asRecord(rec.placements);
  const wcs = placements ? asRecord(placements['West Coast Swing']) : null;
  const level = asRecord(rec.level);
  const required = typeof level?.required === 'string' ? level.required.trim() : '';
  const allowed = typeof level?.allowed === 'string' ? level.allowed.trim() : '';

  const divisions: WsdcDivisionSummary[] = [];
  let totalPoints = 0;
  let totalComps = 0;
  let highestDivision: WsdcMainDivisionCode | '' = '';
  let highestRank = 0;
  let highestPoints = 0;

  if (wcs) {
    for (const [rawCode, divVal] of Object.entries(wcs)) {
      const code = rawCode.trim().toUpperCase();
      const divRec = asRecord(divVal);
      if (!divRec) continue;

      const divInfo = asRecord(divRec.division);
      const name =
        typeof divInfo?.name === 'string' && divInfo.name.trim()
          ? divInfo.name.trim()
          : code;
      const compsList = Array.isArray(divRec.competitions) ? divRec.competitions : [];
      const points = Number(divRec.total_points) || 0;
      const comps = compsList.length;

      divisions.push({ code, name, points, comps });
      totalPoints += points;
      totalComps += comps;

      if (points > 0 && isWsdcMainDivisionCode(code)) {
        const rank = WSDC_MAIN_DIVISION_RANK[code];
        if (rank > highestRank) {
          highestRank = rank;
          highestDivision = code;
          highestPoints = points;
        }
      }

      const roleShort: 'L' | 'F' = role === 'leader' ? 'L' : 'F';
      for (const compVal of compsList) {
        const comp = asRecord(compVal);
        if (!comp) continue;
        const ev = asRecord(comp.event);
        const eventId = Number(ev?.id);
        if (!Number.isFinite(eventId) || eventId <= 0) continue;

        const evKey = String(Math.trunc(eventId));
        if (!eventsOut[evKey]) {
          const evName = typeof ev?.name === 'string' ? ev.name.trim() : '';
          const evLoc = typeof ev?.location === 'string' ? ev.location.trim() : '';
          eventsOut[evKey] = [evName, evLoc];
        }

        const ym = parseWsdcMonthDate(typeof ev?.date === 'string' ? ev.date : '');
        const result = typeof comp.result === 'string' ? comp.result.trim() : String(comp.result ?? '').trim();
        const compPts = Number(comp.points) || 0;
        rowsOut.push([ym, Math.trunc(eventId), code, roleShort, result, compPts]);
      }
    }
  }

  divisions.sort((a, b) => {
    const orderA = DIVISION_SORT_ORDER[a.code] ?? 99;
    const orderB = DIVISION_SORT_ORDER[b.code] ?? 99;
    if (orderA !== orderB) return orderA - orderB;
    return a.code.localeCompare(b.code);
  });

  const highestDivisionName = highestDivision ? WSDC_MAIN_DIVISION_LABEL[highestDivision] : '';

  return {
    role,
    required,
    allowed,
    highestDivision,
    highestDivisionName,
    highestPoints,
    totalPoints,
    totalComps,
    divisions,
  };
}

function compareHistoryRows(a: WsdcHistoryRow, b: WsdcHistoryRow): number {
  // Neueste zuerst (leere Daten ans Ende)
  const ymA = a[0] || '';
  const ymB = b[0] || '';
  if (ymA !== ymB) return ymB.localeCompare(ymA);

  const divA = isWsdcMainDivisionCode(a[2]) ? WSDC_MAIN_DIVISION_RANK[a[2]] : 0;
  const divB = isWsdcMainDivisionCode(b[2]) ? WSDC_MAIN_DIVISION_RANK[b[2]] : 0;
  if (divA !== divB) return divB - divA;

  if (a[5] !== b[5]) return b[5] - a[5];
  if (a[1] !== b[1]) return a[1] - b[1];
  return a[3].localeCompare(b[3]);
}

export interface ParsedWsdcLookup {
  summary: WsdcPointsSummary;
  events: Record<string, WsdcHistoryEventEntry>;
  rows: WsdcHistoryRow[];
}

/**
 * Parst eine Antwort von `POST https://points.worldsdc.com/lookup2020/find`
 * in ein kompaktes `WsdcPointsSummary` sowie deduplizierte Historien-Zeilen.
 */
export function parseWsdcLookupResponse(
  raw: unknown,
  syncedAt = new Date().toISOString(),
): ParsedWsdcLookup | null {
  const root = asRecord(raw);
  if (!root) return null;

  const wsdcId = Number(root.dancer_wsdcid);
  if (!Number.isFinite(wsdcId) || wsdcId <= 0) return null;

  const firstName = typeof root.dancer_first === 'string' ? root.dancer_first.trim() : '';
  const lastName = typeof root.dancer_last === 'string' ? root.dancer_last.trim() : '';
  const registryName = `${firstName} ${lastName}`.trim();

  const events: Record<string, WsdcHistoryEventEntry> = {};
  const rows: WsdcHistoryRow[] = [];

  const leaderSummary = extractRoleData(root.leader, 'leader', events, rows);
  const followerSummary = extractRoleData(root.follower, 'follower', events, rows);

  const shortDominant = typeof root.short_dominate_role === 'string'
    ? root.short_dominate_role.trim().toLowerCase()
    : '';
  let primaryRole: WsdcRole;
  if (shortDominant === 'follower') {
    primaryRole = 'follower';
  } else if (shortDominant === 'leader') {
    primaryRole = 'leader';
  } else {
    const leaderPts = leaderSummary?.totalPoints ?? 0;
    const followerPts = followerSummary?.totalPoints ?? 0;
    primaryRole = followerPts > leaderPts ? 'follower' : 'leader';
  }

  const rawPrimary = primaryRole === 'leader' ? leaderSummary : followerSummary;
  const rawSecondary = primaryRole === 'leader' ? followerSummary : leaderSummary;

  const dominateRequired = typeof root.dominate_required === 'string' ? root.dominate_required.trim() : '';
  const dominateAllowed = typeof root.dominate_allowed === 'string' ? root.dominate_allowed.trim() : '';

  const primary: WsdcRoleSummary = rawPrimary
    ? {
        ...rawPrimary,
        required: rawPrimary.required || dominateRequired,
        allowed: rawPrimary.allowed || dominateAllowed,
      }
    : {
        role: primaryRole,
        required: dominateRequired,
        allowed: dominateAllowed,
        highestDivision: '',
        highestDivisionName: '',
        highestPoints: 0,
        totalPoints: 0,
        totalComps: 0,
        divisions: [],
      };

  // Strikt gemäß WSDC-E6: Secondary Role nur aufnehmen, wenn echte Turnierpunkte vorliegen.
  const secondary =
    rawSecondary && rawSecondary.totalComps > 0 && rawSecondary.totalPoints > 0
      ? rawSecondary
      : undefined;

  rows.sort(compareHistoryRows);

  const recentYear =
    root.recent_year !== undefined && root.recent_year !== null
      ? String(root.recent_year).trim()
      : '';

  const summary: WsdcPointsSummary = {
    wsdcId: Math.trunc(wsdcId),
    registryName,
    primaryRole,
    primary,
    ...(secondary ? { secondary } : {}),
    recentYear,
    syncedAt,
  };

  return { summary, events, rows };
}

/**
 * Leitet den kompatiblen Wert für die bestehende Spalte `wsdc_division` ab
 * (`Champion` | `All-Star` | `Advanced` | '').
 */
export function deriveCuratedWsdcDivision(
  summary: WsdcPointsSummary | null | undefined,
): '' | 'Champion' | 'All-Star' | 'Advanced' {
  if (!summary) return '';
  const code = summary.primary.highestDivision || summary.primary.required;
  if (code === 'CHMP') return 'Champion';
  if (code === 'ALS') return 'All-Star';
  if (code === 'ADV') return 'Advanced';
  return '';
}

function normalizeCuratedDivisionCode(curatedDivision?: string): WsdcMainDivisionCode | '' {
  const val = String(curatedDivision || '').trim().toLowerCase();
  if (val === 'champion') return 'CHMP';
  if (val === 'all-star' || val === 'all star') return 'ALS';
  if (val === 'advanced') return 'ADV';
  return '';
}

export interface EvaluateWsdcAutoMatchInput {
  queryName: string;
  aliasNames?: string[];
  curatedDivision?: string;
  suggestions: WsdcAutocompleteSuggestion[];
  fetchedById?: Record<number, WsdcPointsSummary>;
}

/**
 * Strikte 3-Stufen-Entscheidung für die erstmalige Zuordnung ("Im Zweifel niemals raten"):
 * - `auto_verified` nur bei genau 1 exaktem ASCII-Match UND (Primary >= Advanced ODER passender curatedDivision)
 * - sonst `ambiguous` (mit Kandidatenliste) bzw. `not_found`.
 */
export function evaluateWsdcAutoMatch(input: EvaluateWsdcAutoMatchInput): WsdcMatchDecision {
  const validSuggestions = Array.isArray(input.suggestions)
    ? input.suggestions.filter((s) => s && Number.isFinite(Number(s.wscid)) && Number(s.wscid) > 0)
    : [];

  if (validSuggestions.length === 0) {
    return { status: 'not_found', wscid: null, candidates: [] };
  }

  // Dedupliziere nach wscid
  const byId = new Map<number, WsdcAutocompleteSuggestion>();
  for (const s of validSuggestions) {
    const id = Math.trunc(Number(s.wscid));
    if (!byId.has(id)) byId.set(id, { wscid: id, name: String(s.name || '').trim() });
  }
  const uniqueSuggestions = [...byId.values()];

  const exact = findExactWsdcSuggestions(uniqueSuggestions, input.queryName, input.aliasNames || []);

  if (exact.length === 0) {
    return {
      status: 'ambiguous',
      wscid: null,
      reason: 'partial_name_match',
      candidates: uniqueSuggestions.slice(0, 5).map((s) => ({
        wscid: s.wscid,
        name: stripWsdcSuggestionId(s.name),
        reason: 'partial_name_match',
      })),
    };
  }

  if (exact.length > 1) {
    return {
      status: 'ambiguous',
      wscid: null,
      reason: 'multiple_exact_matches',
      candidates: exact.slice(0, 5).map((s) => {
        const summary = input.fetchedById?.[s.wscid];
        return {
          wscid: s.wscid,
          name: stripWsdcSuggestionId(s.name),
          ...(summary
            ? {
                primaryRole: summary.primaryRole,
                division: summary.primary.highestDivision || summary.primary.required || undefined,
                points: summary.primary.highestPoints,
              }
            : {}),
          reason: 'multiple_exact_matches',
        };
      }),
    };
  }

  const match = exact[0];
  const summary = input.fetchedById?.[match.wscid];
  if (!summary) {
    return {
      status: 'ambiguous',
      wscid: null,
      reason: 'partial_name_match',
      candidates: [
        {
          wscid: match.wscid,
          name: stripWsdcSuggestionId(match.name),
          reason: 'lookup_pending',
        },
      ],
    };
  }

  const primaryDivCode = summary.primary.highestDivision || (isWsdcMainDivisionCode(summary.primary.required) ? summary.primary.required : '');
  const primaryRank = primaryDivCode && isWsdcMainDivisionCode(primaryDivCode)
    ? WSDC_MAIN_DIVISION_RANK[primaryDivCode]
    : 0;
  const curatedCode = normalizeCuratedDivisionCode(input.curatedDivision);
  const matchesCurated = Boolean(curatedCode && primaryDivCode === curatedCode);

  if (primaryRank >= WSDC_MAIN_DIVISION_RANK.ADV || matchesCurated) {
    return {
      status: 'auto_verified',
      wscid: match.wscid,
      summary,
      candidates: [],
    };
  }

  return {
    status: 'ambiguous',
    wscid: null,
    reason: 'below_auto_match_threshold',
    candidates: [
      {
        wscid: match.wscid,
        name: summary.registryName || stripWsdcSuggestionId(match.name),
        primaryRole: summary.primaryRole,
        division: primaryDivCode || undefined,
        points: summary.primary.highestPoints,
        reason: 'below_auto_match_threshold',
      },
    ],
  };
}

function isValidRoleSummary(value: unknown): value is WsdcRoleSummary {
  const rec = asRecord(value);
  if (!rec) return false;
  if (typeof rec.role !== 'string' || !VALID_ROLES.has(rec.role)) return false;
  if (typeof rec.totalPoints !== 'number' || typeof rec.totalComps !== 'number') return false;
  if (!Array.isArray(rec.divisions)) return false;
  return true;
}

/** Parst & validiert `wsdc_summary_json` sicher (liefert null bei leerem/ungültigem JSON). */
export function parseWsdcSummaryJson(raw: unknown): WsdcPointsSummary | null {
  let obj: Record<string, unknown> | null = null;
  if (typeof raw === 'string') {
    if (!raw.trim()) return null;
    try {
      obj = asRecord(JSON.parse(raw));
    } catch {
      return null;
    }
  } else {
    obj = asRecord(raw);
  }
  if (!obj) return null;
  const wsdcId = Number(obj.wsdcId);
  if (!Number.isFinite(wsdcId) || wsdcId <= 0) return null;
  if (typeof obj.primaryRole !== 'string' || !VALID_ROLES.has(obj.primaryRole)) return null;
  if (!isValidRoleSummary(obj.primary)) return null;
  if (obj.secondary !== undefined && !isValidRoleSummary(obj.secondary)) return null;
  return obj as unknown as WsdcPointsSummary;
}

/** Deterministischer Vergleich zweier Historien-Payloads ohne `generatedAt`. */
export function wsdcHistoryPayloadEqual(
  a: WsdcHistoryPayload | null | undefined,
  b: WsdcHistoryPayload,
): boolean {
  if (!a) return false;
  return (
    JSON.stringify(a.events) === JSON.stringify(b.events) &&
    JSON.stringify(a.pros) === JSON.stringify(b.pros)
  );
}

export interface WsdcMonthlyPoint {
  ym: string;
  months: number;
  cum: number;
}

export interface WsdcDivisionMilestone {
  code: WsdcMainDivisionCode;
  ym: string;
  months: number;
  cum: number;
}

export interface WsdcStaggeredMilestone extends WsdcDivisionMilestone {
  x: number;
  row: 0 | 1;
  labelX: number;
}

/** Wandelt `"YYYY-MM"` in fortlaufende Monatszahl um (`year * 12 + (month - 1)`), oder `NaN`. */
export function ymToMonths(ym: string): number {
  const m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return NaN;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return NaN;
  return year * 12 + (month - 1);
}

/**
 * Aggregiert punktende Ergebnisse chronologisch pro Monat (`YYYY-MM`) für eine lineare Zeitachse.
 * Optional filterbar nach Rolle (`'L'` | `'F'`).
 */
export function buildWsdcMonthlyCumulativeSeries(
  rows: readonly WsdcHistoryRow[],
  roleFilter?: 'L' | 'F',
): WsdcMonthlyPoint[] {
  const byYm = new Map<string, number>();
  for (const row of rows) {
    const [ym, , , role, , pts] = row;
    if (roleFilter && role !== roleFilter) continue;
    if (!Number.isFinite(ymToMonths(ym)) || !(pts > 0)) continue;
    byYm.set(ym, (byYm.get(ym) || 0) + pts);
  }
  const sorted = [...byYm.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  let running = 0;
  return sorted.map(([ym, pts]) => {
    running += pts;
    return { ym, months: ymToMonths(ym), cum: running };
  });
}

/**
 * Ermittelt für eine Rolle den jeweils frühesten Monat mit Punkten je Haupt-Division
 * (`NEW`, `NOV`, `INT`, `ADV`, `ALS`, `CHMP`), chronologisch sortiert.
 */
export function extractWsdcDivisionMilestones(
  rows: readonly WsdcHistoryRow[],
  roleFilter: 'L' | 'F',
): WsdcDivisionMilestone[] {
  const firstByDiv = new Map<WsdcMainDivisionCode, string>();
  for (const row of rows) {
    const [ym, , div, role, , pts] = row;
    if (role !== roleFilter || !(pts > 0)) continue;
    if (!Number.isFinite(ymToMonths(ym))) continue;
    if (!isWsdcMainDivisionCode(div)) continue;
    const prev = firstByDiv.get(div);
    if (!prev || ym < prev) {
      firstByDiv.set(div, ym);
    }
  }

  const series = buildWsdcMonthlyCumulativeSeries(rows, roleFilter);
  const cumByYm = new Map(series.map((p) => [p.ym, p.cum]));

  return [...firstByDiv.entries()]
    .map(([code, ym]) => ({
      code,
      ym,
      months: ymToMonths(ym),
      cum: cumByYm.get(ym) || 0,
    }))
    .sort((a, b) => a.months - b.months || WSDC_MAIN_DIVISION_RANK[a.code] - WSDC_MAIN_DIVISION_RANK[b.code]);
}

/**
 * Verteilt enge Meilenstein-Labels abwechselnd auf 2 Zeilen, damit sich selbst schnelle Aufstiege
 * (z. B. 4 Divisionen in 20 Monaten) im SVG nicht überlappen, und klemmt `labelX` in `[minX, maxX]`.
 */
export function layoutStaggeredMilestones(
  milestones: readonly WsdcDivisionMilestone[],
  xOf: (months: number) => number,
  minX: number,
  maxX: number,
  minGap = 44,
): WsdcStaggeredMilestone[] {
  let placedXRow0 = -Infinity;
  let placedXRow1 = -Infinity;
  return milestones.map((ms) => {
    const x = xOf(ms.months);
    let row: 0 | 1 = 0;
    if (x - placedXRow0 < minGap) {
      row = 1;
      if (x - placedXRow1 < minGap) {
        row = 0;
      }
    }
    if (row === 0) placedXRow0 = x;
    else placedXRow1 = x;
    const labelX = Math.max(minX, Math.min(maxX, x));
    return { ...ms, x, row, labelX };
  });
}
