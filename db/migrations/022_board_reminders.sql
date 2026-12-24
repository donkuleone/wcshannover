-- Migration 022: Erinnerungs- & Bestätigungs-Zeitstempel für aktive Pinnwand-Einträge
ALTER TABLE board_posts ADD COLUMN last_confirmed_at TEXT;
ALTER TABLE board_posts ADD COLUMN last_reminded_at TEXT;
ALTER TABLE board_posts ADD COLUMN reminder_count INTEGER NOT NULL DEFAULT 0;
