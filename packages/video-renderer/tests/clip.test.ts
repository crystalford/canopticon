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
    expect(ass).toContain("Style: Cap,Geist,");
    expect(ass).toContain("Dialogue: 0,0:00:00.00,0:00:02.00,Cap,,0,0,0,,{");
    expect(ass).toContain("}Hello there");
    // Plain white, no hard outline: a faint soft glow (2026-12-09, the author's ask).
    expect(ass).toContain(
      "Style: Cap,Geist,44,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,",
    );
    expect(ass).toContain("\\3a&H40&\\blur14\\shad0}Hello there");
  });
  it("re-encodes to 720p H.264 and AAC with the captions burned in", () => {
    const a = ffmpegArgs({ url: "https://x", start_s: 5, duration_s: 20 }, "/o.mp4", "/c.ass");
    expect(a.join(" ")).toContain("scale=-2:720,setsar=1,subtitles=/c.ass");
    expect(a).toContain("libx264");
  });
  it("cuts a vertical version: the video across the middle on a blurred copy, the headline above, captions below, no logo", () => {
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
    expect(ass).toContain("}Joly on Stellantis");
    expect(ass).toContain("}Hello");
    expect(ass).not.toContain("canopticon");
    // With the sign-off: the frame held, the logo at the end.
    const held = ffmpegArgs({ ...v, end_card: true }, "/o.mp4", "/c.ass").join(" ");
    expect(held).toContain("tpad=stop_mode=clone:stop_duration=1.6,split");
    expect(held).toContain("apad=pad_dur=1.6");
    const ended = buildVerticalAss([], "Joly on Stellantis", 20, "", { endCard: true });
    expect(ended).toMatch(/Dialogue: 6,0:00:20\.00,.*\}canopticon/);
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
  it("draws the source, and no mark, over the wide clip", () => {
    const ass = buildAss([{ t0: 0, t1: 2, text: "Hello" }], {
      duration: 20,
      source: "House of Commons",
    });
    expect(ass).not.toContain("canopticon");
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
    expect(heldFor(req)).toBe(6.6);
    expect(multiArgs(req, "o.mp4", "c.ass").join(" ")).toContain("stop_duration=6.6");
    const ass = buildAss([], { duration: 20, endCard: true, cards: req.cards ?? [] });
    expect(ass).toContain("Up to $529 million.");
    // The card from 20 s, the end card after it.
    expect(ass).toMatch(/Dialogue: 8,0:00:20\.00,0:00:25\.00,Look/);
    // The sign-off: the logo alone, no address.
    expect(ass).toMatch(/Dialogue: 6,0:00:25\.00,.*\}canopticon$/m);
    expect(ass).not.toContain("canopticon.com");
    // One wash under the card and the end card together, from the clip's end.
    expect(ass.match(/1c&HFFF5F1&\\1a&H12&/g)?.length).toBe(1);
    expect(validMulti({ ...req, cards: [{ quote: "x", who: "y", seconds: 1 }] })).toMatch(
      /3 to 12/,
    );
  });
});

describe("graphics while someone speaks", () => {
  it("draws bars to scale on a card, the spoken one in cobalt, on the wide and the vertical cut", async () => {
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
    // The spoken one in the site's cobalt, on a white card.
    expect(ass).toContain("&HD6502B&");
    expect(ass).toContain("\\1c&HFFFFFF&");
    expect(ass).toMatch(/Dialogue: 7,0:00:05\.00,0:00:12\.00/);
    const vertical = validMulti({ ...base, layout: "vertical" });
    if (typeof vertical === "string") throw new Error(vertical);
    expect(vertical.overlays?.length).toBe(1);
    const { buildVerticalAss } = await import("../src/clip/cut");
    const v = buildVerticalAss([], "Title", 30, "", { overlays: vertical.overlays ?? [] });
    expect(v).toContain("$831M");
    // The headline steps aside while the graphic shows.
    expect(v).toMatch(/Dialogue: 1,0:00:00\.00,0:00:04\.85,Look/);
    expect(v).toMatch(/Dialogue: 1,0:00:12\.10,0:00:30\.00,Look/);
  });
});

describe("the look (2026-12-09)", () => {
  it("puts no logo over the footage: the source alone, the mark only in graphics and at the end", async () => {
    const { buildAss } = await import("../src/clip/cut");
    const { markGlyph } = await import("../src/clip/ass");
    const glyph = markGlyph(30).slice(0, 40);
    const plain = buildAss([{ t0: 0, t1: 10, text: "Hi" }], {
      duration: 10,
      source: "House of Commons",
      title: "Joly on Stellantis",
    });
    expect(plain).toContain("Source: House of Commons");
    expect(plain).not.toContain("}canopticon");
    expect(plain).not.toContain(glyph.slice(0, 20));
    const ended = buildAss([], { duration: 10, endCard: true });
    expect(ended).toContain("}canopticon");
    expect(ended).not.toContain("canopticon.com");
  });
  it("wraps text by Geist's own widths and sizes the card to it", async () => {
    const { textWidth, wrapText, hookEvents } = await import("../src/clip/look");
    expect(textWidth("canopticon", 40, 700)).toBeGreaterThan(textWidth("canopticon", 40, 500));
    const lines = wrapText("one two three four five six seven eight nine ten", 34, 700, 200);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(textWidth(l, 34, 700)).toBeLessThanOrEqual(200);
    const hook = hookEvents(
      "A headline that runs long enough to need a second line on the card",
      3.5,
    );
    expect(hook.filter((e) => e.includes("\\b700")).length).toBe(2);
  });
});

describe("captions (2026-12-09)", () => {
  it("sets a long caption as two lines of about equal width, a short one as one", async () => {
    const { captionLines, textWidth } = await import("../src/clip/look");
    expect(captionLines("She failed.", 44, 600, 1040)).toEqual(["She failed."]);
    const two = captionLines(
      "We will not let workers in Brampton pay for a deal that Stellantis walked away from.",
      44,
      600,
      1040,
    );
    expect(two).toHaveLength(2);
    const [a, b] = two.map((l) => textWidth(l, 44, 600));
    expect(Math.abs((a ?? 0) - (b ?? 0))).toBeLessThan(200);
  });
  it("never shows two caption lines at once", async () => {
    const { buildAss } = await import("../src/clip/cut");
    const ass = buildAss([
      { t0: 0, t1: 5, text: "one" },
      { t0: 3, t1: 8, text: "two" },
      { t0: 7, t1: 9, text: "three" },
    ]);
    const spans = [...ass.matchAll(/Dialogue: 0,(\S+?),(\S+?),Cap/g)].map((m) => [m[1], m[2]]);
    const sec = (t: string) => {
      const [h, m, s2] = t.split(":").map(Number);
      return (h ?? 0) * 3600 + (m ?? 0) * 60 + (s2 ?? 0);
    };
    for (let i = 1; i < spans.length; i++)
      expect(sec(spans[i]?.[0] ?? "")).toBeGreaterThanOrEqual(sec(spans[i - 1]?.[1] ?? ""));
  });
});

describe("commentary (2026-12-09)", () => {
  it("lays footage under his voice and a receipt card over his recording (the news package)", async () => {
    const { validCommentary, commentaryArgs, commentaryAss } = await import(
      "../src/clip/commentary"
    );
    const req = validCommentary({
      layout: "vertical",
      parts: [
        {
          kind: "me",
          url: "https://c/rec.mp4",
          from: 0,
          to: 4,
          cues: [{ t0: 0, t1: 2, text: "Tonight" }],
        },
        {
          kind: "over",
          url: "https://c/house.m3u8",
          from: 100,
          to: 106,
          voice: { url: "https://c/rec.mp4", from: 4 },
          cues: [{ t0: 0, t1: 3, text: "In the House" }],
        },
        {
          kind: "me",
          url: "https://c/rec.mp4",
          from: 10,
          to: 15,
          card: { kicker: "The record", quote: "No funds disbursed.", who: "ISED, 2026" },
        },
      ],
    });
    if (typeof req === "string") throw new Error(req);
    const a = commentaryArgs(req, "/o.mp4", "/c.ass").join(" ");
    expect(a).toContain(
      "-ss 100.00 -t 6.00 -i https://c/house.m3u8 -ss 4.00 -t 6.00 -i https://c/rec.mp4",
    );
    // The footage's picture, his voice's sound.
    expect(a).toContain("[1:v:0]split[o1a][o1b]");
    expect(a).toContain("[2:a:0]highpass=f=80");
    const ass = commentaryAss(req);
    expect(ass).toContain("}In the House");
    expect(ass).toContain("No funds disbursed.");
    expect(
      validCommentary({
        layout: "wide",
        parts: [{ kind: "over", url: "https://c/x.mp4", from: 0, to: 4 }],
      }),
    ).toMatch(/needs the voice/);
  });

  it("joins the clip's pieces and his takes, his takes cropped to fill, his words captioned, the sign-off last", async () => {
    const { validCommentary, commentaryArgs, commentaryAss } = await import(
      "../src/clip/commentary"
    );
    const req = validCommentary({
      layout: "wide",
      end_card: true,
      parts: [
        {
          kind: "me",
          url: "https://c/rec.mp4",
          from: 1,
          to: 5,
          cues: [{ t0: 0, t1: 2, text: "Hello" }],
        },
        { kind: "clip", url: "https://c/wide.mp4", from: 0, to: 8 },
      ],
    });
    if (typeof req === "string") throw new Error(req);
    const a = commentaryArgs(req, "/o.mp4", "/c.ass").join(" ");
    expect(a).toContain("-ss 1.00 -t 4.00 -i https://c/rec.mp4");
    expect(a).toContain("crop=");
    expect(a).toContain("concat=n=2:v=1:a=1");
    expect(a).toContain("tpad=stop_mode=clone:stop_duration=1.6");
    const ass = commentaryAss(req);
    expect(ass).toMatch(/Dialogue: 0,0:00:00\.00,0:00:02\.00,Cap,.*\}Hello/);
    expect(ass).toContain("}canopticon");
    expect(validCommentary({ layout: "wide", parts: [] })).toMatch(/1 to 90/);
  });
  it("puts him above the clip on the tall frame: larger while it is stopped, smaller while it plays", async () => {
    const { validCommentary, commentaryArgs, commentaryAss } = await import(
      "../src/clip/commentary"
    );
    const parts = [
      {
        kind: "clip",
        url: "https://c/tall.mp4",
        from: 0,
        to: 4,
        cam: { url: "https://c/rec.mp4", from: 2 },
        above: true,
      },
      {
        kind: "me",
        url: "https://c/rec.mp4",
        from: 6,
        to: 9,
        still: { url: "https://c/wide.mp4", at: 4 },
        cues: [{ t0: 0, t1: 2, text: "Tenfold is his number." }],
      },
      {
        kind: "me",
        url: "https://c/rec.mp4",
        from: 11,
        to: 13,
        still: { url: "https://c/wide.mp4", at: 4 },
        goes_on: true,
      },
    ];
    const req = validCommentary({ layout: "vertical", parts });
    if (typeof req === "string") throw new Error(req);
    const a = commentaryArgs(req, "/o.mp4", "/c.ass").join(" ");
    expect(a).toContain("crop=1080:1160:0:600");
    expect(a).toContain("[p0][b0]vstack");
    expect(a).toContain("scale=1080:1120");
    // The picture moves from where it was playing to its place below him.
    expect(a).toContain("overlay=0:'600+520*(1-pow(1-min(t/0.34,1),3))'");
    expect(a).toContain("[st1][me1]overlay=0:'1120*(");
    // Carrying on after a pause that was cut out, it is in place already.
    expect(a).toContain("overlay=0:'600+520*1'");
    const ass = commentaryAss(req);
    expect(ass).toMatch(/,CapT,.*\}Tenfold is his number/);
    // One pause sign, where the clip stops; not again when he carries on.
    expect(ass.match(/Dialogue: 3,/g)).toHaveLength(1);
    const wide = validCommentary({ layout: "wide", parts });
    if (typeof wide === "string") throw new Error(wide);
    const w = commentaryArgs(wide, "/o.mp4", "/c.ass").join(" ");
    expect(w).toContain("[st1][me1]overlay='1280-580*(");
    // A phone's HDR is brought to the range every screen shows.
    expect(w).not.toContain("tonemap");
    expect(
      commentaryArgs(wide, "/o.mp4", "/c.ass", new Set(["https://c/rec.mp4"])).join(" "),
    ).toContain("tonemap");
    expect(w).toContain("overlay=28:28");
  });
  it("puts the camera in a corner box while the clip plays, hidden where asked, and splits a take beside the frozen clip", async () => {
    const { validCommentary, commentaryArgs, commentaryAss, shownExpr } = await import(
      "../src/clip/commentary"
    );
    const req = validCommentary({
      layout: "wide",
      parts: [
        {
          kind: "me",
          url: "https://c/rec.mp4",
          from: 1,
          to: 5,
          still: { url: "https://c/wide.mp4", at: 0 },
          cues: [{ t0: 0, t1: 2, text: "Hello" }],
        },
        {
          kind: "clip",
          url: "https://c/wide.mp4",
          from: 2,
          to: 10,
          cam: { url: "https://c/rec.mp4", from: 6 },
          hide: [[0, 3.7]],
        },
        // A camera box on a take, or a still on a clip, is dropped.
        {
          kind: "clip",
          url: "https://c/wide.mp4",
          from: 10,
          to: 12,
          still: { url: "https://c/x.mp4", at: 1 },
        },
      ],
    });
    if (typeof req === "string") throw new Error(req);
    expect(req.parts[2]?.still).toBeUndefined();
    const a = commentaryArgs(req, "/o.mp4", "/c.ass").join(" ");
    // Inputs: the take, the frozen clip, the clip, its camera, the last clip.
    expect(a).toContain(
      "-ss 1.00 -t 4.00 -i https://c/rec.mp4 -ss 0.00 -t 1.00 -i https://c/wide.mp4",
    );
    expect(a).toContain("-ss 6.00 -t 8.00 -i https://c/rec.mp4");
    expect(a).toContain("[st0][me0]overlay=");
    expect(a).toContain("loop=loop=-1:size=1");
    expect(a).toContain("overlay=28:28:eof_action=repeat:enable='not(between(t,0.00,1.70))'");
    expect(a).toContain("[2:a:0]");
    expect(a).not.toContain("[1:a:0]");
    expect(shownExpr({ kind: "clip", url: "x", from: 5, to: 9, hide: [[0, 3.7]] })).toBeNull();
    // His captions sit on his half.
    expect(commentaryAss(req)).toMatch(/Dialogue: 0,0:00:00\.00,0:00:02\.00,CapR,/);
    const tall = validCommentary({ ...req, layout: "vertical" });
    if (typeof tall === "string") throw new Error(tall);
    expect(commentaryArgs(tall, "/o.mp4", "/c.ass").join(" ")).toContain("[st0][me0]overlay=0:");
  });
});

describe("a take recorded as sound only (2026-12-13)", () => {
  it("shows his voice over the clip frozen full frame, with his captions in the middle", async () => {
    const { validCommentary, commentaryArgs, commentaryAss } = await import(
      "../src/clip/commentary"
    );
    // With nothing to show, his words stand on a dark ground (2026-12-27).
    const bare = validCommentary({
      layout: "wide",
      parts: [{ kind: "me", url: "https://c/voice.webm", from: 0, to: 3, audio_only: true }],
    });
    if (typeof bare === "string") throw new Error(bare);
    expect(commentaryArgs(bare, "/o.mp4", "/c.ass").join(" ")).toContain("color=c=0x0f1216");
    const req = validCommentary({
      layout: "wide",
      parts: [
        { kind: "clip", url: "https://c/wide.mp4", from: 0, to: 4 },
        {
          kind: "me",
          url: "https://c/voice.webm",
          from: 2,
          to: 6,
          audio_only: true,
          still: { url: "https://c/wide.mp4", at: 3.95 },
          cues: [{ t0: 0, t1: 2, text: "Here is the point" }],
        },
      ],
    });
    if (typeof req === "string") throw new Error(req);
    expect(req.parts[1]?.audio_only).toBe(true);
    const a = commentaryArgs(req, "/o.mp4", "/c.ass").join(" ");
    expect(a).toContain(
      "-ss 2.00 -t 4.00 -i https://c/voice.webm -ss 3.95 -t 1.00 -i https://c/wide.mp4",
    );
    // The picture is the frozen clip, never the sound file's video.
    expect(a).not.toContain("[1:v:0]");
    expect(a).toContain("[2:v:0]trim=end_frame=1");
    expect(a).not.toContain("hstack");
    // The sound is his.
    expect(a).toContain("[1:a:0]highpass");
    expect(commentaryAss(req)).toMatch(/Dialogue: 0,0:00:04\.00,0:00:06\.00,Cap,/);
  });
});

describe("what is shown in his place (2026-12-27)", () => {
  const voice = { kind: "me", url: "https://c/v.webm", audio_only: true };
  const card = { quote: "The words.", who: "Somebody" };
  it("fills the frame with a picture, pushing in once however often he paused", async () => {
    const { validCommentary, commentaryArgs } = await import("../src/clip/commentary");
    const req = validCommentary({
      layout: "vertical",
      parts: [
        { ...voice, from: 0, to: 2, picture: "https://c/a.jpg", held: { at: 0, of: 5 } },
        {
          ...voice,
          from: 4,
          to: 7,
          picture: "https://c/a.jpg",
          held: { at: 2, of: 5 },
          goes_on: true,
        },
      ],
    });
    if (typeof req === "string") throw new Error(req);
    const a = commentaryArgs(req, "/o.mp4", "/c.ass").join(" ");
    expect(a).toContain("-i https://c/v.webm -i https://c/a.jpg");
    expect(a).toContain("(on+0)/150");
    expect(a).toContain("(on+60)/150");
    // Nothing that is not an address is opened.
    const bad = validCommentary({
      layout: "wide",
      parts: [{ ...voice, from: 0, to: 2, picture: "/etc/passwd" }],
    });
    expect(typeof bad === "string" ? "" : bad.parts[0]?.picture).toBeUndefined();
  });
  it("brings a card in once, and keeps it up through a pause cut out", async () => {
    const { validCommentary, commentaryAss } = await import("../src/clip/commentary");
    const req = validCommentary({
      layout: "wide",
      parts: [
        { ...voice, from: 0, to: 2, card },
        { ...voice, from: 4, to: 7, card, goes_on: true },
      ],
    });
    if (typeof req === "string") throw new Error(req);
    const said = commentaryAss(req)
      .split("\n")
      .filter((l) => l.includes("The words."));
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("0:00:00.00,0:00:05.00");
  });
});

describe("captions set as subtitles (2026-12-09)", () => {
  it("joins the live captioner's lines into whole phrases of one or two lines", async () => {
    const { tidyCues, WIDE_FIT, buildAss } = await import("../src/clip/cut");
    const { phraseCues, subtitleLines } = await import("../src/clip/subtitles");
    const lines = [
      "Increased interest rates are the",
      "result of Liberal inflation that",
      "forced the Bank to respond today.",
      ">> Rt. Hon. Mark Carney:",
      "Mr. Speaker, the Grinch is back.",
    ];
    let t = 0;
    const cues = lines.map((text) => {
      const c = { t0: t, t1: t + text.length / 14, text };
      t = c.t1 + 0.02;
      return c;
    });
    const out = phraseCues(tidyCues(cues), WIDE_FIT);
    expect(out.map((c) => subtitleLines(c.text, WIDE_FIT))).toEqual([
      ["Increased interest rates are", "the result of Liberal inflation"],
      ["that forced the Bank to respond today."],
      ["Mr. Speaker, the Grinch is back."],
    ]);
    // One caption at a time, each up at least 20 frames.
    for (let i = 0; i < out.length; i++) {
      const c = out[i];
      if (!c) continue;
      expect(c.t1 - c.t0).toBeGreaterThanOrEqual(0.8);
      const next = out[i + 1];
      if (next) expect(c.t1).toBeLessThan(next.t0);
    }
    // The speaker's label never shows.
    expect(buildAss(cues, { duration: t })).not.toContain("Carney");
  });

  it("breaks two lines bottom-heavy, at punctuation or before a conjunction, never inside a name", async () => {
    const { WIDE_FIT } = await import("../src/clip/cut");
    const { subtitleLines } = await import("../src/clip/subtitles");
    expect(subtitleLines("That means less gifts for kids.", WIDE_FIT)).toEqual([
      "That means less gifts for kids.",
    ]);
    expect(
      subtitleLines("Is that the Prime Minister's Christmas present to Canadians?", WIDE_FIT),
    ).toEqual(["Is that the Prime Minister's", "Christmas present to Canadians?"]);
    const lines =
      subtitleLines("What the governor of the Bank of Canada said today", WIDE_FIT) ?? [];
    expect(lines.join("|")).not.toMatch(/Bank\|of|Bank of\|Canada/);
  });
});

describe("chapters in a long cut", () => {
  it("keeps real titles inside the cut, in order", async () => {
    const { validChapters } = await import("../src/clip/cut");
    expect(
      validChapters(
        [
          { t: 90, title: "Bail reform" },
          { t: 0, title: "Stellantis" },
          { t: 400, title: "Past the end" },
          { t: 30, title: "" },
        ],
        300,
      ),
    ).toEqual([
      { t: 0, title: "Stellantis" },
      { t: 90, title: "Bail reform" },
    ]);
  });

  it("draws each chapter's title at its part, after the opening headline", async () => {
    const { buildAss } = await import("../src/clip/cut");
    const ass = buildAss([{ t0: 0, t1: 200, text: "Words" }], {
      duration: 200,
      title: "This week in Parliament",
      chapters: [
        { t: 0, title: "Stellantis in the House" },
        { t: 95, title: "Bail reform" },
      ],
    });
    expect(ass).toContain("This week in Parliament");
    expect(ass).toContain("Stellantis in the House");
    expect(ass).toContain("Bail reform");
    // The first chapter waits for the headline's seconds.
    expect(ass).toMatch(/Dialogue: 5,0:00:03\.70,[^\n]*Stellantis in the House/);
    expect(ass).toMatch(/Dialogue: 5,0:01:35\.00,[^\n]*Bail reform/);
  });
});

describe("said then, said now", () => {
  const chapters = [
    { t: 0, title: "Then: 1 March 2022" },
    { t: 42, title: "Now: 9 December 2026" },
  ];

  it("names the part on screen in the wide source line", () => {
    const ass = buildAss([{ t0: 0, t1: 90, text: "Words" }], {
      duration: 90,
      source: "House of Commons",
      title: "Poilievre on interest rates",
      chapters,
    });
    expect(ass).toMatch(/0:00:00\.00,0:00:42\.00,Src,[^\n]*House of Commons, then: 1 March 2022/);
    expect(ass).toMatch(/0:00:42\.00,[^\n]*Src,[^\n]*House of Commons, now: 9 December 2026/);
  });

  it("keeps a story heading out of the source line", () => {
    const ass = buildAss([{ t0: 0, t1: 90, text: "Words" }], {
      duration: 90,
      source: "House of Commons",
      chapters: [{ t: 30, title: "Bail reform" }],
    });
    expect(ass).toContain("Source: House of Commons\n");
    expect(ass).not.toMatch(/Src,[^\n]*bail reform/);
  });

  it("names the part on screen over the vertical video", () => {
    const ass = buildVerticalAss(
      [{ t0: 0, t1: 90, text: "Words" }],
      "Headline",
      90,
      "House of Commons",
      {
        chapters,
      },
    );
    expect(ass).toContain("House of Commons, then: 1 March 2022");
    expect(ass).toContain("House of Commons, now: 9 December 2026");
  });

  it("draws one of the piece's charts full frame on a take, his captions held back", async () => {
    const { validCommentary, commentaryAss, graphBox } = await import("../src/clip/commentary");
    const req = validCommentary({
      layout: "wide",
      parts: [
        {
          kind: "me",
          url: "https://c/rec.mp4",
          from: 0,
          to: 6,
          cues: [{ t0: 0, t1: 2, text: "Prices rose about three per cent" }],
          graph: {
            kind: "bars",
            title: "Inflation in October 2026",
            items: [
              { label: "Total CPI", value: 3.1, text: "3.1%", hot: true },
              { label: "CPI-trim", value: 1.8, text: "1.8%" },
            ],
            source: "Source: canopticon.com/articles/x",
          },
        },
        {
          kind: "clip",
          url: "https://c/wide.mp4",
          from: 0,
          to: 4,
          graph: { kind: "bars", items: [] },
        },
      ],
    });
    if (typeof req === "string") throw new Error(req);
    expect(req.parts[0]?.graph?.items).toHaveLength(2);
    expect(req.parts[1]?.graph).toBeUndefined();
    const ass = commentaryAss(req);
    expect(ass).toContain("Inflation in October 2026");
    expect(ass).toContain("3.1%");
    expect(ass).not.toContain("Prices rose about three per cent");
    const box = graphBox(false, 6);
    expect(box.x + box.w).toBeLessThanOrEqual(1280);
  });
});

describe("the end fades out (2026-12-18)", () => {
  it("fades the sound over the speech's last moments, then holds silence", async () => {
    const { endAudio, EVEN_SOUND, FADE_OUT_S, validClip } = await import("../src/clip/cut");
    expect(endAudio(40, 1.6)).toBe(
      `${EVEN_SOUND},afade=t=out:st=${(40 - FADE_OUT_S).toFixed(2)}:d=${FADE_OUT_S},apad=pad_dur=1.6`,
    );
    expect(endAudio(40, 0)).not.toContain("apad");
    // The container's ffmpeg needs the layout named before the fade.
    expect(EVEN_SOUND).toMatch(/aresample=44100,aformat=channel_layouts=stereo$/);
    // The next sentence soon after: a short fade, so the last word is whole.
    const v = validClip({ url: "https://x/a.mp4", start_s: 1, duration_s: 40, fade_s: 0.02 });
    expect(v).toMatchObject({ fade_s: 0.1 });
    expect(endAudio(40, 0, 0.1)).toContain("st=39.90:d=0.1");
  });
});

describe("somebody else's video, fitted (2026-12-27)", () => {
  it("fits any shape to both frames, and keeps clear of TikTok's search box", async () => {
    const { fitAss, fitFilter, validFit } = await import("../src/clip/fit.js");
    expect(validFit({ url: "http://x", to: 5 })).toMatch(/https/);
    expect(validFit({ url: "https://x/v.mp4", from: 0, to: 4000 })).toMatch(/1200/);
    const req = validFit({
      url: "https://x/v.mp4",
      from: 0,
      to: 20,
      layout: "vertical",
      credit: "Someone, TikTok",
      cues: [{ t0: 0, t1: 2, text: "A line" }],
    });
    if (typeof req === "string") throw new Error(req);
    // Filmed upright: it fills the frame, and its name sits below 280.
    expect(fitFilter(req, 1080, 1920, "f.ass")).not.toContain("boxblur");
    const y = Number(/pos\(44,(\d+)\)/.exec(fitAss(req, true))?.[1]);
    expect(y).toBeGreaterThan(280);
    // Wide: where a cut clip's picture sits.
    expect(fitFilter(req, 1920, 1080, "f.ass")).toContain("overlay=(W-w)/2:600");
    expect(fitFilter({ ...req, layout: "wide" }, 720, 1280, "f.ass")).toContain("boxblur");
  });

  it("keeps what is wrong on the stopped clip for as long as he talks", async () => {
    const { commentaryAss, commentaryArgs, validCommentary } = await import(
      "../src/clip/commentary.js"
    );
    const req = validCommentary({
      layout: "vertical",
      parts: [
        {
          kind: "me",
          url: "https://x/me.mp4",
          from: 0,
          to: 6,
          label: "Slippery slope",
          still: { url: "https://x/v.mp4", at: 3, from_tall: true, crop: { y: 370, h: 800 } },
        },
      ],
    });
    if (typeof req === "string") throw new Error(req);
    expect(commentaryAss(req)).toMatch(/0:00:06\.00,Cap,.*Slippery slope/);
    expect(commentaryArgs(req, "o.mp4", "a.ass").join(" ")).toContain("crop=1080:800:0:370");
    // A narrower part of it, for the space beside him.
    const still = req.parts[0]?.still;
    if (still) still.crop = { y: 488, h: 800, x: 150, w: 778 };
    const wide = validCommentary({ ...req, layout: "wide" });
    if (typeof wide === "string") throw new Error(wide);
    expect(commentaryArgs(wide, "o.mp4", "a.ass").join(" ")).toContain("crop=778:800:150:488");
  });
});
