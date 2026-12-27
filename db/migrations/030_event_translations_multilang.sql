-- Migration 030: event_translations für Mehrsprachigkeit (EN, DE, FR, PL) erweitern
-- Ersetzt das bisherige CHECK (lang IN ('en')) ohne Datenverlust.
-- Bestehende EN-Übersetzungen und der Index idx_event_translations_lang bleiben erhalten.

PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS event_translations_new (
  event_id TEXT NOT NULL,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'de', 'fr', 'pl')),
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

INSERT INTO event_translations_new (
  event_id, lang, beschreibung, highlight, mitgliedschaft, preis,
  source_hash, is_manual, provider, updated_at
)
SELECT
  event_id, lang, beschreibung, highlight, mitgliedschaft, preis,
  source_hash, is_manual, provider, updated_at
FROM event_translations;

DROP TABLE event_translations;
ALTER TABLE event_translations_new RENAME TO event_translations;
CREATE INDEX IF NOT EXISTS idx_event_translations_lang ON event_translations (lang);

PRAGMA foreign_keys = ON;
