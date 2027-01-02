/**
 * GET / POST / PATCH /api/admin/sources/report
 *   GET   ?cluster=...&status=active|stale_1y|broken|paused|all
 *         → listet `source_health`-Einträge + Zähler je Status (inkl. `dueRecheck` für 30-Tage-Herzschlag).
 *   POST  { cluster?, items: [{ domain, outcome: 'ok'|'updated'|'error'|'skipped', httpStatus?, diagnosis? }] }
 *         → 1 Batch-Write pro `maintain_*`-Lauf (D1-sparsam!). Meldet neu gekippte (`flagged`) und
 *           automatisch reaktivierte (`reactivated`) Quellen zurück.
 *   PATCH { domain, status: 'active'|'stale_1y'|'broken'|'paused', diagnosis? }
 *         → manuelle Status-Steuerung im Admin-UI.
 * Geschützt über Cloudflare Access bzw. Bearer-Token (ADMIN_API_TOKEN).
 */
import { getCorsHeaders } from '../../../../src/lib/d1.ts';
import { clipText, normalizeRunSource } from '../../../../src/lib/runAnalytics.ts';
import {
  evaluateSourceTransition,
  normalizeSourceDomain,
  normalizeSourceOutcome,
  normalizeSourceStatus,
  shouldRecheckInactiveSource,
  type SourceHealthRow,
  type SourceReportItem,
} from '../../../../src/lib/sourceHealth.ts';
import { RUN_HEADERS } from '../../_runLog.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, ' + RUN_HEADERS,
});

function isMissingTable(err: unknown): boolean {
  return err instanceof Error && /no such table/i.test(err.message);
}

function migrationErrorResponse(corsHeaders: Record<string, string>): Response {
  return jsonResponse(
    {
      ok: false,
      error: 'Migration 037 (db/migrations/037_source_health.sql) ist noch nicht angewendet.',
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
  const cluster = normalizeRunSource(url.searchParams.get('cluster'));
  const statusParam = String(url.searchParams.get('status') ?? 'all').trim().toLowerCase();
  const status = statusParam === 'all' ? 'all' : normalizeSourceStatus(statusParam) ?? 'all';
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 200, 1), 1000);

  const where: string[] = [];
  const params: unknown[] = [];
  if (cluster) {
    where.push('cluster = ?');
    params.push(cluster);
  }
  if (status !== 'all') {
    where.push('status = ?');
    params.push(status);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  try {
    const res = await db
      .prepare(
        `SELECT domain, cluster, status, last_checked_at, last_ok_at, last_update_at,
                last_error_at, last_http_status, consecutive_errors, diagnosis, flagged_at, updated_at
         FROM source_health ${whereSql}
         ORDER BY CASE status WHEN 'broken' THEN 0 WHEN 'stale_1y' THEN 1 WHEN 'paused' THEN 2 ELSE 3 END,
                  last_checked_at ASC
         LIMIT ${limit};`,
      )
      .bind(...params)
      .all<SourceHealthRow>();

    const countsRes = await db
      .prepare('SELECT status, COUNT(*) AS n FROM source_health GROUP BY status;')
      .all<{ status: string; n: number }>();

    const counts = { active: 0, stale_1y: 0, broken: 0, paused: 0 };
    for (const r of countsRes.results || []) {
      if (r.status === 'active' || r.status === 'stale_1y' || r.status === 'broken' || r.status === 'paused') {
        counts[r.status] = Number(r.n) || 0;
      }
    }

    const nowMs = Date.now();
    const items = res.results || [];
    const dueRecheck = items
      .filter((r) => r.status !== 'active' && shouldRecheckInactiveSource(r.last_checked_at, nowMs))
      .map((r) => r.domain);

    return jsonResponse({ ok: true, items, counts, dueRecheck }, 200, corsHeaders, 'no-store');
  } catch (err) {
    if (isMissingTable(err)) {
      return jsonResponse(
        { ok: true, migrationPending: true, items: [], counts: { active: 0, stale_1y: 0, broken: 0, paused: 0 }, dueRecheck: [] },
        200,
        corsHeaders,
        'no-store',
      );
    }
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden von source_health.' },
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

  const cluster = normalizeRunSource(body.cluster ?? body.source) || '';
  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    return jsonResponse({ ok: false, error: 'items[] darf nicht leer sein.' }, 400, corsHeaders);
  }

  // Dedupliziere & normalisiere eingehende Einträge (max. 250 pro Batch)
  const itemMap = new Map<string, SourceReportItem>();
  for (const raw of rawItems.slice(0, 250)) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    const domain = normalizeSourceDomain(obj.domain);
    const outcome = normalizeSourceOutcome(obj.outcome);
    if (!domain || !outcome) continue;
    const httpNum = Number(obj.httpStatus ?? obj.http_status);
    itemMap.set(domain, {
      domain,
      outcome,
      httpStatus: Number.isFinite(httpNum) && httpNum > 0 ? Math.round(httpNum) : null,
      diagnosis: typeof obj.diagnosis === 'string' ? clipText(obj.diagnosis, 400) : undefined,
    });
  }

  const items = Array.from(itemMap.values());
  if (items.length === 0) {
    return jsonResponse({ ok: false, error: 'Keine gültigen Domain-Einträge gefunden.' }, 400, corsHeaders);
  }

  try {
    const existingMap = new Map<string, SourceHealthRow>();
    const domains = items.map((i) => i.domain);
    // Chunked IN-query (<= 80 binds per statement for D1 SQLite limit)
    for (let i = 0; i < domains.length; i += 80) {
      const slice = domains.slice(i, i + 80);
      const placeholders = slice.map(() => '?').join(',');
      const res = await db
        .prepare(
          `SELECT domain, cluster, status, last_checked_at, last_ok_at, last_update_at,
                  last_error_at, last_http_status, consecutive_errors, diagnosis, flagged_at
           FROM source_health WHERE domain IN (${placeholders});`,
        )
        .bind(...slice)
        .all<SourceHealthRow>();
      for (const r of res.results || []) {
        existingMap.set(r.domain, r);
      }
    }

    const nowIso = new Date().toISOString();
    const statements = [];
    const flagged: { domain: string; reason: 'broken' | 'stale_1y'; consecutiveErrors: number; lastUpdateAt: string | null }[] = [];
    const reactivated: string[] = [];

    for (const item of items) {
      const existing = existingMap.get(item.domain) ?? null;
      const tr = evaluateSourceTransition(existing, cluster, item, nowIso);
      const r = tr.row;
      statements.push(
        db
          .prepare(
            `INSERT INTO source_health (
               domain, cluster, status, last_checked_at, last_ok_at, last_update_at,
               last_error_at, last_http_status, consecutive_errors, diagnosis, flagged_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(domain) DO UPDATE SET
               cluster = excluded.cluster,
               status = excluded.status,
               last_checked_at = excluded.last_checked_at,
               last_ok_at = excluded.last_ok_at,
               last_update_at = excluded.last_update_at,
               last_error_at = excluded.last_error_at,
               last_http_status = excluded.last_http_status,
               consecutive_errors = excluded.consecutive_errors,
               diagnosis = excluded.diagnosis,
               flagged_at = excluded.flagged_at,
               updated_at = excluded.updated_at;`,
          )
          .bind(
            r.domain,
            r.cluster,
            r.status,
            r.last_checked_at,
            r.last_ok_at,
            r.last_update_at,
            r.last_error_at,
            r.last_http_status,
            r.consecutive_errors,
            r.diagnosis,
            r.flagged_at,
            nowIso,
          ),
      );
      if (tr.needsDiagnosis && tr.flagReason) {
        flagged.push({
          domain: r.domain,
          reason: tr.flagReason,
          consecutiveErrors: r.consecutive_errors,
          lastUpdateAt: r.last_update_at,
        });
      }
      if (tr.reactivated) {
        reactivated.push(r.domain);
      }
    }

    if (typeof db.batch === 'function') {
      await db.batch(statements);
    } else {
      for (const stmt of statements) {
        await stmt.run();
      }
    }
    return jsonResponse(
      { ok: true, updated: statements.length, flagged, reactivated },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    if (isMissingTable(err)) return migrationErrorResponse(corsHeaders);
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Speichern von source_health.' },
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

  let body: Record<string, unknown> = {};
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const domain = normalizeSourceDomain(body.domain);
  const status = normalizeSourceStatus(body.status);
  if (!domain || !status) {
    return jsonResponse(
      { ok: false, error: 'Gültige "domain" und "status" (active|stale_1y|broken|paused) sind erforderlich.' },
      400,
      corsHeaders,
    );
  }
  const diagnosis = typeof body.diagnosis === 'string' ? clipText(body.diagnosis, 400) : null;
  const nowIso = new Date().toISOString();

  try {
    const res =
      diagnosis !== null
        ? await db
            .prepare(
              `UPDATE source_health
               SET status = ?, diagnosis = ?, updated_at = ?,
                   consecutive_errors = CASE WHEN ? = 'active' THEN 0 ELSE consecutive_errors END,
                   flagged_at = CASE WHEN ? = 'active' THEN NULL ELSE flagged_at END
               WHERE domain = ?;`,
            )
            .bind(status, diagnosis, nowIso, status, status, domain)
            .run()
        : await db
            .prepare(
              `UPDATE source_health
               SET status = ?, updated_at = ?,
                   consecutive_errors = CASE WHEN ? = 'active' THEN 0 ELSE consecutive_errors END,
                   flagged_at = CASE WHEN ? = 'active' THEN NULL ELSE flagged_at END
               WHERE domain = ?;`,
            )
            .bind(status, nowIso, status, status, domain)
            .run();

    if ((res.meta?.changes ?? 0) === 0) {
      return jsonResponse({ ok: false, error: 'Quelle nicht gefunden.' }, 404, corsHeaders);
    }
    return jsonResponse({ ok: true, domain, status }, 200, corsHeaders, 'no-store');
  } catch (err) {
    if (isMissingTable(err)) return migrationErrorResponse(corsHeaders);
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Aktualisieren der Quelle.' },
      500,
      corsHeaders,
    );
  }
}
