/**
 * Shared D1 helper for `board-badge.png.ts` and `board-badge.svg.ts`.
 * Returns active, non-expired board post counts matching `board.js` `nudgeCounts()`.
 */
import {
  ENSURE_BOARD_POSTS_INDEXES_SQL,
  ENSURE_BOARD_POSTS_TABLE_SQL,
  isBoardPostExpired,
} from '../../src/lib/board.ts';
import {
  computeBadgeCounts,
  type BadgeCounts,
} from '../../src/lib/boardBadge.ts';
import { ensureSchemaOnce } from './_ensureSchema.ts';
import type { D1Database } from './_types.ts';

export async function loadBadgeCountsForEvent(
  db: D1Database | undefined,
  eventId: string,
): Promise<BadgeCounts> {
  if (!db || !eventId) {
    return computeBadgeCounts([]);
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  try {
    await ensureSchemaOnce(db, 'board_posts', [
      ENSURE_BOARD_POSTS_TABLE_SQL,
      ...ENSURE_BOARD_POSTS_INDEXES_SQL,
    ]);
    const result = await db
      .prepare(
        `SELECT board_type, direction, role, event_end_date
         FROM board_posts
         WHERE event_id = ? AND status = 'active' AND (event_end_date = '' OR event_end_date >= ?);`,
      )
      .bind(eventId, todayIso)
      .all<{ board_type: string; direction: string; role: string; event_end_date: string }>();

    const active = (result.results ?? [])
      .filter((row) => !isBoardPostExpired(row.event_end_date, todayIso))
      .map((row) => ({
        boardType: row.board_type || '',
        direction: row.direction || '',
        role: row.role || '',
      }));
    return computeBadgeCounts(active);
  } catch {
    // Graceful fallback: render neutral hint badge instead of broken image icon in emails.
    return computeBadgeCounts([]);
  }
}
