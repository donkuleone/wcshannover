/**
 * GET /api/admin/overview
 * Geschützte Admin-Übersicht (Cloudflare Access / optional ADMIN_API_TOKEN).
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  try {
    const [eventsCount, pendingSubs, openWa, metaResult] = await Promise.all([
      db.prepare('SELECT COUNT(*) AS total FROM events;').first<{ total: number }>(),
      db
        .prepare("SELECT COUNT(*) AS total FROM submissions WHERE status = 'pending';")
        .first<{ total: number }>()
        .catch(() => ({ total: 0 })),
      db
        .prepare("SELECT COUNT(*) AS total FROM whatsapp_requests WHERE status = 'offen';")
        .first<{ total: number }>()
        .catch(() => ({ total: 0 })),
      db.prepare('SELECT key, value FROM sync_meta;').all<{ key: string; value: string }>(),
    ]);

    const meta: Record<string, string> = {};
    for (const row of metaResult.results || []) {
      meta[row.key] = row.value;
    }

    return jsonResponse(
      {
        ok: true,
        eventCount: Number(eventsCount?.total ?? 0),
        pendingSubmissions: Number(pendingSubs?.total ?? 0),
        openWhatsappRequests: Number(openWa?.total ?? 0),
        adminEmail: auth.identity.email,
        authMethod: auth.identity.method,
        meta,
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Unexpected D1 error' },
      500,
      corsHeaders,
    );
  }
}
