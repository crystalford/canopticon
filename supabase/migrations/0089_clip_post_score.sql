-- How worth posting a cut is, 1 to 10, with a line saying why (2026-12-09:
-- autopilot had ranked by the editor's list order, and a Member's statement
-- poem came out above a real exchange). Autopilot posts in this order and
-- leaves anything under 5 for the author to post by hand.
ALTER TABLE clip_moments ADD COLUMN post_score INTEGER;
ALTER TABLE clip_moments ADD COLUMN post_why TEXT;
