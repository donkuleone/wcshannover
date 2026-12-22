/**
 * GET / POST /api/admin/board
 * Geschützter Admin-Endpunkt für die Moderation der Pinnwand (`board_posts`).
 */
import {
  ENSURE_BOARD_POSTS_INDEXES_SQL,
  ENSURE_BOARD_POSTS_TABLE_SQL,
} from '../../../src/lib/board.ts';
import { getCorsHeaders } from '../../../src/lib/d1.ts';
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
                e.kategorie AS event_kategorie
         FROM board_posts b
         LEFT JOIN events e ON e.id = b.event_id
         ORDER BY CASE WHEN b.report_count > 0 AND b.status = 'active' THEN 0 ELSE 1 END,
                  b.report_count DESC,
                  b.updated_at DESC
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

    return jsonResponse({ ok: true, counts, posts }, 200, corsHeaders, 'no-store');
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

  let body: { id?: string; action?: string };
  try {
    body = (await context.request.json()) as { id?: string; action?: string };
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
