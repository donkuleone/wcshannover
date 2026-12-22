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
  generateSubmissionId,
  isValidEmailAddress,
  normalizeSubmissionLocale,
  validateContactMessagePayload,
  validateEventSubmissionPayload,
  validateWhatsappRequestPayload,
} from '../../src/lib/d1Submit.ts';
import {
  EDITABLE_EVENT_FIELDS,
  buildEventEditDiff,
  extractEditableEventFields,
  normalizeQuickAction,
  type EditableEventField,
} from '../../src/lib/editTokens.ts';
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

    if (action === 'event_change') {
      const eventId = String(body.eventId ?? '').trim();
      if (!eventId) {
        return jsonResponse(
          { ok: false, error: 'Bitte gib die ID der Veranstaltung an.' },
          400,
          corsHeaders,
        );
      }

      const existingRow = await db
        .prepare('SELECT * FROM events WHERE id = ? LIMIT 1;')
        .bind(eventId)
        .first<Record<string, unknown>>();
      if (!existingRow) {
        return jsonResponse(
          { ok: false, error: 'Die ausgewählte Veranstaltung wurde nicht gefunden.' },
          404,
          corsHeaders,
        );
      }

      const beforeSnapshot = extractEditableEventFields(existingRow);
      const quickAction = normalizeQuickAction(body.quickAction);
      const editorNote = String(body.editorNote ?? '').trim().slice(0, 600);
      const editorName = String(body.editorName ?? '').trim().slice(0, 80);
      const submitterEmail = String(body.submitterEmail ?? '').trim().toLowerCase().slice(0, 160);
      if (submitterEmail && !isValidEmailAddress(submitterEmail)) {
        return jsonResponse(
          { ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse an oder lasse das Feld leer.' },
          400,
          corsHeaders,
        );
      }

      const rawFields =
        body.fields && typeof body.fields === 'object'
          ? (body.fields as Record<string, unknown>)
          : {};
      const afterSnapshot: Record<EditableEventField, string> = {
        ...beforeSnapshot,
      };
      for (const field of EDITABLE_EVENT_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(rawFields, field)) {
          const rawVal = rawFields[field];
          const maxLen = field === 'beschreibung' ? 2000 : 500;
          afterSnapshot[field] = String(rawVal ?? '').trim().slice(0, maxLen);
        }
      }

      // Quick-Actions konsistent auf ticket_status abbilden
      if (quickAction === 'sold_out' && !afterSnapshot.ticket_status) {
        afterSnapshot.ticket_status = 'Ausverkauft';
      } else if (quickAction === 'waitlist' && !afterSnapshot.ticket_status) {
        afterSnapshot.ticket_status = 'Warteliste';
      } else if (quickAction === 'cancelled') {
        afterSnapshot.ticket_status = 'Abgesagt';
      } else if (quickAction === 'postponed' && !afterSnapshot.ticket_status) {
        afterSnapshot.ticket_status = 'Verschoben';
      }

      if (afterSnapshot.datum && !/^\d{4}-\d{2}-\d{2}$/.test(afterSnapshot.datum)) {
        return jsonResponse(
          { ok: false, error: 'Ungültiges Datumsformat (erwartet YYYY-MM-DD).' },
          400,
          corsHeaders,
        );
      }
      if (afterSnapshot.endDatum && !/^\d{4}-\d{2}-\d{2}$/.test(afterSnapshot.endDatum)) {
        return jsonResponse(
          { ok: false, error: 'Ungültiges Datumsformat (erwartet YYYY-MM-DD).' },
          400,
          corsHeaders,
        );
      }
      if (afterSnapshot.datum && afterSnapshot.endDatum && afterSnapshot.endDatum < afterSnapshot.datum) {
        return jsonResponse(
          { ok: false, error: 'Das Enddatum darf nicht vor dem Startdatum liegen.' },
          400,
          corsHeaders,
        );
      }

      const diff = buildEventEditDiff(beforeSnapshot, afterSnapshot);
      if (diff.length === 0 && quickAction === 'none' && !editorNote) {
        return jsonResponse(
          { ok: false, error: 'Bitte ändere mindestens ein Feld oder gib einen Hinweis an, was sich geändert hat.' },
          400,
          corsHeaders,
        );
      }

      const origin = String(context.request.headers.get('Origin') || '').toLowerCase();
      const rawBrand = String(body.sourceBrand ?? '').trim().toLowerCase();
      const sourceBrand =
        rawBrand === 'sugarpush' || (!rawBrand && origin.includes('sugarpush'))
          ? 'sugarpush'
          : 'hannover';
      const locale = normalizeSubmissionLocale(body.locale, sourceBrand);

      const urlRisk = analyzePayloadUrls({
        website: afterSnapshot.website,
        anmeldung: afterSnapshot.anmeldung,
        hotel_url: afterSnapshot.hotel_url,
        video_url: afterSnapshot.video_url,
        beschreibung: afterSnapshot.beschreibung,
      });

      const submissionId = generateSubmissionId('CHG');
      const payload: Record<string, unknown> = {
        ...afterSnapshot,
        isEdit: true,
        isAnonymousChangeReport: true,
        publishedEventId: eventId,
        quickAction,
        editorNote,
        editorName,
        submitterEmail,
        sourceBrand,
        locale,
        beforeSnapshot,
        diff,
        ...(urlRisk.level !== 'none' ? { urlRisk } : {}),
      };

      await db
        .prepare(
          "INSERT INTO submissions (id, status, titel, datum, end_datum, ort, veranstalter, payload_json) VALUES (?, 'pending', ?, ?, ?, ?, ?, ?);",
        )
        .bind(
          submissionId,
          afterSnapshot.titel || beforeSnapshot.titel,
          afterSnapshot.datum,
          afterSnapshot.endDatum,
          afterSnapshot.ort,
          afterSnapshot.veranstalter,
          JSON.stringify(payload),
        )
        .run();

      let notified = false;
      if (resendApiKey && notifyTo) {
        const riskLines = formatRiskSummary(urlRisk);
        const diffSummary = diff.map((d) => `- ${d.label}: ${d.before || '—'} → ${d.after || '—'}`);
        const mailLines = [
          `Neuer Änderungsvorschlag über das Meldeformular (${sourceBrand === 'sugarpush' ? 'sugarpush.dance' : 'wcs-hannover.de'})`,
          `Event: ${beforeSnapshot.titel} (${eventId})`,
          quickAction !== 'none' ? `Schnellaktion: ${quickAction}` : '',
          editorName ? `Von: ${editorName}` : '',
          submitterEmail ? `E-Mail: ${submitterEmail}` : '',
          editorNote ? `Notiz: ${editorNote}` : '',
          '',
          diffSummary.length > 0 ? `Geänderte Felder (${diffSummary.length}):\n${diffSummary.join('\n')}` : 'Keine Feldänderungen (nur Hinweis/Schnellaktion).',
          '',
          'Prüfen & freigeben: https://sugarpush.dance/admin/?tab=submissions',
          ...riskLines,
        ].filter(Boolean);
        notified = await sendResendEmail({
          apiKey: resendApiKey,
          from: notifyFrom,
          to: notifyTo,
          subject: `${urlRisk.level === 'suspicious' ? '⚠ Link-Verdacht – ' : ''}[Änderung] ${beforeSnapshot.titel}`,
          text: mailLines.join('\n'),
        });
      }

      return jsonResponse(
        { ok: true, id: submissionId, target: 'submissions', diffCount: diff.length, notified },
        201,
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
