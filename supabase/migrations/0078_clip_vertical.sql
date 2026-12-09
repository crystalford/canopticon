-- Vertical clips (2026-12-08): each clip is also cut 1080×1920 for TikTok,
-- YouTube Shorts and Instagram Reels, kept at clips/<id>-v.mp4. The captions
-- as burned (timed to the speech) are kept so the vertical can be made again
-- without listening to the recording twice.
ALTER TABLE clip_moments ADD COLUMN vertical_key TEXT;
ALTER TABLE clip_moments ADD COLUMN burn_cues TEXT;
-- Where the vertical went through Buffer: JSON [{service, name, id}] (2026-12-08).
ALTER TABLE clip_moments ADD COLUMN buffer_sent TEXT;
