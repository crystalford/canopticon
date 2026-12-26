// Writing a piece from Admin's chat (2026-12-24). The writer is the writing
// workspace's own (write/agent.ts): the same instructions, the points shown
// before anything is written, and every quotation checked word for word. This
// file joins it to a chat and says where the piece stands.

import { addOnsOff, on, withAddOns } from "../addons/state";
import type { Env } from "../env";
import { searchAll } from "../find/all";
import { all, one } from "../lib/d1";
import { resolveOperatorId } from "../public/data";
import { twinPath } from "../site/mcp";
import { receiptLine } from "../site/pages/read";
import { proposalCard } from "../site/pages/write";
import { refreshUploads } from "../site/uploads";
import { storyLook } from "../story/look";
import { followed } from "../story/own";
import { storyAbout, storyBriefing, storyThin } from "../story/view";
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
import { type Differs, d1Facts } from "../write/facts";
import { type LengthAsked, lengthAsked } from "../write/length";
import { d1Notes, sectionsOf } from "../write/notes";
import { type PointsRow, findPoints, fingerprint, pointStore } from "../write/points";
import { type Progress, reportState, wordCount } from "../write/progress";
import { articleTopics, changedSince, latestVersion, publishProblems } from "../write/publish";
import { START_READ, d1Reads } from "../write/read";
import { checkReport, d1Sources, reportProblems } from "../write/research";
import { listSources, sourceTitles } from "../write/sources";
import { loadStoredKey } from "../write/stored-key";
import { type Chat, type ChatStore, chatStore } from "./store";
import { type Pieces, runChat } from "./turn";

/** Claude writing with Opus to consult: about half of what Opus alone costs. */
const CLAUDE_WRITER = ENGINES.find((e) => e.advisor)?.id ?? CLAUDE;
export const GO_ON = "Go on from where you stopped.";

const WHAT = { article: "piece", research: "research", read: "reading" } as const;
/** A conversation's name, for a list: what it wrote, or how it began. */
export const draftTitle = (d: Draft): string =>
  (d.meta.title || d.meta.seed?.replace(/\s+/g, " ").slice(0, 90) || "").replace(/^Read: /, "") ||
  `Untitled ${WHAT[d.kind]}`;
const finished = (d: Draft): boolean =>
  d.kind === "article" ? d.status === "published" : d.kind === "research" && !!d.meta.savedAs;

export function piecesFor(env: Env, userId: string, store: ChatStore, chatId: string): Pieces {
  const drafts = d1Drafts(env, userId);
  const engineFor = async (who: "usual" | "claude") =>
    who === "claude" ? CLAUDE_WRITER : await defaultEngine(env.DB, userId);
  return {
    async list() {
      return (await drafts.list())
        .filter((d) => !d.meta.closed && (d.usage.cents > 0 || d.meta.title))
        .slice(0, 40)
        .map((d) => ({
          id: d.id,
          what: WHAT[d.kind],
          title: draftTitle(d),
          done: finished(d),
          updatedAt: d.updatedAt,
        }));
    },
    async documents() {
      return (await listSources(env)).map((s) => ({
        id: s.id,
        title: s.title,
        about: `${s.kind}, ${s.date}${s.status === "waiting" ? ", uploaded, not published" : ""}`,
      }));
    },
    async start(what, who) {
      const d = await drafts.create(what === "piece" ? "article" : "research");
      await drafts.save(d.id, {
        meta: {
          ...d.meta,
          engine: await engineFor(who),
          ...(what === "claim" ? { mode: "thesis" as const } : {}),
        },
      });
      await store.write(chatId, d.id, 0);
    },
    async read(id, who) {
      const { startRead } = await import("../operator/routes/read");
      const to = await startRead(env, userId, id, await engineFor(who));
      const draftId = to ? /\/admin\/write\/([^/?]+)/.exec(to)?.[1] : null;
      if (!draftId) return null;
      const held = (await drafts.messages(draftId)).length;
      await store.write(chatId, draftId, held);
      // Read before: he is asking about what was found.
      if (held) return "Answer from your reading of this document above.";
      const title = (await sourceTitles(env, [id])).get(id) ?? id;
      return START_READ(title, id);
    },
    async open(id) {
      const d = await drafts.get(id).catch(() => null);
      if (!d) return false;
      await store.write(chatId, d.id, (await drafts.messages(d.id)).length);
      return true;
    },
  };
}

/** Where a report stands, in words: progress.ts's true counts. */
export function progressLine(p: Progress): string {
  const n = (k: number, one: string) => `${k} ${one}${k === 1 ? "" : "s"}`;
  const read = p.pages ? `, ${n(p.pages, "page")} read` : "";
  if (p.stage === "plan") return `Planning the report${read}`;
  if (p.stage === "research")
    return `${n(p.researchers.working, "researcher")} at work${read}${p.notes ? `, ${n(p.notes, "note")} taken` : ""}`;
  if (p.stage === "write")
    return `Writing: ${p.written} of ${n(p.sections, "section")} done${read}`;
  if (p.stage === "review") return `${n(p.reviewers.working, "reviewer")} checking it${read}`;
  return `Writing the summary${read}`;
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

/** Keeps the length he asks for with the piece, read from his own words and
 *  never from what the writer is given. It holds until the piece is written;
 *  after that a message that names no length is free of the last one, so "add
 *  a section on X" is not cut back to where it was. */
export async function holdLength(
  drafts: ReturnType<typeof d1Drafts>,
  draftId: string,
  /** What he said, the newest first. */
  said: string[],
): Promise<void> {
  const d = await drafts.get(draftId);
  if (!d || !said.some((s) => s.trim())) return;
  const now = wordCount(d.body);
  let asked: LengthAsked | null = null;
  // Once there is a piece, only the message just sent can change its length.
  for (const s of now ? said.filter((x) => x.trim()).slice(0, 1) : said)
    asked ??= lengthAsked(s, now, d.kind);
  if (!asked && !(d.meta.length && now)) return;
  const { length: _was, ...rest } = d.meta;
  await drafts.save(draftId, { meta: asked ? { ...rest, length: asked } : rest });
}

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
  // Finished by the every-minute check too, where there is no page to ask.
  const off = await addOnsOff(env, userId).catch(() => new Set<string>());
  return withAddOns(off, () => answer(env, userId, chatId, text, emit, fake));
}

async function answer(
  env: Env,
  userId: string,
  chatId: string,
  text: string,
  emit: (e: WorkEvent) => void,
  fake?: StreamFn,
): Promise<void> {
  const store = chatStore(env, userId);
  const drafts = d1Drafts(env, userId);
  let line: string | null = null;
  const alive = setInterval(() => void store.beat(chatId, line).catch(() => {}), 10_000);
  const did = (text: string) => {
    line = text.slice(0, 200);
    emit({ type: "did", text });
  };
  try {
    await loadStoredKey(env);
    await refreshUploads(env).catch(() => {});
    const stream = fake ?? (await anthropicStream(env));
    let chat = await store.get(chatId);
    if (!chat) return;
    let brief = text;
    // Begun from a story: the chat is told about it, and the writer is given
    // what was kept for it (src/story/view.ts).
    const story = chat.story ? await followed(env, userId, chat.story) : null;
    const given = async (asked: string) =>
      story ? `${asked}\n\n${await storyBriefing(env, userId, story)}` : asked;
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
        find: (q, where) => searchAll(env, userId, q, where),
        ...(story
          ? {
              story: {
                about: await storyAbout(env, userId, story),
                thin: await storyThin(env, userId, story),
                look: async (part, since) => storyLook(env, userId, story, part, since),
              },
            }
          : {}),
      });
      if (!handed) return;
      chat = await store.get(chatId);
      brief =
        chat?.draftId &&
        (await drafts.get(chat.draftId))?.kind !== "read" &&
        !(await drafts.messages(chat.draftId)).length
          ? await given(handed.brief)
          : handed.brief;
    }
    if (!chat?.draftId) return;
    const all = await drafts.messages(chat.draftId);
    // What a report could say, asked for or not finished.
    if (!brief && (await pointStore(env, userId).get(chat.draftId))?.status === "working") {
      await workPoints(env, userId, chat.draftId, stream, did);
      return;
    }
    if (!brief) {
      if (!unfinished(all, chat.draftFrom)) return;
      brief =
        all.length > chat.draftFrom
          ? GO_ON
          : await given(
              (await store.messages(chatId))
                .filter((m) => m.role === "user")
                .map((m) => m.text)
                .join("\n\n"),
            );
    }
    await holdLength(drafts, chat.draftId, [
      text,
      ...(all.length > chat.draftFrom
        ? []
        : (await store.messages(chatId))
            .filter((m) => m.role === "user")
            .map((m) => m.text)
            .reverse()),
    ]);
    await runTurn({
      stream,
      env,
      store: drafts,
      entries: d1Entries(env, userId),
      sources: d1Sources(env, userId),
      notes: d1Notes(env, userId),
      facts: d1Facts(env, userId),
      reads: d1Reads(env, userId),
      draftId: chat.draftId,
      text: brief,
      defaultEngine: await defaultEngine(env.DB, userId),
      emit: (e: WriteEvent) => {
        if (e.type === "activity" || e.type === "update") did(e.text);
        else if (e.type === "progress") did(progressLine(e.p));
        else if (e.type === "error") emit(e);
      },
    });
    // A report just finished for the first time goes on to what it could say.
    if (await wantsPoints(env, userId, chat.draftId))
      await workPoints(env, userId, chat.draftId, stream, did);
  } finally {
    clearInterval(alive);
    await store.end(chatId).catch(() => {});
  }
}

/** A report with every part written, and nothing worked out from it yet. A
 *  claim test gives a verdict instead, and one he stopped is left alone. */
async function wantsPoints(env: Env, userId: string, draftId: string): Promise<boolean> {
  const drafts = d1Drafts(env, userId);
  const d = await drafts.get(draftId);
  if (d?.kind !== "research" || d.meta.mode === "thesis" || !on("pieces")) return false;
  if (!allWritten(d.body)) return false;
  if (d.meta.stopAt && Date.now() - Date.parse(d.meta.stopAt) < 30 * 60_000) return false;
  if (unfinished(await drafts.messages(draftId), 0)) return false;
  const store = pointStore(env, userId);
  const had = await store.get(draftId);
  if (had) return had.status === "working";
  if ((await d1Notes(env, userId).list(draftId)).length < 3) return false;
  await store.want(draftId);
  return true;
}

/** Work out the points for a report that asks for them (write/points.ts). */
async function workPoints(
  env: Env,
  userId: string,
  draftId: string,
  stream: StreamFn | null,
  say: (line: string) => void,
): Promise<void> {
  const store = pointStore(env, userId);
  const drafts = d1Drafts(env, userId);
  const [row, d] = await Promise.all([store.get(draftId), drafts.get(draftId)]);
  if (!row || !d) return;
  try {
    const r = await findPoints({
      env,
      stream,
      draftId,
      title: d.meta.title || "Untitled",
      body: d.body,
      notes: await d1Notes(env, userId).list(draftId),
      own: row.own,
      had: row.points,
      say,
    });
    // A point of his own leaves the rest as they were, and as old as they were.
    await store.keep(draftId, r.points, row.own ? row.madeFrom : fingerprint(d.body), r.cents);
    // Counted with the report, so the month's spending is whole.
    await drafts.save(draftId, { usage: { ...d.usage, cents: d.usage.cents + r.cents } });
  } catch (e) {
    await store.failed(draftId, (e as Error).message || "It could not be worked out.");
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

/** A report that is still being written, for the page to show as it goes. */
export interface ResearchNow {
  sections: Array<{ heading: string; facts: number; written: boolean }>;
  notes: number;
  pages: number;
  known: number;
  since: string;
}
const allWritten = (body: string): boolean => {
  const r = reportState(body);
  return r.sections > 0 && r.written === r.sections && !r.partsLeft;
};
/** Null once every part of the report is there. */
export async function researchNow(
  env: Env,
  userId: string,
  draftId: string | null,
): Promise<ResearchNow | null> {
  if (!draftId) return null;
  const d = await d1Drafts(env, userId).get(draftId);
  if (d?.kind !== "research" || allWritten(d.body)) return null;
  const [notes, pages, before] = await Promise.all([
    d1Notes(env, userId).list(draftId),
    one<{ n: number }>(
      env.DB,
      "SELECT COUNT(DISTINCT url) AS n FROM research_sources WHERE draft_id = ? AND user_id = ? AND kind <> 'record'",
      [draftId, userId],
    ).catch(() => null),
    d1Facts(env, userId)
      .forReport(draftId, d.meta.deepenFrom ? [d.meta.deepenFrom] : [])
      .catch(() => ({ known: 0 })),
  ]);
  return {
    sections: sectionsOf(d.body).map((s) => ({
      heading: s.heading,
      facts: notes.filter((n) => n.section === s.n).length,
      written: !!s.text,
    })),
    notes: notes.length,
    pages: pages?.n ?? 0,
    known: before.known,
    since: d.createdAt,
  };
}

export interface PieceState {
  draft: Draft;
  /** What was said since this chat began it, its first message left out when
   *  it is already the chat's own. */
  items: ChatItem[];
  /** The last message has no answer: the turn stopped part way. */
  stopped: boolean;
  writer: string;
  /** Why it cannot publish (a piece) or be kept (research) yet. */
  problems: string[];
  live: { slug: string; version: number; changed: boolean } | null;
  /** Suggested Lexicon entries, drawn, by the tool call that made them. */
  cards: Map<string, string>;
  /** Research: pages read, and whether keeping it updates the copy there is. */
  research?: {
    pages: number;
    /** Kept from the record's own data, and how many of those the report
     *  cites (write/own-records.ts). */
    looked: number;
    cited: number;
    /** Notes an earlier report had already made, and where this one differs
     *  from earlier ones (write/facts.ts). */
    known: number;
    differs: Differs[];
    update: boolean;
    /** What it could say, and whether the report has changed since. */
    points: PointsRow | null;
    changed: boolean;
    /** While it is still being written. */
    now: ResearchNow | null;
  };
  /** A reading: what it found, the document, and whether that is on its page. */
  read?: { receipt: string; docId: string; readId: string; shown: boolean };
}

export async function pieceState(env: Env, userId: string, chat: Chat): Promise<PieceState | null> {
  if (!chat.draftId) return null;
  const drafts = d1Drafts(env, userId);
  const draft = await drafts.get(chat.draftId).catch(() => null);
  if (!draft) return null;
  const [all, own] = await Promise.all([
    drafts.messages(draft.id),
    chatStore(env, userId).messages(chat.id),
  ]);
  const items = transcript(all.slice(chat.draftFrom)).filter((i) => i.text !== GO_ON);
  if (own.some((m) => m.role === "user") && items[0]?.who === "you") items.shift();
  const written = !!draft.body.trim();
  const base = {
    draft,
    items,
    stopped: unfinished(all, chat.draftFrom),
    writer: engine(draft.meta.engine ?? CLAUDE).label,
    problems: [] as string[],
    live: null,
    cards: new Map<string, string>(),
  };
  if (draft.kind === "read") {
    const read = draft.meta.readId ? await d1Reads(env, userId).get(draft.meta.readId) : null;
    return {
      ...base,
      read: {
        receipt: read ? receiptLine(read) : "Nothing found yet",
        docId: draft.meta.based_on?.[0] ?? "",
        readId: read?.id ?? "",
        shown: read?.status === "shown",
      },
    };
  }
  if (draft.kind === "research") {
    const [pages, before] = await Promise.all([
      d1Sources(env, userId).texts(draft.id),
      d1Facts(env, userId).forReport(
        draft.id,
        draft.meta.deepenFrom ? [draft.meta.deepenFrom] : [],
      ),
    ]);
    const own = new Set(pages.filter((p) => p.kind === "record").map((p) => p.url));
    const points = await pointStore(env, userId).get(draft.id);
    return {
      ...base,
      stopped: base.stopped || points?.status === "working",
      problems: written
        ? reportProblems(draft, checkReport(draft.body, pages), articleTopics())
        : [],
      research: {
        pages: pages.filter((p) => p.kind !== "record").length,
        looked: own.size,
        cited: [...own].filter((u) => draft.body.includes(`](${u})`)).length,
        known: before.known,
        differs: before.differs,
        update: !!draft.meta.savedAs && draft.meta.savedTitle === draft.meta.title,
        points,
        now: await researchNow(env, userId, draft.id),
        changed: !!points?.madeFrom && points.madeFrom !== fingerprint(draft.body),
      },
    };
  }
  const v = await latestVersion(env, userId, draft.id).catch(() => null);
  const proposals = (await d1Entries(env, userId).forDraft(draft.id)).filter((e) => e.toolUseId);
  const titles = proposals.length
    ? await sourceTitles(
        env,
        proposals.map((e) => e.data.doc),
      )
    : new Map<string, string>();
  return {
    ...base,
    problems: written ? await publishProblems(env, userId, draft) : [],
    live:
      v && draft.status === "published"
        ? { slug: v.slug, version: v.version, changed: changedSince(draft, v) }
        : null,
    cards: new Map(
      proposals.map((e) => [
        e.toolUseId as string,
        proposalCard(e, draft.id, titles.get(e.data.doc)),
      ]),
    ),
  };
}

/** Work he has begun that no chat holds yet, as rows for the chat's list. */
export async function olderWork(env: Env, userId: string, held: Set<string>) {
  return (await d1Drafts(env, userId).list())
    .filter((d) => !held.has(d.id) && !d.meta.closed && d.usage.cents > 0)
    .map((d) => ({
      href: `/admin/write/${d.id}`,
      title: draftTitle(d),
      what: WHAT[d.kind],
      cents: d.usage.cents,
      updatedAt: d.updatedAt,
    }));
}

/** Every question he has had researched, newest first, with where each stands. */
export async function researchAsked(env: Env, userId: string) {
  const [drafts, counts, chats, long] = await Promise.all([
    d1Drafts(env, userId).list(),
    pointStore(env, userId).counts(),
    chatStore(env, userId).list(200),
    all<{ id: string; n: number; w: number }>(
      env.DB,
      "SELECT id, length(body_md) AS n, instr(body_md, '_(to write)_') AS w FROM drafts WHERE user_id = ? AND kind = 'research' ORDER BY updated_at DESC LIMIT 200",
      [userId],
    ).catch(() => []),
  ]);
  const text = new Map(long.map((r) => [r.id, r]));
  return drafts
    .filter((d) => d.kind === "research" && !d.meta.closed && (d.usage.cents > 0 || d.meta.title))
    .map((d) => {
      const chat = chats.find((c) => c.draftId === d.id);
      const p = counts.get(d.id);
      const t = text.get(d.id);
      const state = chat?.working
        ? "Working now"
        : !t?.n
          ? "Nothing written yet"
          : t.w
            ? "Not finished"
            : p?.pieceChat || d.meta.articleDraft
              ? "Piece begun from it"
              : p?.n
                ? `${p.n} ${p.n === 1 ? "point" : "points"} to choose from`
                : d.meta.mode === "thesis"
                  ? "Claim tested"
                  : "Report ready";
      return {
        href: chat ? `/admin/chat/${chat.id}` : `/admin/write/${d.id}`,
        title: chat?.title || draftTitle(d),
        state,
        at: d.updatedAt,
      };
    });
}
