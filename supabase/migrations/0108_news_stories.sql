-- Big today (2026-12-13): each check's reading of the day's biggest news
-- stories, ranked by how many outlets carry them (src/clips/bigtoday.ts).
CREATE TABLE IF NOT EXISTS news_stories (
  taken_at TEXT NOT NULL,
  rank INTEGER NOT NULL,
  title TEXT NOT NULL,
  link TEXT,
  outlets TEXT NOT NULL,
  articles TEXT NOT NULL,
  terms TEXT NOT NULL,
  keys TEXT NOT NULL,
  politics INTEGER NOT NULL,
  top INTEGER,
  score REAL NOT NULL,
  PRIMARY KEY (taken_at, rank)
);
