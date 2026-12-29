/**
 * GET /api/events
 * Filterbare, lesende REST-API auf Cloudflare D1 (CORS für wcs-hannover.de & sugarpush.dance).
 *
 * Unterstützte Query-Parameter:
 *   ?region=hannover   ?kategorie=party   ?country=DE (bzw. ?land=DE)
 *   ?wsdc=1            ?pro=1             ?q=suchbegriff
 *   ?limit=100 (1–500) ?offset=0
 */
import {
  buildEventListQuery,
  getCorsHeaders,
  mapD1RowToApiEvent,
  parseEventQueryFilters,
} from '../../src/lib/d1.ts';
import { withEdgeCache } from './_edgeCache.ts';
import {
  jsonResponse,
  missingDbResponse,
  type PagesFunctionContext,
} from './_types.ts';

export function onRequestOptions(context: PagesFunctionContext): Response {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  return withEdgeCache(context, { ttlSeconds: 300, corsHeaders }, async () => {
    try {
      const url = new URL(context.request.url);
      const filters = parseEventQueryFilters(url.searchParams);
      const skipCount =
        url.searchParams.get('skipCount') === '1' || url.searchParams.get('skipCount') === 'true';
      const { sql, countSql, params, countParams } = buildEventListQuery(filters);

      if (skipCount) {
        const rowsResult = await db.prepare(sql).bind(...params).all<Record<string, unknown>>();
        const events = (rowsResult.results || []).map((row) => mapD1RowToApiEvent(row));
        return jsonResponse(
          {
            ok: true,
            count: events.length,
            hasMore: events.length === filters.limit,
            limit: filters.limit,
            offset: filters.offset,
            events,
          },
          200,
          corsHeaders,
        );
      }

      const [rowsResult, countRow] = await Promise.all([
        db.prepare(sql).bind(...params).all<Record<string, unknown>>(),
        db.prepare(countSql).bind(...countParams).first<{ total: number }>(),
      ]);

      const events = (rowsResult.results || []).map((row) => mapD1RowToApiEvent(row));
      const total = Number(countRow?.total ?? events.length);

      return jsonResponse(
        {
          ok: true,
          total,
          count: events.length,
          hasMore: filters.offset + events.length < total,
          limit: filters.limit,
          offset: filters.offset,
          events,
        },
        200,
        corsHeaders,
      );
    } catch (err) {
      return jsonResponse(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'Unexpected D1 query error',
        },
        500,
        corsHeaders,
      );
    }
  });
}
