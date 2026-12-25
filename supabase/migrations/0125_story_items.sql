-- A story's own page in Admin (2026-12-25, src/story/; step 4 of
-- docs/admin-plan.md). What he keeps for a story from the payments, Hansard
-- and the recordings, and the names it looks for beyond those in
-- content/stories.json. kind: money, house or video (kept material, with its
-- words as they were found), name (a name he added) or noname (one of the
-- story's own names, taken off).
CREATE TABLE IF NOT EXISTS story_items (
  user_id TEXT NOT NULL,
  publication TEXT NOT NULL DEFAULT 'canopticon',
  story TEXT NOT NULL,
  kind TEXT NOT NULL,
  ref TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT '',
  href TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, publication, story, kind, ref)
);
-- The story a chat was started from: what it is told about, and where what it
-- writes belongs.
ALTER TABLE admin_chats ADD COLUMN story TEXT;
CREATE INDEX IF NOT EXISTS admin_chats_by_story ON admin_chats (user_id, story) WHERE story IS NOT NULL;
