// Two YouTube channels, one video each (2026-12-29, the author: "never posting
// duplicates to either of the channels. However, we can post the short versions
// and the long versions").

import { describe, expect, it } from "vitest";
import type { Shot } from "../src/clips/montage-make";
import { pickTurns } from "../src/clips/short-version";
import { type YtRow, split } from "../src/clips/yt-plan";

const row = (id: string, o: Partial<YtRow> = {}): YtRow =>
  ({
    id,
    day: "2026-12-28",
    kind: "clip",
    lead: 0,
    headline: "Macklem on rates",
    story: null,
    quality: 6,
    score: 6,
    source_id: `src:${id}`,
    start_s: 0,
    end_s: 60,
    segments: null,
    vertical_key: "v",
    vertical_s: null,
    clip_start: 0,
    clip_end: 60,
    cut_at: null,
    turns: null,
    buffer_sent: null,
    youtube_manual_at: null,
    ...o,
  }) as YtRow;
const on = (service: string, short: boolean) =>
  JSON.stringify([{ service, short, at: "2026-12-28T12:00:00Z" }]);
const long = { clip_end: 260, end_s: 260 };
const run = (waiting: YtRow[], sent: YtRow[] = [], o: object = {}) => {
  const s = split(waiting, sent, {
    names: ["Carney"],
    mins: { 1: 7, 2: 5 },
    shortOf: new Map(),
    off: [],
    now: Date.parse("2026-12-29T12:00:00Z"),
    today: "2026-12-29",
    yesterday: "2026-12-28",
    ...o,
  });
  return { first: s[1].map((c) => c.id), second: s[2].map((c) => c.id), s };
};

describe("which channel", () => {
  it("the strongest go to the first and the rest to the second", () => {
    const r = run([
      row("carney", { headline: "Carney on Cuba", quality: 7, score: 7 }),
      row("weak", { headline: "Carney on parking", quality: 5, score: 6 }),
      row("macklem", { quality: 7, score: 7 }),
      row("cuba", { headline: "Cuba denies talks", quality: 7, score: 9 }),
      row("olszewski", { headline: "Olszewski on a cyberattack", quality: 6, score: 8 }),
      row("poor", { quality: 4, score: 4 }),
      // A graded film still goes ahead of a clip graded higher (2026-12-30).
      row("made", { kind: "montage", quality: 7, score: 7, ...long }),
    ]);
    expect(r.first).toEqual(["made", "cuba", "carney"]);
    expect(r.second).toEqual(["olszewski", "macklem", "weak"]);
  });

  it("gives everything to the other while one is off", () => {
    const r = run([row("carney", { headline: "Carney", quality: 8, score: 8 })], [], { off: [1] });
    expect(r).toMatchObject({ first: [], second: ["carney"] });
  });
});

describe("no duplicates", () => {
  const same = { source_id: "one" };
  it("a second edit of a film that is up stays off, and its Short goes where that film is", () => {
    const film = (id: string, used: YtRow["used"], o: Partial<YtRow> = {}) =>
      row(id, {
        kind: "montage",
        quality: null,
        score: null,
        ...long,
        ...(used ? { used } : {}),
        ...o,
      });
    const a = [
      { source: "x", from: 0, to: 60 },
      { source: "y", from: 0, to: 40 },
    ];
    const up = film("first", a, { buffer_sent: on("youtube", false) });
    const edit = film("edit", [...a.slice(0, 1), { source: "z", from: 0, to: 30 }]);
    const part = row("part", { kind: "montage", quality: null, score: null });
    const other = film("other", [{ source: "x", from: 50, to: 150 }]);
    const o = { shortOf: new Map([["part", "edit"]]) };
    const r = run([part, edit, other], [up], o);
    expect([...r.first].sort()).toEqual(["other", "part"]);
    expect(r.second).toEqual([]);
    const held = new Map<string, string>();
    run([edit], [up], { held });
    expect([...held]).toEqual([["edit", "first"]]);
    // With nothing up yet, one of the two edits goes, and no Short before it.
    expect(run([part, edit, film("first", a)], [], o).first).toEqual(["edit"]);
    // A clip the film uses is still posted.
    const clip = row("clip", { source_id: "x", end_s: 60, score: 6 });
    expect(run([clip], [up]).second).toEqual(["clip"]);
  });
  it("the same moment never goes up twice in one form, on either channel", () => {
    const up = row("up", { ...same, buffer_sent: on("youtube2", true) });
    const r = run([row("again", { ...same, headline: "Carney", quality: 8, score: 8 })], [up]);
    expect(r).toMatchObject({ first: [], second: [] });
    const both = run([row("a", { ...same, score: 7 }), row("b", same)]);
    expect(both.second).toEqual(["a"]);
  });

  it("the full one and a Short of it both go, on one channel", () => {
    const up = row("full", { ...same, ...long, buffer_sent: on("youtube2", false) });
    const r = run([row("cut", { ...same, headline: "Carney", quality: 8, score: 8 })], [up]);
    expect(r).toMatchObject({ first: [], second: ["cut"] });
  });

  it("a Short version waits for the longer one, then follows it", () => {
    const o = { shortOf: new Map([["s", "film"]]) };
    const s = row("s", { kind: "montage", quality: null, score: null });
    const film = row("film", { kind: "montage", quality: null, score: null, ...long });
    expect(run([s, film], [], o)).toMatchObject({ first: ["film"], second: [] });
    const up = { ...film, buffer_sent: on("youtube2", false) };
    const r = run([s], [up], o);
    expect(r).toMatchObject({ first: [], second: ["s"] });
    expect(r.s[2][0]).toMatchObject({ form: "short", of: "film" });
  });
});

describe("the Short of a longer video", () => {
  const shot = (id: string, s: number, name = id, o: Partial<Shot> = {}): Shot => ({
    id,
    kind: "said",
    src: "x",
    from: 0,
    to: s,
    day: "2026-12-28",
    who: [{ t: 0, name, role: "" }],
    caps: [],
    ...o,
  });
  it("keeps the opening, the peak and the end, and stays under its length", () => {
    const all = Array.from({ length: 30 }, (_, i) =>
      shot(`t${i}`, 8, `p${i % 12}`, i === 24 ? { peak: true } : {}),
    );
    const got = pickTurns(all, 150);
    const ids = got.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["t0", "t24", "t29"]));
    expect(got.reduce((n, s) => n + s.to, 0)).toBeLessThanOrEqual(150);
    expect(got.length).toBeGreaterThan(15);
    // In their own order, and everybody is heard once before anybody twice.
    expect(ids).toEqual(all.map((s) => s.id).filter((x) => ids.includes(x)));
    expect(new Set(got.map((s) => s.who[0]?.name)).size).toBe(12);
  });
  it("keeps a date with what it introduces, and a turn that carries on with the one before", () => {
    const date = shot("d", 3, "", { kind: "card", who: [], card: { big: "June", small: "" } });
    const all = [
      shot("a", 60),
      date,
      shot("b", 70),
      shot("c", 30),
      shot("e", 30, "c", { join: true }),
    ];
    const ids = pickTurns(all, 135).map((s) => s.id);
    expect(ids).toEqual(["a", "c", "e"]);
  });
});
