-- Migration 016: Anonyme Tages-Nutzungsstatistiken für das Pinnwand-Embed (ohne Cookies, IPs oder PII)
CREATE TABLE IF NOT EXISTS embed_stats_daily (
  day TEXT NOT NULL,
  event_id TEXT NOT NULL,
  embed_host TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  last_mode TEXT NOT NULL DEFAULT 'unknown',
  last_seen_at TEXT NOT NULL,
  PRIMARY KEY (day, event_id, embed_host)
);

CREATE INDEX IF NOT EXISTS idx_embed_stats_daily_host
  ON embed_stats_daily (embed_host, day DESC);

CREATE INDEX IF NOT EXISTS idx_embed_stats_daily_event
  ON embed_stats_daily (event_id, day DESC);
