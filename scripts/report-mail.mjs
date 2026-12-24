/**
 * Gemeinsamer Helfer für GitHub-Actions-Skripte: versendet einen Bericht per E-Mail über
 * `POST https://sugarpush.dance/api/admin/report-email` (Resend, Bearer ADMIN_API_TOKEN).
 */
const DEFAULT_ENDPOINT = 'https://sugarpush.dance/api/admin/report-email';

/**
 * @param {{ subject: string; text: string; html?: string }} mail
 * @returns {Promise<'sent' | 'skipped'>} `skipped`, wenn kein ADMIN_API_TOKEN konfiguriert ist.
 */
export async function sendReportEmail(mail) {
  const token = String(process.env.ADMIN_API_TOKEN || '').trim();
  if (!token) {
    console.log(
      'ℹ ADMIN_API_TOKEN ist nicht gesetzt (GitHub Repository Secret) – E-Mail-Bericht übersprungen.',
    );
    return 'skipped';
  }
  const endpoint = String(process.env.REPORT_EMAIL_URL || '').trim() || DEFAULT_ENDPOINT;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(mail),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  if (!res.ok || !parsed?.ok) {
    throw new Error(`report-email HTTP ${res.status}: ${parsed?.error || text.slice(0, 300)}`);
  }
  return 'sent';
}
