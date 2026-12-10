-- 0096 filled cut_at from updated_at, and many cuts of 8 December had been
-- touched on 10 December (scores, stories, related pieces), so the Clips
-- page's Today card counted 74 of them as cut that day. Those cuts were
-- made on 8 and 9 December; their cut time is left unknown and the card
-- falls back to when the row was made.
UPDATE clip_moments SET cut_at = NULL
WHERE day <= '2026-12-08' AND cut_at >= '2026-12-10 05:00:00';
