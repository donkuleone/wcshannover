#!/usr/bin/env node
/**
 * Bereinigt abgelaufene bzw. abgeschlossene Pinnwand-Einträge in Cloudflare D1
 * und schreibt vorher anonyme Summenzahlen in `board_stats_monthly` & `board_stats_event` (ohne PII).
 *
 * Regeln:
 * - Abgelaufene Events ohne Meldung (`event_end_date < heute`, `report_count = 0`): sofort löschen.
 * - Abgelaufene Events mit Meldung (`report_count > 0`): 7 Tage nach Event-Ende löschen.
 * - Einträge ohne `event_end_date` (z. B. wiederkehrende Socials/Kurse):
 *   nach `NO_END_DATE_TTL_DAYS` (Standard 30 Tage, optional via `site_settings.board_no_end_date_ttl_days`) löschen
 *   bzw. mit Meldung nach `ttlDays + 7` Tagen.
 * - Erledigte/entfernte Einträge ohne Meldung (`status IN ('done', 'removed')`, `report_count = 0`): sofort löschen.
 *
 * Aufruf:  node scripts/cleanup-board-d1.mjs [--dry-run]
 * Env:     CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID
 */

const DEFAULT_NO_END_DATE_TTL_DAYS = 30;
const NO_END_DATE_TTL_SETTING_KEY = 'board_no_end_date_ttl_days';
const REPORTED_GRACE_DAYS = 7;
const FIRST_REMINDER_DAYS = 10;
const SECOND_REMINDER_BEFORE_EXPIRY_DAYS = 6;
const DATED_EVENT_MIN_DAYS_LEFT_FOR_REMINDER = 5;

const dryRun = process.argv.includes('--dry-run');
const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
const adminApiToken = String(process.env.ADMIN_API_TOKEN || '').trim();
const adminApiBaseUrl = String(process.env.ADMIN_API_BASE_URL || 'https://sugarpush.dance')
  .trim()
  .replace(/\/+$/g, '');

const TIMER_BASE_EXPR = 'COALESCE(last_confirmed_at, created_at)';

const CLEANUP_WHERE = `(
  (event_end_date != '' AND event_end_date < ? AND report_count = 0)
  OR (event_end_date != '' AND date(event_end_date, '+${REPORTED_GRACE_DAYS} days') < ? AND report_count > 0)
  OR (event_end_date = '' AND date(${TIMER_BASE_EXPR}, ?) < ? AND report_count = 0)
  OR (event_end_date = '' AND date(${TIMER_BASE_EXPR}, ?) < ? AND report_count > 0)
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

async function resolveNoEndDateTtlDays() {
  try {
    const res = await query(
      `SELECT value FROM site_settings WHERE key = ? LIMIT 1;`,
      [NO_END_DATE_TTL_SETTING_KEY],
    );
    const raw = String(res.results?.[0]?.value ?? '').trim();
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 365) {
      return parsed;
    }
  } catch {
    // Fallback auf Standardwert, falls site_settings noch nicht existiert.
  }
  return DEFAULT_NO_END_DATE_TTL_DAYS;
}

async function notifyExpiredFallbackPost(postId, ttlDays) {
  const res = await fetch(`${adminApiBaseUrl}/api/admin/board`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminApiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ id: postId, action: 'notify_expired', ttlDays }),
  });
  return res.ok;
}

async function notifyReminderForPost(postId, ttlDays, daysLive) {
  const res = await fetch(`${adminApiBaseUrl}/api/admin/board`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminApiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ id: postId, action: 'notify_reminder', ttlDays, daysLive }),
  });
  return res.ok;
}

async function main() {
  if (!accountId || !apiToken || !databaseId) {
    console.log('ℹ Cloudflare D1 Credentials fehlen – Pinnwand-Cleanup übersprungen.');
    return;
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const noEndDateTtlDays = await resolveNoEndDateTtlDays();
  const cleanupParams = [
    todayIso,
    todayIso,
    `+${noEndDateTtlDays} days`,
    todayIso,
    `+${noEndDateTtlDays + REPORTED_GRACE_DAYS} days`,
    todayIso,
  ];

  await query(`CREATE TABLE IF NOT EXISTS board_stats_monthly (
    month TEXT NOT NULL,
    board_type TEXT NOT NULL,
    direction TEXT NOT NULL,
    outcome TEXT NOT NULL,
    post_count INTEGER NOT NULL DEFAULT 0,
    report_count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (month, board_type, direction, outcome)
  );`);

  await query(`CREATE TABLE IF NOT EXISTS board_stats_event (
    event_id TEXT NOT NULL,
    board_type TEXT NOT NULL,
    direction TEXT NOT NULL,
    post_count INTEGER NOT NULL DEFAULT 0,
    done_count INTEGER NOT NULL DEFAULT 0,
    report_count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (event_id, board_type, direction)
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
    cleanupParams,
  );

  const eventPreview = await query(
    `SELECT event_id,
            board_type,
            direction,
            COUNT(*) AS post_count,
            SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done_count,
            SUM(report_count) AS report_count
     FROM board_posts
     WHERE ${CLEANUP_WHERE}
     GROUP BY event_id, board_type, direction;`,
    cleanupParams,
  );

  const buckets = preview.results || [];
  const eventBuckets = eventPreview.results || [];
  const totalPosts = buckets.reduce((sum, r) => sum + Number(r.post_count || 0), 0);

  if (totalPosts === 0) {
    console.log(`✓ Pinnwand-Cleanup (${todayIso}): keine abgelaufenen oder geschlossenen Einträge zu bereinigen.`);
  } else if (dryRun) {
    console.log(`[dry-run] Würde ${totalPosts} Pinnwand-Eintrag/Einträge in ${buckets.length} Monats- und ${eventBuckets.length} Event-Statistik-Bucket(s) aggregieren und löschen.`);
  } else {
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

    for (const eb of eventBuckets) {
      if (!eb.event_id) continue;
      await query(
        `INSERT INTO board_stats_event (event_id, board_type, direction, post_count, done_count, report_count)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(event_id, board_type, direction)
         DO UPDATE SET
           post_count = post_count + excluded.post_count,
           done_count = done_count + excluded.done_count,
           report_count = report_count + excluded.report_count;`,
        [
          eb.event_id,
          eb.board_type,
          eb.direction,
          Number(eb.post_count || 0),
          Number(eb.done_count || 0),
          Number(eb.report_count || 0),
        ],
      );
    }

    // Nutzer:innen informieren, deren Eintrag über den 30-Tage-Fallback (ohne Enddatum) gelöscht wird.
    let notifiedCount = 0;
    if (adminApiToken) {
      const ttlCandidates = await query(
        `SELECT id FROM board_posts
         WHERE event_end_date = ''
           AND status NOT IN ('done', 'removed')
           AND (
             (date(${TIMER_BASE_EXPR}, ?) < ? AND report_count = 0)
             OR (date(${TIMER_BASE_EXPR}, ?) < ? AND report_count > 0)
           );`,
        [
          `+${noEndDateTtlDays} days`,
          todayIso,
          `+${noEndDateTtlDays + REPORTED_GRACE_DAYS} days`,
          todayIso,
        ],
      );
      for (const row of ttlCandidates.results || []) {
        if (!row?.id) continue;
        try {
          const ok = await notifyExpiredFallbackPost(row.id, noEndDateTtlDays);
          if (ok) notifiedCount += 1;
        } catch {
          // Best-Effort: Datenschutz-Löschung darf bei Mail-Fehler nicht blockiert werden.
        }
      }
    }

    const del = await query(
      `DELETE FROM board_posts WHERE ${CLEANUP_WHERE};`,
      cleanupParams,
    );

    const deletedCount = Number(del.meta?.changes ?? totalPosts);
    console.log(`✓ Pinnwand-Cleanup (${todayIso}, TTL ohne Enddatum: ${noEndDateTtlDays}d): ${totalPosts} Eintrag/Einträge anonym aggregiert (${eventBuckets.length} Event-Buckets), ${notifiedCount} Hinweis-Mail(s) gesendet, ${deletedCount} Zeile(n) gelöscht.`);
  }

  // Aktive Einträge freundlich nachfragen ("Noch aktuell?"):
  // - Ohne Enddatum: 1× nach Tag 10, 2× nach Tag (ttlDays - 6) = Tag 24 bei 30d TTL.
  // - Mit Enddatum: 1× nach Tag 10, sofern das Event noch >= 5 Tage entfernt ist.
  if (adminApiToken) {
    try {
      const secondReminderDay = Math.max(FIRST_REMINDER_DAYS + 1, noEndDateTtlDays - SECOND_REMINDER_BEFORE_EXPIRY_DAYS);
      const reminderCandidates = await query(
        `SELECT id,
                CAST(MAX(1, round(julianday(?) - julianday(substr(created_at, 1, 10)))) AS INTEGER) AS days_live
         FROM board_posts
         WHERE status = 'active'
           AND (
             (
               event_end_date = ''
               AND (
                 (COALESCE(reminder_count, 0) = 0 AND date(${TIMER_BASE_EXPR}, '+${FIRST_REMINDER_DAYS} days') <= ?)
                 OR (COALESCE(reminder_count, 0) = 1 AND date(${TIMER_BASE_EXPR}, '+${secondReminderDay} days') <= ?)
               )
               AND date(${TIMER_BASE_EXPR}, ?) >= ?
             )
             OR (
               event_end_date != ''
               AND COALESCE(reminder_count, 0) = 0
               AND date(created_at, '+${FIRST_REMINDER_DAYS} days') <= ?
               AND date(event_end_date, '-${DATED_EVENT_MIN_DAYS_LEFT_FOR_REMINDER} days') >= ?
             )
           );`,
        [
          todayIso,
          todayIso,
          todayIso,
          `+${noEndDateTtlDays} days`,
          todayIso,
          todayIso,
          todayIso,
        ],
      );
      const list = reminderCandidates.results || [];
      if (dryRun) {
        if (list.length > 0) {
          console.log(`[dry-run] Würde ${list.length} Erinnerungs-Mail(s) senden.`);
        }
      } else {
        let remindedCount = 0;
        for (const row of list) {
          if (!row?.id) continue;
          try {
            const ok = await notifyReminderForPost(row.id, noEndDateTtlDays, Number(row.days_live || FIRST_REMINDER_DAYS));
            if (ok) remindedCount += 1;
          } catch {
            // Best-Effort
          }
        }
        if (remindedCount > 0) {
          console.log(`✓ Pinnwand-Erinnerungen (${todayIso}): ${remindedCount} Nachfrage-Mail(s) gesendet.`);
        }
      }
    } catch (err) {
      console.log(`ℹ Pinnwand-Erinnerungen übersprungen: ${err instanceof Error ? err.message : err}`);
    }
  }
}

main().catch((err) => {
  console.error('✗ Pinnwand-Cleanup fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
