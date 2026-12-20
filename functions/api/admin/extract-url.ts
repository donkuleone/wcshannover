/**
 * POST /api/admin/extract-url
 * Geschützter Admin-Endpoint zum Vorbefüllen einer Link-Tipp-Meldung:
 * 1. Lädt die URL mit Timeout & Größenlimit (inkl. SSRF-Schutz)
 * 2. Extrahiert kostenlos Schema.org (application/ld+json) & OpenGraph/Meta-Tags
 * 3. Optional: verfeinert das Ergebnis via Gemini Flash REST API, sobald `GEMINI_API_KEY` gesetzt ist
 *
 * Speichert NICHTS direkt in D1 – liefert nur einen Draft für das Prüf-Formular im Admin.
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import { isSafePublicHttpUrl } from '../../../src/lib/urlExtract.ts';
import { resolveFlyerModel, runUrlExtraction } from '../_extractHelpers.ts';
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

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const rawUrl = String(body.url || '').trim();
  if (!isSafePublicHttpUrl(rawUrl)) {
    return jsonResponse(
      { ok: false, error: 'Bitte eine gültige öffentliche HTTP/HTTPS-URL übergeben.' },
      400,
      corsHeaders,
    );
  }

  const geminiApiKey = String(context.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveFlyerModel(context.env);
  const result = await runUrlExtraction({
    url: rawUrl,
    apiKey: geminiApiKey,
    model: geminiModel,
  });

  if (!result.ok) {
    return jsonResponse(
      { ok: false, error: `${result.error} Nutze ggf. den Antigravity-Button.` },
      result.status,
      corsHeaders,
    );
  }

  const warnings = [...result.warnings];
  if (!result.hasSchemaEvent && !result.hasMeta && result.source === 'meta') {
    warnings.push('Keine strukturierten Daten auf der Seite gefunden – ggf. Antigravity-Button nutzen.');
  }

  return jsonResponse(
    {
      ok: true,
      url: result.url,
      source: result.source,
      geminiConfigured: result.geminiConfigured,
      extracted: result.extracted,
      warnings,
    },
    200,
    corsHeaders,
    'no-store',
  );
}
