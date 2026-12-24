-- Optionale gespeicherte Satz-Variante (0..19) für die automatische Pinnwand-Kurzbeschreibung.
-- NULL bedeutet Fallback auf den deterministischen FNV-1a-Hash aus `id`.
ALTER TABLE board_posts ADD COLUMN summary_variant INTEGER;
