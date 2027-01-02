-- Looked up by on nearly every Admin page, and read whole until now (2027-01-01):
-- a recording's clips (the recordings list took 9.5 seconds), a story's clips, a
-- video's jobs, the jobs that ended lately, and a source's newest recording.
CREATE INDEX IF NOT EXISTS clip_moments_source ON clip_moments(source_id, status);
CREATE INDEX IF NOT EXISTS clip_moments_story ON clip_moments(story, status);
CREATE INDEX IF NOT EXISTS admin_jobs_target ON admin_jobs(target, created_at);
CREATE INDEX IF NOT EXISTS admin_jobs_finished ON admin_jobs(finished_at);
CREATE INDEX IF NOT EXISTS clip_sources_day ON clip_sources(day);
CREATE INDEX IF NOT EXISTS clip_sources_source ON clip_sources(source, day);
