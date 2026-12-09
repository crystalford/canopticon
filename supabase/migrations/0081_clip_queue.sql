-- Posting on a schedule (2026-12-08): when a clip queued for X goes out
-- (UTC, ISO 8601). Queueing is the author's approval; the half-hourly check
-- posts what has come due, one at a time.
ALTER TABLE clip_moments ADD COLUMN x_queue_at TEXT;
