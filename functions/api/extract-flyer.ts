/**
 * POST /api/extract-flyer
 * Öffentlicher Endpoint zum automatischen Auslesen eines Event-Flyers / Screenshots
 * im Meldeformular (/melden/) mit D1-basiertem IP- & Global-Tageslimit.
 *
 * Speichert KEINE Event-Daten in D1 – liefert nur einen Draft zum Prüfen/Korrigieren im Client.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import { isSafePublicHttpUrl, validateFlyerImageInput } from '../../src/lib/urlExtract.ts';
import { resolveFlyerModel, runFlyerVisionExtraction } from './_extractHelpers.ts';
import { consumePublicExtractQuota } from './_extractRateLimit.ts';
import { jsonResponse, type PagesFunctionContext } from './_types.ts';

const PUBLIC_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

const MAX_BODY_BYTES = 1_100_000;

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: PUBLIC_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = PUBLIC_CORS(context.request.headers.get('Origin'));

  try {
  const rawText = await context.request.text();
  if (new TextEncoder().encode(rawText).length > MAX_BODY_BYTES) {
    return jsonResponse(
      { ok: false, reason: 'invalid', error: 'Das Bild ist zu groß.' },
      413,
      corsHeaders,
      'no-store',
    );
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return jsonResponse(
      { ok: false, reason: 'invalid', error: 'Ungültiges JSON im Request-Body.' },
      400,
      corsHeaders,
      'no-store',
    );
  }

  const image = validateFlyerImageInput({
    dataUrl: body.dataUrl,
    imageBase64: body.imageBase64,
    mimeType: body.mimeType,
  });
  if (!image.ok) {
    return jsonResponse(
      { ok: false, reason: 'invalid', error: image.error },
      400,
      corsHeaders,
      'no-store',
    );
  }

  const geminiApiKey = String(context.env.GEMINI_API_KEY || '').trim();
  if (!geminiApiKey) {
    return jsonResponse(
      {
        ok: false,
        reason: 'unavailable',
        error: 'Automatisches Auslesen ist aktuell nicht verfügbar.',
      },
      503,
      corsHeaders,
      'no-store',
    );
  }

  const quota = await consumePublicExtractQuota(context.env.DB, context.request, context.env);
  if (!quota.ok) {
    return jsonResponse(
      {
        ok: false,
        reason: 'rate_limit',
        limitScope: quota.reason,
        remaining: 0,
        error:
          quota.reason === 'ip_limit'
            ? 'Das heutige Automatik-Limit für deine Verbindung ist erreicht. Du kannst den Flyer einfach direkt einsenden oder die Angaben manuell ergänzen.'
            : 'Das heutige Gesamt-Limit für das automatische Auslesen ist erreicht. Du kannst den Flyer einfach direkt einsenden oder die Angaben manuell ergänzen.',
      },
      429,
      corsHeaders,
      'no-store',
    );
  }

  const rawSourceUrl = String(body.sourceUrl || '').trim();
  const sourceUrl = rawSourceUrl && isSafePublicHttpUrl(rawSourceUrl) ? rawSourceUrl : '';
  const note = String(body.note || '').trim();
  const geminiModel = resolveFlyerModel(context.env);

  const result = await runFlyerVisionExtraction({
    apiKey: geminiApiKey,
    model: geminiModel,
    image: { mimeType: image.mimeType, base64: image.base64 },
    note,
    sourceUrl,
  });

  if (!result.ok) {
    return jsonResponse(
      {
        ok: false,
        reason: result.status === 422 ? 'parse_failed' : 'unavailable',
        remaining: quota.ipRemaining,
        error: result.error,
      },
      result.status,
      corsHeaders,
      'no-store',
    );
  }

  return jsonResponse(
    {
      ok: true,
      source: 'gemini-vision',
      extracted: result.extracted,
      remaining: quota.ipRemaining,
      warnings: [],
    },
    200,
    corsHeaders,
    'no-store',
  );
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        reason: 'unavailable',
        error: `Flyer-Analyse fehlgeschlagen: ${err instanceof Error ? err.message : 'Unbekannter Fehler.'}`,
      },
      500,
      corsHeaders,
      'no-store',
    );
  }
}
