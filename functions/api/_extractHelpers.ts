/**
 * Gemeinsame Hilfsfunktionen für Flyer-Vision- & URL-Extraktion
 * (wird sowohl von /api/admin/* als auch von den öffentlichen /api/extract-* Endpoints genutzt).
 */
import { DEFAULT_GEMINI_MODEL as DEFAULT_TRANSLATE_GEMINI_MODEL } from '../../src/lib/translations.ts';
import {
  ALLOWED_FLYER_MIME_TYPES,
  MAX_FLYER_IMAGE_BYTES,
  arrayBufferToBase64,
  buildGeminiExtractPrompt,
  buildGeminiFlyerPrompt,
  createEmptyEventDraft,
  extractOgImageUrl,
  extractStructuredFromHtml,
  parseGeminiJsonResponse,
  type ExtractedEventDraft,
} from '../../src/lib/urlExtract.ts';
import type { D1Env } from './_types.ts';

export const DEFAULT_FLYER_GEMINI_MODEL = 'gemini-3.8-flash';

const FETCH_TIMEOUT_MS = 8_000;
const IMAGE_FETCH_TIMEOUT_MS = 5_000;
const GEMINI_TIMEOUT_MS = 25_000;
const MAX_HTML_BYTES = 350_000;

export function resolveFlyerModel(env: D1Env): string {
  return (
    String(env.GEMINI_MODEL_FLYER || '').trim() ||
    String(env.GEMINI_MODEL || '').trim() ||
    DEFAULT_FLYER_GEMINI_MODEL
  );
}

export function resolveTranslateModel(env: D1Env): string {
  return (
    String(env.GEMINI_MODEL_TRANSLATE || '').trim() ||
    String(env.GEMINI_MODEL || '').trim() ||
    DEFAULT_TRANSLATE_GEMINI_MODEL
  );
}

export function buildGeminiEndpoint(model: string, apiKey: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

export type FlyerVisionResult =
  | { ok: true; extracted: ExtractedEventDraft; model: string }
  | { ok: false; status: number; error: string };

export async function runFlyerVisionExtraction(opts: {
  apiKey: string;
  model: string;
  image: { mimeType: string; base64: string };
  note?: string;
  sourceUrl?: string;
  pageText?: string;
  fallbackDraft?: ExtractedEventDraft;
}): Promise<FlyerVisionResult> {
  const endpoint = buildGeminiEndpoint(opts.model, opts.apiKey);
  const fallback = opts.fallbackDraft ?? createEmptyEventDraft(opts.sourceUrl || '');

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
                {
                  text: buildGeminiFlyerPrompt({
                    note: opts.note || '',
                    sourceUrl: opts.sourceUrl || '',
                    pageText: opts.pageText || '',
                  }),
                },
                {
                  inline_data: {
                    mime_type: opts.image.mimeType,
                    data: opts.image.base64,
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
    let geminiRes = await callGeminiVision(false);

    if (!geminiRes.ok) {
      const errText = await geminiRes.text().catch(() => '');
      return {
        ok: false,
        status: 502,
        error: `Gemini Vision API antwortete mit HTTP ${geminiRes.status}${errText ? `: ${errText.slice(0, 180)}` : '.'}`,
      };
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const extracted = text ? parseGeminiJsonResponse(text, fallback) : null;
    if (!extracted) {
      return {
        ok: false,
        status: 422,
        error:
          'Gemini-Antwort war nicht als Event-JSON lesbar – bitte Bildausschnitt prüfen oder manuell ausfüllen.',
      };
    }

    return { ok: true, extracted, model: opts.model };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        status: 504,
        error: 'Gemini Vision API hat zu lange gebraucht (Timeout nach 25 s) – bitte erneut versuchen.',
      };
    }
    return {
      ok: false,
      status: 502,
      error: `Gemini Vision API Fehler: ${err instanceof Error ? err.message : 'nicht erreichbar.'}`,
    };
  }
}

export type UrlExtractionSource =
  | 'gemini-vision'
  | 'gemini-vision+meta'
  | 'gemini+meta'
  | 'schema+meta'
  | 'meta';

export type UrlExtractionResult =
  | {
      ok: true;
      url: string;
      source: UrlExtractionSource;
      geminiConfigured: boolean;
      extracted: ExtractedEventDraft;
      warnings: string[];
      hasSchemaEvent: boolean;
      hasMeta: boolean;
      usedGemini: boolean;
      rateLimited: boolean;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

export async function runUrlExtraction(opts: {
  url: string;
  apiKey: string;
  model: string;
  onBeforeGemini?: () => Promise<{ ok: boolean; warning?: string }>;
}): Promise<UrlExtractionResult> {
  const warnings: string[] = [];
  const geminiConfigured = Boolean(opts.apiKey);
  let rateLimited = false;
  let quotaChecked = false;
  let quotaAllowed = true;

  const ensureGeminiQuota = async (): Promise<boolean> => {
    if (!opts.onBeforeGemini) return true;
    if (quotaChecked) return quotaAllowed;
    quotaChecked = true;
    const res = await opts.onBeforeGemini();
    quotaAllowed = res.ok;
    if (!res.ok) {
      rateLimited = true;
      if (res.warning) warnings.push(res.warning);
    }
    return quotaAllowed;
  };

  let html = '';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(opts.url, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': 'SugarPushEventBot/1.0 (+https://sugarpush.dance)',
          Accept:
            'text/html,application/xhtml+xml,image/webp,image/png,image/jpeg,image/gif;q=0.9,*/*;q=0.1',
          'Accept-Language': 'de,en;q=0.8',
        },
      });
      if (!res.ok) {
        return {
          ok: false,
          status: 502,
          error: `Seite konnte nicht geladen werden (HTTP ${res.status}).`,
        };
      }

      const rawMime = (res.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
      const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
      if (mimeType.startsWith('image/')) {
        const maxMb = Math.round(MAX_FLYER_IMAGE_BYTES / (1024 * 1024));
        if (!ALLOWED_FLYER_MIME_TYPES.has(mimeType)) {
          return {
            ok: false,
            status: 415,
            error: 'Nicht unterstütztes Bildformat. Erlaubt sind JPEG, PNG, WebP oder GIF.',
          };
        }
        const contentLength = Number(res.headers.get('Content-Length') || 0);
        if (Number.isFinite(contentLength) && contentLength > MAX_FLYER_IMAGE_BYTES) {
          return {
            ok: false,
            status: 413,
            error: `Das Bild unter der URL ist zu groß (max. ${maxMb} MB).`,
          };
        }
        const buf = await res.arrayBuffer();
        if (buf.byteLength === 0 || buf.byteLength > MAX_FLYER_IMAGE_BYTES) {
          return {
            ok: false,
            status: 413,
            error: `Das Bild unter der URL ist leer oder zu groß (max. ${maxMb} MB).`,
          };
        }
        if (!geminiConfigured) {
          return {
            ok: false,
            status: 503,
            error: 'Direkte Bild-URLs können nur mit aktiviertem GEMINI_API_KEY ausgewertet werden.',
          };
        }
        if (!(await ensureGeminiQuota())) {
          return {
            ok: true,
            url: opts.url,
            source: 'meta',
            geminiConfigured: true,
            extracted: createEmptyEventDraft(opts.url),
            warnings,
            hasSchemaEvent: false,
            hasMeta: false,
            usedGemini: false,
            rateLimited: true,
          };
        }
        const visionResult = await runFlyerVisionExtraction({
          apiKey: opts.apiKey,
          model: opts.model,
          image: { mimeType, base64: arrayBufferToBase64(buf) },
          sourceUrl: opts.url,
          fallbackDraft: createEmptyEventDraft(opts.url),
        });
        if (!visionResult.ok) {
          return {
            ok: false,
            status: visionResult.status,
            error: visionResult.error,
          };
        }
        return {
          ok: true,
          url: opts.url,
          source: 'gemini-vision',
          geminiConfigured: true,
          extracted: visionResult.extracted,
          warnings,
          hasSchemaEvent: false,
          hasMeta: false,
          usedGemini: true,
          rateLimited: false,
        };
      }

      html = (await res.text()).slice(0, MAX_HTML_BYTES);
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    const msg = err instanceof Error && err.name === 'AbortError' ? 'Timeout (8s)' : 'Netzwerkfehler';
    return {
      ok: false,
      status: 502,
      error: `Seite nicht erreichbar (${msg}).`,
    };
  }

  const { draft, hasSchemaEvent, hasMeta, pageText } = extractStructuredFromHtml(html, opts.url);
  let finalDraft = draft;
  let source: UrlExtractionSource = hasSchemaEvent ? 'schema+meta' : 'meta';
  const geminiEndpoint = geminiConfigured ? buildGeminiEndpoint(opts.model, opts.apiKey) : '';

  let usedGemini = false;

  if (geminiConfigured && pageText.length > 40) {
    if (await ensureGeminiQuota()) {
      usedGemini = true;
      try {
        const geminiRes = await fetch(geminiEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: buildGeminiExtractPrompt(opts.url, pageText) }] }],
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
            warnings.push(
              'Gemini-Antwort war nicht als JSON lesbar – Schema/Meta-Daten wurden verwendet.',
            );
          }
        } else {
          warnings.push(
            `Gemini API antwortete mit HTTP ${geminiRes.status} – Schema/Meta-Daten wurden verwendet.`,
          );
        }
      } catch {
        warnings.push('Gemini API nicht erreichbar – Schema/Meta-Daten wurden verwendet.');
      }
    }
  } else if (!geminiConfigured) {
    warnings.push(
      'GEMINI_API_KEY ist noch nicht in Cloudflare Pages gesetzt (nur Schema.org/Meta-Daten genutzt).',
    );
  }

  const needsVisionFallback =
    geminiConfigured &&
    !rateLimited &&
    (pageText.length < 250 || (!hasSchemaEvent && !finalDraft.datum && !finalDraft.ort));

  if (needsVisionFallback) {
    const ogImageUrl = extractOgImageUrl(html, opts.url);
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
            const rawMime = (imgRes.headers.get('Content-Type') || '')
              .split(';')[0]
              .trim()
              .toLowerCase();
            const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
            const buf = await imgRes.arrayBuffer();
            if (
              ALLOWED_FLYER_MIME_TYPES.has(mimeType) &&
              buf.byteLength > 0 &&
              buf.byteLength <= MAX_FLYER_IMAGE_BYTES
            ) {
              if (await ensureGeminiQuota()) {
                usedGemini = true;
                const visionResult = await runFlyerVisionExtraction({
                  apiKey: opts.apiKey,
                  model: opts.model,
                  image: { mimeType, base64: arrayBufferToBase64(buf) },
                  sourceUrl: opts.url,
                  pageText,
                  fallbackDraft: finalDraft,
                });
                if (visionResult.ok) {
                  finalDraft = visionResult.extracted;
                  source = 'gemini-vision+meta';
                }
              }
            }
          }
        } finally {
          clearTimeout(imgTimer);
        }
      } catch {
        warnings.push(
          'Vorschaubild (og:image) konnte nicht zusätzlich per Vision ausgewertet werden.',
        );
      }
    }
  }

  return {
    ok: true,
    url: opts.url,
    source,
    geminiConfigured,
    extracted: finalDraft,
    warnings,
    hasSchemaEvent,
    hasMeta,
    usedGemini,
    rateLimited,
  };
}
