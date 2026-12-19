-- Migration 005: Vertrauenswürdige Absender für Magic-Edit-Links (Trust first)
-- type  = 'domain' (z. B. kressler.de) | 'email' (z. B. rolf@example.org, Gmail-Aliase normalisiert)
-- level = 'trusted' (Änderungen der Stufe B gehen direkt live) | 'blocked' (alles nur über Prüfung)
-- Anwenden (einmalig, läuft sonst automatisch über db-migrate.yml):
--   npx wrangler d1 execute sugarpush-events --remote --file=db/migrations/005_trusted_senders.sql

CREATE TABLE IF NOT EXISTS trusted_senders (
  type TEXT NOT NULL,
  value TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'trusted',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  revoked_at TEXT,
  PRIMARY KEY (type, value)
);
