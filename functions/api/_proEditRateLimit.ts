/**
 * D1-basiertes Rate-Limiting & Tabellen-Sicherstellung für Pro-Radar
 * Änderungs- und Löschanträge (analog zu `_extractRateLimit.ts`).
 * Speichert ausschließlich SHA-256-gehashte IPs/E-Mails mit Tages-Salt.
 */
import {
  getProEditRateLimitConfig,
  sha256Hex,
  type ProEditRateLimitConfig,
} from '../../src/lib/proEditRequests.ts';
import { ensureSchemaOnce } from './_ensureSchema.ts';
import { extractClientIp, GLOBAL_BUCKET_KEY, getUtcDay } from './_extractRateLimit.ts';
import type { D1Database, D1Env } from './_types.ts';

export const ENSURE_PRO_EDIT_REQUESTS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS pro_edit_requests (
  id TEXT PRIMARY KEY,
  pro_slug TEXT NOT NULL,
  pro_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('division', 'bio', 'homeBase', 'source', 'other', 'remove')),
  message TEXT NOT NULL,
  source_url TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'de',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('awaiting_confirmation', 'pending', 'done', 'rejected')),
  confirm_token_hash TEXT,
  token_expires_at TEXT,
  confirmed_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT NOT NULL DEFAULT '',
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);`;

export const ENSURE_PRO_EDIT_RATE_LIMITS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS pro_edit_rate_limits (
  bucket_key TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (bucket_key, day)
);`;

export async function ensureProEditTables(db: D1Database): Promise<void> {
  await ensureSchemaOnce(db, 'pro_edit_tables', [
    ENSURE_PRO_EDIT_REQUESTS_TABLE_SQL,
    ENSURE_PRO_EDIT_RATE_LIMITS_TABLE_SQL,
  ]);
}

export async function hashProIpBucketKey(ip: string, day: string): Promise<string> {
  const hex = await sha256Hex(`wcs-pro-edit-ip:${day}:${ip}`);
  return `ip:${hex.slice(0, 32)}`;
}

export async function hashProEmailBucketKey(emailNormalized: string, day: string): Promise<string> {
  const hex = await sha256Hex(`wcs-pro-edit-email:${day}:${emailNormalized}`);
  return `email:${hex.slice(0, 32)}`;
}

async function readLimitCount(db: D1Database, bucketKey: string, day: string): Promise<number> {
  const row = await db
    .prepare('SELECT count FROM pro_edit_rate_limits WHERE bucket_key = ? AND day = ? LIMIT 1;')
    .bind(bucketKey, day)
    .first<{ count?: number | string }>();
  const val = Number(row?.count ?? 0);
  return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
}

async function incrementLimitCount(db: D1Database, bucketKey: string, day: string): Promise<void> {
  await db
    .prepare(
      `INSERT INTO pro_edit_rate_limits (bucket_key, day, count, updated_at)
       VALUES (?, ?, 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
       ON CONFLICT (bucket_key, day) DO UPDATE
       SET count = count + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`,
    )
    .bind(bucketKey, day)
    .run();
}

export interface ProEditQuotaResult {
  ok: boolean;
  reason?: 'ip_limit' | 'global_limit' | 'email_limit';
  config: ProEditRateLimitConfig;
  day: string;
  ipUsed: number;
  globalUsed: number;
  emailUsed: number;
}

export async function consumeProEditQuota(
  db: D1Database | undefined,
  request: Request,
  env: D1Env,
  emailNormalized?: string,
): Promise<ProEditQuotaResult> {
  const config = getProEditRateLimitConfig(env);
  const day = getUtcDay();

  if (!db) {
    return {
      ok: true,
      config,
      day,
      ipUsed: 0,
      globalUsed: 0,
      emailUsed: 0,
    };
  }

  await ensureProEditTables(db);
  const ip = extractClientIp(request);
  const ipKey = await hashProIpBucketKey(ip, day);
  const emailKey = emailNormalized ? await hashProEmailBucketKey(emailNormalized, day) : null;

  const [ipCount, globalCount, emailCount] = await Promise.all([
    readLimitCount(db, ipKey, day),
    readLimitCount(db, GLOBAL_BUCKET_KEY, day),
    emailKey ? readLimitCount(db, emailKey, day) : Promise.resolve(0),
  ]);

  if (globalCount >= config.globalDailyLimit) {
    return { ok: false, reason: 'global_limit', config, day, ipUsed: ipCount, globalUsed: globalCount, emailUsed: emailCount };
  }
  if (ipCount >= config.ipDailyLimit) {
    return { ok: false, reason: 'ip_limit', config, day, ipUsed: ipCount, globalUsed: globalCount, emailUsed: emailCount };
  }
  if (emailKey && emailCount >= config.emailDailyLimit) {
    return { ok: false, reason: 'email_limit', config, day, ipUsed: ipCount, globalUsed: globalCount, emailUsed: emailCount };
  }

  const writes = [
    incrementLimitCount(db, ipKey, day),
    incrementLimitCount(db, GLOBAL_BUCKET_KEY, day),
  ];
  if (emailKey) writes.push(incrementLimitCount(db, emailKey, day));
  await Promise.all(writes);

  // Alte Zähler (> 7 Tage) direkt mitaufräumen
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await db
    .prepare('DELETE FROM pro_edit_rate_limits WHERE day < ?;')
    .bind(cutoff)
    .run()
    .catch(() => {});

  return {
    ok: true,
    config,
    day,
    ipUsed: ipCount + 1,
    globalUsed: globalCount + 1,
    emailUsed: emailKey ? emailCount + 1 : 0,
  };
}

export async function readProEditTodayUsage(
  db: D1Database,
  day = getUtcDay(),
): Promise<{ globalUsed: number; ipBucketsToday: number; emailBucketsToday: number }> {
  await db.prepare(ENSURE_PRO_EDIT_RATE_LIMITS_TABLE_SQL).run();
  const [globalCount, rows] = await Promise.all([
    readLimitCount(db, GLOBAL_BUCKET_KEY, day),
    db
      .prepare('SELECT bucket_key FROM pro_edit_rate_limits WHERE day = ?;')
      .bind(day)
      .all<{ bucket_key: string }>(),
  ]);
  let ipBucketsToday = 0;
  let emailBucketsToday = 0;
  for (const r of rows.results || []) {
    if (r.bucket_key.startsWith('ip:')) ipBucketsToday += 1;
    else if (r.bucket_key.startsWith('email:')) emailBucketsToday += 1;
  }
  return { globalUsed: globalCount, ipBucketsToday, emailBucketsToday };
}
