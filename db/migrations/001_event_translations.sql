-- Migration 001: Tabelle für Event-Übersetzungen (Option A)
-- Anwenden (einmalig):
--   npx wrangler d1 execute sugarpush-events --remote --file=db/migrations/001_event_translations.sql

CREATE TABLE IF NOT EXISTS event_translations (
  event_id TEXT NOT NULL,
  lang TEXT NOT NULL CHECK (lang IN ('en')),
  beschreibung TEXT NOT NULL DEFAULT '',
  highlight TEXT NOT NULL DEFAULT '',
  mitgliedschaft TEXT NOT NULL DEFAULT '',
  preis TEXT NOT NULL DEFAULT '',
  source_hash TEXT NOT NULL DEFAULT '',
  is_manual INTEGER NOT NULL DEFAULT 0 CHECK (is_manual IN (0, 1)),
  provider TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (event_id, lang)
);

CREATE INDEX IF NOT EXISTS idx_event_translations_lang ON event_translations (lang);
