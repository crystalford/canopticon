-- FOLLOW BY KIND, AND THE WEEKLY EMAILS THAT WERE SENT (2026-12-01).
--
-- A subscriber can narrow the weekly email to kinds of piece (new theories,
-- methods, news, essays, research, proposals) as well as topics. `kinds` is a
-- JSON array of kind ids from site/digest.ts; NULL or [] means every kind.
--
-- `digest_sends` records each weekly email when the operator presses Send in
-- Admin (nothing sends on a schedule: standing rule 4). `urls` is the JSON
-- array of the pieces it carried, so the next email never repeats one.
ALTER TABLE pub_subscriptions ADD COLUMN kinds TEXT;

CREATE TABLE IF NOT EXISTS digest_sends (
  id TEXT PRIMARY KEY,
  sent_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  urls TEXT NOT NULL,
  recipients INTEGER NOT NULL DEFAULT 0,
  sent INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  note TEXT
);
