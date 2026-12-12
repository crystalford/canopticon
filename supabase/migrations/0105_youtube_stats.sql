-- How each clip did on YouTube (2026-12-12): views, likes and comments read
-- back from the Data API, summed over both channels, for the editor to learn from.
ALTER TABLE clip_moments ADD COLUMN yt_views INTEGER;
ALTER TABLE clip_moments ADD COLUMN yt_likes INTEGER;
ALTER TABLE clip_moments ADD COLUMN yt_comments INTEGER;
ALTER TABLE clip_moments ADD COLUMN yt_checked_at TEXT;
