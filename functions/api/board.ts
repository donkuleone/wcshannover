/**
 * GET  /api/board?counts=1          → Zähl-Map { [eventId]: { tickets, pairup } } für Chips (beide Brands)
 * GET  /api/board?all=1             → Öffentliche Liste aller aktiven Einträge über alle Events (Landingpages /swap-board/ etc., max. 200)
 * GET  /api/board?eventId=<id>      → Öffentliche Liste aktiver Pinnwand-Einträge (ohne E-Mail / Token-Hashes)
 * POST /api/board                   → Neuen Eintrag anlegen (Status 'pending') + Double-Opt-In-Mail per Resend
 */
import {
  ENSURE_BOARD_POSTS_INDEXES_SQL,
  ENSURE_BOARD_POSTS_TABLE_SQL,
  buildBoardActionUrl,
  buildBoardConfirmEmail,
  formatBoardPairupPurposeLabel,
  formatBoardPostSummary,
  generateBoardPostId,
  generateBoardToken,
  getBoardPostBadgeLabel,
  hashBoardToken,
  isBoardPostExpired,
  normalizeBoardPairupPurposes,
  normalizeBoardTicketKinds,
  serializeBoardPairupPurposes,
  validateNewBoardPost,
  type BoardEventCounts,
  type BoardPostPublic,
} from '../../src/lib/board.ts';
import {
  BOARD_LANDING_SETTING_KEYS,
  BOARD_LANDING_SETTINGS_DEFAULTS,
  ENSURE_SITE_SETTINGS_TABLE_SQL,
  boardLandingSettingsFromRows,
} from '../../src/lib/boardLandingSettings.ts';
import { getCorsHeaders } from '../../src/lib/d1.ts';
import { DEFAULT_NOTIFY_FROM, sendResendEmail } from '../../src/lib/d1Notify.ts';
import { consumeBoardCreateQuota } from './_boardRateLimit.ts';
import {
  jsonResponse,
  missingDbResponse,
  type D1Database,
  type PagesFunctionContext,
} from './_types.ts';

const MAX_BODY_BYTES = 12_000;
const SUGAR_PUSH_BASE_URL = 'https://sugarpush.dance';

const PUBLIC_READ_CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

const CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

async function ensureBoardTable(db: D1Database): Promise<void> {
  await db.prepare(ENSURE_BOARD_POSTS_TABLE_SQL).run();
  for (const sql of ENSURE_BOARD_POSTS_INDEXES_SQL) {
    await db.prepare(sql).run();
  }
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function onRequestOptions(context: PagesFunctionContext): Response {
  const reqMethod = (context.request.headers.get('Access-Control-Request-Method') || '').toUpperCase();
  if (reqMethod === 'GET') {
    return new Response(null, { status: 204, headers: PUBLIC_READ_CORS });
  }
  return new Response(null, { status: 204, headers: CORS(context.request.headers.get('Origin')) });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = PUBLIC_READ_CORS;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const url = new URL(context.request.url);
  const todayIso = getTodayIso();

  try {
    await ensureBoardTable(db);

    if (url.searchParams.get('counts') === '1') {
      const result = await db
        .prepare(
          `SELECT event_id, board_type, event_end_date
           FROM board_posts
           WHERE status = 'active' AND (event_end_date = '' OR event_end_date >= ?);`,
        )
        .bind(todayIso)
        .all<{ event_id: string; board_type: string; event_end_date: string }>();

      const counts: Record<string, BoardEventCounts> = {};
      for (const row of result.results ?? []) {
        if (!row.event_id || isBoardPostExpired(row.event_end_date, todayIso)) continue;
        if (!counts[row.event_id]) {
          counts[row.event_id] = { tickets: 0, pairup: 0 };
        }
        if (row.board_type === 'ticket') {
          counts[row.event_id].tickets += 1;
        } else if (row.board_type === 'pairup') {
          counts[row.event_id].pairup += 1;
        }
      }

      return jsonResponse(
        { ok: true, counts },
        200,
        corsHeaders,
        'public, max-age=60, stale-while-revalidate=120',
      );
    }

    if (url.searchParams.get('all') === '1') {
      const allResult = await db
        .prepare(
          `SELECT id, event_id, board_type, direction, ticket_kind, role, level, pairup_purposes, price, note, display_name, summary_variant, event_end_date, created_at
           FROM board_posts
           WHERE status = 'active' AND (event_end_date = '' OR event_end_date >= ?)
           ORDER BY created_at DESC
           LIMIT 200;`,
        )
        .bind(todayIso)
        .all<{
          id: string;
          event_id: string;
          board_type: 'ticket' | 'pairup';
          direction: 'offer' | 'seek';
          ticket_kind: '' | 'single' | 'couple_part' | 'couple_both' | 'party';
          role: '' | 'leader' | 'follower' | 'any';
          level: string;
          pairup_purposes: string;
          price: string;
          note: string;
          display_name: string;
          summary_variant: number | null;
          event_end_date: string;
          created_at: string;
        }>();

      const allPosts: Array<BoardPostPublic & { eventEndDate: string }> = (allResult.results ?? [])
        .filter((row) => row.event_id && !isBoardPostExpired(row.event_end_date, todayIso))
        .map((row) => ({
          id: row.id,
          eventId: row.event_id,
          boardType: row.board_type,
          direction: row.direction,
          ticketKind: row.ticket_kind,
          role: row.role,
          level: row.level,
          pairupPurposes: row.board_type === 'pairup' ? normalizeBoardPairupPurposes(row.pairup_purposes) : [],
          price: row.price,
          note: '',
          displayName: row.display_name,
          summaryVariant: row.summary_variant ?? null,
          createdAt: row.created_at,
          eventEndDate: row.event_end_date,
        }));

      let settings = BOARD_LANDING_SETTINGS_DEFAULTS;
      try {
        await db.prepare(ENSURE_SITE_SETTINGS_TABLE_SQL).run();
        const rows = await db
          .prepare('SELECT key, value FROM site_settings WHERE key IN (?, ?);')
          .bind(BOARD_LANDING_SETTING_KEYS.inviteBelow, BOARD_LANDING_SETTING_KEYS.counterMin)
          .all<{ key: string; value: string }>();
        settings = boardLandingSettingsFromRows(rows.results ?? []);
      } catch {
        settings = BOARD_LANDING_SETTINGS_DEFAULTS;
      }

      return jsonResponse(
        { ok: true, posts: allPosts, settings },
        200,
        corsHeaders,
        'public, max-age=60, stale-while-revalidate=120',
      );
    }

    const eventId = (url.searchParams.get('eventId') || '').trim();
    if (!eventId || !/^[A-Za-z0-9_.:-]+$/.test(eventId)) {
      return jsonResponse(
        { ok: false, error: 'Missing or invalid eventId parameter.' },
        400,
        corsHeaders,
        'no-store',
      );
    }

    const result = await db
      .prepare(
        `SELECT id, event_id, board_type, direction, ticket_kind, role, level, pairup_purposes, price, note, display_name, summary_variant, event_end_date, created_at
         FROM board_posts
         WHERE event_id = ? AND status = 'active' AND (event_end_date = '' OR event_end_date >= ?)
         ORDER BY created_at DESC
         LIMIT 100;`,
      )
      .bind(eventId, todayIso)
      .all<{
        id: string;
        event_id: string;
        board_type: 'ticket' | 'pairup';
        direction: 'offer' | 'seek';
        ticket_kind: '' | 'single' | 'couple_part' | 'couple_both' | 'party';
        role: '' | 'leader' | 'follower' | 'any';
        level: string;
        pairup_purposes: string;
        price: string;
        note: string;
        display_name: string;
        summary_variant: number | null;
        event_end_date: string;
        created_at: string;
      }>();

    const posts: BoardPostPublic[] = (result.results ?? [])
      .filter((row) => !isBoardPostExpired(row.event_end_date, todayIso))
      .map((row) => ({
        id: row.id,
        eventId: row.event_id,
        boardType: row.board_type,
        direction: row.direction,
        ticketKind: row.ticket_kind,
        role: row.role,
        level: row.level,
        pairupPurposes: row.board_type === 'pairup' ? normalizeBoardPairupPurposes(row.pairup_purposes) : [],
        price: row.price,
        note: '',
        displayName: row.display_name,
        summaryVariant: row.summary_variant ?? null,
        createdAt: row.created_at,
      }));

    const cacheControl = url.searchParams.has('_')
      ? 'no-store'
      : 'public, max-age=30, stale-while-revalidate=60';
    return jsonResponse(
      { ok: true, eventId, posts },
      200,
      corsHeaders,
      cacheControl,
    );
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Board lookup failed.',
      },
      500,
      corsHeaders,
      'no-store',
    );
  }
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = CORS(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const rawText = await context.request.text();
  if (new TextEncoder().encode(rawText).length > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'Request too large.' }, 413, corsHeaders, 'no-store');
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON.' }, 400, corsHeaders, 'no-store');
  }

  // Honeypot gegen Spam-Bots
  if (String(body.hp ?? '').trim().length > 0) {
    return jsonResponse({ ok: true, pending: true }, 200, corsHeaders, 'no-store');
  }

  const parsed = validateNewBoardPost(body);
  if (!parsed.ok) {
    return jsonResponse({ ok: false, error: parsed.error }, 400, corsHeaders, 'no-store');
  }

  const data = parsed.data;
  try {
    await ensureBoardTable(db);

    const quota = await consumeBoardCreateQuota(
      db,
      context.request,
      context.env,
      data.emailNormalized,
      data.locale,
    );
    if (!quota.ok) {
      return jsonResponse({ ok: false, error: quota.error }, 429, corsHeaders, 'no-store');
    }

    const postId = generateBoardPostId();
    const confirmToken = generateBoardToken();
    const confirmTokenHash = await hashBoardToken(confirmToken);

    await db
      .prepare(
        `INSERT INTO board_posts (
          id, event_id, board_type, direction, ticket_kind, role, level, pairup_purposes, price, note,
          display_name, summary_variant, email, email_normalized, locale, status, confirm_token_hash, event_end_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?);`,
      )
      .bind(
        postId,
        data.eventId,
        data.boardType,
        data.direction,
        data.ticketKind,
        data.role,
        data.level,
        serializeBoardPairupPurposes(data.pairupPurposes || []),
        data.price,
        data.note,
        data.displayName,
        data.summaryVariant ?? null,
        data.email,
        data.emailNormalized,
        data.locale,
        confirmTokenHash,
        data.eventEndDate,
      )
      .run();

    const resendKey = (context.env.RESEND_API_KEY || '').trim();
    const fromEmail = (context.env.NOTIFY_EMAIL_FROM || DEFAULT_NOTIFY_FROM).trim();
    const badgeLabel = getBoardPostBadgeLabel(
      {
        boardType: data.boardType,
        direction: data.direction,
        ticketKind: data.ticketKind,
        role: data.role,
      },
      data.locale,
    );
    const confirmUrl = buildBoardActionUrl(
      SUGAR_PUSH_BASE_URL,
      data.eventSlugPath,
      'confirm',
      confirmToken,
    );

    if (resendKey) {
      const isDe = data.locale === 'de';
      const summary = formatBoardPostSummary(
        {
          displayName: data.displayName,
          boardType: data.boardType,
          direction: data.direction,
          ticketKind: data.ticketKind,
          role: data.role,
          level: data.level,
          pairupPurposes: data.pairupPurposes,
          price: data.price,
          summaryVariant: data.summaryVariant,
        },
        data.locale,
      );
      const roleLabel =
        data.role === 'leader'
          ? 'Leader'
          : data.role === 'follower'
            ? 'Follower'
            : isDe
              ? 'Switch / Egal'
              : 'Switch / Any';
      const details: string[] = [
        `${isDe ? 'Anzeigename' : 'Alias'}: ${data.displayName}`,
        `${isDe ? 'Kategorie' : 'Category'}: ${
          data.boardType === 'ticket'
            ? `Ticket (${data.direction === 'offer' ? (isDe ? 'Angebot' : 'Offer') : isDe ? 'Gesuch' : 'Request'})`
            : `${isDe ? 'Partner:in' : 'Partner'} (${data.direction === 'offer' ? (isDe ? 'Angebot' : 'Offer') : isDe ? 'Gesuch' : 'Request'})`
        }`,
        `${
          data.direction === 'offer'
            ? isDe
              ? 'Biete Rolle'
              : 'Offer role'
            : isDe
              ? 'Suche Rolle'
              : 'Seek role'
        }: ${roleLabel}`,
      ];
      if (data.boardType === 'ticket') {
        const ticketLabels = normalizeBoardTicketKinds(data.ticketKind).map((k) =>
          k === 'couple_part'
            ? isDe
              ? 'Couple-Ticket (1 Teil frei)'
              : 'Couple pass (1 spot free)'
            : k === 'couple_both'
              ? isDe
                ? 'Couple-Ticket (beide Plätze)'
                : 'Couple pass (both spots)'
              : k === 'single'
                ? isDe
                  ? 'Einzelticket / Full Pass'
                  : 'Single / Full Pass'
                : 'Party Pass',
        );
        if (ticketLabels.length > 0) {
          details.push(`${isDe ? 'Ticket-Art' : 'Ticket type'}: ${ticketLabels.join(', ')}`);
        }
        if (data.price) {
          details.push(
            `${data.direction === 'seek' ? (isDe ? 'Max. Budget' : 'Max budget') : isDe ? 'Preis' : 'Price'}: ${data.price}`,
          );
        }
      } else {
        details.push(
          `${isDe ? 'WSDC-Level' : 'WSDC level'}: ${data.level || (isDe ? 'Keine Angabe' : 'Not specified')}`,
        );
        const purposes = normalizeBoardPairupPurposes(data.pairupPurposes);
        if (purposes.length > 0) {
          details.push(
            `${isDe ? 'Zweck' : 'Purpose'}: ${purposes.map((p) => formatBoardPairupPurposeLabel(p, data.locale)).join(', ')}`,
          );
        }
      }

      const mail = buildBoardConfirmEmail({
        locale: data.locale,
        displayName: data.displayName,
        eventTitle: data.eventTitle,
        badgeLabel,
        summary,
        details,
        confirmUrl,
      });
      await sendResendEmail({
        apiKey: resendKey,
        from: fromEmail,
        to: data.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
    }

    return jsonResponse(
      {
        ok: true,
        id: postId,
        pending: true,
        emailSent: Boolean(resendKey),
      },
      201,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to create board post.',
      },
      500,
      corsHeaders,
      'no-store',
    );
  }
}
