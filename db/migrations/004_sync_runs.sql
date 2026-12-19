-- Migration 004: Run-Analytics (Admin-Dashboard)
-- sync_runs         – ein Datensatz je Crawl-/Prompt-Lauf (dauerhaft, wenige hundert Bytes je Lauf)
-- event_changes     – schlankes Änderungsprotokoll je Event-Mutation (nur Feldnamen, keine Texte; dauerhaft, ~200 B/Zeile)
-- dataset_snapshots – wöchentlicher Bestands-/Qualitäts-Schnappschuss (nur aggregierte Zahlen)
-- Anwenden (einmalig):
--   npx wrangler d1 execute sugarpush-events --remote --file=db/migrations/004_sync_runs.sql
-- Hinweis: Die Admin-API funktioniert auch VOR dieser Migration (Protokollierung wird dann übersprungen).

CREATE TABLE IF NOT EXISTS sync_runs (
  run_id TEXT PRIMARY KEY,
  source TEXT NOT NULL DEFAULT '',
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  finished_at TEXT,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'ok', 'keine_aenderungen', 'fehler')),
  created INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0,
  enriched INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  reactivated INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0,
  errors INTEGER NOT NULL DEFAULT 0,
  urls_checked INTEGER,
  active_total_after INTEGER,
  duration_ms INTEGER,
  summary TEXT NOT NULL DEFAULT '',
  details_url TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  tokens_in INTEGER,
  tokens_out INTEGER,
  cost_estimate REAL
);

CREATE INDEX IF NOT EXISTS idx_sync_runs_started ON sync_runs (started_at);
CREATE INDEX IF NOT EXISTS idx_sync_runs_source ON sync_runs (source, started_at);

CREATE TABLE IF NOT EXISTS event_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  run_id TEXT,
  source TEXT NOT NULL DEFAULT '',
  event_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'enrich', 'archive', 'reactivate', 'delete')),
  fields TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  scope TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_event_changes_run ON event_changes (run_id);
CREATE INDEX IF NOT EXISTS idx_event_changes_at ON event_changes (at);
CREATE INDEX IF NOT EXISTS idx_event_changes_event ON event_changes (event_id);

CREATE TABLE IF NOT EXISTS dataset_snapshots (
  week TEXT PRIMARY KEY,
  taken_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  active_total INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL DEFAULT '{}'
);
