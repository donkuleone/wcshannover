import { SITE_CONFIG, STORAGE_KEYS } from './config.ts';
import { isValidHttpUrl } from './events.ts';

export interface WebAppResponse {
  ok: boolean;
  message?: string;
  error?: string;
}

export const MAX_FORM_PAYLOAD_BYTES = 16_384;

export const FORM_LIMITS = {
  eventTitle: 120,
  eventClub: 100,
  eventSchedule: 80,
  eventCity: 60,
  eventLocation: 180,
  eventPrice: 80,
  eventTrainers: 120,
  eventUrl: 500,
  eventDescription: 500,
  waName: 80,
  waPhone: 30,
  waClub: 120,
  waNote: 500,
  contactName: 80,
  contactEmail: 160,
  contactSubject: 120,
  contactMessage: 500,
} as const;

export function sanitizeSingleLine(value: string, maxLength: number): string {
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLength);
}

export function sanitizeMultiLine(value: string, maxLength: number): string {
  return value.replace(/\r\n?/g, '\n').trim().slice(0, maxLength);
}

export function getActiveAppsScriptUrl(): string {
  if (isValidHttpUrl(SITE_CONFIG.appsScriptUrl)) {
    return SITE_CONFIG.appsScriptUrl.trim();
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.appsScriptUrl);
    if (isValidHttpUrl(stored)) return stored!.trim();
  } catch {
    // Ignore storage errors
  }
  return '';
}

export const D1_SUBMIT_ENDPOINT = 'https://sugarpush.dance/api/submit';

function shouldRouteToD1Submit(payload: Record<string, unknown>): boolean {
  const action = String(payload.action ?? '').trim();
  return action === '' || action === 'event_submit' || action === 'whatsapp_join';
}

/**
 * Sendet Formular-Payloads:
 * - Event-Meldungen & WhatsApp-Beitritt (Phase 4): direkt an Cloudflare D1 (`/api/submit`)
 *   ohne stillen Fallback (klare Fehlermeldung bei Problemen).
 * - Kontakt-Nachrichten (`contact_message`): vorerst weiter an Google Apps Script
 *   für direkten E-Mail-Versand.
 */
export async function postToWebApp(payload: Record<string, unknown>): Promise<WebAppResponse> {
  const useD1 = shouldRouteToD1Submit(payload);
  const endpoint = useD1 ? D1_SUBMIT_ENDPOINT : getActiveAppsScriptUrl();
  if (!endpoint) {
    throw new Error('Es ist keine gültige Web-App-URL konfiguriert.');
  }

  const body = JSON.stringify(payload);
  const byteLength = new TextEncoder().encode(body).length;
  if (byteLength > MAX_FORM_PAYLOAD_BYTES) {
    throw new Error('Die Eingabe ist insgesamt zu lang. Bitte kürze deine Angaben.');
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': useD1 ? 'application/json' : 'text/plain;charset=utf-8',
    },
    body,
    redirect: 'follow',
  });

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => null)) as WebAppResponse | null;
    throw new Error(
      errPayload?.error || `Server-Antwort HTTP ${res.status} – bitte erneut versuchen.`,
    );
  }

  const data = (await res.json()) as WebAppResponse;
  if (!data || !data.ok) {
    throw new Error(data?.error || 'Die Anfrage konnte nicht verarbeitet werden.');
  }
  return data;
}
