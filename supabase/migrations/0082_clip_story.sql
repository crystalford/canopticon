-- The story a clip belongs to (2026-12-09): a short running subject
-- ("Stellantis", "Bill C-39") that groups clips on the Videos page.
ALTER TABLE clip_moments ADD COLUMN story TEXT;
