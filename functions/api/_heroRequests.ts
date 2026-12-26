/**
 * Serverseitige Helfer für Community-Hero-Anfragen (technisch `author_admin`).
 * Vision: docs/community-heroes.md · Umsetzung: docs/autoren-admin.md
 */
import {
  ENSURE_HERO_REQUESTS_TABLE_SQL,
  evaluateHeroEligibility,
  type HeroEligibility,
} from '../../src/lib/heroRequest.ts';
import { normalizeEmailForTrust, type TrustDecision } from '../../src/lib/editTrust.ts';
import { ensureSchemaOnce } from './_ensureSchema.ts';
import type { D1Database } from './_types.ts';

export async function ensureHeroRequestsTable(db: D1Database): Promise<void> {
  await ensureSchemaOnce(db, 'author_admin_requests', [ENSURE_HERO_REQUESTS_TABLE_SQL]);
}

export type HeroRequestUiStatus = 'ready' | 'pending' | 'cooldown' | 'unavailable' | 'hero';

export interface HeroState {
  status: HeroRequestUiStatus;
  retryAfterDays?: number;
  eligibility: HeroEligibility;
}

/** Zustand der Hero-Beantragung für die Person hinter einem Edit-Link (E-Mail der Erst-Meldung). */
export async function loadHeroState(
  db: D1Database,
  email: string,
  decision: Pick<TrustDecision, 'hero' | 'blocked'>,
  now = new Date(),
): Promise<HeroState> {
  await ensureHeroRequestsTable(db);
  const normalized = normalizeEmailForTrust(email);
  let hasPending = false;
  let lastRejectedAt: string | null = null;
  if (normalized) {
    const pending = await db
      .prepare("SELECT id FROM author_admin_requests WHERE email_normalized = ? AND status = 'pending' LIMIT 1;")
      .bind(normalized)
      .first<{ id: string }>();
    hasPending = Boolean(pending);
    const rejected = await db
      .prepare(
        "SELECT decided_at FROM author_admin_requests WHERE email_normalized = ? AND status = 'rejected' ORDER BY decided_at DESC LIMIT 1;",
      )
      .bind(normalized)
      .first<{ decided_at: string | null }>();
    lastRejectedAt = rejected?.decided_at ?? null;
  }
  const eligibility = evaluateHeroEligibility({
    hasApprovedSubmission: Boolean(normalized),
    isHero: decision.hero,
    isBlocked: decision.blocked,
    hasPending,
    lastRejectedAt,
    now,
  });
  if (eligibility.ok) return { status: 'ready', eligibility };
  switch (eligibility.reason) {
    case 'already_hero':
      return { status: 'hero', eligibility };
    case 'pending':
      return { status: 'pending', eligibility };
    case 'cooldown':
      return { status: 'cooldown', retryAfterDays: eligibility.retryAfterDays, eligibility };
    default:
      return { status: 'unavailable', eligibility };
  }
}
