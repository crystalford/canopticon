-- Supercuts (2026-12-08): every exchange one member had in Question Period,
-- back to back, beside the day's clips. 'clip' for a moment, 'supercut' for
-- the joined exchanges.
ALTER TABLE clip_moments ADD COLUMN kind TEXT NOT NULL DEFAULT 'clip';
