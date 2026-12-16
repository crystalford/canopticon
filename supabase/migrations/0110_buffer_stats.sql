-- How each clip did through Buffer (2026-12-16): views, likes, comments,
-- shares and average watch time per network, as JSON keyed by network
-- (clips/buffer-stats.ts), and when they were last read.
ALTER TABLE clip_moments ADD COLUMN net_stats TEXT;
ALTER TABLE clip_moments ADD COLUMN net_stats_at TEXT;
