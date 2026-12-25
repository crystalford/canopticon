// Writing a piece from Admin's chat (2026-12-24). The writer is the writing
// workspace's own (write/agent.ts): the same instructions, the points shown
// before anything is written, and every quotation checked word for word. This
// file joins it to a chat and says where the piece stands.

import type { Env } from "../env";
import { resolveOperatorId } from "../public/data";
import { twinPath } from "../site/mcp";
import { refreshUploads } from "../site/uploads";
import {
  type ChatItem,
  type StreamFn,
  type WriteEvent,
  anthropicStream,
  runTurn,
  transcript,
} from "../write/agent";
import { type Draft, type Message, d1Drafts } from "../write/drafts";
import { CLAUDE, ENGINES, defaultEngine, engine } from "../write/engines";
import { d1Entries } from "../write/entries";
import { d1Notes } from "../write/notes";
import { changedSince, latestVersion, publishProblems } from "../write/publish";
import { d1Reads } from "../write/read";
import { d1Sources } from "../write/research";
import { loadStoredKey } from "../write/stored-key";
import { type Chat, type ChatStore, chatStore } from "./store";
import { type Pieces, runChat } from "./turn";

/** Claude writing with Opus to consult: about half of what Opus alone costs. */
const CLAUDE_WRITER = ENGINES.find((e) => e.advisor)?.id ?? CLAUDE;
export const GO_ON = "Go on from where you stopped.";

export function piecesFor(env: Env, userId: string, store: ChatStore, chatId: string): Pieces {
  const drafts = d1Drafts(env, userId);
  return {
    async list() {
      return (await drafts.list())
        .filter((d) => d.kind === "article" && !d.meta.closed)
        .slice(0, 30)
        .map((d) => ({
          id: d.id,
          title: d.meta.title || d.meta.seed?.slice(0, 120) || "Untitled",
          live: d.status === "published",
          updatedAt: d.updatedAt,
        }));
    },
    async start(writer) {
      const d = await drafts.create("article");
      const runs = writer === "claude" ? CLAUDE_WRITER : await defaultEngine(env.DB, userId);
      await drafts.save(d.id, { meta: { ...d.meta, engine: runs } });
      await store.write(chatId, d.id, 0);
    },
    async open(id) {
      const d = await drafts.get(id).catch(() => null);
      if (!d || d.kind !== "article") return false;
      await store.write(chatId, d.id, (await drafts.messages(d.id)).length);
      return true;
    },
  };
}

/** Whether a piece's conversation is waiting on the writer. */
const unfinished = (all: Message[], from: number): boolean => {
  const last = all[all.length - 1];
  return (
    all.length <= from ||
    last?.role === "user" ||
    (Array.isArray(last?.content) && last.content.some((b) => b.type === "tool_use"))
  );
};

/** What the page is told while it waits. */
export type WorkEvent = { type: "did"; text: string } | { type: "error"; message: string };

/** Make the next answer in a chat, or finish one that was cut off: a change to
 *  the site, or a turn of the writer when the chat has a piece. `text` is a new
 *  message to the writer; without one it goes on from where things stand. The
 *  chat must be claimed first (store.begin or takeOver). */
export async function work(
  env: Env,
  userId: string,
  chatId: string,
  text: string,
  emit: (e: WorkEvent) => void,
  /** A stand-in for Claude, in tests. */
  fake?: StreamFn,
): Promise<void> {
  const store = chatStore(env, userId);
  const drafts = d1Drafts(env, userId);
  const alive = setInterval(() => void store.beat(chatId).catch(() => {}), 15_000);
  try {
    await loadStoredKey(env);
    await refreshUploads(env).catch(() => {});
    const stream = fake ?? (await anthropicStream(env));
    let chat = await store.get(chatId);
    if (!chat) return;
    let brief = text;
    if (!chat.draftId) {
      if (!stream) {
        emit({ type: "error", message: "Claude is not connected. Add a key in Settings." });
        return;
      }
      const { default: site } = await import("../site/routes");
      const handed = await runChat({
        stream,
        store,
        chatId,
        // A piece's text is its Markdown twin, the same page a reader can open.
        read: async (route) => {
          const path = twinPath(route);
          if (!path) return null;
          const res = await site.request(path, {}, env);
          return res.ok ? await res.text() : null;
        },
        emit,
        pieces: piecesFor(env, userId, store, chatId),
      });
      if (!handed) return;
      brief = handed.brief;
      chat = await store.get(chatId);
    }
    if (!chat?.draftId) return;
    const all = await drafts.messages(chat.draftId);
    if (!brief) {
      if (!unfinished(all, chat.draftFrom)) return;
      brief =
        all.length > chat.draftFrom
          ? GO_ON
          : (await store.messages(chatId))
              .filter((m) => m.role === "user")
              .map((m) => m.text)
              .join("\n\n");
    }
    await runTurn({
      stream,
      env,
      store: drafts,
      entries: d1Entries(env, userId),
      sources: d1Sources(env, userId),
      notes: d1Notes(env, userId),
      reads: d1Reads(env, userId),
      draftId: chat.draftId,
      text: brief,
      defaultEngine: await defaultEngine(env.DB, userId),
      emit: (e: WriteEvent) => {
        if (e.type === "activity" || e.type === "update") emit({ type: "did", text: e.text });
        else if (e.type === "error") emit(e);
      },
    });
  } finally {
    clearInterval(alive);
    await store.end(chatId).catch(() => {});
  }
}

/** The every-minute check: go on with an answer whose page was closed. */
export async function finishCutOff(env: Env, fake?: StreamFn): Promise<string | null> {
  const userId = await resolveOperatorId(env.DB).catch(() => null);
  if (!userId) return null;
  const store = chatStore(env, userId);
  const id = await store.takeOver();
  if (!id) return null;
  // The turn that was cut off still holds the draft.
  const draftId = (await store.get(id))?.draftId;
  if (draftId) await d1Drafts(env, userId).unlock(draftId);
  await work(env, userId, id, "", () => {}, fake);
  return id;
}

export interface PieceState {
  draft: Draft;
  /** What was said since this chat began it, its first message left out: it
   *  is the chat's own. */
  items: ChatItem[];
  /** The last message has no answer: the turn stopped part way. */
  stopped: boolean;
  writer: string;
  /** Why it cannot publish yet. */
  problems: string[];
  live: { slug: string; version: number; changed: boolean } | null;
}

export async function pieceState(env: Env, userId: string, chat: Chat): Promise<PieceState | null> {
  if (!chat.draftId) return null;
  const drafts = d1Drafts(env, userId);
  const draft = await drafts.get(chat.draftId).catch(() => null);
  if (!draft) return null;
  const all = await drafts.messages(draft.id);
  const items = transcript(all.slice(chat.draftFrom)).filter((i) => i.text !== GO_ON);
  if (items[0]?.who === "you") items.shift();
  const v = await latestVersion(env, userId, draft.id).catch(() => null);
  return {
    draft,
    items,
    stopped: unfinished(all, chat.draftFrom),
    writer: engine(draft.meta.engine ?? CLAUDE).label,
    problems: draft.body.trim() ? await publishProblems(env, userId, draft) : [],
    live:
      v && draft.status === "published"
        ? { slug: v.slug, version: v.version, changed: changedSince(draft, v) }
        : null,
  };
}
