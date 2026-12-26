/**
 * D1-basiertes Rate-Limiting für die Pinnwand (/api/board, /api/board-action).
 * Speichert ausschließlich SHA-256-gehashte IPs/E-Mails bzw. anonyme Post-IDs.
 */
import { ENSURE_BOARD_RATE_LIMITS_TABLE_SQL, type BoardLocale } from '../../src/lib/board.ts';
import { ensureSchemaOnce } from './_ensureSchema.ts';
import { extractClientIp } from './_extractRateLimit.ts';
import type { D1Database, D1Env } from './_types.ts';

export const DEFAULT_BOARD_CREATE_IP_DAILY_LIMIT = 5;
export const DEFAULT_BOARD_CREATE_EMAIL_HOURLY_LIMIT = 2;
export const DEFAULT_BOARD_MSG_POST_DAILY_LIMIT = 8;
export const DEFAULT_BOARD_MSG_SENDER_POST_DAILY_LIMIT = 1;
export const DEFAULT_BOARD_MSG_IP_HOURLY_LIMIT = 10;
export const DEFAULT_BOARD_REPORT_IP_DAILY_LIMIT = 10;

export interface BoardLimitConfig {
  createIpDaily: number;
  createEmailHourly: number;
  msgPostDaily: number;
  msgSenderPostDaily: number;
  msgIpHourly: number;
  reportIpDaily: number;
}

export interface BoardLimitResult {
  ok: boolean;
  reason?: string;
  error?: string;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(String(raw ?? '').trim());
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

export function getBoardLimitConfig(env: D1Env): BoardLimitConfig {
  return {
    createIpDaily: parsePositiveInt(env.BOARD_CREATE_IP_DAILY_LIMIT, DEFAULT_BOARD_CREATE_IP_DAILY_LIMIT),
    createEmailHourly: parsePositiveInt(
      env.BOARD_CREATE_EMAIL_HOURLY_LIMIT,
      DEFAULT_BOARD_CREATE_EMAIL_HOURLY_LIMIT,
    ),
    msgPostDaily: parsePositiveInt(env.BOARD_MSG_POST_DAILY_LIMIT, DEFAULT_BOARD_MSG_POST_DAILY_LIMIT),
    msgSenderPostDaily: parsePositiveInt(
      env.BOARD_MSG_SENDER_POST_DAILY_LIMIT,
      DEFAULT_BOARD_MSG_SENDER_POST_DAILY_LIMIT,
    ),
    msgIpHourly: parsePositiveInt(env.BOARD_MSG_IP_HOURLY_LIMIT, DEFAULT_BOARD_MSG_IP_HOURLY_LIMIT),
    reportIpDaily: parsePositiveInt(env.BOARD_REPORT_IP_DAILY_LIMIT, DEFAULT_BOARD_REPORT_IP_DAILY_LIMIT),
  };
}

export function getUtcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getUtcHour(now = new Date()): string {
  return now.toISOString().slice(0, 13);
}

export async function hashKey(prefix: string, windowKey: string, value: string): Promise<string> {
  const data = new TextEncoder().encode(`wcs-board-limit:${prefix}:${windowKey}:${value}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `${prefix}:${hex.slice(0, 32)}`;
}

async function ensureTable(db: D1Database): Promise<void> {
  await ensureSchemaOnce(db, 'board_rate_limits', [ENSURE_BOARD_RATE_LIMITS_TABLE_SQL]);
}

async function readCount(db: D1Database, bucketKey: string, windowKey: string): Promise<number> {
  const row = await db
    .prepare('SELECT count FROM board_rate_limits WHERE bucket_key = ? AND window_key = ? LIMIT 1;')
    .bind(bucketKey, windowKey)
    .first<{ count?: number | string }>();
  const val = Number(row?.count ?? 0);
  return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
}

async function incrementCount(db: D1Database, bucketKey: string, windowKey: string): Promise<void> {
  await db
    .prepare(
      `INSERT INTO board_rate_limits (bucket_key, window_key, count, updated_at)
       VALUES (?, ?, 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
       ON CONFLICT (bucket_key, window_key) DO UPDATE
       SET count = count + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`,
    )
    .bind(bucketKey, windowKey)
    .run();
}

async function pruneOldWindows(db: D1Database): Promise<void> {
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await db
    .prepare('DELETE FROM board_rate_limits WHERE window_key < ?;')
    .bind(cutoff)
    .run()
    .catch(() => {});
}

export async function consumeBoardCreateQuota(
  db: D1Database,
  request: Request,
  env: D1Env,
  emailNormalized: string,
  locale: BoardLocale,
): Promise<BoardLimitResult> {
  const limits = getBoardLimitConfig(env);
  await ensureTable(db);

  const day = getUtcDay();
  const hour = getUtcHour();
  const ip = extractClientIp(request);

  const [ipKey, emailKey] = await Promise.all([
    hashKey('create-ip', day, ip),
    hashKey('create-email', hour, emailNormalized),
  ]);

  const [ipCount, emailCount] = await Promise.all([
    readCount(db, ipKey, day),
    readCount(db, emailKey, hour),
  ]);

  if (emailCount >= limits.createEmailHourly) {
    return {
      ok: false,
      reason: 'create_email_hourly',
      error:
        locale === 'en'
          ? 'Please wait a bit before creating another post with this email address.'
          : 'Bitte warte kurz, bevor du mit dieser E-Mail-Adresse einen weiteren Eintrag erstellst.',
    };
  }

  if (ipCount >= limits.createIpDaily) {
    return {
      ok: false,
      reason: 'create_ip_daily',
      error:
        locale === 'en'
          ? 'Daily limit reached for new board posts. Please try again tomorrow.'
          : 'Das Tageslimit für neue Pinnwand-Einträge ist erreicht. Bitte versuche es morgen erneut.',
    };
  }

  await Promise.all([
    incrementCount(db, ipKey, day),
    incrementCount(db, emailKey, hour),
  ]);
  await pruneOldWindows(db);

  return { ok: true };
}

export async function consumeBoardMessageQuota(
  db: D1Database,
  request: Request,
  env: D1Env,
  postId: string,
  senderEmailNormalized: string,
  locale: BoardLocale,
): Promise<BoardLimitResult> {
  const limits = getBoardLimitConfig(env);
  await ensureTable(db);

  const day = getUtcDay();
  const hour = getUtcHour();
  const ip = extractClientIp(request);

  const postKey = `msg-post:${postId}`;
  const [ipKey, senderPostKey] = await Promise.all([
    hashKey('msg-ip', hour, ip),
    hashKey('msg-sp', day, `${postId}:${senderEmailNormalized}`),
  ]);

  const [postCount, senderPostCount, ipCount] = await Promise.all([
    readCount(db, postKey, day),
    readCount(db, senderPostKey, day),
    readCount(db, ipKey, hour),
  ]);

  if (senderPostCount >= limits.msgSenderPostDaily) {
    return {
      ok: false,
      reason: 'msg_sender_post_daily',
      error:
        locale === 'en'
          ? 'You have already sent a message to this post today.'
          : 'Du hast zu diesem Eintrag heute bereits eine Nachricht gesendet.',
    };
  }

  if (postCount >= limits.msgPostDaily) {
    return {
      ok: false,
      reason: 'msg_post_daily',
      error:
        locale === 'en'
          ? 'This post has already received many inquiries today. Please try again tomorrow.'
          : 'Dieser Eintrag hat heute bereits viele Anfragen erhalten – bitte probiere es morgen erneut.',
    };
  }

  if (ipCount >= limits.msgIpHourly) {
    return {
      ok: false,
      reason: 'msg_ip_hourly',
      error:
        locale === 'en'
          ? 'Too many messages sent recently. Please try again in a little while.'
          : 'Du hast in kurzer Zeit viele Nachrichten gesendet. Bitte versuche es später erneut.',
    };
  }

  await Promise.all([
    incrementCount(db, postKey, day),
    incrementCount(db, senderPostKey, day),
    incrementCount(db, ipKey, hour),
  ]);
  await pruneOldWindows(db);

  return { ok: true };
}

export async function consumeBoardReportQuota(
  db: D1Database,
  request: Request,
  env: D1Env,
  locale: BoardLocale,
): Promise<BoardLimitResult> {
  const limits = getBoardLimitConfig(env);
  await ensureTable(db);

  const day = getUtcDay();
  const ip = extractClientIp(request);
  const ipKey = await hashKey('report-ip', day, ip);

  const ipCount = await readCount(db, ipKey, day);
  if (ipCount >= limits.reportIpDaily) {
    return {
      ok: false,
      reason: 'report_ip_daily',
      error:
        locale === 'en'
          ? 'Daily limit reached for reports. Please try again tomorrow.'
          : 'Das Tageslimit für Meldungen ist erreicht. Bitte versuche es morgen erneut.',
    };
  }

  await incrementCount(db, ipKey, day);
  await pruneOldWindows(db);

  return { ok: true };
}
