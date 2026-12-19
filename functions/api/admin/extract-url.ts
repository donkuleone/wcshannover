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
import {
  ALLOWED_FLYER_MIME_TYPES,
  MAX_FLYER_IMAGE_BYTES,
  arrayBufferToBase64,
  buildGeminiExtractPrompt,
  buildGeminiFlyerPrompt,
  extractOgImageUrl,
  extractStructuredFromHtml,
  isSafePublicHttpUrl,
  parseGeminiJsonResponse,
} from '../../../src/lib/urlExtract.ts';
import { jsonResponse, requireAdmin, type PagesFunctionContext } from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

const FETCH_TIMEOUT_MS = 8_000;
const IMAGE_FETCH_TIMEOUT_MS = 5_000;
const MAX_HTML_BYTES = 350_000;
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

  const rawUrl = String(body.url || '').trim();
  if (!isSafePublicHttpUrl(rawUrl)) {
    return jsonResponse(
      { ok: false, error: 'Bitte eine gültige öffentliche HTTP/HTTPS-URL übergeben.' },
      400,
      corsHeaders,
    );
  }

  const warnings: string[] = [];
  let html = '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(rawUrl, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': 'SugarPushEventBot/1.0 (+https://sugarpush.dance)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
          'Accept-Language': 'de,en;q=0.8',
        },
      });
      if (!res.ok) {
        return jsonResponse(
          {
            ok: false,
            error: `Seite konnte nicht geladen werden (HTTP ${res.status}). Nutze ggf. den Antigravity-Button.`,
          },
          502,
          corsHeaders,
        );
      }
      html = (await res.text()).slice(0, MAX_HTML_BYTES);
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    const msg = err instanceof Error && err.name === 'AbortError' ? 'Timeout (8s)' : 'Netzwerkfehler';
    return jsonResponse(
      {
        ok: false,
        error: `Seite nicht erreichbar (${msg}). Bei Facebook/Instagram bitte den Antigravity-Button nutzen.`,
      },
      502,
      corsHeaders,
    );
  }

  const { draft, hasSchemaEvent, hasMeta, pageText } = extractStructuredFromHtml(html, rawUrl);
  let finalDraft = draft;
  let source: 'gemini-vision+meta' | 'gemini+meta' | 'schema+meta' | 'meta' = hasSchemaEvent
    ? 'schema+meta'
    : 'meta';

  const geminiApiKey = String(context.env.GEMINI_API_KEY || '').trim();
  const geminiModel = String(context.env.GEMINI_MODEL || '').trim() || DEFAULT_GEMINI_MODEL;
  const geminiConfigured = Boolean(geminiApiKey);
  const geminiEndpoint = geminiConfigured
    ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        geminiModel,
      )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`
    : '';

  if (geminiConfigured && pageText.length > 40) {
    try {
      const geminiRes = await fetch(geminiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: buildGeminiExtractPrompt(rawUrl, pageText) }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (geminiRes.ok) {
        const geminiJson = (await geminiRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const merged = text ? parseGeminiJsonResponse(text, draft) : null;
        if (merged) {
          finalDraft = merged;
          source = 'gemini+meta';
        } else {
          warnings.push('Gemini-Antwort war nicht als JSON lesbar – Schema/Meta-Daten wurden verwendet.');
        }
      } else {
        warnings.push(`Gemini API antwortete mit HTTP ${geminiRes.status} – Schema/Meta-Daten wurden verwendet.`);
      }
    } catch {
      warnings.push('Gemini API nicht erreichbar – Schema/Meta-Daten wurden verwendet.');
    }
  } else if (!geminiConfigured) {
    warnings.push('GEMINI_API_KEY ist noch nicht in Cloudflare Pages gesetzt (nur Schema.org/Meta-Daten genutzt).');
  }

  // Fallback: Wenn die Seite kaum Text oder keine Kernfakten (Datum/Ort) liefert,
  // das og:image/twitter:image per Gemini Vision als möglichen Flyer mitanalysieren.
  const needsVisionFallback =
    geminiConfigured &&
    (pageText.length < 250 || (!hasSchemaEvent && !finalDraft.datum && !finalDraft.ort));
  if (needsVisionFallback) {
    const ogImageUrl = extractOgImageUrl(html, rawUrl);
    if (ogImageUrl) {
      try {
        const imgController = new AbortController();
        const imgTimer = setTimeout(() => imgController.abort(), IMAGE_FETCH_TIMEOUT_MS);
        try {
          const imgRes = await fetch(ogImageUrl, {
            signal: imgController.signal,
            redirect: 'follow',
            headers: {
              'User-Agent': 'SugarPushEventBot/1.0 (+https://sugarpush.dance)',
              Accept: 'image/webp,image/png,image/jpeg,image/gif;q=0.8',
            },
          });
          if (imgRes.ok) {
            const rawMime = (imgRes.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
            const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
            const buf = await imgRes.arrayBuffer();
            if (
              ALLOWED_FLYER_MIME_TYPES.has(mimeType) &&
              buf.byteLength > 0 &&
              buf.byteLength <= MAX_FLYER_IMAGE_BYTES
            ) {
              const visionRes = await fetch(geminiEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  contents: [
                    {
                      parts: [
                        { text: buildGeminiFlyerPrompt({ sourceUrl: rawUrl, pageText }) },
                        {
                          inline_data: {
                            mime_type: mimeType,
                            data: arrayBufferToBase64(buf),
                          },
                        },
                      ],
                    },
                  ],
                  generationConfig: {
                    temperature: 0.1,
                    responseMimeType: 'application/json',
                    thinkingConfig: { thinkingBudget: 0 },
                  },
                }),
              });
              if (visionRes.ok) {
                const visionJson = (await visionRes.json()) as {
                  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
                };
                const vText = visionJson.candidates?.[0]?.content?.parts?.[0]?.text || '';
                const mergedVision = vText ? parseGeminiJsonResponse(vText, finalDraft) : null;
                if (mergedVision) {
                  finalDraft = mergedVision;
                  source = 'gemini-vision+meta';
                }
              }
            }
          }
        } finally {
          clearTimeout(imgTimer);
        }
      } catch {
        warnings.push('Vorschaubild (og:image) konnte nicht zusätzlich per Vision ausgewertet werden.');
      }
    }
  }

  if (!hasSchemaEvent && !hasMeta && source === 'meta') {
    warnings.push('Keine strukturierten Daten auf der Seite gefunden – ggf. Antigravity-Button nutzen.');
  }

  return jsonResponse(
    {
      ok: true,
      url: rawUrl,
      source,
      geminiConfigured,
      extracted: finalDraft,
      warnings,
    },
    200,
    corsHeaders,
    'no-store',
  );
}
