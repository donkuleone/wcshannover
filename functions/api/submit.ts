/**
 * POST /api/submit
 * Öffentlicher Formular-Endpunkt für Cloudflare D1 (Phase 4):
 * - Event-Meldungen (ohne action / action="event_submit") → Tabelle `submissions` (status='pending')
 * - WhatsApp-Beitritt (action="whatsapp_join") → Tabelle `whatsapp_requests` (status='offen')
 *
 * Hinweis: Kein stiller Fallback bei Fehlern – liefert bei Problemen klare HTTP-Fehlercodes.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import {
  DEFAULT_NOTIFY_FROM,
  buildContactMessageEmail,
  buildEventSubmissionEmail,
  buildWhatsappRequestEmail,
  sendResendEmail,
} from '../../src/lib/d1Notify.ts';
import {
  validateContactMessagePayload,
  validateEventSubmissionPayload,
  validateWhatsappRequestPayload,
} from '../../src/lib/d1Submit.ts';
import { analyzePayloadUrls, formatRiskSummary } from '../../src/lib/urlRisk.ts';
import { prepareHeroConfirmation } from './_heroPublish.ts';
import {
  jsonResponse,
  missingDbResponse,
  type PagesFunctionContext,
} from './_types.ts';

const MAX_BODY_BYTES = 1_100_000;

const ENSURE_FLYERS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS submission_flyers (
  submission_id TEXT PRIMARY KEY,
  mime_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);`;

const SUBMIT_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: SUBMIT_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = SUBMIT_CORS(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const rawText = await context.request.text();
  if (new TextEncoder().encode(rawText).length > MAX_BODY_BYTES) {
    return jsonResponse(
      { ok: false, error: 'Die Eingabe ist insgesamt zu lang. Bitte kürze deine Angaben.' },
      413,
      corsHeaders,
    );
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const action = String(body.action ?? '').trim();
  const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
  const notifyTo = String(context.env.NOTIFY_EMAIL_TO || '').trim();
  const notifyFrom = String(context.env.NOTIFY_EMAIL_FROM || '').trim() || DEFAULT_NOTIFY_FROM;

  try {
    if (action === 'whatsapp_join') {
      const validated = validateWhatsappRequestPayload(body);
      if (!validated.ok) {
        return jsonResponse({ ok: false, error: validated.error }, 400, corsHeaders);
      }
      const { id, name, phone, clubLevel, note } = validated.data;
      await db
        .prepare(
          "INSERT INTO whatsapp_requests (id, status, name, phone, club_level, note) VALUES (?, 'offen', ?, ?, ?, ?);",
        )
        .bind(id, name, phone, clubLevel, note)
        .run();

      let notified = false;
      if (resendApiKey && notifyTo) {
        const mail = buildWhatsappRequestEmail(validated.data);
        notified = await sendResendEmail({
          apiKey: resendApiKey,
          from: notifyFrom,
          to: notifyTo,
          subject: mail.subject,
          text: mail.text,
        });
      }

      return jsonResponse(
        { ok: true, id, target: 'whatsapp_requests', notified },
        201,
        corsHeaders,
        'no-store',
      );
    }

    if (action === 'contact_message') {
      const validated = validateContactMessagePayload(body, {
        origin: context.request.headers.get('Origin'),
      });
      if (!validated.ok) {
        return jsonResponse({ ok: false, error: validated.error }, 400, corsHeaders);
      }
      if (!resendApiKey || !notifyTo) {
        return jsonResponse(
          {
            ok: false,
            error:
              'E-Mail-Versand ist aktuell nicht konfiguriert (RESEND_API_KEY / NOTIFY_EMAIL_TO).',
          },
          503,
          corsHeaders,
        );
      }

      const mail = buildContactMessageEmail(validated.data);
      const sent = await sendResendEmail({
        apiKey: resendApiKey,
        from: mail.from || notifyFrom,
        to: notifyTo,
        replyTo: mail.replyTo,
        subject: mail.subject,
        text: mail.text,
      });

      if (!sent) {
        return jsonResponse(
          {
            ok: false,
            error: 'Die Kontaktanfrage konnte gerade nicht versendet werden. Bitte versuche es später erneut.',
          },
          502,
          corsHeaders,
        );
      }

      return jsonResponse(
        { ok: true, target: 'contact_message', notified: true },
        200,
        corsHeaders,
        'no-store',
      );
    }

    if (action === '' || action === 'event_submit') {
      const validated = validateEventSubmissionPayload(body, {
        origin: context.request.headers.get('Origin'),
      });
      if (!validated.ok) {
        return jsonResponse({ ok: false, error: validated.error }, 400, corsHeaders);
      }
      const { id, titel, datum, endDatum, ort, veranstalter, flyer } = validated.data;
      // Phishing-Heuristik (offline): Verdacht wird im Admin-UI markiert, die Meldung bleibt ohnehin in der Prüfung
      const urlRisk = analyzePayloadUrls(validated.data.payload);
      const payload = urlRisk.level === 'none' ? validated.data.payload : { ...validated.data.payload, urlRisk };
      await db
        .prepare(
          "INSERT INTO submissions (id, status, titel, datum, end_datum, ort, veranstalter, payload_json) VALUES (?, 'pending', ?, ?, ?, ?, ?, ?);",
        )
        .bind(id, titel, datum, endDatum, ort, veranstalter, JSON.stringify(payload))
        .run();

      if (flyer) {
        await db.prepare(ENSURE_FLYERS_TABLE_SQL).run();
        await db
          .prepare(
            'INSERT OR REPLACE INTO submission_flyers (submission_id, mime_type, data_base64, size_bytes) VALUES (?, ?, ?, ?);',
          )
          .bind(id, flyer.mimeType, flyer.base64, flyer.sizeBytes)
          .run();
      }

      let notified = false;
      // Community Hero: Bestätigungs-Mail → nach Klick wird die Meldung direkt veröffentlicht (Phase 3)
      let needsEmailConfirmation = false;
      try {
        needsEmailConfirmation = await prepareHeroConfirmation(db, context.env, { id, titel, payload });
      } catch {
        needsEmailConfirmation = false;
      }
      if (resendApiKey && notifyTo) {
        const mail = buildEventSubmissionEmail(validated.data);
        const riskLines = formatRiskSummary(urlRisk);
        const heroLine = needsEmailConfirmation
          ? ['🦸 Community Hero: Bestätigungs-Mail versendet – die Meldung wird nach Klick automatisch veröffentlicht (sonst bleibt sie hier in der Prüfung).', '']
          : [];
        notified = await sendResendEmail({
          apiKey: resendApiKey,
          from: mail.from || notifyFrom,
          to: notifyTo,
          subject: `${urlRisk.level === 'suspicious' ? '⚠ Link-Verdacht – ' : ''}${needsEmailConfirmation ? '🦸 ' : ''}${mail.subject}`,
          text: [...heroLine, ...(riskLines.length > 0 ? [...riskLines, ''] : []), mail.text].join('\n'),
        });
      }

      return jsonResponse(
        { ok: true, id, target: 'submissions', notified, hasFlyer: Boolean(flyer), needsEmailConfirmation },
        201,
        corsHeaders,
        'no-store',
      );
    }

    return jsonResponse(
      { ok: false, error: `Unbekannte Formular-Aktion: "${action}".` },
      400,
      corsHeaders,
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Speichern in D1.' },
      500,
      corsHeaders,
    );
  }
}
