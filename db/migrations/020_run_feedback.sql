-- Migration 020: Strukturiertes Automation-Feedback (`run_feedback`)
-- Erfasst wiederverwendbare Hinweise, Quellenfunde, kaputte URLs, Regel-Lücken und Auffälligkeiten
-- aus geplanten Prompt-Läufen (`sync_runs`), damit sie nicht in Chat-Logs verloren gehen.
-- Anwenden (einmalig):
--   npx wrangler d1 execute sugarpush-events --remote --file=db/migrations/020_run_feedback.sql
-- Hinweis: Die Admin-API funktioniert auch VOR dieser Migration (gibt dann einen klaren 500-Hinweis zurück).

CREATE TABLE IF NOT EXISTS run_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  run_id TEXT,
  source TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('prompt_gap', 'source_discovery', 'source_broken', 'data_anomaly', 'tool_hint')),
  severity TEXT NOT NULL DEFAULT 'hinweis' CHECK (severity IN ('info', 'hinweis', 'wichtig')),
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  target_file TEXT NOT NULL DEFAULT '',
  suggested_change TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'applied', 'dismissed')),
  resolution_note TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_run_feedback_status ON run_feedback (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_run_feedback_source ON run_feedback (source, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_run_feedback_run ON run_feedback (run_id);
