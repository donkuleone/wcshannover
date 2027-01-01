/**
 * Pinnwand-Landingpages (nur sugarpush.dance): ein Hub und zwei Themenseiten teilen sich
 * dieselbe Komponente und unterscheiden sich nur über ein Filter-Preset.
 *
 *   /swap-board/      (DE: /de/pinnwand/, FR: /fr/tableau/, PL: /pl/tablica/)                       → Preset `all`      (Hub)
 *   /ticket-swap/     (DE: /de/ticket-tausch/, FR: /fr/revente-billets/, PL: /pl/wymiana-biletow/)  → Preset `tickets`
 *   /partner-search/  (DE: /de/partnersuche/, FR: /fr/recherche-partenaire/, PL: /pl/szukaj-partnera/) → Preset `partner`
 *
 * Leitplanken (docs/backlog.md → „Eigene Pinnwand-Landingpages“):
 *  - Einträge werden nur client-seitig geladen (kein veralteter Inhalt im Index).
 *  - `canonical` zeigt immer auf die parameterlose URL (Filter-Links `?role=`/`?event=` sind nur teilbar).
 *  - Zähler erst ab `BOARD_COUNTER_THRESHOLD` Einträgen (kein abschreckendes „0“/„1“).
 */
import { WSDC_LEVELS, type BoardPostPublic } from './board.ts';
import { calculateHaversineKm } from './geo.ts';
import type { Locale, PublicLocale } from './i18n.ts';
import type { WcsEvent } from './types.ts';

export type BoardLandingPreset = 'all' | 'tickets' | 'partner';
export type BoardLandingRole = 'leader' | 'follower' | 'any';
export type BoardLandingIntent = 'all' | 'ticket' | 'registration' | 'strictly' | 'hangout';
export type BoardLandingPurposeTag = 'registration' | 'strictly' | 'hangout';
export type BoardLandingMatchMode = 'rank' | 'strict';
export type BoardLandingIDance = 'any' | 'leader' | 'follower';
export type BoardLandingDirection = 'all' | 'offer' | 'seek';

export const BOARD_LANDING_PRESETS: readonly BoardLandingPreset[] = ['all', 'tickets', 'partner'];

/** Erlaubte Umkreis-Stufen (km Luftlinie) für „In meiner Nähe“. */
export const BOARD_RADIUS_OPTIONS = [150, 300, 500] as const;
export type BoardRadiusKm = (typeof BOARD_RADIUS_OPTIONS)[number];

/** Standard-Schwelle; im Admin überschreibbar (`site_settings`, siehe `boardLandingSettings.ts`). */
/* Zähler (z. B. „3 Tickets · 2 Partner:innen gesucht“) erst ab dieser Gesamtzahl einblenden. */
export const BOARD_COUNTER_THRESHOLD = 3;

export const BOARD_LANDING_ROUTE_KEYS = {
  all: 'swapBoard',
  tickets: 'ticketSwap',
  partner: 'partnerSearch',
} as const satisfies Record<BoardLandingPreset, string>;

export const BOARD_LANDING_PATHS: Record<BoardLandingPreset, Record<PublicLocale, string>> = {
  all: { en: '/swap-board/', de: '/de/pinnwand/', fr: '/fr/tableau/', pl: '/pl/tablica/' },
  tickets: {
    en: '/ticket-swap/',
    de: '/de/ticket-tausch/',
    fr: '/fr/revente-billets/',
    pl: '/pl/wymiana-biletow/',
  },
  partner: {
    en: '/partner-search/',
    de: '/de/partnersuche/',
    fr: '/fr/recherche-partenaire/',
    pl: '/pl/szukaj-partnera/',
  },
};

export const BOARD_LANDING_ORIGIN = 'https://sugarpush.dance';

export function normalizeBoardLandingPreset(value: unknown): BoardLandingPreset {
  return value === 'tickets' || value === 'partner' ? value : 'all';
}

export function getBoardLandingPath(preset: BoardLandingPreset, locale: PublicLocale): string {
  return BOARD_LANDING_PATHS[preset][locale] ?? BOARD_LANDING_PATHS[preset].en;
}

/** Kanonische, parameterlose URL einer Landingpage. */
export function getBoardLandingCanonicalUrl(
  preset: BoardLandingPreset,
  locale: PublicLocale,
): string {
  return `${BOARD_LANDING_ORIGIN}${getBoardLandingPath(preset, locale)}`;
}

export function normalizeBoardCountryCode(value: unknown): string {
  const cc = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return /^[A-Z]{2}$/.test(cc) ? cc : '';
}

export function normalizeBoardRadius(value: unknown): BoardRadiusKm | null {
  const num = typeof value === 'number' ? value : Number(String(value ?? '').trim());
  return (BOARD_RADIUS_OPTIONS as readonly number[]).includes(num) ? (num as BoardRadiusKm) : null;
}

/**
 * Teilbarer Filter-Link (Rolle, Event, Land, Radius, Zwecke, Match-Modus und Smart-Match).
 * `canonical` bleibt trotzdem parameterlos.
 */
export function normalizeBoardLandingLevel(value: unknown): string {
  const cleaned = String(value || '').trim().toLowerCase();
  if (!cleaned) return '';
  return WSDC_LEVELS.find((lvl) => lvl.toLowerCase() === cleaned) || '';
}

export function buildBoardLandingShareUrl(
  preset: BoardLandingPreset,
  locale: Locale,
  filters: {
    role?: BoardLandingRole | '';
    event?: string;
    country?: string;
    radius?: BoardRadiusKm | null;
    intent?: BoardLandingIntent;
    purposes?: readonly BoardLandingPurposeTag[];
    matchMode?: BoardLandingMatchMode;
    iDance?: BoardLandingIDance;
    level?: string;
    direction?: BoardLandingDirection;
  } = {},
): string {
  const params = new URLSearchParams();
  if (filters.role === 'leader' || filters.role === 'follower') params.set('role', filters.role);
  const eventSlug = (filters.event || '').trim();
  if (eventSlug && /^[A-Za-z0-9_.:-]+$/.test(eventSlug)) params.set('event', eventSlug);
  const cc = normalizeBoardCountryCode(filters.country);
  if (cc) params.set('country', cc);
  const radius = normalizeBoardRadius(filters.radius);
  if (radius !== null) params.set('radius', String(radius));
  if (filters.intent && filters.intent !== 'all') params.set('intent', filters.intent);
  if (filters.purposes && filters.purposes.length > 0) params.set('purposes', filters.purposes.join(','));
  if (filters.matchMode === 'strict') params.set('match', 'strict');
  if (filters.iDance === 'leader' || filters.iDance === 'follower') params.set('iDance', filters.iDance);
  const level = normalizeBoardLandingLevel(filters.level);
  if (level) params.set('level', level);
  if (filters.direction === 'offer' || filters.direction === 'seek') params.set('direction', filters.direction);
  const query = params.toString();
  return `${getBoardLandingCanonicalUrl(preset, locale)}${query ? `?${query}` : ''}`;
}

export interface BoardLandingFilters {
  role: BoardLandingRole | '';
  event: string;
  country?: string;
  radius?: BoardRadiusKm | null;
  intent?: BoardLandingIntent;
  purposes?: readonly BoardLandingPurposeTag[];
  matchMode?: BoardLandingMatchMode;
  iDance?: BoardLandingIDance;
  level?: string;
  direction?: BoardLandingDirection;
}

/** Liest `?role=`, `?event=`, `?country=` und `?radius=` robust aus einem Query-String. */
export function parseBoardLandingFilters(search: string): {
  role: BoardLandingRole | '';
  event: string;
  country: string;
  radius: BoardRadiusKm | null;
} {
  const params = new URLSearchParams(search || '');
  const rawRole = (params.get('role') || '').toLowerCase();
  const rawEvent = (params.get('event') || '').trim();
  return {
    role: rawRole === 'leader' || rawRole === 'follower' || rawRole === 'any' ? rawRole : '',
    event: /^[A-Za-z0-9_.:-]+$/.test(rawEvent) ? rawEvent : '',
    country: normalizeBoardCountryCode(params.get('country')),
    radius: normalizeBoardRadius(params.get('radius')),
  };
}

const VALID_PURPOSES: readonly BoardLandingPurposeTag[] = ['registration', 'strictly', 'hangout'];

/** Liest optionale Smart-Match- & Mehrfachauswahl-Parameter für die Landingpage. */
export function parseBoardLandingSmartFilters(search: string): {
  intent: BoardLandingIntent;
  purposes: BoardLandingPurposeTag[];
  matchMode: BoardLandingMatchMode;
  iDance: BoardLandingIDance;
  level: string;
  direction: BoardLandingDirection;
} {
  const params = new URLSearchParams(search || '');
  const rawIntent = (params.get('intent') || '').toLowerCase();
  const rawPurposes = (params.get('purposes') || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is BoardLandingPurposeTag => (VALID_PURPOSES as readonly string[]).includes(s));
  const rawMatch = (params.get('match') || '').toLowerCase();
  const rawIDance = (params.get('iDance') || params.get('idance') || '').toLowerCase();
  const rawDir = (params.get('direction') || '').toLowerCase();
  return {
    intent:
      rawIntent === 'ticket' ||
      rawIntent === 'registration' ||
      rawIntent === 'strictly' ||
      rawIntent === 'hangout'
        ? rawIntent
        : 'all',
    purposes: Array.from(new Set(rawPurposes)),
    matchMode: rawMatch === 'strict' ? 'strict' : 'rank',
    iDance: rawIDance === 'leader' || rawIDance === 'follower' ? rawIDance : 'any',
    level: normalizeBoardLandingLevel(params.get('level')),
    direction: rawDir === 'offer' || rawDir === 'seek' ? rawDir : 'all',
  };
}

export type BoardLandingPost = BoardPostPublic & { eventEndDate?: string };

export function matchesBoardLandingPreset(post: BoardPostPublic, preset: BoardLandingPreset): boolean {
  if (preset === 'tickets') return post.boardType === 'ticket';
  if (preset === 'partner') return post.boardType === 'pairup';
  return true;
}

/** Rollenfilter: `any` (Egal / Switch) filtert gezielt flexible Einträge; bei Leader/Follower passt `any` ebenfalls. */
export function matchesBoardLandingRole(post: BoardPostPublic, role: BoardLandingRole | ''): boolean {
  if (!role) return true;
  if (role === 'any') return post.role === 'any' || post.role === '';
  return post.role === role || post.role === 'any' || post.role === '';
}

/** Liefert die effektiven Partner-Zwecke eines `pairup`-Eintrags (Fallback `['registration']` bei Alt-Einträgen). */
export function getBoardPostEffectivePurposes(post: BoardPostPublic): BoardLandingPurposeTag[] {
  if (post.boardType !== 'pairup') return [];
  const raw = Array.isArray(post.pairupPurposes) ? post.pairupPurposes : [];
  const valid = raw.filter((p): p is BoardLandingPurposeTag => (VALID_PURPOSES as readonly string[]).includes(p));
  return valid.length > 0 ? valid : ['registration'];
}

/** Zählt, wie viele der ausgewählten Mehrfach-Zwecke ein Eintrag abdeckt. */
export function getBoardPostPurposeMatchCount(
  post: BoardPostPublic,
  selected: readonly BoardLandingPurposeTag[],
): number {
  if (selected.length === 0) return 0;
  const effective = getBoardPostEffectivePurposes(post);
  if (effective.length === 0) return 0;
  let hits = 0;
  for (const tag of selected) {
    if (effective.includes(tag)) hits += 1;
  }
  return hits;
}

/** Motivationsfilter für die 4 realen WCS-Einstiege (`ticket`, `registration`, `strictly`, `hangout`). */
export function matchesBoardLandingIntent(
  post: BoardPostPublic,
  intent: BoardLandingIntent = 'all',
): boolean {
  if (!intent || intent === 'all') return true;
  if (intent === 'ticket') return post.boardType === 'ticket';
  if (post.boardType !== 'pairup') return false;
  return getBoardPostEffectivePurposes(post).includes(intent);
}

/**
 * WCS-kompatibles „Ich tanze …“-Matching:
 * - Ticket: Rolle muss zur eigenen Rolle passen (oder `any` / leer).
 * - Partner:in: „Ich tanze Leader“ passt zu `seek leader` ODER `offer follower` ODER `any` / leer.
 */
export function matchesBoardLandingIDance(
  post: BoardPostPublic,
  iDance: BoardLandingIDance = 'any',
): boolean {
  if (!iDance || iDance === 'any') return true;
  if (!post.role || post.role === 'any') return true;
  if (post.boardType === 'ticket') return post.role === iDance;
  const other = iDance === 'leader' ? 'follower' : 'leader';
  return (post.direction === 'seek' && post.role === iDance) || (post.direction === 'offer' && post.role === other);
}

export interface BoardLandingIntentCounts {
  ticket: number;
  registration: number;
  strictly: number;
  hangout: number;
}

/** Zählt aktive Einträge je realer Motivation (ein `pairup` mit mehreren Zwecken zählt in jeder passenden Kachel). */
export function countBoardLandingIntents(posts: readonly BoardPostPublic[]): BoardLandingIntentCounts {
  const counts: BoardLandingIntentCounts = { ticket: 0, registration: 0, strictly: 0, hangout: 0 };
  for (const post of posts) {
    if (post.boardType === 'ticket') {
      counts.ticket += 1;
    } else if (post.boardType === 'pairup') {
      const effective = getBoardPostEffectivePurposes(post);
      if (effective.includes('registration')) counts.registration += 1;
      if (effective.includes('strictly')) counts.strictly += 1;
      if (effective.includes('hangout')) counts.hangout += 1;
    }
  }
  return counts;
}

export function isBoardPostExactRoleMatch(
  post: BoardPostPublic,
  iDance: BoardLandingIDance = 'any',
): boolean {
  if (!iDance || iDance === 'any') return true;
  if (!post.role || post.role === 'any') return false;
  if (post.boardType === 'ticket') return post.role === iDance;
  const other = iDance === 'leader' ? 'follower' : 'leader';
  return (post.direction === 'seek' && post.role === iDance) || (post.direction === 'offer' && post.role === other);
}

export function matchesBoardLandingLevel(
  post: BoardPostPublic,
  level?: string,
  matchMode: BoardLandingMatchMode = 'rank',
): boolean {
  const norm = normalizeBoardLandingLevel(level);
  if (!norm) return true;
  if (post.boardType !== 'pairup') return true;
  const postLevel = normalizeBoardLandingLevel(post.level);
  if (!postLevel) return matchMode !== 'strict';
  if (postLevel === norm) return true;
  if (matchMode === 'strict') return false;
  return norm === 'Newcomer' && postLevel === 'Novice';
}

export function filterBoardLandingPosts<T extends BoardPostPublic>(
  posts: readonly T[],
  preset: BoardLandingPreset,
  filters: BoardLandingFilters = { role: '', event: '' },
): T[] {
  const purposes = filters.purposes && filters.purposes.length > 0 ? filters.purposes : [];
  const matchMode: BoardLandingMatchMode = filters.matchMode === 'strict' ? 'strict' : 'rank';
  const iDance: BoardLandingIDance = filters.iDance || 'any';
  const level = normalizeBoardLandingLevel(filters.level);

  const matched = posts.filter((p) => {
    if (!matchesBoardLandingPreset(p, preset)) return false;
    if (!matchesBoardLandingIntent(p, filters.intent)) return false;
    if (!matchesBoardLandingIDance(p, iDance)) return false;
    if (iDance !== 'any' && matchMode === 'strict' && !isBoardPostExactRoleMatch(p, iDance)) return false;
    if (!matchesBoardLandingLevel(p, level, matchMode)) return false;
    if (filters.direction && filters.direction !== 'all' && p.direction !== filters.direction) return false;
    if (!matchesBoardLandingRole(p, filters.role)) return false;
    if (filters.event && p.eventId !== filters.event) return false;
    if (purposes.length > 0) {
      const hits = getBoardPostPurposeMatchCount(p, purposes);
      if (matchMode === 'strict' ? hits !== purposes.length : hits === 0) return false;
    }
    return true;
  });

  if (purposes.length >= 2 || iDance !== 'any' || level) {
    return [...matched].sort((a, b) => {
      if (purposes.length >= 2) {
        const diff = getBoardPostPurposeMatchCount(b, purposes) - getBoardPostPurposeMatchCount(a, purposes);
        if (diff !== 0) return diff;
      }
      if (level) {
        const aExact = a.boardType === 'pairup' && normalizeBoardLandingLevel(a.level) === level ? 1 : 0;
        const bExact = b.boardType === 'pairup' && normalizeBoardLandingLevel(b.level) === level ? 1 : 0;
        if (bExact !== aExact) return bExact - aExact;
      }
      if (iDance !== 'any') {
        return Number(isBoardPostExactRoleMatch(b, iDance)) - Number(isBoardPostExactRoleMatch(a, iDance));
      }
      return 0;
    });
  }
  return matched;
}

export interface BoardCountryCount {
  code: string;
  count: number;
}

/** Zählt aktive Einträge je Land (ISO-2), sortiert nach Häufigkeit absteigend, dann Code. */
export function computeBoardCountryCounts(
  posts: readonly BoardPostPublic[],
  eventById: ReadonlyMap<string, Pick<WcsEvent, 'countryCode'>>,
): BoardCountryCount[] {
  const map = new Map<string, number>();
  for (const post of posts) {
    const cc = normalizeBoardCountryCode(eventById.get(post.eventId)?.countryCode);
    if (!cc) continue;
    map.set(cc, (map.get(cc) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
}

export interface BoardEventGroup<T extends BoardPostPublic = BoardLandingPost> {
  eventId: string;
  event?: Pick<WcsEvent, 'id' | 'titel' | 'datum' | 'region' | 'regionLabel' | 'countryCode' | 'wsdc'>;
  posts: T[];
  tickets: number;
  partner: number;
}

/** Bündelt Posts nach Event (sortiert nach Event-Datum, dann Titel). */
export function groupBoardPostsByEvent<T extends BoardPostPublic>(
  posts: readonly T[],
  eventById: ReadonlyMap<string, Pick<WcsEvent, 'id' | 'titel' | 'datum' | 'region' | 'regionLabel' | 'countryCode' | 'wsdc'>>,
): BoardEventGroup<T>[] {
  const map = new Map<string, BoardEventGroup<T>>();
  for (const post of posts) {
    let group = map.get(post.eventId);
    if (!group) {
      group = {
        eventId: post.eventId,
        event: eventById.get(post.eventId),
        posts: [],
        tickets: 0,
        partner: 0,
      };
      map.set(post.eventId, group);
    }
    group.posts.push(post);
    if (post.boardType === 'ticket') group.tickets += 1;
    else if (post.boardType === 'pairup') group.partner += 1;
  }
  return Array.from(map.values()).sort((a, b) => {
    const da = a.event?.datum || '9999-99-99';
    const db = b.event?.datum || '9999-99-99';
    if (da !== db) return da.localeCompare(db);
    return (a.event?.titel || a.eventId).localeCompare(b.event?.titel || b.eventId);
  });
}

export interface BoardFocusSplitOptions {
  country: string;
  nearCoords: readonly [number, number] | null;
  radiusKm: BoardRadiusKm | null;
  includeGlobalWsdc: boolean;
}

export interface BoardFocusSplitResult<T extends BoardPostPublic = BoardLandingPost> {
  hasFocus: boolean;
  focusPosts: T[];
  globalWsdcPosts: T[];
  distanceByPostId: Map<string, number>;
}

/**
 * Weltweit neutrale Zweiteilung (AB2):
 * - Mit Fokus (Land oder Standort+Radius): lokale/passende Einträge in `focusPosts`,
 *   übrige WSDC-Festivals weltweit (sofern `includeGlobalWsdc`) in `globalWsdcPosts`.
 * - Ohne Fokus (Weltweit): Non-WSDC in `focusPosts`, WSDC in `globalWsdcPosts`
 *   (wenn beides existiert; sonst alles flach in `focusPosts`).
 */
export function splitBoardPostsByFocus<T extends BoardPostPublic>(
  posts: readonly T[],
  eventById: ReadonlyMap<string, Pick<WcsEvent, 'countryCode' | 'wsdc' | 'lat' | 'lng'>>,
  options: BoardFocusSplitOptions,
): BoardFocusSplitResult<T> {
  const cc = normalizeBoardCountryCode(options.country);
  const near = options.nearCoords && options.radiusKm !== null ? options.nearCoords : null;
  const radiusKm = near ? options.radiusKm : null;
  const distanceByPostId = new Map<string, number>();

  if (near) {
    for (const post of posts) {
      const ev = eventById.get(post.eventId);
      if (ev && typeof ev.lat === 'number' && typeof ev.lng === 'number' && Number.isFinite(ev.lat) && Number.isFinite(ev.lng)) {
        distanceByPostId.set(post.id, Math.round(calculateHaversineKm(near, [ev.lat, ev.lng])));
      }
    }
  }

  const hasFocus = Boolean(cc || (near && radiusKm !== null));
  if (!hasFocus) {
    const nonWsdc: T[] = [];
    const wsdc: T[] = [];
    for (const post of posts) {
      if (eventById.get(post.eventId)?.wsdc) wsdc.push(post);
      else nonWsdc.push(post);
    }
    if (nonWsdc.length > 0 && wsdc.length > 0) {
      return { hasFocus: false, focusPosts: nonWsdc, globalWsdcPosts: wsdc, distanceByPostId };
    }
    return { hasFocus: false, focusPosts: [...posts], globalWsdcPosts: [], distanceByPostId };
  }

  const focusPosts: T[] = [];
  const globalWsdcPosts: T[] = [];
  for (const post of posts) {
    const ev = eventById.get(post.eventId);
    const inFocus = near && radiusKm !== null
      ? (() => {
          const dist = distanceByPostId.get(post.id);
          return typeof dist === 'number' && dist <= radiusKm;
        })()
      : normalizeBoardCountryCode(ev?.countryCode) === cc;

    if (inFocus) {
      focusPosts.push(post);
    } else if (options.includeGlobalWsdc && ev?.wsdc) {
      globalWsdcPosts.push(post);
    }
  }

  if (near) {
    focusPosts.sort((a, b) => (distanceByPostId.get(a.id) ?? 99999) - (distanceByPostId.get(b.id) ?? 99999));
  }

  return { hasFocus: true, focusPosts, globalWsdcPosts, distanceByPostId };
}

export interface BoardLandingCounts {
  tickets: number;
  partner: number;
  total: number;
}

export function countBoardLandingPosts(posts: readonly BoardPostPublic[]): BoardLandingCounts {
  let tickets = 0;
  let partner = 0;
  for (const p of posts) {
    if (p.boardType === 'ticket') tickets += 1;
    else if (p.boardType === 'pairup') partner += 1;
  }
  return { tickets, partner, total: tickets + partner };
}

/** Zähler-Text nur ab Schwelle, sonst `''` (Cold-Start: kein „0“/„1“ anzeigen). */
export function formatBoardLandingCounter(
  counts: BoardLandingCounts,
  locale: Locale,
  threshold = BOARD_COUNTER_THRESHOLD,
): string {
  if (counts.total < threshold) return '';
  const parts: string[] = [];
  if (counts.tickets > 0) {
    parts.push(
      locale === 'de'
        ? `${counts.tickets} ${counts.tickets === 1 ? 'Ticket' : 'Tickets'} verfügbar`
        : `${counts.tickets} ${counts.tickets === 1 ? 'ticket' : 'tickets'} available`,
    );
  }
  if (counts.partner > 0) {
    parts.push(
      locale === 'de'
        ? `${counts.partner} suchen Anmeldepartner:in`
        : `${counts.partner} looking for a registration partner`,
    );
  }
  return parts.join(' · ');
}

export type BoardLandingState = 'empty' | 'list';

/** `empty` = großer, einladender Leerzustand; ab 1 passenden Eintrag Liste. */
export function getBoardLandingState(visibleCount: number): BoardLandingState {
  return visibleCount > 0 ? 'list' : 'empty';
}

/** Umami-Eventnamen der Landingpages (Messung ab Tag 1, nur Preset/Rolle, keine personenbezogenen Daten). */
export const BOARD_LANDING_EVENTS = {
  view: 'Pinnwand-Landing: Ansicht',
  cta: 'Pinnwand-Landing: CTA',
  filter: 'Pinnwand-Landing: Umschalter',
  entry: 'Pinnwand-Landing: Eintrag geöffnet',
  help: 'Pinnwand-Landing: Mitmach-Tipp',
} as const;

export type BoardLandingPreviewMode = '' | 'empty' | 'invite';

/** `?preview=empty` (Leerzustand trotz Einträgen) bzw. `?preview=invite` (Liste + Einladungsblock) – nur lokal im Browser. */
export function parseBoardLandingPreview(search: string): BoardLandingPreviewMode {
  const v = (new URLSearchParams(search || '').get('preview') || '').toLowerCase();
  return v === 'empty' || v === 'invite' ? v : '';
}

export function buildBoardLandingPreviewUrl(
  preset: BoardLandingPreset,
  locale: Locale,
  mode: Exclude<BoardLandingPreviewMode, ''>,
): string {
  return `${getBoardLandingCanonicalUrl(preset, locale)}?preview=${mode}`;
}

/** Langer Einladungsblock: solange weniger als `inviteBelow` passende Einträge existieren (oder per Vorschau). */
export function shouldShowBoardInvitation(
  presetPostCount: number,
  inviteBelow: number,
  preview: BoardLandingPreviewMode = '',
): boolean {
  return preview !== '' || presetPostCount < inviteBelow;
}
