-- Migration 012: Speichert letzten Meldegrund und Zeitpunkt für Admin-Moderation der Pinnwand
ALTER TABLE board_posts ADD COLUMN last_report_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE board_posts ADD COLUMN last_reported_at TEXT;
