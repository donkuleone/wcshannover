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

const MODE_LABELS: Record<string, string> = {
  social: 'Social / Party (Schnellmeldung)',
  kurs: 'Regelmäßiger Kurs',
  workshop: 'Workshop / Festival',
  detailed: 'Ausführlich / Sonstiges',
  link: 'Nur Link geteilt',
};

export function buildEventSubmissionEmail(data: NormalizedEventSubmission): NotificationEmail {
  const reviewUrl = `${ADMIN_BASE_URL}?tab=submissions`;
  const datePart = data.datum
    ? `${data.datum}${data.endDatum ? ` – ${data.endDatum}` : ''}`
    : 'ohne Datum';
  const modeKey = String(data.payload.mode || '');
  const modeLabel = MODE_LABELS[modeKey] || '';
  const subject = `Neue WCS-Event-Meldung: ${data.titel}${data.datum ? ` (${data.datum})` : ''}`;

  const lines = [
    'Es ist eine neue Event-Meldung in der Cloudflare-D1-Warteschlange eingegangen:',
    '',
    ...(modeLabel ? [`Meldeart: ${modeLabel}`] : []),
    `Titel: ${data.titel}`,
    ...(data.payload.kategorie ? [`Kategorie: ${String(data.payload.kategorie)}`] : []),
    `Datum: ${datePart}`,
    ...(data.payload.uhrzeit ? [`Uhrzeit: ${String(data.payload.uhrzeit)}`] : []),
    ...(data.payload.wiederholung ? [`Wiederholung: ${String(data.payload.wiederholung)}`] : []),
    `Ort: ${data.ort || '—'}`,
    `Veranstalter: ${data.veranstalter || '—'}`,
    ...(data.payload.trainer ? [`Trainer*innen: ${String(data.payload.trainer)}`] : []),
    ...(data.payload.inkl_party ? [`Inkl. Party: ${String(data.payload.inkl_party)}`] : []),
    ...(data.payload.anmeldung_modus ? [`Anmeldemodus: ${String(data.payload.anmeldung_modus)}`] : []),
    `Website: ${String(data.payload.website || '—')}`,
    `Anmeldung: ${String(data.payload.anmeldung || '—')}`,
    ...(data.payload.quelle ? [`Quelle: ${String(data.payload.quelle)}`] : []),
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
