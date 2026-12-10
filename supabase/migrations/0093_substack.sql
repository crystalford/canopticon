-- Substack Notes through Buffer (2026-12-10): a clip posted as a Note with
-- the top of the piece behind it. {"id","piece","at"} once posted, or
-- {"failed","at":null} when Buffer refused it.
ALTER TABLE clip_moments ADD COLUMN substack_sent TEXT;
