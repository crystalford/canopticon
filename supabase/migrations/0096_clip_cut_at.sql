-- When a cut was made, so the Clips page can say what was cut today whatever
-- day it was recorded (2026-12-10). Rows inserted already cut (supercuts,
-- commentaries, packages) are read by created_at.
ALTER TABLE clip_moments ADD COLUMN cut_at TEXT;
UPDATE clip_moments SET cut_at = updated_at WHERE status = 'cut' AND cut_at IS NULL AND updated_at IS NOT NULL;
