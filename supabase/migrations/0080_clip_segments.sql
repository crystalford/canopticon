-- The daily editor (2026-12-08): a cut can be several stretches of one
-- recording (an exchange, or a thread on one subject). Each stretch's
-- caption times and sentences as planned, and its start and length once cut.
ALTER TABLE clip_moments ADD COLUMN segments TEXT;
