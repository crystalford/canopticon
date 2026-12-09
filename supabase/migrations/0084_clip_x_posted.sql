-- When a clip went out on X (2026-12-09): the same-day posting cap counts it.
ALTER TABLE clip_moments ADD COLUMN x_posted_at TEXT;
