-- A YouTube video that is a scheduled livestream or premiere cannot be
-- downloaded until it has happened (2026-12-12: "This live event will begin
-- in 3 days" had counted as a failure, three tries in a minute). The job
-- waits until then instead.
ALTER TABLE fetch_jobs ADD COLUMN not_before TEXT;
