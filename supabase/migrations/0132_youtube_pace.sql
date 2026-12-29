-- How fast the home downloader asks YouTube for videos, learnt (2026-12-29,
-- clips/home-pace.ts): until when it is left alone, when it was asked for one in
-- the last hour, and each time it asked the computer to slow down.
ALTER TABLE fetch_agents ADD COLUMN pause_until INTEGER;
ALTER TABLE fetch_agents ADD COLUMN asked TEXT;
ALTER TABLE fetch_agents ADD COLUMN told TEXT;
-- When one that failed may be tried again.
ALTER TABLE fetch_jobs ADD COLUMN again_at INTEGER;
