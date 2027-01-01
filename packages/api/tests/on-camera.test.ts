// Him in a corner while he speaks, and what he reads drawn while he reads on
// (clips/spoken.ts, clips/stack.ts changeRow, 2027-01-01).
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Word } from "../src/clips/align";
import { requestsOf } from "../src/clips/montage-make";
import {
  isSpoken,
  laidSpoken,
  layerOf,
  shorterOf,
  studioVoices,
  within,
} from "../src/clips/spoken";
import {
  type StackPlan,
  type StackTake,
  addRecordingOf,
  changeRow,
  newStack,
  planOf,
  stackById,
  stackTakes,
} from "../src/clips/stack";
import type { Env } from "../src/env";

const turn = (id: string, from: number) => ({
  id,
  kind: "turn",
  shot: { id, kind: "said", src: "a:1", from, to: from + 5, day: "", who: [], caps: [] },
});
const you = (id: string, more = {}) => ({
  id,
  kind: "you",
  say: "One two.",
  look: "pause",
  ...more,
});
const rec = (mime: string, part: string) => ({ key: part, mime, part, at: "", heard: true });
const plan = {
  title: "T",
  story: "",
  spoken: true,
  mt: { ask: "", line: false, music: "dark", film: true, style: "deep" },
  parts: [
    turn("t1", 10),
    you("l1"),
    you("l2", { over: [{ t: 0, s: 20, src: "b:1", from: 50, frame: {} }] }),
    turn("t2", 40),
    you("l3", { over: [{ t: 0, s: 20, src: "b:1", from: 50, frame: {} }] }),
  ],
  recs: [rec("video/webm", "l1"), rec("video/webm", "l2"), rec("audio/webm", "l3")],
} as unknown as StackPlan;
const words: Word[] = [
  { word: "One", start: 0.3, end: 0.8 },
  { word: "two.", start: 0.9, end: 2.4 },
];
const take = (part: string, n: number): StackTake => ({ part, rec: n, from: 0.3, to: 2.4 });
const lay = (takes: StackTake[], waiting = false) =>
  laidSpoken(
    plan,
    takes,
    () => words,
    (n) => `https://x/${n}`,
    waiting,
    (n) => /^video/.test(plan.recs[n]?.mime ?? ""),
  ).plan;

const base = () => {
  const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
    DatabaseSync: typeof Sqlite;
  };
  const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(DIR + f, "utf8"));
  const env = { DB: sqliteD1(db) } as unknown as Env;
  return { env, db };
};

describe("him on camera", () => {
  it("comes up with his first line, stays over the next, and goes at the end", () => {
    expect(isSpoken(plan)).toBe(true);
    const film = lay([take("l1", 0), take("l2", 1), take("l3", 2)]);
    const me = requestsOf(film, "wide").map((r) => r.me);
    expect(me[0]).toBeUndefined();
    expect(me[1]).toMatchObject({ url: "https://x/0", in: true });
    expect(me[1]?.out).toBeUndefined();
    expect(me[2]).toMatchObject({ url: "https://x/1", out: true });
    expect(me[2]?.in).toBeUndefined();
    // A line read with the microphone alone is as it was.
    expect(me[4]).toBeUndefined();
  });
  it("lets the speaker go dark before footage comes up, and not again mid-way", () => {
    const s = lay([take("l1", 0), take("l2", 1), take("l3", 2)]).shots;
    expect(s[4]?.over?.[0]?.t).toBe(0.7);
    expect(s[2]?.over?.[0]?.t).toBe(0);
  });
});

describe("cut close to his voice", () => {
  it("leaves out the quiet a recogniser counts as part of his first and last word", () => {
    const loose: Word[] = [
      { word: "One", start: 0, end: 1.6 },
      { word: "two.", start: 1.6, end: 4 },
    ];
    const t = { part: "l1", rec: 0, from: 0, to: 4 };
    const near = within(t, loose, [1.2, 2.9]);
    expect(near.take).toMatchObject({ from: 1.2, to: 2.9 });
    expect(near.words.map((w) => [w.start, w.end])).toEqual([
      [1.2, 1.6],
      [1.6, 2.9],
    ]);
    // Not measured, or measured as next to nothing: as it was.
    expect(within(t, loose).take).toBe(t);
    expect(within(t, loose, [3.9, 4]).tight).toBe(false);
    const s = laidSpoken(
      plan,
      [t],
      () => loose,
      (n) => `https://x/${n}`,
      false,
      () => true,
      () => undefined,
      () => [1.2, 2.9],
    ).plan.shots.find((x) => x.mine);
    expect(s?.mine?.from).toBe(1.12);
    expect(s?.mine?.to).toBe(3.06);
  });
});

describe("drawn while he reads", () => {
  it("waits for every line of a stretch, because each is laid by the others", () => {
    const mine = (t: StackTake[]) =>
      lay(t, true).shots.flatMap((s) => (s.mine ? [s.mine.url] : []));
    expect(mine([take("l1", 0)])).toEqual(["", "", ""]);
    expect(mine([take("l1", 0), take("l2", 1)])).toEqual(["https://x/0", "https://x/1", ""]);
  });
  it("does not lose a line he reads while the one before is being heard", async () => {
    const { env, db } = base();
    const { id } = await newStack(env, { title: "T", story: "", parts: [] });
    const line = (part: string) =>
      addRecordingOf(
        env,
        id,
        { key: part, mime: "audio/webm", at: "", part, seconds: 3, watched: true },
        part,
      );
    await line("l1");
    let first = true;
    // Something changes the video between its being read and its being written.
    await changeRow(env, id, (r) => {
      if (first) {
        first = false;
        db.prepare("UPDATE clip_commentaries SET takes = ? WHERE id = ?").run(
          JSON.stringify([...stackTakes(r), { part: "l2", rec: 1, from: 0, to: 2 }]),
          id,
        );
      }
      return { plan: { ...planOf(r), title: "Heard" } };
    });
    await line("l3");
    const r = await stackById(env, id);
    expect(r && planOf(r).title).toBe("Heard");
    expect(r && stackTakes(r).map((t) => t.part)).toEqual(["l1", "l2", "l3"]);
  });
});

describe("his voice through the studio", () => {
  const made = async () => {
    const { env } = base();
    const kept = new Map<string, unknown>();
    Object.assign(env, {
      VIDEO_INTERNAL_TOKEN: "t",
      VIDEO_BASE: "https://v",
      FILES: {
        put: async (k: string, v: unknown) => void kept.set(k, v),
        get: async () => ({ text: async () => JSON.stringify(words) }),
      },
    });
    const { id } = await newStack(env, { title: "T", story: "", parts: [] });
    await changeRow(env, id, () => ({
      plan: { ...plan, recs: [], parts: [turn("t1", 10), you("l1"), you("l2")] } as never,
    }));
    for (const part of ["l1", "l2"])
      await addRecordingOf(
        env,
        id,
        { key: part, mime: "audio/webm", at: "", part, seconds: 3, watched: true, heard: true },
        part,
      );
    const voices = async () => {
      const r = await stackById(env, id);
      if (!r) throw new Error("gone");
      return (await layerOf(env, r))(planOf(r)).plan.shots.flatMap((s) =>
        s.mine ? [s.mine.voice?.split("/").pop()] : [],
      );
    };
    const through = async (ok: (n: string) => boolean) => {
      const r = await stackById(env, id);
      if (!r) throw new Error("gone");
      const f = async (_u: unknown, i?: { body?: unknown }) =>
        ok(String(i?.body))
          ? new Response("flac", { headers: { "x-said": "0.50,2.10" } })
          : new Response("no", { status: 400 });
      return studioVoices(env, r, f as never);
    };
    return { kept, voices, through, env, id };
  };
  it("is used once every line has been through, and never for some of them", async () => {
    const { kept, voices, through, env, id } = await made();
    expect(await voices()).toEqual([undefined, undefined]);
    expect(await through((b) => b.includes("/0."))).toEqual({ left: 1 });
    expect(await voices()).toEqual([undefined, undefined]);
    // The one that failed is tried again, and the other is not.
    const asked: string[] = [];
    expect(await through((b) => asked.push(b) > 0)).toEqual({ left: 0 });
    expect(asked).toHaveLength(1);
    const r = await stackById(env, id);
    expect(r && planOf(r).recs.map((x) => x.said)).toEqual([
      [0.5, 2.1],
      [0.5, 2.1],
    ]);
    expect(await voices()).toEqual(["0.flac", "1.flac"]);
    expect([...kept.keys()].sort()).toEqual(["l1.studio1.flac", "l2.studio1.flac"]);
  });
  it("goes with his lines into a Short of the same video, with a clip left out", async () => {
    const { env, id, through } = await made();
    await through(() => true);
    const m = await shorterOf(env, id, ["l1", "l2"]);
    const r = await stackById(env, m.id ?? "");
    expect(r && planOf(r).parts.map((p) => p.id)).toEqual(["l1", "l2"]);
    expect(r && stackTakes(r).map((t) => t.rec)).toEqual([0, 1]);
    expect(r && planOf(r)).toMatchObject({ short_of: id, recs: [{ studio: 1 }, { studio: 1 }] });
    expect((await shorterOf(env, id, ["nope"])).ok).toBe(false);
  });
  it("is for the sound: his camera still comes from the recording itself", () => {
    const shots = laidSpoken(
      plan,
      [take("l1", 0)],
      () => words,
      (n) => `https://x/${n}`,
      false,
      () => true,
      (n) => `https://x/${n}.flac`,
    ).plan;
    expect(requestsOf(shots, "wide").find((r) => r.me)?.me?.url).toBe("https://x/0");
    expect(shots.shots.find((s) => s.mine)?.mine?.voice).toBe("https://x/0.flac");
  });
});
