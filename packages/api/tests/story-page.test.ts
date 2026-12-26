// A story's page in Admin (2026-12-25, src/story/, step 4 of
// docs/admin-plan.md): what the record holds on its names, what he kept, what
// was made from it, and a chat that knows all three.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CLIPS } from "../scripts/fixture-clips.mts";
import { fixtureRecords } from "../scripts/fixture-records.mts";
import { fixtureSaid } from "../scripts/fixture-said.mts";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import { work } from "../src/chat/piece";
import { chatStore } from "../src/chat/store";
import type { Env } from "../src/env";
import { whereOf } from "../src/records/store";
import { setStoryPieces, storyDef, storyOfPiece } from "../src/site/content/store";
import { renderStoryList, renderStoryPage } from "../src/site/pages/story-admin";
import { allStories } from "../src/site/stories";
import { anyOf, looksIn, paidTo, saidInHouse, saidOnVideo } from "../src/story/find";
import { followed, myStories } from "../src/story/own";
import { moneyRef, piecesOfStories, storyStore, videoRef } from "../src/story/store";
import { storyDesk } from "../src/story/view";
import type { StreamFn } from "../src/write/agent";
import { d1Drafts } from "../src/write/drafts";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
const dir = join(dirname(fileURLToPath(import.meta.url)), "../../../supabase/migrations");
const migrations = readdirSync(dir)
  .filter((f) => /^\d{4}_.*\.sql$/.test(f))
  .sort()
  .map((f) => readFileSync(join(dir, f), "utf8"));
const RECORDS = await fixtureRecords();
const said = fixtureSaid(CLIPS);
const nobody = { DB: null } as unknown as Env;
const story = await followed(nobody, null, "car-industry");
if (!story) throw new Error("the car industry has lost the names it looks for");

let env: Env;
beforeEach(() => {
  const lite = new DatabaseSync(":memory:");
  for (const m of migrations) lite.exec(m);
  lite.exec("PRAGMA foreign_keys=OFF");
  const own = sqliteD1(lite);
  env = {
    LOG_LEVEL: "error",
    RECORDS,
    DB: {
      prepare: (sql: string) =>
        /FROM (footage|hansard)\b/i.test(sql) ? said.prepare(sql) : own.prepare(sql),
    },
  } as unknown as Env;
});
afterEach(() => setStoryPieces(new Map()));

const NOTICE = "9005";
const VIDEO = videoRef({ source_id: "cpac:fx1", t: 640 });

describe("what the record holds on a story", () => {
  it("finds the names as they are spoken, newest first, and counts what is new since his last piece", async () => {
    const d = await storyDesk(env, "u1", story);
    expect(d.house?.count).toBe(2);
    expect(d.house?.since).toBe(2);
    expect(d.video?.count).toBe(2);
    expect(d.last).toBe("2026-12-07");
    const html = renderStoryPage(d, { connected: true });
    expect(html).toContain("2 answers in Question Period");
    expect(html).toContain("2 since your last piece");
    expect(html).toContain("27 statements on file");
    for (const p of story.pieces)
      expect(html).toContain(`at=${encodeURIComponent(`/articles/${p}`)}"`);
    expect(html).toContain('name="story" value="car-industry"');
  });

  it("matches a payment by who received it, and no search syntax gets through", () => {
    const w = whereOf({ payees: ["FCA Canada", 'x" OR "y'] }, "a");
    expect(w.binds).toEqual(['{recipient} : ("FCA Canada" OR "x OR y")']);
    expect(anyOf(["General Motors", "Honda", '*") NEAR('])).toBe(
      '"General Motors" OR "Honda" OR "NEAR"',
    );
    expect(whereOf({ payees: ["?"] }, "a").sql).toBe("");
  });

  it("says when a part could not be read, and never that there is nothing", async () => {
    const d = await storyDesk(env, "u1", story);
    const html = renderStoryPage({ ...d, house: null, money: null }, { connected: true });
    expect(html).toContain("Question Period could not be read just now");
    expect(html).toContain("Federal agreements could not be read just now");
  });
});

describe("the eight stories", () => {
  it("each have a page, whatever the record holds on them", async () => {
    expect(allStories().length).toBe(8);
    for (const x of await myStories(env, "u1")) {
      expect(await followed(env, "u1", x.slug), x.slug).not.toBeNull();
      const d = await storyDesk(env, "u1", x);
      // Nobody is paid under the name of a subject: that is nothing found,
      // and never a part that failed.
      expect(d.money, x.slug).not.toBeNull();
      const html = renderStoryPage(d, { connected: true });
      expect(html).not.toContain("could not be read");
      for (const p of x.pieces)
        expect(html).toContain(`at=${encodeURIComponent(`/articles/${p}`)}"`);
    }
  });

  it("looks for a subject in what was said, and for a legal name only in the payments", async () => {
    expect(looksIn("money", { name: "sunset clause", paid: "" })).toBe(false);
    expect(looksIn("house", { name: "sunset clause", paid: "" })).toBe(true);
    expect(looksIn("video", { name: "Cohere", said: "" })).toBe(false);
    expect(await paidTo(env, [{ name: "sunset clause", paid: "" }])).toMatchObject({ count: 0 });
    const s = await followed(env, "u1", "defence-and-intelligence");
    if (!s) throw new Error("no such story");
    const list = (part: "money" | "house") =>
      renderStoryList({
        story: s,
        names: s.follow ?? [],
        kept: [],
        name: "",
        list: { part, found: null },
      });
    expect(list("money")).toContain("?name=IMT");
    expect(list("money")).not.toContain("?name=ammunition");
    expect(list("house")).toContain("?name=ammunition");
    expect(list("house")).not.toContain("?name=IMT");
  });

  it("leaves out what was said before the day a story starts", async () => {
    const names = [{ name: "NextStar" }];
    const all = await saidInHouse(env, names, "");
    expect(all.count).toBeGreaterThan(0);
    expect((await saidInHouse(env, names, "", 10, "2027-01-01")).count).toBe(0);
    const video = await saidOnVideo(env, names, "");
    expect(video.count).toBeGreaterThan(0);
    expect((await saidOnVideo(env, names, "", "2027-01-01")).count).toBe(0);
    const bills = await followed(env, "u1", "new-federal-powers");
    expect(bills?.from).toBe("2023-06-01");
  });
});

describe("keeping", () => {
  it("keeps the record's own words, once, and lets them go", async () => {
    const s = storyStore(env, "u1", story);
    expect(await s.keep("house", NOTICE)).toBe(true);
    expect(await s.keep("house", NOTICE)).toBe(true);
    expect(await s.keep("video", VIDEO)).toBe(true);
    expect(await s.keep("house", "123456")).toBe(false);
    expect(
      await s.keep("money", moneyRef({ org: "dfatd-maecd", ref: "064-2025-2026-Q4-0095" })),
    ).toBe(true);
    const { kept } = await s.items();
    expect(kept.length).toBe(3);
    const answer = kept.find((k) => k.kind === "house");
    expect(answer?.title).toContain("when the notice on NextStar will be made public");
    expect(answer?.about).toContain("Hon. Sample Minister, Lib., Question Period, 2026-12-08");
    expect(answer?.href).toContain(`#Int-${NOTICE}`);
    expect(kept.find((k) => k.kind === "money")?.title).toMatch(/^\$100 million to /);
    // Another writer's story is their own.
    expect((await storyStore(env, "u2", story).items()).kept).toEqual([]);
    const html = renderStoryList({
      story,
      names: story.follow ?? [],
      kept,
      name: "",
      list: { part: "kept", kept },
    });
    expect(html).toContain("8 December 2026");
    await s.letGo("house", NOTICE);
    expect((await s.items()).kept.length).toBe(2);
  });

  it("takes a name off and puts it back, and adds one", async () => {
    const s = storyStore(env, "u1", story);
    const names = async () => (await s.items()).names.map((x) => x.name);
    await s.dropName("Stellantis");
    await s.addName("Bruce Power");
    expect(await names()).not.toContain("Stellantis");
    expect(await names()).toContain("Bruce Power");
    await s.addName("stellantis");
    await s.dropName("Bruce Power");
    expect(await names()).toEqual((story.follow ?? []).map((x) => x.name));
    // It comes back with the name the payments file uses.
    expect((await s.items()).names[0]?.paid).toBe("FCA Canada");
  });
});

describe("a chat begun from a story", () => {
  const calls: Array<{
    system: string;
    messages: Array<{ content: unknown }>;
    tools: Array<{ name: string }>;
  }> = [];
  const fake = (script: unknown[]): StreamFn =>
    ((q: (typeof calls)[number]) => {
      calls.push(q);
      return {
        on() {
          return this;
        },
        finalMessage: async () => ({
          content: script.shift(),
          usage: { input_tokens: 10, output_tokens: 10 },
        }),
      };
    }) as unknown as StreamFn;
  beforeEach(() => {
    calls.length = 0;
  });

  it("knows the story, looks at its newest, and answers with links", async () => {
    await storyStore(env, "u1", story).keep("house", NOTICE);
    const S = chatStore(env, "u1");
    const id = await S.create("What is new?", story.slug);
    await S.begin(id);
    await work(
      env,
      "u1",
      id,
      "",
      () => {},
      fake([
        [
          {
            type: "tool_use",
            id: "1",
            name: "look_in_story",
            input: { part: "house", since: "2026-12-07" },
          },
        ],
        [
          {
            type: "tool_use",
            id: "2",
            name: "search",
            input: { query: "climate fund", where: "money" },
          },
        ],
        [{ type: "text", text: "Two answers." }],
      ]),
    );
    expect(calls[0]?.system).toContain("THE STORY THIS CHAT IS ABOUT: Canada's car industry");
    expect(calls[0]?.system).toContain("when the notice on NextStar will be made public");
    expect(JSON.stringify(calls[2]?.messages)).toContain(`#Int-${NOTICE}`);
    expect(JSON.stringify(calls[2]?.messages)).toContain("agreed, to");
    expect((await S.get(id))?.story).toBe(story.slug);
  });

  it("leaves a chat that was not begun from one as it was", async () => {
    const S = chatStore(env, "u1");
    const id = await S.create("Hello");
    await S.begin(id);
    await work(env, "u1", id, "", () => {}, fake([[{ type: "text", text: "Hello." }]]));
    expect(calls[0]?.system).not.toContain("THE STORY THIS CHAT IS ABOUT");
    expect(calls[0]?.tools.map((t) => t.name)).not.toContain("look_in_story");
    expect(calls[0]?.tools.map((t) => t.name)).toContain("search");
  });

  it("puts a published piece it wrote into the story, here and on the site", async () => {
    const S = chatStore(env, "u1");
    const id = await S.create("Write it", story.slug);
    const drafts = d1Drafts(env, "u1");
    const d = await drafts.create("article");
    await S.write(id, d.id, 0);
    expect((await piecesOfStories(env, "u1")).size).toBe(0);
    await env.DB.prepare(
      "UPDATE drafts SET status = 'published', slug = 'the-nextstar-notice' WHERE id = ?",
    )
      .bind(d.id)
      .run();
    const map = await piecesOfStories(env, "u1");
    expect(map.get("the-nextstar-notice")).toBe(story.slug);
    setStoryPieces(map);
    expect(storyOfPiece("the-nextstar-notice")?.slug).toBe(story.slug);
    expect(storyDef(story.slug)?.pieces.length).toBe(story.pieces.length + 1);
  });
});
