-- Migration 008: Hero-Badge an Events (Community Hero, anonym)
-- 1 = Event wird von einem Community Hero betreut (gepflegt über Admin-Aktionen, nicht Teil des generischen Event-Upserts).
-- Siehe docs/autoren-admin.md (Phase 4) und docs/community-heroes.md.

ALTER TABLE events ADD COLUMN hero INTEGER NOT NULL DEFAULT 0;
