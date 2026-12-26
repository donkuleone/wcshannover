/**
 * D1-basiertes Tages-Rate-Limiting für öffentliche KI-Extraktionen (/api/extract-flyer, /api/extract-url).
 * Speichert ausschließlich SHA-256-gehashte IPs (keine Klartext-IPs in D1) + einen __global__-Zähler.
 */
import { ensureSchemaOnce } from './_ensureSchema.ts';
import type { D1Database, D1Env } from './_types.ts';

export const DEFAULT_PUBLIC_IP_DAILY_LIMIT = 5;
export const DEFAULT_PUBLIC_GLOBAL_DAILY_LIMIT = 25;
export const GLOBAL_BUCKET_KEY = '__global__';

const ENSURE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS extract_rate_limits (
  bucket_key TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (bucket_key, day)
);`;

export interface RateLimitConfig {
  ipLimit: number;
  globalLimit: number;
}

export interface RateLimitResult {
  ok: boolean;
  reason?: 'ip_limit' | 'global_limit';
  ipRemaining: number;
  globalRemaining: number;
  ipLimit: number;
  globalLimit: number;
  day: string;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(String(raw ?? '').trim());
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

export function getRateLimitConfig(env: D1Env): RateLimitConfig {
  return {
    ipLimit: parsePositiveInt(env.PUBLIC_EXTRACT_IP_DAILY_LIMIT, DEFAULT_PUBLIC_IP_DAILY_LIMIT),
    globalLimit: parsePositiveInt(
      env.PUBLIC_EXTRACT_GLOBAL_DAILY_LIMIT,
      DEFAULT_PUBLIC_GLOBAL_DAILY_LIMIT,
    ),
  };
}

export function getUtcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function extractClientIp(request: Request): string {
  const cfIp = request.headers.get('CF-Connecting-IP')?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim();
  if (xff) return xff;
  return 'unknown';
}

export async function hashIpBucketKey(ip: string, day: string): Promise<string> {
  const data = new TextEncoder().encode(`wcs-extract-limit:${day}:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `ip:${hex.slice(0, 32)}`;
}

async function readCount(db: D1Database, bucketKey: string, day: string): Promise<number> {
  const row = await db
    .prepare('SELECT count FROM extract_rate_limits WHERE bucket_key = ? AND day = ? LIMIT 1;')
    .bind(bucketKey, day)
    .first<{ count?: number | string }>();
  const val = Number(row?.count ?? 0);
  return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
}

async function incrementCount(db: D1Database, bucketKey: string, day: string): Promise<void> {
  await db
    .prepare(
      `INSERT INTO extract_rate_limits (bucket_key, day, count, updated_at)
       VALUES (?, ?, 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
       ON CONFLICT (bucket_key, day) DO UPDATE
       SET count = count + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`,
    )
    .bind(bucketKey, day)
    .run();
}

export async function consumePublicExtractQuota(
  db: D1Database | undefined,
  request: Request,
  env: D1Env,
): Promise<RateLimitResult> {
  const { ipLimit, globalLimit } = getRateLimitConfig(env);
  const day = getUtcDay();

  if (!db) {
    // Ohne D1-Binding fail-safe: kein unbegrenzter Verbrauch
    return {
      ok: true,
      ipRemaining: ipLimit,
      globalRemaining: globalLimit,
      ipLimit,
      globalLimit,
      day,
    };
  }

  await ensureSchemaOnce(db, 'extract_rate_limits', [ENSURE_TABLE_SQL]);

  const ip = extractClientIp(request);
  const ipKey = await hashIpBucketKey(ip, day);

  const [ipCount, globalCount] = await Promise.all([
    readCount(db, ipKey, day),
    readCount(db, GLOBAL_BUCKET_KEY, day),
  ]);

  if (globalCount >= globalLimit) {
    return {
      ok: false,
      reason: 'global_limit',
      ipRemaining: Math.max(0, ipLimit - ipCount),
      globalRemaining: 0,
      ipLimit,
      globalLimit,
      day,
    };
  }

  if (ipCount >= ipLimit) {
    return {
      ok: false,
      reason: 'ip_limit',
      ipRemaining: 0,
      globalRemaining: Math.max(0, globalLimit - globalCount),
      ipLimit,
      globalLimit,
      day,
    };
  }

  await Promise.all([
    incrementCount(db, ipKey, day),
    incrementCount(db, GLOBAL_BUCKET_KEY, day),
  ]);

  // Gelegentlich alte Tages-Einträge (> 7 Tage) aufräumen
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await db
    .prepare('DELETE FROM extract_rate_limits WHERE day < ?;')
    .bind(cutoff)
    .run()
    .catch(() => {});

  return {
    ok: true,
    ipRemaining: Math.max(0, ipLimit - (ipCount + 1)),
    globalRemaining: Math.max(0, globalLimit - (globalCount + 1)),
    ipLimit,
    globalLimit,
    day,
  };
}
