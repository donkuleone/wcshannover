/**
 * GET /api/board-badge.svg?event-id=<id>&lang=de|en|fr|pl&theme=light|dark&show=all|tickets|partners&layout=1|2&empty=hint|hide
 *
 * Renders a crisp vector SVG badge for Markdown, GitHub, Notion, and websites without JS.
 */
import {
  BADGE_PNG_CACHE_CONTROL,
  buildBadgeCopy,
  parseBadgeParams,
  renderBoardBadgeSvg,
} from '../../src/lib/boardBadge.ts';
import { loadBadgeCountsForEvent } from './_boardBadgeQuery.ts';
import type { PagesFunctionContext } from './_types.ts';

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const url = new URL(context.request.url);
  const opts = parseBadgeParams(url.searchParams);
  const counts = await loadBadgeCountsForEvent(context.env.DB, opts.eventId);
  const copy = buildBadgeCopy(counts, opts);
  const svg = renderBoardBadgeSvg(copy, opts);

  return new Response(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': BADGE_PNG_CACHE_CONTROL,
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
