-- Migration 032: Index on event_changes (UPPER(country), at) for fast country-level freshness aggregation in /api/admin/analytics
CREATE INDEX IF NOT EXISTS idx_event_changes_country_at ON event_changes (UPPER(country), at);
