/**
 * Kernlogik für die einheitliche Pinnwand („Waitlist & Tickets“ / „Warteliste & Tickets“).
 *
 * - Vereint Ticketweitergabe (`ticket`, inkl. Couple-Ticket-Teil) und
 *   Anmeldepartner-Suche (`pairup`) in einem Modul (`board_type`).
 * - Reine Web-Crypto-API (kompatibel mit Cloudflare Pages Functions & Node/Vitest).
 * - Login-frei per Double-Opt-In + persönlichem Magic-Link (nur SHA-256-Hash in D1).
 * - Heimat: `sugarpush.dance`; auf `wcs-hannover.de` nur stiller Zähl-Chip bei > 0 Einträgen.
 */

import {
  renderMailButtonGroup,
  renderMailLayout,
  renderMailNoteBox,
  renderMailParagraph,
} from './mailHtml.ts';

export type BoardType = 'ticket' | 'pairup';
export type BoardDirection = 'offer' | 'seek';
export type BoardTicketKind = '' | 'single' | 'couple_part' | 'party';
export type BoardRole = '' | 'leader' | 'follower' | 'any';
export type BoardStatus = 'pending' | 'active' | 'paused' | 'done' | 'reported' | 'removed';
export type BoardManageAction = 'done' | 'pause' | 'resume' | 'remove';
export type BoardLocale = 'de' | 'en';

/**
 * Gemeinsame Auswahl-Optionen für alle Pinnwand-Composer-Modale
 * (Event-Detailseite in `boardEmbed.ts` + Pinnwand-Landingpage in `BoardPostModal.tsx`).
 * Single Source of Truth – Änderungen immer in beiden Modalen mitprüfen!
 */
/** WSDC-Skill-Level in aufsteigender Reihenfolge (Schreibweise wie in den offiziellen WSDC Registry Event Rules: „All Star“ ohne Bindestrich). */
export const WSDC_LEVELS = ['Newcomer', 'Novice', 'Intermediate', 'Advanced', 'All Star', 'Champion'] as const;
export const BOARD_TICKET_KIND_OPTIONS = ['couple_part', 'single', 'party'] as const satisfies readonly Exclude<
  BoardTicketKind,
  ''
>[];
export const BOARD_ROLE_OPTIONS = ['leader', 'follower', 'any'] as const satisfies readonly Exclude<BoardRole, ''>[];

export interface BoardPostPublic {
  id: string;
  eventId: string;
  boardType: BoardType;
  direction: BoardDirection;
  ticketKind: BoardTicketKind;
  role: BoardRole;
  level: string;
  price: string;
  note: string;
  displayName: string;
  createdAt: string;
}

export interface BoardEventCounts {
  tickets: number;
  pairup: number;
}

export interface BoardPostInput {
  eventId: string;
  eventTitle: string;
  eventSlugPath: string;
  eventEndDate: string;
  boardType: BoardType;
  direction: BoardDirection;
  ticketKind: BoardTicketKind;
  role: BoardRole;
  level: string;
  price: string;
  note: string;
  displayName: string;
  email: string;
  emailNormalized: string;
  locale: BoardLocale;
}

export interface BoardMessageInput {
  postId: string;
  senderName: string;
  senderEmail: string;
  message: string;
  locale: BoardLocale;
}

export const ENSURE_BOARD_POSTS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS board_posts (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  board_type TEXT NOT NULL CHECK (board_type IN ('ticket', 'pairup')),
  direction TEXT NOT NULL CHECK (direction IN ('offer', 'seek')),
  ticket_kind TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT '',
  price TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'paused', 'done', 'reported', 'removed')),
  confirm_token_hash TEXT,
  manage_token_hash TEXT,
  event_end_date TEXT NOT NULL DEFAULT '',
  report_count INTEGER NOT NULL DEFAULT 0,
  last_report_reason TEXT NOT NULL DEFAULT '',
  last_reported_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  confirmed_at TEXT,
  closed_at TEXT
);`;

export const ENSURE_BOARD_POSTS_INDEXES_SQL = [
  'CREATE INDEX IF NOT EXISTS idx_board_posts_event_status ON board_posts (event_id, status);',
  'CREATE INDEX IF NOT EXISTS idx_board_posts_status_created ON board_posts (status, created_at);',
  'CREATE INDEX IF NOT EXISTS idx_board_posts_confirm_token ON board_posts (confirm_token_hash);',
  'CREATE INDEX IF NOT EXISTS idx_board_posts_manage_token ON board_posts (manage_token_hash);',
] as const;

export const ENSURE_BOARD_RATE_LIMITS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS board_rate_limits (
  bucket_key TEXT NOT NULL,
  window_key TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (bucket_key, window_key)
);`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;

export function normalizeBoardLocale(value: unknown): BoardLocale {
  return String(value || '').trim().toLowerCase() === 'de' ? 'de' : 'en';
}

export function normalizeBoardEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function isValidBoardToken(raw: string): boolean {
  return TOKEN_RE.test(String(raw || '').trim());
}

export function generateBoardToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function generateBoardPostId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `bp_${hex}`;
}

export async function hashBoardToken(rawToken: string): Promise<string> {
  const cleaned = String(rawToken || '').trim();
  const data = new TextEncoder().encode(cleaned);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Leitet deterministisch einen Verwaltungs-Token via HMAC-SHA-256 ab,
 * damit sowohl die Verwaltungs-Mail als auch spätere Relay-Mails dieselben
 * sicheren Action-Links enthalten können, ohne Klartext-Tokens in D1 zu speichern.
 */
export async function deriveBoardManageToken(postId: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`board-manage:${postId}`));
  const bytes = new Uint8Array(sig);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function cleanText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function isBoardPostExpired(eventEndDate: string, todayIso: string): boolean {
  const end = String(eventEndDate || '').trim();
  if (!DATE_RE.test(end)) return false;
  return end < todayIso;
}

export function validateNewBoardPost(
  raw: Record<string, unknown>,
): { ok: true; data: BoardPostInput } | { ok: false; error: string } {
  const locale = normalizeBoardLocale(raw.locale);
  const eventId = cleanText(raw.eventId, 120);
  if (!eventId || !/^[A-Za-z0-9_.:-]+$/.test(eventId)) {
    return {
      ok: false,
      error: locale === 'en' ? 'Missing or invalid event ID.' : 'Event-ID fehlt oder ist ungültig.',
    };
  }

  const eventTitle = cleanText(raw.eventTitle, 140) || eventId;
  const rawSlugPath = cleanText(raw.eventSlugPath, 240);
  const eventSlugPath = rawSlugPath.startsWith('/') ? rawSlugPath : '';
  const rawEndDate = cleanText(raw.eventEndDate, 20);
  const eventEndDate = DATE_RE.test(rawEndDate) ? rawEndDate : '';

  const boardTypeRaw = cleanText(raw.boardType, 16).toLowerCase();
  if (boardTypeRaw !== 'ticket' && boardTypeRaw !== 'pairup') {
    return {
      ok: false,
      error: locale === 'en' ? 'Invalid board category.' : 'Ungültiger Pinnwand-Typ.',
    };
  }
  const boardType: BoardType = boardTypeRaw;

  const directionRaw = cleanText(raw.direction, 16).toLowerCase();
  if (directionRaw !== 'offer' && directionRaw !== 'seek') {
    return {
      ok: false,
      error: locale === 'en' ? 'Please choose offer or request.' : 'Bitte wähle Angebot oder Gesuch.',
    };
  }
  const direction: BoardDirection = directionRaw;

  const rawTicketKind = cleanText(raw.ticketKind, 20).toLowerCase();
  const ticketKind: BoardTicketKind =
    boardType === 'ticket' &&
    (rawTicketKind === 'single' || rawTicketKind === 'couple_part' || rawTicketKind === 'party')
      ? rawTicketKind
      : boardType === 'ticket'
        ? 'single'
        : '';

  const rawRole = cleanText(raw.role, 16).toLowerCase();
  const role: BoardRole =
    rawRole === 'leader' || rawRole === 'follower' || rawRole === 'any' ? rawRole : 'any';

  const level = cleanText(raw.level, 48);
  const price = boardType === 'ticket' ? cleanText(raw.price, 36) : '';
  const note = cleanText(raw.note, 360);

  const displayName = cleanText(raw.displayName, 48);
  if (displayName.length < 2) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please enter your first name or alias (at least 2 characters).'
          : 'Bitte gib deinen Vornamen oder Anzeigenamen an (mind. 2 Zeichen).',
    };
  }

  const email = cleanText(raw.email, 160);
  const emailNormalized = normalizeBoardEmail(email);
  if (!EMAIL_RE.test(emailNormalized)) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please enter a valid email address.'
          : 'Bitte gib eine gültige E-Mail-Adresse an.',
    };
  }

  return {
    ok: true,
    data: {
      eventId,
      eventTitle,
      eventSlugPath,
      eventEndDate,
      boardType,
      direction,
      ticketKind,
      role,
      level,
      price,
      note,
      displayName,
      email,
      emailNormalized,
      locale,
    },
  };
}

export function validateBoardMessage(
  raw: Record<string, unknown>,
): { ok: true; data: BoardMessageInput } | { ok: false; error: string } {
  const locale = normalizeBoardLocale(raw.locale);
  const postId = cleanText(raw.postId, 40);
  if (!/^bp_[0-9a-f]{16}$/.test(postId)) {
    return {
      ok: false,
      error: locale === 'en' ? 'Invalid board post.' : 'Ungültiger Pinnwand-Eintrag.',
    };
  }

  const senderName = cleanText(raw.senderName, 48);
  if (senderName.length < 2) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please enter your name (at least 2 characters).'
          : 'Bitte gib deinen Namen an (mind. 2 Zeichen).',
    };
  }

  const senderEmail = normalizeBoardEmail(cleanText(raw.senderEmail, 160));
  if (!EMAIL_RE.test(senderEmail)) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please enter a valid email address.'
          : 'Bitte gib eine gültige E-Mail-Adresse an.',
    };
  }

  const message = cleanText(raw.message, 900);
  if (message.length < 8) {
    return {
      ok: false,
      error:
        locale === 'en'
          ? 'Please write a short message (at least 8 characters).'
          : 'Bitte schreibe eine kurze Nachricht (mind. 8 Zeichen).',
    };
  }

  return {
    ok: true,
    data: { postId, senderName, senderEmail, message, locale },
  };
}

export function formatBoardCountChipText(
  counts: BoardEventCounts,
  locale: BoardLocale,
  forHannoverBridge = false,
): string {
  const parts: string[] = [];
  if (counts.tickets > 0) {
    const label =
      counts.tickets === 1
        ? 'Ticket'
        : 'Tickets';
    parts.push(`${counts.tickets} ${label}`);
  }
  if (counts.pairup > 0) {
    const label = locale === 'en' ? 'Pair Up' : 'Partner';
    parts.push(`${counts.pairup} ${label}`);
  }
  if (parts.length === 0) return '';
  const joined = parts.join(' · ');
  return forHannoverBridge ? `${joined} auf sugarpush.dance` : joined;
}

export function getBoardPostBadgeLabel(
  post: Pick<BoardPostPublic, 'boardType' | 'direction' | 'ticketKind' | 'role'>,
  locale: BoardLocale,
): string {
  const roleLabel =
    post.role === 'leader'
      ? 'Leader'
      : post.role === 'follower'
        ? 'Follower'
        : locale === 'en'
          ? 'Any role'
          : 'Egal';

  if (post.boardType === 'ticket') {
    if (post.ticketKind === 'couple_part') {
      if (post.direction === 'offer') {
        return locale === 'en'
          ? `Couple pass offer · ${roleLabel}`
          : `Couple-Ticket Angebot · ${roleLabel}`;
      }
      return locale === 'en'
        ? `Couple pass request · ${roleLabel}`
        : `Couple-Ticket Gesuch · ${roleLabel}`;
    }
    if (post.direction === 'offer') {
      return locale === 'en'
        ? `Ticket offer · ${roleLabel}`
        : `Ticket-Angebot · ${roleLabel}`;
    }
    return locale === 'en'
      ? `Ticket request · ${roleLabel}`
      : `Ticket-Gesuch · ${roleLabel}`;
  }

  if (post.direction === 'offer') {
    return locale === 'en'
      ? `Offering as ${roleLabel}`
      : `Biete mich als ${roleLabel} an`;
  }
  return locale === 'en'
    ? `Looking for ${roleLabel}`
    : `Suche ${roleLabel}`;
}

export function buildBoardActionUrl(
  baseUrl: string,
  eventSlugPath: string,
  kind: 'confirm' | 'manage',
  rawToken: string,
  action?: BoardManageAction,
): string {
  const cleanBase = String(baseUrl || 'https://sugarpush.dance').replace(/\/+$/g, '');
  const cleanPath = eventSlugPath && eventSlugPath.startsWith('/') ? eventSlugPath : '/';
  const hashKey = kind === 'confirm' ? 'board-confirm' : 'board-manage';
  const suffix = kind === 'manage' && action ? `&do=${encodeURIComponent(action)}` : '';
  return `${cleanBase}${cleanPath}#${hashKey}=${encodeURIComponent(rawToken)}${suffix}`;
}

export interface BoardManageLinks {
  manageUrl: string;
  doneUrl: string;
  pauseUrl: string;
  removeUrl: string;
}

export function buildBoardManageLinks(
  baseUrl: string,
  eventSlugPath: string,
  manageToken: string,
): BoardManageLinks {
  return {
    manageUrl: buildBoardActionUrl(baseUrl, eventSlugPath, 'manage', manageToken),
    doneUrl: buildBoardActionUrl(baseUrl, eventSlugPath, 'manage', manageToken, 'done'),
    pauseUrl: buildBoardActionUrl(baseUrl, eventSlugPath, 'manage', manageToken, 'pause'),
    removeUrl: buildBoardActionUrl(baseUrl, eventSlugPath, 'manage', manageToken, 'remove'),
  };
}

export function buildBoardConfirmEmail(params: {
  locale: BoardLocale;
  displayName: string;
  eventTitle: string;
  badgeLabel: string;
  confirmUrl: string;
}): { subject: string; text: string; html: string } {
  const { locale, displayName, eventTitle, badgeLabel, confirmUrl } = params;
  if (locale === 'de') {
    return {
      subject: `Bitte bestätige deinen Pinnwand-Eintrag – ${eventTitle}`,
      text: [
        `Hi ${displayName},`,
        '',
        `du hast einen neuen Eintrag auf der Sugar-Push-Pinnwand für „${eventTitle}“ erstellt:`,
        `${badgeLabel}`,
        '',
        'Klicke hier, um deinen Eintrag zu bestätigen und sofort sichtbar zu machen:',
        confirmUrl,
        '',
        'Deine E-Mail-Adresse bleibt dabei vollständig privat.',
        'Falls du das nicht warst, ignoriere diese Mail einfach.',
        '',
        '– sugarpush.dance',
      ].join('\n'),
      html: renderMailLayout({
        brandName: 'Sugar Push',
        accentColor: '#4f46e5',
        lang: 'de',
        bodyHtml: [
          renderMailParagraph(`Hi ${displayName},`),
          renderMailParagraph(
            `du hast einen neuen Eintrag auf der Sugar-Push-Pinnwand für „${eventTitle}“ erstellt:`,
          ),
          renderMailNoteBox('', badgeLabel),
          renderMailButtonGroup(
            '',
            [{ label: 'Eintrag bestätigen & veröffentlichen', url: confirmUrl, variant: 'primary' }],
            '#4f46e5',
          ),
          renderMailParagraph('Deine E-Mail-Adresse bleibt dabei vollständig privat.', true),
          renderMailParagraph('Falls du das nicht warst, ignoriere diese Mail einfach.', true),
        ].join(''),
        footerText: 'Sugar Push · sugarpush.dance',
      }),
    };
  }
  return {
    subject: `Please confirm your board post – ${eventTitle}`,
    text: [
      `Hi ${displayName},`,
      '',
      `you submitted a new post to the Sugar Push board for "${eventTitle}":`,
      `${badgeLabel}`,
      '',
      'Click here to confirm and publish your post right away:',
      confirmUrl,
      '',
      'Your email address stays completely private.',
      'If this was not you, simply ignore this email.',
      '',
      '– sugarpush.dance',
    ].join('\n'),
    html: renderMailLayout({
      brandName: 'Sugar Push',
      accentColor: '#4f46e5',
      lang: 'en',
      bodyHtml: [
        renderMailParagraph(`Hi ${displayName},`),
        renderMailParagraph(
          `you submitted a new post to the Sugar Push board for "${eventTitle}":`,
        ),
        renderMailNoteBox('', badgeLabel),
        renderMailButtonGroup(
          '',
          [{ label: 'Confirm & publish post', url: confirmUrl, variant: 'primary' }],
          '#4f46e5',
        ),
        renderMailParagraph('Your email address stays completely private.', true),
        renderMailParagraph('If this was not you, simply ignore this email.', true),
      ].join(''),
      footerText: 'Sugar Push · sugarpush.dance',
    }),
  };
}

export function buildBoardManageEmail(params: {
  locale: BoardLocale;
  displayName: string;
  eventTitle: string;
  badgeLabel: string;
  manageUrl: string;
  manageLinks?: BoardManageLinks;
}): { subject: string; text: string; html: string } {
  const { locale, displayName, eventTitle, badgeLabel, manageUrl, manageLinks } = params;
  if (locale === 'de') {
    const actions = manageLinks
      ? [
          { label: 'Eintrag verwalten', url: manageLinks.manageUrl || manageUrl, variant: 'primary' as const },
          { label: 'Als vergeben markieren', url: manageLinks.doneUrl, variant: 'secondary' as const },
          { label: 'Pausieren', url: manageLinks.pauseUrl, variant: 'secondary' as const },
          { label: 'Entfernen', url: manageLinks.removeUrl, variant: 'danger' as const },
        ]
      : [{ label: 'Eintrag verwalten', url: manageUrl, variant: 'primary' as const }];
    return {
      subject: `Dein Pinnwand-Eintrag ist live – ${eventTitle}`,
      text: [
        `Hi ${displayName},`,
        '',
        `dein Eintrag (${badgeLabel}) für „${eventTitle}“ ist jetzt auf sugarpush.dance sichtbar.`,
        '',
        ...(manageLinks
          ? [
              'Speichere dir diese persönlichen Links, um deinen Eintrag jederzeit zu steuern:',
              `• Eintrag öffnen / verwalten: ${manageLinks.manageUrl || manageUrl}`,
              `• Als vergeben / erledigt markieren: ${manageLinks.doneUrl}`,
              `• Pausieren (später wieder aktivierbar): ${manageLinks.pauseUrl}`,
              `• Entfernen: ${manageLinks.removeUrl}`,
            ]
          : [
              'Speichere dir diesen persönlichen Link, um den Eintrag jederzeit als „Vergeben / erledigt“ zu markieren oder zu entfernen:',
              manageUrl,
            ]),
        '',
        'Wichtig bei Ticketweitergabe: Zahlung und Namensänderung laufen privat direkt mit der anderen Person bzw. dem Veranstalter.',
        '',
        '– sugarpush.dance',
      ].join('\n'),
      html: renderMailLayout({
        brandName: 'Sugar Push',
        accentColor: '#4f46e5',
        lang: 'de',
        bodyHtml: [
          renderMailParagraph(`Hi ${displayName},`),
          renderMailParagraph(
            `dein Eintrag (${badgeLabel}) für „${eventTitle}“ ist jetzt auf sugarpush.dance sichtbar.`,
          ),
          renderMailButtonGroup(
            'Speichere dir diese Mail, um deinen Eintrag jederzeit zu steuern:',
            actions,
            '#4f46e5',
          ),
          renderMailParagraph(
            'Wichtig bei Ticketweitergabe: Zahlung und Namensänderung laufen privat direkt mit der anderen Person bzw. dem Veranstalter.',
            true,
          ),
        ].join(''),
        footerText: 'Sugar Push · sugarpush.dance',
      }),
    };
  }
  const actionsEn = manageLinks
    ? [
        { label: 'Manage post', url: manageLinks.manageUrl || manageUrl, variant: 'primary' as const },
        { label: 'Mark as taken / done', url: manageLinks.doneUrl, variant: 'secondary' as const },
        { label: 'Pause', url: manageLinks.pauseUrl, variant: 'secondary' as const },
        { label: 'Remove', url: manageLinks.removeUrl, variant: 'danger' as const },
      ]
    : [{ label: 'Manage post', url: manageUrl, variant: 'primary' as const }];
  return {
    subject: `Your board post is live – ${eventTitle}`,
    text: [
      `Hi ${displayName},`,
      '',
      `your post (${badgeLabel}) for "${eventTitle}" is now live on sugarpush.dance.`,
      '',
      ...(manageLinks
        ? [
            'Keep these personal links to manage your post anytime:',
            `• Open / manage post: ${manageLinks.manageUrl || manageUrl}`,
            `• Mark as taken / done: ${manageLinks.doneUrl}`,
            `• Pause (can be resumed later): ${manageLinks.pauseUrl}`,
            `• Remove post: ${manageLinks.removeUrl}`,
          ]
        : [
            'Keep this personal link to mark your post as "Taken / Done" or remove it anytime:',
            manageUrl,
          ]),
      '',
      'Ticket reminder: payment and name transfer always happen privately outside the platform.',
      '',
      '– sugarpush.dance',
    ].join('\n'),
    html: renderMailLayout({
      brandName: 'Sugar Push',
      accentColor: '#4f46e5',
      lang: 'en',
      bodyHtml: [
        renderMailParagraph(`Hi ${displayName},`),
        renderMailParagraph(
          `your post (${badgeLabel}) for "${eventTitle}" is now live on sugarpush.dance.`,
        ),
        renderMailButtonGroup(
          'Keep this email to manage your post anytime:',
          actionsEn,
          '#4f46e5',
        ),
        renderMailParagraph(
          'Ticket reminder: payment and name transfer always happen privately outside the platform.',
          true,
        ),
      ].join(''),
      footerText: 'Sugar Push · sugarpush.dance',
    }),
  };
}

export function buildBoardMessageEmail(params: {
  locale: BoardLocale;
  posterName: string;
  eventTitle: string;
  badgeLabel: string;
  senderName: string;
  senderEmail: string;
  message: string;
  isTicket: boolean;
  manageLinks?: BoardManageLinks;
}): { subject: string; text: string; html: string } {
  const {
    locale,
    posterName,
    eventTitle,
    badgeLabel,
    senderName,
    senderEmail,
    message,
    isTicket,
    manageLinks,
  } = params;
  if (locale === 'de') {
    return {
      subject: `Neue Nachricht zu deinem Pinnwand-Eintrag – ${eventTitle}`,
      text: [
        `Hi ${posterName},`,
        '',
        `${senderName} hat auf deinen Eintrag (${badgeLabel}) für „${eventTitle}“ geantwortet:`,
        '',
        message,
        '',
        `Du kannst direkt auf diese Mail antworten (${senderEmail}).`,
        '',
        ...(manageLinks
          ? [
              'Deinen Eintrag direkt verwalten:',
              `• Eintrag öffnen / verwalten: ${manageLinks.manageUrl}`,
              `• Als vergeben / erledigt markieren: ${manageLinks.doneUrl}`,
              `• Pausieren (erstmal keine weiteren Anfragen): ${manageLinks.pauseUrl}`,
              `• Entfernen: ${manageLinks.removeUrl}`,
            ]
          : [
              'Schon vergeben oder genug Anfragen? Suche in deinem Postfach nach „Dein Pinnwand-Eintrag ist live“, um den Eintrag zu schließen.',
            ]),
        ...(isTicket
          ? [
              '',
              'Hinweis: Prüfe Zahlungsweg & Namensänderung immer direkt beim Veranstalter. Max. Originalpreis. Keine Haftung / kein Treuhandservice über sugarpush.dance.',
            ]
          : []),
        '',
        '– sugarpush.dance',
      ].join('\n'),
      html: renderMailLayout({
        brandName: 'Sugar Push',
        accentColor: '#4f46e5',
        lang: 'de',
        bodyHtml: [
          renderMailParagraph(`Hi ${posterName},`),
          renderMailParagraph(
            `${senderName} hat auf deinen Eintrag (${badgeLabel}) für „${eventTitle}“ geantwortet:`,
          ),
          renderMailNoteBox(`${senderName} (${senderEmail})`, message),
          renderMailParagraph(`Du kannst direkt auf diese Mail antworten (${senderEmail}).`),
          ...(manageLinks
            ? [
                renderMailButtonGroup(
                  'Deinen Eintrag direkt verwalten:',
                  [
                    { label: 'Eintrag verwalten', url: manageLinks.manageUrl, variant: 'primary' },
                    { label: 'Als vergeben markieren', url: manageLinks.doneUrl, variant: 'secondary' },
                    { label: 'Pausieren', url: manageLinks.pauseUrl, variant: 'secondary' },
                    { label: 'Entfernen', url: manageLinks.removeUrl, variant: 'danger' },
                  ],
                  '#4f46e5',
                ),
              ]
            : [
                renderMailParagraph(
                  'Schon vergeben oder genug Anfragen? Suche in deinem Postfach nach „Dein Pinnwand-Eintrag ist live“, um den Eintrag zu schließen.',
                  true,
                ),
              ]),
          ...(isTicket
            ? [
                renderMailParagraph(
                  'Hinweis: Prüfe Zahlungsweg & Namensänderung immer direkt beim Veranstalter. Max. Originalpreis. Keine Haftung / kein Treuhandservice über sugarpush.dance.',
                  true,
                ),
              ]
            : []),
        ].join(''),
        footerText: 'Sugar Push · sugarpush.dance',
      }),
    };
  }
  return {
    subject: `New reply to your board post – ${eventTitle}`,
    text: [
      `Hi ${posterName},`,
      '',
      `${senderName} replied to your post (${badgeLabel}) for "${eventTitle}":`,
      '',
      message,
      '',
      `Simply reply to this email to answer directly (${senderEmail}).`,
      '',
      ...(manageLinks
        ? [
            'Manage your post directly:',
            `• Open / manage post: ${manageLinks.manageUrl}`,
            `• Mark as taken / done: ${manageLinks.doneUrl}`,
            `• Pause (no more inquiries for now): ${manageLinks.pauseUrl}`,
            `• Remove post: ${manageLinks.removeUrl}`,
          ]
        : [
            'Already taken or enough inquiries? Search your inbox for "Your board post is live" to close your post.',
          ]),
      ...(isTicket
        ? [
            '',
            'Safety reminder: verify payment and name transfer directly with the organizer. Max. face value. sugarpush.dance handles no payments and assumes no liability.',
          ]
        : []),
      '',
      '– sugarpush.dance',
    ].join('\n'),
    html: renderMailLayout({
      brandName: 'Sugar Push',
      accentColor: '#4f46e5',
      lang: 'en',
      bodyHtml: [
        renderMailParagraph(`Hi ${posterName},`),
        renderMailParagraph(
          `${senderName} replied to your post (${badgeLabel}) for "${eventTitle}":`,
        ),
        renderMailNoteBox(`${senderName} (${senderEmail})`, message),
        renderMailParagraph(`Simply reply to this email to answer directly (${senderEmail}).`),
        ...(manageLinks
          ? [
              renderMailButtonGroup(
                'Manage your post directly:',
                [
                  { label: 'Manage post', url: manageLinks.manageUrl, variant: 'primary' },
                  { label: 'Mark as taken / done', url: manageLinks.doneUrl, variant: 'secondary' },
                  { label: 'Pause', url: manageLinks.pauseUrl, variant: 'secondary' },
                  { label: 'Remove', url: manageLinks.removeUrl, variant: 'danger' },
                ],
                '#4f46e5',
              ),
            ]
          : [
              renderMailParagraph(
                'Already taken or enough inquiries? Search your inbox for "Your board post is live" to close your post.',
                true,
              ),
            ]),
        ...(isTicket
          ? [
              renderMailParagraph(
                'Safety reminder: verify payment and name transfer directly with the organizer. Max. face value. sugarpush.dance handles no payments and assumes no liability.',
                true,
              ),
            ]
          : []),
      ].join(''),
      footerText: 'Sugar Push · sugarpush.dance',
    }),
  };
}
