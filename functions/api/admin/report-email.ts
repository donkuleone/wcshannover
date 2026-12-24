/**
 * POST /api/admin/report-email  { subject, text, html? }
 * Versendet automatische Berichte (Sync-Bericht, Wochen-Statistik) per Resend an NOTIFY_EMAIL_TO.
 * Geschützt über Bearer-Token (ADMIN_API_TOKEN) bzw. Cloudflare Access.
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { DEFAULT_NOTIFY_FROM, sendResendEmail } from '../../../src/lib/d1Notify.ts';
import {
  jsonResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown> = {};
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const subject = String(body.subject ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
  const text = String(body.text ?? '').trim().slice(0, 20_000);
  const html = String(body.html ?? '').trim().slice(0, 100_000);
  if (!subject || !text) {
    return jsonResponse({ ok: false, error: 'Felder "subject" und "text" sind erforderlich.' }, 400, corsHeaders);
  }

  const apiKey = String(context.env.RESEND_API_KEY || '').trim();
  const to = String(context.env.NOTIFY_EMAIL_TO || '').trim();
  const from = String(context.env.NOTIFY_EMAIL_FROM || '').trim() || DEFAULT_NOTIFY_FROM;
  if (!apiKey || !to) {
    return jsonResponse(
      { ok: false, error: 'E-Mail-Versand ist nicht konfiguriert (RESEND_API_KEY / NOTIFY_EMAIL_TO).' },
      503,
      corsHeaders,
    );
  }

  const sent = await sendResendEmail({
    apiKey,
    from,
    to,
    subject,
    text,
    ...(html ? { html } : {}),
  });
  if (!sent) {
    return jsonResponse({ ok: false, error: 'Resend hat den Versand abgelehnt.' }, 502, corsHeaders);
  }
  return jsonResponse({ ok: true, emailed: true }, 200, corsHeaders, 'no-store');
}
