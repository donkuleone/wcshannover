-- Cloudflare D1 (SQLite) Schema für WCS Hannover & Sugar Push
-- Betriebsmodell: Google-Sheet-Hybrid (Sheet bleibt Pflege- & Freigabe-UI;
-- scripts/sync-d1.mjs spiegelt public/data/events.json idempotent nach D1).
--
-- Schema anwenden (einmalig nach Erstellung der D1-Datenbank):
--   npx wrangler d1 execute sugarpush-events --remote --file=db/schema.sql

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'aktiv',
  datum TEXT NOT NULL DEFAULT '',
  end_datum TEXT NOT NULL DEFAULT '',
  uhrzeit TEXT NOT NULL DEFAULT '',
  titel TEXT NOT NULL,
  kategorie TEXT NOT NULL DEFAULT 'sonstiges',
  region TEXT NOT NULL DEFAULT '',
  region_label TEXT NOT NULL DEFAULT '',
  distance_km INTEGER,
  country_code TEXT NOT NULL DEFAULT '',
  ort TEXT NOT NULL DEFAULT '',
  veranstalter TEXT NOT NULL DEFAULT '',
  preis TEXT NOT NULL DEFAULT '',
  quelle TEXT NOT NULL DEFAULT '',
  beschreibung TEXT NOT NULL DEFAULT '',
  hinzugefuegt_am TEXT NOT NULL DEFAULT '',
  wsdc INTEGER NOT NULL DEFAULT 0 CHECK (wsdc IN (0, 1)),
  pro INTEGER NOT NULL DEFAULT 0 CHECK (pro IN (0, 1)),
  inkl_party TEXT NOT NULL DEFAULT '',
  parent_id TEXT NOT NULL DEFAULT '',
  mitgliedschaft TEXT NOT NULL DEFAULT '',
  mitgliedschaft_quelle TEXT NOT NULL DEFAULT '',
  hotel_url TEXT NOT NULL DEFAULT '',
  trainer TEXT NOT NULL DEFAULT '',
  ticket_status TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  anmeldung_modus TEXT NOT NULL DEFAULT '',
  location_details TEXT NOT NULL DEFAULT '',
  highlight TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  anmeldung TEXT NOT NULL DEFAULT '',
  wiederholung TEXT NOT NULL DEFAULT '',
  lat REAL,
  lng REAL,
  coord_source TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Indizes für schnelle Filter-Abfragen in /api/events
CREATE INDEX IF NOT EXISTS idx_events_datum ON events (datum, titel);
CREATE INDEX IF NOT EXISTS idx_events_kategorie ON events (kategorie);
CREATE INDEX IF NOT EXISTS idx_events_region ON events (region);
CREATE INDEX IF NOT EXISTS idx_events_country ON events (country_code);
CREATE INDEX IF NOT EXISTS idx_events_wsdc ON events (wsdc);
CREATE INDEX IF NOT EXISTS idx_events_pro ON events (pro);
CREATE INDEX IF NOT EXISTS idx_events_parent_id ON events (parent_id);

-- Metadaten zum letzten erfolgreichen Sync (für /api/health & Monitoring)
CREATE TABLE IF NOT EXISTS sync_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Eingangs-Warteschlange für neue Event-Meldungen (ersetzt künftig status='prüfen' im Sheet)
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  titel TEXT NOT NULL,
  datum TEXT NOT NULL DEFAULT '',
  end_datum TEXT NOT NULL DEFAULT '',
  ort TEXT NOT NULL DEFAULT '',
  veranstalter TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL,
  submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  reviewed_at TEXT,
  reviewed_by TEXT NOT NULL DEFAULT '',
  review_note TEXT NOT NULL DEFAULT '',
  published_event_id TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions (status, submitted_at DESC);

-- Temporäre Flyer-Anhänge zu offenen Event-Meldungen (werden nach Freigabe/Ablehnung gelöscht)
CREATE TABLE IF NOT EXISTS submission_flyers (
  submission_id TEXT PRIMARY KEY,
  mime_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- WhatsApp-Beitrittsanfragen (ersetzt künftig Tab "WhatsApp" im Sheet)
CREATE TABLE IF NOT EXISTS whatsapp_requests (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'offen' CHECK (status IN ('offen', 'eingeladen', 'erledigt')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  club_level TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_whatsapp_status ON whatsapp_requests (status, created_at DESC);

-- Sync-Protokoll (ersetzt künftig Tab "SyncLog" im Sheet)
CREATE TABLE IF NOT EXISTS sync_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  source TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'keine_aenderungen', 'fehler')),
  added INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0,
  removed INTEGER NOT NULL DEFAULT 0,
  total_count INTEGER NOT NULL DEFAULT 0,
  summary TEXT NOT NULL DEFAULT '',
  details_url TEXT NOT NULL DEFAULT ''
);

-- Event-Übersetzungen (Option A: eigene Tabelle, events-Tabelle & Sheet-Spiegel A–AH bleiben unverändert)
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

