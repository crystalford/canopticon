// From a story to what is made from it and sent out (2026-12-25): a clip cut
// from its lists, commentary recorded over the clip, and a card drawn from a
// payment all come back to the story, each with where to send it from.
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fixtureRecords } from "../scripts/fixture-records.mts";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Env } from "../src/env";

const CLIP = "c".repeat(16);
let cutOk = true;
vi.mock("../src/clips/watch", async (real) => ({
  ...(await real<typeof import("../src/clips/watch")>()),
  cutStretch: async () =>
    cutOk ? { ok: true, line: "Cut.", id: CLIP } : { ok: false, line: "No speech in it." },
}));
const { runJobs } = await import("../src/clips/jobs");
const clipRoutes = (await import("../src/operator/routes/clips")).default;
const cardRoutes = (await import("../src/operator/routes/records")).default;
const { cardFor } = await import("../src/records/cards");
const { loaded } = await import("../src/records/store");
const { cardPost, renderRecord } = await import("../src/site/pages/records");
const { renderChatHome } = await import("../src/site/pages/chat");
const { renderStoryList, renderStoryPage } = await import("../src/site/pages/story-admin");
const { aboutIt, keptMoments } = await import("../src/story/find");
const { followed, publicStories, startStory } = await import("../src/story/own");
const { storiesOf, storyStore } = await import("../src/story/store");
const { storyDesk } = await import("../src/story/view");

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;
const SQL = readdirSync(DIR)
  .filter((f) => /^\d{4}_.*\.sql$/.test(f))
  .sort()
  .map((f) => readFileSync(DIR + f, "utf8"));
const RECORDS = await fixtureRecords();
const me = "u1";
const slug = "battery-plants";
let env: Env;
let db: InstanceType<typeof DatabaseSync>;

const fill = (table: string, row: Record<string, unknown>) => {
  const need = (
    db.prepare(`PRAGMA table_info(${table})`).all() as Array<{
      name: string;
      type: string;
      notnull: number;
      dflt_value: string | null;
    }>
  ).filter((c) => c.notnull && c.dflt_value === null && !(c.name in row));
  const all = {
    ...Object.fromEntries(need.map((c) => [c.name, /INT|REAL/i.test(c.type) ? 0 : "x"])),
    ...row,
  };
  const k = Object.keys(all);
  db.prepare(`INSERT INTO ${table} (${k.join(",")}) VALUES (${k.map(() => "?").join(",")})`).run(
    ...Object.values(all),
  );
};
const press = async (app: typeof clipRoutes, path: string, body: Record<string, string>) => {
  const res = await app.request(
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
const story = async () => {
  const s = await followed(env, me, slug);
  if (!s) throw new Error("no story");
  return s;
};
const page = async () =>
  renderStoryPage(await storyDesk(env, me, await story()), { connected: true });
const cutIt = () =>
  press(clipRoutes, "/admin/clips/library/cut", {
    source: "cpac:1",
    from: "100",
    to: "150",
    q: "",
    back: `story:${slug}:video`,
  });

beforeEach(async () => {
  cutOk = true;
  db = new DatabaseSync(":memory:");
  for (const s of SQL) db.exec(s);
  db.exec("PRAGMA foreign_keys = OFF");
  env = { DB: sqliteD1(db), RECORDS, LOG_LEVEL: "error" } as unknown as Env;
  fill("users", { id: me });
  fill("clip_sources", { id: "cpac:1", source: "cpac", title: "A scrum", day: "2026-12-20" });
  db.exec(
    "INSERT INTO footage (text, speaker, source_id, t, t_end, turn_t0, turn_t1, party) VALUES ('We asked NextStar for its numbers.', 'A Minister', 'cpac:1', 120, 125, 110, 140, '')",
  );
  await startStory(env, me, { title: "Battery plants" });
  await storyStore(env, me, await story()).addName("NextStar");
});
const theClip = (isPublic = 0) =>
  fill("clip_moments", {
    id: CLIP,
    source_id: "cpac:1",
    day: "2026-12-20",
    start_s: 100,
    end_s: 150,
    status: "cut",
    clip_key: "clips/x.mp4",
    headline: "The minister on NextStar",
    public: isPublic,
  });

describe("a clip", () => {
  it("cut from a story's list goes back to that story", async () => {
    expect(await page()).toContain("cut a clip from a recording");
    expect(await cutIt()).toContain("under Made in this story");
    expect(await page()).toContain("A clip is being cut");
    theClip();
    await runJobs(env);
    const html = await page();
    expect(html).toContain("The minister on NextStar");
    expect(html).toContain(`href="/admin/clips/${CLIP}"`);
    expect(html).not.toContain("A clip is being cut");
    expect(await storiesOf(env, me, "clip", CLIP)).toEqual([slug]);
  });

  it("reaches the site's list for the story by its id alone", async () => {
    await cutIt();
    theClip(1);
    await runJobs(env);
    expect((await publicStories(env, me)).cut.get(slug)).toEqual([CLIP]);
  });

  it("says when one could not be cut, and keeps nothing", async () => {
    cutOk = false;
    await cutIt();
    await runJobs(env);
    const html = await page();
    expect(html).toContain("A clip could not be cut");
    expect(html).toContain("No speech in it.");
    expect(await storiesOf(env, me, "clip", CLIP)).toEqual([]);
  });

  it("asked for from a story that is not his is cut for none", async () => {
    await press(clipRoutes, "/admin/clips/library/cut", {
      source: "cpac:1",
      from: "100",
      to: "150",
      back: "story:somebody-elses:video",
    });
    theClip();
    await runJobs(env);
    expect(await storiesOf(env, me, "clip", CLIP)).toEqual([]);
  });

  it("can be cut from what he kept, and one already cut over it is the story's", async () => {
    const s = await story();
    await storyStore(env, me, s).keep("video", "cpac:1|120");
    const list = async () => {
      const { kept, names } = await storyStore(env, me, s).items();
      const moments = await keptMoments(
        env,
        kept.map((k) => k.ref),
      );
      return renderStoryList({
        story: s,
        names,
        kept,
        name: "",
        list: { part: "kept", kept },
        moments,
      });
    };
    expect(await list()).toContain(`value="story:${slug}:kept"`);
    expect(await list()).toContain("Cut it, ");
    theClip();
    expect(await list()).toContain("Open the clip");
    expect(await page()).toContain("The minister on NextStar");
  });
});

describe("commentary over it", () => {
  it("shows in the story, and opens the finished video once it is made", async () => {
    await cutIt();
    theClip();
    await runJobs(env);
    fill("clip_commentaries", { id: "a".repeat(16), clip_id: CLIP, status: "draft", token: "t" });
    expect(await page()).toContain("Commentary, ready for you to record");
    const out = "d".repeat(16);
    fill("clip_moments", { id: out, source_id: "cpac:1", day: "2026-12-21", public: 0 });
    db.prepare("UPDATE clip_commentaries SET status = 'done', out_id = ?").run(out);
    const html = await page();
    expect(html).toContain("ready to watch, not on the site");
    expect(html).toContain(`href="/admin/clips/${out}"`);
  });
});

describe("a card", () => {
  it("made from a story's payment belongs to it, and comes with the words to post", async () => {
    const at = await loaded(env);
    const r = await RECORDS.prepare(
      `SELECT org, ref FROM gc_${at?.slot} WHERE value > 0 LIMIT 1`,
    ).first<{ org: string; ref: string }>();
    if (!r) throw new Error("no record");
    const to = await press(cardRoutes, "/records/card", {
      ...r,
      for: slug,
      context: "It is a loan.",
      piece: "",
    });
    expect(to).toContain(`for=${slug}`);
    expect(await page()).toContain("Record card, ");
    const card = await cardFor(env.DB, r.org, r.ref);
    if (!card) throw new Error("no card");
    expect(cardPost(card.record, card.context)).toMatch(/^\$.+ to .+\.\n\nIt is a loan\.$/s);
    const html = renderRecord({ record: card.record, same: [], card, story: await story() });
    expect(html).toContain(`<a href="/admin/stories/${slug}">‹ Battery plants</a>`);
    expect(html).toContain("https://bsky.app/intent/compose?text=");
    expect(html).toContain('data-copy-target="rc-post"');
  });
});

// Nothing is looked for and nothing is pressed (2026-12-26).
describe("filing by itself", () => {
  it("goes by the names in a title, each a word of its own", () => {
    const names = [{ name: "Stellantis", paid: "FCA Canada" }, { name: "Modi" }];
    expect(aboutIt(names, "What Stellantis was paid")).toBe(true);
    expect(aboutIt(names, "A grant to FCA Canada Inc.")).toBe(true);
    expect(aboutIt(names, "A modified plan", null)).toBe(false);
  });

  it("puts a clip with the story's name in its headline under Made", async () => {
    theClip();
    expect(await page()).toContain("The minister on NextStar");
    db.prepare("UPDATE clip_moments SET headline = 'The minister on the budget'").run();
    expect(await page()).not.toContain("The minister on the budget");
  });
});

describe("Home", () => {
  it("picks up what he has begun, and lists no stories", () => {
    const html = renderChatHome({
      chats: [],
      waiting: [],
      monthCents: 0,
      route: "gateway",
      making: [
        {
          href: "/admin/write/x",
          title: "A made-up piece",
          kind: "Piece",
          state: "draft ready to read",
          yours: true,
          at: "2026-12-25T10:00:00Z",
        },
      ],
    });
    expect(html).toContain("Pick up where you left off");
    expect(html).toContain("Piece, draft ready to read");
    expect(html).not.toContain("Your stories");
    expect(html).not.toContain("nothing written");
  });
});
