-- Productions (2026-12-21, src/productions/): one row a video being made,
-- its shots in order, and every picture tried for each shot. A shot is
-- settled on a still picture and a recorded line before any paid motion.
CREATE TABLE IF NOT EXISTS productions (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  point TEXT,
  look TEXT,
  article TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS production_shots (
  id TEXT PRIMARY KEY,
  production_id TEXT NOT NULL,
  n INTEGER NOT NULL,
  line TEXT NOT NULL DEFAULT '',
  shows TEXT NOT NULL DEFAULT '',
  how TEXT NOT NULL DEFAULT 'generate',
  picture_prompt TEXT NOT NULL DEFAULT '',
  motion TEXT NOT NULL DEFAULT '',
  ends_on TEXT NOT NULL DEFAULT '',
  liquid INTEGER NOT NULL DEFAULT 0,
  picture_id TEXT,
  voice_key TEXT,
  voice_mime TEXT,
  voice_s REAL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_production_shots ON production_shots (production_id, n);
CREATE TABLE IF NOT EXISTS production_pictures (
  id TEXT PRIMARY KEY,
  shot_id TEXT NOT NULL,
  key TEXT NOT NULL,
  mime TEXT NOT NULL,
  prompt TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  cents REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_production_pictures ON production_pictures (shot_id, created_at);
