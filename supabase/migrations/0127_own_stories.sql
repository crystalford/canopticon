-- Stories he starts himself (2026-12-25, src/story/own.ts). Until now a story
-- was a line in content/stories.json, which only a code change could add. A
-- row is a story he started ('private' until he puts it on the site, then
-- 'live'), or his own title and line for one from that file ('file').
-- Closing one only takes it off his list: nothing is deleted.
CREATE TABLE IF NOT EXISTS own_stories (
  user_id TEXT NOT NULL,
  publication TEXT NOT NULL DEFAULT 'canopticon',
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  dek TEXT NOT NULL DEFAULT '',
  -- JSON: the clipper's own names for it, whose clips are filed here.
  clips TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'private',
  closed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, publication, slug)
);
