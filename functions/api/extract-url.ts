/**
 * POST /api/extract-url
 * Öffentlicher Endpoint zum Vorbefüllen einer Event-Meldung aus einer URL (/melden/).
 * 1. Schema.org / OpenGraph wird kostenlos ausgelesen (verbraucht KEIN KI-Limit).
 * 2. Gemini-Verfeinerung / og:image-Vision verbraucht 1 Einheit aus dem D1-Tageslimit.
 * 3. Bei Limit oder Fehler wird sauber auf Schema/Meta oder manuelles Einsenden zurückgefallen.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import { isSafePublicHttpUrl } from '../../src/lib/urlExtract.ts';
import { resolveFlyerModel, runUrlExtraction } from './_extractHelpers.ts';
import { consumePublicExtractQuota } from './_extractRateLimit.ts';
import { jsonResponse, type PagesFunctionContext } from './_types.ts';

const PUBLIC_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: PUBLIC_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = PUBLIC_CORS(context.request.headers.get('Origin'));

  try {
  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse(
      { ok: false, reason: 'invalid', error: 'Ungültiges JSON im Request-Body.' },
      400,
      corsHeaders,
      'no-store',
    );
  }

  const rawUrl = String(body.url || '').trim();
  if (!isSafePublicHttpUrl(rawUrl)) {
    return jsonResponse(
      { ok: false, reason: 'invalid', error: 'Bitte eine gültige öffentliche HTTP/HTTPS-URL eingeben.' },
      400,
      corsHeaders,
      'no-store',
    );
  }

  const geminiApiKey = String(context.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveFlyerModel(context.env);
  let lastRemaining: number | undefined;
  let quotaBlockReason: 'ip_limit' | 'global_limit' | undefined;

  const result = await runUrlExtraction({
    url: rawUrl,
    apiKey: geminiApiKey,
    model: geminiModel,
    onBeforeGemini: async () => {
      const quota = await consumePublicExtractQuota(context.env.DB, context.request, context.env);
      lastRemaining = quota.ipRemaining;
      if (!quota.ok) {
        quotaBlockReason = quota.reason;
        return {
          ok: false,
          warning:
            quota.reason === 'ip_limit'
              ? 'Das heutige Automatik-Limit ist erreicht – es wurden nur die kostenlosen Basisdaten (Schema/Meta) genutzt.'
              : 'Das heutige Gesamt-Limit ist erreicht – es wurden nur die kostenlosen Basisdaten (Schema/Meta) genutzt.',
        };
      }
      return { ok: true };
    },
  });

  if (!result.ok) {
    return jsonResponse(
      {
        ok: false,
        reason: 'fetch_failed',
        error: `${result.error} Du kannst den Link trotzdem direkt als Tipp einsenden.`,
      },
      result.status,
      corsHeaders,
      'no-store',
    );
  }

  const hasUsefulData = Boolean(
    result.extracted.titel ||
      result.extracted.datum ||
      result.extracted.ort ||
      result.extracted.beschreibung,
  );

  if (result.rateLimited && !hasUsefulData) {
    return jsonResponse(
      {
        ok: false,
        reason: 'rate_limit',
        limitScope: quotaBlockReason,
        remaining: 0,
        error:
          'Das heutige Automatik-Limit ist erreicht und die Seite enthält keine Basisdaten. Du kannst den Link einfach direkt einsenden.',
      },
      429,
      corsHeaders,
      'no-store',
    );
  }

  return jsonResponse(
    {
      ok: true,
      url: result.url,
      source: result.source,
      extracted: result.extracted,
      warnings: result.warnings,
      rateLimited: result.rateLimited,
      ...(typeof lastRemaining === 'number' ? { remaining: lastRemaining } : {}),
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
        error: `Link-Analyse fehlgeschlagen: ${err instanceof Error ? err.message : 'Unbekannter Fehler.'}`,
      },
      500,
      corsHeaders,
      'no-store',
    );
  }
}
