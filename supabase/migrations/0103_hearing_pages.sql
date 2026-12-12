-- US Senate committee hearing pages already opened (2026-12-11, clips/
-- ussenate.ts): a page is opened once to find its player's file name, so
-- each check opens only the hearings it has not seen.
CREATE TABLE IF NOT EXISTS hearing_pages (
  url TEXT PRIMARY KEY,
  source_id TEXT,
  seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
