-- Migration 035: Sync-Zeitstempel für automatisierte YouTube-Video-Highlights (docs/pro-youtube-highlights-konzept.md, YT-E6)
-- Ermöglicht deterministische Rotation der ältesten Profile ohne Verfälschung von `updated_at`.

ALTER TABLE pro_profiles ADD COLUMN videos_synced_at TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_pro_profiles_videos_synced ON pro_profiles (videos_synced_at);
