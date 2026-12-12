-- Each check the clipper makes (2026-12-11, the author: the Clips page gave
-- "no indication of what's happening"): when it started and ended, the one
-- source it looked at if it was a Check now, and what it said, line by line.
CREATE TABLE IF NOT EXISTS clip_checks (
  id TEXT PRIMARY KEY,
  started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TEXT,
  only TEXT,
  lines TEXT,
  error TEXT
);
CREATE INDEX IF NOT EXISTS clip_checks_started ON clip_checks(started_at);
