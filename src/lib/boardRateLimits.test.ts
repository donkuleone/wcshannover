import { describe, expect, it } from 'vitest';
import { onRequestDelete, onRequestGet } from '../../functions/api/admin/board-rate-limits.ts';
import { getUtcDay, getUtcHour, hashKey } from '../../functions/api/_boardRateLimit.ts';
import type { D1Database, PagesFunctionContext } from '../../functions/api/_types.ts';

function createFakeD1(initialRows: Array<{ bucketKey: string; windowKey: string; count: number }>, postIds: string[] = []) {
  const store = new Map<string, { bucket_key: string; window_key: string; count: number; updated_at: string }>();
  for (const r of initialRows) {
    store.set(`${r.bucketKey}|${r.windowKey}`, {
      bucket_key: r.bucketKey,
      window_key: r.windowKey,
      count: r.count,
      updated_at: '2026-12-22T12:00:00Z',
    });
  }

  const makeStmt = (query: string) => {
    let args: unknown[] = [];
    const stmt = {
      bind(...values: unknown[]) {
        args = values;
        return stmt;
      },
      async all<T = Record<string, unknown>>() {
        if (/SELECT id FROM board_posts/i.test(query)) {
          return { results: postIds.map((id) => ({ id })) as T[], success: true };
        }
        if (/SELECT bucket_key, window_key, count, updated_at FROM board_rate_limits/i.test(query)) {
          return { results: Array.from(store.values()) as T[], success: true };
        }
        return { results: [] as T[], success: true };
      },
      async first<T = Record<string, unknown>>() {
        return null as T | null;
      },
      async run() {
        if (/DELETE FROM board_rate_limits WHERE bucket_key = \? AND window_key = \?/i.test(query)) {
          const k = `${String(args[0])}|${String(args[1])}`;
          const existed = store.delete(k);
          return { success: true, meta: { changes: existed ? 1 : 0 } };
        }
        if (/DELETE FROM board_rate_limits;/i.test(query)) {
          const count = store.size;
          store.clear();
          return { success: true, meta: { changes: count } };
        }
        return { success: true, meta: { changes: 0 } };
      },
    };
    return stmt;
  };

  const db: D1Database = {
    prepare: makeStmt,
    async batch(statements) {
      const out = [];
      for (const s of statements) {
        out.push(await s.run());
      }
      return out;
    },
  };
  return { db, store };
}

function makeCtx(url: string, method: string, db: D1Database, ip = '203.0.113.42'): PagesFunctionContext {
  return {
    request: new Request(url, {
      method,
      headers: {
        Authorization: 'Bearer test-token',
        'CF-Connecting-IP': ip,
      },
    }),
    env: {
      DB: db,
      ADMIN_API_TOKEN: 'test-token',
    },
    params: {},
    data: {},
    next: async () => new Response(''),
    waitUntil: () => {},
  } as unknown as PagesFunctionContext;
}

describe('admin/board-rate-limits', () => {
  it('lists stored entries and limits via GET', async () => {
    const { db } = createFakeD1([{ bucketKey: 'msg-post:bp_1234567890abcdef', windowKey: '2026-12-22', count: 3 }]);
    const res = await onRequestGet(makeCtx('https://sugarpush.dance/api/admin/board-rate-limits', 'GET', db));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; entries: Array<{ bucketKey: string; count: number }>; limits: { createIpDaily: number } };
    expect(body.ok).toBe(true);
    expect(body.entries).toHaveLength(1);
    expect(body.entries[0].count).toBe(3);
    expect(body.limits.createIpDaily).toBe(5);
  });

  it('deletes only matching email + IP buckets on targeted reset', async () => {
    const day = getUtcDay();
    const hour = getUtcHour();
    const email = 'tester@example.com';
    const postId = 'bp_1111222233334444';

    const myEmailKey = await hashKey('create-email', hour, email);
    const mySpKey = await hashKey('msg-sp', day, `${postId}:${email}`);
    const myCreateIpKey = await hashKey('create-ip', day, '203.0.113.42');
    const myMsgIpKey = await hashKey('msg-ip', hour, '203.0.113.42');
    const myReportIpKey = await hashKey('report-ip', day, '203.0.113.42');
    const otherEmailKey = await hashKey('create-email', hour, 'other@example.com');

    const { db, store } = createFakeD1(
      [
        { bucketKey: myEmailKey, windowKey: hour, count: 2 },
        { bucketKey: mySpKey, windowKey: day, count: 1 },
        { bucketKey: myCreateIpKey, windowKey: day, count: 5 },
        { bucketKey: myMsgIpKey, windowKey: hour, count: 4 },
        { bucketKey: myReportIpKey, windowKey: day, count: 2 },
        { bucketKey: otherEmailKey, windowKey: hour, count: 1 },
      ],
      [postId],
    );

    const res = await onRequestDelete(
      makeCtx(
        `https://sugarpush.dance/api/admin/board-rate-limits?email=${encodeURIComponent(email)}&includeIp=1`,
        'DELETE',
        db,
      ),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; mode: string; deleted: number };
    expect(body.mode).toBe('targeted');
    expect(body.deleted).toBe(5);
    expect(store.size).toBe(1);
    expect(store.has(`${otherEmailKey}|${hour}`)).toBe(true);
  });

  it('rejects invalid email on targeted reset', async () => {
    const { db } = createFakeD1([]);
    const res = await onRequestDelete(
      makeCtx('https://sugarpush.dance/api/admin/board-rate-limits?email=invalid', 'DELETE', db),
    );
    expect(res.status).toBe(400);
  });

  it('deletes all rows when no query params are supplied', async () => {
    const { db, store } = createFakeD1([
      { bucketKey: 'create-ip:a', windowKey: '2026-12-22', count: 2 },
      { bucketKey: 'report-ip:b', windowKey: '2026-12-22', count: 1 },
    ]);
    const res = await onRequestDelete(makeCtx('https://sugarpush.dance/api/admin/board-rate-limits', 'DELETE', db));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; mode: string; deleted: number };
    expect(body.mode).toBe('all');
    expect(body.deleted).toBe(2);
    expect(store.size).toBe(0);
  });
});
