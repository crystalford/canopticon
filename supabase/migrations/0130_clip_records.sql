-- WHAT IS BEHIND A CLIP (2026-12-26, src/clips/record.ts).
--
-- For one clip: who speaks each line, the claims made with what the sources
-- say about them, what was asked and answered, what the same person said
-- before, and a fuller background. On the clip's public page only when
-- `shown` is 1, which the author sets.
CREATE TABLE IF NOT EXISTS clip_records (
  clip_id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  shown INTEGER NOT NULL DEFAULT 0,
  cents REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
