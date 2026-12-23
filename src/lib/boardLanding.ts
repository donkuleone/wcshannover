/**
 * Pinnwand-Landingpages (nur sugarpush.dance): ein Hub und zwei Themenseiten teilen sich
 * dieselbe Komponente und unterscheiden sich nur über ein Filter-Preset.
 *
 *   /swap-board/      (DE: /de/swap-board/)      → Preset `all`      (Hub)
 *   /ticket-swap/     (DE: /de/ticket-swap/)     → Preset `tickets`
 *   /partner-search/  (DE: /de/partner-search/)  → Preset `partner`
 *
 * Leitplanken (docs/backlog.md → „Eigene Pinnwand-Landingpages“):
 *  - Einträge werden nur client-seitig geladen (kein veralteter Inhalt im Index).
 *  - `canonical` zeigt immer auf die parameterlose URL (Filter-Links `?role=`/`?event=` sind nur teilbar).
 *  - Zähler erst ab `BOARD_COUNTER_THRESHOLD` Einträgen (kein abschreckendes „0“/„1“).
 */
import type { BoardPostPublic } from './board.ts';
import type { Locale } from './i18n.ts';

export type BoardLandingPreset = 'all' | 'tickets' | 'partner';
export type BoardLandingRole = 'leader' | 'follower';

export const BOARD_LANDING_PRESETS: readonly BoardLandingPreset[] = ['all', 'tickets', 'partner'];

/** Standard-Schwelle; im Admin überschreibbar (`site_settings`, siehe `boardLandingSettings.ts`). */
/* Zähler (z. B. „3 Tickets · 2 Partner:innen gesucht“) erst ab dieser Gesamtzahl einblenden. */
export const BOARD_COUNTER_THRESHOLD = 3;

export const BOARD_LANDING_ROUTE_KEYS = {
  all: 'swapBoard',
  tickets: 'ticketSwap',
  partner: 'partnerSearch',
} as const satisfies Record<BoardLandingPreset, string>;

export const BOARD_LANDING_PATHS: Record<BoardLandingPreset, { en: string; de: string }> = {
  all: { en: '/swap-board/', de: '/de/swap-board/' },
  tickets: { en: '/ticket-swap/', de: '/de/ticket-swap/' },
  partner: { en: '/partner-search/', de: '/de/partner-search/' },
};

export const BOARD_LANDING_ORIGIN = 'https://sugarpush.dance';

export function normalizeBoardLandingPreset(value: unknown): BoardLandingPreset {
  return value === 'tickets' || value === 'partner' ? value : 'all';
}

export function getBoardLandingPath(preset: BoardLandingPreset, locale: Locale): string {
  return BOARD_LANDING_PATHS[preset][locale === 'de' ? 'de' : 'en'];
}

/** Kanonische, parameterlose URL einer Landingpage. */
export function getBoardLandingCanonicalUrl(preset: BoardLandingPreset, locale: Locale): string {
  return `${BOARD_LANDING_ORIGIN}${getBoardLandingPath(preset, locale)}`;
}

/**
 * Teilbarer Filter-Link (Rolle und/oder Event). `canonical` bleibt trotzdem parameterlos.
 */
export function buildBoardLandingShareUrl(
  preset: BoardLandingPreset,
  locale: Locale,
  filters: { role?: BoardLandingRole | ''; event?: string } = {},
): string {
  const params = new URLSearchParams();
  if (filters.role === 'leader' || filters.role === 'follower') params.set('role', filters.role);
  const eventSlug = (filters.event || '').trim();
  if (eventSlug && /^[A-Za-z0-9_.:-]+$/.test(eventSlug)) params.set('event', eventSlug);
  const query = params.toString();
  return `${getBoardLandingCanonicalUrl(preset, locale)}${query ? `?${query}` : ''}`;
}

export interface BoardLandingFilters {
  role: BoardLandingRole | '';
  event: string;
}

/** Liest `?role=` und `?event=` robust aus einem Query-String (unbekannte Werte werden verworfen). */
export function parseBoardLandingFilters(search: string): BoardLandingFilters {
  const params = new URLSearchParams(search || '');
  const rawRole = (params.get('role') || '').toLowerCase();
  const rawEvent = (params.get('event') || '').trim();
  return {
    role: rawRole === 'leader' || rawRole === 'follower' ? rawRole : '',
    event: /^[A-Za-z0-9_.:-]+$/.test(rawEvent) ? rawEvent : '',
  };
}

export type BoardLandingPost = BoardPostPublic & { eventEndDate?: string };

export function matchesBoardLandingPreset(post: BoardPostPublic, preset: BoardLandingPreset): boolean {
  if (preset === 'tickets') return post.boardType === 'ticket';
  if (preset === 'partner') return post.boardType === 'pairup';
  return true;
}

/** Rollenfilter: `any` (egal) passt zu jeder Rolle. */
export function matchesBoardLandingRole(post: BoardPostPublic, role: BoardLandingRole | ''): boolean {
  if (!role) return true;
  return post.role === role || post.role === 'any' || post.role === '';
}

export function filterBoardLandingPosts<T extends BoardPostPublic>(
  posts: readonly T[],
  preset: BoardLandingPreset,
  filters: BoardLandingFilters = { role: '', event: '' },
): T[] {
  return posts.filter(
    (p) =>
      matchesBoardLandingPreset(p, preset) &&
      matchesBoardLandingRole(p, filters.role) &&
      (!filters.event || p.eventId === filters.event),
  );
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
