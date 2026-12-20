-- Migration 007: E-Mail-Bestätigung (Double-Opt-in) für Community Heroes
-- Neue Meldungen eines Community Heroes werden nach Klick auf den Bestätigungs-Link direkt veröffentlicht.
-- Gespeichert wird nur der SHA-256-Hash des Tokens (nie Klartext). Siehe docs/autoren-admin.md, Phase 3.

CREATE TABLE IF NOT EXISTS email_verifications (
  token_hash TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_email_verifications_submission ON email_verifications (submission_id);
