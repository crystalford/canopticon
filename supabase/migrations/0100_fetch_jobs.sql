-- The home downloader (2026-12-11, clips/homefetch.ts): videos the cloud
-- cannot download (YouTube refuses cloud servers) are fetched by a small
-- program on the author's computer and uploaded here in parts.
CREATE TABLE IF NOT EXISTS fetch_jobs (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  url TEXT NOT NULL,
  -- queued | claimed | done | failed
  status TEXT NOT NULL DEFAULT 'queued',
  key TEXT,
  upload_id TEXT,
  parts TEXT,
  bytes INTEGER,
  seconds REAL,
  error TEXT,
  tries INTEGER NOT NULL DEFAULT 0,
  -- The unlisted address the cutter reads the file from.
  token TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  claimed_at TEXT,
  done_at TEXT
);
CREATE INDEX IF NOT EXISTS fetch_jobs_status ON fetch_jobs (status, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS fetch_jobs_source ON fetch_jobs (source_id);
CREATE INDEX IF NOT EXISTS fetch_jobs_token ON fetch_jobs (token);

-- When the downloader last asked for work, and its version.
CREATE TABLE IF NOT EXISTS fetch_agents (
  id TEXT PRIMARY KEY,
  seen_at TEXT,
  version TEXT,
  note TEXT
);
