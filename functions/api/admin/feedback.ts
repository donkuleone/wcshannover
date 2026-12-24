/**
 * GET / POST / PATCH / PUT /api/admin/feedback
 *   GET   ?status=open|applied|dismissed|all&category=...&source=...&limit=100
 *         → listet Automation-Feedback-Einträge plus Zähler je Status.
 *   POST  { category, severity?, title, detail?, target_file?, suggested_change?, run_id?, source? }
 *         → speichert neues Feedback (nutzt optional Header `X-Run-Id`; max. 3 Einträge je `run_id`).
 *   PATCH / PUT { id, status, resolution_note? }
 *         → setzt Status (`open` | `applied` | `dismissed`) und optionale Abschlussnotiz.
 * Geschützt über Cloudflare Access bzw. Bearer-Token (ADMIN_API_TOKEN).
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { clipText, normalizeRunId, normalizeRunSource } from '../../../src/lib/runAnalytics.ts';
import {
  MAX_FEEDBACK_PER_RUN,
  normalizeFeedbackCategory,
  normalizeFeedbackStatus,
  validateFeedbackInput,
} from '../../../src/lib/runFeedback.ts';
import { RUN_HEADERS } from '../_runLog.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, ' + RUN_HEADERS,
});

function isMissingTable(err: unknown): boolean {
  return err instanceof Error && /no such table/i.test(err.message);
}

function migrationErrorResponse(corsHeaders: Record<string, string>): Response {
  return jsonResponse(
    {
      ok: false,
      error: 'Migration 020 (db/migrations/020_run_feedback.sql) ist noch nicht angewendet.',
    },
    500,
    corsHeaders,
  );
}

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const url = new URL(context.request.url);
  const statusParam = String(url.searchParams.get('status') ?? 'open').trim().toLowerCase();
  const status = statusParam === 'all' ? 'all' : normalizeFeedbackStatus(statusParam) ?? 'open';
  const category = normalizeFeedbackCategory(url.searchParams.get('category'));
  const source = normalizeRunSource(url.searchParams.get('source'));
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 100, 1), 300);

  const where: string[] = [];
  const params: unknown[] = [];
  if (status !== 'all') {
    where.push('status = ?');
    params.push(status);
  }
  if (category) {
    where.push('category = ?');
    params.push(category);
  }
  if (source) {
    where.push('source = ?');
    params.push(source);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  try {
    const itemsRes = await db
      .prepare(
        `SELECT id, created_at, updated_at, run_id, source, category, severity, title, detail,
                target_file, suggested_change, status, resolution_note
         FROM run_feedback ${whereSql}
         ORDER BY CASE severity WHEN 'wichtig' THEN 0 WHEN 'hinweis' THEN 1 ELSE 2 END, created_at DESC
         LIMIT ${limit};`,
      )
      .bind(...params)
      .all();

    const countsRes = await db
      .prepare('SELECT status, COUNT(*) AS n FROM run_feedback GROUP BY status;')
      .all<{ status: string; n: number }>();

    const counts = { open: 0, applied: 0, dismissed: 0 };
    for (const r of countsRes.results || []) {
      if (r.status === 'open' || r.status === 'applied' || r.status === 'dismissed') {
        counts[r.status] = Number(r.n) || 0;
      }
    }

    return jsonResponse(
      { ok: true, items: itemsRes.results || [], counts },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    if (isMissingTable(err)) return migrationErrorResponse(corsHeaders);
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden des Feedbacks.' },
      500,
      corsHeaders,
    );
  }
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: Record<string, unknown> = {};
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const headerRunId = normalizeRunId(context.request.headers.get('X-Run-Id'));
  const headerSource = normalizeRunSource(context.request.headers.get('X-Run-Source'));
  let fallbackSource = headerSource;

  const candidateRunId = normalizeRunId(body.run_id ?? body.runId ?? headerRunId);
  if (candidateRunId && !body.source && !fallbackSource) {
    try {
      const runRow = await db
        .prepare('SELECT source FROM sync_runs WHERE run_id = ? LIMIT 1;')
        .bind(candidateRunId)
        .first<{ source: string }>();
      if (runRow?.source) fallbackSource = runRow.source;
    } catch {
      // Optional lookup – ignore if sync_runs is missing or unreachable
    }
  }

  const validated = validateFeedbackInput(body, candidateRunId || null, fallbackSource || undefined);
  if (!validated.ok) {
    return jsonResponse({ ok: false, error: validated.error }, 400, corsHeaders);
  }
  const item = validated.value;

  try {
    if (item.run_id) {
      const existing = await db
        .prepare('SELECT COUNT(*) AS n FROM run_feedback WHERE run_id = ?;')
        .bind(item.run_id)
        .first<{ n: number }>();
      if (Number(existing?.n ?? 0) >= MAX_FEEDBACK_PER_RUN) {
        return jsonResponse(
          {
            ok: false,
            error: `Maximal ${MAX_FEEDBACK_PER_RUN} Feedback-Einträge pro Lauf erlaubt.`,
          },
          429,
          corsHeaders,
        );
      }
    }

    const res = await db
      .prepare(
        `INSERT INTO run_feedback (run_id, source, category, severity, title, detail, target_file, suggested_change)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      )
      .bind(
        item.run_id,
        item.source,
        item.category,
        item.severity,
        item.title,
        item.detail,
        item.target_file,
        item.suggested_change,
      )
      .run();

    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonResponse({ ok: true, id, item }, 201, corsHeaders, 'no-store');
  } catch (err) {
    if (isMissingTable(err)) return migrationErrorResponse(corsHeaders);
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Speichern des Feedbacks.' },
      500,
      corsHeaders,
    );
  }
}

async function handleStatusUpdate(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: Record<string, unknown> = {};
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ ok: false, error: 'Ungültige Feedback-ID.' }, 400, corsHeaders);
  }
  const status = normalizeFeedbackStatus(body.status);
  if (!status) {
    return jsonResponse(
      { ok: false, error: 'Ungültiger Status (erlaubt: open, applied, dismissed).' },
      400,
      corsHeaders,
    );
  }
  const resolutionNote = clipText(body.resolution_note ?? body.resolutionNote, 400);

  try {
    const res = await db
      .prepare(
        `UPDATE run_feedback
         SET status = ?, resolution_note = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = ?;`,
      )
      .bind(status, resolutionNote, id)
      .run();
    if ((res.meta?.changes ?? 0) === 0) {
      return jsonResponse({ ok: false, error: 'Feedback-Eintrag nicht gefunden.' }, 404, corsHeaders);
    }
    return jsonResponse({ ok: true, id, status }, 200, corsHeaders, 'no-store');
  } catch (err) {
    if (isMissingTable(err)) return migrationErrorResponse(corsHeaders);
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Aktualisieren des Feedbacks.' },
      500,
      corsHeaders,
    );
  }
}

export const onRequestPatch = handleStatusUpdate;
export const onRequestPut = handleStatusUpdate;
