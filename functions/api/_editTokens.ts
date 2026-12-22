/**
 * Server-Helfer für deterministisch ableitbare Magic-Edit-Links (HMAC-SHA-256 + `token_version`).
 * Nutzt dasselbe Secret (`APP_SECRET`, Legacy-Fallback `BOARD_LINK_SECRET`) wie die Pinnwand.
 */
import { resolveBrandMailMeta } from '../../src/lib/d1Notify.ts';
import {
  ENSURE_EDIT_TOKENS_INDEX_SQL,
  ENSURE_EDIT_TOKENS_TABLE_SQL,
  buildEditQuickActionLinks,
  computeEditTokenExpiry,
  deriveEventEditToken,
  hashEditToken,
  type EditQuickActionLinks,
} from '../../src/lib/editTokens.ts';
import type { D1Database, D1Env } from './_types.ts';

export function getEditLinkSecret(env: D1Env): string {
  return String(env.APP_SECRET || env.BOARD_LINK_SECRET || '').trim();
}

export async function ensureEventEditTokensTable(db: D1Database): Promise<void> {
  await db.prepare(ENSURE_EDIT_TOKENS_TABLE_SQL).run();
  await db.prepare(ENSURE_EDIT_TOKENS_INDEX_SQL).run();
  // Falls die Tabelle vor Migration 015 angelegt wurde, Spalte idempotent ergänzen.
  try {
    await db
      .prepare('ALTER TABLE event_edit_tokens ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1;')
      .run();
  } catch {
    // Spalte existiert bereits.
  }
}

export interface IssuedEventEditToken {
  rawToken: string;
  tokenHash: string;
  version: number;
  expiresAt: string;
  sourceBrand: 'hannover' | 'sugarpush';
  links: EditQuickActionLinks;
}

/**
 * Erzeugt und speichert (nur als SHA-256-Hash) einen neuen ableitbaren Magic-Edit-Token.
 * Erhöht `token_version` automatisch, damit `rotate` immer einen neuen Link liefert.
 */
export async function issueEventEditToken(
  db: D1Database,
  env: D1Env,
  params: {
    eventId: string;
    submissionId?: string;
    sourceBrand?: unknown;
    datum?: string;
    endDatum?: string;
    wiederholung?: string;
    revokeExisting?: boolean;
    nowIso?: string;
  },
): Promise<IssuedEventEditToken | null> {
  const secret = getEditLinkSecret(env);
  if (!secret) return null;

  await ensureEventEditTokensTable(db);
  const nowIso = params.nowIso || new Date().toISOString();
  const brandMeta = resolveBrandMailMeta(params.sourceBrand);

  if (params.revokeExisting) {
    await db
      .prepare(
        'UPDATE event_edit_tokens SET revoked_at = ? WHERE published_event_id = ? AND revoked_at IS NULL;',
      )
      .bind(nowIso, params.eventId)
      .run();
  }

  const verRow = await db
    .prepare('SELECT MAX(token_version) AS max_ver FROM event_edit_tokens WHERE published_event_id = ?;')
    .bind(params.eventId)
    .first<{ max_ver: number | null }>();
  const version = Math.max(0, Number(verRow?.max_ver || 0)) + 1;

  const rawToken = await deriveEventEditToken(params.eventId, version, secret);
  const tokenHash = await hashEditToken(rawToken);
  const expiresAt = computeEditTokenExpiry({
    datum: params.datum,
    endDatum: params.endDatum,
    wiederholung: params.wiederholung,
  });

  await db
    .prepare(
      `INSERT INTO event_edit_tokens (token_hash, submission_id, published_event_id, source_brand, token_version, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
    )
    .bind(tokenHash, params.submissionId || '', params.eventId, brandMeta.brand, version, expiresAt, nowIso)
    .run();

  return {
    rawToken,
    tokenHash,
    version,
    expiresAt,
    sourceBrand: brandMeta.brand,
    links: buildEditQuickActionLinks(brandMeta.baseUrl, rawToken),
  };
}

/**
 * Leitet den aktuell aktiven Magic-Edit-Link für ein Event erneut ab,
 * ohne bestehende Team-Links zu rotieren oder zu sperren.
 */
export async function resolveActiveEventEditLinks(
  db: D1Database,
  env: D1Env,
  params: {
    eventId: string;
    sourceBrand?: unknown;
  },
): Promise<IssuedEventEditToken | null> {
  const secret = getEditLinkSecret(env);
  if (!secret) return null;

  await ensureEventEditTokensTable(db);
  const nowIso = new Date().toISOString();
  const row = await db
    .prepare(
      `SELECT token_hash, source_brand, token_version, expires_at
       FROM event_edit_tokens
       WHERE published_event_id = ?
         AND revoked_at IS NULL
         AND expires_at > ?
       ORDER BY token_version DESC, created_at DESC
       LIMIT 1;`,
    )
    .bind(params.eventId, nowIso)
    .first<{ token_hash: string; source_brand: string; token_version: number; expires_at: string }>();

  if (!row) return null;

  const version = Math.max(1, Number(row.token_version || 1));
  const rawToken = await deriveEventEditToken(params.eventId, version, secret);
  const tokenHash = await hashEditToken(rawToken);
  if (tokenHash !== row.token_hash) return null;

  const brandMeta = resolveBrandMailMeta(params.sourceBrand ?? row.source_brand);
  return {
    rawToken,
    tokenHash,
    version,
    expiresAt: row.expires_at,
    sourceBrand: brandMeta.brand,
    links: buildEditQuickActionLinks(brandMeta.baseUrl, rawToken),
  };
}
