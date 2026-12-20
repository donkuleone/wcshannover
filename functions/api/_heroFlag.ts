/**
 * Pflege des öffentlichen Hero-Badges (`events.hero`, Migration 008).
 * Das Flag steht bewusst NICHT in `D1_EVENT_COLUMNS` (generischer Upsert), sondern wird hier separat und
 * fehlertolerant gesetzt – fehlt die Spalte noch (Migration nicht angewendet), passiert einfach nichts.
 * Regel: Badge an allen Events, deren freigegebene Erst-Meldung von einer Community-Hero-Adresse stammt.
 */
import { parseSubmissionRow } from '../../src/lib/d1Admin.ts';
import { normalizeEmailForTrust } from '../../src/lib/editTrust.ts';
import { ensureTrustedSendersTable } from './_editApply.ts';
import type { D1Database } from './_types.ts';

/** Ist die (normalisierte) Adresse aktuell Community Hero (Stufe `admin`, nicht gesperrt)? */
export async function isHeroEmail(db: D1Database, normalizedEmail: string): Promise<boolean> {
  if (!normalizedEmail) return false;
  await ensureTrustedSendersTable(db);
  const res = await db
    .prepare("SELECT level FROM trusted_senders WHERE type = 'email' AND value = ? AND revoked_at IS NULL;")
    .bind(normalizedEmail)
    .all<{ level: string }>();
  const levels = (res.results || []).map((r) => r.level);
  return levels.includes('admin') && !levels.includes('blocked');
}

/** IDs aller Events, deren freigegebene Erst-Meldung von dieser Adresse stammt. */
export async function eventIdsForSubmitter(db: D1Database, normalizedEmail: string): Promise<string[]> {
  const rows = await db
    .prepare(
      "SELECT payload_json, published_event_id FROM submissions WHERE status = 'approved' AND published_event_id <> '' LIMIT 3000;",
    )
    .all<{ payload_json: string; published_event_id: string }>();
  const ids = new Set<string>();
  for (const row of rows.results || []) {
    const payload = parseSubmissionRow({ payload_json: row.payload_json }).payload;
    if (payload.isEdit === true) continue;
    if (normalizeEmailForTrust(payload.submitterEmail) === normalizedEmail) ids.add(row.published_event_id);
  }
  return [...ids];
}

export async function setHeroFlag(db: D1Database, eventIds: string[], hero: boolean): Promise<number> {
  let changed = 0;
  for (let i = 0; i < eventIds.length; i += 40) {
    const chunk = eventIds.slice(i, i + 40);
    const placeholders = chunk.map(() => '?').join(', ');
    const result = await db
      .prepare(`UPDATE events SET hero = ? WHERE id IN (${placeholders});`)
      .bind(hero ? 1 : 0, ...chunk)
      .run();
    changed += Number(result.meta?.changes ?? 0);
  }
  return changed;
}

/** Gleicht das Badge aller Events dieser Adresse mit dem aktuellen Hero-Status ab (Freischaltung/Entzug). */
export async function syncHeroFlagForEmail(db: D1Database, email: string): Promise<number> {
  try {
    const normalized = normalizeEmailForTrust(email);
    if (!normalized) return 0;
    const hero = await isHeroEmail(db, normalized);
    const ids = await eventIdsForSubmitter(db, normalized);
    return ids.length > 0 ? await setHeroFlag(db, ids, hero) : 0;
  } catch {
    return 0; // Spalte fehlt (Migration 008 noch nicht angewendet) oder Lesefehler – Badge ist nicht kritisch
  }
}

/** Neu veröffentlichtes Event: Badge setzen, falls die Melder:in Community Hero ist. */
export async function markHeroIfAuthorIsHero(db: D1Database, eventId: string, email: string): Promise<void> {
  try {
    const normalized = normalizeEmailForTrust(email);
    if (normalized && (await isHeroEmail(db, normalized))) await setHeroFlag(db, [eventId], true);
  } catch {
    // siehe oben
  }
}
