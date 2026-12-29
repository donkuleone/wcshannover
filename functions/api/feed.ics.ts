/**
 * GET /api/feed.ics
 * Dynamischer, filterbarer RFC-5545-Kalender-Abo-Feed (webcal://) aus Cloudflare D1.
 * Verwendet exakt dieselben Query-Parameter wie der Event-Planer (`src/lib/plannerFilter.ts`).
 */
import { buildMultiEventIcsContent } from '../../src/lib/calendarFeeds.ts';
import { getCorsHeaders, mapD1RowToApiEvent } from '../../src/lib/d1.ts';
import { describeDynamicFeed, parseDynamicFeedFilter } from '../../src/lib/dynamicFeed.ts';
import type { Locale } from '../../src/lib/i18n.ts';
import { filterPlannerEvents, getPlannerHomeCityOptions } from '../../src/lib/plannerFilter.ts';
import type { WcsEvent } from '../../src/lib/types.ts';
import { withEdgeCache } from './_edgeCache.ts';
import { missingDbResponse, type PagesFunctionContext } from './_types.ts';

export function onRequestOptions(context: PagesFunctionContext): Response {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  return withEdgeCache(context, { ttlSeconds: 3600, corsHeaders }, async () => {
    try {
      const url = new URL(context.request.url);
      const isHannoverHost = /wcs-hannover\.de$/i.test(url.hostname);
      const brandId: 'hannover' | 'sugarpush' = isHannoverHost ? 'hannover' : 'sugarpush';
      const domain = isHannoverHost ? 'wcs-hannover.de' : 'sugarpush.dance';
      const brandTitle = isHannoverHost ? 'WCS Hannover' : 'Sugar Push';
      const prodId = isHannoverHost
        ? '-//WCS Hannover & Region//Veranstaltungskalender//DE'
        : '-//Sugar Push//West Coast Swing Event Calendar//EN';

      const rawLang = (url.searchParams.get('lang') || '').toLowerCase();
      const locale: Locale =
        rawLang === 'de' || rawLang === 'en' ? rawLang : isHannoverHost ? 'de' : 'en';

      const filterState = parseDynamicFeedFilter(url.searchParams, brandId);

      const rowsResult = await db
        .prepare("SELECT * FROM events WHERE status = 'aktiv' ORDER BY datum ASC, titel ASC;")
        .all<Record<string, unknown>>();

      const allEvents = (rowsResult.results || []).map(
        (row) => mapD1RowToApiEvent(row) as unknown as WcsEvent,
      );
      const matchedEvents = filterPlannerEvents(allEvents, filterState, { ignoreDate: true });
      const homeOptions = getPlannerHomeCityOptions(allEvents);
      const homeCityLabel = homeOptions.find((h) => h.key === filterState.homeCity)?.label;
      const cityLabel =
        filterState.city && filterState.city !== 'all'
          ? homeOptions.find((h) => h.key === filterState.city)?.label
          : undefined;
      const { calendarName, description } = describeDynamicFeed(filterState, locale, brandTitle, {
        homeCityLabel,
        cityLabel,
      });

      const { content } = buildMultiEventIcsContent(matchedEvents, {
        calendarName,
        description,
        refreshIntervalHours: 12,
        domain,
        prodId,
        isSugarPush: !isHannoverHost,
        locale,
      });

      return new Response(content, {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': 'inline; filename="wcs-calendar.ics"',
          'Cache-Control': 'public, max-age=3600, s-maxage=14400',
        },
      });
    } catch (err) {
      return new Response(
        err instanceof Error ? `Calendar feed error: ${err.message}` : 'Calendar feed error',
        {
          status: 500,
          headers: {
            ...corsHeaders,
            'Content-Type': 'text/plain; charset=utf-8',
          },
        },
      );
    }
  });
}
