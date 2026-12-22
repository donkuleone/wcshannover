-- Migration 014: Erweitert Pinnwand-Status um 'paused' und fügt D1-Rate-Limiting-Tabelle hinzu.
-- Alle Bucket-Keys in `board_rate_limits` sind ausschließlich SHA-256-Hashes oder anonyme Post-IDs.

CREATE TABLE IF NOT EXISTS board_posts_new (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  board_type TEXT NOT NULL CHECK (board_type IN ('ticket', 'pairup')),
  direction TEXT NOT NULL CHECK (direction IN ('offer', 'seek')),
  ticket_kind TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT '',
  price TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'paused', 'done', 'reported', 'removed')),
  confirm_token_hash TEXT,
  manage_token_hash TEXT,
  event_end_date TEXT NOT NULL DEFAULT '',
  report_count INTEGER NOT NULL DEFAULT 0,
  last_report_reason TEXT NOT NULL DEFAULT '',
  last_reported_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  confirmed_at TEXT,
  closed_at TEXT
);

INSERT INTO board_posts_new (
  id, event_id, board_type, direction, ticket_kind, role, level, price, note,
  display_name, email, email_normalized, locale, status, confirm_token_hash, manage_token_hash,
  event_end_date, report_count, last_report_reason, last_reported_at,
  created_at, updated_at, confirmed_at, closed_at
)
SELECT
  id, event_id, board_type, direction, ticket_kind, role, level, price, note,
  display_name, email, email_normalized, locale, status, confirm_token_hash, manage_token_hash,
  event_end_date, report_count, last_report_reason, last_reported_at,
  created_at, updated_at, confirmed_at, closed_at
FROM board_posts;

DROP TABLE board_posts;

ALTER TABLE board_posts_new RENAME TO board_posts;

CREATE INDEX IF NOT EXISTS idx_board_posts_event_status
  ON board_posts (event_id, status);

CREATE INDEX IF NOT EXISTS idx_board_posts_status_created
  ON board_posts (status, created_at);

CREATE INDEX IF NOT EXISTS idx_board_posts_confirm_token
  ON board_posts (confirm_token_hash);

CREATE INDEX IF NOT EXISTS idx_board_posts_manage_token
  ON board_posts (manage_token_hash);

CREATE TABLE IF NOT EXISTS board_rate_limits (
  bucket_key TEXT NOT NULL,
  window_key TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (bucket_key, window_key)
);
