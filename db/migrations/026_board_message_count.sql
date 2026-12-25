-- Migration 026: Anonymer Anfrage-Zähler je Pinnwand-Eintrag (nur erfolgreich versendete Nachrichten)
-- Keine Speicherung von Absender-E-Mails oder Nachrichteninhalten.
ALTER TABLE board_posts ADD COLUMN message_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE board_posts ADD COLUMN last_message_at TEXT;

ALTER TABLE board_stats_monthly ADD COLUMN message_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE board_stats_event ADD COLUMN message_count INTEGER NOT NULL DEFAULT 0;
