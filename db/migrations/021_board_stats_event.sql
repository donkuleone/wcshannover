-- Migration 021: Anonyme Pro-Event-Statistiken für die Pinnwand (ohne personenbezogene Daten)
CREATE TABLE IF NOT EXISTS board_stats_event (
  event_id TEXT NOT NULL,
  board_type TEXT NOT NULL,
  direction TEXT NOT NULL,
  post_count INTEGER NOT NULL DEFAULT 0,
  report_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (event_id, board_type, direction)
);
