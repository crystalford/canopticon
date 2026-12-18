-- A quote title beside each cut's headline (2026-12-17): the speaker's own
-- line, word for word, for comparing quote titles against summary titles on
-- YouTube (clips/title-test.ts).
ALTER TABLE clip_moments ADD COLUMN title_quote TEXT;
