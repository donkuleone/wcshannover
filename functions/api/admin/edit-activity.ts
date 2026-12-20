/**
 * GET / POST /api/admin/edit-activity
 * Kontrollfeed für direkt live übernommene Änderungen über Magic-Edit-Links (Trust first).
 * - GET: letzte automatisch übernommene Änderungen (`reviewed_by = auto:edit-link`)
 * - POST { submissionId, action: "revert" | "confirm" }
 *   - revert:  stellt die Vorher-Werte der live gegangenen Felder wieder her (nur, wenn das Feld
 *              seither nicht erneut verändert wurde) und reaktiviert ggf. archivierte Events
 *   - confirm: entfernt den Hinweis „(wird geprüft)“ von einer Absage
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { parseSubmissionRow } from '../../../src/lib/d1Admin.ts';
import { extractEditableEventFields, type EventDiffEntry } from '../../../src/lib/editTokens.ts';
import {
  AUTO_REVIEWER,
  hasPendingSuffix,
  stripPendingSuffix,
} from '../../../src/lib/editTrust.ts';
import { applyEventFieldChanges, resolveSubmitterEmail } from '../_editApply.ts';
import { HERO_PUBLISH_REVIEWER } from '../../../src/lib/heroPublish.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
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
    const result = await db
      .prepare('SELECT * FROM submissions WHERE reviewed_by IN (?, ?) ORDER BY submitted_at DESC LIMIT 100;')
      .bind(AUTO_REVIEWER, HERO_PUBLISH_REVIEWER)
      .all<Record<string, unknown>>();
    const items = (result.results || []).map((row) => parseSubmissionRow(row));

    const senderByEvent = new Map<string, string>();
    for (const item of items.slice(0, 50)) {
      const eventId = item.publishedEventId;
      if (!eventId || senderByEvent.has(eventId)) continue;
      try {
        senderByEvent.set(eventId, await resolveSubmitterEmail(db, eventId));
      } catch {
        senderByEvent.set(eventId, '');
      }
    }

    return jsonResponse(
      {
        ok: true,
        count: items.length,
        items: items.map((item) => ({
          ...item,
          payload: { ...item.payload, beforeSnapshot: undefined },
          submitterEmail: senderByEvent.get(item.publishedEventId) || '',
        })),
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden der Live-Änderungen.' },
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

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const submissionId = String(body.submissionId || '').trim();
  const action = String(body.action || '').trim().toLowerCase();
  if (!submissionId || !['revert', 'confirm'].includes(action)) {
    return jsonResponse(
      { ok: false, error: 'Felder "submissionId" und "action" ("revert" | "confirm") erforderlich.' },
      400,
      corsHeaders,
    );
  }

  try {
    const row = await db
      .prepare('SELECT * FROM submissions WHERE id = ? AND reviewed_by IN (?, ?) LIMIT 1;')
      .bind(submissionId, AUTO_REVIEWER, HERO_PUBLISH_REVIEWER)
      .first<Record<string, unknown>>();
    if (!row) {
      return jsonResponse({ ok: false, error: 'Live-Änderung nicht gefunden.' }, 404, corsHeaders);
    }
    const submission = parseSubmissionRow(row);
    const payload = submission.payload;
    const eventId = submission.publishedEventId || String(payload.publishedEventId || '');
    if (payload.revertedAt) {
      return jsonResponse({ ok: false, error: 'Diese Änderung wurde bereits zurückgenommen.' }, 409, corsHeaders);
    }

    const eventRow = await db
      .prepare('SELECT * FROM events WHERE id = ? LIMIT 1;')
      .bind(eventId)
      .first<Record<string, unknown>>();
    if (!eventRow) {
      return jsonResponse({ ok: false, error: `Event "${eventId}" nicht mehr vorhanden.` }, 404, corsHeaders);
    }
    const current = extractEditableEventFields(eventRow) as unknown as Record<string, string>;
    const diff = (Array.isArray(payload.diff) ? payload.diff : []) as EventDiffEntry[];
    const nowIso = new Date().toISOString();

    if (action === 'confirm') {
      const changes: Record<string, string> = {};
      if (hasPendingSuffix(current.ticket_status)) {
        changes.ticket_status = stripPendingSuffix(current.ticket_status);
      }
      if (Object.keys(changes).length > 0) {
        const applied = await applyEventFieldChanges(db, eventId, changes);
        if (!applied.ok) return jsonResponse({ ok: false, error: applied.error }, 400, corsHeaders);
      }
      await db
        .prepare('UPDATE submissions SET payload_json = ?, review_note = ? WHERE id = ?;')
        .bind(
          JSON.stringify({ ...payload, cancellationPending: false, confirmedAt: nowIso, confirmedBy: auth.identity.email }),
          `Bestätigt von ${auth.identity.email}`,
          submissionId,
        )
        .run();
      return jsonResponse({ ok: true, action, eventId }, 200, corsHeaders, 'no-store');
    }

    // action === 'revert' für direkt veröffentlichte neue Events (Community Hero): Event archivieren, Edit-Links sperren
    if (payload.autoPublished === true) {
      const archived = await applyEventFieldChanges(db, eventId, {}, { statusOverride: 'archiv' });
      if (!archived.ok) return jsonResponse({ ok: false, error: archived.error }, 400, corsHeaders);
      await db
        .prepare('UPDATE event_edit_tokens SET revoked_at = ? WHERE published_event_id = ? AND revoked_at IS NULL;')
        .bind(nowIso, eventId)
        .run();
      await db
        .prepare('UPDATE submissions SET payload_json = ?, review_note = ? WHERE id = ?;')
        .bind(
          JSON.stringify({ ...payload, revertedAt: nowIso, revertedBy: auth.identity.email, revertSkipped: [] }),
          `Zurückgenommen (archiviert) von ${auth.identity.email}`,
          submissionId,
        )
        .run();
      return jsonResponse({ ok: true, action, eventId, reverted: ['status'], skipped: [] }, 200, corsHeaders, 'no-store');
    }

    // action === 'revert'
    const changes: Record<string, string> = {};
    const skipped: string[] = [];
    for (const entry of diff) {
      if (String(current[entry.field] ?? '').trim() === String(entry.after ?? '').trim()) {
        changes[entry.field] = entry.before;
      } else {
        skipped.push(entry.field);
      }
    }
    const restoreStatus = payload.archived === true ? String(payload.beforeStatus || 'aktiv') : undefined;
    if (Object.keys(changes).length > 0 || restoreStatus) {
      const applied = await applyEventFieldChanges(db, eventId, changes, { statusOverride: restoreStatus });
      if (!applied.ok) return jsonResponse({ ok: false, error: applied.error }, 400, corsHeaders);
    }
    await db
      .prepare('UPDATE submissions SET payload_json = ?, review_note = ? WHERE id = ?;')
      .bind(
        JSON.stringify({ ...payload, revertedAt: nowIso, revertedBy: auth.identity.email, revertSkipped: skipped }),
        `Zurückgenommen von ${auth.identity.email}`,
        submissionId,
      )
      .run();

    return jsonResponse(
      { ok: true, action, eventId, reverted: Object.keys(changes), skipped },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler bei Revert/Bestätigung.' },
      500,
      corsHeaders,
    );
  }
}
