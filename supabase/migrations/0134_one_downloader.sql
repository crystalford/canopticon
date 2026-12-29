-- One downloader for both sites: which program has a job, and when the new one last asked.
ALTER TABLE fetch_jobs ADD COLUMN taken_by TEXT;
ALTER TABLE fetch_agents ADD COLUMN one_seen_at INTEGER;
