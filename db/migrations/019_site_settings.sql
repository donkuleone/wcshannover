-- Migration 019: Einfache Schlüssel-Wert-Einstellungen (z. B. Schwellenwerte der Pinnwand-Landingpages)
CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
