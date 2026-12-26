-- Migration 027: Strukturierte Kursfelder (optional, denormalisiert auf events)
-- Siehe docs/kurs-ausweitung-eu.md §9 (finalisierte Schritt-1-Spezifikation, 26.12.2026).
--
-- Anwenden (z. B. Remote):
--   npx wrangler d1 execute sugarpush-events --remote --file=db/migrations/027_course_fields.sql

ALTER TABLE events ADD COLUMN course_weekday TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN course_start_time TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN course_end_time TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN course_level TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN course_format TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN course_entry TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN course_partner TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN course_language TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN last_verified_at TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN verify_status TEXT NOT NULL DEFAULT '';
