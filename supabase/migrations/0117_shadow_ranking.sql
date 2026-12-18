-- The new ranking run beside the old (2026-12-18, clips/shadow.ts): the
-- points what people watch on YouTube and search on Google would have given
-- each cut when it was cut, and why. They change nothing; they are compared
-- with what the posted clips drew.
ALTER TABLE clip_moments ADD COLUMN shadow_pts INTEGER;
ALTER TABLE clip_moments ADD COLUMN shadow_why TEXT;
ALTER TABLE clip_moments ADD COLUMN shadow_at TEXT;
