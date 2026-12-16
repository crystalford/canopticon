-- The weekly review (2026-12-16, clips/review.ts): rules proposed from how
-- the week's clips did, kept until the author approves, turns off or
-- dismisses each; and one row per week reviewed.
CREATE TABLE IF NOT EXISTS clip_rules (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  week TEXT NOT NULL,
  area TEXT NOT NULL,
  rule TEXT NOT NULL,
  why TEXT,
  evidence TEXT,
  status TEXT NOT NULL DEFAULT 'proposed',
  decided_at TEXT,
  retire_suggested INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS clip_rules_status ON clip_rules (status, created_at);

CREATE TABLE IF NOT EXISTS clip_reviews (
  week TEXT PRIMARY KEY,
  summary TEXT,
  clips INTEGER,
  cents REAL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
