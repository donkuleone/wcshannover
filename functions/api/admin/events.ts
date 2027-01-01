/**
 * GET / POST / PUT / DELETE /api/admin/events
 * Geschützte CRUD-API für Events in Cloudflare D1.
 */
import {
  buildEventListQuery,
  buildUpsertEventQuery,
  getCorsHeaders,
  mapD1RowToApiEvent,
  parseEventQueryFilters,
} from '../../../src/lib/d1.ts';
import {
  applyAutoVerification,
  normalizeAdminEventInput,
  resolveStableEventSlugForUpsert,
} from '../../../src/lib/d1Admin.ts';
import {
  RUN_HEADERS,
  buildChangeRecord,
  buildDeleteChangeRecord,
  loadExistingEvent,
  resolveRunContext,
  runWithChangeLog,
} from '../_runLog.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';
import { scheduleSyncDispatch } from '../_triggerSync.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, ' + RUN_HEADERS,
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  try {
    const url = new URL(context.request.url);
    const filters = parseEventQueryFilters(url.searchParams);
    const skipCount =
      url.searchParams.get('skipCount') === '1' || url.searchParams.get('skipCount') === 'true';
    const { sql, countSql, params, countParams } = buildEventListQuery(filters);

    if (skipCount) {
      const rowsResult = await db.prepare(sql).bind(...params).all<Record<string, unknown>>();
      const events = (rowsResult.results || []).map((row) => mapD1RowToApiEvent(row));
      return jsonResponse(
        {
          ok: true,
          count: events.length,
          hasMore: events.length === filters.limit,
          events,
        },
        200,
        corsHeaders,
        'no-store',
      );
    }

    const [rowsResult, countRow] = await Promise.all([
      db.prepare(sql).bind(...params).all<Record<string, unknown>>(),
      db.prepare(countSql).bind(...countParams).first<{ total: number }>(),
    ]);

    const events = (rowsResult.results || []).map((row) => mapD1RowToApiEvent(row));
    return jsonResponse(
      {
        ok: true,
        total: Number(countRow?.total ?? events.length),
        count: events.length,
        hasMore: filters.offset + events.length < Number(countRow?.total ?? events.length),
        events,
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Unexpected D1 error' },
      500,
      corsHeaders,
    );
  }
}

async function handleUpsert(
  context: PagesFunctionContext,
  requireExistingId: boolean,
): Promise<Response> {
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

  const normalized = normalizeAdminEventInput(body, { requireExistingId });
  if (!normalized.ok) {
    return jsonResponse({ ok: false, error: normalized.error }, 400, corsHeaders);
  }

  try {
    const runCtx = await resolveRunContext(context, db, auth.identity.method);
    normalized.row = applyAutoVerification(normalized.row, { isCreate: !requireExistingId, runId: runCtx.runId });
    const existing = await loadExistingEvent(db, normalized.row.id);
    const slugResolution = resolveStableEventSlugForUpsert(
      existing,
      normalized.row,
      String(body.slug ?? ''),
    );
    normalized.row.slug = slugResolution.slug;
    const { sql, params } = buildUpsertEventQuery(normalized.row, {
      forceSlugUpdate: slugResolution.forceSlugUpdate,
    });
    const rec = buildChangeRecord(existing, normalized.row as unknown as Record<string, unknown>, runCtx);
    await runWithChangeLog(db, db.prepare(sql).bind(...params), rec);
    if (slugResolution.redirect) {
      try {
        await db
          .prepare(
            'INSERT OR REPLACE INTO event_slug_redirects (old_slug, new_slug, event_id) VALUES (?, ?, ?);',
          )
          .bind(
            slugResolution.redirect.oldSlug,
            slugResolution.redirect.newSlug,
            slugResolution.redirect.eventId,
          )
          .run();
      } catch {
        // Tabelle event_slug_redirects existiert ggf. vor Migration 036 noch nicht
      }
    }
    const syncTriggered = scheduleSyncDispatch(context, {
      source: runCtx.source,
      runId: runCtx.runId,
      reason: requireExistingId ? 'admin_update' : 'admin_create',
    });

    return jsonResponse(
      {
        ok: true,
        event: mapD1RowToApiEvent(normalized.row as unknown as Record<string, unknown>),
        syncTriggered,
      },
      requireExistingId ? 200 : 201,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Speichern in D1.' },
      500,
      corsHeaders,
    );
  }
}

export function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  return handleUpsert(context, false);
}

export function onRequestPut(context: PagesFunctionContext): Promise<Response> {
  return handleUpsert(context, true);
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
    const runCtx = await resolveRunContext(context, db, auth.identity.method);
    const existing = await loadExistingEvent(db, id);
    const rec = existing ? buildDeleteChangeRecord(existing, runCtx) : null;
    const { changes: deleted } = await runWithChangeLog(
      db,
      db.prepare('DELETE FROM events WHERE id = ?;').bind(id),
      rec,
    );
    if (deleted === 0) {
      return jsonResponse({ ok: false, error: `Event "${id}" nicht gefunden.` }, 404, corsHeaders);
    }
    try {
      await db.prepare('DELETE FROM event_translations WHERE event_id = ?;').bind(id).run();
    } catch {
      // Tabelle event_translations existiert ggf. vor Migration noch nicht
    }
    const syncTriggered = scheduleSyncDispatch(context, {
      source: runCtx.source,
      runId: runCtx.runId,
      reason: 'admin_delete',
    });
    return jsonResponse({ ok: true, id, deleted, syncTriggered }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Löschen in D1.' },
      500,
      corsHeaders,
    );
  }
}
