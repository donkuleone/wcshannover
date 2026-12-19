-- Migration 002: Rate-Limiting für öffentliche Flyer-/URL-KI-Extraktion
-- Speichert nur gehashte IPs (SHA-256) pro UTC-Tag sowie einen __global__-Zähler.
-- Anwenden (einmalig):
--   npx wrangler d1 execute sugarpush-events --remote --file=db/migrations/002_extract_rate_limits.sql

CREATE TABLE IF NOT EXISTS extract_rate_limits (
  bucket_key TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (bucket_key, day)
);

CREATE INDEX IF NOT EXISTS idx_extract_rate_limits_day ON extract_rate_limits (day);
