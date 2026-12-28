// The one editor (2026-12-27): what is shown while he talks (src/clips/shows.ts)
// and everything that opens in it (src/clips/older.ts).

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { CommentaryRow } from "../src/clips/commentary";
import {
  commentaryParts,
  layOutLines,
  linesOf,
  openOlder,
  openedAs,
  startFromPiece,
} from "../src/clips/older";
import {
  chartFrom,
  cleanShow,
  keepPicture,
  onHand,
  pickable,
  pictureAt,
  setShow,
} from "../src/clips/shows";
import {
  type StackPart,
  type YouPart,
  newStack,
  planOf,
  removeStack,
  renderParts,
  saveStack,
  stackById,
  stackTakes,
  undoStack,
  youParts,
} from "../src/clips/stack";
import { DESK_TOOLS } from "../src/clips/stack-mcp";
import type { Env } from "../src/env";
import { allArticles } from "../src/site/content/store";
import { renderVideo } from "../src/site/pages/video-make";
import { renderShow } from "../src/site/pages/video-show";
import { making } from "../src/story/making";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;
const A = "a".repeat(16);
const OLD = "d".repeat(16);
let env: Env;
let db: InstanceType<typeof Sqlite>;
let files: Map<string, Uint8Array>;

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(DIR + f, "utf8"));
  db.exec(
    `INSERT INTO clip_sources (id, day, title, source) VALUES ('s1', '2026-12-15', 'News', 'ctv');
     INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, reasons, related, around, status, public, clip_key, clip_start, clip_end, headline, story)
     VALUES ('${A}', 's1', '2026-12-15', 0, 60, '', 1, '[]', '[]', '[]', 'cut', 1, 'clips/a.mp4', 0, 60, 'The minister on the plant', 'Plants')`,
  );
  files = new Map();
  env = {
    DB: sqliteD1(db),
    LOG_LEVEL: "error",
    FILES: {
      put: async (k: string, v: Uint8Array) => void files.set(k, v),
      get: async () => null,
      delete: async (k: string | string[]) => {
        for (const x of [k].flat()) files.delete(x);
      },
      list: async ({ prefix }: { prefix: string }) => ({
        objects: [...files.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })),
      }),
    },
  } as unknown as Env;
});

const older = (o: Partial<CommentaryRow>) => {
  const r = {
    id: OLD,
    clip_id: A,
    status: "draft",
    token: "e".repeat(48),
    beats: "[]",
    kind: "commentary",
    ...o,
  };
  const keys = Object.keys(r);
  db.prepare(
    `INSERT INTO clip_commentaries (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`,
  ).run(...(Object.values(r) as string[]));
};
const planFor = async (id: string) => {
  const r = await stackById(env, id);
  if (!r) throw new Error("no video");
  return { r, plan: planOf(r) };
};
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

describe("a chart typed as lines", () => {
  it("reads the number, shows it as he wrote it, and lights the longest bar", () => {
    expect(chartFrom("Capacity", "Alberta: $4.1 billion\nOntario | $680 million\nnothing")).toEqual(
      {
        kind: "chart",
        title: "Capacity",
        items: [
          { label: "Alberta", value: 4.1e9, text: "$4.1 billion", hot: true },
          { label: "Ontario", value: 680e6, text: "$680 million" },
        ],
      },
    );
    expect(chartFrom("x", "no numbers here")).toBeNull();
  });
  it("takes no picture's address from outside", () => {
    expect(cleanShow({ kind: "picture", key: "commentary/other/rec" })).toBeNull();
    expect(cleanShow({ kind: "quote", quote: " ", who: "x" })).toBeNull();
  });
});

describe("what a line shows", () => {
  const start = async () => {
    const { id } = await newStack(env, {
      title: "A video",
      parts: [
        { id: "line1", kind: "you", say: "The first line.", look: "full" },
        { id: "line2", kind: "you", say: "The second." },
      ],
    });
    return id;
  };

  it("is kept when the line is typed in, and comes back when he looks another way", async () => {
    const id = await start();
    const show = chartFrom("Two", "A: 1\nB: 2");
    await setShow(env, id, "line1", show);
    const say = { id: "line1", kind: "you", say: "New words.", look: "full" };
    await saveStack(env, id, { parts: [say, { id: "line2", kind: "you", say: "The second." }] });
    const p = (await planFor(id)).plan.parts[0] as YouPart;
    expect(p).toMatchObject({ say: "New words.", look: "full", show });
  });

  it("can be undone", async () => {
    const id = await start();
    await setShow(env, id, "line1", cleanShow({ kind: "quote", quote: "Words", who: "Her" }));
    expect(((await planFor(id)).plan.parts[0] as YouPart).look).toBe("show");
    await undoStack(env, id);
    expect(((await planFor(id)).plan.parts[0] as YouPart).look).toBe("full");
  });

  it("is a picture of his, served only to who has the address, and gone with the video", async () => {
    const id = await start();
    expect((await keepPicture(env, id, "line1", new TextEncoder().encode("<svg>"))).ok).toBe(false);
    expect((await keepPicture(env, id, "line1", PNG)).ok).toBe(true);
    const { r } = await planFor(id);
    const at = await pictureAt(env, r.token, "line1");
    expect(at?.mime).toBe("image/png");
    expect(files.has(at?.key ?? "")).toBe(true);
    expect(await pictureAt(env, r.token, "line2")).toBeNull();
    expect(await pictureAt(env, "f".repeat(48), "line1")).toBeNull();
    await removeStack(env, id);
    expect([...files.keys()]).toEqual([]);
  });

  it("goes to the renderer as its own chart, card or picture, with only his voice too", () => {
    const you = (id: string, show: YouPart["show"]): StackPart => ({
      id,
      kind: "you",
      say: "x",
      look: "show",
      ...(show ? { show } : {}),
    });
    const chart = chartFrom("Two", "A: 1\nB: 2") as YouPart["show"];
    const parts = [
      you("a", chart),
      you("b", cleanShow({ kind: "quote", quote: "Words", who: "Her" }) ?? undefined),
      you("c", { kind: "picture", key: "k", mime: "image/png" }),
      you("d", undefined),
    ];
    const words = parts.flatMap((_, i) => [
      { word: "one", start: i * 10, end: i * 10 + 1 },
      // A long pause in the third, which is cut out.
      { word: "two", start: i * 10 + (i === 2 ? 5 : 1.2), end: i * 10 + (i === 2 ? 6 : 2) },
    ]);
    const out = renderParts(
      { title: "", story: "", parts, recs: [] },
      parts.map((p, i) => ({ part: p.id, rec: 0, from: i * 10, to: i * 10 + (i === 2 ? 6 : 2) })),
      {
        tall: true,
        clipUrl: () => "https://x/c.mp4",
        recUrl: () => "https://x/v.webm",
        voiceOnly: () => true,
        words: () => words as never,
        pool: [],
        pictureUrl: (p) => `https://x/pic/${p}`,
      },
    );
    expect(out[0]).toMatchObject({ kind: "me", audio_only: true, graph: { kind: "bars" } });
    expect(out[1]).toMatchObject({ card: { quote: "Words", who: "Her" } });
    const pics = out.filter((x) => x.picture);
    expect(pics).toHaveLength(2);
    // One picture, pushing in once across the pause.
    expect(pics[0]?.held?.at).toBe(0);
    expect(pics[1]?.goes_on).toBe(true);
    expect(pics[1]?.held?.at).toBeGreaterThan(0.5);
    expect(pics[1]?.held?.of).toBe(pics[0]?.held?.of);
    // Nothing chosen and no clip: his voice on a plain ground.
    expect(out[out.length - 1]).toMatchObject({ kind: "me", audio_only: true });
    expect(out[out.length - 1]?.still).toBeUndefined();
  });
});

describe("a script as lines", () => {
  it("keeps a paragraph whole until it is long, and cuts only between sentences", () => {
    const long = Array.from(
      { length: 9 },
      (_, i) => `Sentence ${i} has exactly nine words in it here.`,
    ).join(" ");
    const lines = linesOf(`Short one. In 2026 it was 4.5 per cent.\n\n${long}`);
    expect(lines[0]).toBe("Short one. In 2026 it was 4.5 per cent.");
    expect(lines.length).toBeGreaterThan(2);
    expect(lines.slice(1).join(" ")).toBe(long);
    for (const l of lines) expect(l).toMatch(/\.$/);
  });

  it("puts a chart by its figures and words by who said them, with his face first and last", () => {
    const chart = chartFrom("Homes built", "Toronto homes: 271,000\nVancouver homes: 90,000");
    const quote = cleanShow({
      kind: "quote",
      quote: "We will build homes faster than ever",
      who: "Jane Roe, minister, May 2026",
    });
    const parts = layOutLines(
      [
        "It starts here.",
        "Toronto built 271,000 homes and Vancouver 90,000.",
        "Minister Roe said they would build homes faster than ever.",
        "Something else.",
        "And that is where it stands.",
      ],
      { shows: [chart, quote].flatMap((x) => x ?? []), footage: [A] },
    ) as YouPart[];
    expect(parts.map((p) => p.look)).toEqual(["full", "show", "show", "full", "full"]);
    expect(parts[1]?.show?.kind).toBe("chart");
    expect(parts[2]?.show?.kind).toBe("quote");
  });

  it("starts from a piece with its own words, and offers its chart", async () => {
    const a = allArticles().find((x) => x.chart?.length && !x.withdrawn);
    if (!a) throw new Error("no piece with a chart");
    const r = await startFromPiece(env, a.slug);
    if (!r.ok) throw new Error(r.line);
    const { plan } = await planFor(r.id);
    expect(plan.from).toEqual([a.slug]);
    expect(youParts(plan).length).toBeGreaterThan(1);
    expect(youParts(plan)[0]?.look).toBe("full");
    expect(onHand(plan).some((s) => s.kind === "chart")).toBe(true);
    const first = youParts(plan)[0] as YouPart;
    expect(pickable(plan, first)[0]?.id).toBe("have-0");
  });
});

describe("opening an older one", () => {
  it("cuts a commentary's clip where it paused, with what he said there", () => {
    const { parts, takes } = commentaryParts(
      {
        beats: JSON.stringify([{ at: 10, say: "First" }]),
        takes: JSON.stringify([
          { clip_at: 10.2, from: 12, to: 20 },
          { clip_at: 40, from: 55, to: 60 },
        ]),
        style: '{"talk":"split"}',
      },
      A,
      60,
    );
    expect(
      parts.map((p) => (p.kind === "clip" ? [p.from, p.to] : p.kind === "you" && p.say)),
    ).toEqual([[0, 10], "First", [10, 40], "", [40, 60]]);
    expect(takes.map((t) => [t.from, t.to])).toEqual([
      [12, 20],
      [55, 60],
    ]);
    expect((parts[1] as YouPart).look).toBe("pause");
  });

  it("brings its recording, opens once, and leaves the older one alone", async () => {
    older({
      status: "failed",
      beats: JSON.stringify([{ at: 10, say: "First" }]),
      takes: JSON.stringify([{ clip_at: 10, from: 12, to: 20 }]),
      rec_key: `commentary/${OLD}/rec`,
      rec_mime: "video/webm",
    });
    files.set(`commentary/${OLD}/rec`, PNG);
    const was = db.prepare("SELECT * FROM clip_commentaries WHERE id = ?").get(OLD);
    const one = await openOlder(env, OLD);
    const two = await openOlder(env, OLD);
    if (!one.ok || !two.ok) throw new Error("not opened");
    expect(two.id).toBe(one.id);
    const { r, plan } = await planFor(one.id);
    expect(plan.title).toBe("The minister on the plant");
    expect(plan.recs[0]).toMatchObject({ key: `commentary/${OLD}/rec`, shared: true });
    expect(stackTakes(r)).toHaveLength(1);
    // In the list once, as the new one.
    expect((await making(env, null)).map((m) => m.href)).toEqual([`/admin/videos/${one.id}`]);
    // Deleting it leaves the recording, and the older one is back.
    await removeStack(env, one.id);
    expect(files.has(`commentary/${OLD}/rec`)).toBe(true);
    expect(db.prepare("SELECT * FROM clip_commentaries WHERE id = ?").get(OLD)).toEqual(was);
    expect((await making(env, null)).map((m) => m.href)).toEqual([`/admin/studio/open/${OLD}`]);
  });

  it("is not made the old way any more, and says where to make it", async () => {
    older({ status: "recorded", rec_key: "commentary/x/rec", rec_mime: "video/webm" });
    const { renderCommentary } = await import("../src/clips/commentary");
    expect((await renderCommentary(env, OLD)).line).toMatch(/Open it in the Studio/);
    // Not tried again at every check.
    expect(db.prepare("SELECT status FROM clip_commentaries WHERE id = ?").get(OLD)).toEqual({
      status: "failed",
    });
  });

  it("opens a news package with no script as its clip and a place to answer", async () => {
    older({ kind: "package" });
    const p = await openOlder(env, OLD);
    if (!p.ok) throw new Error(p.line);
    expect((await planFor(p.id)).plan.parts.map((x) => x.kind)).toEqual(["clip", "you"]);
  });

  it("opens a news package as lines, and one laid out shot by shot with its pictures", async () => {
    older({ kind: "package", script: "One line here.\n\nTwo lines here.", plan: '{"title":"P"}' });
    const p = await openOlder(env, OLD);
    if (!p.ok) throw new Error(p.line);
    expect(youParts((await planFor(p.id)).plan).map((x) => x.say)).toEqual([
      "One line here.",
      "Two lines here.",
    ]);
    db.exec(
      `INSERT INTO video_productions (id, slug, title, point, look) VALUES ('p1', 'the-tax', 'The tax', 'The point', 'Dark');
       INSERT INTO production_shots (id, production_id, n, line, shows, how, picture_id, voice_key, voice_mime, voice_s) VALUES
         ('s1', 'p1', 1, 'Said first', 'A desk', 'render', 'pic1', 'productions/s1/voice', 'audio/webm', 4.2),
         ('s2', 'p1', 2, 'Said second', 'Him', 'film', NULL, NULL, NULL, NULL);
       INSERT INTO production_pictures (id, shot_id, key, mime, prompt, model, cents) VALUES ('${"1".repeat(16)}', 's1', 'productions/s1/x', 'image/png', '', 'own', 0);
       UPDATE production_shots SET picture_id = '${"1".repeat(16)}' WHERE id = 's1'`,
    );
    const v = await openOlder(env, "production:the-tax");
    if (!v.ok) throw new Error(v.line);
    const { r, plan } = await planFor(v.id);
    expect(plan).toMatchObject({ title: "The tax", style: "Dark", note: { point: "The point" } });
    expect(youParts(plan).map((x) => [x.say, x.look])).toEqual([
      ["Said first", "show"],
      ["Said second", "full"],
    ]);
    expect(stackTakes(r)).toMatchObject([{ rec: 0, from: 0, to: 4.2, set: true }]);
    expect((await making(env, null)).find((m) => m.href.includes(v.id))?.state).toBe(
      "1 of 2 lines recorded",
    );
    expect([...(await openedAs(env)).keys()].sort()).toEqual([OLD, "production:the-tax"]);
    expect((await openOlder(env, "production:nothing")).ok).toBe(false);
  });
});

describe("the pages", () => {
  it("show the chart beside its line, and the page to choose another", async () => {
    const { id } = await newStack(env, {
      title: "A video",
      parts: [{ id: "line1", kind: "you", say: "A line", look: "show" }],
    });
    await setShow(env, id, "line1", chartFrom("Bars <b>", "A: 1\nB: 2"));
    const { r, plan } = await planFor(id);
    const html = renderVideo({
      r,
      clips: new Map(),
      more: [],
      q: "",
      facts: new Map(),
      heard: new Map(),
      flash: {},
    });
    expect(html).toContain("Bars &lt;b&gt;");
    expect(html).toContain(`href="/admin/videos/${id}/show?part=line1">Change it</a>`);
    const page = renderShow({
      r,
      plan,
      part: plan.parts[0] as YouPart,
      pick: [],
      drawing: false,
      flash: {},
    });
    expect(page).toContain("Showing now");
    expect(page).toContain("A: 1\nB: 2");
    expect(page).toContain('name="file"');
  });
  it("take a pasted script when there is nothing in the video", async () => {
    const { id } = await newStack(env, {});
    const { r } = await planFor(id);
    const html = renderVideo({
      r,
      clips: new Map(),
      more: [],
      q: "",
      facts: new Map(),
      heard: new Map(),
      flash: {},
    });
    expect(html).toContain(`action="/op/admin/videos/${id}/script"`);
  });
  it("tell Claude about charts and words", () => {
    expect(JSON.stringify(DESK_TOOLS)).toContain('"show"');
  });
});
