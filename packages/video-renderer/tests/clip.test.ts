import { describe, expect, it } from "vitest";
import { assTime, buildAss, buildVerticalAss, ffmpegArgs, validClip } from "../src/clip/cut";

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
});
