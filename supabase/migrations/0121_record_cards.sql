-- Record cards (2026-12-22, src/records/cards.ts; docs/areas/records-desk.md):
-- a card made from one federal grant or contribution. The record is kept as
-- it stood when the card was made, so the card does not change if the
-- government's file does; `context` is the author's line on what the record
-- leaves out; `piece` is the path of the piece the card goes with.
CREATE TABLE IF NOT EXISTS record_cards (
  id TEXT PRIMARY KEY,
  org TEXT NOT NULL,
  ref TEXT NOT NULL,
  record TEXT NOT NULL,
  context TEXT NOT NULL DEFAULT '',
  piece TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (org, ref)
);
