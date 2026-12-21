-- Migration 009: Pro-Radar Änderungs- & Löschanträge inkl. Double-Opt-In & Rate-Limits
CREATE TABLE IF NOT EXISTS pro_edit_requests (
  id TEXT PRIMARY KEY,
  pro_slug TEXT NOT NULL,
  pro_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('division', 'bio', 'homeBase', 'source', 'other', 'remove')),
  message TEXT NOT NULL,
  source_url TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'de',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('awaiting_confirmation', 'pending', 'done', 'rejected')),
  confirm_token_hash TEXT,
  token_expires_at TEXT,
  confirmed_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT NOT NULL DEFAULT '',
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_pro_edit_requests_status_created
  ON pro_edit_requests (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pro_edit_requests_slug_status
  ON pro_edit_requests (pro_slug, status);

CREATE INDEX IF NOT EXISTS idx_pro_edit_requests_confirm_token
  ON pro_edit_requests (confirm_token_hash);

CREATE TABLE IF NOT EXISTS pro_edit_rate_limits (
  bucket_key TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (bucket_key, day)
);
