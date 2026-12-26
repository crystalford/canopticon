-- How long the vertical file runs, in seconds (2026-12-26). YouTube makes a
-- vertical video a Short when it is three minutes or less, and the file is not
-- the clip's own length: it carries a closing card, and one just over three
-- minutes is made without it and with its pauses shortened (clips/short-fit.ts).
ALTER TABLE clip_moments ADD COLUMN vertical_s REAL;
