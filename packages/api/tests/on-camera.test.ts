// Him in a corner while he speaks, and what he reads drawn while he reads on
// (clips/spoken.ts, clips/stack.ts changeRow, 2027-01-01).
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Word } from "../src/clips/align";
import { requestsOf } from "../src/clips/montage-make";
import { isSpoken, laidSpoken } from "../src/clips/spoken";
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

describe("drawn while he reads", () => {
  it("waits for every line of a stretch, because each is laid by the others", () => {
    const mine = (t: StackTake[]) =>
      lay(t, true).shots.flatMap((s) => (s.mine ? [s.mine.url] : []));
    expect(mine([take("l1", 0)])).toEqual(["", "", ""]);
    expect(mine([take("l1", 0), take("l2", 1)])).toEqual(["https://x/0", "https://x/1", ""]);
  });
  it("does not lose a line he reads while the one before is being heard", async () => {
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
