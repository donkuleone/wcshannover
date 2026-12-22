-- Migration 013: Anonyme Monats-Nutzungsstatistiken für die Pinnwand (ohne personenbezogene Daten)
CREATE TABLE IF NOT EXISTS board_stats_monthly (
  month TEXT NOT NULL,
  board_type TEXT NOT NULL,
  direction TEXT NOT NULL,
  outcome TEXT NOT NULL,
  post_count INTEGER NOT NULL DEFAULT 0,
  report_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (month, board_type, direction, outcome)
);
