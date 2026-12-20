/**
 * Entscheidungslogik & GitHub-Dispatch für den manuellen Sync-Trigger.
 * Automations/Prompts (mit `X-Run-Id` oder Bearer-Token) bleiben ausgenommen
 * und laufen weiter über den normalen 4h-Cron.
 */

export const SYNC_DISPATCH_URL = 'https://api.github.com/repos/donkuleone/wcshannover/dispatches';
export const SYNC_DISPATCH_EVENT_TYPE = 'sync-events';

/** Nur echte manuelle Admin-Aktionen lösen den sofortigen Sync-Dispatch aus. */
export const MANUAL_SYNC_SOURCES = new Set<string>(['manual_admin', 'submission']);

export interface ShouldTriggerSyncInput {
  source: string;
  runId: string | null;
  token?: string;
  /** Optionales Flag `ENABLE_SYNC_TRIGGER` (Standard: aktiv, sobald Token gesetzt ist). */
  enabled?: string;
}

export function isSyncTriggerEnabled(flag?: string): boolean {
  const normalized = String(flag ?? '').trim().toLowerCase();
  if (normalized === 'false' || normalized === '0' || normalized === 'off' || normalized === 'no') {
    return false;
  }
  return true;
}

export function shouldTriggerSync(input: ShouldTriggerSyncInput): boolean {
  if (!isSyncTriggerEnabled(input.enabled)) return false;
  if (!String(input.token ?? '').trim()) return false;
  if (String(input.runId ?? '').trim()) return false;
  return MANUAL_SYNC_SOURCES.has(String(input.source ?? '').trim());
}

export interface DispatchSyncResult {
  triggered: boolean;
  ok: boolean;
  status?: number;
  error?: string;
}

export async function sendSyncDispatch(
  token: string,
  payload: { reason: string; source: string },
  fetchImpl: typeof fetch = fetch,
): Promise<DispatchSyncResult> {
  try {
    const res = await fetchImpl(SYNC_DISPATCH_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'wcshannover-sync-trigger',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event_type: SYNC_DISPATCH_EVENT_TYPE,
        client_payload: {
          reason: payload.reason,
          source: payload.source,
        },
      }),
    });
    if (!res.ok) {
      return {
        triggered: true,
        ok: false,
        status: res.status,
        error: `GitHub dispatch failed with HTTP ${res.status}`,
      };
    }
    return { triggered: true, ok: true, status: res.status };
  } catch (err) {
    return {
      triggered: true,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
