-- YouTube insights (2026-12-15): how long people watched each upload, what is
-- breaking out on other Canadian politics and news channels, and what
-- viewers write under the videos. All read from YouTube's own APIs.

-- How much of each upload was watched (YouTube Analytics): the average share
-- and seconds, and the drop-off curve as 20 points (5%, 10% … 100% of the
-- video), from the upload with the most views.
ALTER TABLE clip_moments ADD COLUMN yt_avg_pct REAL;
ALTER TABLE clip_moments ADD COLUMN yt_avg_s REAL;
ALTER TABLE clip_moments ADD COLUMN yt_curve TEXT;
ALTER TABLE clip_moments ADD COLUMN yt_retention_at TEXT;

-- Recent videos of the channels watched for breakouts, with the channel's
-- usual views for that form (Short or video) and the ratio to it.
CREATE TABLE IF NOT EXISTS yt_radar (
  video_id TEXT PRIMARY KEY,
  channel_id TEXT NOT NULL,
  channel_title TEXT,
  title TEXT NOT NULL,
  published_at TEXT NOT NULL,
  seconds INTEGER,
  form TEXT,
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER,
  comments INTEGER,
  baseline INTEGER,
  ratio REAL,
  checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS yt_radar_pub ON yt_radar (published_at);

-- Top comments under our uploads and under breakout videos on the big
-- stories. No names are kept: only the words, the likes and when.
CREATE TABLE IF NOT EXISTS yt_comments (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  own INTEGER NOT NULL DEFAULT 0,
  clip_id TEXT,
  story TEXT,
  video_title TEXT,
  text TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  replies INTEGER NOT NULL DEFAULT 0,
  question INTEGER NOT NULL DEFAULT 0,
  published_at TEXT,
  read_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS yt_comments_video ON yt_comments (video_id);
CREATE INDEX IF NOT EXISTS yt_comments_story ON yt_comments (story);

-- When each video's comments were last read.
CREATE TABLE IF NOT EXISTS yt_comment_reads (
  video_id TEXT PRIMARY KEY,
  read_at TEXT NOT NULL
);
