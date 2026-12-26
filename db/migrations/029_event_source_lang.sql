-- Migration 029: Quellsprache pro Event/Kurs (source_lang)
-- Siehe docs/mehrsprachigkeit.md §9 (Hub-and-Spoke-Strategie, 26.12.2026).
-- Bestehende Beschreibungen sind auf Deutsch verfasst → idempotenter Backfill 'de'.

ALTER TABLE events ADD COLUMN source_lang TEXT NOT NULL DEFAULT '';
UPDATE events SET source_lang = 'de' WHERE source_lang = '';
