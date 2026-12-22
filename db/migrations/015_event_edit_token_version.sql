-- Macht Magic-Edit-Links für Events per HMAC-SHA-256 deterministisch ableitbar.
-- Durch `token_version` erzeugt `rotate` trotz Ableitung weiterhin einen komplett neuen Token.
-- Vor dem ersten echten Mailversand eingeführt; keine Abwärtskompatibilität zu Zufalls-Tokens nötig.

ALTER TABLE event_edit_tokens ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1;
