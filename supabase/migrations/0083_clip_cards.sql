-- Receipt cards (2026-12-09): a cut that sets a clip beside the record holds
-- its cards here, as JSON: kicker, quote, who, seconds.
ALTER TABLE clip_moments ADD COLUMN cards TEXT;
