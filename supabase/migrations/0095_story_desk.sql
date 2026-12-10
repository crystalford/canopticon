-- The story desk (2026-12-10): a running story the clipper found, and the
-- writing conversation started from it, or the story set aside.
CREATE TABLE IF NOT EXISTS story_desk (
  story TEXT PRIMARY KEY,
  draft_id TEXT,
  status TEXT NOT NULL,           -- drafting | aside
  created_at TEXT NOT NULL
);
