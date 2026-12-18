-- What people are watching, by story (2026-12-18, clips/demand.ts): each
-- measurement of a big story's views an hour on YouTube in Canada.
CREATE TABLE IF NOT EXISTS story_demand (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  keys TEXT NOT NULL,
  terms TEXT NOT NULL,
  vph INTEGER NOT NULL,
  videos INTEGER NOT NULL,
  views INTEGER NOT NULL,
  top TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS story_demand_at ON story_demand (at);
