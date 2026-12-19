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
  buildGeminiFlyerPrompt,
  createEmptyEventDraft,
  isSafePublicHttpUrl,
  parseGeminiJsonResponse,
  validateFlyerImageInput,
} from '../../../src/lib/urlExtract.ts';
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

const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = requireAdmin(context, corsHeaders);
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
  const geminiModel = String(context.env.GEMINI_MODEL || '').trim() || DEFAULT_GEMINI_MODEL;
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
  const fallback = createEmptyEventDraft(sourceUrl);

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    geminiModel,
  )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

  const GEMINI_TIMEOUT_MS = 25_000;

  const callGeminiVision = async (includeThinkingConfig: boolean) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
    try {
      return await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: buildGeminiFlyerPrompt({ note, sourceUrl }) },
                {
                  inline_data: {
                    mime_type: image.mimeType,
                    data: image.base64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            ...(includeThinkingConfig ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let geminiRes = await callGeminiVision(true);

    if (!geminiRes.ok && geminiRes.status === 400) {
      const errText = await geminiRes.text().catch(() => '');
      if (/thinking/i.test(errText)) {
        geminiRes = await callGeminiVision(false);
      } else {
        return jsonResponse(
          {
            ok: false,
            error: `Gemini Vision API antwortete mit HTTP 400${errText ? `: ${errText.slice(0, 180)}` : '.'}`,
          },
          502,
          corsHeaders,
        );
      }
    }

    if (!geminiRes.ok) {
      const errText = await geminiRes.text().catch(() => '');
      return jsonResponse(
        {
          ok: false,
          error: `Gemini Vision API antwortete mit HTTP ${geminiRes.status}${errText ? `: ${errText.slice(0, 180)}` : '.'}`,
        },
        502,
        corsHeaders,
      );
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const extracted = text ? parseGeminiJsonResponse(text, fallback) : null;
    if (!extracted) {
      return jsonResponse(
        {
          ok: false,
          error: 'Gemini-Antwort war nicht als Event-JSON lesbar – bitte Bildausschnitt prüfen oder manuell ausfüllen.',
        },
        422,
        corsHeaders,
      );
    }

    return jsonResponse(
      {
        ok: true,
        source: 'gemini-vision',
        geminiConfigured: true,
        extracted,
        warnings: [],
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return jsonResponse(
        {
          ok: false,
          error: 'Gemini Vision API hat zu lange gebraucht (Timeout nach 25 s) – bitte erneut versuchen.',
        },
        504,
        corsHeaders,
      );
    }
    return jsonResponse(
      {
        ok: false,
        error: `Gemini Vision API Fehler: ${err instanceof Error ? err.message : 'nicht erreichbar.'}`,
      },
      502,
      corsHeaders,
    );
  }
}
