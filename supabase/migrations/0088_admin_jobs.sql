-- Long Admin actions (cutting, checking for recordings, planning, making a
-- commentary video) run in the background: the button files a job here and
-- returns at once; the every-minute check runs it and records how far it got.
CREATE TABLE IF NOT EXISTS admin_jobs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  target TEXT,
  label TEXT NOT NULL,
  args TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  stage TEXT,
  pct INTEGER NOT NULL DEFAULT 0,
  expect_s INTEGER NOT NULL DEFAULT 120,
  line TEXT,
  page TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  started_at TEXT,
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS admin_jobs_status ON admin_jobs (status, created_at);
