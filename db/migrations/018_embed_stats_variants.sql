-- Migration 018: Embed-Nutzung je Darstellungsform (board | nudge | nudge:tickets | nudge:partners), anonym & datensparsam
CREATE TABLE IF NOT EXISTS embed_stats_variant_daily (
  day TEXT NOT NULL,
  event_id TEXT NOT NULL,
  embed_host TEXT NOT NULL,
  variant TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  last_seen_at TEXT NOT NULL,
  PRIMARY KEY (day, event_id, embed_host, variant)
);

CREATE INDEX IF NOT EXISTS idx_embed_stats_variant_daily_host
  ON embed_stats_variant_daily (embed_host, day DESC);
