/**
 * E-Mail-Benachrichtigungen für neue Cloudflare-D1-Eingänge via Resend (Free Tier: 3.000/Mo, 0 €).
 * Aktiviert sich automatisch, sobald `RESEND_API_KEY` und `NOTIFY_EMAIL_TO` im Pages-Projekt gesetzt sind.
 */
import type { NormalizedEventSubmission, NormalizedWhatsappRequest } from './d1Submit.ts';

export const ADMIN_BASE_URL = 'https://sugarpush.dance/admin/';
export const DEFAULT_NOTIFY_FROM = 'Sugar Push <noreply@sugarpush.dance>';

export interface NotificationEmail {
  subject: string;
  text: string;
  reviewUrl: string;
}

export function buildEventSubmissionEmail(data: NormalizedEventSubmission): NotificationEmail {
  const reviewUrl = `${ADMIN_BASE_URL}?tab=submissions`;
  const datePart = data.datum
    ? `${data.datum}${data.endDatum ? ` – ${data.endDatum}` : ''}`
    : 'ohne Datum';
  const subject = `Neue WCS-Event-Meldung: ${data.titel}${data.datum ? ` (${data.datum})` : ''}`;

  const lines = [
    'Es ist eine neue Event-Meldung in der Cloudflare-D1-Warteschlange eingegangen:',
    '',
    `Titel: ${data.titel}`,
    `Datum: ${datePart}`,
    `Ort: ${data.ort || '—'}`,
    `Veranstalter: ${data.veranstalter || '—'}`,
    `Website: ${String(data.payload.website || '—')}`,
    `Anmeldung: ${String(data.payload.anmeldung || '—')}`,
    `Beschreibung: ${String(data.payload.beschreibung || '—')}`,
    `ID: ${data.id}`,
    '',
    `Direkt prüfen & freigeben: ${reviewUrl}`,
  ];

  return {
    subject,
    text: lines.join('\n'),
    reviewUrl,
  };
}

export function buildWhatsappRequestEmail(data: NormalizedWhatsappRequest): NotificationEmail {
  const reviewUrl = `${ADMIN_BASE_URL}?tab=whatsapp`;
  const subject = `Neue WhatsApp-Anfrage: ${data.name}`;

  const lines = [
    'Es ist eine neue WhatsApp-Beitrittsanfrage in Cloudflare D1 eingegangen:',
    '',
    `Name: ${data.name}`,
    `Mobilnummer: ${data.phone}`,
    `Verein / Level: ${data.clubLevel || '—'}`,
    `Nachricht: ${data.note || '—'}`,
    `ID: ${data.id}`,
    '',
    `Direkt bearbeiten: ${reviewUrl}`,
  ];

  return {
    subject,
    text: lines.join('\n'),
    reviewUrl,
  };
}

export async function sendResendEmail(
  options: {
    apiKey: string;
    from: string;
    to: string;
    subject: string;
    text: string;
  },
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: options.from,
        to: [options.to],
        subject: options.subject,
        text: options.text,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
