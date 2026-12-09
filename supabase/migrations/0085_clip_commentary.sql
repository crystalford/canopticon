-- Commentary on a clip (2026-12-09): the author's notes for each pause, his
-- camera takes and where the clip stopped for each, the recording in R2, and
-- the clip made from it.
CREATE TABLE IF NOT EXISTS clip_commentaries (
  id TEXT PRIMARY KEY,
  clip_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft', -- draft | recording | recorded | rendering | done | failed
  beats TEXT,                -- JSON [{at, say}]: where to pause, what to say
  takes TEXT,                -- JSON [{clip_at, from, to}]
  token TEXT NOT NULL,       -- unlisted address of the recording, for the cutter
  rec_key TEXT,
  rec_mime TEXT,
  upload_id TEXT,
  parts TEXT,                -- JSON [{partNumber, etag}]
  rec_bytes INTEGER,
  out_id TEXT,               -- the clip_moments row made from it
  error TEXT,
  cents REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS clip_commentaries_clip ON clip_commentaries(clip_id);
CREATE INDEX IF NOT EXISTS clip_commentaries_token ON clip_commentaries(token);
