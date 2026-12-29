import { describe, expect, it } from "vitest";
import { clampPace, gapWords, paceWords } from "../src/clips/drip";
import { mayPost } from "../src/clips/queue";
import { isFresh, minutesOf, postsADay, schedule, sqlTime } from "../src/clips/rhythm";

// 16 December 2026, Ottawa (UTC-5).
const at = (hm: string) => Date.parse(`2026-12-16T${hm}:00-05:00`);
const from = at("07:00");
const until = at("23:00");

describe("each network's rhythm (2026-12-18)", () => {
  it("posts at most its hours over its gap, never past its ceiling", () => {
    expect(postsADay({ gapMin: 120, from: "07:00", until: "23:00" })).toBe(8);
    expect(postsADay({ gapMin: 320, from: "07:00", until: "23:00" })).toBe(3);
    expect(postsADay({ gapMin: 180, from: "09:00", until: "18:00" })).toBe(3);
    expect(postsADay({ gapMin: 30, from: "07:00", until: "23:00" }, 15)).toBe(15);
    expect(postsADay({ gapMin: 0, from: "07:00", until: "23:00" })).toBe(0);
    expect(postsADay({ gapMin: 60, from: "23:00", until: "07:00" })).toBe(0);
    expect(minutesOf("7:30")).toBe(450);
    expect(minutesOf("25:00")).toBeNull();
  });

  it("never lets a run of fresh cuts post closer than the gap (the 18 December burst)", () => {
    // Five strong cuts from one interview land at once, at 5 pm.
    const order = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
    const t = schedule(order, new Set(), {
      cap: 8,
      gapMin: 120,
      postedToday: 4,
      last: at("16:30"),
      now: at("17:00"),
      from,
      until,
    });
    expect(t.get("a")).toBe(at("18:30"));
    expect(t.get("b")).toBe(at("20:30"));
    expect(t.get("c")).toBe(at("22:30"));
    expect(t.get("d")).toBeNull();
    expect(t.get("e")).toBeNull();
  });

  it("stops at the day's most, and leaves held clips for later", () => {
    const t = schedule([{ id: "a" }, { id: "b" }, { id: "c" }], new Set(["a"]), {
      cap: 6,
      gapMin: 60,
      postedToday: 5,
      last: null,
      now: at("08:00"),
      from,
      until,
    });
    expect(t.get("a")).toBeNull();
    expect(t.get("b")).toBe(at("08:00"));
    expect(t.get("c")).toBeNull();
  });

  it("opens a slot only inside the hours, under the day's most and a gap after the last post", () => {
    const o = { postedToday: 2, cap: 8, gapMin: 120, from: "07:00", until: "23:00" };
    // A post by hand at 5:52 pm counts: the next goes from about 7:52.
    expect(mayPost(new Date(at("19:00")), { ...o, last: at("17:52") })).toBe(false);
    expect(mayPost(new Date(at("19:50")), { ...o, last: at("17:52") })).toBe(true);
    expect(mayPost(new Date(at("06:30")), { ...o, last: null })).toBe(false);
    expect(mayPost(new Date(at("23:30")), { ...o, last: null })).toBe(false);
    expect(mayPost(new Date(at("12:00")), { ...o, postedToday: 8, last: null })).toBe(false);
    // A network's own hours.
    expect(
      mayPost(new Date(at("08:00")), { ...o, from: "09:00", until: "18:00", last: null }),
    ).toBe(false);
  });

  it("keeps a saved rhythm inside its bounds, and reads one saved as posts a day", () => {
    expect(clampPace("tiktok", { gapMin: 5, from: "07:00", until: "23:00", min: 2 })).toEqual({
      gapMin: 30,
      from: "07:00",
      until: "23:00",
      min: 5,
      perDay: 15,
    });
    expect(clampPace("tiktok", { gapMin: 0, min: 6 }).perDay).toBe(0);
    // The second YouTube channel is never set closer than three hours.
    expect(clampPace("youtube2", { gapMin: 60 }).gapMin).toBe(180);
    // Hours that end before they start fall back to the network's own.
    const bad = clampPace("threads", { from: "20:00", until: "08:00" });
    expect([bad.from, bad.until]).toEqual(["07:00", "23:00"]);
    expect(gapWords(60)).toBe("hour");
    expect(gapWords(90)).toBe("1 hour 30 minutes");
    expect(gapWords(320)).toBe("5 hours 20 minutes");
    expect(paceWords(clampPace("tiktok", { gapMin: 120 }))).toBe(
      "Every 2 hours, 7 am to 11 pm, scored 6 or more",
    );
    expect(paceWords(clampPace("tiktok", { gapMin: 0 }))).toBe("Off");
  });
});

describe("today's news", () => {
  const now = at("09:00");
  it("is a cut recorded today, or last night and cut since", () => {
    expect(isFresh({ day: "2026-12-16" }, "2026-12-16", "2026-12-15", now)).toBe(true);
    expect(
      isFresh(
        { day: "2026-12-15", cut_at: sqlTime(now - 3 * 3600_000) },
        "2026-12-16",
        "2026-12-15",
        now,
      ),
    ).toBe(true);
    expect(
      isFresh(
        { day: "2026-12-15", cut_at: sqlTime(now - 20 * 3600_000) },
        "2026-12-16",
        "2026-12-15",
        now,
      ),
    ).toBe(false);
    // Older recordings cut today are the backlog, not today's news.
    expect(
      isFresh({ day: "2026-12-14", cut_at: sqlTime(now) }, "2026-12-16", "2026-12-15", now),
    ).toBe(false);
  });
});

describe("a lane's order", () => {
  it("puts today's leads first, then the best, today's news ranked up a point", async () => {
    const { laneOrder } = await import("../src/clips/rhythm");
    const c = (id: string, day: string, s: number, fresh = false, lead = 0) => ({
      id,
      day,
      s,
      fresh,
      lead,
    });
    const out = laneOrder(
      [
        c("today7", "2026-12-16", 7, true),
        c("old9", "2026-12-14", 9),
        c("old8", "2026-12-15", 8),
        c("today6", "2026-12-16", 6, true),
        c("lead8", "2026-12-16", 8, true, 1),
        c("old7", "2026-12-15", 7),
      ],
      (x) => x.s,
      "2026-12-16",
    ).map((x) => x.id);
    expect(out).toEqual(["lead8", "old9", "today7", "old8", "today6", "old7"]);
  });
});

describe("the main YouTube channel", () => {
  it("takes the big players only, on quality alone", async () => {
    const { bigPlayer, MAIN_NAMES_DEFAULT, parseNames } = await import("../src/clips/main-channel");
    const { strong } = await import("../src/clips/yt-plan");
    const names = MAIN_NAMES_DEFAULT;
    const mainTakes = (
      n: string[],
      c: { quality: number; headline: string; turns: string | null },
    ) => strong({ kind: "clip", news: 0, score: c.quality, ...c } as never, n, 7);
    expect(
      mainTakes(names, {
        quality: 6,
        headline: "Olszewski asked if her own family is ready for a cyberattack",
        turns: null,
      }),
    ).toBe(false);
    expect(
      mainTakes(names, { quality: 7, headline: "Carney speaks directly to Putin", turns: null }),
    ).toBe(true);
    // A big name with a quality of 6 waits for the second channel.
    expect(mainTakes(names, { quality: 6, headline: "Trump on tariffs", turns: null })).toBe(false);
    // Named among the speakers, not in the headline.
    expect(
      mainTakes(names, {
        quality: 8,
        headline: "The Prime Minister on the India deal",
        turns: '[{"speaker":"Mark Carney","party":null,"text":"We will"}]',
      }),
    ).toBe(true);
    // What a guest says is not who speaks.
    expect(
      mainTakes(names, {
        quality: 9,
        headline: "Frank McKenna on why Canada should take a U.S. trade deal now",
        turns: '[{"speaker":"Frank McKenna","party":null,"text":"Trump wants a deal"}]',
      }),
    ).toBe(false);
    // Whole words only.
    expect(bigPlayer(["Eby"], "Ebyline reports")).toBeNull();
    expect(parseNames("Trump, Carney\n trump \nJoly")).toEqual(["Trump", "Carney", "Joly"]);
  });
});

describe("a clip marked first goes first (2026-12-17)", () => {
  it("puts it ahead of a higher score and today's news, with the same gap", async () => {
    const { laneOrder } = await import("../src/clips/rhythm");
    const today = "2026-12-17";
    const order = laneOrder(
      [
        { id: "a", day: today, fresh: true, post_score: 9 },
        { id: "p", day: "2026-12-16", fresh: false, post_score: 7, first: true },
      ],
      (c) => c.post_score,
      today,
    );
    expect(order.map((c) => c.id)).toEqual(["p", "a"]);
  });

  it("names Poilievre for TikTok only", async () => {
    const { FIRST_ON } = await import("../src/clips/drip");
    const { bigPlayer } = await import("../src/clips/main-channel");
    expect(bigPlayer(FIRST_ON.tiktok ?? [], "Poilievre on Carney's $100 ethics fine")).toBe(
      "Poilievre",
    );
    expect(bigPlayer(FIRST_ON.tiktok ?? [], "Carney asked whether pharmacare is dead")).toBeNull();
    expect(FIRST_ON.youtube).toBeUndefined();
  });
});
