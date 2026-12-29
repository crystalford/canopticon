import { describe, expect, it } from "vitest";
import {
  inWatchWindow,
  mayPost,
  nextSlots,
  ottawaAt,
  ottawaClock,
  shortsGapMin,
  slotWords,
} from "../src/clips/queue";
import { X_SCOPES, authorizeUrl, pkce } from "../src/clips/x";

describe("posting slots", () => {
  it("turns an Ottawa clock time into the right moment, winter and summer", () => {
    expect(ottawaAt("2026-12-09", "09:00").toISOString()).toBe("2026-12-09T14:00:00.000Z");
    expect(ottawaAt("2026-07-09", "09:00").toISOString()).toBe("2026-07-09T13:00:00.000Z");
    expect(ottawaClock(new Date("2026-12-09T22:30:00Z"))).toBe("2026-12-09 17:30");
  });

  it("gives times today only: soon, an hour apart, four a day, none after 11 pm", () => {
    // Wednesday 9 December, 4:12 pm in Ottawa, one clip posted at 3:40 pm.
    const now = new Date("2026-12-09T21:12:00Z");
    const s = nextSlots(now, ["2026-12-09T20:40:00.000Z"], 6, 4).map((d) => ottawaClock(d));
    expect(s).toEqual(["2026-12-09 16:40", "2026-12-09 17:40", "2026-12-09 18:40"]);
    // 10:30 pm: one time left before 11.
    const late = nextSlots(new Date("2026-12-10T03:30:00Z"), [], 4).map((d) => ottawaClock(d));
    expect(late).toEqual(["2026-12-09 22:35"]);
    // Yesterday's posts do not count against today.
    const fresh = nextSlots(new Date("2026-12-09T14:00:00Z"), ["2026-12-08T22:00:00.000Z"], 1);
    expect(ottawaClock(fresh[0] as Date)).toBe("2026-12-09 09:05");
    expect(slotWords("2026-12-09T14:00:00.000Z")).toBe("Wed 9:00 am");
  });
});

describe("two lanes (2026-12-09)", () => {
  it("lets a lane post inside the hours, under the limit, after its gap", () => {
    const now = new Date("2026-12-09T22:00:00Z"); // 5 pm in Ottawa
    const ago = (min: number) => now.getTime() - min * 60_000;
    expect(mayPost(now, { postedToday: 2, cap: 6, last: ago(61), gapMin: 60 })).toBe(true);
    expect(mayPost(now, { postedToday: 2, cap: 6, last: ago(30), gapMin: 60 })).toBe(false);
    // A lead waits only 20 minutes.
    expect(mayPost(now, { postedToday: 2, cap: 6, last: ago(30), gapMin: 20 })).toBe(true);
    expect(mayPost(now, { postedToday: 6, cap: 6, last: null, gapMin: 20 })).toBe(false);
    // Not before 7 am or after 11 pm.
    const early = new Date("2026-12-09T11:30:00Z");
    expect(mayPost(early, { postedToday: 0, cap: 6, last: null, gapMin: 60 })).toBe(false);
  });

  it("spreads shorts over the posting hours, never closer than an hour", () => {
    expect(shortsGapMin(8)).toBe(120);
    expect(shortsGapMin(30)).toBe(60);
    expect(shortsGapMin(0)).toBe(960);
  });

  it("keeps a gap at the half-hourly check a few seconds early (2026-12-12)", () => {
    // A post at 7:00:20 had blocked the 8:00:05 check, so clips went every
    // ninety minutes or two hours.
    const last = Date.parse("2026-12-12T12:00:20Z"); // 7:00:20 am Ottawa
    const next = new Date("2026-12-12T13:00:05Z");
    expect(mayPost(next, { postedToday: 1, cap: 8, last, gapMin: 60 })).toBe(true);
    const half = new Date("2026-12-12T12:30:05Z");
    expect(mayPost(half, { postedToday: 1, cap: 8, last, gapMin: 60 })).toBe(false);
  });

  it("looks every half hour on weekday afternoons only", () => {
    expect(inWatchWindow(new Date("2026-12-09T20:30:00Z"))).toBe(true); // Wed 3:30 pm
    expect(inWatchWindow(new Date("2026-12-09T17:00:00Z"))).toBe(false); // Wed noon
    expect(inWatchWindow(new Date("2026-12-12T20:30:00Z"))).toBe(false); // Sat
  });
});

describe("connecting X by OAuth 2.0", () => {
  it("sends the author to X with PKCE and the clipper's scopes", async () => {
    const { verifier, challenge } = await pkce();
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const u = new URL(
      authorizeUrl({
        clientId: "abc",
        redirect: "https://canopticon.com/op/admin/clips/x/callback",
        state: "s1",
        challenge,
      }),
    );
    expect(u.origin + u.pathname).toBe("https://x.com/i/oauth2/authorize");
    expect(u.searchParams.get("scope")).toBe(X_SCOPES);
    expect(X_SCOPES).toContain("media.write");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("redirect_uri")).toBe(
      "https://canopticon.com/op/admin/clips/x/callback",
    );
  });
});

describe("day limits", () => {
  it("uses the defaults when nothing has been saved", async () => {
    const { postingLimits } = await import("../src/clips/queue");
    const { PACE_DEFAULTS } = await import("../src/clips/drip");
    const env = { DB: { prepare: () => ({ bind: () => ({ first: async () => null }) }) } };
    const l = await postingLimits(env as never);
    // Each network's rhythm since 2026-12-18: its hours over its gap.
    expect(l).toEqual({ x: PACE_DEFAULTS.x.perDay, shorts: PACE_DEFAULTS.tiktok.perDay });
    expect(l.x).toBeGreaterThan(0);
  });
});

describe("leads", () => {
  it("go first only when scored high", async () => {
    const { LEAD_MIN_SCORE } = await import("../src/clips/queue");
    const src = (await import("node:fs")).readFileSync(
      new URL("../src/clips/queue.ts", import.meta.url),
      "utf8",
    );
    expect(LEAD_MIN_SCORE).toBe(8);
    expect(src).not.toMatch(/ORDER BY \(day = \? AND lead = 1\)/);
  });
});

describe("YouTube's daily cap", () => {
  it("counts only today's YouTube sends", async () => {
    const { countYoutube } = await import("../src/clips/queue");
    const since = Date.parse("2026-12-09T05:00:00Z");
    const rec = (service: string, at: string) =>
      JSON.stringify([{ service, name: "x", id: "1", at }]);
    expect(
      countYoutube(
        [
          rec("youtube", "2026-12-09T14:00:00Z"),
          rec("tiktok", "2026-12-09T15:00:00Z"),
          rec("youtube", "2026-12-08T23:00:00Z"),
          JSON.stringify([
            { service: "tiktok", at: "2026-12-09T20:00:00Z" },
            { service: "youtube", at: "2026-12-09T20:00:00Z" },
          ]),
          "not json",
        ],
        since,
      ),
    ).toBe(2);
  });
});

describe("X, four a day since the drip", () => {
  it("takes any clip in the line from the start of the posting hours", async () => {
    const { xEarliest, ottawaAt, X_PER_DAY } = await import("../src/clips/queue");
    const now = new Date("2026-12-10T20:00:00Z"); // 3 pm in Ottawa
    const seven = ottawaAt("2026-12-10", "07:00").getTime();
    expect(xEarliest({ day: "2026-12-09", lead: 0 }, now)).toBe(seven);
    expect(xEarliest({ day: "2026-12-10", lead: 1 }, now)).toBe(seven);
    expect(xEarliest({ day: "2026-12-10", lead: 0 }, now)).toBe(seven);
    expect(X_PER_DAY).toBe(4);
  });
});

describe("long verticals", () => {
  const chans = [{ service: "tiktok" }, { service: "youtube" }, { service: "instagram" }];
  it("sends a cut over three minutes to TikTok only, and says why", async () => {
    const { shortsChannels } = await import("../src/clips/queue");
    const long = shortsChannels(chans, { long: true, ytFull: false, ytLow: false });
    expect(long.shorts.map((c) => c.service)).toEqual(["tiktok"]);
    expect(long.note).toContain("over three minutes");
    // By one network's own button, whatever length that network takes.
    const ig = [{ service: "instagram" }];
    const by = { long: true, ytFull: false, ytLow: false };
    expect(shortsChannels(ig, { ...by, picked: 243 }).shorts).toHaveLength(1);
    expect(shortsChannels(ig, { ...by, picked: 1200 }).note).toContain("longer than that network");
    const short = shortsChannels(chans, { long: false, ytFull: true, ytLow: false });
    expect(short.shorts.map((c) => c.service)).toEqual(["tiktok", "instagram"]);
    expect(short.note).toContain("3 went out in the last 24 hours");
  });
});

describe("the bar outside the House while it is away", () => {
  it("is 7 until the House returns on 25 January 2027, then 8", async () => {
    const { outsideMin } = await import("../src/clips/queue");
    expect(outsideMin(new Date("2026-12-11T20:00:00Z"))).toBe(7);
    expect(outsideMin(new Date("2027-01-24T20:00:00Z"))).toBe(7);
    expect(outsideMin(new Date("2027-01-25T15:00:00Z"))).toBe(8);
  });
});

describe("a clip held from X (2026-12-12)", () => {
  it("never formats a value that is not a time", async () => {
    const { slotWords } = await import("../src/clips/queue");
    expect(slotWords("held")).toBe("not scheduled");
    expect(slotWords("2026-12-13T15:00:00.000Z")).toMatch(/Sun 10:00 am/);
  });
});
