/**
 * GET / PATCH / DELETE /api/admin/pro-requests
 * Geschützter Admin-Endpunkt für Pro-Radar Änderungs- & Löschanträge (`pro_edit_requests`)
 * inkl. aktueller Rate-Limit-Einstellungen & Tagesnutzung.
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { getProEditRateLimitConfig } from '../../../src/lib/proEditRequests.ts';
import { getUtcDay } from '../_extractRateLimit.ts';
import { ensureProEditTables, readProEditTodayUsage } from '../_proEditRateLimit.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

interface ProRequestRow {
  id: string;
  pro_slug: string;
  pro_name: string;
  category: string;
  message: string;
  source_url: string;
  email: string;
  locale: string;
  status: string;
  token_expires_at: string | null;
  confirmed_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string;
  admin_note: string;
  created_at: string;
  updated_at: string;
}

const VALID_UPDATE_STATUSES = new Set(['pending', 'done', 'rejected']);

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  try {
    await ensureProEditTables(db);
    const today = getUtcDay();
    const [rows, countRows, usage] = await Promise.all([
      db
        .prepare(
          `SELECT id, pro_slug, pro_name, category, message, source_url, email, locale, status,
                  token_expires_at, confirmed_at, reviewed_at, reviewed_by, admin_note, created_at, updated_at
           FROM pro_edit_requests
           ORDER BY created_at DESC
           LIMIT 250;`,
        )
        .all<ProRequestRow>(),
      db
        .prepare('SELECT status, COUNT(*) AS cnt FROM pro_edit_requests GROUP BY status;')
        .all<{ status: string; cnt: number }>(),
      readProEditTodayUsage(db, today),
    ]);

    const counts = {
      awaiting_confirmation: 0,
      pending: 0,
      done: 0,
      rejected: 0,
      total: 0,
    };
    for (const c of countRows.results || []) {
      const n = Number(c.cnt ?? 0);
      if (c.status === 'awaiting_confirmation') counts.awaiting_confirmation = n;
      else if (c.status === 'pending') counts.pending = n;
      else if (c.status === 'done') counts.done = n;
      else if (c.status === 'rejected') counts.rejected = n;
      counts.total += n;
    }

    const limits = getProEditRateLimitConfig(context.env);

    return jsonResponse(
      {
        ok: true,
        today,
        counts,
        limits: {
          ipDailyLimit: limits.ipDailyLimit,
          globalDailyLimit: limits.globalDailyLimit,
          emailDailyLimit: limits.emailDailyLimit,
          tokenTtlHours: limits.tokenTtlHours,
          globalUsedToday: usage.globalUsed,
          ipBucketsToday: usage.ipBucketsToday,
          emailBucketsToday: usage.emailBucketsToday,
        },
        requests: (rows.results || []).map((r) => ({
          id: r.id,
          proSlug: r.pro_slug,
          proName: r.pro_name,
          category: r.category,
          message: r.message,
          sourceUrl: r.source_url,
          email: r.email,
          locale: r.locale === 'en' ? 'en' : 'de',
          status: r.status,
          tokenExpiresAt: r.token_expires_at,
          confirmedAt: r.confirmed_at,
          reviewedAt: r.reviewed_at,
          reviewedBy: r.reviewed_by,
          adminNote: r.admin_note,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        })),
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden der Pro-Anfragen.' },
      500,
      corsHeaders,
    );
  }
}

export async function onRequestPatch(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const id = String(body.id || '').trim();
  const status = String(body.status || '').trim();
  const adminNote = String(body.adminNote ?? '').trim().slice(0, 600);

  if (!id || !VALID_UPDATE_STATUSES.has(status)) {
    return jsonResponse(
      { ok: false, error: 'Felder "id" und gültiger "status" sind erforderlich.' },
      400,
      corsHeaders,
    );
  }

  try {
    await ensureProEditTables(db);
    const nowIso = new Date().toISOString();
    const res = await db
      .prepare(
        `UPDATE pro_edit_requests
         SET status = ?,
             admin_note = ?,
             reviewed_at = ?,
             reviewed_by = ?,
             updated_at = ?
         WHERE id = ?;`,
      )
      .bind(status, adminNote, nowIso, auth.identity.email, nowIso, id)
      .run();

    if (Number(res.meta?.changes ?? 0) === 0) {
      return jsonResponse({ ok: false, error: 'Pro-Anfrage nicht gefunden.' }, 404, corsHeaders);
    }

    return jsonResponse({ ok: true, id, status }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Aktualisieren der Pro-Anfrage.' },
      500,
      corsHeaders,
    );
  }
}

export async function onRequestDelete(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const url = new URL(context.request.url);
  const id = String(url.searchParams.get('id') || '').trim();
  if (!id) {
    return jsonResponse({ ok: false, error: 'Parameter "id" ist erforderlich.' }, 400, corsHeaders);
  }

  try {
    await ensureProEditTables(db);
    const res = await db
      .prepare('DELETE FROM pro_edit_requests WHERE id = ?;')
      .bind(id)
      .run();
    return jsonResponse(
      { ok: true, deleted: Number(res.meta?.changes ?? 0) },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Löschen der Pro-Anfrage.' },
      500,
      corsHeaders,
    );
  }
}
