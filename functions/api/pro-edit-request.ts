/**
 * POST /api/pro-edit-request
 * Öffentlicher, datensparsamer Endpunkt für Korrektur- & Änderungsvorschläge zu
 * kuratierten Pro-Profilen (`https://sugarpush.dance/pros/<slug>/`).
 *
 * - Keine D1-Migration nötig: sendet direkt eine strukturierte Info-Mail per Resend
 *   an das geheime Secret `NOTIFY_EMAIL_TO` (keine E-Mail-Exposition im Frontend/HTML).
 * - Enthält ein unsichtbares Honeypot-Feld gegen Spam-Bots.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import { DEFAULT_NOTIFY_FROM, sendResendEmail } from '../../src/lib/d1Notify.ts';
import { jsonResponse, type PagesFunctionContext } from './_types.ts';

const MAX_BODY_BYTES = 16_000;

const ALLOWED_CATEGORIES = new Set(['division', 'bio', 'homeBase', 'source', 'other']);

const CATEGORY_LABELS_DE: Record<string, string> = {
  division: 'WSDC-Division',
  bio: 'Bio / Tagline / Fokus',
  homeBase: 'Heimatbasis / Tanzschule',
  source: 'Quelle / Link',
  other: 'Sonstiges',
};

const CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: CORS(context.request.headers.get('Origin')) });
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = CORS(context.request.headers.get('Origin'));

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

  // Unsichtbarer Honeypot gegen Spam-Bots: stilles OK zurückgeben, keine Mail senden.
  if (String(body.hp ?? '').trim().length > 0) {
    return jsonResponse({ ok: true, delivered: true }, 200, corsHeaders);
  }

  const proSlug = String(body.proSlug ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '');
  const proName = String(body.proName ?? '').trim().slice(0, 120);
  const rawCategory = String(body.category ?? 'other').trim();
  const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'other';
  const message = String(body.message ?? '').trim();
  const sourceUrl = String(body.sourceUrl ?? '').trim();
  const email = String(body.email ?? '').trim();
  const locale = String(body.locale ?? 'de').trim().toLowerCase() === 'en' ? 'en' : 'de';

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

  const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
  const notifyTo = String(context.env.NOTIFY_EMAIL_TO || '').trim();
  const notifyFrom = String(context.env.NOTIFY_EMAIL_FROM || '').trim() || DEFAULT_NOTIFY_FROM;

  if (!resendApiKey || !notifyTo) {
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

  const categoryLabel = CATEGORY_LABELS_DE[category] || 'Sonstiges';
  const profileUrl = `https://sugarpush.dance/de/pros/${encodeURIComponent(proSlug)}/`;
  const subject = `[Pro-Radar] Korrekturvorschlag: ${proName} (${categoryLabel})`;

  const lines = [
    `Neuer Korrekturvorschlag im Pro- & Trainer-Radar`,
    ``,
    `Pro: ${proName} (${proSlug})`,
    `Profil: ${profileUrl}`,
    `Kategorie: ${categoryLabel}`,
    sourceUrl ? `Quelle: ${sourceUrl}` : null,
    email ? `Rückmelde-E-Mail: ${email}` : null,
    ``,
    `Nachricht:`,
    message,
    ``,
    `Datei zum Anpassen: public/data/pro-profiles.json`,
  ].filter((l) => l !== null);

  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;line-height:1.5;color:#161E31;">
      <h2 style="margin:0 0 12px;">Pro-Radar: Korrekturvorschlag</h2>
      <p style="margin:0 0 8px;"><strong>Pro:</strong> ${escapeHtml(proName)} (<code>${escapeHtml(proSlug)}</code>)</p>
      <p style="margin:0 0 8px;"><strong>Profil:</strong> <a href="${escapeHtml(profileUrl)}">${escapeHtml(profileUrl)}</a></p>
      <p style="margin:0 0 8px;"><strong>Kategorie:</strong> ${escapeHtml(categoryLabel)}</p>
      ${sourceUrl ? `<p style="margin:0 0 8px;"><strong>Quelle:</strong> <a href="${escapeHtml(sourceUrl)}">${escapeHtml(sourceUrl)}</a></p>` : ''}
      ${email ? `<p style="margin:0 0 8px;"><strong>Rückmeldung an:</strong> ${escapeHtml(email)}</p>` : ''}
      <hr style="border:none;border-top:1px solid #d8e1f0;margin:16px 0;" />
      <p style="white-space:pre-line;margin:0 0 16px;">${escapeHtml(message)}</p>
      <p style="font-size:12px;color:#4c5c79;margin:0;">Pflege-Datei: <code>public/data/pro-profiles.json</code></p>
    </div>
  `;

  try {
    const sent = await sendResendEmail({
      apiKey: resendApiKey,
      from: notifyFrom,
      to: notifyTo,
      subject,
      text: lines.join('\n'),
      html,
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
    return jsonResponse({ ok: true, delivered: true }, 200, corsHeaders);
  } catch {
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
}
