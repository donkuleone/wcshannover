-- Migration 030: Add composite status index and expression indexes matching LOWER()/UPPER() queries in /api/events and /api/feed.ics
CREATE INDEX IF NOT EXISTS idx_events_status_datum ON events (status, datum, titel);
CREATE INDEX IF NOT EXISTS idx_events_lower_status_datum ON events (LOWER(status), datum, titel);
CREATE INDEX IF NOT EXISTS idx_events_lower_region ON events (LOWER(region));
CREATE INDEX IF NOT EXISTS idx_events_lower_kategorie ON events (LOWER(kategorie));
CREATE INDEX IF NOT EXISTS idx_events_upper_country ON events (UPPER(country_code));
