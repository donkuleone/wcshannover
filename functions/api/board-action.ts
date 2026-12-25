/**
 * POST /api/board-action
 * - { action: 'confirm', token, eventTitle?, eventSlugPath? } → Aktiviert Eintrag & mailt Bearbeiten-/Löschen-Links
 * - { action: 'get', token }                                 → Lädt bearbeitbare Felder für das Bearbeiten-Formular (ohne E-Mail)
 * - { action: 'edit', token, ... }                           → Aktualisiert strukturierte Felder per Magic-Link
 * - { action: 'delete', token }                              → Löscht den Eintrag endgültig aus D1 (Hard Delete)
 * - { action: 'done' | 'pause' | 'resume' | 'remove', token } → Legacy-Status-Aktionen (falls alte Links geklickt werden)
 * - { action: 'message', postId, senderName, senderEmail, message, eventTitle?, eventSlugPath?, locale? } → E-Mail-Relay
 * - { action: 'report', postId, reason?, eventTitle?, locale? } → Melden (Admin-Info-Mail)
 */
import {
  BOARD_LIVE_MATCH_MAX_RESULTS,
  ENSURE_BOARD_POSTS_INDEXES_SQL,
  ENSURE_BOARD_POSTS_TABLE_SQL,
  ENSURE_BOARD_STATS_EVENT_TABLE_SQL,
  ENSURE_BOARD_STATS_MONTHLY_TABLE_SQL,
  buildBoardActionUrl,
  buildBoardManageEmail,
  buildBoardManageLinks,
  buildBoardMessageEmail,
  buildBoardPostEmailDetails,
  deriveBoardManageToken,
  findMatchingBoardPosts,
  formatBoardPairupPurposeLabel,
  formatBoardPostSummary,
  generateBoardToken,
  getBoardPostBadgeLabel,
  hashBoardToken,
  isValidBoardToken,
  normalizeBoardLocale,
  normalizeBoardPairupPurposes,
  parseStoredBoardPrice,
  serializeBoardPairupPurposes,
  validateBoardMessage,
  validateEditBoardPost,
  type BoardPostPublic,
} from '../../src/lib/board.ts';
import { getCorsHeaders } from '../../src/lib/d1.ts';
import { DEFAULT_NOTIFY_FROM, sendResendEmail } from '../../src/lib/d1Notify.ts';
import { consumeBoardMessageQuota, consumeBoardReportQuota } from './_boardRateLimit.ts';
import {
  jsonResponse,
  missingDbResponse,
  type D1Database,
  type PagesFunctionContext,
} from './_types.ts';

const MAX_BODY_BYTES = 12_000;
const SUGAR_PUSH_BASE_URL = 'https://sugarpush.dance';

const CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

async function ensureBoardTable(db: D1Database): Promise<void> {
  await db.prepare(ENSURE_BOARD_POSTS_TABLE_SQL).run();
  for (const sql of ENSURE_BOARD_POSTS_INDEXES_SQL) {
    await db.prepare(sql).run();
  }
}

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: CORS(context.request.headers.get('Origin')) });
}

interface PostRow {
  id: string;
  event_id: string;
  board_type: 'ticket' | 'pairup';
  direction: 'offer' | 'seek';
  ticket_kind: '' | 'single' | 'couple_part' | 'couple_both' | 'party';
  role: '' | 'leader' | 'follower' | 'any';
  display_name: string;
  email: string;
  locale: 'de' | 'en';
  status: string;
  report_count: number;
  message_count?: number;
  manage_token_hash?: string | null;
  level?: string;
  pairup_purposes?: string;
  price?: string;
  summary_variant?: number | null;
  created_at?: string;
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

  const action = String(body.action || '').trim().toLowerCase();
  const resendKey = (context.env.RESEND_API_KEY || '').trim();
  const fromEmail = (context.env.NOTIFY_EMAIL_FROM || DEFAULT_NOTIFY_FROM).trim();
  const adminEmail = (context.env.NOTIFY_EMAIL_TO || '').trim();
  const boardLinkSecret = (context.env.APP_SECRET || context.env.BOARD_LINK_SECRET || '').trim();

  try {
    await ensureBoardTable(db);

    if (action === 'confirm') {
      const token = String(body.token || '').trim();
      if (!isValidBoardToken(token)) {
        return jsonResponse({ ok: false, error: 'Invalid confirmation token.' }, 400, corsHeaders, 'no-store');
      }
      const tokenHash = await hashBoardToken(token);
      const row = await db
        .prepare(
          `SELECT id, event_id, board_type, direction, ticket_kind, role, level, pairup_purposes, price, display_name, summary_variant, email, locale, status, report_count, created_at
           FROM board_posts WHERE confirm_token_hash = ? LIMIT 1;`,
        )
        .bind(tokenHash)
        .first<PostRow>();

      if (!row) {
        return jsonResponse({ ok: false, error: 'Confirmation link not found or expired.' }, 404, corsHeaders, 'no-store');
      }
      if (row.status === 'active') {
        return jsonResponse({ ok: true, alreadyConfirmed: true, id: row.id }, 200, corsHeaders, 'no-store');
      }
      if (row.status !== 'pending') {
        return jsonResponse({ ok: false, error: 'This post is no longer pending.' }, 409, corsHeaders, 'no-store');
      }

      const manageToken = boardLinkSecret
        ? await deriveBoardManageToken(row.id, boardLinkSecret)
        : generateBoardToken();
      const manageTokenHash = await hashBoardToken(manageToken);

      await db
        .prepare(
          `UPDATE board_posts
           SET status = 'active',
               confirm_token_hash = NULL,
               manage_token_hash = ?,
               confirmed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
           WHERE id = ?;`,
        )
        .bind(manageTokenHash, row.id)
        .run();

      const eventTitle = String(body.eventTitle || row.event_id).trim().slice(0, 140);
      const eventSlugPath = String(body.eventSlugPath || '/').trim().slice(0, 240);
      const locale = normalizeBoardLocale(row.locale);
      const badgeLabel = getBoardPostBadgeLabel(
        {
          boardType: row.board_type,
          direction: row.direction,
          ticketKind: row.ticket_kind,
          role: row.role,
        },
        locale,
      );

      if (resendKey) {
        const manageLinks = buildBoardManageLinks(SUGAR_PUSH_BASE_URL, eventSlugPath, manageToken);
        const manageUrl = manageLinks.editUrl || buildBoardActionUrl(SUGAR_PUSH_BASE_URL, eventSlugPath, 'manage', manageToken, 'edit');
        const normalizedPath = eventSlugPath.startsWith('/') ? eventSlugPath : `/${eventSlugPath}`;
        const baseEventUrl = `${SUGAR_PUSH_BASE_URL}${normalizedPath.replace(/\/?$/, '/')}`;
        const boardUrl = `${baseEventUrl}#board`;
        const isDe = locale === 'de';
        const ownPurposes = row.board_type === 'pairup' ? normalizeBoardPairupPurposes(row.pairup_purposes) : [];
        const ownSummary = formatBoardPostSummary(
          {
            displayName: row.display_name,
            boardType: row.board_type,
            direction: row.direction,
            ticketKind: row.ticket_kind,
            role: row.role,
            level: row.level || '',
            pairupPurposes: ownPurposes,
            price: row.price || '',
            summaryVariant: row.summary_variant ?? null,
          },
          locale,
        );
        const ownDetails = buildBoardPostEmailDetails(
          {
            displayName: row.display_name,
            boardType: row.board_type,
            direction: row.direction,
            ticketKind: row.ticket_kind,
            role: row.role,
            level: row.level || '',
            pairupPurposes: ownPurposes,
            price: row.price || '',
          },
          locale,
        );

        let emailMatches: Array<{ summary: string; badges: string[]; viewUrl: string; replyUrl: string }> = [];
        try {
          const { results: candidateRows } = await db
            .prepare(
              `SELECT id, event_id, board_type, direction, ticket_kind, role, level, pairup_purposes, price, display_name, summary_variant, created_at
               FROM board_posts
               WHERE event_id = ? AND status = 'active' AND id != ? AND LOWER(email) != LOWER(?)
               ORDER BY created_at ASC;`,
            )
            .bind(row.event_id, row.id, row.email)
            .all<PostRow>();
          const candidates: BoardPostPublic[] = (candidateRows || []).map((r) => ({
            id: r.id,
            eventId: r.event_id,
            boardType: r.board_type,
            direction: r.direction,
            ticketKind: r.ticket_kind,
            role: r.role,
            level: r.level || '',
            pairupPurposes: r.board_type === 'pairup' ? normalizeBoardPairupPurposes(r.pairup_purposes) : [],
            price: r.price || '',
            note: '',
            displayName: r.display_name,
            summaryVariant: r.summary_variant ?? null,
            createdAt: r.created_at || '',
          }));
          const found = findMatchingBoardPosts(
            {
              eventId: row.event_id,
              boardType: row.board_type,
              direction: row.direction,
              ticketKind: row.ticket_kind,
              role: row.role,
              level: row.level || '',
              pairupPurposes: ownPurposes,
              excludePostId: row.id,
            },
            candidates,
            BOARD_LIVE_MATCH_MAX_RESULTS,
          );
          emailMatches = found.map((m) => {
            const badges: string[] = [];
            if (m.post.boardType === 'pairup') {
              if (m.sharedPurposes && m.sharedPurposes.length > 0) {
                m.sharedPurposes.forEach((p) => {
                  badges.push(formatBoardPairupPurposeLabel(p, locale));
                });
              }
              if (m.draftCount > 1) {
                badges.push(isDe ? `${m.overlapCount}/${m.draftCount} Zwecke` : `${m.overlapCount}/${m.draftCount} purposes`);
              }
              if (m.levelMatch === 'newcomer_in_novice') {
                badges.push('Newcomer → Novice');
              } else if (m.levelMatch === 'exact' && m.post.level) {
                badges.push(m.post.level);
              }
            } else if (m.sharedTicketKinds && m.sharedTicketKinds.length > 0) {
              m.sharedTicketKinds.forEach((k) => {
                badges.push(
                  k === 'couple_part'
                    ? isDe
                      ? 'Couple-Ticket (1 Teil)'
                      : 'Couple pass (1 spot)'
                    : k === 'couple_both'
                      ? isDe
                        ? 'Couple-Ticket (beide)'
                        : 'Couple pass (both)'
                      : k === 'single'
                        ? 'Full Pass'
                        : 'Party Pass',
                );
              });
            }
            return {
              summary: formatBoardPostSummary(m.post, locale),
              badges,
              viewUrl: `${baseEventUrl}#board-post=${encodeURIComponent(m.post.id)}`,
              replyUrl: `${baseEventUrl}#board-reply=${encodeURIComponent(m.post.id)}`,
            };
          });
        } catch {
          emailMatches = [];
        }

        const mail = buildBoardManageEmail({
          locale,
          displayName: row.display_name,
          eventTitle,
          badgeLabel,
          summary: ownSummary,
          details: ownDetails,
          manageUrl,
          manageLinks,
          matches: emailMatches,
          boardUrl,
        });
        await sendResendEmail({
          apiKey: resendKey,
          from: fromEmail,
          to: row.email,
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
        });
      }

      return jsonResponse(
        {
          ok: true,
          id: row.id,
          status: 'active',
          post: {
            id: row.id,
            eventId: row.event_id,
            boardType: row.board_type,
            direction: row.direction,
            ticketKind: row.ticket_kind,
            role: row.role,
            level: row.level || '',
            pairupPurposes: row.board_type === 'pairup' ? normalizeBoardPairupPurposes(row.pairup_purposes) : [],
            price: row.price || '',
            note: '',
            displayName: row.display_name,
            summaryVariant: row.summary_variant ?? null,
            createdAt: row.created_at || new Date().toISOString(),
          },
        },
        200,
        corsHeaders,
        'no-store',
      );
    }

    if (action === 'get') {
      const token = String(body.token || '').trim();
      if (!isValidBoardToken(token)) {
        return jsonResponse({ ok: false, error: 'Invalid management token.' }, 400, corsHeaders, 'no-store');
      }
      const tokenHash = await hashBoardToken(token);
      const row = await db
        .prepare(
          `SELECT id, event_id, board_type, direction, ticket_kind, role, level, pairup_purposes, price, display_name, summary_variant, locale, status
           FROM board_posts WHERE manage_token_hash = ? LIMIT 1;`,
        )
        .bind(tokenHash)
        .first<{
          id: string;
          event_id: string;
          board_type: 'ticket' | 'pairup';
          direction: 'offer' | 'seek';
          ticket_kind: '' | 'single' | 'couple_part' | 'couple_both' | 'party';
          role: '' | 'leader' | 'follower' | 'any';
          level: string;
          pairup_purposes: string;
          price: string;
          display_name: string;
          summary_variant: number | null;
          locale: 'de' | 'en';
          status: string;
        }>();

      if (!row || row.status === 'removed') {
        return jsonResponse({ ok: false, error: 'Post not found.' }, 404, corsHeaders, 'no-store');
      }
      const parsedPrice = parseStoredBoardPrice(row.price);
      return jsonResponse(
        {
          ok: true,
          post: {
            id: row.id,
            eventId: row.event_id,
            boardType: row.board_type,
            direction: row.direction,
            ticketKind: row.ticket_kind,
            role: row.role,
            level: row.level,
            pairupPurposes: row.board_type === 'pairup' ? normalizeBoardPairupPurposes(row.pairup_purposes) : [],
            price: row.price,
            priceAmount: parsedPrice.amount,
            currency: parsedPrice.currency,
            displayName: row.display_name,
            summaryVariant: row.summary_variant ?? null,
            locale: row.locale,
            status: row.status,
          },
        },
        200,
        corsHeaders,
        'no-store',
      );
    }

    if (action === 'edit') {
      const token = String(body.token || '').trim();
      if (!isValidBoardToken(token)) {
        return jsonResponse({ ok: false, error: 'Invalid management token.' }, 400, corsHeaders, 'no-store');
      }
      const parsed = validateEditBoardPost(body);
      if (!parsed.ok) {
        return jsonResponse({ ok: false, error: parsed.error }, 400, corsHeaders, 'no-store');
      }
      const data = parsed.data;
      const tokenHash = await hashBoardToken(token);
      const res = await db
        .prepare(
          `UPDATE board_posts
           SET board_type = ?,
               direction = ?,
               ticket_kind = ?,
               role = ?,
               level = ?,
               pairup_purposes = ?,
               price = ?,
               note = '',
               display_name = ?,
               summary_variant = ?,
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
           WHERE manage_token_hash = ? AND status IN ('active', 'paused', 'pending');`,
        )
        .bind(
          data.boardType,
          data.direction,
          data.ticketKind,
          data.role,
          data.level,
          serializeBoardPairupPurposes(data.pairupPurposes || []),
          data.price,
          data.displayName,
          data.summaryVariant ?? null,
          tokenHash,
        )
        .run();

      if (!res.meta?.changes) {
        return jsonResponse({ ok: false, error: 'Post not found or cannot be edited.' }, 404, corsHeaders, 'no-store');
      }
      return jsonResponse({ ok: true, updated: true, price: data.price }, 200, corsHeaders, 'no-store');
    }

    if (action === 'keep') {
      const token = String(body.token || '').trim();
      if (!isValidBoardToken(token)) {
        return jsonResponse({ ok: false, error: 'Invalid management token.' }, 400, corsHeaders, 'no-store');
      }
      const tokenHash = await hashBoardToken(token);
      const res = await db
        .prepare(
          `UPDATE board_posts
           SET last_confirmed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
               reminder_count = 0,
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
           WHERE manage_token_hash = ? AND status = 'active';`,
        )
        .bind(tokenHash)
        .run();
      if (!res.meta?.changes) {
        return jsonResponse({ ok: false, error: 'Post not found or no longer active.' }, 404, corsHeaders, 'no-store');
      }
      return jsonResponse({ ok: true, kept: true }, 200, corsHeaders, 'no-store');
    }

    if (action === 'delete' || action === 'done') {
      const token = String(body.token || '').trim();
      if (!isValidBoardToken(token)) {
        return jsonResponse({ ok: false, error: 'Invalid management token.' }, 400, corsHeaders, 'no-store');
      }
      const tokenHash = await hashBoardToken(token);
      const existing = await db
        .prepare(
          `SELECT id, event_id, board_type, direction, report_count, message_count, substr(created_at, 1, 7) AS month
           FROM board_posts WHERE manage_token_hash = ? LIMIT 1;`,
        )
        .bind(tokenHash)
        .first<{
          id: string;
          event_id: string;
          board_type: string;
          direction: string;
          report_count: number;
          message_count?: number;
          month: string;
        }>();

      if (!existing) {
        return jsonResponse({ ok: false, error: 'Post not found or already deleted.' }, 404, corsHeaders, 'no-store');
      }

      const month = /^\d{4}-\d{2}$/.test(String(existing.month || ''))
        ? String(existing.month)
        : new Date().toISOString().slice(0, 7);
      const reportCount = Number(existing.report_count || 0);
      const messageCount = Number(existing.message_count || 0);
      const isDone = action === 'done';
      const outcome = isDone ? 'done' : 'deleted';
      const doneInc = isDone ? 1 : 0;

      await db.prepare(ENSURE_BOARD_STATS_MONTHLY_TABLE_SQL).run();
      await db.prepare(ENSURE_BOARD_STATS_EVENT_TABLE_SQL).run();

      const monthlyStmt = db
        .prepare(
          `INSERT INTO board_stats_monthly (month, board_type, direction, outcome, post_count, report_count, message_count)
           VALUES (?, ?, ?, ?, 1, ?, ?)
           ON CONFLICT(month, board_type, direction, outcome)
           DO UPDATE SET
             post_count = post_count + 1,
             report_count = report_count + excluded.report_count,
             message_count = message_count + excluded.message_count;`,
        )
        .bind(month, existing.board_type, existing.direction, outcome, reportCount, messageCount);

      const eventStmt = db
        .prepare(
          `INSERT INTO board_stats_event (event_id, board_type, direction, post_count, done_count, report_count, message_count)
           VALUES (?, ?, ?, 1, ?, ?, ?)
           ON CONFLICT(event_id, board_type, direction)
           DO UPDATE SET
             post_count = post_count + 1,
             done_count = done_count + excluded.done_count,
             report_count = report_count + excluded.report_count,
             message_count = message_count + excluded.message_count;`,
        )
        .bind(existing.event_id, existing.board_type, existing.direction, doneInc, reportCount, messageCount);

      const deleteStmt = db
        .prepare('DELETE FROM board_posts WHERE id = ? AND manage_token_hash = ?;')
        .bind(existing.id, tokenHash);

      if (typeof db.batch === 'function') {
        await db.batch([monthlyStmt, eventStmt, deleteStmt]);
      } else {
        await monthlyStmt.run();
        await eventStmt.run();
        await deleteStmt.run();
      }

      return jsonResponse({ ok: true, deleted: true, outcome }, 200, corsHeaders, 'no-store');
    }

    if (action === 'remove' || action === 'pause' || action === 'resume') {
      const token = String(body.token || '').trim();
      if (!isValidBoardToken(token)) {
        return jsonResponse({ ok: false, error: 'Invalid management token.' }, 400, corsHeaders, 'no-store');
      }
      const tokenHash = await hashBoardToken(token);

      let res: { meta?: { changes?: number } };
      let nextStatus: string;
      if (action === 'pause') {
        nextStatus = 'paused';
        res = await db
          .prepare(
            `UPDATE board_posts
             SET status = 'paused',
                 updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
             WHERE manage_token_hash = ? AND status = 'active';`,
          )
          .bind(tokenHash)
          .run();
      } else if (action === 'resume') {
        nextStatus = 'active';
        res = await db
          .prepare(
            `UPDATE board_posts
             SET status = 'active',
                 updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
             WHERE manage_token_hash = ? AND status = 'paused';`,
          )
          .bind(tokenHash)
          .run();
      } else {
        nextStatus = action === 'done' ? 'done' : 'removed';
        res = await db
          .prepare(
            `UPDATE board_posts
             SET status = ?,
                 closed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
                 updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
             WHERE manage_token_hash = ? AND status IN ('active', 'paused', 'pending');`,
          )
          .bind(nextStatus, tokenHash)
          .run();
      }

      if (!res.meta?.changes) {
        return jsonResponse({ ok: false, error: 'Post not found or action not available.' }, 404, corsHeaders, 'no-store');
      }
      return jsonResponse({ ok: true, status: nextStatus }, 200, corsHeaders, 'no-store');
    }

    if (action === 'message') {
      if (String(body.hp ?? '').trim().length > 0) {
        return jsonResponse({ ok: true, sent: true }, 200, corsHeaders, 'no-store');
      }
      const parsed = validateBoardMessage(body);
      if (!parsed.ok) {
        return jsonResponse({ ok: false, error: parsed.error }, 400, corsHeaders, 'no-store');
      }
      const msg = parsed.data;
      const row = await db
        .prepare(
          `SELECT id, event_id, board_type, direction, ticket_kind, role, display_name, email, locale, status, report_count, message_count, manage_token_hash
           FROM board_posts WHERE id = ? AND status = 'active' LIMIT 1;`,
        )
        .bind(msg.postId)
        .first<PostRow>();

      if (!row) {
        return jsonResponse({ ok: false, error: 'Post not found or no longer active.' }, 404, corsHeaders, 'no-store');
      }
      if (!resendKey) {
        return jsonResponse({ ok: false, error: 'Email relay is not configured.' }, 503, corsHeaders, 'no-store');
      }

      const quota = await consumeBoardMessageQuota(
        db,
        context.request,
        context.env,
        row.id,
        msg.senderEmail,
        msg.locale,
      );
      if (!quota.ok) {
        return jsonResponse({ ok: false, error: quota.error }, 429, corsHeaders, 'no-store');
      }

      const eventTitle = String(body.eventTitle || row.event_id).trim().slice(0, 140);
      const rawSlugPath = String(body.eventSlugPath || '/').trim().slice(0, 240);
      const eventSlugPath = rawSlugPath.startsWith('/') ? rawSlugPath : '/';
      const posterLocale = normalizeBoardLocale(row.locale);
      const badgeLabel = getBoardPostBadgeLabel(
        {
          boardType: row.board_type,
          direction: row.direction,
          ticketKind: row.ticket_kind,
          role: row.role,
        },
        posterLocale,
      );

      let manageLinks: ReturnType<typeof buildBoardManageLinks> | undefined;
      if (boardLinkSecret && row.manage_token_hash) {
        const derivedToken = await deriveBoardManageToken(row.id, boardLinkSecret);
        const derivedHash = await hashBoardToken(derivedToken);
        if (derivedHash === row.manage_token_hash) {
          manageLinks = buildBoardManageLinks(SUGAR_PUSH_BASE_URL, eventSlugPath, derivedToken);
        }
      }

      const nextMessageCount = Number(row.message_count || 0) + 1;
      const mail = buildBoardMessageEmail({
        locale: posterLocale,
        posterName: row.display_name,
        eventTitle,
        badgeLabel,
        senderName: msg.senderName,
        senderEmail: msg.senderEmail,
        message: msg.message,
        isTicket: row.board_type === 'ticket',
        manageLinks,
        messageCount: nextMessageCount,
      });

      const sent = await sendResendEmail({
        apiKey: resendKey,
        from: fromEmail,
        to: row.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        replyTo: msg.senderEmail,
      });

      if (!sent) {
        return jsonResponse({ ok: false, error: 'Message could not be sent right now.' }, 502, corsHeaders, 'no-store');
      }

      await db
        .prepare(
          `UPDATE board_posts
           SET message_count = message_count + 1,
               last_message_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
           WHERE id = ?;`,
        )
        .bind(row.id)
        .run();

      return jsonResponse({ ok: true, sent: true }, 200, corsHeaders, 'no-store');
    }

    if (action === 'report') {
      if (String(body.hp ?? '').trim().length > 0) {
        return jsonResponse({ ok: true, reported: true }, 200, corsHeaders, 'no-store');
      }
      const postId = String(body.postId || '').trim();
      const reason = String(body.reason || '').trim().slice(0, 300);
      const locale = normalizeBoardLocale(body.locale);
      if (!/^bp_[0-9a-f]{16}$/.test(postId)) {
        return jsonResponse({ ok: false, error: 'Invalid post ID.' }, 400, corsHeaders, 'no-store');
      }

      const quota = await consumeBoardReportQuota(db, context.request, context.env, locale);
      if (!quota.ok) {
        return jsonResponse({ ok: false, error: quota.error }, 429, corsHeaders, 'no-store');
      }

      const existing = await db
        .prepare("SELECT report_count FROM board_posts WHERE id = ? AND status = 'active' LIMIT 1;")
        .bind(postId)
        .first<{ report_count: number }>();
      if (!existing) {
        return jsonResponse({ ok: false, error: 'Post not found or no longer active.' }, 404, corsHeaders, 'no-store');
      }

      const newCount = Number(existing.report_count || 0) + 1;
      await db
        .prepare(
          `UPDATE board_posts
           SET report_count = ?,
               last_report_reason = ?,
               last_reported_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
           WHERE id = ?;`,
        )
        .bind(newCount, reason, postId)
        .run();

      // Mail-Deckel gegen Postfach-Spam: nur bei der 1. und 5. Meldung mailen
      if (resendKey && adminEmail && (newCount === 1 || newCount === 5)) {
        const eventTitle = String(body.eventTitle || '').trim().slice(0, 140);
        await sendResendEmail({
          apiKey: resendKey,
          from: fromEmail,
          to: adminEmail,
          subject:
            newCount === 1
              ? `[Sugar Push Pinnwand] Meldung zu Eintrag ${postId}`
              : `[Sugar Push Pinnwand] ${newCount}× gemeldet: Eintrag ${postId}`,
          text: [
            `Ein Pinnwand-Eintrag wurde gemeldet (Meldung #${newCount}):`,
            `Eintrag-ID: ${postId}`,
            ...(eventTitle ? [`Event: ${eventTitle}`] : []),
            `Grund: ${reason || '(kein Grund angegeben)'}`,
            '',
            'Im Admin-Dashboard prüfen oder entfernen:',
            'https://sugarpush.dance/admin/?tab=board&filter=reported',
          ].join('\n'),
        });
      }

      return jsonResponse({ ok: true, reported: true }, 200, corsHeaders, 'no-store');
    }

    return jsonResponse({ ok: false, error: 'Unknown board action.' }, 400, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Board action failed.',
      },
      500,
      corsHeaders,
      'no-store',
    );
  }
}
