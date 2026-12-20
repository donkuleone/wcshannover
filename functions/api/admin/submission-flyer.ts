/**
 * GET /api/admin/submission-flyer?id=<submissionId>
 * Geschützter Admin-Endpoint zum Abrufen eines temporär in D1 gespeicherten
 * Flyer-Anhangs (für die Vorschau und 1-Klick-Gemini-Auswertung im /admin/).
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

  const url = new URL(context.request.url);
  const id = String(url.searchParams.get('id') || '').trim();
  if (!id) {
    return jsonResponse({ ok: false, error: 'Parameter "id" ist erforderlich.' }, 400, corsHeaders);
  }

  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS submission_flyers (
          submission_id TEXT PRIMARY KEY,
          mime_type TEXT NOT NULL,
          data_base64 TEXT NOT NULL,
          size_bytes INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
        );`,
      )
      .run();

    const row = await db
      .prepare(
        'SELECT submission_id, mime_type, data_base64, size_bytes FROM submission_flyers WHERE submission_id = ? LIMIT 1;',
      )
      .bind(id)
      .first<Record<string, unknown>>();

    if (!row) {
      return jsonResponse({ ok: false, error: 'Kein Flyer für diese Meldung gefunden.' }, 404, corsHeaders);
    }

    const mimeType = String(row.mime_type || 'image/webp');
    const base64 = String(row.data_base64 || '');
    const sizeBytes = Number(row.size_bytes || 0);

    return jsonResponse(
      {
        ok: true,
        id: String(row.submission_id || id),
        mimeType,
        sizeBytes,
        dataUrl: `data:${mimeType};base64,${base64}`,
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
