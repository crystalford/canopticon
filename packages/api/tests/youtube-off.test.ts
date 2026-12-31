import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/clips/yt-plan", () => ({ youtubeAuto: async () => false }));

import { autoKinoYouTube, autoSecondYouTube, autoWeekYouTube } from "../src/clips/youtube";

describe("YouTube off means every channel, whatever the autopilot says", () => {
  it("no lane reaches the database while the switch is off", async () => {
    const env = {
      DB: {
        prepare: () => {
          throw new Error("asked the database");
        },
      },
    } as never;
    for (const lane of [autoWeekYouTube, autoSecondYouTube, autoKinoYouTube])
      expect(await lane(env)).toEqual([]);
  });
  it("the drip skips the main channel", () => {
    const src = readFileSync(new URL("../src/clips/drip.ts", import.meta.url), "utf8");
    expect(src).toContain('if (net === "youtube" && !tube) continue;');
  });
});
