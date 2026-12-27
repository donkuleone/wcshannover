-- Migration 031: Optionale kuratierte YouTube-Highlight-Links auf Einzelprofilen (ohne Embed / ohne Cookie-Banner)
-- Format: JSON-Array [{ "title": "...", "url": "https://www.youtube.com/watch?v=...", "year": "2026", "kind": "recent"|"classic" }]

ALTER TABLE pro_profiles ADD COLUMN video_highlights TEXT NOT NULL DEFAULT '[]';
