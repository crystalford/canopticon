-- Hansard (2026-12-10): every Oral Questions intervention in the House's
-- published record, back to 2016, searchable by its words, the member's name,
-- the subject and the member's role or riding. One row per intervention.
CREATE VIRTUAL TABLE IF NOT EXISTS hansard USING fts5(
  text,
  name,
  subject,
  detail,
  party,
  sitting UNINDEXED,
  day UNINDEXED,
  clock UNINDEXED,
  lang UNINDEXED,
  kind UNINDEXED,
  person_id UNINDEXED,
  item_id UNINDEXED,
  seq UNINDEXED,
  is_role UNINDEXED,
  tokenize = 'porter unicode61'
);

-- What has been read: "451:180" → its day and how many interventions.
CREATE TABLE IF NOT EXISTS hansard_sittings (
  sitting TEXT PRIMARY KEY,
  session TEXT NOT NULL,
  number INTEGER NOT NULL,
  day TEXT NOT NULL,
  items INTEGER NOT NULL,
  read_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS hansard_sittings_by_session ON hansard_sittings (session, number);
