// A video put together from parts (src/clips/stack.ts) and the private address
// Claude edits it through (stack-mcp.ts).

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Word } from "../src/clips/align";
import { beginUpload, commentaryById, putPart } from "../src/clips/commentary";
import {
  type StackPlan,
  changeParts,
  findParts,
  finishStackFile,
  fromWatching,
  newStack,
  planOf,
  recordingAt,
  removeStack,
  renderParts,
  saveStack,
  setTake,
  stackById,
  stackTakes,
  startFromStory,
  toRecord,
  underShots,
  undoStack,
} from "../src/clips/stack";
import {
  DESK_TOOLS,
  deskAddress,
  deskAnswer,
  deskAuthed,
  dropDeskToken,
  newDeskToken,
} from "../src/clips/stack-mcp";
import { video } from "../src/clips/watch";
import type { Env } from "../src/env";
import { renderRecord, renderVideo } from "../src/site/pages/video-make";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};
const DIR = new URL("../../../supabase/migrations/", import.meta.url).pathname;
const A = "a".repeat(16);
const B = "b".repeat(16);
const C = "c".repeat(16);

let env: Env;
beforeEach(() => {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(DIR + f, "utf8"));
  db.exec(
    "INSERT INTO clip_sources (id, day, title, source) VALUES ('s1', '2026-12-15', 'News', 'ctv')",
  );
  for (const [id, headline, start, score] of [
    [A, "Carney on attacks rising tenfold", 100, 8],
    [B, "Macklem on payments going down", 400, 7],
    [C, "Carney asked about the advice", 900, 6],
  ] as const)
    db.prepare(
      `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, reasons, related, around, status, public, clip_key, clip_start, clip_end, headline, story, post_score, burn_cues, vertical_key)
       VALUES (?, 's1', '2026-12-15', ?, ?, ?, 1, '[]', '[]', '[]', 'cut', 1, ?, ?, ?, ?, 'Cyberattacks', ?, ?, ?)`,
    ).run(
      id,
      start,
      start + 30,
      `${headline} words`,
      `clips/${id}.mp4`,
      start,
      start + 30,
      headline,
      score,
      JSON.stringify([{ t0: 1, t1: 6, text: "Attacks have gone up tenfold." }]),
      id === B ? null : `clips/${id}-v.mp4`,
    );
  const files = new Map<string, string>();
  env = {
    DB: sqliteD1(db),
    SESSION_SECRET: "x".repeat(40),
    FILES: {
      get: async (k: string) => (files.has(k) ? { text: async () => files.get(k) } : null),
      put: async (k: string, v: string) => void files.set(k, String(v)),
      list: async () => ({ objects: [] }),
      delete: async () => {},
      createMultipartUpload: async () => ({ uploadId: "u1" }),
      resumeMultipartUpload: () => ({
        uploadPart: async (n: number) => ({ partNumber: n, etag: `e${n}` }),
        complete: async () => {},
      }),
    },
  } as unknown as Env;
});

const said = (text: string, t0: number): Word[] =>
  text.split(" ").map((word, i) => ({ word, start: t0 + i * 0.4, end: t0 + i * 0.4 + 0.3 }));

describe("a video from parts", () => {
  it("starts from a story: its clips in order, a place for him after each", async () => {
    const { id } = await startFromStory(env, "Cyberattacks");
    const plan = planOf((await stackById(env, id)) as never);
    expect(plan.parts.map((p) => (p.kind === "clip" ? p.clip : "you"))).toEqual([
      A,
      "you",
      B,
      "you",
      C,
      "you",
    ]);
    expect(plan.parts[0]).toMatchObject({ from: 0, to: 30 });
  });

  it("checks the parts sent, and keeps recordings when they change", async () => {
    const { id, wrong } = await newStack(env, {
      title: "Warnings",
      parts: [
        { kind: "clip", clip: A, from: 2, to: 99 },
        { kind: "clip", clip: "f".repeat(16) },
        { kind: "you", say: "Tenfold is his number.", look: "sideways" },
      ],
    });
    expect(wrong).toEqual(["Part 2: no such clip."]);
    const plan = planOf((await stackById(env, id)) as never);
    expect(plan.parts).toMatchObject([{ from: 2, to: 30 }, { look: "pause" }]);

    // A recording goes up in parts and joins the video; a second one adds to it.
    for (const mime of ["video/mp4", "audio/x-m4a"]) {
      expect((await beginUpload(env, id, mime)).ok).toBe(true);
      await putPart(env, id, 1, new ArrayBuffer(8));
      expect((await finishStackFile(env, id, 42)).ok).toBe(true);
    }
    const r = await commentaryById(env, id);
    expect(planOf(r as never).recs.map((x) => x.mime)).toEqual(["video/mp4", "audio/x-m4a"]);
    expect(planOf(r as never).parts).toHaveLength(2);
    expect((await recordingAt(env, r?.token ?? "", 1))?.mime).toBe("audio/x-m4a");
    expect(await recordingAt(env, r?.token ?? "", 2)).toBeNull();
    await saveStack(env, id, { parts: [] });
    expect(planOf((await stackById(env, id)) as never).recs).toHaveLength(2);
  });

  it("is deleted with its recordings, and what was made from it unless that is out", async () => {
    for (const out of [0, 1]) {
      const { id } = await newStack(env, { title: "T", parts: [{ kind: "clip", clip: A }] });
      const made = String(out).repeat(16);
      await env.DB.prepare(
        "INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, reasons, related, around, status, public, kind) VALUES (?, 's1', '2026-12-15', 0, 0, 't', 0, '[]', '[]', '[]', 'cut', ?, 'essay')",
      )
        .bind(made, out)
        .run();
      await env.DB.prepare("UPDATE clip_commentaries SET out_id = ?, status = 'done' WHERE id = ?")
        .bind(made, id)
        .run();
      expect((await removeStack(env, id)).ok).toBe(true);
      expect(await stackById(env, id)).toBeNull();
      const left = await env.DB.prepare("SELECT id FROM clip_moments WHERE id = ?")
        .bind(made)
        .all();
      expect(left.results).toHaveLength(out);
    }
    // The clips it used are still there.
    const all = await env.DB.prepare("SELECT id FROM clip_moments WHERE id = ?").bind(A).all();
    expect(all.results).toHaveLength(1);
  });

  it("moves, adds, saves and removes one part", () => {
    const parts: StackPlan["parts"] = [
      { id: "p1", kind: "clip", clip: A, from: 0, to: 10 },
      { id: "p2", kind: "you", say: "One.", look: "pause" },
    ];
    expect(changeParts(parts, "down", "p1").map((p) => p.id)).toEqual(["p2", "p1"]);
    expect(changeParts(parts, "up", "p1").map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(changeParts(parts, "add-you", "p1").map((p) => p.kind)).toEqual(["clip", "you", "you"]);
    expect(changeParts(parts, "save", "p2", { say: "", look: "over" })[1]).toMatchObject({
      say: "",
      look: "over",
    });
    expect(changeParts(parts, "remove", "p2")).toHaveLength(1);
  });

  it("undoes the last change, keeping what he has typed since", async () => {
    const { id } = await newStack(env, {
      title: "T",
      parts: [
        { kind: "clip", clip: A },
        { kind: "you", say: "One." },
      ],
    });
    const parts = async () => planOf((await stackById(env, id)) as never).parts;
    const [clip, you] = await parts();
    await saveStack(env, id, { parts: [you, clip] });
    await saveStack(env, id, { parts: [Object.assign({}, you, { say: "Two." }), clip] });
    await saveStack(env, id, { parts: [Object.assign({}, you, { say: "Two." })] });
    expect(await undoStack(env, id)).toBe(true);
    expect((await parts()).map((p) => p.kind)).toEqual(["you", "clip"]);
    expect(await undoStack(env, id)).toBe(true);
    expect(await parts()).toMatchObject([{ kind: "clip" }, { say: "Two." }]);
    expect(await undoStack(env, id)).toBe(false);
    expect(await toRecord(env)).toMatchObject([{ id, left: 1 }]);
  });

  it("recorded as he watched: the clip cut where he stopped it, his camera beside it", () => {
    const parts: StackPlan["parts"] = [
      { id: "p1", kind: "clip", clip: A, from: 0, to: 20 },
      { id: "p2", kind: "you", say: "Planned.", look: "full" },
      { id: "p3", kind: "clip", clip: B, from: 0, to: 10 },
      { id: "p4", kind: "you", say: "Never reached.", look: "pause" },
    ];
    const got = fromWatching(
      parts,
      [
        { kind: "clip", part: "p1", from: 0, to: 6, t: 1 },
        // A stall of a moment is one stretch.
        { kind: "clip", part: "p1", from: 6, to: 8, t: 7.2 },
        { kind: "you", part: null, from: 9.5, to: 14 },
        { kind: "clip", part: "p1", from: 8, to: 20, t: 14.2 },
        { kind: "you", part: "p2", from: 27, to: 33 },
        { kind: "clip", part: "p3", from: 0, to: 4, t: 33.5 },
      ],
      2,
    );
    expect(
      got.parts.map((p) =>
        p.kind === "clip"
          ? [p.clip[0], p.from, p.to, p.cam?.from]
          : p.kind === "you"
            ? p.say
            : p.id,
      ),
    ).toEqual([
      ["a", 0, 8, 1],
      "",
      ["a", 8, 20, 14.2],
      "Planned.",
      ["b", 0, 4, 33.5],
      ["b", 4, 10, undefined],
      "Never reached.",
    ]);
    expect(got.takes.map((t) => [t.rec, t.from, t.to])).toEqual([
      [2, 9.5, 14],
      [2, 27, 33],
    ]);
    expect(got.takes[1]?.part).toBe("p2");
    const out = renderParts({ title: "", story: "", recs: [], parts: got.parts }, got.takes, {
      ...o,
      words: () => said("Hold on a second there.", 10),
    });
    expect(out[0]).toMatchObject({ above: true, cam: { url: "rec2", from: 1 } });
    expect(out[1]).toMatchObject({ kind: "me", was_above: true });
  });

  it("keeps where he says a part starts, and what he types while it is being heard", async () => {
    const { id } = await newStack(env, {
      title: "T",
      parts: [
        { kind: "clip", clip: A },
        { kind: "you", say: "Tenfold is his number and nobody else's." },
      ],
    });
    await beginUpload(env, id, "video/mp4");
    await putPart(env, id, 1, new ArrayBuffer(8));
    await finishStackFile(env, id, 30);
    const r = (await stackById(env, id)) as never;
    const plan = planOf(r);
    // As if heard already.
    await env.FILES.put(
      `commentary/${id}/heard-0.json`,
      JSON.stringify(said("Tenfold is his number and nobody else's.", 4)),
    );
    Object.assign(plan.recs[0] ?? {}, { heard: true });
    await env.DB.prepare("UPDATE clip_commentaries SET plan = ? WHERE id = ?")
      .bind(JSON.stringify(plan), id)
      .run();
    const first = (await stackById(env, id)) as never;
    await saveStack(env, id, { title: "Typed since" });
    expect((await findParts(env, first, fetch)).takes[0]?.from).toBe(4);
    expect(planOf((await stackById(env, id)) as never).title).toBe("Typed since");
    const part = plan.parts[1]?.id ?? "";
    expect(await setTake(env, id, part, 5, 6)).toBe(true);
    expect(await setTake(env, id, part, 6, 5)).toBe(false);
    const again = (await stackById(env, id)) as never;
    expect((await findParts(env, again, fetch, true)).takes[0]).toMatchObject({ from: 5, to: 6 });
    expect(stackTakes((await stackById(env, id)) as never)).toHaveLength(1);
  });

  const plan: StackPlan = {
    title: "T",
    story: "Cyberattacks",
    recs: [],
    parts: [
      { id: "p1", kind: "clip", clip: A, from: 0, to: 12 },
      { id: "p2", kind: "you", say: "One.", look: "pause" },
      { id: "p3", kind: "clip", clip: B, from: 3, to: 9 },
      { id: "p4", kind: "you", say: "Two.", look: "over" },
      { id: "p5", kind: "you", say: "Not said yet.", look: "pause" },
    ],
  };
  const words = [...said("Tenfold is his number.", 2), ...said("Small bills they say.", 10)];
  const takes = [
    { part: "p2", rec: 0, from: 2, to: 3.5 },
    { part: "p4", rec: 0, from: 10, to: 11.5 },
  ];
  const o = {
    tall: true,
    clipUrl: (id: string, tall: boolean) => `${id[0]}${tall ? "-v" : ""}`,
    recUrl: (n: number) => `rec${n}`,
    voiceOnly: () => false,
    words: () => words,
    pool: [{ clip: C, media: "m3", start: 900, seconds: 30 }],
  };

  it("stops the clip where he answers it, and runs other footage under his voice", () => {
    const out = renderParts(plan, takes, o);
    expect(out.map((p) => p.kind)).toEqual(["clip", "me", "clip", "over"]);
    expect(out[0]?.url).toBe("a-v");
    expect(out[1]).toMatchObject({ url: "rec0", still: { url: "a", at: 11.92 } });
    expect(out[1]?.audio_only).toBeUndefined();
    expect(out[1]?.cues?.[0]?.text).toBe("Tenfold is his number.");
    expect(out[3]).toMatchObject({ url: "m3", voice: { url: "rec0", from: 9.8 } });
  });

  it("takes the stopped picture clean, out of the clip's tall version", () => {
    const out = renderParts(plan, takes, { ...o, tall: false, clean: () => true });
    expect(out[0]?.url).toBe("a");
    expect(out[1]?.still).toEqual({ url: "a-v", at: 11.92, from_tall: true });
  });

  it("with only his voice, shows the stopped clip or other footage, never an empty frame", () => {
    const out = renderParts(plan, takes, { ...o, voiceOnly: () => true, pool: [] });
    expect(out.filter((p) => p.kind === "me").every((p) => p.audio_only && p.still)).toBe(true);
  });

  it("moves through the footage, about five seconds a picture", () => {
    const pool = [
      { clip: A, media: "m1", start: 100, seconds: 30 },
      { clip: B, media: "m2", start: 400, seconds: 30 },
    ];
    const shots = underShots(15, pool);
    expect(shots.map((s) => s.media)).toEqual(["m1", "m2", "m1"]);
    expect(shots[2]?.from).toBeGreaterThan((shots[0]?.from ?? 0) + 5);
    // Our own tall cut, when its recording is gone.
    expect(underShots(4, [{ clip: A, media: "a", start: 0, seconds: 30, ours: true }])).toEqual([
      { media: "a", from: 3, seconds: 4, ours: true },
    ]);
    expect(underShots(4, pool, [{ clip: B, at: 12 }])).toEqual([
      { media: "m2", from: 412, seconds: 4 },
    ]);
  });

  it("shows him the order, and everything he says on one page to hold", async () => {
    const { id } = await newStack(env, {
      title: "Warnings",
      parts: [
        { kind: "clip", clip: A },
        { kind: "you", say: "Tenfold is his number." },
        { kind: "clip", clip: B },
        { kind: "you", say: "" },
      ],
    });
    const r = (await stackById(env, id)) as never;
    const { clipsIn } = await import("../src/clips/stack");
    const clips = await clipsIn(env, planOf(r));
    const html = renderVideo({
      r,
      clips,
      more: [],
      q: "",
      facts: new Map(),
      heard: new Map(),
      flash: {},
    });
    // The whole script on the page: the clip's words, and his lines to change.
    expect(html).toContain("Attacks have gone up tenfold.</blockquote>");
    expect(html).toContain("Tenfold is his number.</textarea>");
    expect(html).toContain("0 of 2 recorded");
    expect(html).toContain("1 line still empty");
    const rec = renderRecord({ r, clips });
    expect(rec).toContain("2 parts to record");
    expect(rec).toContain("Tenfold is his number.");
    expect(rec).toContain("Just talk.");
    expect(rec).toContain("Attacks have gone up tenfold.");
  });
});

describe("the video maker restarting", () => {
  it("is waited for, a minute or two, before anything fails", async () => {
    vi.useFakeTimers();
    try {
      let asked = 0;
      const e = {
        ...env,
        VIDEO_INTERNAL_TOKEN: "t",
        VIDEO: {
          fetch: async () => {
            asked += 1;
            return new Response("", { status: asked < 4 ? 503 : 200 });
          },
        },
      } as unknown as Env;
      const got = video(e, "/clip/commentary", {});
      await vi.advanceTimersByTimeAsync(60_000);
      expect((await got).status).toBe(200);
      expect(asked).toBe(4);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("the private address for Claude", () => {
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const r = (await deskAnswer(env, {
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    })) as { result: { content: Array<{ text: string }>; isError?: boolean } };
    return r.result.content[0]?.text ?? "";
  };

  it("answers only to its own key, and to nothing once turned off", async () => {
    expect(await deskAuthed(env, "a".repeat(64))).toBe(false);
    const t = await newDeskToken(env);
    expect(t).toMatch(/^[a-f0-9]{64}$/);
    expect(await deskAuthed(env, t)).toBe(true);
    expect(await deskAuthed(env, `${t.slice(0, 63)}${t.endsWith("0") ? "1" : "0"}`)).toBe(false);
    expect(await deskAddress(env)).toContain(t);
    await dropDeskToken(env);
    expect(await deskAuthed(env, t)).toBe(false);
  });

  it("edits videos and has no tool that posts, publishes or deletes", async () => {
    expect(DESK_TOOLS.map((t) => t.name)).toEqual([
      "list_videos",
      "find_clips",
      "find_words",
      "read_clip",
      "read_video",
      "start_video",
      "change_video",
      "answer_lines",
      "make_short",
      "make_video",
    ]);
    expect(await call("find_clips", { query: "payments" })).toContain(B);
    expect(await call("read_clip", { clip: A })).toContain("1.0  Attacks have gone up tenfold.");
    const made = await call("start_video", {
      title: "Warnings",
      parts: [
        { kind: "clip", clip: A, to: 10 },
        { kind: "you", say: "One." },
      ],
    });
    const id = /Video ([a-f0-9]{16})/.exec(made)?.[1] ?? "";
    const part = /CHRIS \(part ([a-z0-9]+),/.exec(made)?.[1] ?? "";
    const changed = await call("change_video", {
      video: id,
      parts: [
        { kind: "you", id: part, say: "Two.", look: "full" },
        { kind: "clip", clip: A },
      ],
    });
    expect(changed).toContain(`1. CHRIS (part ${part}, look full): Two.`);
    expect(await call("make_video", { video: id })).toContain("stays private");
  });
});
