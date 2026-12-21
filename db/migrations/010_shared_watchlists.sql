-- Migration 010: Geteilte Merklisten als Kurzlinks (/planer/?s=<code>)
-- Hinweis: Automatisches Aufräumen ungenutzter/abgelaufener Listen wird bewusst
-- noch nicht aktiviert und bei Bedarf später ergänzt (siehe docs/backlog.md).
CREATE TABLE IF NOT EXISTS shared_watchlists (
  code TEXT PRIMARY KEY,
  content_hash TEXT NOT NULL UNIQUE,
  event_ids_json TEXT NOT NULL,
  event_count INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  last_accessed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_shared_watchlists_last_accessed
  ON shared_watchlists (last_accessed_at);
