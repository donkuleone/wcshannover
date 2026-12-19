-- Migration 003: Magic-Edit-Links für Veranstalter / Orga-Teams (SHA-256-Token-Hashes)
-- Speichert niemals Klartext-Tokens, nur den SHA-256-Hash.
-- Anwenden (einmalig):
--   npx wrangler d1 execute sugarpush-events --remote --file=db/migrations/003_event_edit_tokens.sql

CREATE TABLE IF NOT EXISTS event_edit_tokens (
  token_hash TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL DEFAULT '',
  published_event_id TEXT NOT NULL,
  source_brand TEXT NOT NULL DEFAULT 'hannover',
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  last_used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_event_edit_tokens_event
  ON event_edit_tokens (published_event_id);
