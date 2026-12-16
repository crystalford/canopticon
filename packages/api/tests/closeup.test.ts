import { describe, expect, it } from "vitest";
import { jpegWidth, median, sampleTimes, speakerX } from "../src/clips/closeup";

describe("finding the speaker", () => {
  it("takes the largest person the detector is sure of", () => {
    const x = speakerX(
      [
        { label: "person", score: 0.95, box: { xmin: 100, ymin: 100, xmax: 200, ymax: 300 } },
        { label: "person", score: 0.9, box: { xmin: 600, ymin: 50, xmax: 1000, ymax: 720 } },
        { label: "person", score: 0.3, box: { xmin: 0, ymin: 0, xmax: 1280, ymax: 720 } },
        { label: "chair", score: 0.99, box: { xmin: 0, ymin: 0, xmax: 1280, ymax: 720 } },
      ],
      1280,
    );
    expect(x).toBeCloseTo(800 / 1280);
    expect(speakerX([], 1280)).toBeNull();
  });
  it("centres on the middle value, the centre when nothing was found", () => {
    expect(median([0.2, 0.9, 0.5])).toBe(0.5);
    expect(median([])).toBe(0.5);
  });
  it("looks at no more than six frames", () => {
    const segs = Array.from({ length: 5 }, (_, i) => ({
      start_s: i * 100,
      duration_s: 50,
      url: "https://x",
    }));
    expect(sampleTimes(segs)).toHaveLength(6);
    expect(sampleTimes(segs.slice(0, 1)).map((t) => t.at)).toEqual([15, 35]);
  });
  it("reads a JPEG's width from its frame header", () => {
    const b = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 2, 0xd0, 5, 0, 3, 0, 0, 0, 0,
    ]);
    expect(jpegWidth(b)).toBe(1280);
  });
});
