-- WHAT A REPORT COULD SAY (2026-12-26, src/write/points.ts).
--
-- One row a report: the points its evidence could make, each with the notes
-- that carry it and the strongest case against it from a second reader. While
-- it is being worked out the row says so, and the every-minute check finishes
-- it if the page was closed.
CREATE TABLE IF NOT EXISTS research_points (
  draft_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  -- working, ready or failed
  status TEXT NOT NULL,
  -- A point of the author's own, waiting to be argued against.
  own TEXT,
  points TEXT NOT NULL DEFAULT '[]',
  -- The report as it stood when they were worked out.
  made_from TEXT NOT NULL DEFAULT '',
  problem TEXT,
  cents REAL NOT NULL DEFAULT 0,
  -- The chat of the piece last written from them.
  piece_chat TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS research_points_user ON research_points (user_id, updated_at);
