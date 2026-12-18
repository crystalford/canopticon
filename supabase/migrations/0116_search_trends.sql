-- What Canadians are searching on Google (2026-12-18, clips/trends.ts):
-- each read of Google Trends' top and rising searches for Canada from the
-- public BigQuery dataset, and a line per read (when, how many, any error).
CREATE TABLE IF NOT EXISTS search_trends (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  term TEXT NOT NULL,
  rank INTEGER NOT NULL,
  score REAL,
  gain INTEGER,
  day TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS search_trends_at ON search_trends (at);

CREATE TABLE IF NOT EXISTS search_trend_reads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  error TEXT,
  terms INTEGER,
  bytes INTEGER
);
CREATE INDEX IF NOT EXISTS search_trend_reads_at ON search_trend_reads (at);
