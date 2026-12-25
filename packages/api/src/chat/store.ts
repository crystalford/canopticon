// The chats and the changes they made (migration 0122).

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import type { EditField, SiteEdit } from "../site/edits";

/** There is one publication today. Every row names it, so others can join. */
export const PUBLICATION = "canopticon";

export type Edit = SiteEdit & {
  /** What it said before, in words a person reads. */
  was: string;
  /** What it would say, in words: a piece's title, a photograph's caption. */
  says: string;
};
export type ChangeStatus = "waiting" | "live" | "undone" | "dropped" | "replaced";
export type Change = {
  id: string;
  chatId: string;
  edits: Edit[];
  status: ChangeStatus;
  createdAt: string;
};
export type ChatMessage = {
  role: "user" | "assistant";
  text: string;
  /** What it looked at, one line each. */
  did: string[];
  changeId: string | null;
  cents: number;
};
export type Chat = {
  id: string;
  title: string;
  /** What it has cost, the piece's writing included. */
  cents: number;
  updatedAt: string;
  /** The piece this chat is writing, once it has started or opened one. */
  draftId: string | null;
  /** How many messages the piece already held when this chat opened it. */
  draftFrom: number;
  /** An answer is being made now, here or in the every-minute check. */
  working: boolean;
  /** What it is doing, while it works. */
  line: string | null;
  /** The story it was begun from (src/story/). */
  story: string | null;
};
/** An answer that has shown no sign of life for this long has been cut off. */
export const CUT_OFF_MS = 60_000;
const MAX_TRIES = 4;

const FIELDS: EditField[] = ["lead", "title", "line", "photo"];
const parse = <T>(s: unknown, or: T): T => {
  try {
    return JSON.parse(String(s)) as T;
  } catch {
    return or;
  }
};
const editsOf = (s: unknown): Edit[] => {
  const list = parse<unknown>(s, []);
  return Array.isArray(list)
    ? (list as Edit[]).filter((e) => FIELDS.includes(e?.field) && typeof e.route === "string")
    : [];
};
type ChatRow = {
  id: string;
  title: string;
  cents: number | null;
  updated_at: string;
  draft_id: string | null;
  draft_from: number | null;
  work_beat: string | null;
  work_tries: number | null;
  work_line: string | null;
  story: string | null;
  usage: string | null;
  meta: string | null;
};
const CHATS =
  "SELECT a.id, a.title, a.cents, a.updated_at, a.draft_id, a.draft_from, a.work_beat, a.work_tries, a.work_line, a.story, d.usage, d.meta FROM admin_chats a LEFT JOIN drafts d ON d.id = a.draft_id AND d.user_id = a.user_id";
const chatOf = (r: ChatRow): Chat => ({
  id: r.id,
  // A chat that writes a piece goes by the piece's title once it has one.
  title: parse<{ title?: string }>(r.meta, {})?.title || r.title,
  cents: (r.cents ?? 0) + (Number(parse<{ cents?: number }>(r.usage, {})?.cents) || 0),
  updatedAt: r.updated_at,
  draftId: r.draft_id,
  story: r.story ?? null,
  draftFrom: r.draft_from ?? 0,
  // Cut off for good after the last try: the page offers to go on by hand.
  line: r.work_line,
  working:
    !!r.work_beat &&
    ((r.work_tries ?? 0) < MAX_TRIES || Date.now() - Date.parse(r.work_beat) < CUT_OFF_MS),
});
const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

type ChangeRow = {
  id: string;
  chat_id: string;
  edits: string;
  status: ChangeStatus;
  created_at: string;
};
const changeOf = (r: ChangeRow): Change => ({
  id: r.id,
  chatId: r.chat_id,
  edits: editsOf(r.edits),
  status: r.status,
  createdAt: r.created_at,
});

/** Every live change, oldest first: what the public site reads. A failed read
 *  is no changes, never a broken page. */
export async function liveEdits(env: Env, userId: string): Promise<SiteEdit[]> {
  const rows = await all<{ edits: string }>(
    env.DB,
    "SELECT edits FROM site_changes WHERE user_id = ? AND publication = ? AND status = 'live' ORDER BY published_at, id",
    [userId, PUBLICATION],
  );
  return rows.flatMap((r) => editsOf(r.edits));
}

export function chatStore(env: Env, userId: string) {
  const now = () => new Date().toISOString();
  return {
    async create(text: string, story: string | null = null): Promise<string> {
      const id = newId();
      const line = text.replace(/\s+/g, " ").trim();
      const title = line.length > 70 ? `${line.slice(0, 70).replace(/\s+\S*$/, "")}…` : line;
      const at = now();
      await run(
        env.DB,
        "INSERT INTO admin_chats (id, user_id, publication, title, story, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [id, userId, PUBLICATION, title, story, at, at],
      );
      await this.say(id, { role: "user", text, did: [], changeId: null, cents: 0 });
      return id;
    },
    async list(limit = 12): Promise<Chat[]> {
      return (
        await all<ChatRow>(
          env.DB,
          `${CHATS} WHERE a.user_id = ? ORDER BY a.updated_at DESC LIMIT ?`,
          [userId, limit],
        )
      ).map(chatOf);
    },
    async get(id: string): Promise<Chat | null> {
      const r = await one<ChatRow>(env.DB, `${CHATS} WHERE a.id = ? AND a.user_id = ?`, [
        id,
        userId,
      ]);
      return r ? chatOf(r) : null;
    },
    /** The chat for work begun elsewhere: from Writing before there was a chat,
     *  a story, an event or a document's page. `seed` is its first message, to
     *  be sent once. */
    async forDraft(draftId: string, title: string, seed: string | null): Promise<string> {
      const had = await one<{ id: string }>(
        env.DB,
        "SELECT id FROM admin_chats WHERE draft_id = ? AND user_id = ? ORDER BY created_at LIMIT 1",
        [draftId, userId],
      );
      if (had) return had.id;
      const id = newId();
      const at = now();
      await run(
        env.DB,
        "INSERT INTO admin_chats (id, user_id, publication, title, draft_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [id, userId, PUBLICATION, title, draftId, at, at],
      );
      if (seed) await this.say(id, { role: "user", text: seed, did: [], changeId: null, cents: 0 });
      return id;
    },
    /** Join a chat to the piece it writes. */
    async write(chatId: string, draftId: string, from: number): Promise<void> {
      await run(
        env.DB,
        "UPDATE admin_chats SET draft_id = ?, draft_from = ?, updated_at = ? WHERE id = ? AND user_id = ?",
        [draftId, from, now(), chatId, userId],
      );
    },
    /** Claim a chat for one answer; false while another is being made. */
    async begin(chatId: string): Promise<boolean> {
      if ((await this.get(chatId))?.working) return false;
      await run(
        env.DB,
        "UPDATE admin_chats SET work_beat = ?, work_tries = 0, work_line = NULL, updated_at = ? WHERE id = ? AND user_id = ?",
        [now(), now(), chatId, userId],
      );
      return true;
    },
    async beat(chatId: string, line: string | null = null): Promise<void> {
      await run(
        env.DB,
        "UPDATE admin_chats SET work_beat = ?, work_line = COALESCE(?, work_line) WHERE id = ? AND user_id = ? AND work_beat IS NOT NULL",
        [now(), line, chatId, userId],
      );
    },
    async end(chatId: string): Promise<void> {
      await run(
        env.DB,
        "UPDATE admin_chats SET work_beat = NULL, updated_at = ? WHERE id = ? AND user_id = ?",
        [now(), chatId, userId],
      );
    },
    /** Take over one answer whose page was closed, or null. */
    async takeOver(): Promise<string | null> {
      const r = await one<{ id: string; work_beat: string }>(
        env.DB,
        "SELECT id, work_beat FROM admin_chats WHERE user_id = ? AND work_beat < ? AND work_tries < ? ORDER BY work_beat LIMIT 1",
        [userId, new Date(Date.now() - CUT_OFF_MS).toISOString(), MAX_TRIES],
      );
      if (!r) return null;
      const got = await run(
        env.DB,
        "UPDATE admin_chats SET work_beat = ?, work_tries = work_tries + 1 WHERE id = ? AND work_beat = ?",
        [now(), r.id, r.work_beat],
      );
      return (got.meta?.changes ?? 1) === 1 ? r.id : null;
    },
    /** What the chats have cost since the first of the month, at list price. */
    async monthCents(): Promise<number> {
      const r = await one<{ c: number | null }>(
        env.DB,
        "SELECT SUM(m.cents) AS c FROM admin_chat_messages m JOIN admin_chats a ON a.id = m.chat_id WHERE a.user_id = ? AND m.created_at >= ?",
        [userId, `${now().slice(0, 7)}-01`],
      );
      const pieces = await all<{ usage: string }>(
        env.DB,
        "SELECT usage FROM drafts WHERE user_id = ? AND created_at >= ? AND id IN (SELECT draft_id FROM admin_chats WHERE draft_id IS NOT NULL)",
        [userId, `${now().slice(0, 7)}-01`],
      );
      return (
        (r?.c ?? 0) +
        pieces.reduce((n, p) => n + (Number(parse<{ cents?: number }>(p.usage, {})?.cents) || 0), 0)
      );
    },
    async messages(chatId: string): Promise<ChatMessage[]> {
      const rows = await all<{
        role: "user" | "assistant";
        text: string;
        did: string;
        change_id: string | null;
        cents: number;
      }>(
        env.DB,
        "SELECT role, text, did, change_id, cents FROM admin_chat_messages WHERE chat_id = ? ORDER BY id",
        [chatId],
      );
      return rows.map((r) => ({
        role: r.role,
        text: r.text,
        did: parse<string[]>(r.did, []),
        changeId: r.change_id,
        cents: r.cents ?? 0,
      }));
    },
    async say(chatId: string, m: ChatMessage): Promise<void> {
      const at = now();
      await run(
        env.DB,
        "INSERT INTO admin_chat_messages (chat_id, role, text, did, change_id, cents, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [chatId, m.role, m.text, JSON.stringify(m.did), m.changeId, m.cents, at],
      );
      await run(env.DB, "UPDATE admin_chats SET cents = cents + ?, updated_at = ? WHERE id = ?", [
        m.cents,
        at,
        chatId,
      ]);
    },
    async changes(chatId: string): Promise<Change[]> {
      return (
        await all<ChangeRow>(
          env.DB,
          "SELECT id, chat_id, edits, status, created_at FROM site_changes WHERE chat_id = ? AND user_id = ? ORDER BY created_at",
          [chatId, userId],
        )
      ).map(changeOf);
    },
    async change(id: string): Promise<Change | null> {
      const r = await one<ChangeRow>(
        env.DB,
        "SELECT id, chat_id, edits, status, created_at FROM site_changes WHERE id = ? AND user_id = ?",
        [id, userId],
      );
      return r ? changeOf(r) : null;
    },
    /** Changes nobody has decided on yet, newest first. */
    async waiting(): Promise<Change[]> {
      return (
        await all<ChangeRow>(
          env.DB,
          "SELECT id, chat_id, edits, status, created_at FROM site_changes WHERE user_id = ? AND status = 'waiting' ORDER BY created_at DESC LIMIT 10",
          [userId],
        )
      ).map(changeOf);
    },
    /** A new proposal. An undecided one in the same chat gives way to it. */
    async propose(chatId: string, edits: Edit[]): Promise<string> {
      const id = newId();
      await run(
        env.DB,
        "UPDATE site_changes SET status = 'replaced' WHERE chat_id = ? AND user_id = ? AND status = 'waiting'",
        [chatId, userId],
      );
      await run(
        env.DB,
        "INSERT INTO site_changes (id, chat_id, user_id, publication, edits, status, created_at) VALUES (?, ?, ?, ?, ?, 'waiting', ?)",
        [id, chatId, userId, PUBLICATION, JSON.stringify(edits), now()],
      );
      return id;
    },
    /** Publish, undo, or set aside. Each only from the state it makes sense
     *  in, so a page left open cannot redo an old decision. */
    async decide(id: string, act: "publish" | "undo" | "drop"): Promise<void> {
      const at = now();
      if (act === "publish")
        await run(
          env.DB,
          "UPDATE site_changes SET status = 'live', published_at = ?, undone_at = NULL WHERE id = ? AND user_id = ? AND status IN ('waiting', 'undone')",
          [at, id, userId],
        );
      else if (act === "undo")
        await run(
          env.DB,
          "UPDATE site_changes SET status = 'undone', undone_at = ? WHERE id = ? AND user_id = ? AND status = 'live'",
          [at, id, userId],
        );
      else
        await run(
          env.DB,
          "UPDATE site_changes SET status = 'dropped' WHERE id = ? AND user_id = ? AND status = 'waiting'",
          [id, userId],
        );
    },
  };
}
export type ChatStore = ReturnType<typeof chatStore>;
