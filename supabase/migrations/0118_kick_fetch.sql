-- Kino Casino from Kick (2026-12-20, clips/kino.ts): the home downloader
-- does more than download a whole video. A job's mode says what: 'list'
-- (a Kick channel's past streams, read with yt-dlp and sent back as JSON),
-- 'audio' (a whole stream's sound only, for transcribing) and 'section' (the
-- video of one stretch, `args` {"from", "to"} in seconds). NULL is a whole
-- video, as before.
ALTER TABLE fetch_jobs ADD COLUMN mode TEXT;
ALTER TABLE fetch_jobs ADD COLUMN args TEXT;
-- What a 'list' job sent back.
ALTER TABLE fetch_jobs ADD COLUMN result TEXT;
