// The UN moves a meeting hours after it ends (2026-12-29): everything kept from
// it goes along, and the interpreter's English is asked for, not the room's.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { expect, it } from "vitest";
import { sqliteD1 } from "../scripts/records/sqlite-d1.mts";
import type { Cue } from "../src/clips/parlvu";
import { partsOf } from "../src/clips/un";
import { followMeeting, movedBy } from "../src/clips/un-moved";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: new (path: string) => Sqlite;
};
const BY = -1156.76;
const audio = (lang: string, v: number, id: string) =>
  `#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",LANGUAGE="${lang}",URI="https://cfvod.kaltura.com/x/entryId/1_rec/v/${v}/ev/16/flavorId/${id}/name/a.mp4/index.m3u8"`;
const video = (w: number, id: string) =>
  `#EXT-X-STREAM-INF:BANDWIDTH=1,RESOLUTION=${w}x480,AUDIO="audio"\nhttps://cfvod.kaltura.com/x/entryId/1_rec/v/11/ev/16/flavorId/${id}/name/a.mp4/index.m3u8`;
const MASTER = [
  "#EXTM3U",
  audio("en", 11, "1_room"),
  audio("en", 21, "1_voice"),
  audio("ru", 21, "1_ru"),
  video(854, "1_small"),
  video(1280, "1_big"),
].join("\n");
const cues = (by = 0): Cue[] =>
  Array.from({ length: 60 }, (_, i) => ({
    t: 1200 + i * 60 + by,
    end: 1205 + i * 60 + by,
    text: `Line number ${i} of what the council heard`,
  }));
const stamp = (t: number) => {
  const p = (n: number, k = 2) => String(Math.floor(n)).padStart(k, "0");
  return `${p(t / 3600)}:${p((t / 60) % 60)}:${p(t % 60)}.${p(Math.round((t % 1) * 1000), 3)}`;
};

it("takes the interpreter's English and the larger picture", () => {
  expect(partsOf(MASTER)).toEqual(["1_big", "1_voice"]);
  const one = MASTER.split("\n").filter((l) => !l.includes("1_room"));
  expect(partsOf(one.join("\n"))).toEqual(["1_big", "1_voice"]);
  expect(partsOf("#EXTM3U")).toBeNull();
});

it("reads how far it moved from what was said, or says nothing", () => {
  expect(movedBy(cues(), cues(BY))).toBeCloseTo(BY, 2);
  expect(movedBy(cues(), cues())).toBe(0);
  expect(movedBy(cues(), cues().slice(0, 4))).toBeNull();
  const torn = cues().map((c, i) => ({ ...c, t: c.t + (i % 2 ? 40 : 0) }));
  expect(movedBy(cues(), torn)).toBeNull();
});

it("moves its lines, its clips and its turns, once", async () => {
  const db = new DatabaseSync(":memory:");
  const dir = "../../supabase/migrations";
  for (const f of readdirSync(dir)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort())
    db.exec(readFileSync(`${dir}/${f}`, "utf8"));
  const files = new Map<string, string>([["k", JSON.stringify(cues())]]);
  const env = {
    DB: sqliteD1(db),
    FILES: {
      get: async (k: string) =>
        files.has(k) ? { text: async () => files.get(k), json: async () => ({}) } : null,
      put: async (k: string, v: string) => void files.set(k, v),
    },
  } as never;
  const seg = JSON.stringify([
    { from: 1300, to: 1310, source: "un:1_live" },
    { from: 5, to: 9, source: "yt:x" },
  ]);
  const turn = (src: string, from: number, over?: object[]) => ({
    id: `s${from}0000`,
    kind: "turn",
    shot: {
      ...{ id: `s${from}0000`, kind: "said", src, from, to: from + 5, day: "2026-12-29" },
      ...{ who: [], caps: [{ t: 0, text: "x" }], ended: true, tail: ["x"] },
      ...(over ? { over } : {}),
    },
  });
  const plan = JSON.stringify({
    title: "t",
    story: "",
    parts: [
      turn("un:1_live", 1400),
      turn("yt:x", 1500, [{ t: 0, s: 2, src: "un:1_live", from: 1600 }]),
    ],
  });
  db.exec(`INSERT INTO clip_sources (id, source, title, day, status, media_url, cues_key)
    VALUES ('un:1_live', 'un', 'Cuba', '2026-12-29', 'read', 'https://old', 'k')`);
  const add = db.prepare(
    "INSERT INTO clip_moments (id, source_id, day, start_s, end_s, text, score, clip_start, clip_end, segments) VALUES (?, ?, '2026-12-29', ?, ?, 'x', 1, ?, ?, ?)",
  );
  add.run("a", "un:1_live", 1300, 1320, 1301, 1319, null);
  add.run("b", "yt:x", 5, 9, 5, 9, seg);
  db.prepare(
    "INSERT INTO clip_commentaries (id, clip_id, token, kind, plan) VALUES ('v', '', 't', 'stack', ?)",
  ).run(plan);

  const vtt = `WEBVTT\n\n${cues(BY)
    .map((c) => `${stamp(c.t)} --> ${stamp(c.end)}\n${c.text}`)
    .join("\n\n")}`;
  const f = (async (u: string) => {
    const s = String(u);
    const json = (x: unknown) => new Response(JSON.stringify(x));
    if (s.includes("startWidgetSession")) return json({ ks: "k" });
    if (s.includes("baseentry")) return json({ type: 7, recordedEntryId: "1_rec", name: "Cuba" });
    if (s.includes("action/list")) return json({ objects: [{ id: "c", languageCode: "en" }] });
    if (s.includes("action/getUrl")) return json("https://vtt");
    if (s === "https://vtt") return new Response(vtt);
    return new Response(MASTER);
  }) as never;

  const got = await followMeeting(env, "un:1_live", f);
  expect(got?.line).toContain("19 min 17 s");
  const row = (id: string) =>
    db.prepare("SELECT clip_start, start_s, segments FROM clip_moments WHERE id = ?").get(id) as {
      clip_start: number;
      start_s: number;
      segments: string;
    };
  expect(row("a").clip_start).toBeCloseTo(1301 + BY, 1);
  expect(row("b").clip_start).toBe(5);
  const segs = JSON.parse(row("b").segments);
  expect(segs[0].from).toBeCloseTo(1300 + BY, 1);
  expect(segs[1].from).toBe(5);
  const made = JSON.parse(
    (db.prepare("SELECT plan FROM clip_commentaries").get() as { plan: string }).plan,
  );
  expect(made.parts[0].shot.from).toBeCloseTo(1400 + BY, 1);
  expect(made.parts[0].shot.ended).toBeUndefined();
  expect(made.parts[1].shot.from).toBe(1500);
  expect(made.parts[1].shot.over[0].from).toBeCloseTo(1600 + BY, 1);
  const src = db.prepare("SELECT media_url FROM clip_sources").get() as { media_url: string };
  expect(src.media_url).toContain("/flavorIds/1_big,1_voice/");
  // Its lines are filed where they always are, and the second look finds nothing.
  const filed = files.get("clips/cues/un-1_live.json") as string;
  expect(JSON.parse(filed)[0].t).toBeCloseTo(1200 + BY, 1);
  files.set("k", filed);
  expect(await followMeeting(env, "un:1_live", f)).toBeNull();
  expect(row("a").clip_start).toBeCloseTo(1301 + BY, 1);
});
