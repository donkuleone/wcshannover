/**
 * DELETE /api/admin/pro-rate-limits
 * Geschützter Admin-Endpoint zum händischen Zurücksetzen der Pro-Radar-Rate-Limits (`pro_edit_rate_limits`).
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { ensureProEditTables } from '../_proEditRateLimit.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestDelete(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  try {
    await ensureProEditTables(db);
    const res = await db.prepare('DELETE FROM pro_edit_rate_limits;').run();
    return jsonResponse({ ok: true, deleted: Number(res.meta?.changes ?? 0) }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Zurücksetzen fehlgeschlagen.' },
      500,
      corsHeaders,
    );
  }
}
