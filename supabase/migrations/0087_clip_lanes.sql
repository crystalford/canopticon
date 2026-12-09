-- Two lanes for posting (2026-12-09, the author: the big clips out right
-- away, the rest on a steady schedule, not only on the day they happen).
-- The editor marks a session's one or two lead clips and the clips that suit
-- short vertical video. A lock keeps two checks from cutting or posting the
-- same thing at once, now that checks run every half hour.
ALTER TABLE clip_moments ADD COLUMN lead INTEGER NOT NULL DEFAULT 0;
ALTER TABLE clip_moments ADD COLUMN shorts_fit INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS clip_locks (name TEXT PRIMARY KEY, until TEXT NOT NULL);
-- Clips queued by hand for a time under the old same-day rule go back into
-- the line, so they go out in turn rather than all at once.
UPDATE clip_moments SET x_queue_at = NULL WHERE x_queue_at LIKE '20%' AND x_id IS NULL AND day < '2026-12-09';
