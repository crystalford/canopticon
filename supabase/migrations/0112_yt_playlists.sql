-- Playlists by story on YouTube (2026-12-17, clips/yt-playlists.ts): one
-- playlist a story on each channel, made once the story has two uploads
-- there. Which uploads are in it is kept on each clip's YouTube record
-- (buffer_sent, "pl").
CREATE TABLE IF NOT EXISTS yt_playlists (
  channel INTEGER NOT NULL,
  story_key TEXT NOT NULL,
  title TEXT NOT NULL,
  playlist_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (channel, story_key)
);
