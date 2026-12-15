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

/**
 * Sendet Formular-Payloads an Google Apps Script (Content-Type: text/plain;charset=utf-8
 * vermeidet CORS-Preflight und entspricht dem bestehenden Code.gs-Vertrag).
 */
export async function postToWebApp(payload: Record<string, unknown>): Promise<WebAppResponse> {
  const endpoint = getActiveAppsScriptUrl();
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
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body,
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Server-Antwort HTTP ${res.status}`);
  }

  const data = (await res.json()) as WebAppResponse;
  if (!data || !data.ok) {
    throw new Error(data?.error || 'Die Anfrage konnte nicht verarbeitet werden.');
  }
  return data;
}
