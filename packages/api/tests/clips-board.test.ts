// The Clips list (src/clips/board.ts, src/site/pages/clips-board.ts): every
// clip with a column for each place it can go, found by search, filters and
// the day it was cut.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import {
  type BoardQuery,
  TO_UPLOAD,
  board,
  boardHref,
  goneTo,
  readQuery,
  toUpload,
} from "../src/clips/board";
import { type ClipRow, cutMoment } from "../src/clips/data";
import type { Env } from "../src/env";
import clipRoutes from "../src/operator/routes/clips";
import { postChips } from "../src/site/pages/clips-admin";
import { type BoardArgs, renderClipsBoard } from "../src/site/pages/clips-board";
import { placeRow, shareSheet, short } from "../src/site/pages/share-sheet";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = "../../supabase/migrations";
const files = readdirSync(DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort();
const NOW = new Date("2026-12-26T17:00:00Z");
const id = (n: number) => n.toString(16).padStart(16, "a");
let lite: InstanceType<typeof Sqlite>;
let env: Env;

function add(n: number, o: Record<string, string | number | null> = {}) {
  const row = {
    id: id(n),
    source_id: "ctv:1",
    day: "2026-12-25",
    start_s: 0,
    end_s: 60,
    text: "",
    score: 5,
    status: "cut",
    public: 1,
    clip_key: `clips/${id(n)}.mp4`,
    vertical_key: `clips/${id(n)}-v.mp4`,
    clip_start: 0,
    clip_end: 60,
    headline: `Clip ${n}`,
    post_score: 5,
    kind: "clip",
    cut_at: "2026-12-25 15:00:00",
    ...o,
  };
  const keys = Object.keys(row);
  lite
    .prepare(
      `INSERT INTO clip_moments (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`,
    )
    .run(...Object.values(row));
}
const sent = (...s: Array<Record<string, unknown>>) => JSON.stringify(s);

beforeEach(() => {
  lite = new DatabaseSync(":memory:");
  for (const f of files) lite.exec(readFileSync(`${DIR}/${f}`, "utf8"));
  env = { LOG_LEVEL: "error", DB: sqliteD1(lite) } as unknown as Env;
  for (const [k, t] of [
    ["ctv", "A broadcast"],
    ["global", "A broadcast"],
    ["parlvu", "Question Period for HoC Sitting No. 182"],
    ["kino", "A stream"],
  ])
    lite
      .prepare("INSERT INTO clip_sources (id, source, title, day) VALUES (?, ?, ?, '2026-12-25')")
      .run(`${k}:1`, k as string, t as string);
});

const query = (s = ""): BoardQuery => {
  const p = new URLSearchParams(s);
  return readQuery((k) => p.get(k) ?? undefined);
};
const get = (s = "") =>
  board(env, query(s), { talk: new Set(["ctv"]), open: new Set(["x", "tiktok"]) }, NOW);
const titles = async (s = "") => (await get(s)).rows.map((r) => r.headline);

describe("where a clip has gone", () => {
  const gone = (o: Partial<ClipRow>) => goneTo(o as ClipRow);

  it("tells the two YouTube channels apart, and counts their views once", () => {
    const g = gone({
      buffer_sent: sent(
        { service: "youtube", name: "direct", id: "abc", at: "2026-12-25T10:00:00Z" },
        { service: "youtube2", name: "direct", id: "def", at: "2026-12-25T11:00:00Z" },
      ),
      yt_views: 1200,
    });
    expect(g.get("youtube")).toMatchObject({ url: "https://youtu.be/abc", views: 1200 });
    expect(g.get("youtube2")).toEqual({
      url: "https://youtu.be/def",
      at: "2026-12-25T11:00:00Z",
    });
  });

  it("reads X, an upload by hand and each network's views, and no failed post", () => {
    const g = gone({
      x_id: "1",
      x_url: "https://x.com/a/status/1",
      x_views: 40,
      youtube_manual_at: "2026-12-24 10:00:00",
      net_stats: JSON.stringify({ tiktok: { views: 900, likes: 0, comments: 0, shares: 0 } }),
      buffer_sent: sent({ service: "tiktok", id: "t" }, { service: "failed", net: "threads" }),
    });
    expect([...g.keys()].sort()).toEqual(["tiktok", "x", "youtube"]);
    expect(g.get("tiktok")?.views).toBe(900);
    expect(g.get("youtube")?.hand).toBe(true);
    expect(gone({ buffer_sent: "not json" }).size).toBe(0);
  });
});

describe("finding clips", () => {
  beforeEach(() => {
    add(1, { headline: "Carney on Stellantis", post_score: 8, post_timing: 1 });
    add(2, {
      headline: "Joly on tariffs",
      source_id: "global:1",
      clip_end: 400,
      cut_at: "2026-12-26 15:00:00",
      text: "We will not stop asking about the canola money.",
      buffer_sent: sent({ service: "tiktok", id: "t1" }),
      net_stats: JSON.stringify({ tiktok: { views: 5000 } }),
    });
    add(3, {
      headline: "A question in the House",
      source_id: "parlvu:1",
      cut_at: "2026-11-10 15:00:00",
      buffer_sent: sent({ service: "youtube", name: "direct", id: "y" }),
      yt_views: 90,
      clip_end: 700,
    });
    add(4, { headline: "Never cut", status: "planned", clip_key: null });
  });

  it("searches the title, the people and what was said", async () => {
    expect(await titles("q=stellantis")).toEqual(["Carney on Stellantis"]);
    expect(await titles("q=CANOLA+joly")).toEqual(["Joly on tariffs"]);
    expect(await titles("q=nothing+like+it")).toEqual([]);
  });

  it("sorts by newest, score, views, length", async () => {
    expect(await titles()).toEqual([
      "Joly on tariffs",
      "Carney on Stellantis",
      "A question in the House",
    ]);
    expect((await titles("sort=best"))[0]).toBe("Carney on Stellantis");
    expect((await titles("sort=views"))[0]).toBe("Joly on tariffs");
    expect((await titles("sort=long"))[0]).toBe("A question in the House");
  });

  it("filters by source, length, day, the last days and score", async () => {
    expect(await titles("from=house")).toEqual(["A question in the House"]);
    expect(await titles("len=medium")).toEqual(["Joly on tariffs"]);
    expect(await titles("day=2026-12-25")).toEqual(["Carney on Stellantis"]);
    expect(await titles("when=7")).toHaveLength(2);
    expect(await titles("good=1")).toEqual(["Carney on Stellantis"]);
    expect(await titles("talk=1")).toEqual(["Carney on Stellantis"]);
  });

  it("turns a sort round, and sorts by when it was posted and by one network's views", async () => {
    expect((await titles("sort=old"))[0]).toBe("A question in the House");
    expect((await titles("sort=low")).at(-1)).toBe("Carney on Stellantis");
    expect((await titles("sort=brief"))[0]).toBe("Carney on Stellantis");
    lite.exec(
      `UPDATE clip_moments SET buffer_sent = '[{"service":"youtube","name":"direct","id":"y","at":"2026-12-20T10:00:00Z"},{"service":"tiktok","id":"t","at":"2026-12-21T10:00:00Z"}]' WHERE headline = 'A question in the House'`,
    );
    expect((await titles("sort=sent"))[0]).toBe("A question in the House");
    expect((await titles("sort=few&on=tiktok"))[0]).toBe("A question in the House");
    expect((await titles("sort=views&on=tiktok"))[0]).toBe("Joly on tariffs");
  });

  it("narrows by story, kind, score, days, the vertical and where it stands", async () => {
    lite.exec(
      "UPDATE clip_moments SET story = 'Auto plants', kind = 'exchange' WHERE headline LIKE 'Carney%'",
    );
    lite.exec("UPDATE clip_moments SET public = 0 WHERE headline LIKE 'Joly%'");
    const only = ["Carney on Stellantis"];
    expect(await titles("story=Auto+plants")).toEqual(only);
    expect(await titles("kind=exchange")).toEqual(only);
    expect(await titles("min=8")).toEqual(only);
    expect(await titles("max=6")).toHaveLength(2);
    expect(await titles("since=2026-12-25&until=2026-12-25")).toEqual(only);
    expect(await titles("tall=fits")).toEqual(only);
    expect(await titles("tall=over")).toHaveLength(2);
    expect(await titles("stage=off")).toEqual(["Joly on tariffs"]);
    expect((await get()).stories).toEqual([{ name: "Auto plants", n: 1 }]);
  });

  it("lists what is waiting to be cut apart, by the day it was recorded", async () => {
    add(5, { headline: "Recorded today", status: "planned", clip_key: null, day: "2026-12-26" });
    add(6, { headline: "Too old", status: "planned", clip_key: null, day: "2026-12-10" });
    const b = await get();
    expect(b.waiting).toEqual({ n: 2, today: 1, yesterday: 1, late: 1 });
    expect(b.rows.map((r) => r.headline)).not.toContain("Never cut");
    const w = await get("stage=wait");
    expect(w.rows.map((r) => r.headline)).toEqual(["Recorded today", "Never cut", "Too old"]);
    const html = renderClipsBoard(args({ board: w, query: query("stage=wait") }), NOW);
    expect(html).toMatch(/Recorded today, (26 Dec|Dec 26)/);
    expect(html).toMatch(/Recorded yesterday, (25 Dec|Dec 25)/);
    expect(html.match(/Too old to be cut by itself/g)).toHaveLength(1);
    expect(html).toContain("Cut it now");
    expect(renderClipsBoard(args({ board: b }), NOW)).toContain("Waiting to be cut (2)");
  });

  it("filters by where a clip went and where it did not", async () => {
    expect(await titles("on=tiktok")).toEqual(["Joly on tariffs"]);
    expect(await titles("off=tiktok")).toEqual(["Carney on Stellantis", "A question in the House"]);
    expect(await titles("off=tiktok,youtube")).toEqual(["Carney on Stellantis"]);
    expect(await titles("nowhere=1")).toEqual(["Carney on Stellantis"]);
  });

  it("counts what each filter would leave, from the clips the others leave", async () => {
    const b = await get("off=tiktok");
    expect(b.total).toBe(2);
    expect(b.places.find((p) => p.id === "tiktok")).toEqual({ id: "tiktok", out: 1, of: 3 });
    expect(b.places.find((p) => p.id === "youtube")).toEqual({ id: "youtube", out: 1, of: 2 });
    // X is connected and never used; Threads is neither.
    expect(b.places.map((p) => p.id)).toEqual(["youtube", "tiktok", "x"]);
    expect(b.days.at(-1)).toEqual({ day: "2026-12-26", n: 0, out: 0 });
    expect(b.days.at(-2)).toEqual({ day: "2026-12-25", n: 1, out: 0 });
    expect(b.days).toHaveLength(30);
  });

  it("keeps Kino clips and the rest off each other's channels", async () => {
    add(9, { headline: "A stream", source_id: "kino:1", cut_at: "2026-12-26 16:00:00" });
    expect(await titles("off=youtube")).not.toContain("A stream");
    expect((await get()).places.map((p) => p.id)).toContain("youtube3");
    expect((await get("from=ctv")).places.map((p) => p.id)).not.toContain("youtube3");
  });

  it("gives Home the number its list then shows", async () => {
    const n = await toUpload(env, NOW);
    expect(n).toBe(1);
    expect((await get(TO_UPLOAD.split("?")[1])).total).toBe(n);
  });

  it("shows forty and says how many more", async () => {
    for (let i = 20; i < 80; i++) add(i);
    expect((await get()).rows).toHaveLength(40);
    const all = await get("n=200");
    expect(all.rows).toHaveLength(63);
    expect(all.total).toBe(63);
  });
});

describe("the address", () => {
  it("reads the one choice of where it went, and keeps the older addresses", () => {
    expect(boardHref(query("at=tiktok"))).toBe("/admin/clips?on=tiktok");
    expect(boardHref(query("at=-youtube,-youtube2"))).toBe("/admin/clips?off=youtube,youtube2");
    // Set back to anywhere, it lets go of what the address had.
    expect(boardHref(query("at=&on=tiktok&q=carney"))).toBe("/admin/clips?q=carney");
    expect(query(TO_UPLOAD.split("?")[1])).toMatchObject({ off: ["youtube", "youtube2"] });
  });
  it("drops what it does not know", () => {
    expect(query("sort=zz&len=9&day=x&on=myspace,x&from=<b>&n=9999&when=8")).toMatchObject({
      sort: "",
      len: "",
      day: "",
      on: ["x"],
      from: "",
      when: "",
      n: 400,
    });
  });
});

const args = (over: Partial<BoardArgs> = {}): BoardArgs =>
  ({
    claude: true,
    apify: null,
    x: "canoptics",
    youtube: "Canopticon",
    youtube2: "Canopticon Clips",
    networks: {},
    outlets: [
      { id: "tiktok", name: "TikTok", via: "Buffer", auto: true, today: 0, limit: 9, rule: "" },
    ],
    flash: {},
    query: query(),
    stand: "",
    board: {
      rows: [],
      total: 0,
      every: 0,
      places: [],
      days: [],
      from: [],
      stories: [],
      kinds: [],
      waiting: { n: 0, today: 0, yesterday: 0, late: 0 },
      chips: {},
    },
    ...over,
  }) as unknown as BoardArgs;

describe("Share", () => {
  const row = (o: Partial<ClipRow> = {}) =>
    ({
      id: id(1),
      status: "cut",
      public: 1,
      source: "ctv",
      source_title: "A broadcast",
      clip_key: "a",
      vertical_key: "a-v",
      clip_start: 0,
      clip_end: 60,
      day: "2026-12-25",
      headline: "A clip",
      text: "",
      ...o,
    }) as ClipRow;
  const draw = (p: Parameters<typeof placeRow>[0], r: ClipRow, a = args()) =>
    placeRow(p, r, a, goneTo(r), postChips(r, a).chips);
  const back = '<input type="hidden" name="at" value="q=carney">';
  const sheet = (r: ClipRow, a = args()) =>
    shareSheet(r, a, { places: ["youtube", "tiktok", "x"], back });

  it("says how a video is doing where it went, with a way there", () => {
    const html = draw(
      "youtube2",
      row({
        buffer_sent: sent({ service: "youtube2", name: "direct", id: "abc" }),
        yt_views: 1234,
      }),
    );
    expect(html).toContain('href="https://youtu.be/abc"');
    expect(html).toContain("1,234 views");
    expect(html).toContain("<b>2</b>");
    expect(html).not.toContain("<button");
  });

  it("sends the version chosen above, and keeps his filters", () => {
    const html = draw("youtube", row());
    expect(html).toContain('aria-label="Post the vertical to YouTube 1"');
    expect(html).toContain('aria-label="Post the horizontal to YouTube 1"');
    expect(html).toContain("if-v");
    // One shape only: it says which it takes.
    expect(draw("x", row())).toContain("Takes the horizontal");
    const all = sheet(row());
    expect(all).toContain(back);
    expect(all).toContain('download="canopticon-clip-');
    expect(all.indexOf("Share or save the video")).toBeLessThan(all.indexOf("YouTube 1"));
    expect(all.indexOf("<summary")).toBeLessThan(all.indexOf("<button"));
  });

  it("says why a video cannot go somewhere", () => {
    expect(draw("x", row({ clip_end: 200 }))).toContain("Longer than 2:20");
    expect(draw("threads", row())).toContain("Threads is not connected");
    expect(sheet(row({ vertical_key: null }))).toContain("Make the vertical");
  });

  it("offers one off the site everywhere, and says posting puts it on", () => {
    const html = sheet(row({ public: 0 }));
    expect(html).toContain('formaction="/op/admin/clips/show"');
    expect(html).toContain("Share or save the video");
    expect(html).toContain("Posting it anywhere puts it on the site too");
    expect(html).toContain('formaction="/op/admin/clips/shorts-now?to=tiktok"');
  });

  it("treats a four-minute film as a long video, each place by its own limit", () => {
    const film = row({ public: 0, clip_end: 243, vertical_s: 243 });
    const a = args({
      networks: { instagram: "me", threads: "me", facebook: "me", bluesky: "me" },
    } as never);
    const html = shareSheet(film, a, { back });
    expect(html).not.toContain("past three minutes");
    for (const n of ["instagram", "threads", "facebook", "bluesky"])
      expect(html).toContain(`name="net" value="${n}"`);
    expect(html).toContain("youtube/send?form=video");
    expect(html).toContain("shorts-now?to=tiktok");
    // Six minutes is more than Threads takes; the others still do.
    const six = shareSheet(row({ clip_end: 360, vertical_s: 360 }), a, { back });
    expect(six).toContain("Takes 5 minutes at most.");
    expect(six).toContain('name="net" value="instagram"');
  });

  it("shows a long video's three versions by where each goes", () => {
    const film = row({ public: 0, clip_end: 209, vertical_s: 209, buffer_sent: null });
    const none = shareSheet(film, args(), { back });
    expect(none).toContain("For TikTok");
    expect(none).toContain("For YouTube<");
    expect(none).not.toContain("For YouTube Shorts");
    const a = args({
      shortFiles: new Map([[film.id, { id: "b".repeat(16), seconds: 176, at: "" }]]),
      ytAuto: true,
    } as never);
    const html = shareSheet(film, a, { back });
    const part = (n: string) => html.slice(html.indexOf(n), html.indexOf("</li>", html.indexOf(n)));
    expect(part("For TikTok")).toContain(`/clips/${film.id}-v.mp4`);
    expect(part("For YouTube<")).toContain(`/clips/${film.id}.mp4`);
    expect(part("For YouTube<")).toContain("once this is on the site");
    expect(part("For YouTube Shorts")).toContain(`/clips/${"b".repeat(16)}-v.mp4`);
    expect(part("For YouTube Shorts")).toContain("2:56");
    // Nothing to choose first, and TikTok's own button sends the vertical.
    expect(html).not.toContain('type="radio"');
    expect(html).toContain("The full video, vertical");
    const making = args({ shortFiles: new Map([[film.id, null]]) } as never);
    expect(shareSheet(film, making, { back })).toContain("The Short is being made.");
    // A clip under three minutes is as it was.
    expect(shareSheet(row(), a, { back })).not.toContain("For TikTok");
  });

  it("hands the video over while Buffer rests", () => {
    const a = args();
    (a.outlets?.[0] as { resting?: string }).resting = "2027-01-08T00:00:00Z";
    const html = draw("tiktok", row(), a);
    expect(html).toContain("data-share-video");
    expect(html).toContain("Buffer takes no posts for now");
  });
});

it("says which footage is older, and never calls it new", async () => {
  add(1, { headline: "Just out", day: "2026-12-26", cut_at: "2026-12-26 15:00:00" });
  add(2, { headline: "From the G20", day: "2026-12-14", cut_at: "2026-12-26 15:00:00" });
  const html = renderClipsBoard(
    args({ board: await get(), seenBefore: "2026-12-26T00:00:00.000Z" }),
    NOW,
  );
  expect(html.match(/adm-tag new/g)).toHaveLength(1);
  expect(html).toContain("Older footage, Dec 14");
  expect(await titles("fresh=1")).toEqual(["Just out"]);
});

it("draws the list and the wall, by the day it was cut", async () => {
  add(1, { headline: "Today's", cut_at: "2026-12-26 15:00:00" });
  add(2, { headline: "Yesterday's", buffer_sent: sent({ service: "tiktok", id: "t" }) });
  add(3, { headline: "It broke", status: "failed", clip_key: null, error: "No video." });
  const a = args({ board: await get(), seenBefore: "2026-12-26T00:00:00.000Z" });
  const list = renderClipsBoard(a, NOW);
  expect(list.indexOf(">Today<")).toBeLessThan(list.indexOf(">Yesterday<"));
  expect(list.match(/adm-tag new/g)).toHaveLength(1);
  expect(list).toContain("Cutting failed");
  // Every one with a video can be shared from the list, and says where it is.
  expect(list.match(/<details class="cb-m vsh"/g)).toHaveLength(2);
  expect(list).toContain("Not posted yet");
  expect(list).toContain('title="On TikTok"');
  expect(list).toContain('<option value="-tiktok">');
  const wall = renderClipsBoard({ ...a, query: query("view=wall") }, NOW);
  expect(wall).toContain('class="cb-wall"');
  expect(wall).toContain('title="Not on X"');
  const none = renderClipsBoard(args({ query: query("q=zzz"), board: await get("q=zzz") }), NOW);
  expect(none).toContain("No videos here");
  expect(none).toContain("Show every video");
});

it("pauses finding and cutting clips, and says since when", async () => {
  const { clippingPaused, setClipping } = await import("../src/clips/queue");
  const e = { ...env, SESSION_SECRET: "s".repeat(40) } as Env;
  expect(await clippingPaused(e)).toBeNull();
  const page = async () =>
    renderClipsBoard({ ...args({ board: await get() }), paused: await clippingPaused(e) }, NOW);
  expect(await page()).toContain("Finding and cutting new clips");
  await setClipping(e, false, new Date("2026-12-26T01:05:00Z"));
  expect(await page()).toContain("New clips are paused since Dec 25, 8:05 pm");
  // Pressed twice, it keeps the first time.
  await setClipping(e, false, NOW);
  expect(await clippingPaused(e)).toBe("2026-12-26T01:05:00.000Z");
  expect(await page()).toContain('name="on" value="1"');
  await setClipping(e, true);
  expect(await clippingPaused(e)).toBeNull();
  // Not known is not a reason to cut.
  expect(await clippingPaused({} as Env)).toBe("");
});

it("the schedule and a finished download both ask first", () => {
  const read = (f: string) => readFileSync(`src/${f}`, "utf8");
  expect(read("index.ts").match(/clippingPaused\(env\)/g)).toHaveLength(2);
  expect(read("clips/homefetch.ts")).toContain("clippingPaused(env)");
});

it("tells a busy story once a day, its film or its best on top, the rest folded", async () => {
  const cuba = "US strikes on Cuba";
  for (let n = 1; n <= 4; n++) add(n, { story: cuba, post_score: n });
  add(5, { story: cuba, kind: "montage", headline: "The film", post_score: null });
  add(6, { story: "Interest rates", headline: "Rates one" });
  add(7, { story: "Interest rates", headline: "Rates two" });
  // Yesterday's are yesterday's.
  add(8, { story: cuba, headline: "The day before", cut_at: "2026-12-24 15:00:00" });
  const html = renderClipsBoard(args({ board: await get() }), NOW);
  expect(html.match(/class="cb-st"/g)).toHaveLength(1);
  expect(html).toContain("4 more on US strikes on Cuba");
  expect(html).toContain("None posted yet");
  expect(html.indexOf("The film")).toBeLessThan(html.indexOf("4 more on"));
  // Everything is still there, and each is there once.
  for (let n = 1; n <= 8; n++) expect(html.split(`id="c-${id(n)}"`)).toHaveLength(2);
  // Looking at one story, or for a word, is not folded.
  for (const s of [`story=${encodeURIComponent(cuba)}`, "q=clip", "sort=best"])
    expect(renderClipsBoard(args({ query: query(s), board: await get(s) }), NOW)).not.toContain(
      'class="cb-st"',
    );
});

it("tells short ones from long ones, and finds what he made himself", async () => {
  add(1, { headline: "Short" });
  add(2, { headline: "Long", clip_end: 400 });
  add(3, { headline: "Mine", clip_end: 900, kind: "montage" });
  expect(await titles("len=short")).toEqual(["Short"]);
  expect((await titles("len=over")).sort()).toEqual(["Long", "Mine"]);
  expect(await titles("kind=made")).toEqual(["Mine"]);
  const html = renderClipsBoard(args({ board: await get("kind=made") }), NOW);
  expect(html).toContain("Made in the Studio");
});

it("reads when a row was cut, from cut_at or created_at", () => {
  expect(cutMoment({ cut_at: "2026-12-12 09:30:00" })?.toISOString()).toBe(
    "2026-12-12T09:30:00.000Z",
  );
  expect(cutMoment({ cut_at: null, created_at: "2026-12-11 01:00:00" })?.toISOString()).toBe(
    "2026-12-11T01:00:00.000Z",
  );
  expect(cutMoment({})).toBeNull();
});

it("writes a number short enough for a column", () => {
  expect([0, 940, 1000, 1240, 9999, 14_300, 1_250_000].map(short)).toEqual([
    "0",
    "940",
    "1k",
    "1.2k",
    "10k",
    "14k",
    "1.3M",
  ]);
});

it("comes back to the list as he had it after a post, and to nowhere else", async () => {
  add(1);
  const back = async (at: string) => {
    const r = await clipRoutes.request(
      "/admin/clips/hold",
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ id: id(1), from: "list", at }).toString(),
      },
      env,
    );
    return r.headers.get("location") ?? "";
  };
  expect(await back("q=carney&off=tiktok")).toMatch(
    /^\/admin\/clips\?q=carney&off=tiktok&done=Held.*#c-a+1$/,
  );
  expect(await back("//evil.example/\r\nx")).toMatch(/^\/admin\/clips\?done=/);
});
