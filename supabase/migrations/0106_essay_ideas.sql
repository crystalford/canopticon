-- Video essay ideas (2026-12-13): proposed by one Claude call that reads the
-- whole site (clips/essay-ideas.ts), each drawing on two or more things on it.
CREATE TABLE IF NOT EXISTS essay_ideas (
  id TEXT PRIMARY KEY,
  rank INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  question TEXT NOT NULL,
  point TEXT NOT NULL,
  why TEXT,
  shape TEXT,
  minutes INTEGER,
  draws TEXT,
  needs TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  commentary_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS essay_ideas_created ON essay_ideas (created_at);
