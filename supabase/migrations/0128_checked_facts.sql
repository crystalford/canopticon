-- CHECKED FACTS (2026-12-26, src/write/facts.ts).
--
-- Every note a research report took is a passage checked word for word against
-- its page. They were kept with their report and never read again. This makes
-- them searchable across reports, so a new report starts from them. The notes
-- themselves stay where they are: this is their index, and what is known
-- about how one stands to another.
CREATE VIRTUAL TABLE IF NOT EXISTS research_facts USING fts5(
  claim,
  quote,
  note_id UNINDEXED,
  user_id UNINDEXED,
  draft_id UNINDEXED,
  tokenize = 'porter unicode61'
);
INSERT INTO research_facts (claim, quote, note_id, user_id, draft_id)
  SELECT claim, quote, id, user_id, draft_id FROM research_notes;

-- Taken out by the author: it is no longer found or handed to a researcher.
ALTER TABLE research_notes ADD COLUMN dropped_at TEXT;
CREATE INDEX IF NOT EXISTS research_notes_url ON research_notes (user_id, url);
-- A page read for one report, found again for another.
CREATE INDEX IF NOT EXISTS research_sources_url ON research_sources (user_id, url);

-- A newer note beside an older one: the older is 'replaced' by it, or the two
-- 'disagree'. Neither is deleted.
CREATE TABLE IF NOT EXISTS research_fact_links (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  old_id TEXT NOT NULL,
  new_id TEXT NOT NULL,
  how TEXT NOT NULL,
  why TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (old_id, new_id)
);
CREATE INDEX IF NOT EXISTS research_fact_links_new ON research_fact_links (new_id);
