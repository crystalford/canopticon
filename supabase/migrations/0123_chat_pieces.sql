-- Writing in Admin's chat (2026-12-24, src/chat/; docs/areas/admin.md). A
-- chat that starts or opens a piece is joined to its draft (drafts, 0065),
-- and from then on what he types goes to the writer. `draft_from` is how many
-- messages the draft already held, so an older piece's earlier conversation
-- is not repeated.
ALTER TABLE admin_chats ADD COLUMN draft_id TEXT;
ALTER TABLE admin_chats ADD COLUMN draft_from INTEGER NOT NULL DEFAULT 0;
-- While an answer is being made: the last sign of life, and how many times it
-- was picked up again. NULL when nothing is running. The every-minute check
-- goes on with one whose page was closed.
ALTER TABLE admin_chats ADD COLUMN work_beat TEXT;
ALTER TABLE admin_chats ADD COLUMN work_tries INTEGER NOT NULL DEFAULT 0;
