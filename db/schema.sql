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
  hero INTEGER NOT NULL DEFAULT 0,
  course_weekday TEXT NOT NULL DEFAULT '',
  course_start_time TEXT NOT NULL DEFAULT '',
  course_end_time TEXT NOT NULL DEFAULT '',
  course_level TEXT NOT NULL DEFAULT '',
  course_format TEXT NOT NULL DEFAULT '',
  course_entry TEXT NOT NULL DEFAULT '',
  course_partner TEXT NOT NULL DEFAULT '',
  course_language TEXT NOT NULL DEFAULT '',
  last_verified_at TEXT NOT NULL DEFAULT '',
  verify_status TEXT NOT NULL DEFAULT '',
  source_lang TEXT NOT NULL DEFAULT '',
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
CREATE INDEX IF NOT EXISTS idx_events_status_datum ON events (status, datum, titel);
CREATE INDEX IF NOT EXISTS idx_events_lower_status_datum ON events (LOWER(status), datum, titel);
CREATE INDEX IF NOT EXISTS idx_events_lower_region ON events (LOWER(region));
CREATE INDEX IF NOT EXISTS idx_events_lower_kategorie ON events (LOWER(kategorie));
CREATE INDEX IF NOT EXISTS idx_events_upper_country ON events (UPPER(country_code));
CREATE INDEX IF NOT EXISTS idx_events_needs_geocode ON events (status, datum, id) WHERE status = 'aktiv' AND (lat IS NULL OR lng IS NULL OR distance_km IS NULL);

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
CREATE INDEX IF NOT EXISTS idx_event_translations_lang ON event_translations (lang);

-- Migration 004: Run-Analytics (Admin-Dashboard)
-- sync_runs         â€“ ein Datensatz je Crawl-/Prompt-Lauf (dauerhaft, wenige hundert Bytes je Lauf)
-- event_changes     â€“ schlankes Ã„nderungsprotokoll je Event-Mutation (nur Feldnamen, keine Texte; dauerhaft, ~200 B/Zeile)
-- dataset_snapshots â€“ wÃ¶chentlicher Bestands-/QualitÃ¤ts-Schnappschuss (nur aggregierte Zahlen)
-- Anwenden (einmalig):
--   npx wrangler d1 execute sugarpush-events --remote --file=db/migrations/004_sync_runs.sql
-- Hinweis: Die Admin-API funktioniert auch VOR dieser Migration (Protokollierung wird dann Ã¼bersprungen).

CREATE TABLE IF NOT EXISTS sync_runs (
  run_id TEXT PRIMARY KEY,
  source TEXT NOT NULL DEFAULT '',
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  finished_at TEXT,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'ok', 'keine_aenderungen', 'fehler')),
  created INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0,
  enriched INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  reactivated INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0,
  errors INTEGER NOT NULL DEFAULT 0,
  urls_checked INTEGER,
  active_total_after INTEGER,
  duration_ms INTEGER,
  summary TEXT NOT NULL DEFAULT '',
  details_url TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  tokens_in INTEGER,
  tokens_out INTEGER,
  cost_estimate REAL
);

CREATE INDEX IF NOT EXISTS idx_sync_runs_started ON sync_runs (started_at);
CREATE INDEX IF NOT EXISTS idx_sync_runs_source ON sync_runs (source, started_at);
CREATE INDEX IF NOT EXISTS idx_sync_runs_status_started ON sync_runs (status, started_at);

CREATE TABLE IF NOT EXISTS event_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  run_id TEXT,
  source TEXT NOT NULL DEFAULT '',
  event_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'enrich', 'archive', 'reactivate', 'delete')),
  fields TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  scope TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_event_changes_run ON event_changes (run_id);
CREATE INDEX IF NOT EXISTS idx_event_changes_at ON event_changes (at);
CREATE INDEX IF NOT EXISTS idx_event_changes_event ON event_changes (event_id);
CREATE INDEX IF NOT EXISTS idx_event_changes_country_at ON event_changes (UPPER(country), at);

CREATE TABLE IF NOT EXISTS dataset_snapshots (
  week TEXT PRIMARY KEY,
  taken_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  active_total INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL DEFAULT '{}'
);


-- Magic-Edit-Links (Migration 003): nur SHA-256-Hash des Tokens, nie Klartext
CREATE TABLE IF NOT EXISTS event_edit_tokens (
  token_hash TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL DEFAULT '',
  published_event_id TEXT NOT NULL,
  source_brand TEXT NOT NULL DEFAULT 'hannover',
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  last_used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_event_edit_tokens_event ON event_edit_tokens (published_event_id);

-- Vertrauenswuerdige / gesperrte Absender fuer Direkt-Aenderungen ueber Edit-Links (Migration 005)
CREATE TABLE IF NOT EXISTS trusted_senders (
  type TEXT NOT NULL,
  value TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'trusted',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  revoked_at TEXT,
  PRIMARY KEY (type, value)
);

-- Community-Hero-Anfragen (Migration 006, technisch author_admin)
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

-- E-Mail-Bestaetigung fuer Community-Hero-Meldungen (Migration 007)
CREATE TABLE IF NOT EXISTS email_verifications (
  token_hash TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_email_verifications_submission ON email_verifications (submission_id);
