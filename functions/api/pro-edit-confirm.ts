/**
 * POST /api/pro-edit-confirm
 * Bestätigt einen per Double-Opt-In angeforderten Löschantrag im Pro- & Trainer-Radar.
 * Token wird über `token` im Body (oder `X-Confirm-Token`) übergeben und ausschließlich
 * als SHA-256-Hash mit `pro_edit_requests.confirm_token_hash` abgeglichen.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import { DEFAULT_NOTIFY_FROM, sendResendEmail } from '../../src/lib/d1Notify.ts';
import {
  buildProEditAdminEmail,
  hashProConfirmToken,
} from '../../src/lib/proEditRequests.ts';
import { ensureProEditTables } from './_proEditRateLimit.ts';
import { jsonResponse, missingDbResponse, type PagesFunctionContext } from './_types.ts';

const CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Confirm-Token',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: CORS(context.request.headers.get('Origin')) });
}

interface ProRequestConfirmRow {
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
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = CORS(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: Record<string, unknown> = {};
  try {
    const text = await context.request.text();
    if (text.trim()) body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültige Anfrage.' }, 400, corsHeaders);
  }

  const rawToken = String(context.request.headers.get('X-Confirm-Token') || body.token || '').trim();
  const locale = String(body.locale || 'de').trim().toLowerCase() === 'en' ? 'en' : 'de';

  if (!rawToken || rawToken.length < 16) {
    return jsonResponse(
      {
        ok: false,
        error: locale === 'en' ? 'Invalid confirmation link.' : 'Ungültiger Bestätigungslink.',
      },
      400,
      corsHeaders,
    );
  }

  await ensureProEditTables(db);
  const tokenHash = await hashProConfirmToken(rawToken);
  const row = await db
    .prepare(
      `SELECT id, pro_slug, pro_name, category, message, source_url, email, locale, status, token_expires_at
       FROM pro_edit_requests
       WHERE confirm_token_hash = ?
       LIMIT 1;`,
    )
    .bind(tokenHash)
    .first<ProRequestConfirmRow>();

  if (!row) {
    return jsonResponse(
      {
        ok: false,
        error:
          locale === 'en'
            ? 'This confirmation link is invalid or was already used.'
            : 'Dieser Bestätigungslink ist ungültig oder wurde bereits verwendet.',
      },
      404,
      corsHeaders,
    );
  }

  if (row.status !== 'awaiting_confirmation') {
    return jsonResponse(
      { ok: true, alreadyConfirmed: true, proName: row.pro_name },
      200,
      corsHeaders,
    );
  }

  const nowIso = new Date().toISOString();
  if (row.token_expires_at && row.token_expires_at < nowIso) {
    return jsonResponse(
      {
        ok: false,
        error:
          locale === 'en'
            ? 'This confirmation link has expired. Please submit a new request.'
            : 'Dieser Bestätigungslink ist abgelaufen. Bitte stelle den Antrag erneut.',
      },
      410,
      corsHeaders,
    );
  }

  await db
    .prepare(
      `UPDATE pro_edit_requests
       SET status = 'pending',
           confirmed_at = ?,
           confirm_token_hash = NULL,
           updated_at = ?
       WHERE id = ?;`,
    )
    .bind(nowIso, nowIso, row.id)
    .run();

  const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
  const notifyTo = String(context.env.NOTIFY_EMAIL_TO || '').trim();
  const notifyFrom = String(context.env.NOTIFY_EMAIL_FROM || '').trim() || DEFAULT_NOTIFY_FROM;

  let notified = false;
  if (resendApiKey && notifyTo) {
    const mail = buildProEditAdminEmail({
      id: row.id,
      proSlug: row.pro_slug,
      proName: row.pro_name,
      category: 'remove',
      message: row.message,
      sourceUrl: row.source_url,
      email: row.email,
      confirmedAt: nowIso,
    });
    notified = await sendResendEmail({
      apiKey: resendApiKey,
      from: notifyFrom,
      to: notifyTo,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      replyTo: row.email || undefined,
    }).catch(() => false);
  }

  return jsonResponse(
    {
      ok: true,
      confirmed: true,
      notified,
      proSlug: row.pro_slug,
      proName: row.pro_name,
    },
    200,
    corsHeaders,
  );
}
