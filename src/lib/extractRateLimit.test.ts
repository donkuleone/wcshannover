import { describe, expect, it } from 'vitest';
import {
  consumePublicExtractQuota,
  extractClientIp,
  getRateLimitConfig,
  hashIpBucketKey,
} from '../../functions/api/_extractRateLimit.ts';
import { resolveFlyerModel, resolveTranslateModel } from '../../functions/api/_extractHelpers.ts';
import type { D1Database } from '../../functions/api/_types.ts';

function createFakeD1(): D1Database {
  const store = new Map<string, number>();
  return {
    prepare(query: string) {
      let args: unknown[] = [];
      return {
        bind(...values: unknown[]) {
          args = values;
          return this;
        },
        async all() {
          return { results: [], success: true };
        },
        async first<T = Record<string, unknown>>() {
          if (/SELECT count FROM extract_rate_limits/i.test(query)) {
            const key = `${String(args[0])}|${String(args[1])}`;
            return { count: store.get(key) ?? 0 } as T;
          }
          return null;
        },
        async run() {
          if (/INSERT INTO extract_rate_limits/i.test(query)) {
            const key = `${String(args[0])}|${String(args[1])}`;
            store.set(key, (store.get(key) ?? 0) + 1);
          } else if (/DELETE FROM extract_rate_limits/i.test(query)) {
            const cutoff = String(args[0]);
            for (const k of Array.from(store.keys())) {
              const day = k.split('|')[1] ?? '';
              if (day < cutoff) store.delete(k);
            }
          }
          return { success: true };
        },
      };
    },
  };
}

describe('extractRateLimit & model resolution', () => {
  it('resolves split model env vars with fallback to GEMINI_MODEL', () => {
    expect(
      resolveFlyerModel({
        GEMINI_MODEL: 'gemini-3.8-flash',
        GEMINI_MODEL_FLYER: 'gemini-flyer-custom',
      }),
    ).toBe('gemini-flyer-custom');
    expect(resolveFlyerModel({ GEMINI_MODEL: 'gemini-fallback' })).toBe('gemini-fallback');
    expect(
      resolveTranslateModel({
        GEMINI_MODEL: 'gemini-3.8-flash',
        GEMINI_MODEL_TRANSLATE: 'gemini-pro-custom',
      }),
    ).toBe('gemini-pro-custom');
    expect(resolveTranslateModel({ GEMINI_MODEL: 'gemini-fallback' })).toBe('gemini-fallback');
  });

  it('reads rate limit config with defaults (5 / 25)', () => {
    expect(getRateLimitConfig({})).toEqual({ ipLimit: 5, globalLimit: 25 });
    expect(
      getRateLimitConfig({
        PUBLIC_EXTRACT_IP_DAILY_LIMIT: '3',
        PUBLIC_EXTRACT_GLOBAL_DAILY_LIMIT: '40',
      }),
    ).toEqual({ ipLimit: 3, globalLimit: 40 });
  });

  it('hashes IP deterministically without leaking plaintext IP', async () => {
    const req = new Request('https://sugarpush.dance/api/extract-flyer', {
      headers: { 'CF-Connecting-IP': '203.0.113.42' },
    });
    const ip = extractClientIp(req);
    expect(ip).toBe('203.0.113.42');
    const hashed = await hashIpBucketKey(ip, '2026-12-19');
    expect(hashed).toMatch(/^ip:[0-9a-f]{32}$/);
    expect(hashed).not.toContain('203.0.113.42');
  });

  it('enforces per-IP daily limit and global daily limit', async () => {
    const db = createFakeD1();
    const env = {
      PUBLIC_EXTRACT_IP_DAILY_LIMIT: '2',
      PUBLIC_EXTRACT_GLOBAL_DAILY_LIMIT: '3',
    };
    const reqA = new Request('https://sugarpush.dance/api/extract-flyer', {
      headers: { 'CF-Connecting-IP': '198.51.100.1' },
    });
    const reqB = new Request('https://sugarpush.dance/api/extract-flyer', {
      headers: { 'CF-Connecting-IP': '198.51.100.2' },
    });

    const r1 = await consumePublicExtractQuota(db, reqA, env);
    expect(r1.ok).toBe(true);
    expect(r1.ipRemaining).toBe(1);
    expect(r1.globalRemaining).toBe(2);

    const r2 = await consumePublicExtractQuota(db, reqA, env);
    expect(r2.ok).toBe(true);
    expect(r2.ipRemaining).toBe(0);
    expect(r2.globalRemaining).toBe(1);

    const r3 = await consumePublicExtractQuota(db, reqA, env);
    expect(r3.ok).toBe(false);
    expect(r3.reason).toBe('ip_limit');

    const r4 = await consumePublicExtractQuota(db, reqB, env);
    expect(r4.ok).toBe(true);
    expect(r4.globalRemaining).toBe(0);

    const r5 = await consumePublicExtractQuota(db, reqB, env);
    expect(r5.ok).toBe(false);
    expect(r5.reason).toBe('global_limit');
  });
});
