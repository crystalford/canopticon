import { describe, expect, it } from "vitest";
import { afterSince, brakeWords, decide } from "../src/clips/yt-brake";

const H = 3600_000;
const now = Date.parse("2026-12-16T23:00:00Z");
const up = (clip: string, hoursAgo: number, views: number | null) => ({
  clip,
  video: `v${clip}`,
  at: now - hoursAgo * H,
  views,
});

describe("the YouTube brake", () => {
  it("pauses for a day when the last two Shorts drew almost nothing", () => {
    const d = decide({ state: "open" }, [up("c", 0.5, 0), up("b", 25, 0), up("a", 27, 4)], now);
    expect(d.may).toBe(false);
    expect(d.brake.state).toBe("paused");
    expect(Date.parse(d.brake.until as string)).toBe(now - 0.5 * H + 24 * H);
    expect(brakeWords(d.brake, now)).toContain("0 and 4");
  });
  it("stays open while either of the last two drew views", () => {
    const d = decide({ state: "open" }, [up("b", 25, 0), up("a", 27, 400)], now);
    expect(d.may).toBe(true);
    expect(d.brake.state).toBe("open");
  });
  it("after the pause, tests with one new clip and keeps out what waited", () => {
    const b = {
      state: "paused" as const,
      since: "2026-12-15T22:00:00Z",
      until: "2026-12-16T22:00:00Z",
    };
    const d = decide(b, [], now);
    expect(d).toMatchObject({ may: true, testing: true });
    expect(d.since).toBe(Date.parse("2026-12-15T22:00:00Z"));
    const cands = [
      { id: "old", day: "2026-12-15", cut_at: "2026-12-15 20:00:00" },
      { id: "new", day: "2026-12-16", cut_at: "2026-12-16 21:00:00" },
    ];
    expect(afterSince(cands, d.since).map((c) => c.id)).toEqual(["new"]);
  });
  it("opens again when the test drew views, pauses again when it did not", () => {
    const testing = {
      state: "testing" as const,
      since: "2026-12-15T22:00:00Z",
      test: { clip: "t", at: new Date(now - 25 * H).toISOString() },
    };
    const good = decide(testing, [up("t", 25, 140)], now);
    expect(good.brake.state).toBe("open");
    expect(good.since).toBe(now - 25 * H);
    const bad = decide(testing, [up("t", 25, 3)], now);
    expect(bad.brake.state).toBe("paused");
    expect(bad.may).toBe(false);
    const young = decide(testing, [up("t", 0.5, 0)], now);
    expect(young).toMatchObject({ may: false, testing: false });
  });
  it("judges nothing younger than a day (2026-12-17)", () => {
    const d = decide({ state: "open" }, [up("b", 3, 0), up("a", 5, 0)], now);
    expect(d).toMatchObject({ may: true });
    expect(d.brake.state).toBe("open");
  });
  it("pauses on a flatline: the newest three, hours old, all near nothing (2026-12-17)", () => {
    const d = decide(
      { state: "open" },
      [up("d", 1, 0), up("c", 3.5, 1), up("b", 5, 0), up("a", 7, 1), up("z", 30, 900)],
      now,
    );
    expect(d.brake.state).toBe("paused");
    expect(d.brake.why).toContain("last 3 Shorts drew 1, 0 and 1 views");
    expect(Date.parse(d.brake.until as string)).toBe(now - 1 * H + 24 * H);
  });
  it("no flatline while one of them, or a newer one, draws views", () => {
    const one = decide({ state: "open" }, [up("c", 3.5, 1), up("b", 5, 40), up("a", 7, 1)], now);
    expect(one.brake.state).toBe("open");
    const newer = decide(
      { state: "open" },
      [up("d", 1, 60), up("c", 3.5, 1), up("b", 5, 0), up("a", 7, 1)],
      now,
    );
    expect(newer.brake.state).toBe("open");
  });
  it("a test drawing views opens the channel before the day is out", () => {
    const testing = {
      state: "testing" as const,
      since: "2026-12-15T22:00:00Z",
      test: { clip: "t", at: new Date(now - 4 * H).toISOString() },
    };
    expect(decide(testing, [up("t", 4, 80)], now).brake.state).toBe("open");
    expect(decide(testing, [up("t", 4, 2)], now)).toMatchObject({ may: false });
    expect(decide(testing, [up("t", 4, 2)], now).brake.state).toBe("testing");
  });
});
