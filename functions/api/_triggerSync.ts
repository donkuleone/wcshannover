/**
 * Löst nach manuellen Admin-Änderungen (ohne `X-Run-Id`) nicht-blockierend
 * den GitHub-Workflow `sync-events.yml` per `repository_dispatch` aus.
 * Fehler werden nur geloggt – der Admin-Schreibzugriff schlägt nie daran fehl.
 */
import { sendSyncDispatch, shouldTriggerSync } from '../../src/lib/syncTrigger.ts';
import type { PagesFunctionContext } from './_types.ts';

export function scheduleSyncDispatch(
  context: PagesFunctionContext,
  options: { source: string; runId: string | null; reason: string },
): boolean {
  const token = String(context.env.GITHUB_DISPATCH_TOKEN || '').trim();
  const enabled = context.env.ENABLE_SYNC_TRIGGER;
  if (
    !shouldTriggerSync({
      source: options.source,
      runId: options.runId,
      token,
      enabled,
    })
  ) {
    return false;
  }

  const task = sendSyncDispatch(token, {
    reason: options.reason,
    source: options.source,
  }).then((res) => {
    if (!res.ok) {
      console.warn('[sync-trigger] Dispatch fehlgeschlagen:', res.error);
    }
  });

  if (typeof context.waitUntil === 'function') {
    context.waitUntil(task);
  }
  return true;
}
