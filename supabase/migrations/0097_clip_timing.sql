-- The timing score (2026-12-10): 0 to 2 points added to the editor's posting
-- score when a cut's subject is in today's headlines and few or no stories
-- today quote its speaker on it, with the reason in words.
ALTER TABLE clip_moments ADD COLUMN post_timing INTEGER;
ALTER TABLE clip_moments ADD COLUMN timing_why TEXT;
