-- Fact-checks already published that bear on a clip (2026-12-17,
-- clips/factcheck.ts): found by the Fact Check Tools API, shown on the
-- clip's page only once the author presses Show.
CREATE TABLE IF NOT EXISTS clip_factchecks (
  clip_id TEXT NOT NULL,
  url TEXT NOT NULL,
  claim TEXT NOT NULL,
  claimant TEXT,
  claim_date TEXT,
  publisher TEXT NOT NULL,
  title TEXT,
  rating TEXT NOT NULL,
  review_date TEXT,
  overlap REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'found',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (clip_id, url)
);
CREATE TABLE IF NOT EXISTS clip_factcheck_looks (
  clip_id TEXT PRIMARY KEY,
  at TEXT NOT NULL,
  found INTEGER NOT NULL DEFAULT 0
);
