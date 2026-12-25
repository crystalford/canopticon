import { describe, expect, it } from "vitest";
import { eventStory, onStory, storyFor, withEvents } from "../src/clips/bigtoday";
import { waveText } from "../src/clips/editor";
import {
  EVENTS,
  countdown,
  eventBrief,
  eventTitleSql,
  liveEvents,
  soonEvents,
  stateOf,
  whenWords,
  windowOf,
} from "../src/clips/events";
import { SOURCE_KEYS } from "../src/clips/source-registry";
import { breakoutFor } from "../src/clips/yt-insights";
import { renderEventsPage } from "../src/site/pages/clips-events";
import { TAB_GROUPS } from "../src/site/pages/clips-tabs";

const at = (iso: string) => new Date(`${iso}T15:00:00Z`);
const byId = (id: string) => {
  const e = EVENTS.find((x) => x.id === id);
  if (!e) throw new Error(id);
  return e;
};

describe("the event radar's list", () => {
  it("is well formed: dates, ids, sources, links", () => {
    const ids = new Set<string>();
    for (const e of EVENTS) {
      expect(e.start).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.end >= e.start).toBe(true);
      expect(ids.has(e.id)).toBe(false);
      ids.add(e.id);
      for (const k of e.sources) expect(SOURCE_KEYS.has(k)).toBe(true);
      expect(e.link).toMatch(/^https:\/\//);
      expect(e.watch.length).toBeGreaterThan(0);
    }
  });

  it("carries the dates as published", () => {
    expect(byId("g20-2027")).toMatchObject({ start: "2027-11-27", end: "2027-11-28" });
    expect(byId("davos-2027")).toMatchObject({ start: "2027-01-18", end: "2027-01-22" });
    const boc = EVENTS.filter((e) => e.id.startsWith("boc-2027")).map((e) => e.start);
    expect(boc).toEqual([
      "2027-01-27",
      "2027-03-03",
      "2027-04-28",
      "2027-06-02",
      "2027-07-21",
      "2027-09-08",
      "2027-10-27",
      "2027-12-08",
    ]);
    // The October Fed meeting discusses strategy and decides nothing.
    expect(EVENTS.filter((e) => e.id.startsWith("fomc-2027")).map((e) => e.end)).toEqual([
      "2027-01-27",
      "2027-03-17",
      "2027-04-28",
      "2027-06-09",
      "2027-07-28",
      "2027-09-15",
      "2027-11-17",
    ]);
  });
});

describe("when an event is on", () => {
  const g20 = byId("g20-2026");
  it("is on from the day before to its harvest days after", () => {
    expect(windowOf(g20)).toEqual({ from: "2026-12-13", to: "2026-12-19" });
    expect(stateOf(g20, at("2026-12-14"))).toBe("on");
    expect(stateOf(g20, at("2026-12-13"))).toBe("on");
    expect(stateOf(g20, at("2026-12-17"))).toBe("harvest");
    expect(stateOf(g20, at("2026-12-20"))).toBe("past");
    expect(stateOf(byId("g20-2027"), at("2027-10-01"))).toBe("soon");
    expect(stateOf(byId("g20-2027"), at("2027-06-01"))).toBe("later");
    expect(countdown(g20, at("2026-12-17"))).toBe("Ended 2 days ago");
    expect(countdown(byId("g20-2027"), at("2027-11-26"))).toBe("Tomorrow");
    expect(whenWords(g20)).toBe("14 to 15 December 2026");
  });

  it("leads the big stories while it is on, and only then", () => {
    expect(liveEvents(at("2026-12-17")).map((e) => e.id)).toEqual(["g20-2026"]);
    expect(liveEvents(at("2027-02-15"))).toEqual([]);
    // A calendar-only event is never a story.
    expect(liveEvents(at("2027-01-26")).map((e) => e.id)).not.toContain("house-returns-2027");
    const news = {
      title: "Trump accuses Canada at G20 summit",
      link: null,
      outlets: ["CBC"],
      articles: [],
      terms: ["g20"],
      keys: ["g20", "trump"],
      politics: 3,
      top: 1,
      score: 9,
      rank: 1,
      taken_at: "2026-12-17T12:00:00Z",
    };
    const other = { ...news, title: "Paul Martin lies in state", keys: ["martin", "state"] };
    const out = withEvents([news, other], at("2026-12-17"));
    expect((out[0] as { event?: { id: string } } | undefined)?.event?.id).toBe("g20-2026");
    expect(out.map((s) => s.title)).not.toContain(news.title);
    expect(out.map((s) => s.title)).toContain(other.title);
    expect(withEvents([news], at("2027-02-15"))).toEqual([news]);
  });

  it("puts a video on it by one strong word or two pair words", () => {
    const g = eventStory(g20, "x");
    expect(onStory("G20 Summit: Plenary Session – Day 2", g)).toBe(true);
    expect(onStory("President Trump Hosts a Press Conference | Doral, FL", g)).toBe(true);
    expect(onStory("Leaders arrive for the Miami summit", g)).toBe(true);
    expect(onStory("Miami weather turns cold", g)).toBe(false);
    const boc = eventStory(byId("boc-2027-01-27"), "x");
    expect(onStory("Bank of Canada holds its key interest rate", boc)).toBe(true);
    expect(onStory("Macklem speaks in Vancouver", boc)).toBe(true);
    expect(onStory("Canada Post strike vote", boc)).toBe(false);
    expect(storyFor("Carney in Toronto", [g])).toBeNull();
  });

  it("tells the editor to harvest it", () => {
    const t = waveText([eventStory(g20, "x")]);
    expect(t).toContain("AN EVENT ON NOW");
    expect(t).toContain("14 to 15 December 2026");
    expect(t).toContain("Every plenary session");
    expect(t).not.toContain("0 outlets");
  });

  it("finds its recordings by title", () => {
    expect(eventTitleSql(g20)?.args).toEqual(["%g20%", "%doral%"]);
    expect(eventTitleSql(byId("house-returns-2027"))).toBeNull();
  });
});

describe("before an event", () => {
  it("shows in its run-up, rate decisions only in their last week on Overview", () => {
    const soon = soonEvents(at("2027-01-12")).map((e) => e.id);
    expect(soon).toContain("davos-2027");
    expect(soon).toContain("house-returns-2027");
  });

  it("seeds a research conversation with what to watch and the angles", () => {
    const b = eventBrief(byId("g20-2027"), [{ route: "/articles/x", title: "A piece" }]);
    expect(b).toContain(
      "G20 leaders' summit, Manchester Central, Manchester, 27 to 28 November 2027",
    );
    expect(b).toContain("The Canada, Brazil and Mexico group a year on");
    expect(b).toContain("https://canopticon.com/articles/x");
    expect(b).toContain("Give me the points first");
  });

  it("has its own tab and page", () => {
    expect(TAB_GROUPS.stories.map((t) => t.id)).toContain("events");
    const html = renderEventsPage(
      {
        events: EVENTS,
        names: { cpac: "CPAC", wh: "The White House" },
        off: new Set(["wh"]),
        prep: { "g20-2027": "d1" },
        stats: { "g20-2026": { recordings: 30, read: 12, cuts: 15 } },
        flash: {},
      },
      at("2026-12-17"),
    );
    expect(html).toContain("On now");
    expect(html).toContain("30 recordings on it found, 12 read, 15 cuts.");
    expect(html).toContain("The White House (off)");
    expect(html).toContain('href="/admin/write/d1"');
    expect(html).toContain("Rate decisions");
    expect(html).toContain("Start the research");
  });
});

describe("riding the wave", () => {
  it("ties a cut to another channel's breakout on the same moment", () => {
    const bo = [
      { title: "WATCH: Carney Vs Putin At G20: Canadian PM Hits Back", ratio: 9 },
      { title: "Trump says Canada is ripping us off", ratio: 12 },
    ];
    expect(breakoutFor("Carney speaks directly to Putin at the G20 table", bo)?.ratio).toBe(9);
    // Two common words are not enough.
    expect(breakoutFor("Carney and Trump at dinner", bo)).toBeNull();
  });
});
