/**
 * GET /api/board-badge.png?event-id=<id>&lang=de|en|fr|pl&theme=light|dark&show=all|tickets|partners&layout=1|2&empty=hint|hide
 *
 * Renders a crisp 2× Retina PNG badge for emails (Gmail, Outlook, Apple Mail)
 * and CMS/newsletter tools that strip JavaScript or block SVG images.
 */
import {
  BADGE_PNG_CACHE_CONTROL,
  buildBadgeCopy,
  parseBadgeParams,
  renderBoardBadgePng,
} from '../../src/lib/boardBadge.ts';
import { loadBadgeCountsForEvent } from './_boardBadgeQuery.ts';
import type { PagesFunctionContext } from './_types.ts';

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const url = new URL(context.request.url);
  const opts = parseBadgeParams(url.searchParams);
  const counts = await loadBadgeCountsForEvent(context.env.DB, opts.eventId);
  const copy = buildBadgeCopy(counts, opts);
  const png = await renderBoardBadgePng(copy, opts);
  const body = png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': BADGE_PNG_CACHE_CONTROL,
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
