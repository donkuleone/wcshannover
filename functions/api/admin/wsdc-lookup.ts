/**
 * GET /api/admin/wsdc-lookup?q=<name> | ?id=<wscid>
 * Geschützter Live-Lookup gegen die offizielle WSDC Points Registry
 * (points.worldsdc.com/lookup2020/*) für die Vorschau im Admin-UI (`AdminProProfiles.tsx`).
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  buildWsdcAutocompleteQueries,
  normalizeWsdcSearchName,
  parseWsdcLookupResponse,
  stripWsdcSuggestionId,
} from '../../../src/lib/wsdcPoints.ts';
import { jsonResponse, requireAdmin, type PagesFunctionContext } from '../_types.ts';

const WSDC_AUTOCOMPLETE_URL = 'https://points.worldsdc.com/lookup2020/autocomplete';
const WSDC_FIND_URL = 'https://points.worldsdc.com/lookup2020/find';
const USER_AGENT = 'SugarPushDance-AdminLookup/1.0 (+https://sugarpush.dance/pros/)';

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

  const url = new URL(context.request.url);
  const rawId = String(url.searchParams.get('id') || '').trim();
  const rawQuery = String(url.searchParams.get('q') || '').trim();

  try {
    if (rawId) {
      if (!/^\d+$/.test(rawId) || Number(rawId) <= 0) {
        return jsonResponse({ ok: false, error: 'Ungültige WSDC-ID (nur positive Ganzzahlen).' }, 400, corsHeaders);
      }
      const res = await fetch(WSDC_FIND_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': USER_AGENT,
        },
        body: `num=${encodeURIComponent(rawId)}`,
      });
      if (!res.ok) {
        return jsonResponse({ ok: false, error: 'WSDC-Registry hat nicht geantwortet.' }, 502, corsHeaders);
      }
      const raw = await res.json();
      const parsed = parseWsdcLookupResponse(raw);
      if (!parsed) {
        return jsonResponse({ ok: false, error: 'Keine WSDC-Daten für diese ID gefunden.' }, 404, corsHeaders);
      }
      return jsonResponse({ ok: true, summary: parsed.summary }, 200, corsHeaders, 'no-store');
    }

    if (rawQuery) {
      const folded = normalizeWsdcSearchName(rawQuery);
      if (folded.length < 2) {
        return jsonResponse({ ok: true, suggestions: [] }, 200, corsHeaders, 'no-store');
      }
      const queries = buildWsdcAutocompleteQueries([rawQuery]).slice(0, 3);
      const searchQueries = queries.length > 0 ? queries : [folded];
      let suggestions: Array<{ wscid: number; name: string }> = [];
      let hadReachableResponse = false;

      for (const q of searchQueries) {
        const res = await fetch(`${WSDC_AUTOCOMPLETE_URL}?q=${encodeURIComponent(q)}`, {
          headers: { 'User-Agent': USER_AGENT },
        });
        if (!res.ok) continue;
        hadReachableResponse = true;
        const list = (await res.json()) as Array<{ name?: string; wscid?: number }>;
        suggestions = (Array.isArray(list) ? list : [])
          .filter((x) => x && Number.isFinite(Number(x.wscid)) && Number(x.wscid) > 0)
          .slice(0, 8)
          .map((x) => ({
            wscid: Math.trunc(Number(x.wscid)),
            name: stripWsdcSuggestionId(String(x.name || '')),
          }));
        if (suggestions.length > 0) break;
      }

      if (!hadReachableResponse) {
        return jsonResponse({ ok: false, error: 'WSDC-Suche ist derzeit nicht erreichbar.' }, 502, corsHeaders);
      }
      return jsonResponse({ ok: true, suggestions }, 200, corsHeaders, 'no-store');
    }

    return jsonResponse({ ok: false, error: 'Parameter "id" oder "q" ist erforderlich.' }, 400, corsHeaders);
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler bei der WSDC-Abfrage.' },
      502,
      corsHeaders,
    );
  }
}
