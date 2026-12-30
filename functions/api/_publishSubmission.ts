/**
 * Gemeinsame Freigabe-Logik für Event-Meldungen (Admin-Freigabe & automatische Veröffentlichung
 * durch Community Heroes nach Mail-Bestätigung): Meldung normalisieren, in `events` übernehmen,
 * Magic-Edit-Link erzeugen und Rückmelde-Mail an Melder:innen senden.
 */
import { buildUpsertEventQuery, type D1EventRow } from '../../src/lib/d1.ts';
import {
  normalizeAdminEventInput,
  resolveApprovedSubmissionStatus,
  resolveStableEventSlugForUpsert,
  type SubmissionRecord,
} from '../../src/lib/d1Admin.ts';
import {
  buildSubmissionDecisionEmail,
  resolveBrandMailMeta,
  sendResendEmail,
} from '../../src/lib/d1Notify.ts';
import { isValidEmailAddress } from '../../src/lib/d1Submit.ts';
import { normalizeQuickAction } from '../../src/lib/editTokens.ts';
import { buildEventSlug } from '../../src/lib/seo.ts';
import { issueEventEditToken, resolveActiveEventEditLinks } from './_editTokens.ts';
import { markHeroIfAuthorIsHero } from './_heroFlag.ts';
import { buildChangeRecord, loadExistingEvent, runWithChangeLog } from './_runLog.ts';
import type { D1Database, D1Env } from './_types.ts';

export interface ApproveParams {
  submission: SubmissionRecord;
  /** E-Mail des Admins oder `auto:hero-publish`. */
  reviewer: string;
  reviewNote?: string;
  overrides?: Record<string, unknown>;
  /** Zusätzliche Payload-Felder, die beim Veröffentlichen mitgespeichert werden (z. B. `autoPublished`). */
  payloadPatch?: Record<string, unknown>;
}

export type ApproveResult =
  | {
      ok: true;
      row: D1EventRow;
      publishedStatus: string;
      eventUrl: string;
      editUrl: string;
      editTokenCreated: boolean;
      submitterNotified: boolean;
    }
  | { ok: false; error: string };

export async function approveSubmissionRecord(
  db: D1Database,
  env: D1Env,
  params: ApproveParams,
): Promise<ApproveResult> {
  const { submission, reviewer } = params;
  const reviewNote = String(params.reviewNote || '').trim();
  const overrides = params.overrides ?? {};
  const id = submission.id;
  const resendApiKey = String(env.RESEND_API_KEY || '').trim();
  const notifyReplyTo = String(env.NOTIFY_EMAIL_REPLY_TO || '').trim();
  const submitterEmail = String(submission.payload?.submitterEmail || '').trim().toLowerCase();
  const canNotifySubmitter = Boolean(resendApiKey && submitterEmail && isValidEmailAddress(submitterEmail));
  const sourceBrand = submission.payload?.sourceBrand;
  const nowIso = new Date().toISOString();

  const isEditSubmission = submission.payload?.isEdit === true;
  const targetPublishedEventId = String(submission.payload?.publishedEventId || '').trim();
  const quickAction = normalizeQuickAction(submission.payload?.quickAction);

  let existingEventBase: Record<string, unknown> = {};
  if (isEditSubmission && targetPublishedEventId) {
    const existingEventRow = await db
      .prepare('SELECT * FROM events WHERE id = ? LIMIT 1;')
      .bind(targetPublishedEventId)
      .first<Record<string, unknown>>();
    if (existingEventRow) {
      existingEventBase = {
        ...existingEventRow,
        endDatum: existingEventRow.end_datum ?? existingEventRow.endDatum,
        regionLabel: existingEventRow.region_label ?? existingEventRow.regionLabel,
        hinzugefuegtAm: existingEventRow.hinzugefuegt_am ?? existingEventRow.hinzugefuegtAm,
      };
    }
  }

  const mergedEventInput: Record<string, unknown> = {
    ...existingEventBase,
    ...submission.payload,
    ...(isEditSubmission && targetPublishedEventId ? { id: targetPublishedEventId } : {}),
    titel: overrides.titel ?? submission.titel,
    datum: overrides.datum ?? submission.datum,
    endDatum: overrides.endDatum ?? submission.endDatum,
    ort: overrides.ort ?? submission.ort,
    veranstalter: overrides.veranstalter ?? submission.veranstalter,
    ...overrides,
  };
  const publishedStatus =
    isEditSubmission && quickAction === 'delete_request'
      ? 'archiv'
      : isEditSubmission && typeof existingEventBase.status === 'string' && existingEventBase.status
        ? String(existingEventBase.status)
        : resolveApprovedSubmissionStatus(mergedEventInput);

  const normalized = normalizeAdminEventInput({
    ...mergedEventInput,
    status: publishedStatus,
  });
  if (!normalized.ok) return { ok: false, error: normalized.error };

  const existingEvent = await loadExistingEvent(db, normalized.row.id);
  const slugResolution = resolveStableEventSlugForUpsert(existingEvent, normalized.row, '');
  normalized.row.slug = slugResolution.slug;
  const { sql, params: sqlParams } = buildUpsertEventQuery(normalized.row);
  const changeRec = buildChangeRecord(existingEvent, normalized.row as unknown as Record<string, unknown>, {
    runId: null,
    source: 'submission',
  });
  await runWithChangeLog(db, db.prepare(sql).bind(...sqlParams), changeRec);

  const patchedPayload = params.payloadPatch
    ? JSON.stringify({ ...submission.payload, ...params.payloadPatch })
    : null;
  await db
    .prepare(
      patchedPayload
        ? "UPDATE submissions SET status = 'approved', reviewed_at = ?, reviewed_by = ?, review_note = ?, published_event_id = ?, payload_json = ? WHERE id = ?;"
        : "UPDATE submissions SET status = 'approved', reviewed_at = ?, reviewed_by = ?, review_note = ?, published_event_id = ? WHERE id = ?;",
    )
    .bind(
      ...(patchedPayload
        ? [nowIso, reviewer, reviewNote, normalized.row.id, patchedPayload, id]
        : [nowIso, reviewer, reviewNote, normalized.row.id, id]),
    )
    .run();

  await db.prepare('DELETE FROM submission_flyers WHERE submission_id = ?;').bind(id).run();

  // Hero-Badge: neue Events von Community Heroes markieren (fehlertolerant, siehe _heroFlag.ts)
  if (!isEditSubmission && submitterEmail) await markHeroIfAuthorIsHero(db, normalized.row.id, submitterEmail);

  const brandMeta = resolveBrandMailMeta(sourceBrand);
  const slug = buildEventSlug({
    id: normalized.row.id,
    datum: normalized.row.datum,
    titel: normalized.row.titel,
    region: normalized.row.region,
    regionLabel: normalized.row.region_label,
    kategorie: normalized.row.kategorie as 'party' | 'kurs' | 'workshop' | 'festival' | 'sonstiges',
    slug: normalized.row.slug,
  });
  const eventUrl = `${brandMeta.baseUrl}/events/${slug}/`;

  // Magic-Edit-Link deterministisch ableiten: bei Erst-Freigabe neu ausstellen,
  // bei freigegebenen Änderungen bestehenden aktiven Link wiederverwenden.
  let editUrl = '';
  let editActionLinks = null;
  let editTokenCreated = false;
  if (canNotifySubmitter) {
    if (!isEditSubmission) {
      const issued = await issueEventEditToken(db, env, {
        eventId: normalized.row.id,
        submissionId: id,
        sourceBrand: brandMeta.brand,
        datum: normalized.row.datum,
        endDatum: normalized.row.end_datum,
        wiederholung: normalized.row.wiederholung,
        nowIso,
      });
      if (issued) {
        editUrl = issued.links.editUrl;
        editActionLinks = issued.links;
        editTokenCreated = true;
      }
    } else {
      const active = await resolveActiveEventEditLinks(db, env, {
        eventId: normalized.row.id,
        sourceBrand: brandMeta.brand,
      });
      if (active) {
        editUrl = active.links.editUrl;
        editActionLinks = active.links;
      }
    }
  }

  let submitterNotified = false;
  if (canNotifySubmitter) {
    const mail = buildSubmissionDecisionEmail({
      decision: 'approved',
      titel: normalized.row.titel,
      eventUrl,
      editUrl: editUrl || undefined,
      editActionLinks,
      reviewNote,
      sourceBrand,
      locale: submission.payload?.locale,
    });
    submitterNotified = await sendResendEmail({
      apiKey: resendApiKey,
      from: mail.from,
      to: submitterEmail,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      replyTo: notifyReplyTo,
    });
  }

  return {
    ok: true,
    row: normalized.row,
    publishedStatus,
    eventUrl,
    editUrl,
    editTokenCreated,
    submitterNotified,
  };
}
