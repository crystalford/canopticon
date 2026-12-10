-- The news package (2026-12-09, the author, after a BBC short: voiceover over
-- pictures, the reporter on camera, footage back under the voice). A package
-- is a commentary row of kind 'package': the script he reads to camera, the
-- recording (uploaded as a commentary's is), and the shot plan cut from it.
ALTER TABLE clip_commentaries ADD COLUMN kind TEXT NOT NULL DEFAULT 'commentary';
ALTER TABLE clip_commentaries ADD COLUMN script TEXT;
ALTER TABLE clip_commentaries ADD COLUMN plan TEXT;
