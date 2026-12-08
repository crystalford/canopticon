-- A clip's own page (2026-12-08, the author found it thin and odd at the top):
-- a headline naming the subject, a dek saying who asked whom about what, the
-- background a viewer needs, what happens next, and the exchange as turns
-- (speaker, party, words) so the page can show who said what.
ALTER TABLE clip_moments ADD COLUMN headline TEXT;
ALTER TABLE clip_moments ADD COLUMN dek TEXT;
ALTER TABLE clip_moments ADD COLUMN background TEXT;
ALTER TABLE clip_moments ADD COLUMN next TEXT;
ALTER TABLE clip_moments ADD COLUMN turns TEXT;
