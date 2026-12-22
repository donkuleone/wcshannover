#!/usr/bin/env node
/**
 * Bereinigt abgelaufene bzw. abgeschlossene Pinnwand-Einträge in Cloudflare D1
 * und schreibt vorher anonyme Summenzahlen in `board_stats_monthly` (ohne PII).
 *
 * Regeln:
 * - Abgelaufene Events ohne Meldung (`event_end_date < heute`, `report_count = 0`): sofort löschen.
 * - Abgelaufene Events mit Meldung (`report_count > 0`): 7 Tage nach Event-Ende löschen.
 * - Erledigte/entfernte Einträge ohne Meldung (`status IN ('done', 'removed')`, `report_count = 0`): sofort löschen.
 *
 * Aufruf:  node scripts/cleanup-board-d1.mjs [--dry-run]
 * Env:     CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID
 */

const dryRun = process.argv.includes('--dry-run');
const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();

const CLEANUP_WHERE = `(
  (event_end_date != '' AND event_end_date < ? AND report_count = 0)
  OR (event_end_date != '' AND date(event_end_date, '+7 days') < ? AND report_count > 0)
  OR (status IN ('done', 'removed') AND report_count = 0)
)`;

async function query(sql, params = []) {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, params }),
    },
  );
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    const msg = payload?.errors?.map((e) => e.message).join('; ') || res.statusText;
    throw new Error(`D1 API Fehler (${res.status}): ${msg}`);
  }
  return payload.result?.[0] || { results: [], meta: { changes: 0 } };
}

async function main() {
  if (!accountId || !apiToken || !databaseId) {
    console.log('ℹ Cloudflare D1 Credentials fehlen – Pinnwand-Cleanup übersprungen.');
    return;
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  await query(`CREATE TABLE IF NOT EXISTS board_stats_monthly (
    month TEXT NOT NULL,
    board_type TEXT NOT NULL,
    direction TEXT NOT NULL,
    outcome TEXT NOT NULL,
    post_count INTEGER NOT NULL DEFAULT 0,
    report_count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (month, board_type, direction, outcome)
  );`);

  const preview = await query(
    `SELECT substr(created_at, 1, 7) AS month,
            board_type,
            direction,
            CASE
              WHEN status = 'done' THEN 'done'
              WHEN status = 'removed' THEN 'removed'
              WHEN report_count > 0 THEN 'reported_expired'
              ELSE 'expired'
            END AS outcome,
            COUNT(*) AS post_count,
            SUM(report_count) AS report_count
     FROM board_posts
     WHERE ${CLEANUP_WHERE}
     GROUP BY month, board_type, direction, outcome;`,
    [todayIso, todayIso],
  );

  const buckets = preview.results || [];
  const totalPosts = buckets.reduce((sum, r) => sum + Number(r.post_count || 0), 0);

  if (totalPosts === 0) {
    console.log(`✓ Pinnwand-Cleanup (${todayIso}): keine abgelaufenen oder geschlossenen Einträge zu bereinigen.`);
    return;
  }

  if (dryRun) {
    console.log(`[dry-run] Würde ${totalPosts} Pinnwand-Eintrag/Einträge in ${buckets.length} Statistik-Bucket(s) aggregieren und löschen.`);
    return;
  }

  for (const b of buckets) {
    await query(
      `INSERT INTO board_stats_monthly (month, board_type, direction, outcome, post_count, report_count)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(month, board_type, direction, outcome)
       DO UPDATE SET
         post_count = post_count + excluded.post_count,
         report_count = report_count + excluded.report_count;`,
      [b.month, b.board_type, b.direction, b.outcome, Number(b.post_count || 0), Number(b.report_count || 0)],
    );
  }

  const del = await query(
    `DELETE FROM board_posts WHERE ${CLEANUP_WHERE};`,
    [todayIso, todayIso],
  );

  const deletedCount = Number(del.meta?.changes ?? totalPosts);
  console.log(`✓ Pinnwand-Cleanup (${todayIso}): ${totalPosts} Eintrag/Einträge anonym aggregiert, ${deletedCount} Zeile(n) gelöscht.`);
}

main().catch((err) => {
  console.error('✗ Pinnwand-Cleanup fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
