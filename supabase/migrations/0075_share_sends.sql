-- SEND IT OUT: WHAT WAS POSTED WHERE (2026-12-03).
--
-- /admin/share offers each newly published piece as a post. A row is written
-- when the author presses "Post to Bluesky" or "Post to Mastodon" (channel
-- 'bluesky' | 'mastodon', `url` the post that was made) and when he marks a
-- piece as sent (channel 'done'), which folds it away. Nothing posts on a
-- schedule (standing rule 4). `route` is the piece's path on the site.
CREATE TABLE IF NOT EXISTS share_sends (
  id TEXT PRIMARY KEY,
  route TEXT NOT NULL,
  channel TEXT NOT NULL,
  url TEXT,
  sent_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS share_sends_route ON share_sends (route);
