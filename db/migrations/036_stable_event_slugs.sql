-- Migration 036: Persistente Event-Slugs (`events.slug`) & automatische 301-Redirects (`event_slug_redirects`)
-- Verhindert 404-Wellen bei späteren Datums-, Orts- oder Titel-Korrekturen aktiver Events.

ALTER TABLE events ADD COLUMN slug TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_events_slug ON events (slug) WHERE slug != '';

CREATE TABLE IF NOT EXISTS event_slug_redirects (
  old_slug TEXT PRIMARY KEY,
  new_slug TEXT NOT NULL,
  event_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_event_slug_redirects_new ON event_slug_redirects (new_slug);
