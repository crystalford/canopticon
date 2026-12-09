-- Commentary layouts (2026-12-09): where the clip started playing in the
-- camera recording (for the camera in a corner box while it plays), and the
-- layout chosen: the clip alone or with the camera in a corner while it
-- plays; him full screen or split beside the frozen clip while he talks.
ALTER TABLE clip_commentaries ADD COLUMN plays TEXT;
ALTER TABLE clip_commentaries ADD COLUMN style TEXT;
