-- Migration 017: Kuratierte Pro-/Trainer-Profile in D1 (statt public/data/pro-profiles.json als Quelle)
-- Die Datei public/data/pro-profiles.json bleibt als Export-Artefakt (scripts/export-d1.mjs, sync-events.yml).
-- Anwenden: Workflow db-migrate.yml oder
--   npx wrangler d1 execute sugarpush-events --remote --file=db/migrations/017_pro_profiles.sql
-- Danach einmalig importieren: node scripts/import-pro-profiles.mjs --sql-out /tmp/pro-profiles.sql
--   und npx wrangler d1 execute sugarpush-events --remote --file=/tmp/pro-profiles.sql

CREATE TABLE IF NOT EXISTS pro_profiles (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  home_base TEXT NOT NULL DEFAULT '',
  wsdc_division TEXT NOT NULL DEFAULT '' CHECK (wsdc_division IN ('', 'Champion', 'All-Star', 'Advanced')),
  tagline_de TEXT NOT NULL DEFAULT '',
  tagline_en TEXT NOT NULL DEFAULT '',
  bio_de TEXT NOT NULL DEFAULT '',
  bio_en TEXT NOT NULL DEFAULT '',
  teaching_focus TEXT NOT NULL DEFAULT '[]',   -- JSON-Array von Strings
  community_voices TEXT NOT NULL DEFAULT '[]', -- JSON-Array {summaryDe, summaryEn, sourceLabel, sourceUrl}
  sources TEXT NOT NULL DEFAULT '[]',          -- JSON-Array von URLs
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  -- Schutz kuratierter Texte: 1 = manuell gepflegt, automatisierte Läufe (Bearer-Token) überschreiben nichts
  is_manual INTEGER NOT NULL DEFAULT 0,
  -- Einzeln gesperrte Felder (kommagetrennte camelCase-Namen, z. B. "bioDe,bioEn")
  locked_fields TEXT NOT NULL DEFAULT '',
  -- Tombstone: 1 = Profil entfernt (Löschantrag); wird nicht exportiert und vom Prompt nicht neu angelegt
  removed INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_pro_profiles_updated ON pro_profiles (updated_at);
