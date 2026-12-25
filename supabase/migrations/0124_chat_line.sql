-- What an answer in Admin's chat is doing now, for a page opened while it is
-- being made (2026-12-24, src/chat/).
ALTER TABLE admin_chats ADD COLUMN work_line TEXT;
