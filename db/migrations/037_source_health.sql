-- 037_source_health.sql
-- Leichtgewichtige Quellen-Gesundheitstabelle für Bestandspflege (maintain_*) & Discovery-Radar.
-- Trennt "live erreichbar" (last_ok_at) sauber von "inhaltlich geändert/neues Event" (last_update_at),
-- erkennt technisch tote Quellen (consecutive_errors >= 5) und eingeschlafene Seiten (>= 365 Tage),
-- und hält sie über monatliche Herzschlag-Checks (30 Tage) reaktivierbar.

CREATE TABLE IF NOT EXISTS source_health (
  domain TEXT PRIMARY KEY,
  cluster TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'stale_1y', 'broken', 'paused')),
  last_checked_at TEXT,
  last_ok_at TEXT,
  last_update_at TEXT,
  last_error_at TEXT,
  last_http_status INTEGER,
  consecutive_errors INTEGER NOT NULL DEFAULT 0,
  diagnosis TEXT NOT NULL DEFAULT '',
  flagged_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_source_health_cluster_status
  ON source_health (cluster, status);

CREATE INDEX IF NOT EXISTS idx_source_health_status_checked
  ON source_health (status, last_checked_at);
