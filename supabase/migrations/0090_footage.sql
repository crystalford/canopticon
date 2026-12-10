-- The footage library (2026-12-09): every sentence of every recording the
-- clipper reads, searchable by what was said, with who said it and the turn
-- it belongs to, so any stretch can be found and cut again.
CREATE VIRTUAL TABLE IF NOT EXISTS footage USING fts5(
  text,
  speaker,
  source_id UNINDEXED,
  t UNINDEXED,
  t_end UNINDEXED,
  turn_t0 UNINDEXED,
  turn_t1 UNINDEXED,
  party UNINDEXED,
  tokenize = 'porter unicode61'
);
