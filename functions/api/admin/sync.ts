/**
 * POST /api/admin/sync
 * Geschützter Endpunkt zum manuellen Anstoßen des GitHub-Workflows `sync-events.yml`.
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { isSyncTriggerEnabled, sendSyncDispatch } from '../../../src/lib/syncTrigger.ts';
import { jsonResponse, requireAdmin, type PagesFunctionContext } from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const token = String(context.env.GITHUB_DISPATCH_TOKEN || '').trim();
  if (!token) {
    return jsonResponse(
      { ok: false, error: 'GITHUB_DISPATCH_TOKEN ist in dieser Umgebung nicht konfiguriert.' },
      503,
      corsHeaders,
      'no-store',
    );
  }

  if (!isSyncTriggerEnabled(context.env.ENABLE_SYNC_TRIGGER)) {
    return jsonResponse(
      { ok: false, error: 'Sync-Trigger ist per ENABLE_SYNC_TRIGGER deaktiviert.' },
      409,
      corsHeaders,
      'no-store',
    );
  }

  const res = await sendSyncDispatch(token, {
    reason: 'admin_manual_sync',
    source: 'manual_admin',
  });

  if (!res.ok) {
    return jsonResponse(
      { ok: false, error: res.error || 'Sync-Dispatch an GitHub fehlgeschlagen.' },
      502,
      corsHeaders,
      'no-store',
    );
  }

  return jsonResponse({ ok: true, triggered: true }, 200, corsHeaders, 'no-store');
}
