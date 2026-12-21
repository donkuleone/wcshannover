/**
 * POST /api/pro-edit-request
 * Öffentlicher, datensparsamer Endpunkt für Korrektur- & Löschanträge im
 * Pro- & Trainer-Radar (`https://sugarpush.dance/pros/<slug>/`).
 *
 * - Speichert alle Anfragen in D1 (`pro_edit_requests`), sodass sie im Admin-Dashboard
 *   (`?tab=pros`) sichtbar sind (inkl. noch unbestätigter Löschanträge).
 * - Normale Korrekturen: Status `pending`, sofortige Admin-Info-Mail per Resend.
 * - Löschanträge (`category === 'remove'`): E-Mail Pflicht, Double-Opt-In per
 *   Bestätigungslink (`#confirm-removal=<token>`, nur SHA-256-Hash in D1, 48 h gültig).
 *   Status startet als `awaiting_confirmation`; die Admin-Mail geht erst nach Bestätigung raus.
 * - 3-Stufen-Rate-Limit (`_proEditRateLimit.ts`): Dedupe (E-Mail+Slug), E-Mail/Tag, IP/Tag, global/Tag.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import { DEFAULT_NOTIFY_FROM, sendResendEmail } from '../../src/lib/d1Notify.ts';
import {
  buildProEditAdminEmail,
  buildProEditRequestId,
  buildProRemovalConfirmEmail,
  buildProRemovalConfirmUrl,
  generateProConfirmToken,
  getProEditRateLimitConfig,
  hashProConfirmToken,
  isValidProEditCategory,
  normalizeProEditEmail,
} from '../../src/lib/proEditRequests.ts';
import { consumeProEditQuota, ensureProEditTables } from './_proEditRateLimit.ts';
import { jsonResponse, type PagesFunctionContext } from './_types.ts';

const MAX_BODY_BYTES = 16_000;

const CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: CORS(context.request.headers.get('Origin')) });
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const origin = context.request.headers.get('Origin');
  const corsHeaders = CORS(origin);

  const rawText = await context.request.text();
  if (new TextEncoder().encode(rawText).length > MAX_BODY_BYTES) {
    return jsonResponse(
      { ok: false, error: 'Die Eingabe ist zu lang. Bitte kürze deine Nachricht.' },
      413,
      corsHeaders,
    );
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültige Anfrage.' }, 400, corsHeaders);
  }

  // Unsichtbarer Honeypot gegen Spam-Bots: stilles OK zurückgeben, keine Mail/DB-Zeile senden.
  if (String(body.hp ?? '').trim().length > 0) {
    return jsonResponse({ ok: true, delivered: true }, 200, corsHeaders);
  }

  const proSlug = String(body.proSlug ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '');
  const proName = String(body.proName ?? '').trim().slice(0, 120);
  const rawCategory = String(body.category ?? 'other').trim();
  const category = isValidProEditCategory(rawCategory) ? rawCategory : 'other';
  const isRemoval = category === 'remove';
  const message = String(body.message ?? '').trim();
  const sourceUrl = String(body.sourceUrl ?? '').trim();
  const email = String(body.email ?? '').trim();
  const emailNormalized = normalizeProEditEmail(email);
  const locale: 'de' | 'en' = String(body.locale ?? 'de').trim().toLowerCase() === 'en' ? 'en' : 'de';

  if (!proSlug || !proName) {
    return jsonResponse(
      {
        ok: false,
        error:
          locale === 'en'
            ? 'Missing pro profile identifier.'
            : 'Pro-Profil fehlt in der Anfrage.',
      },
      400,
      corsHeaders,
    );
  }

  if (message.length < 8) {
    return jsonResponse(
      {
        ok: false,
        error:
          locale === 'en'
            ? 'Please enter at least 8 characters.'
            : 'Bitte gib mindestens 8 Zeichen als Hinweis ein.',
      },
      400,
      corsHeaders,
    );
  }

  if (message.length > 1500) {
    return jsonResponse(
      {
        ok: false,
        error:
          locale === 'en'
            ? 'Message is too long (max 1500 characters).'
            : 'Die Nachricht ist zu lang (max. 1500 Zeichen).',
      },
      400,
      corsHeaders,
    );
  }

  if (sourceUrl && !/^https?:\/\/.+/i.test(sourceUrl)) {
    return jsonResponse(
      {
        ok: false,
        error:
          locale === 'en'
            ? 'Source URL must start with http:// or https://.'
            : 'Die Quellen-URL muss mit http:// oder https:// beginnen.',
      },
      400,
      corsHeaders,
    );
  }

  if (isRemoval && !email) {
    return jsonResponse(
      {
        ok: false,
        error:
          locale === 'en'
            ? 'Please enter your email address so we can send a confirmation link.'
            : 'Bitte gib deine E-Mail-Adresse an, damit wir dir einen Bestätigungslink schicken können.',
      },
      400,
      corsHeaders,
    );
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse(
      {
        ok: false,
        error:
          locale === 'en'
            ? 'Please enter a valid email address or leave it empty.'
            : 'Bitte gib eine gültige E-Mail-Adresse an oder lasse das Feld leer.',
      },
      400,
      corsHeaders,
    );
  }

  const db = context.env.DB;
  const limitConfig = getProEditRateLimitConfig(context.env);
  const nowIso = new Date().toISOString();

  // Deduplizierung bei Löschanträgen: offener awaiting_confirmation-Antrag für (email, proSlug) → neutral OK, keine zweite Mail
  if (isRemoval && db) {
    await ensureProEditTables(db);
    const existing = await db
      .prepare(
        `SELECT id FROM pro_edit_requests
         WHERE pro_slug = ? AND LOWER(email) = ? AND status = 'awaiting_confirmation'
           AND (token_expires_at IS NULL OR token_expires_at > ?)
         LIMIT 1;`,
      )
      .bind(proSlug, emailNormalized, nowIso)
      .first<{ id?: string }>();
    if (existing?.id) {
      return jsonResponse(
        {
          ok: true,
          delivered: true,
          needsConfirmation: true,
          deduped: true,
        },
        200,
        corsHeaders,
      );
    }
  }

  const quota = await consumeProEditQuota(db, context.request, context.env, isRemoval ? emailNormalized : undefined);
  if (!quota.ok) {
    const errorMsg =
      quota.reason === 'email_limit'
        ? locale === 'en'
          ? 'Too many confirmation emails sent to this address today. Please try again tomorrow.'
          : 'Heute wurden bereits zu viele Bestätigungsmails an diese Adresse gesendet. Bitte versuche es morgen erneut.'
        : locale === 'en'
          ? 'Too many requests today. Please try again tomorrow.'
          : 'Zu viele Anfragen heute. Bitte versuche es morgen erneut.';
    return jsonResponse({ ok: false, error: errorMsg, reason: quota.reason }, 429, corsHeaders);
  }

  const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
  const notifyTo = String(context.env.NOTIFY_EMAIL_TO || '').trim();
  const notifyFrom = String(context.env.NOTIFY_EMAIL_FROM || '').trim() || DEFAULT_NOTIFY_FROM;

  if (!resendApiKey || (!isRemoval && !notifyTo)) {
    return jsonResponse(
      {
        ok: false,
        error:
          locale === 'en'
            ? 'Email delivery is currently unavailable. Please try again later.'
            : 'Der E-Mail-Versand ist aktuell nicht verfügbar. Bitte später erneut versuchen.',
      },
      503,
      corsHeaders,
    );
  }

  const id = buildProEditRequestId();
  const token = isRemoval ? generateProConfirmToken() : '';
  const tokenHash = isRemoval ? await hashProConfirmToken(token) : null;
  const expiresAt = isRemoval
    ? new Date(Date.now() + limitConfig.tokenTtlHours * 60 * 60 * 1000).toISOString()
    : null;
  const status = isRemoval ? 'awaiting_confirmation' : 'pending';

  if (db) {
    await ensureProEditTables(db);
    await db
      .prepare(
        `INSERT INTO pro_edit_requests
         (id, pro_slug, pro_name, category, message, source_url, email, locale, status, confirm_token_hash, token_expires_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      )
      .bind(
        id,
        proSlug,
        proName,
        category,
        message,
        sourceUrl,
        email,
        locale,
        status,
        tokenHash,
        expiresAt,
        nowIso,
        nowIso,
      )
      .run();
  }

  try {
    if (isRemoval) {
      const publicOrigin =
        origin && /^https?:\/\/(sugarpush\.dance|www\.sugarpush\.dance|wcs-hannover\.de|www\.wcs-hannover\.de|localhost|127\.0\.0\.1)/i.test(origin)
          ? origin
          : 'https://sugarpush.dance';
      const confirmUrl = buildProRemovalConfirmUrl(proSlug, token, locale, publicOrigin);
      const mail = buildProRemovalConfirmEmail({
        proName,
        confirmUrl,
        locale,
        ttlHours: limitConfig.tokenTtlHours,
      });
      const sent = await sendResendEmail({
        apiKey: resendApiKey,
        from: notifyFrom,
        to: email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
      if (!sent) {
        if (db) {
          await db.prepare('DELETE FROM pro_edit_requests WHERE id = ?;').bind(id).run().catch(() => {});
        }
        return jsonResponse(
          {
            ok: false,
            error:
              locale === 'en'
                ? 'Could not send confirmation email right now. Please try again later.'
                : 'Die Bestätigungs-E-Mail konnte gerade nicht versendet werden. Bitte später erneut versuchen.',
          },
          502,
          corsHeaders,
        );
      }
      return jsonResponse({ ok: true, delivered: true, needsConfirmation: true, id }, 200, corsHeaders);
    }

    const adminMail = buildProEditAdminEmail({
      id,
      proSlug,
      proName,
      category,
      message,
      sourceUrl,
      email,
    });
    const sent = await sendResendEmail({
      apiKey: resendApiKey,
      from: notifyFrom,
      to: notifyTo,
      subject: adminMail.subject,
      text: adminMail.text,
      html: adminMail.html,
      replyTo: email || undefined,
    });
    if (!sent) {
      return jsonResponse(
        {
          ok: false,
          error:
            locale === 'en'
              ? 'Could not send your suggestion right now. Please try again later.'
              : 'Dein Hinweis konnte gerade nicht versendet werden. Bitte später erneut versuchen.',
        },
        502,
        corsHeaders,
      );
    }
    return jsonResponse({ ok: true, delivered: true, needsConfirmation: false, id }, 200, corsHeaders);
  } catch {
    return jsonResponse(
      {
        ok: false,
        error:
          locale === 'en'
            ? 'Could not send your request right now. Please try again later.'
            : 'Deine Anfrage konnte gerade nicht versendet werden. Bitte später erneut versuchen.',
      },
      502,
      corsHeaders,
    );
  }
}
