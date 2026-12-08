-- The clipper (2026-12-08): recordings read, moments found in them, the one
-- clip chosen each day, and what it cost. packages/api/src/clips/.

CREATE TABLE IF NOT EXISTS clip_sources (
  id TEXT PRIMARY KEY,            -- 'parlvu:46200', 'cpac:jqc8TaE-7SU'
  source TEXT NOT NULL,           -- parlvu | cpac
  title TEXT NOT NULL,
  day TEXT NOT NULL,              -- YYYY-MM-DD, Ottawa
  page_url TEXT,
  media_url TEXT,                 -- what the cutter reads (HLS, or Apify's MP4 for CPAC)
  status TEXT NOT NULL DEFAULT 'seen', -- seen | read | failed | skipped
  cues_key TEXT,                  -- R2 key of the caption lines
  note TEXT,
  seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS clip_sources_status ON clip_sources(status, day);

CREATE TABLE IF NOT EXISTS clip_moments (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  day TEXT NOT NULL,
  start_s REAL NOT NULL,          -- caption time, seconds into the recording
  end_s REAL NOT NULL,
  speaker TEXT,
  party TEXT,
  text TEXT NOT NULL,             -- the words, as captioned
  quote TEXT,
  score REAL NOT NULL,
  reasons TEXT NOT NULL DEFAULT '[]',
  related TEXT NOT NULL DEFAULT '[]',
  around TEXT NOT NULL DEFAULT '[]', -- sentences around it, for the daily pick
  status TEXT NOT NULL DEFAULT 'found', -- found | chosen | cut | failed | dismissed
  post TEXT,                      -- the post Claude wrote (editable)
  why TEXT,
  risk TEXT,
  context TEXT,
  lag_s REAL,                     -- how far the captions trailed the speech
  clip_key TEXT,                  -- R2 key of the MP4
  clip_bytes INTEGER,
  clip_start REAL,                -- what was cut, in recording time
  clip_end REAL,
  public INTEGER NOT NULL DEFAULT 0,
  x_id TEXT,
  x_url TEXT,
  x_views INTEGER,
  x_reposts INTEGER,
  x_replies INTEGER,
  x_likes INTEGER,
  x_checked_at TEXT,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS clip_moments_day ON clip_moments(day, status, score);
CREATE INDEX IF NOT EXISTS clip_moments_public ON clip_moments(public, day);

CREATE TABLE IF NOT EXISTS clip_days (
  day TEXT PRIMARY KEY,
  moment_id TEXT,
  ranking TEXT NOT NULL DEFAULT '[]', -- Claude's scores for every candidate
  note TEXT,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS clip_spend (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  what TEXT NOT NULL,             -- apify-transcript | apify-video | claude | x-post | x-read
  cents REAL NOT NULL,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS clip_spend_day ON clip_spend(day);
