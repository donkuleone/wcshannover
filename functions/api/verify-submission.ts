/**
 * POST /api/verify-submission  { token }
 * Öffentlich (token-geschützt): Bestätigt per Mail-Link (Double-Opt-in) eine Meldung eines Community Heroes.
 * Sind alle Prüfungen erfüllt (Hero, kein Phishing-Verdacht, kein Duplikat, Tageslimit), wird das Event
 * sofort veröffentlicht; andernfalls bleibt die Meldung in der normalen Admin-Prüfung.
 * Antwort: { ok: true, state: "published" | "review", eventUrl? }
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import { parseSubmissionRow } from '../../src/lib/d1Admin.ts';
import { DEFAULT_NOTIFY_FROM, resolveAdminBaseUrl, sendResendEmail } from '../../src/lib/d1Notify.ts';
import { hashEditToken, isPlausibleEditToken } from '../../src/lib/editTokens.ts';
import { normalizeEmailForTrust } from '../../src/lib/editTrust.ts';
import { HERO_PUBLISH_REVIEWER, evaluateAutoPublish } from '../../src/lib/heroPublish.ts';
import { loadTrustDecision } from './_editApply.ts';
import {
  countHeroPublishedLast24h,
  ensureEmailVerificationsTable,
  findDuplicateEvent,
  heroNewEventsLimit,
} from './_heroPublish.ts';
import { approveSubmissionRecord } from './_publishSubmission.ts';
import { jsonResponse, missingDbResponse, type PagesFunctionContext } from './_types.ts';

const VERIFY_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: VERIFY_CORS(context.request.headers.get('Origin')) });
}

interface VerificationRow {
  token_hash: string;
  submission_id: string;
  email_normalized: string;
  expires_at: string;
  verified_at: string | null;
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = VERIFY_CORS(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const rawToken = String(body.token || '').trim();
  const invalid = () =>
    jsonResponse(
      { ok: false, error: 'Dieser Bestätigungs-Link ist ungültig oder abgelaufen.' },
      404,
      corsHeaders,
      'no-store',
    );
  if (!isPlausibleEditToken(rawToken)) return invalid();

  try {
    await ensureEmailVerificationsTable(db);
    const tokenHash = await hashEditToken(rawToken);
    const verification = await db
      .prepare('SELECT * FROM email_verifications WHERE token_hash = ? LIMIT 1;')
      .bind(tokenHash)
      .first<VerificationRow>();
    if (!verification) return invalid();
    const expiresMs = Date.parse(verification.expires_at);
    if (Number.isFinite(expiresMs) && expiresMs < Date.now()) return invalid();

    const row = await db
      .prepare('SELECT * FROM submissions WHERE id = ? LIMIT 1;')
      .bind(verification.submission_id)
      .first<Record<string, unknown>>();
    if (!row) return invalid();
    const submission = parseSubmissionRow(row);

    // Idempotenz: bereits veröffentlicht oder bereits bestätigt
    if (submission.status === 'approved') {
      return jsonResponse({ ok: true, state: 'published' }, 200, corsHeaders, 'no-store');
    }
    if (submission.status !== 'pending' || verification.verified_at) {
      return jsonResponse({ ok: true, state: 'review' }, 200, corsHeaders, 'no-store');
    }

    const nowIso = new Date().toISOString();
    await db
      .prepare('UPDATE email_verifications SET verified_at = ? WHERE token_hash = ?;')
      .bind(nowIso, tokenHash)
      .run();

    // Prüfungen zum Zeitpunkt der Bestätigung
    const email = String(submission.payload.submitterEmail || '').trim().toLowerCase();
    const decision = await loadTrustDecision(db, context.env, {
      email,
      eventWebsite: String(submission.payload.website || ''),
    });
    const risk = submission.payload.urlRisk as { level?: string } | undefined;
    const duplicate = await findDuplicateEvent(db, {
      datum: submission.datum,
      titel: submission.titel,
      ort: submission.ort,
    });
    const publishedLast24h = await countHeroPublishedLast24h(db, email);
    const verdict = evaluateAutoPublish({
      isHero: decision.hero,
      isBlocked: decision.blocked,
      suspicious: risk?.level === 'suspicious',
      duplicate: Boolean(duplicate),
      publishedLast24h,
      limit: heroNewEventsLimit(context.env),
    });
    if (!verdict.ok || normalizeEmailForTrust(email) !== verification.email_normalized) {
      return jsonResponse({ ok: true, state: 'review' }, 200, corsHeaders, 'no-store');
    }

    const result = await approveSubmissionRecord(db, context.env, {
      submission,
      reviewer: HERO_PUBLISH_REVIEWER,
      reviewNote: 'Automatisch veröffentlicht (Community Hero, E-Mail bestätigt)',
      payloadPatch: { autoPublished: true, autoPublishedAt: nowIso, trusted: true, trustReason: 'hero' },
    });
    if (!result.ok) {
      return jsonResponse({ ok: true, state: 'review' }, 200, corsHeaders, 'no-store');
    }

    // Info an den Admin (best-effort) – Revert im Admin-Tab „Live-Änderungen & Vertrauen“
    const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
    const notifyTo = String(context.env.NOTIFY_EMAIL_TO || '').trim();
    if (resendApiKey && notifyTo) {
      await sendResendEmail({
        apiKey: resendApiKey,
        from: String(context.env.NOTIFY_EMAIL_FROM || '').trim() || DEFAULT_NOTIFY_FROM,
        to: notifyTo,
        subject: `🦸 Neues Event direkt live (Community Hero): ${result.row.titel}`,
        text: [
          `Ein Community Hero hat ein neues Event per Mail-Bestätigung direkt veröffentlicht:`,
          '',
          `Titel: ${result.row.titel}`,
          `Datum: ${result.row.datum}`,
          `Ort: ${result.row.ort || '—'}`,
          `Melder:in: ${email}`,
          `Event: ${result.eventUrl}`,
          '',
          `Zurücknehmen (archivieren): ${resolveAdminBaseUrl(submission.payload.sourceBrand)}?tab=edits`,
        ].join('\n'),
      }).catch(() => false);
    }

    return jsonResponse({ ok: true, state: 'published', eventUrl: result.eventUrl }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler bei der Bestätigung.' },
      500,
      corsHeaders,
    );
  }
}
