-- Migration 006: Community-Hero-Anfragen (technisch: author_admin)
-- Autor:innen mit freigegebener Meldung können über ihren Bearbeitungs-Link den Hero-Status beantragen.
-- Freigabe setzt trusted_senders (type = 'email', level = 'admin'); siehe docs/autoren-admin.md & docs/community-heroes.md.
-- Wird automatisch über db-migrate.yml angewendet (Tabelle wird zusätzlich zur Laufzeit per CREATE TABLE IF NOT EXISTS angelegt).

CREATE TABLE IF NOT EXISTS author_admin_requests (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  name TEXT NOT NULL,
  organisation TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'de',
  source_brand TEXT NOT NULL DEFAULT 'hannover',
  source_event_id TEXT NOT NULL DEFAULT '',
  url_risk TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  decided_at TEXT,
  decided_by TEXT NOT NULL DEFAULT '',
  decision_note TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_author_admin_requests_status ON author_admin_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_author_admin_requests_email ON author_admin_requests (email_normalized, created_at DESC);
