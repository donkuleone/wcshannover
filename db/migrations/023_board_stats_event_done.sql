-- Migration 023: Zähler für erfolgreich vermittelte Einträge (Vergeben / Gefunden) je Event
ALTER TABLE board_stats_event ADD COLUMN done_count INTEGER NOT NULL DEFAULT 0;
