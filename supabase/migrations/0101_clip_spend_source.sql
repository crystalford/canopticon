-- Which source a clip cost was spent on (2026-12-11, Admin's Sources page:
-- what each source costs a day). Null for costs before this, and for work
-- that is for no one source (the evening's joins, the week, posting).
ALTER TABLE clip_spend ADD COLUMN source TEXT;
CREATE INDEX IF NOT EXISTS clip_spend_source ON clip_spend(source, day);
