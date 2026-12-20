/**
 * POST /api/admin/extract-flyer
 * Geschützter Admin-Endpoint zum Auslesen eines Event-Flyers / Screenshots
 * (z. B. aus WhatsApp oder Instagram-Story) über Gemini Flash Vision.
 *
 * Erwartet JSON:
 *   { dataUrl?: string, imageBase64?: string, mimeType?: string, note?: string, sourceUrl?: string }
 *
 * Speichert NICHTS direkt in D1 – liefert nur einen Draft für das Prüf- oder Anlegen-Formular im Admin.
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  isSafePublicHttpUrl,
  validateFlyerImageInput,
} from '../../../src/lib/urlExtract.ts';
import { resolveFlyerModel, runFlyerVisionExtraction } from '../_extractHelpers.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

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

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  let rawDataUrl = body.dataUrl;
  let rawBase64 = body.imageBase64;
  let rawMimeType = body.mimeType;

  const submissionId = String(body.submissionId || '').trim();
  const hasInlineImage = Boolean(
    String(rawDataUrl || '').trim() || String(rawBase64 || '').trim(),
  );

  if (submissionId && !hasInlineImage) {
    const db = context.env.DB;
    if (!db) return missingDbResponse(corsHeaders);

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
          'SELECT mime_type, data_base64 FROM submission_flyers WHERE submission_id = ? LIMIT 1;',
        )
        .bind(submissionId)
        .first<Record<string, unknown>>();

      if (!row) {
        return jsonResponse(
          { ok: false, error: 'Kein gespeicherter Flyer für diese Meldung gefunden.' },
          404,
          corsHeaders,
        );
      }
      rawMimeType = String(row.mime_type || 'image/webp');
      rawBase64 = String(row.data_base64 || '');
      rawDataUrl = '';
    } catch (err) {
      return jsonResponse(
        { ok: false, error: err instanceof Error ? err.message : 'Unexpected D1 error' },
        500,
        corsHeaders,
      );
    }
  }

  const image = validateFlyerImageInput({
    dataUrl: rawDataUrl,
    imageBase64: rawBase64,
    mimeType: rawMimeType,
  });
  if (!image.ok) {
    return jsonResponse({ ok: false, error: image.error }, 400, corsHeaders);
  }

  const geminiApiKey = String(context.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveFlyerModel(context.env);
  if (!geminiApiKey) {
    return jsonResponse(
      {
        ok: false,
        error: 'GEMINI_API_KEY ist noch nicht in Cloudflare Pages gesetzt (für Flyer-Analyse erforderlich).',
      },
      503,
      corsHeaders,
    );
  }

  const rawSourceUrl = String(body.sourceUrl || '').trim();
  const sourceUrl = rawSourceUrl && isSafePublicHttpUrl(rawSourceUrl) ? rawSourceUrl : '';
  const note = String(body.note || '').trim();

  const result = await runFlyerVisionExtraction({
    apiKey: geminiApiKey,
    model: geminiModel,
    image: { mimeType: image.mimeType, base64: image.base64 },
    note,
    sourceUrl,
  });

  if (!result.ok) {
    return jsonResponse({ ok: false, error: result.error }, result.status, corsHeaders);
  }

  return jsonResponse(
    {
      ok: true,
      source: 'gemini-vision',
      geminiConfigured: true,
      extracted: result.extracted,
      model: result.model,
      warnings: [],
    },
    200,
    corsHeaders,
    'no-store',
  );
}
