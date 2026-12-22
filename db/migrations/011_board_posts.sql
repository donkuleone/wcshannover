-- Migration 011: Einheitliche Pinnwand (Ticketweitergabe + Anmeldepartner:in / Pair Up)
-- Heimat: sugarpush.dance (auf wcs-hannover.de nur stiller Zähl-Chip-Link bei > 0 Einträgen).
-- Datenmodell ist modular für spätere Erweiterungen (z. B. ride | roomie), die aktuell zurückgestellt sind.
CREATE TABLE IF NOT EXISTS board_posts (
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
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'done', 'reported', 'removed')),
  confirm_token_hash TEXT,
  manage_token_hash TEXT,
  event_end_date TEXT NOT NULL DEFAULT '',
  report_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  confirmed_at TEXT,
  closed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_board_posts_event_status
  ON board_posts (event_id, status);

CREATE INDEX IF NOT EXISTS idx_board_posts_status_created
  ON board_posts (status, created_at);

CREATE INDEX IF NOT EXISTS idx_board_posts_confirm_token
  ON board_posts (confirm_token_hash);

CREATE INDEX IF NOT EXISTS idx_board_posts_manage_token
  ON board_posts (manage_token_hash);
