// Admin's chat (src/chat/): a change waits for Publish, every figure in a new
// title is in the piece, Undo brings back what was there, and a preview never
// shows on the public site.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type Anthropic from "@anthropic-ai/sdk";
import { afterEach, describe, expect, it } from "vitest";
import { finishCutOff, olderWork, pieceState, progressLine, work } from "../src/chat/piece";
import { type ChatStore, chatStore, liveEdits } from "../src/chat/store";
import { historyOf, resolveEdits, runChat } from "../src/chat/turn";
import type { Env } from "../src/env";
import app from "../src/index";
import { catalog } from "../src/site/catalog";
import { publicResearch } from "../src/site/content/store";
import { setSiteEdits, withEdits } from "../src/site/edits";
import { renderChangePreview, renderChat, renderChatHome } from "../src/site/pages/chat";
import { renderFront } from "../src/site/pages/front";
import { newsEntries } from "../src/site/pages/news";
import { photoFor } from "../src/site/photos";
import type { StreamFn } from "../src/write/agent";
import { d1Drafts } from "../src/write/drafts";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: new (
    p: string,
  ) => {
    exec(sql: string): void;
    prepare(sql: string): {
      all(...a: unknown[]): Array<Record<string, unknown>>;
      run(...a: unknown[]): unknown;
    };
  };
};
function makeEnv(): Env {
  const db = new DatabaseSync(":memory:");
  const dir = "../../supabase/migrations";
  for (const f of readdirSync(dir)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(`${dir}/${f}`, "utf8"));
  db.exec("INSERT INTO users (id, email) VALUES ('u1', 'x@example.com')");
  const DB = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...a: unknown[]) {
          args = a;
          return stmt;
        },
        all: async () => ({ results: db.prepare(sql).all(...args) }),
        first: async () => db.prepare(sql).all(...args)[0] ?? null,
        run: async () => {
          const r = db.prepare(sql).run(...args) as { changes: number | bigint };
          return { results: [], meta: { changes: Number(r.changes) } };
        },
      };
      return stmt;
    },
  };
  return { DB } as unknown as Env;
}

const GAC = "/articles/global-affairs-program-list";
const TITLE = "Global Affairs went from 43 programs to 8 in one year";
const read = async (route: string) => {
  const r = await app.fetch(new Request(`http://test${route}.md`), { LOG_LEVEL: "error" } as never);
  return r.ok ? await r.text() : null;
};

/** A fake Claude that answers each call with the next scripted blocks. */
function fake(script: unknown[][]): { stream: StreamFn; calls: Array<{ messages: unknown[] }> } {
  const calls: Array<{ messages: unknown[] }> = [];
  const stream = ((params: { messages: unknown[] }) => {
    calls.push(structuredClone(params));
    const content = script.shift() ?? [{ type: "text", text: "(out of script)" }];
    return {
      on() {
        return this;
      },
      finalMessage: async () =>
        ({
          content,
          usage: { input_tokens: 10_000, output_tokens: 1_000 },
        }) as unknown as Anthropic.Beta.BetaMessage,
    };
  }) as unknown as StreamFn;
  return { stream, calls };
}
const use = (id: string, name: string, input: unknown) => ({ type: "tool_use", id, name, input });
const propose = (edits: unknown[]) => use("p", "propose_change", { edits });

async function ask(store: ChatStore, chatId: string, script: unknown[][]) {
  const f = fake(script);
  const errors: string[] = [];
  await runChat({
    stream: f.stream,
    store,
    chatId,
    read,
    emit: (e) => {
      if (e.type === "error") errors.push(e.message);
    },
  });
  return { ...f, errors };
}

afterEach(() => setSiteEdits([]));

describe("a change asked for in the chat", () => {
  it("waits until Publish, goes live with it, and Undo brings back what was there", async () => {
    const env = makeEnv();
    const store = chatStore(env, "u1");
    const id = await store.create("Lead with the Global Affairs piece and say what happened");
    await ask(store, id, [
      [use("r", "read_piece", { route: GAC })],
      [
        propose([
          { field: "lead", route: "/", to: GAC },
          { field: "title", route: GAC, to: TITLE },
        ]),
      ],
      [{ type: "text", text: "Two changes." }],
    ]);
    const before = renderFront({});
    expect(await liveEdits(env, "u1")).toEqual([]);
    const [change] = await store.changes(id);
    if (!change) throw new Error("no change");
    expect(change.status).toBe("waiting");
    const preview = renderChangePreview(change);
    expect(preview).toContain(`class="pho lead"`);
    expect(preview.slice(preview.indexOf('class="pho lead"')).slice(0, 1600)).toContain(TITLE);
    // Drawing the preview changed nothing on the site.
    expect(renderFront({})).toBe(before);

    await store.decide(change.id, "publish");
    setSiteEdits(await liveEdits(env, "u1"));
    const live = renderFront({});
    expect(live.slice(live.indexOf('class="pho lead"')).slice(0, 1600)).toContain(TITLE);
    // The piece's own page keeps its own title.
    expect(await (await app.fetch(new Request(`http://test${GAC}`), env)).text()).toContain(
      "Global Affairs Canada's program list",
    );

    await store.decide(change.id, "undo");
    setSiteEdits(await liveEdits(env, "u1"));
    expect(renderFront({})).toBe(before);
  });

  it("gives way to the next one, and an old button cannot publish it", async () => {
    const store = chatStore(makeEnv(), "u1");
    const id = await store.create("Change the title");
    const one = await store.propose(id, [
      { route: GAC, field: "title", now: "One", was: "a", says: "One" },
    ]);
    await store.propose(id, [{ route: GAC, field: "title", now: "Two", was: "a", says: "Two" }]);
    await store.decide(one, "publish");
    expect((await store.changes(id)).map((c) => c.status)).toContain("replaced");
    expect((await store.change(one))?.status).toBe("replaced");
  });

  it("belongs to a writer: another person's id finds nothing", async () => {
    const env = makeEnv();
    const id = await chatStore(env, "u1").create("Mine");
    expect(await chatStore(env, "u2").get(id)).toBeNull();
    expect(await chatStore(env, "u2").list()).toEqual([]);
  });

  it("keeps the answer, what it looked at and what it cost", async () => {
    const store = chatStore(makeEnv(), "u1");
    const id = await store.create("What leads now?");
    const { calls } = await ask(store, id, [
      [use("f", "find_pieces", { query: "Global Affairs" })],
      [{ type: "text", text: "The newest news piece." }],
    ]);
    const last = (await store.messages(id))[1];
    expect(last?.text).toBe("The newest news piece.");
    expect(last?.did).toEqual(["Looked through the pieces"]);
    // Two calls of 10,000 in at $2 and 1,000 out at $10 a million.
    expect(last?.cents).toBeCloseTo(6);
    expect(await store.monthCents()).toBeCloseTo(6);
    expect(JSON.stringify(calls[1]?.messages)).toContain(GAC);
  });

  it("leaves the question open when Claude fails, so it can be tried again", async () => {
    const store = chatStore(makeEnv(), "u1");
    const id = await store.create("Lead with something");
    const errors: string[] = [];
    await runChat({
      stream: (() => ({
        on() {},
        finalMessage: async () => {
          throw Object.assign(new Error("overloaded"), { status: 529 });
        },
      })) as unknown as StreamFn,
      store,
      chatId: id,
      read,
      emit: (e) => {
        if (e.type === "error") errors.push(e.message);
      },
    });
    expect(errors).toEqual(["Claude is busy. Try again in a minute."]);
    const [chat, messages] = [await store.get(id), await store.messages(id)];
    if (!chat) throw new Error("no chat");
    expect(messages.length).toBe(1);
    expect(renderChat({ chat, messages, changes: [], start: false })).toContain("Try again");
  });
});

describe("writing a piece", () => {
  const DRAFT = {
    title: "Coal and the export ban",
    dek: "What the ban covered.",
    topic: "Canadian economy & policy",
    thesis: "A thesis.",
    based_on: [],
    body: "Ottawa stopped the work in November 2024.",
  };
  const hand = [use("s", "start", { what: "piece", who: "claude" })];

  it("hands the chat to the writer, who answers in the same chat", async () => {
    const env = makeEnv();
    const store = chatStore(env, "u1");
    const id = await store.create("Write a piece about the coal export ban");
    expect(await store.begin(id)).toBe(true);
    const f = fake([hand, [{ type: "text", text: "Two points. First, …" }]]);
    await work(env, "u1", id, "", () => {}, f.stream);
    const chat = await store.get(id);
    if (!chat?.draftId) throw new Error("no piece");
    expect(chat.working).toBe(false);
    // The writer was given his words, not ours.
    expect(JSON.stringify(f.calls[1]?.messages)).toContain("the coal export ban");
    let piece = await pieceState(env, "u1", chat);
    expect(piece?.items.map((i) => i.text)).toEqual(["Two points. First, …"]);
    expect(piece?.stopped).toBe(false);

    // What he says next goes to the writer, and a page appears beside it.
    await store.begin(id);
    const g = fake([
      [use("w", "write_draft", DRAFT)],
      [{ type: "text", text: "It is on the page." }],
    ]);
    await work(env, "u1", id, "Go ahead with those", () => {}, g.stream);
    piece = await pieceState(env, "u1", chat);
    expect(piece?.draft.body).toContain("November 2024");
    expect(piece?.problems.join(" ")).toContain("quotes nothing");
    const html = renderChat({
      chat: (await store.get(id)) ?? chat,
      messages: await store.messages(id),
      changes: [],
      start: false,
      piece,
    });
    expect(html).toContain("Go ahead with those");
    expect(html).toContain("Before it can be published");
    expect(html).toContain(`/admin/write/${chat.draftId}/preview`);
    expect(html).not.toContain("/piece/publish");
    // The chat goes by the piece's title, and its cost counts the writing.
    expect((await store.list())[0]).toMatchObject({ title: DRAFT.title });
    expect((await store.get(id))?.cents).toBeGreaterThan(9);
  });

  it("goes on with a piece he started before, without repeating its conversation", async () => {
    const env = makeEnv();
    const drafts = d1Drafts(env, "u1");
    const d = await drafts.create("article");
    await drafts.save(d.id, { meta: { title: "An old piece", engine: "claude" }, body: "Text." });
    await drafts.append(d.id, [
      { role: "user", content: "old question" },
      { role: "assistant", content: "old answer" },
    ]);
    const store = chatStore(env, "u1");
    const id = await store.create("Go on with the old piece");
    await store.begin(id);
    const f = fake([
      [use("l", "find_work", {})],
      [use("o", "open", { id: d.id })],
      [{ type: "text", text: "Here is where it stands." }],
    ]);
    await work(env, "u1", id, "", () => {}, f.stream);
    const chat = await store.get(id);
    if (!chat) throw new Error("no chat");
    const piece = await pieceState(env, "u1", chat);
    expect(piece?.items.map((i) => i.text)).toEqual(["Here is where it stands."]);
    // The writer still has the whole of it.
    expect(JSON.stringify(f.calls[2]?.messages)).toContain("old answer");
  });

  it("goes on by itself when the page was closed part way, and only then", async () => {
    const env = makeEnv();
    const store = chatStore(env, "u1");
    const id = await store.create("Write a piece about coal");
    await store.begin(id);
    // Being worked on: a second message is turned away, and nothing takes over.
    expect(await store.begin(id)).toBe(false);
    expect(await finishCutOff(env)).toBeNull();
    // The writer had begun, then the page was closed and everything stopped.
    const drafts = d1Drafts(env, "u1");
    const d = await drafts.create("article");
    await drafts.save(d.id, { meta: { engine: "claude" } });
    await store.write(id, d.id, 0);
    await drafts.lock(d.id);
    await drafts.append(d.id, [{ role: "user", content: "Write a piece about coal" }]);
    await env.DB.prepare("UPDATE admin_chats SET work_beat = ? WHERE id = ?")
      .bind(new Date(Date.now() - 120_000).toISOString(), id)
      .run();
    const f = fake([[{ type: "text", text: "The points." }]]);
    expect(await finishCutOff(env, f.stream)).toBe(id);
    const chat = await store.get(id);
    if (!chat) throw new Error("no chat");
    expect(chat.working).toBe(false);
    const piece = await pieceState(env, "u1", chat);
    expect(piece?.stopped).toBe(false);
    expect(piece?.items.map((i) => i.text)).toEqual(["The points."]);
    expect(await finishCutOff(env)).toBeNull();
  });
});

describe("everything else he can ask for", () => {
  const begin = async (env: Env, text: string, script: unknown[][]) => {
    const store = chatStore(env, "u1");
    const id = await store.create(text);
    await store.begin(id);
    const said: string[] = [];
    const f = fake(script);
    await work(
      env,
      "u1",
      id,
      "",
      (e) => said.push(e.type === "did" ? e.text : e.message),
      f.stream,
    );
    const chat = await store.get(id);
    if (!chat) throw new Error("no chat");
    return { store, chat, said, f, piece: await pieceState(env, "u1", chat) };
  };

  it("starts research, and a claim to test, in the same chat", async () => {
    for (const [what, mode] of [
      ["research", undefined],
      ["claim", "thesis"],
    ] as const) {
      const { piece, f } = await begin(makeEnv(), "Do short-term rental bans lower rents?", [
        [use("s", "start", { what, who: "claude" })],
        [{ type: "text", text: "I will look at three cities." }],
      ]);
      expect(piece?.draft.kind).toBe("research");
      expect(piece?.draft.meta.mode).toBe(mode);
      expect(piece?.items.map((i) => i.text)).toEqual(["I will look at three cities."]);
      expect(JSON.stringify(f.calls[1]?.messages)).toContain("rental bans");
    }
  });

  it("reads a document closely, and opens the reading there is the second time", async () => {
    const env = makeEnv();
    const doc = publicResearch()[0]?.id ?? "";
    const script = (): unknown[][] => [
      [use("f", "find_documents", { query: "report" })],
      [use("r", "read_document", { id: doc, who: "claude" })],
      [{ type: "text", text: "Nine figures." }],
    ];
    const one = await begin(env, "Read that report", script());
    expect(one.piece?.draft.kind).toBe("read");
    expect(JSON.stringify(one.f.calls[2]?.messages)).toContain(doc);
    const page = renderChat({
      chat: one.chat,
      messages: await one.store.messages(one.chat.id),
      changes: [],
      start: false,
      piece: one.piece,
    });
    expect(page).toContain("What it found");
    expect(page).toContain(`/op/read/${one.piece?.read?.readId}/show`);
    const two = await begin(env, "What did that report say on rents?", script());
    expect(two.chat.draftId).toBe(one.chat.draftId);
    expect(two.piece?.items.map((i) => i.text)).toEqual(["Nine figures."]);
  });

  it("lists work begun before there was a chat, once, and opens it whole", async () => {
    const env = makeEnv();
    const drafts = d1Drafts(env, "u1");
    const d = await drafts.create("research");
    await drafts.save(d.id, {
      meta: { title: "Old research", engine: "claude" },
      usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cents: 215 },
    });
    await drafts.append(d.id, [
      { role: "user", content: "old question" },
      { role: "assistant", content: "old answer" },
    ]);
    const older = await olderWork(env, "u1", new Set());
    const home = renderChatHome({
      chats: [],
      older,
      waiting: [],
      uploads: [{ title: "A report", about: "Uploaded, not published" }],
      monthCents: 0,
      route: "anthropic",
    });
    expect(home).toContain(`href="/admin/write/${d.id}"`);
    expect(home).toContain("Old research");
    expect(home).toContain("A report");
    const store = chatStore(env, "u1");
    const id = await store.forDraft(d.id, "Old research", null);
    expect(await store.forDraft(d.id, "Old research", null)).toBe(id);
    const chat = await store.get(id);
    if (!chat) throw new Error("no chat");
    // Its own first question is shown: no message in the chat says it.
    expect((await pieceState(env, "u1", chat))?.items.map((i) => i.text)).toEqual([
      "old question",
      "old answer",
    ]);
    expect(await olderWork(env, "u1", new Set([d.id]))).toEqual([]);
  });

  it("says where a report stands in true counts", () => {
    const p = {
      stage: "research",
      sections: 5,
      written: 0,
      researchers: { working: 3, done: 1 },
      reviewers: { working: 0, done: 0 },
      notes: 12,
      pages: 1,
      searches: 4,
    } as const;
    expect(progressLine(p)).toBe("3 researchers at work, 1 page read, 12 notes taken");
    expect(progressLine({ ...p, stage: "write", written: 2 })).toBe(
      "Writing: 2 of 5 sections done, 1 page read",
    );
  });
});

describe("the preview", () => {
  const of = (route: string) =>
    renderChangePreview({
      id: "x",
      chatId: "y",
      edits: [{ route, field: "photo", now: "pearson", was: "", says: "" }],
      status: "waiting",
      createdAt: "",
    });
  it("is the front page for a piece at its top, and the piece itself for any other", () => {
    expect(of(GAC)).toContain('class="hero"');
    const other = of("/articles/self-extinguishing-maintenance");
    expect(other).not.toContain('class="hero"');
    expect(other).toContain("/photo/pearson.webp");
  });
});

describe("the checks on a change", () => {
  const problems = async (e: object) => (await resolveEdits([e], read)).problems.join(" ");

  it("turns down a figure the piece does not have, and takes one it does", async () => {
    expect(
      await problems({ field: "title", route: GAC, to: "Global Affairs cut 57 programs" }),
    ).toContain("57");
    expect(await problems({ field: "title", route: GAC, to: TITLE })).toBe("");
  });

  it("turns down pieces, photographs and fields that do not exist, and long titles", async () => {
    expect(await problems({ field: "lead", route: "/", to: "/articles/nope" })).toContain("nope");
    expect(await problems({ field: "photo", route: GAC, to: "nope" })).toContain("nope");
    expect(await problems({ field: "body", route: GAC, to: "x" })).toContain("cannot");
    expect(await problems({ field: "title", route: GAC, to: "word ".repeat(30) })).toContain("90");
  });

  it("goes back to what the piece was made with", async () => {
    setSiteEdits([{ route: GAC, field: "title", now: TITLE }]);
    const { edits } = await resolveEdits([{ field: "title", route: GAC, to: "original" }], read);
    expect(edits[0]).toMatchObject({ now: null, was: TITLE });
    expect(edits[0]?.says).toBe(catalog().find((i) => i.route === GAC)?.entry.title);
  });

  it("changes a photograph and keeps the piece's own line", () => {
    const own = photoFor(GAC);
    const other = photoFor("/articles/canada-world-bank-climate-fund-loans");
    if (!own || !other) throw new Error("no photograph");
    withEdits([{ route: GAC, field: "photo", now: other.name }], () => {
      expect(photoFor(GAC)?.name).toBe(other.name);
      expect(photoFor(GAC)?.shows).toBe(other.shows);
      expect(photoFor(GAC)?.line).toBe(own.line);
    });
    expect(photoFor(GAC)).toEqual(own);
  });
});

describe("the front page", () => {
  it("is headed Newest only while the newest news piece leads", () => {
    const newest = newsEntries()[0]?.route ?? "";
    expect(renderFront({})).toContain('<h2 id="fp-new">Newest</h2>');
    setSiteEdits([{ route: "/", field: "lead", now: GAC }]);
    const html = renderFront({});
    expect(html).toContain('<h2 id="fp-new">Start here</h2>');
    // The piece it took the place of is still at the top.
    expect(html).toContain(`href="${newest}" class="pho"`);
    // A lead that is no longer published falls back to the newest.
    setSiteEdits([{ route: "/", field: "lead", now: "/articles/gone" }]);
    expect(renderFront({})).toContain('<h2 id="fp-new">Newest</h2>');
  });
});

describe("the chat's pages", () => {
  it("escape what was typed, and say what the chat can do", () => {
    const html = renderChat({
      chat: {
        id: "a".repeat(16),
        title: "<b>x</b>",
        cents: 0,
        updatedAt: "",
        draftId: null,
        draftFrom: 0,
        working: false,
        line: null,
        story: null,
      },
      messages: [
        { role: "user", text: "<script>alert(1)</script>", did: [], changeId: null, cents: 0 },
      ],
      changes: [],
      start: false,
    });
    expect(html).not.toContain("<script>alert(1)");
    const home = renderChatHome({ chats: [], waiting: [], monthCents: 0, route: "anthropic" });
    expect(home).toContain("billed to your own key");
    expect(renderChatHome({ chats: [], waiting: [], monthCents: 0, route: null })).toContain(
      "Claude is not connected",
    );
  });

  it("are closed to a stranger", async () => {
    for (const p of ["/admin", "/admin/today", `/admin/chat/${"a".repeat(16)}`])
      expect(
        (await app.fetch(new Request(`http://test${p}`), { LOG_LEVEL: "error" } as never)).status,
      ).toBe(401);
  });

  it("tells Claude what became of each change", () => {
    const h = historyOf(
      [
        { role: "user", text: "a", did: [], changeId: null, cents: 0 },
        { role: "assistant", text: "b", did: [], changeId: "c1", cents: 0 },
        { role: "user", text: "c", did: [], changeId: null, cents: 0 },
        { role: "user", text: "d", did: [], changeId: null, cents: 0 },
      ],
      () => "undone by Chris",
    );
    expect(h.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(h[1]?.content).toContain("undone by Chris");
  });
});
