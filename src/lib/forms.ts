import { SITE_CONFIG, STORAGE_KEYS } from './config.ts';
import { isValidHttpUrl } from './events.ts';

export interface WebAppResponse {
  ok: boolean;
  message?: string;
  error?: string;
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

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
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
