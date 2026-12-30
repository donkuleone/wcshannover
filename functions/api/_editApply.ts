/**
 * Serverseitige Helfer für Magic-Edit-Link-Änderungen (Direkt-Übernahme, Vertrauen, Revert).
 */
import { buildUpsertEventQuery, type D1EventRow } from '../../src/lib/d1.ts';
import {
  normalizeAdminEventInput,
  parseSubmissionRow,
  resolveStableEventSlugForUpsert,
} from '../../src/lib/d1Admin.ts';
import { isValidEmailAddress } from '../../src/lib/d1Submit.ts';
import {
  DEFAULT_HERO_LIVE_EDITS_PER_DAY,
  DEFAULT_LIVE_EDITS_PER_DAY,
  DEFAULT_TRUST_MIN_APPROVED,
  AUTO_REVIEWER,
  countApprovedFirstSubmissions,
  evaluateTrust,
  normalizeEmailForTrust,
  emailDomain,
  registrableDomain,
  type TrustDecision,
} from '../../src/lib/editTrust.ts';
import { buildChangeRecord, loadExistingEvent, runWithChangeLog } from './_runLog.ts';
import { ensureSchemaOnce } from './_ensureSchema.ts';
import type { D1Database, D1Env } from './_types.ts';

export const ENSURE_TRUSTED_SENDERS_SQL = `CREATE TABLE IF NOT EXISTS trusted_senders (
  type TEXT NOT NULL,
  value TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'trusted',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  revoked_at TEXT,
  PRIMARY KEY (type, value)
);`;

export async function ensureTrustedSendersTable(db: D1Database): Promise<void> {
  await ensureSchemaOnce(db, 'trusted_senders', [ENSURE_TRUSTED_SENDERS_SQL]);
}

export function parsePositiveInt(value: unknown, fallback: number): number {
  const n = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Wendet Feldänderungen auf ein bestehendes Event an (Upsert inkl. Änderungsprotokoll `edit_link`).
 * Redaktionelle/interne Felder (wsdc, pro, Koordinaten, Übersetzungen …) bleiben unverändert.
 */
export async function applyEventFieldChanges(
  db: D1Database,
  eventId: string,
  changes: Record<string, string>,
  options: { statusOverride?: string } = {},
): Promise<
  | { ok: true; row: D1EventRow; before: Record<string, unknown> }
  | { ok: false; error: string; notFound?: boolean }
> {
  const existing = await loadExistingEvent(db, eventId);
  if (!existing) return { ok: false, error: `Event "${eventId}" nicht gefunden.`, notFound: true };

  const base: Record<string, unknown> = {
    ...existing,
    endDatum: existing.end_datum ?? existing.endDatum,
    regionLabel: existing.region_label ?? existing.regionLabel,
  };
  const normalized = normalizeAdminEventInput({
    ...base,
    ...changes,
    id: eventId,
    status: options.statusOverride ?? existing.status ?? 'aktiv',
  });
  if (!normalized.ok) return { ok: false, error: normalized.error };

  const slugResolution = resolveStableEventSlugForUpsert(existing, normalized.row, '');
  normalized.row.slug = slugResolution.slug;

  const { sql, params } = buildUpsertEventQuery(normalized.row);
  const changeRec = buildChangeRecord(existing, normalized.row as unknown as Record<string, unknown>, {
    runId: null,
    source: 'edit_link',
  });
  await runWithChangeLog(db, db.prepare(sql).bind(...params), changeRec);
  return { ok: true, row: normalized.row, before: existing };
}

/** E-Mail der ursprünglichen, freigegebenen Erst-Meldung (nicht der Änderungsmeldungen). */
export async function resolveSubmitterEmail(db: D1Database, eventId: string): Promise<string> {
  const result = await db
    .prepare(
      "SELECT payload_json FROM submissions WHERE published_event_id = ? AND status = 'approved' ORDER BY reviewed_at ASC LIMIT 20;",
    )
    .bind(eventId)
    .all<{ payload_json: string }>();
  for (const row of result.results || []) {
    const sub = parseSubmissionRow({ payload_json: row.payload_json });
    if (sub.payload.isEdit === true) continue;
    const email = String(sub.payload.submitterEmail || '').trim();
    if (email && isValidEmailAddress(email)) return email;
  }
  return '';
}

export async function loadTrustDecision(
  db: D1Database,
  env: D1Env,
  params: { email: string; eventWebsite: string },
): Promise<TrustDecision> {
  const email = String(params.email || '').trim();
  if (!email) {
    return { trusted: false, blocked: false, hero: false, reason: 'none', approvedCount: 0 };
  }
  await ensureTrustedSendersTable(db);

  const normalizedEmail = normalizeEmailForTrust(email);
  const domainReg = registrableDomain(emailDomain(email));
  const listRes = await db
    .prepare(
      `SELECT type, value, level FROM trusted_senders
       WHERE revoked_at IS NULL AND ((type = 'email' AND value = ?) OR (type = 'domain' AND value = ?));`,
    )
    .bind(normalizedEmail, domainReg)
    .all<{ type: string; value: string; level: string }>();
  const entries = listRes.results || [];
  let listed: 'trusted' | 'blocked' | 'admin' | null = null;
  if (entries.some((e) => e.level === 'blocked')) listed = 'blocked';
  else if (entries.some((e) => e.level === 'admin' && e.type === 'email')) listed = 'admin';
  else if (entries.some((e) => e.level === 'trusted')) listed = 'trusted';

  const approvedRes = await db
    .prepare(
      "SELECT payload_json, published_event_id FROM submissions WHERE status = 'approved' AND published_event_id <> '' LIMIT 3000;",
    )
    .all<{ payload_json: string; published_event_id: string }>();
  const approvedCount = countApprovedFirstSubmissions(
    (approvedRes.results || []).map((row) => ({
      payload: parseSubmissionRow({ payload_json: row.payload_json }).payload,
      publishedEventId: row.published_event_id,
    })),
    email,
  );

  return evaluateTrust({
    email,
    eventWebsite: params.eventWebsite,
    approvedCount,
    minApproved: parsePositiveInt(env.EDIT_TRUST_MIN_APPROVED, DEFAULT_TRUST_MIN_APPROVED),
    listed,
  });
}

export async function isLiveEditRateLimited(
  db: D1Database,
  env: D1Env,
  eventId: string,
  now = new Date(),
  isHero = false,
): Promise<boolean> {
  const since = new Date(now.getTime() - 24 * 3_600_000).toISOString();
  const row = await db
    .prepare(
      'SELECT COUNT(*) AS c FROM submissions WHERE reviewed_by = ? AND published_event_id = ? AND submitted_at > ?;',
    )
    .bind(AUTO_REVIEWER, eventId, since)
    .first<{ c: number }>();
  const limit = isHero
    ? parsePositiveInt(env.EDIT_HERO_LIVE_LIMIT_PER_DAY, DEFAULT_HERO_LIVE_EDITS_PER_DAY)
    : parsePositiveInt(env.EDIT_LIVE_LIMIT_PER_DAY, DEFAULT_LIVE_EDITS_PER_DAY);
  return Number(row?.c ?? 0) >= limit;
}
