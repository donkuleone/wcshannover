/**
 * GET / POST /api/admin/board
 * Geschützter Admin-Endpunkt für die Moderation der Pinnwand (`board_posts`).
 */
import {
  ENSURE_BOARD_POSTS_INDEXES_SQL,
  ENSURE_BOARD_POSTS_TABLE_SQL,
  ENSURE_BOARD_STATS_EVENT_TABLE_SQL,
  buildBoardExpiredEmail,
  buildBoardManageEmail,
  buildBoardManageLinks,
  buildBoardReminderEmail,
  deriveBoardManageToken,
  generateBoardAlias,
  getBoardPostBadgeLabel,
  hashBoardToken,
  normalizeBoardLocale,
  type BoardDirection,
  type BoardRole,
  type BoardTicketKind,
  type BoardType,
} from '../../../src/lib/board.ts';
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { DEFAULT_NOTIFY_FROM, sendResendEmail } from '../../../src/lib/d1Notify.ts';
import { buildEventSlug } from '../../../src/lib/seo.ts';
import type { EventCategory } from '../../../src/lib/types.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type D1Database,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

async function ensureBoardTable(db: D1Database): Promise<void> {
  await db.prepare(ENSURE_BOARD_POSTS_TABLE_SQL).run();
  for (const sql of ENSURE_BOARD_POSTS_INDEXES_SQL) {
    await db.prepare(sql).run();
  }
}

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

interface AdminBoardRow {
  id: string;
  event_id: string;
  board_type: string;
  direction: string;
  ticket_kind: string;
  role: string;
  level: string;
  price: string;
  note: string;
  display_name: string;
  email: string;
  locale: string;
  status: string;
  event_end_date: string;
  report_count: number;
  last_report_reason: string;
  last_reported_at: string | null;
  created_at: string;
  updated_at: string;
  event_title?: string | null;
  event_datum?: string | null;
  event_region?: string | null;
  event_region_label?: string | null;
  event_kategorie?: string | null;
  event_slug?: string | null;
  event_url?: string | null;
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  try {
    await ensureBoardTable(db);
    const res = await db
      .prepare(
        `SELECT b.id, b.event_id, b.board_type, b.direction, b.ticket_kind, b.role, b.level, b.price, b.note,
                b.display_name, b.email, b.locale, b.status, b.event_end_date,
                b.report_count, b.last_report_reason, b.last_reported_at, b.created_at, b.updated_at,
                e.titel AS event_title,
                e.datum AS event_datum,
                e.region AS event_region,
                e.region_label AS event_region_label,
                e.kategorie AS event_kategorie,
                e.slug AS event_slug
         FROM board_posts b
         LEFT JOIN events e ON e.id = b.event_id
         ORDER BY CASE WHEN b.report_count > 0 AND b.status = 'active' THEN 0 ELSE 1 END,
                  b.report_count DESC,
                  b.created_at DESC,
                  b.id DESC
         LIMIT 200;`,
      )
      .all<AdminBoardRow>();

    const posts = (res.results ?? []).map((p) => {
      let eventUrl: string | null = null;
      if (p.event_title) {
        const slug = buildEventSlug({
          id: p.event_id,
          datum: String(p.event_datum || ''),
          titel: String(p.event_title),
          region: String(p.event_region || ''),
          regionLabel: String(p.event_region_label || ''),
          kategorie: (p.event_kategorie as EventCategory) || 'party',
          slug: String(p.event_slug || ''),
        });
        if (slug) {
          eventUrl = `https://sugarpush.dance/events/${slug}/#board`;
        }
      }
      return {
        ...p,
        event_url: eventUrl,
      };
    });
    const counts = {
      total: posts.length,
      active: posts.filter((p) => p.status === 'active').length,
      paused: posts.filter((p) => p.status === 'paused').length,
      reported: posts.filter((p) => p.report_count > 0 && p.status === 'active').length,
      pending: posts.filter((p) => p.status === 'pending').length,
      removed: posts.filter((p) => p.status === 'removed' || p.status === 'done').length,
    };

    const eventStatsMap = new Map<
      string,
      {
        event_id: string;
        event_title: string | null;
        ticket_offer: number;
        ticket_seek: number;
        pairup_offer: number;
        pairup_seek: number;
        total_done: number;
        total_posts: number;
        total_reports: number;
      }
    >();
    try {
      await db.prepare(ENSURE_BOARD_STATS_EVENT_TABLE_SQL).run();
      const statsRes = await db
        .prepare(
          `SELECT s.event_id,
                  s.board_type,
                  s.direction,
                  s.post_count,
                  s.done_count,
                  s.report_count,
                  e.titel AS event_title
           FROM board_stats_event s
           LEFT JOIN events e ON e.id = s.event_id;`,
        )
        .all<{
          event_id: string;
          board_type: string;
          direction: string;
          post_count: number;
          done_count?: number;
          report_count: number;
          event_title?: string | null;
        }>();
      for (const row of statsRes.results ?? []) {
        if (!row.event_id) continue;
        let agg = eventStatsMap.get(row.event_id);
        if (!agg) {
          agg = {
            event_id: row.event_id,
            event_title: row.event_title ?? null,
            ticket_offer: 0,
            ticket_seek: 0,
            pairup_offer: 0,
            pairup_seek: 0,
            total_done: 0,
            total_posts: 0,
            total_reports: 0,
          };
          eventStatsMap.set(row.event_id, agg);
        }
        const postCount = Number(row.post_count || 0);
        const doneCount = Number(row.done_count || 0);
        const reportCount = Number(row.report_count || 0);
        if (row.board_type === 'ticket' && row.direction === 'offer') agg.ticket_offer += postCount;
        else if (row.board_type === 'ticket' && row.direction === 'seek') agg.ticket_seek += postCount;
        else if (row.board_type === 'pairup' && row.direction === 'offer') agg.pairup_offer += postCount;
        else if (row.board_type === 'pairup' && row.direction === 'seek') agg.pairup_seek += postCount;
        agg.total_done += doneCount;
        agg.total_posts += postCount;
        agg.total_reports += reportCount;
      }
    } catch {
      // Tabelle optional: Admin-Board bleibt auch ohne Statistik erreichbar.
    }
    const eventStats = Array.from(eventStatsMap.values())
      .sort((a, b) => b.total_posts - a.total_posts || b.total_reports - a.total_reports || a.event_id.localeCompare(b.event_id))
      .slice(0, 50);

    return jsonResponse({ ok: true, counts, posts, eventStats }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Fehler beim Laden der Pinnwand-Einträge.',
      },
      500,
      corsHeaders,
      'no-store',
    );
  }
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: { id?: string; action?: string; ttlDays?: number; daysLive?: number };
  try {
    body = (await context.request.json()) as { id?: string; action?: string; ttlDays?: number; daysLive?: number };
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON.' }, 400, corsHeaders, 'no-store');
  }

  const id = String(body.id || '').trim();
  const action = String(body.action || '').trim().toLowerCase();
  if (!/^bp_[0-9a-f]{16}$/.test(id)) {
    return jsonResponse({ ok: false, error: 'Ungültige Eintrag-ID.' }, 400, corsHeaders, 'no-store');
  }

  try {
    await ensureBoardTable(db);

    if (action === 'resend_link') {
      const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
      if (!resendApiKey) {
        return jsonResponse({ ok: false, error: 'RESEND_API_KEY ist nicht konfiguriert.' }, 500, corsHeaders, 'no-store');
      }
      const boardLinkSecret = String(context.env.APP_SECRET || context.env.BOARD_LINK_SECRET || '').trim();
      if (!boardLinkSecret) {
        return jsonResponse(
          { ok: false, error: 'APP_SECRET ist nicht konfiguriert – kein ableitbarer Link erzeugbar.' },
          500,
          corsHeaders,
          'no-store',
        );
      }
      const row = await db
        .prepare(
          `SELECT b.id, b.event_id, b.board_type, b.direction, b.ticket_kind, b.role,
                  b.display_name, b.email, b.locale, b.status, b.manage_token_hash,
                  e.titel AS event_title, e.datum AS event_datum, e.region AS event_region,
                  e.region_label AS event_region_label, e.kategorie AS event_kategorie, e.slug AS event_slug
           FROM board_posts b
           LEFT JOIN events e ON e.id = b.event_id
           WHERE b.id = ? LIMIT 1;`,
        )
        .bind(id)
        .first<{
          id: string;
          event_id: string;
          board_type: BoardType;
          direction: BoardDirection;
          ticket_kind: BoardTicketKind;
          role: BoardRole;
          display_name: string;
          email: string;
          locale: string;
          status: string;
          manage_token_hash: string | null;
          event_title?: string | null;
          event_datum?: string | null;
          event_region?: string | null;
          event_region_label?: string | null;
          event_kategorie?: string | null;
          event_slug?: string | null;
        }>();
      if (!row) {
        return jsonResponse({ ok: false, error: 'Pinnwand-Eintrag nicht gefunden.' }, 404, corsHeaders, 'no-store');
      }
      if (!row.manage_token_hash) {
        return jsonResponse(
          { ok: false, error: 'Dieser Eintrag hat noch keinen Verwaltungs-Link (unbestätigt).' },
          409,
          corsHeaders,
          'no-store',
        );
      }
      const derivedToken = await deriveBoardManageToken(row.id, boardLinkSecret);
      const derivedHash = await hashBoardToken(derivedToken);
      if (derivedHash !== row.manage_token_hash) {
        return jsonResponse(
          { ok: false, error: 'Verwaltungs-Link konnte nicht erneut abgeleitet werden.' },
          409,
          corsHeaders,
          'no-store',
        );
      }
      const slug = row.event_title
        ? buildEventSlug({
            id: row.event_id,
            datum: String(row.event_datum || ''),
            titel: String(row.event_title),
            region: String(row.event_region || ''),
            regionLabel: String(row.event_region_label || ''),
            kategorie: (row.event_kategorie as EventCategory) || 'party',
            slug: String(row.event_slug || ''),
          })
        : '';
      const eventSlugPath = slug ? `/events/${slug}/` : '/';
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
      const manageLinks = buildBoardManageLinks('https://sugarpush.dance', eventSlugPath, derivedToken);
      const mail = buildBoardManageEmail({
        locale,
        displayName: row.display_name,
        eventTitle: String(row.event_title || row.event_id),
        badgeLabel,
        manageUrl: manageLinks.manageUrl,
        manageLinks,
      });
      const sent = await sendResendEmail({
        apiKey: resendApiKey,
        from: String(context.env.NOTIFY_EMAIL_FROM || DEFAULT_NOTIFY_FROM).trim(),
        to: row.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
      if (!sent) {
        return jsonResponse(
          { ok: false, error: 'E-Mail konnte aktuell nicht versendet werden.' },
          502,
          corsHeaders,
          'no-store',
        );
      }
      return jsonResponse({ ok: true, resent: true, id, email: row.email }, 200, corsHeaders, 'no-store');
    }

    if (action === 'notify_expired') {
      const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
      if (!resendApiKey) {
        return jsonResponse({ ok: false, error: 'RESEND_API_KEY ist nicht konfiguriert.' }, 500, corsHeaders, 'no-store');
      }
      const row = await db
        .prepare(
          `SELECT b.id, b.event_id, b.board_type, b.direction, b.ticket_kind, b.role,
                  b.display_name, b.email, b.locale,
                  e.titel AS event_title, e.datum AS event_datum, e.region AS event_region,
                  e.region_label AS event_region_label, e.kategorie AS event_kategorie, e.slug AS event_slug
           FROM board_posts b
           LEFT JOIN events e ON e.id = b.event_id
           WHERE b.id = ? LIMIT 1;`,
        )
        .bind(id)
        .first<{
          id: string;
          event_id: string;
          board_type: BoardType;
          direction: BoardDirection;
          ticket_kind: BoardTicketKind;
          role: BoardRole;
          display_name: string;
          email: string;
          locale: string;
          event_title?: string | null;
          event_datum?: string | null;
          event_region?: string | null;
          event_region_label?: string | null;
          event_kategorie?: string | null;
          event_slug?: string | null;
        }>();
      if (!row || !row.email) {
        return jsonResponse({ ok: false, error: 'Pinnwand-Eintrag nicht gefunden.' }, 404, corsHeaders, 'no-store');
      }
      const slug = row.event_title
        ? buildEventSlug({
            id: row.event_id,
            datum: String(row.event_datum || ''),
            titel: String(row.event_title),
            region: String(row.event_region || ''),
            regionLabel: String(row.event_region_label || ''),
            kategorie: (row.event_kategorie as EventCategory) || 'party',
            slug: String(row.event_slug || ''),
          })
        : '';
      const locale = normalizeBoardLocale(row.locale);
      const eventBoardUrl = slug
        ? `https://sugarpush.dance${locale === 'de' ? '/de' : ''}/events/${slug}/#board`
        : `https://sugarpush.dance${locale === 'de' ? '/de' : ''}/swap-board/`;
      const badgeLabel = getBoardPostBadgeLabel(
        {
          boardType: row.board_type,
          direction: row.direction,
          ticketKind: row.ticket_kind,
          role: row.role,
        },
        locale,
      );
      const mail = buildBoardExpiredEmail({
        locale,
        displayName: row.display_name,
        eventTitle: String(row.event_title || row.event_id),
        badgeLabel,
        eventBoardUrl,
        ttlDays: typeof body.ttlDays === 'number' ? body.ttlDays : 30,
      });
      const sent = await sendResendEmail({
        apiKey: resendApiKey,
        from: String(context.env.NOTIFY_EMAIL_FROM || DEFAULT_NOTIFY_FROM).trim(),
        to: row.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
      if (!sent) {
        return jsonResponse(
          { ok: false, error: 'E-Mail konnte aktuell nicht versendet werden.' },
          502,
          corsHeaders,
          'no-store',
        );
      }
      return jsonResponse({ ok: true, notified: true, id }, 200, corsHeaders, 'no-store');
    }

    if (action === 'notify_reminder') {
      const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
      if (!resendApiKey) {
        return jsonResponse({ ok: false, error: 'RESEND_API_KEY ist nicht konfiguriert.' }, 500, corsHeaders, 'no-store');
      }
      const boardLinkSecret = String(context.env.APP_SECRET || context.env.BOARD_LINK_SECRET || '').trim();
      if (!boardLinkSecret) {
        return jsonResponse(
          { ok: false, error: 'APP_SECRET ist nicht konfiguriert – kein ableitbarer Link erzeugbar.' },
          500,
          corsHeaders,
          'no-store',
        );
      }
      const row = await db
        .prepare(
          `SELECT b.id, b.event_id, b.board_type, b.direction, b.ticket_kind, b.role,
                  b.display_name, b.email, b.locale, b.status, b.event_end_date, b.manage_token_hash,
                  e.titel AS event_title, e.datum AS event_datum, e.region AS event_region,
                  e.region_label AS event_region_label, e.kategorie AS event_kategorie, e.slug AS event_slug
           FROM board_posts b
           LEFT JOIN events e ON e.id = b.event_id
           WHERE b.id = ? AND b.status = 'active' LIMIT 1;`,
        )
        .bind(id)
        .first<{
          id: string;
          event_id: string;
          board_type: BoardType;
          direction: BoardDirection;
          ticket_kind: BoardTicketKind;
          role: BoardRole;
          display_name: string;
          email: string;
          locale: string;
          status: string;
          event_end_date: string;
          manage_token_hash: string | null;
          event_title?: string | null;
          event_datum?: string | null;
          event_region?: string | null;
          event_region_label?: string | null;
          event_kategorie?: string | null;
          event_slug?: string | null;
        }>();
      if (!row || !row.email || !row.manage_token_hash) {
        return jsonResponse({ ok: false, error: 'Pinnwand-Eintrag nicht gefunden oder nicht aktiv.' }, 404, corsHeaders, 'no-store');
      }
      const derivedToken = await deriveBoardManageToken(row.id, boardLinkSecret);
      const derivedHash = await hashBoardToken(derivedToken);
      if (derivedHash !== row.manage_token_hash) {
        return jsonResponse(
          { ok: false, error: 'Verwaltungs-Link konnte nicht erneut abgeleitet werden.' },
          409,
          corsHeaders,
          'no-store',
        );
      }
      const slug = row.event_title
        ? buildEventSlug({
            id: row.event_id,
            datum: String(row.event_datum || ''),
            titel: String(row.event_title),
            region: String(row.event_region || ''),
            regionLabel: String(row.event_region_label || ''),
            kategorie: (row.event_kategorie as EventCategory) || 'party',
            slug: String(row.event_slug || ''),
          })
        : '';
      const locale = normalizeBoardLocale(row.locale);
      const eventSlugPath = slug ? `${locale === 'de' ? '/de' : ''}/events/${slug}/` : '/';
      const badgeLabel = getBoardPostBadgeLabel(
        {
          boardType: row.board_type,
          direction: row.direction,
          ticketKind: row.ticket_kind,
          role: row.role,
        },
        locale,
      );
      const manageLinks = buildBoardManageLinks('https://sugarpush.dance', eventSlugPath, derivedToken);
      const mail = buildBoardReminderEmail({
        locale,
        displayName: row.display_name,
        eventTitle: String(row.event_title || row.event_id),
        badgeLabel,
        daysLive: typeof body.daysLive === 'number' ? body.daysLive : 10,
        hasEndDate: Boolean(String(row.event_end_date || '').trim()),
        ttlDays: typeof body.ttlDays === 'number' ? body.ttlDays : 30,
        manageLinks,
      });
      const sent = await sendResendEmail({
        apiKey: resendApiKey,
        from: String(context.env.NOTIFY_EMAIL_FROM || DEFAULT_NOTIFY_FROM).trim(),
        to: row.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
      if (!sent) {
        return jsonResponse(
          { ok: false, error: 'E-Mail konnte aktuell nicht versendet werden.' },
          502,
          corsHeaders,
          'no-store',
        );
      }
      await db
        .prepare(
          `UPDATE board_posts
           SET last_reminded_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
               reminder_count = COALESCE(reminder_count, 0) + 1,
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
           WHERE id = ?;`,
        )
        .bind(id)
        .run();
      return jsonResponse({ ok: true, reminded: true, id }, 200, corsHeaders, 'no-store');
    }

    if (action === 'randomize_alias') {
      const existing = await db
        .prepare('SELECT id, display_name FROM board_posts WHERE id = ? LIMIT 1;')
        .bind(id)
        .first<{ id: string; display_name: string }>();
      if (!existing) {
        return jsonResponse({ ok: false, error: 'Pinnwand-Eintrag nicht gefunden.' }, 404, corsHeaders, 'no-store');
      }
      const nextAlias = generateBoardAlias(existing.display_name);
      await db
        .prepare(
          `UPDATE board_posts
           SET display_name = ?,
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
           WHERE id = ?;`,
        )
        .bind(nextAlias, id)
        .run();
      return jsonResponse({ ok: true, id, displayName: nextAlias }, 200, corsHeaders, 'no-store');
    }

    if (action === 'delete') {
      await db.prepare('DELETE FROM board_posts WHERE id = ?;').bind(id).run();
      return jsonResponse({ ok: true, deleted: true, id }, 200, corsHeaders, 'no-store');
    }

    const statusMap: Record<string, string> = {
      remove: 'removed',
      done: 'done',
      pause: 'paused',
      restore: 'active',
    };
    const nextStatus = statusMap[action];
    if (!nextStatus) {
      return jsonResponse({ ok: false, error: 'Unbekannte Aktion.' }, 400, corsHeaders, 'no-store');
    }

    await db
      .prepare(
        `UPDATE board_posts
         SET status = ?,
             report_count = CASE WHEN ? = 'active' THEN 0 ELSE report_count END,
             closed_at = CASE WHEN ? IN ('removed', 'done') THEN strftime('%Y-%m-%dT%H:%M:%SZ', 'now') ELSE NULL END,
             updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = ?;`,
      )
      .bind(nextStatus, nextStatus, nextStatus, id)
      .run();

    return jsonResponse({ ok: true, id, status: nextStatus }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Moderation fehlgeschlagen.',
      },
      500,
      corsHeaders,
      'no-store',
    );
  }
}
