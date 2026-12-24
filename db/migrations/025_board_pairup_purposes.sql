-- Mehrfachauswahl für den Zweck von Partner:in-Einträgen (`registration`, `strictly`, `hangout`),
-- sortiert & kommagetrennt gespeichert (leer bei `ticket`).
ALTER TABLE board_posts ADD COLUMN pairup_purposes TEXT NOT NULL DEFAULT '';

-- Bestehende Partner:in-Einträge einmalig befüllen (Susanne erwähnt im alten Freitext explizit Strictly).
UPDATE board_posts SET pairup_purposes = 'registration,strictly' WHERE id = 'bp_922e602434694a47' AND board_type = 'pairup' AND pairup_purposes = '';
UPDATE board_posts SET pairup_purposes = 'strictly' WHERE id = 'bp_02ec525a8b563a1e' AND board_type = 'pairup' AND pairup_purposes = '';
UPDATE board_posts SET pairup_purposes = 'strictly' WHERE id = 'bp_4adf6b2888ffbded' AND board_type = 'pairup' AND pairup_purposes = '';
UPDATE board_posts SET pairup_purposes = 'registration,hangout' WHERE id = 'bp_4b10410dd756aa00' AND board_type = 'pairup' AND pairup_purposes = '';
UPDATE board_posts SET pairup_purposes = 'hangout' WHERE id = 'bp_0872bb581f11a92a' AND board_type = 'pairup' AND pairup_purposes = '';
UPDATE board_posts SET pairup_purposes = 'registration' WHERE board_type = 'pairup' AND pairup_purposes = '';
