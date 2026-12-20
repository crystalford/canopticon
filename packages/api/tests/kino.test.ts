import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PlannedCut, ScriptLine } from "../src/clips/editor";
import { AGENT_PS1 } from "../src/clips/fetcher-agent";
import { AGENT_VERSION } from "../src/clips/homefetch";
import {
  KINO_SYSTEM,
  SCAN_SYSTEM,
  STRETCH_MAX_S,
  batchesOf,
  isKino,
  listKey,
  parseScan,
  parseVodList,
  shiftCues,
  splitLong,
} from "../src/clips/kino";
import { CLIP_SOURCES } from "../src/clips/source-registry";

const vod = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  url: `https://kick.com/kinocasinogaming/videos/${id}#__youtubedl_smuggle=x`,
  title: "QUARTERING STAFF RISE UP!",
  timestamp: 1787329245,
  duration: 42250,
  availability: "public",
  ...extra,
});

describe("Kino Casino from Kick", () => {
  it("reads yt-dlp's list of a channel's streams", () => {
    const json = JSON.stringify({
      entries: [
        vod("01a0251f-ef48-702d-9289-d66922da0e84"),
        vod("01a02882-5428-7ea1-9237-97f070aab4cc", { is_live: true }),
        vod("01a02882-5428-7ea1-9237-97f070aab4cd", { availability: "subscriber_only" }),
        { id: "not-a-uuid" },
      ],
    });
    const v = parseVodList(json);
    expect(v.map((x) => x.id)).toHaveLength(3);
    expect(v[0]?.url).toBe(
      "https://kick.com/kinocasinogaming/videos/01a0251f-ef48-702d-9289-d66922da0e84",
    );
    expect(v[0]?.seconds).toBe(42250);
    expect(v[1]?.live).toBe(true);
    expect(v[2]?.open).toBe(false);
    expect(parseVodList("<html>blocked</html>")).toEqual([]);
  });

  it("files one list a two-hour slot", () => {
    expect(listKey(new Date("2026-12-20T15:10:00Z"))).toBe(
      "kick-list:kinocasinogaming:2026-12-20T14",
    );
    expect(listKey(new Date("2026-12-20T15:59:00Z"))).toBe(
      listKey(new Date("2026-12-20T14:00:00Z")),
    );
  });

  it("checks the scan's answer", () => {
    const text = `Here: {"segments": [{"first": 10, "last": 40, "what": "dsp", "why": "DSP segment"},
      {"first": 5, "last": 3, "what": "rant"}, {"first": 50, "last": 900, "what": "rant"},
      {"first": 60, "last": 80, "what": "slots"}]}`;
    expect(parseScan(text, 1, 600)).toEqual([
      { first: 10, last: 40, what: "dsp", why: "DSP segment" },
    ]);
    expect(parseScan("no json here", 1, 600)).toEqual([]);
  });

  it("joins what the scan marked into batches for Claude", () => {
    const b = batchesOf(
      [
        { first: 100, last: 150, what: "dsp", why: "" },
        { first: 155, last: 200, what: "rant", why: "" },
        { first: 1000, last: 1100, what: "quartering", why: "" },
      ],
      5000,
      12,
      200,
    );
    // The first two touch once widened, so they are one stretch.
    expect(b[0]?.[0]).toEqual({ first: 88, last: 212, what: ["dsp", "rant"] });
    // The third does not fit beside it in a batch of 300.
    expect(b).toHaveLength(2);
    expect(b[1]?.[0]?.first).toBe(988);
  });

  it("splits a stretch longer than the cutter takes at sentences", () => {
    const lines: ScriptLine[] = Array.from({ length: 100 }, (_, i) => ({
      n: i + 1,
      t0: i * 8,
      t1: i * 8 + 7,
      speaker: null,
      party: null,
      text: `Sentence ${i + 1}.`,
      french: false,
      turn: 0,
    }));
    const it0: PlannedCut = {
      kind: "thread",
      segments: [
        {
          from: 0,
          to: 799,
          first: 1,
          last: 100,
          firstText: "Sentence 1.",
          lastText: "Sentence 100.",
          speaker: null,
          party: null,
        },
      ],
      headline: "PPP on DSP",
      story: "DSP",
      dek: "",
      post: "",
      background: "",
      why: "",
      risk: "",
      related: [],
      text: "",
      seconds: 799,
      lead: false,
      shorts: false,
      score: 8,
      scoreWhy: "",
    } as PlannedCut;
    const out = splitLong(it0, lines);
    expect(out.segments.length).toBeGreaterThan(2);
    for (const g of out.segments) expect(g.to - g.from).toBeLessThanOrEqual(STRETCH_MAX_S);
    // Back to back, nothing lost.
    expect(out.segments[0]?.first).toBe(1);
    expect(out.segments[out.segments.length - 1]?.last).toBe(100);
    for (let i = 1; i < out.segments.length; i++)
      expect(out.segments[i]?.first).toBe((out.segments[i - 1]?.last ?? 0) + 1);
  });

  it("moves a stream's lines into a stretch's own seconds", () => {
    const cues = [
      { t: 100, end: 104, text: "a" },
      { t: 3600, end: 3604, text: "b" },
      { t: 3700, end: 3704, text: "c" },
      { t: 9000, end: 9004, text: "d" },
    ];
    expect(shiftCues(cues, 3590, 3710).map((c) => [c.t, c.text])).toEqual([
      [10, "b"],
      [110, "c"],
    ]);
  });

  it("knows Kino's recordings, and keeps them off the other posting lines", () => {
    expect(isKino("kick:01a0251f-ef48-702d-9289-d66922da0e84")).toBe(true);
    expect(isKino("kicks:abcd")).toBe(true);
    expect(isKino("yt:abc")).toBe(false);
    for (const [file, marker] of [
      ["src/clips/drip.ts", "netLane"],
      ["src/clips/queue.ts", "xLane"],
      ["src/clips/youtube.ts", "secondLane"],
      ["src/clips/substack.ts", "substack"],
    ] as const)
      expect(readFileSync(file, "utf8"), `${file} (${marker})`).toContain(
        "source_id NOT LIKE 'kick%'",
      );
  });

  it("has a source with a room, and rules of its own", () => {
    const k = CLIP_SOURCES.find((s) => s.key === "kino");
    expect(k?.room).toBe("kino");
    expect(k?.downloader).toBe(true);
    expect(SCAN_SYSTEM).toContain("DarkSydePhil");
    expect(KINO_SYSTEM).toContain("harassment");
    expect(KINO_SYSTEM).toContain("plan_cuts");
  });

  it("gives the home downloader the new kinds of work", () => {
    expect(AGENT_VERSION).toBe("6");
    for (const m of ["'list'", "'audio'", "'section'", "--flat-playlist", "--download-sections"])
      expect(AGENT_PS1).toContain(m);
    // No template interpolation leaked into the PowerShell.
    expect(AGENT_PS1).not.toContain("${");
  });
  it("a hold stops new streams but lets the ones under way finish", async () => {
    const src = (await import("node:fs")).readFileSync("src/clips/kino.ts", "utf8");
    expect(src).toContain("!waiting?.n && !held");
    expect(src).toContain("inPipe?.n || held ? 0 : AUDIO_PER_CHECK");
  });
});
