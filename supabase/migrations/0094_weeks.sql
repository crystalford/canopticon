-- This week in Parliament (2026-12-10): each week's arrangement (its stories
-- and their stretches), the joined video's clip id, and the written post
-- drafted for Substack. One row per week, keyed by its Monday.
CREATE TABLE IF NOT EXISTS clip_weeks (
  week TEXT PRIMARY KEY,
  span TEXT NOT NULL,
  clip_id TEXT,
  plan TEXT NOT NULL,
  post TEXT NOT NULL,
  created_at TEXT NOT NULL
);
