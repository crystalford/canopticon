-- The chat-based Admin (2026-12-24, src/chat/; docs/areas/admin.md, and
-- docs/what-canopticon-is.md for where it is going). A chat asks for a change
-- in plain words; each answer that changes something is one row of
-- site_changes, waiting until Publish. Nothing is overwritten: what the site
-- shows is every live change in the order it was published, so Undo is a
-- status, and what was there before comes back by itself.
--
-- Every row belongs to a writer (user_id) and a publication, though there is
-- one of each today, so more can join without starting over.
CREATE TABLE IF NOT EXISTS admin_chats (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  publication TEXT NOT NULL DEFAULT 'canopticon',
  title TEXT NOT NULL,
  cents REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_chats_by_user ON admin_chats (user_id, updated_at);

CREATE TABLE IF NOT EXISTS admin_chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id TEXT NOT NULL,
  role TEXT NOT NULL,
  text TEXT NOT NULL,
  did TEXT NOT NULL DEFAULT '[]',
  change_id TEXT,
  cents REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_chat_messages_by_chat ON admin_chat_messages (chat_id, id);

CREATE TABLE IF NOT EXISTS site_changes (
  id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  publication TEXT NOT NULL DEFAULT 'canopticon',
  -- JSON: [{ route, field: lead|title|line|photo, was, now }]
  edits TEXT NOT NULL,
  -- waiting, live, undone, dropped (not wanted) or replaced (by a newer one)
  status TEXT NOT NULL DEFAULT 'waiting',
  created_at TEXT NOT NULL,
  published_at TEXT,
  undone_at TEXT
);
CREATE INDEX IF NOT EXISTS site_changes_live ON site_changes (user_id, publication, status, published_at);
