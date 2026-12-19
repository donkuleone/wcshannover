/**
 * GET / POST /api/admin/submissions
 * Geschützte Freigabe-Warteschlange für eingegangene Event-Meldungen.
 * POST: { id, action: "approve" | "reject", reviewNote?, eventOverrides? }
 */
import { buildUpsertEventQuery, getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  normalizeAdminEventInput,
  parseSubmissionRow,
  resolveApprovedSubmissionStatus,
  validateSubmissionAction,
} from '../../../src/lib/d1Admin.ts';
import {
  buildSubmissionDecisionEmail,
  resolveBrandMailMeta,
  sendResendEmail,
} from '../../../src/lib/d1Notify.ts';
import { isValidEmailAddress } from '../../../src/lib/d1Submit.ts';
import { buildChangeRecord, loadExistingEvent, runWithChangeLog } from '../_runLog.ts';
import { buildEventSlug } from '../../../src/lib/seo.ts';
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
  const auth = requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  try {
    const url = new URL(context.request.url);
    const statusParam = String(url.searchParams.get('status') || 'pending').toLowerCase();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS submission_flyers (
          submission_id TEXT PRIMARY KEY,
          mime_type TEXT NOT NULL,
          data_base64 TEXT NOT NULL,
          size_bytes INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
        );`,
      )
      .run();

    const stmt =
      statusParam === 'all'
        ? db.prepare(
            `SELECT s.*, EXISTS(SELECT 1 FROM submission_flyers f WHERE f.submission_id = s.id) AS has_flyer
             FROM submissions s ORDER BY s.submitted_at DESC LIMIT 200;`,
          )
        : db
            .prepare(
              `SELECT s.*, EXISTS(SELECT 1 FROM submission_flyers f WHERE f.submission_id = s.id) AS has_flyer
               FROM submissions s WHERE s.status = ? ORDER BY s.submitted_at DESC LIMIT 200;`,
            )
            .bind(statusParam === 'approved' || statusParam === 'rejected' ? statusParam : 'pending');

    const result = await stmt.all<Record<string, unknown>>();
    const submissions = (result.results || []).map((row) => parseSubmissionRow(row));

    return jsonResponse(
      { ok: true, count: submissions.length, submissions },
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

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = requireAdmin(context, corsHeaders);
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
  const action = validateSubmissionAction(body.action);
  const reviewNote = String(body.reviewNote || '').trim();
  if (!id || !action) {
    return jsonResponse(
      { ok: false, error: 'Felder "id" und "action" ("approve" | "reject") sind erforderlich.' },
      400,
      corsHeaders,
    );
  }

  const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
  const notifyReplyTo = String(context.env.NOTIFY_EMAIL_REPLY_TO || '').trim();

  try {
    const existingRow = await db
      .prepare('SELECT * FROM submissions WHERE id = ? LIMIT 1;')
      .bind(id)
      .first<Record<string, unknown>>();

    if (!existingRow) {
      return jsonResponse({ ok: false, error: `Meldung "${id}" nicht gefunden.` }, 404, corsHeaders);
    }

    const submission = parseSubmissionRow(existingRow);
    const submitterEmail = String(submission.payload?.submitterEmail || '').trim().toLowerCase();
    const canNotifySubmitter = Boolean(
      resendApiKey && submitterEmail && isValidEmailAddress(submitterEmail),
    );
    const sourceBrand = submission.payload?.sourceBrand;
    const nowIso = new Date().toISOString();

    if (action === 'reject') {
      await db
        .prepare(
          "UPDATE submissions SET status = 'rejected', reviewed_at = ?, reviewed_by = ?, review_note = ? WHERE id = ?;",
        )
        .bind(nowIso, auth.identity.email, reviewNote, id)
        .run();

      await db.prepare('DELETE FROM submission_flyers WHERE submission_id = ?;').bind(id).run();

      let submitterNotified = false;
      if (canNotifySubmitter) {
        const mail = buildSubmissionDecisionEmail({
          decision: 'rejected',
          titel: submission.titel,
          reviewNote,
          sourceBrand,
        });
        submitterNotified = await sendResendEmail({
          apiKey: resendApiKey,
          from: mail.from,
          to: submitterEmail,
          subject: mail.subject,
          text: mail.text,
          replyTo: notifyReplyTo,
        });
      }

      return jsonResponse(
        { ok: true, id, status: 'rejected', submitterNotified },
        200,
        corsHeaders,
        'no-store',
      );
    }

    // action === 'approve': Meldung normalisieren und direkt in `events` übernehmen
    const overrides =
      body.eventOverrides && typeof body.eventOverrides === 'object' && !Array.isArray(body.eventOverrides)
        ? (body.eventOverrides as Record<string, unknown>)
        : {};

    const mergedEventInput: Record<string, unknown> = {
      ...submission.payload,
      titel: overrides.titel ?? submission.titel,
      datum: overrides.datum ?? submission.datum,
      endDatum: overrides.endDatum ?? submission.endDatum,
      ort: overrides.ort ?? submission.ort,
      veranstalter: overrides.veranstalter ?? submission.veranstalter,
      ...overrides,
    };
    const publishedStatus = resolveApprovedSubmissionStatus(mergedEventInput);

    const normalized = normalizeAdminEventInput({
      ...mergedEventInput,
      status: publishedStatus,
    });

    if (!normalized.ok) {
      return jsonResponse({ ok: false, error: normalized.error }, 400, corsHeaders);
    }

    const { sql, params } = buildUpsertEventQuery(normalized.row);
    const existingEvent = await loadExistingEvent(db, normalized.row.id);
    const changeRec = buildChangeRecord(existingEvent, normalized.row as unknown as Record<string, unknown>, {
      runId: null,
      source: 'submission',
    });
    await runWithChangeLog(db, db.prepare(sql).bind(...params), changeRec);

    await db
      .prepare(
        "UPDATE submissions SET status = 'approved', reviewed_at = ?, reviewed_by = ?, review_note = ?, published_event_id = ? WHERE id = ?;",
      )
      .bind(nowIso, auth.identity.email, reviewNote, normalized.row.id, id)
      .run();

    await db.prepare('DELETE FROM submission_flyers WHERE submission_id = ?;').bind(id).run();

    const brandMeta = resolveBrandMailMeta(sourceBrand);
    const slug = buildEventSlug({
      id: normalized.row.id,
      datum: normalized.row.datum,
      titel: normalized.row.titel,
      region: normalized.row.region,
      regionLabel: normalized.row.region_label,
      kategorie: normalized.row.kategorie as 'party' | 'kurs' | 'workshop' | 'festival' | 'sonstiges',
    });
    const eventUrl = `${brandMeta.baseUrl}/events/${slug}/`;

    let submitterNotified = false;
    if (canNotifySubmitter) {
      const mail = buildSubmissionDecisionEmail({
        decision: 'approved',
        titel: normalized.row.titel,
        eventUrl,
        reviewNote,
        sourceBrand,
      });
      submitterNotified = await sendResendEmail({
        apiKey: resendApiKey,
        from: mail.from,
        to: submitterEmail,
        subject: mail.subject,
        text: mail.text,
        replyTo: notifyReplyTo,
      });
    }

    return jsonResponse(
      {
        ok: true,
        id,
        status: 'approved',
        publishedEventId: normalized.row.id,
        publishedStatus,
        eventUrl,
        submitterNotified,
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler bei Freigabe in D1.' },
      500,
      corsHeaders,
    );
  }
}
