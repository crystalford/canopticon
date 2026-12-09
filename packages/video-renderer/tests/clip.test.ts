import { describe, expect, it } from "vitest";
import {
  assDrawing,
  assTime,
  buildAss,
  buildVerticalAss,
  ffmpegArgs,
  markEvents,
  multiArgs,
  tidyCues,
  validClip,
  validMulti,
} from "../src/clip/cut";

describe("the clip cutter", () => {
  it("checks what it is asked to cut", () => {
    expect(validClip({ url: "http://x", start_s: 1, duration_s: 10 })).toMatch(/https/);
    expect(validClip({ url: "https://x/a.m3u8", start_s: 1, duration_s: 200 })).toMatch(/duration/);
    const ok = validClip({
      url: "https://x/a.m3u8",
      start_s: 1,
      duration_s: 20,
      cues: [{ t0: 0, t1: 30, text: "a" }],
    });
    expect(typeof ok).toBe("object");
    if (typeof ok === "object") expect(ok.cues?.[0]?.t1).toBe(20);
  });
  it("writes captions as ASS, in the font the image has", () => {
    expect(assTime(3723.456)).toBe("1:02:03.46");
    const ass = buildAss([{ t0: 0, t1: 2, text: "Hello {there}" }]);
    expect(ass).toContain("Style: Cap,Inter,");
    expect(ass).toContain("Dialogue: 0,0:00:00.00,0:00:02.00,Cap,,0,0,0,,Hello there");
  });
  it("re-encodes to 720p H.264 and AAC with the captions burned in", () => {
    const a = ffmpegArgs({ url: "https://x", start_s: 5, duration_s: 20 }, "/o.mp4", "/c.ass");
    expect(a.join(" ")).toContain("scale=-2:720,setsar=1,subtitles=/c.ass");
    expect(a).toContain("libx264");
  });
  it("cuts a vertical version: the video across the middle on a blurred copy, headline and mark above, captions below", () => {
    const v = validClip({
      url: "https://x/a.m3u8",
      start_s: 1,
      duration_s: 20,
      layout: "vertical",
      title: "Joly on Stellantis",
    });
    expect(typeof v).toBe("object");
    if (typeof v !== "object") return;
    expect(v.layout).toBe("vertical");
    const a = ffmpegArgs(v, "/o.mp4", "/c.ass").join(" ");
    expect(a).toContain("crop=1080:1920,boxblur");
    expect(a).toContain("overlay=0:600,subtitles=/c.ass");
    expect(a).toContain("-map [v]");
    const ass = buildVerticalAss([{ t0: 0, t1: 2, text: "Hello" }], "Joly on Stellantis", 20);
    expect(ass).toContain("PlayResY: 1920");
    expect(ass).toContain(",Head,,0,0,0,,Joly on Stellantis");
    expect(ass).toContain(",Cap,,0,0,0,,Hello");
    expect(ass).toContain("canopticon");
    expect(validClip({ url: "https://x/a.m3u8", start_s: 1, duration_s: 20 })).toMatchObject({
      layout: "wide",
    });
  });
  it("joins several stretches of one recording into one video", () => {
    expect(validMulti({ url: "https://x", segments: [] })).toMatch(/segments/);
    expect(
      validMulti({
        url: "https://x",
        segments: [
          { start_s: 0, duration_s: 600 },
          { start_s: 700, duration_s: 400 },
        ],
      }),
    ).toMatch(/300|900/);
    const m = validMulti({
      url: "https://x/a.m3u8",
      segments: [
        { start_s: 10, duration_s: 60 },
        { start_s: 200, duration_s: 45 },
      ],
      cues: [{ t0: 61, t1: 64, text: "b" }],
    });
    expect(typeof m).toBe("object");
    if (typeof m !== "object") return;
    const a = multiArgs(m, "/o.mp4", "/c.ass").join(" ");
    expect(a).toContain(
      "-ss 10.00 -t 60.00 -i https://x/a.m3u8 -ss 200.00 -t 45.00 -i https://x/a.m3u8",
    );
    expect(a).toContain("[v0][a0][v1][a1]concat=n=2:v=1:a=1[cv][ca]");
    expect(a).toContain("[cv]null,subtitles=/c.ass[v]");
  });
  it("joins stretches of different recordings, each fitted to 1280×720", () => {
    expect(
      validMulti({ url: "https://x", segments: [{ start_s: 0, duration_s: 9, url: "http://y" }] }),
    ).toMatch(/https/);
    const m = validMulti({
      url: "https://house/a.m3u8",
      segments: [
        { start_s: 10, duration_s: 30 },
        { start_s: 50, duration_s: 20, url: "https://senate/b.m3u8" },
      ],
    });
    if (typeof m !== "object") throw new Error(m);
    const a = multiArgs(m, "/o.mp4", null).join(" ");
    expect(a).toContain("-i https://house/a.m3u8 -ss 50.00 -t 20.00 -i https://senate/b.m3u8");
    expect(a).toContain("scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720");
  });
  it("tidies caption lines: no label, no leading comma, no line over the next", () => {
    const t = tidyCues([
      { t0: 0, t1: 5, text: ">> Hon. Pierre Poilievre: , and that's the problem ." },
      { t0: 3, t1: 8, text: "She failed." },
      { t0: 9, t1: 10, text: " , " },
    ]);
    expect(t.map((c) => c.text)).toEqual(["and that's the problem.", "She failed."]);
    expect(t[0]?.t1).toBeLessThan(3);
  });
  it("draws the mark and the source on the wide clip", () => {
    const ass = buildAss([{ t0: 0, t1: 2, text: "Hello" }], {
      duration: 20,
      source: "House of Commons",
    });
    expect(ass).toContain("canopticon");
    expect(ass).toContain("Source: House of Commons");
  });
  it("draws the mark from its outlines in white, with no outline", () => {
    expect(assDrawing("M0 0Q3 0 3 3L0 3Z", 2)).toBe("m 0 0 b 4 0 6 2 6 6 l 0 6 l 0 0");
    const ev = markEvents(1240, 30, 32, 0, 5, "Brand", "right").join("\n");
    expect(ev).toContain("\\bord0");
    expect(ev).toContain("\\p1}m 0 0 l 0 0 m ");
    expect(ev).not.toContain("Inter Black");
    expect(ev).toContain("}canopticon");
  });
});

describe("receipt cards", () => {
  it("holds the last frame for the cards and the end card, and draws each card in turn", async () => {
    const { buildAss, heldFor, multiArgs, validMulti } = await import("../src/clip/cut");
    const req = validMulti({
      url: "https://x/a.m3u8",
      segments: [{ start_s: 10, duration_s: 20 }],
      cues: [],
      layout: "wide",
      end_card: true,
      cards: [{ kicker: "The record", quote: "Up to $529 million.", who: "ISED", seconds: 5 }],
    });
    if (typeof req === "string") throw new Error(req);
    expect(heldFor(req)).toBe(7.5);
    expect(multiArgs(req, "o.mp4", "c.ass").join(" ")).toContain("stop_duration=7.5");
    const ass = buildAss([], { duration: 20, endCard: true, cards: req.cards ?? [] });
    expect(ass).toContain("Up to $529 million.");
    // The card from 20 s, the end card after it.
    expect(ass).toMatch(/Dialogue: 5,0:00:20\.00,0:00:25\.00,Card/);
    expect(ass).toMatch(/Dialogue: 5,0:00:25\.00,.*canopticon\.com/);
    expect(validMulti({ ...req, cards: [{ quote: "x", who: "y", seconds: 1 }] })).toMatch(
      /3 to 12/,
    );
  });
});

describe("graphics while someone speaks", () => {
  it("draws bars to scale in a panel, the spoken one in blue, for the wide cut only", async () => {
    const { buildAss, validMulti } = await import("../src/clip/cut");
    const base = {
      url: "https://x/a.m3u8",
      segments: [{ start_s: 0, duration_s: 30 }],
      cues: [],
      overlays: [
        {
          t0: 5,
          t1: 12,
          kind: "bars",
          title: "Ottawa's money",
          items: [
            { label: "The whole agreement", value: 529, text: "$529M" },
            { label: "Federal source's figure", value: 831, text: "$831M", hot: true },
          ],
          source: "Source: canopticon.com/files/stellantis",
        },
      ],
    };
    const wide = validMulti({ ...base, layout: "wide" });
    if (typeof wide === "string") throw new Error(wide);
    expect(wide.overlays?.length).toBe(1);
    const ass = buildAss([], { duration: 30, overlays: wide.overlays ?? [] });
    expect(ass).toContain("$831M");
    expect(ass).toContain("&HFF7D4C&");
    expect(ass).toMatch(/Dialogue: 7,0:00:05\.00,0:00:12\.00/);
    const vertical = validMulti({ ...base, layout: "vertical" });
    if (typeof vertical === "string") throw new Error(vertical);
    expect(vertical.overlays).toBeUndefined();
  });
});
