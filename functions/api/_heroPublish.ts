/**
 * Phase 3 (Community Hero): neue Meldungen per Mail-Bestätigung direkt veröffentlichen.
 * - `prepareHeroConfirmation` (aus /api/submit): erkennt Heroes und versendet den Bestätigungs-Link
 * - Prüfungen & Token-Verwaltung für /api/verify-submission
 */
import {
  DEFAULT_HERO_NEW_EVENTS_PER_DAY,
  ENSURE_EMAIL_VERIFICATIONS_TABLE_SQL,
  VERIFY_TOKEN_TTL_HOURS,
  buildVerifySubmissionUrl,
  findLikelyDuplicate,
  HERO_PUBLISH_REVIEWER,
} from '../../src/lib/heroPublish.ts';
import { buildSubmissionVerifyEmail, resolveBrandMailMeta, resolveMailLocale, sendResendEmail } from '../../src/lib/d1Notify.ts';
import { hashEditToken } from '../../src/lib/editTokens.ts';

function generateOneTimeVerifyToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
import { normalizeEmailForTrust } from '../../src/lib/editTrust.ts';
import { loadTrustDecision, parsePositiveInt } from './_editApply.ts';
import { ensureSchemaOnce } from './_ensureSchema.ts';
import type { D1Database, D1Env } from './_types.ts';

export async function ensureEmailVerificationsTable(db: D1Database): Promise<void> {
  await ensureSchemaOnce(db, 'email_verifications', [ENSURE_EMAIL_VERIFICATIONS_TABLE_SQL]);
}

/** Legt einen einmaligen Bestätigungs-Token an und liefert den Klartext-Token (nur für die Mail). */
export async function createVerificationToken(
  db: D1Database,
  submissionId: string,
  email: string,
  now = new Date(),
): Promise<string> {
  await ensureEmailVerificationsTable(db);
  const raw = generateOneTimeVerifyToken();
  const hash = await hashEditToken(raw);
  const expires = new Date(now.getTime() + VERIFY_TOKEN_TTL_HOURS * 3_600_000).toISOString();
  await db
    .prepare(
      'INSERT INTO email_verifications (token_hash, submission_id, email_normalized, expires_at, created_at) VALUES (?, ?, ?, ?, ?);',
    )
    .bind(hash, submissionId, normalizeEmailForTrust(email), expires, now.toISOString())
    .run();
  return raw;
}

/**
 * Prüft nach dem Speichern einer neuen Meldung, ob die Person Community Hero ist; falls ja (und kein
 * Phishing-Verdacht), wird die Bestätigungs-Mail versendet. Gibt `true` zurück, wenn eine Mail rausging.
 */
export async function prepareHeroConfirmation(
  db: D1Database,
  env: D1Env,
  params: { id: string; titel: string; payload: Record<string, unknown> },
): Promise<boolean> {
  const resendApiKey = String(env.RESEND_API_KEY || '').trim();
  const email = String(params.payload.submitterEmail || '').trim().toLowerCase();
  if (!resendApiKey || !email) return false;
  const risk = params.payload.urlRisk as { level?: string } | undefined;
  if (risk?.level === 'suspicious') return false;

  const decision = await loadTrustDecision(db, env, {
    email,
    eventWebsite: String(params.payload.website || ''),
  });
  if (!decision.hero || decision.blocked) return false;

  const brandMeta = resolveBrandMailMeta(params.payload.sourceBrand);
  const locale = resolveMailLocale(params.payload.locale, params.payload.sourceBrand);
  const rawToken = await createVerificationToken(db, params.id, email);
  const mail = buildSubmissionVerifyEmail({
    titel: params.titel,
    verifyUrl: buildVerifySubmissionUrl(brandMeta.baseUrl, brandMeta.brand, locale, rawToken),
    sourceBrand: params.payload.sourceBrand,
    locale: params.payload.publicLocale ?? locale,
  });
  return sendResendEmail({
    apiKey: resendApiKey,
    from: mail.from,
    to: email,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    replyTo: String(env.NOTIFY_EMAIL_REPLY_TO || '').trim(),
  });
}

export async function countHeroPublishedLast24h(
  db: D1Database,
  email: string,
  now = new Date(),
): Promise<number> {
  const since = new Date(now.getTime() - 24 * 3_600_000).toISOString();
  const row = await db
    .prepare(
      "SELECT COUNT(*) AS c FROM submissions WHERE reviewed_by = ? AND reviewed_at > ? AND lower(json_extract(payload_json, '$.submitterEmail')) = ?;",
    )
    .bind(HERO_PUBLISH_REVIEWER, since, email.trim().toLowerCase())
    .first<{ c: number }>();
  return Number(row?.c ?? 0);
}

export function heroNewEventsLimit(env: D1Env): number {
  return parsePositiveInt(env.HERO_NEW_EVENTS_PER_DAY, DEFAULT_HERO_NEW_EVENTS_PER_DAY);
}

export async function findDuplicateEvent(
  db: D1Database,
  candidate: { datum: string; titel: string; ort: string },
): Promise<{ id: string; titel: string } | null> {
  if (!candidate.datum) return null;
  const rows = await db
    .prepare("SELECT id, titel, ort, datum FROM events WHERE datum = ? AND status IN ('aktiv', 'manuell');")
    .bind(candidate.datum)
    .all<{ id: string; titel: string; ort: string; datum: string }>();
  return findLikelyDuplicate(candidate, rows.results || []);
}
