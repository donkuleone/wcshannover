/**
 * GET /api/events/:id
 * Liefert ein einzelnes Event aus Cloudflare D1 anhand seiner ID.
 */
import { getCorsHeaders, mapD1RowToApiEvent } from '../../../src/lib/d1.ts';
import {
  jsonResponse,
  missingDbResponse,
  type PagesFunctionContext,
} from '../_types.ts';

export function onRequestOptions(context: PagesFunctionContext<{ id: string }>): Response {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function onRequestGet(context: PagesFunctionContext<{ id: string }>): Promise<Response> {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const id = String(context.params.id || '').trim();
  if (!id) {
    return jsonResponse({ ok: false, error: 'Missing event id' }, 400, corsHeaders);
  }

  try {
    const row = await db
      .prepare('SELECT * FROM events WHERE id = ? LIMIT 1;')
      .bind(id)
      .first<Record<string, unknown>>();

    if (!row) {
      return jsonResponse({ ok: false, error: `Event "${id}" not found` }, 404, corsHeaders);
    }

    return jsonResponse(
      { ok: true, event: mapD1RowToApiEvent(row) },
      200,
      corsHeaders,
    );
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Unexpected D1 query error',
      },
      500,
      corsHeaders,
    );
  }
}
