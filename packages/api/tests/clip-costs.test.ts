import { describe, expect, it } from "vitest";
import { containerCents, whisperCents } from "../src/clips/watch";
import { spendParts } from "../src/site/pages/clips-admin";

describe("what the clipper costs", () => {
  it("prices Whisper by the minute and the container by the second", () => {
    // A minute of the container's 32 kb/s MP3 is 240,000 bytes: $0.0005.
    expect(whisperCents(240_000)).toBeCloseTo(0.05);
    // A standard-4 working flat out: about $0.0066 a minute.
    expect(containerCents(60)).toBeCloseTo(0.6684, 3);
    expect(containerCents(-1)).toBe(0);
  });

  it("says what the day's money went on", () => {
    expect(
      spendParts([
        { what: "claude", cents: 30 },
        { what: "claude-scores", cents: 5 },
        { what: "whisper", cents: 2 },
        { what: "container", cents: 12 },
        { what: "x-post", cents: 3 },
      ]),
    ).toBe("Claude $0.35, Whisper $0.02, cutting video, at most $0.12, X $0.03");
    expect(spendParts([])).toBe("");
  });
});
