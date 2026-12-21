-- The videos being made (src/productions/). 0119 asked for a table called
-- `productions`, which an earlier, retired studio had already made with other
-- columns, so nothing was created. That table is left as it is.
CREATE TABLE IF NOT EXISTS video_productions (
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
