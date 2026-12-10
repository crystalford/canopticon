-- Clips uploaded to YouTube by hand (2026-12-10): Buffer posts three a day to
-- YouTube, and long cuts go up as ordinary videos, so the author uploads
-- those himself from the Clips page's list and marks them here.
ALTER TABLE clip_moments ADD COLUMN youtube_manual_at TEXT;
