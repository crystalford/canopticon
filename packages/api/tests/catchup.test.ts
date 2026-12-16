import { describe, expect, it } from "vitest";
import {
  CATCH_UP,
  FRESH_GAP_MIN,
  LEAD_GAP_MIN,
  MIN_GAP_MIN,
  dayRoom,
  isFresh,
  schedule,
  slotFor,
  sqlTime,
} from "../src/clips/catchup";

// 16 December 2026, Ottawa (UTC-5): posting hours 7 am to 11 pm.
const at = (hm: string) => Date.parse(`2026-12-16T${hm}:00-05:00`);
const from = at("07:00");
const until = at("23:00");

describe("a network's day", () => {
  const clearBy = at("15:00");
  it("keeps the pace when the backlog fits in it", () => {
    const r = dayRoom({
      perDay: 10,
      ceiling: 15,
      postedToday: 0,
      backlog: 5,
      baseGap: 96,
      now: at("06:20"),
      from,
      until,
      clearBy,
    });
    expect(r.cap).toBe(5);
    expect(r.top).toBe(15);
    // Five spread to be gone by 3 pm, never slower than the pace's own gap.
    expect(r.gapMin).toBe(96);
  });

  it("raises the day to clear a backlog, leaving room for the cuts still to come", () => {
    // X on 16 December: 4 a day, 10 waiting, about 2 fresh cuts expected.
    const r = dayRoom({
      perDay: 4,
      ceiling: 16,
      postedToday: 0,
      backlog: 10,
      expected: 1.6,
      baseGap: 240,
      now: at("06:20"),
      from,
      until,
      clearBy,
    });
    expect(r.top).toBe(4 * CATCH_UP);
    expect(r.cap).toBe(r.top - 2);
    // Six spread from 7 am to 3 pm: one every 80 minutes.
    expect(r.gapMin).toBe(80);
  });

  it("never goes past the network's own ceiling", () => {
    const r = dayRoom({
      perDay: 12,
      ceiling: 15,
      postedToday: 0,
      backlog: 40,
      baseGap: 80,
      now: from,
      from,
      until,
      clearBy,
    });
    expect(r.top).toBe(15);
    expect(r.cap).toBe(15);
    // Too many to clear by 3 pm an hour apart: spread over the whole day.
    expect(r.gapMin).toBe(64);
  });

  it("after 3 pm spreads what is left to 11 pm, never under an hour", () => {
    const r = dayRoom({
      perDay: 10,
      ceiling: 15,
      postedToday: 4,
      backlog: 20,
      baseGap: 96,
      now: at("20:00"),
      from,
      until,
      clearBy,
    });
    expect(r.gapMin).toBe(MIN_GAP_MIN);
    // 180 minutes left hold four posts an hour apart.
    expect(r.cap).toBe(10);
  });

  it("lets today's news go within minutes and past the pace", () => {
    const r = dayRoom({
      perDay: 10,
      ceiling: 15,
      postedToday: 10,
      backlog: 0,
      baseGap: 96,
      now: at("15:00"),
      from,
      until,
      clearBy,
    });
    expect(slotFor(r, { fresh: false }).limit).toBe(10);
    expect(slotFor(r, { fresh: true }).limit).toBe(15);
    expect(slotFor(r, { fresh: true }).gapMin).toBe(FRESH_GAP_MIN);
    expect(slotFor(r, { lead: true }).gapMin).toBeLessThanOrEqual(LEAD_GAP_MIN);
  });

  it("posts nothing at a pace of 0", () => {
    const r = dayRoom({
      perDay: 0,
      ceiling: 15,
      postedToday: 0,
      backlog: 9,
      baseGap: 960,
      now: from,
      from,
      until,
    });
    expect(r.cap).toBe(0);
    expect(r.top).toBe(0);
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

describe("the day's schedule", () => {
  it("puts today's news in after the backlog has filled the pace", () => {
    const room = dayRoom({
      perDay: 2,
      ceiling: 16,
      postedToday: 2,
      backlog: 3,
      baseGap: 480,
      now: at("15:00"),
      from,
      until,
    });
    const times = schedule(
      [{ id: "today", fresh: true }, { id: "old1" }, { id: "old2" }],
      new Set(),
      room,
      { postedToday: 2, last: at("14:00"), now: at("15:00"), from, until },
    );
    expect(times.get("today")).not.toBeNull();
    expect(times.get("today")).toBeLessThan(at("23:00"));
  });

  it("releases today's news at the minute, until midnight", () => {
    const room = dayRoom({
      perDay: 4,
      ceiling: 16,
      postedToday: 4,
      backlog: 0,
      baseGap: 240,
      now: at("23:10"),
      from,
      until,
    });
    const times = schedule([{ id: "late", fresh: true }, { id: "old" }], new Set(), room, {
      postedToday: 4,
      last: at("22:40"),
      now: at("23:10"),
      from,
      until,
      lateUntil: at("23:59"),
    });
    expect(times.get("late")).toBe(at("23:10"));
    expect(times.get("old")).toBeNull();
  });

  it("leaves held cuts for tomorrow", () => {
    const room = dayRoom({
      perDay: 10,
      ceiling: 15,
      postedToday: 0,
      backlog: 2,
      baseGap: 96,
      now: from,
      from,
      until,
    });
    const times = schedule([{ id: "a" }, { id: "b" }], new Set(["a"]), room, {
      postedToday: 0,
      last: null,
      now: from,
      from,
      until,
    });
    expect(times.get("a")).toBeNull();
    expect(times.get("b")).toBe(from);
  });
});

describe("a lane's order", () => {
  it("puts today's leads first, then the best, today's news ranked up a point", async () => {
    const { laneOrder } = await import("../src/clips/catchup");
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
    const { mainTakes, bigPlayer, MAIN_NAMES_DEFAULT, parseNames } = await import(
      "../src/clips/main-channel"
    );
    const names = MAIN_NAMES_DEFAULT;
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
