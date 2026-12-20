/**
 * POST /api/admin/translate
 * Geschützter Endpoint für den „Automatisch übersetzen“-Knopf im Admin-UI.
 * Erkennt im Modus "auto" selbstständig, welche Sprache/Felder fehlen (DE -> EN oder EN -> DE),
 * und übersetzt per Gemini REST API.
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  buildTranslationBatchPrompt,
  cleanTranslationFields,
  parseTranslationBatchResponse,
  resolveAutoTranslationPlan,
  type TranslationDirection,
} from '../../../src/lib/translations.ts';
import { resolveTranslateModel } from '../_extractHelpers.ts';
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

  const geminiApiKey = String(context.env.GEMINI_API_KEY || '').trim();
  if (!geminiApiKey) {
    return jsonResponse(
      {
        ok: false,
        error: 'GEMINI_API_KEY ist in Cloudflare Pages noch nicht gesetzt.',
      },
      503,
      corsHeaders,
      'no-store',
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const rawDir = String(body.direction || 'auto').trim();
  const requestedDirection: TranslationDirection =
    rawDir === 'de-to-en' || rawDir === 'en-to-de' ? rawDir : 'auto';
  const titel = String(body.titel || '').trim();
  const deFields = cleanTranslationFields(body.de as Record<string, unknown> | undefined);
  const enFields = cleanTranslationFields(body.en as Record<string, unknown> | undefined);

  const plan = resolveAutoTranslationPlan(deFields, enFields, requestedDirection);
  if (!plan.direction || !plan.sourceLang || !plan.targetLang) {
    return jsonResponse(
      {
        ok: false,
        error: 'Keine übersetzbaren Texte gefunden. Bitte zuerst in DE oder EN mindestens ein Feld ausfüllen.',
      },
      400,
      corsHeaders,
    );
  }

  const geminiModel = resolveTranslateModel(context.env);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    geminiModel,
  )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

  const prompt = buildTranslationBatchPrompt({
    sourceLang: plan.sourceLang,
    targetLang: plan.targetLang,
    items: [{ id: 'item', titel, fields: plan.sourceFields }],
  });

  try {
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!geminiRes.ok) {
      return jsonResponse(
        {
          ok: false,
          error: `Gemini API antwortete mit HTTP ${geminiRes.status}.`,
        },
        502,
        corsHeaders,
        'no-store',
      );
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = parseTranslationBatchResponse(rawText, ['item']);
    const translated = parsed?.item;
    if (!translated) {
      return jsonResponse(
        {
          ok: false,
          error: 'Gemini-Antwort konnte nicht als gültige Übersetzung gelesen werden.',
        },
        502,
        corsHeaders,
        'no-store',
      );
    }

    return jsonResponse(
      {
        ok: true,
        direction: plan.direction,
        sourceLang: plan.sourceLang,
        targetLang: plan.targetLang,
        translated,
        model: geminiModel,
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Fehler bei der Verbindung zur Gemini API.',
      },
      502,
      corsHeaders,
      'no-store',
    );
  }
}
