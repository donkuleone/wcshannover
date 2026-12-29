-- Migration 033: Indexes reducing D1 rows_read for run housekeeping, geocoding, and board queries
CREATE INDEX IF NOT EXISTS idx_sync_runs_status_started ON sync_runs (status, started_at);
CREATE INDEX IF NOT EXISTS idx_events_needs_geocode ON events (status, datum, id) WHERE status = 'aktiv' AND (lat IS NULL OR lng IS NULL OR distance_km IS NULL);
CREATE INDEX IF NOT EXISTS idx_board_posts_active_end ON board_posts (status, event_end_date, created_at DESC);
