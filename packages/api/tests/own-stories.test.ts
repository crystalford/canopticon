// Finding something and starting a story from it (2026-12-25,
// src/story/own.ts, operator/routes/stories.ts): start, keep from a search,
// name, close, and put on the site once a piece from it is out.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CLIPS } from "../scripts/fixture-clips.mts";
import { fixtureRecords } from "../scripts/fixture-records.mts";
import { fixtureSaid } from "../scripts/fixture-said.mts";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import { pieceState, work } from "../src/chat/piece";
import { chatStore } from "../src/chat/store";
import type { Env } from "../src/env";
import { type AllFound, searchAll } from "../src/find/all";
import routes from "../src/operator/routes/stories";
import { fileStories, setStartedStories, storyDef } from "../src/site/content/store";
import { renderChat } from "../src/site/pages/chat";
import { renderFind } from "../src/site/pages/find";
import { renderStoryPage, storyDoors } from "../src/site/pages/story-admin";
import { renderKeepFor, renderNewStory } from "../src/site/pages/story-start";
import {
  followed,
  myStories,
  namesTyped,
  publicStories,
  showStory,
  slugOf,
  startStory,
} from "../src/story/own";
import { keptFor, read, storyStore } from "../src/story/store";
import { storyAbout, storyBriefing, storyDesk, storyThin, tooLittle } from "../src/story/view";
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

let env: Env;
let me = "";
beforeEach(async () => {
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
  me = "u1";
  const cols = (
    lite.prepare("PRAGMA table_info(users)").all() as Array<{
      name: string;
      notnull: number;
      dflt_value: string | null;
    }>
  ).filter((c) => c.name === "id" || (c.notnull && c.dflt_value === null));
  lite
    .prepare(
      `INSERT INTO users (${cols.map((c) => c.name).join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
    )
    .run(...cols.map((c) => (c.name === "id" ? me : "x")));
});
afterEach(() => setStartedStories([], new Map()));

const post = async (path: string, body: Record<string, string>) => {
  const res = await routes.request(
    path,
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(body).toString(),
    },
    env,
  );
  return decodeURIComponent((res.headers.get("location") ?? "").replace(/\+/g, " "));
};
const NOTICE = "9005";
const size = { payments: 0, answers: 0, since: "", recordings: 0 };

describe("starting one", () => {
  it("reads names as typed, and gives each story its own address", async () => {
    expect(namesTyped('Stellantis, "Brampton plant";roshel\nx, stellantis')).toEqual([
      "Stellantis",
      "Brampton plant",
      "roshel",
    ]);
    expect(slugOf("L’école & the $5M deal")).toBe("lecole-the-5m-deal");
    expect(await startStory(env, me, { title: "  " })).toBeNull();
    // A story of the site's, a page of Admin's and one of his own are taken.
    expect(await startStory(env, me, { title: "Car industry" })).toBe("car-industry-2");
    expect(await startStory(env, me, { title: "New" })).toBe("new-2");
    expect(await startStory(env, me, { title: "New" })).toBe("new-3");
  });

  it("goes from a search to a story that holds what was found", async () => {
    const f = await searchAll(env, null, "NextStar");
    const found = renderFind({ found: f, size });
    expect(found).toContain("Start a project about “NextStar”");
    expect(found).toContain(`/admin/stories/keep?kind=house&amp;ref=${NOTICE}&amp;q=NextStar`);
    const pick = renderKeepFor(
      {
        title: "NextStar",
        dek: "",
        names: "NextStar",
        clip: "",
        kind: "house",
        ref: NOTICE,
        q: "NextStar",
        in: "",
      },
      await read(env, "house", NOTICE),
      await myStories(env, me),
    );
    expect(pick).toContain("Which project?");
    expect(pick).toContain("asks when the notice on NextStar");
    const to = await post("/stories/start", {
      title: "The battery plant notice",
      names: "NextStar",
      kind: "house",
      ref: NOTICE,
      q: "NextStar",
    });
    expect(to).toContain("/admin/search?q=NextStar&for=the-battery-plant-notice");
    const slug = "the-battery-plant-notice";
    expect(await keptFor(env, me, slug)).toEqual(new Set([`house-${NOTICE}`]));
    const s = await followed(env, me, slug);
    if (!s) throw new Error("it was not started");
    expect(s).toMatchObject({ own: true, live: false, closed: false, pieces: [] });
    const d = await storyDesk(env, me, s);
    expect(d.house?.count).toBe(1);
    const html = renderStoryPage(d, { connected: true });
    expect(html).toContain("Only you can see this");
    expect(html).toContain("1 kept by you");
    expect(html).toContain("It can go on the site once a report or a piece in it is published");
    // The chat begun there is given what he kept.
    expect(await storyAbout(env, me, s)).toContain("asks when the notice on NextStar");
  });

  it("keeps the next thing with one press, and lets it go with another", async () => {
    await post("/stories/start", { title: "Battery plants", names: "NextStar" });
    const k = {
      slug: "battery-plants",
      title: "Battery plants",
      kept: new Set<string>(),
      names: ["NextStar"],
    };
    const f = (await searchAll(env, null, "Stellantis")) as AllFound;
    const page = renderFind({ found: f, size, keeping: k });
    expect(page).toContain("Keeping for");
    expect(page).toContain("Always look for “Stellantis”");
    expect(page).toContain('action="/op/stories/battery-plants/keep"');
    const body = { from: "search", kind: "house", ref: NOTICE, q: "Stellantis", in: "house" };
    const to = await post("/stories/battery-plants/keep", body);
    expect(to).toContain("/admin/search?q=Stellantis&in=house&for=battery-plants#k-");
    const kept = await keptFor(env, me, "battery-plants");
    expect(kept.has(`house-${NOTICE}`)).toBe(true);
    await post("/stories/battery-plants/keep", { ...body, drop: "1" });
    expect((await keptFor(env, me, "battery-plants")).size).toBe(0);
    expect(await post("/stories/battery-plants/keep", { ...body, ref: "404404" })).toContain(
      "error=",
    );
    await post("/stories/battery-plants/names", {
      from: "search",
      name: "Stellantis",
      q: "Stellantis",
    });
    const s = await followed(env, me, "battery-plants");
    if (!s) throw new Error("gone");
    expect((await storyStore(env, me, s).items()).names.map((x) => x.name)).toEqual([
      "NextStar",
      "Stellantis",
    ]);
  });

  it("asks again when there is no name, with what was typed still there", async () => {
    const to = await post("/stories/start", { title: " ", names: "Roshel" });
    expect(to).toContain("/admin/stories/new?names=Roshel&error=Give the project a name.");
    const form = renderNewStory(
      { title: "", dek: "", names: '"><script>', clip: "", kind: "", ref: "", q: "", in: "" },
      "Give the story a name.",
    );
    expect(form).toContain('role="alert"');
    expect(form).not.toContain('"><script>');
  });
});

describe("running one", () => {
  it("can be renamed, closed and opened again, and nothing in it is lost", async () => {
    await post("/stories/start", { title: "Battery plants", names: "NextStar" });
    await post("/stories/battery-plants/edit", { title: "Battery plant deals", dek: "Who pays." });
    expect(await followed(env, me, "battery-plants")).toMatchObject({
      title: "Battery plant deals",
      dek: "Who pays.",
    });
    expect(await post("/stories/battery-plants/close", {})).toContain("is closed");
    const doors = storyDoors(await myStories(env, me), new Map());
    expect(doors).toContain("Closed (1)");
    await post("/stories/battery-plants/open", {});
    const back = await followed(env, me, "battery-plants");
    expect(back?.closed).toBe(false);
    expect(back && (await storyStore(env, me, back).items()).names).toHaveLength(1);
  });

  it("goes on the site only once a piece from it is out, and never what he kept", async () => {
    await post("/stories/start", { title: "Battery plants", names: "NextStar" });
    expect(await post("/stories/battery-plants/show", {})).toContain("error=");
    expect((await publicStories(env, me)).own).toEqual([]);
    const s = await followed(env, me, "battery-plants");
    if (!s) throw new Error("gone");
    expect(await showStory(env, me, { ...s, pieces: ["ottawas-battery-bet"] }, true)).toBe(true);
    const { own } = await publicStories(env, me);
    expect(own.map((x) => x.slug)).toEqual(["battery-plants"]);
    setStartedStories(own, new Map());
    expect(storyDef("battery-plants")?.title).toBe("Battery plants");
    expect(await post("/stories/battery-plants/hide", {})).toContain("off the site");
    expect((await publicStories(env, me)).own).toEqual([]);
  });

  it("renames a story of the site's there too, and closing it leaves it up", async () => {
    await post("/stories/car-industry/edit", { title: "Canada's car plants", dek: "" });
    await post("/stories/car-industry/close", {});
    const { own, named } = await publicStories(env, me);
    expect(own).toEqual([]);
    setStartedStories(own, named);
    const now = storyDef("car-industry");
    expect(now?.title).toBe("Canada's car plants");
    expect(now?.dek).toBe(fileStories().find((x) => x.slug === "car-industry")?.dek);
    // It can never be taken off the site from here.
    expect(await post("/stories/car-industry/hide", {})).toContain("error=");
  });

  it("is one person's: nobody else finds it", async () => {
    await startStory(env, "someone-else", { title: "Their story" });
    expect(await followed(env, me, "their-story")).toBeNull();
    expect((await myStories(env, me)).map((x) => x.slug)).not.toContain("their-story");
    const id = await chatStore(env, me).create("Hello", null);
    expect(id).toMatch(/^[a-f0-9]{16}$/);
  });
});

// The first story taken the whole way (2026-12-25): asked for a piece with one
// thing kept, the writer searched thirty times and wrote nothing.
describe("writing from one", () => {
  const seen: Array<{ system: string; messages: unknown }> = [];
  const fake = (script: unknown[]): StreamFn =>
    ((q: (typeof seen)[number]) => {
      seen.push(structuredClone({ system: q.system, messages: q.messages }));
      return {
        on() {
          return this;
        },
        finalMessage: async () => ({
          content: script.shift() ?? [{ type: "text", text: "Done." }],
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
      };
    }) as unknown as StreamFn;
  const begin = async () => {
    seen.length = 0;
    await post("/stories/start", {
      title: "Battery plants",
      names: "NextStar",
      kind: "house",
      ref: NOTICE,
    });
    const s = await followed(env, me, "battery-plants");
    if (!s) throw new Error("gone");
    return s;
  };
  const start = [
    { type: "tool_use", id: "1", name: "start", input: { what: "piece", who: "usual" } },
  ];

  it("says when there is too little, and offers to research it first", async () => {
    expect(tooLittle(3, 0, 0)).toBe("");
    expect(tooLittle(0, 1, 0)).toBe("");
    expect(tooLittle(0, 0, 0)).toContain("nothing kept");
    const s = await begin();
    expect(await storyThin(env, me, s)).toContain("1 thing kept");
    const S = chatStore(env, me);
    const id = await S.create("Write a piece from what I kept", s.slug);
    await S.begin(id);
    await work(
      env,
      me,
      id,
      "",
      () => {},
      fake([start, [{ type: "text", text: "Research it first?" }]]),
    );
    expect(JSON.stringify(seen[1]?.messages)).toContain("Not started. The story has 1 thing kept");
    expect((await S.get(id))?.draftId).toBeNull();
  });

  it("gives the writer the research made in the story, though it is not out", async () => {
    const s = await begin();
    const S = chatStore(env, me);
    const id = await S.create("Research the battery plants", s.slug);
    const d = await d1Drafts(env, me).create("research");
    await d1Drafts(env, me).save(d.id, {
      meta: { ...d.meta, title: "Battery plants so far", savedAs: "battery-plants-so-far" },
    });
    await S.write(id, d.id, 0);
    const brief = await storyBriefing(env, me, s);
    expect(brief).toContain("## Research made for it");
    expect(brief).toContain("- battery-plants-so-far: ");
    expect(brief).not.toContain("## Already published on it");
    expect(await storyThin(env, me, s)).toBe("");
  });

  it("offers a way on when nothing was written, inside the same story", async () => {
    const s = await begin();
    const S = chatStore(env, me);
    const id = await S.create("Write it", s.slug);
    const drafts = d1Drafts(env, me);
    const d = await drafts.create("article");
    await S.write(id, d.id, 0);
    await drafts.append(d.id, [
      { role: "user", content: "Write it" },
      {
        role: "assistant",
        content: [{ type: "text", text: "There is not enough to write from." }],
      },
    ] as never);
    const chat = await S.get(id);
    if (!chat) throw new Error("no chat");
    const html = renderChat({
      chat,
      messages: await S.messages(id),
      changes: [],
      start: false,
      piece: await pieceState(env, me, chat),
      story: s,
    });
    expect(html).toContain("Nothing is written yet");
    expect(html).toContain("Research it first");
    expect(html).toContain('name="story" value="battery-plants"');
  });

  it("leads to the report when that is what the piece waits on", async () => {
    const s = await begin();
    const S = chatStore(env, me);
    const id = await S.create("Write it", s.slug);
    const d = await d1Drafts(env, me).create("article");
    await S.write(id, d.id, 0);
    const chat = await S.get(id);
    const p = chat && (await pieceState(env, me, chat));
    if (!chat || !p) throw new Error("no piece");
    p.draft.body = "A draft. ".repeat(80);
    const card = (problems: string[]) =>
      renderChat({
        chat,
        messages: [],
        changes: [],
        start: false,
        piece: { ...p, problems },
        story: s,
      });
    const waits =
      "It quotes or names a document not yet public: The fund. Publish it in Admin first.";
    expect(card([waits])).toContain("Open your uploads");
    expect(card([waits])).not.toContain("Ask it to fix this");
    const both = card([waits, "It has no title."]);
    expect(both).toContain("Open your uploads");
    expect(both).toContain("Ask it to fix this");
    expect(both.split("data-ac-ask=")[1]).not.toContain("The fund.");
  });
});
