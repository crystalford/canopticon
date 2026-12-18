-- Ranking by what travelled (2026-12-18, clips/rank.ts): two things the
-- editor marks on every cut (a real clash; an opening on the strong line),
-- and the networks a cut went to as an exploration pick.
ALTER TABLE clip_moments ADD COLUMN f_clash INTEGER;
ALTER TABLE clip_moments ADD COLUMN f_open INTEGER;
ALTER TABLE clip_moments ADD COLUMN explored TEXT;
