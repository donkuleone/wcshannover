-- Migration 034: WSDC Points Registry Anbindung für Pro- & Trainer-Profile (docs/wsdc-points-konzept.md)
-- wsdc_id: NULL = ungeprüft, 0 = verifiziert kein WSDC-Eintrag, >0 = offizielle WSDC-ID
-- wsdc_match_status: '' | 'auto_verified' | 'manual' | 'ambiguous' | 'not_found'
-- wsdc_candidates_json: JSON-Array von Kandidaten bei 'ambiguous' für Admin-Freigabe
-- wsdc_summary_json: kompaktes JSON (WsdcPointsSummary) für pro-profiles.json & SSG
-- wsdc_synced_at: ISO-Zeitstempel des letzten Abrufs
-- hide_wsdc_points: 1 = Opt-out (Punkte & Historie öffentlich ausblenden)

ALTER TABLE pro_profiles ADD COLUMN wsdc_id INTEGER;
ALTER TABLE pro_profiles ADD COLUMN wsdc_match_status TEXT NOT NULL DEFAULT '';
ALTER TABLE pro_profiles ADD COLUMN wsdc_candidates_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE pro_profiles ADD COLUMN wsdc_summary_json TEXT NOT NULL DEFAULT '';
ALTER TABLE pro_profiles ADD COLUMN wsdc_synced_at TEXT NOT NULL DEFAULT '';
ALTER TABLE pro_profiles ADD COLUMN hide_wsdc_points INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_pro_profiles_wsdc_id ON pro_profiles (wsdc_id);
CREATE INDEX IF NOT EXISTS idx_pro_profiles_wsdc_status ON pro_profiles (wsdc_match_status);
