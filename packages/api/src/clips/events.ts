// The event radar (2026-12-16, the author, after the G20 in Miami: "for the
// next 'big event' thing we should be on it… primed and readying our sources
// and our angles before then and then we really harvest that"). A list of the
// dated events ahead, each with its dates, what to watch, the sources that
// carry it, the words that mark a video or clip as on it, and the angles to
// prepare.
//
// Before an event (its `before` days) it shows on Overview's Coming up and on
// Admin's Events tab, with a button that starts the research. While it is on
// (a day before it starts to its `after` days after it ends) an event with
// words is treated as the biggest story of the day (`withEvents` in
// bigtoday.ts): its videos are downloaded first and past a channel's daily
// allowance (EVENT_EXTRA in watch.ts), the editor is told it is on and plans
// it from the wave's lower bar, and its cuts get the wave's timing points and
// posting room. Every date here was checked at its source when written; an
// event whose date is not set yet is left out until it is.
//
// This module imports nothing from the clipper, so bigtoday.ts can use it.

export type EventKind =
  | "Summit"
  | "Central bank"
  | "Parliament"
  | "Conference"
  | "Budget"
  | "Election";

export interface ClipEvent {
  id: string;
  name: string;
  kind: EventKind;
  /** First and last day, YYYY-MM-DD, local to the event. */
  start: string;
  end: string;
  where: string;
  /** One plain line: why it matters here. */
  why: string;
  /** A word alone enough to put a video or clip on the event (stemmed as
   *  bigtoday's wordsOf stems: "g20", "davos", "macklem"). Empty: the event is
   *  on the calendar only and never treated as a story. */
  strong: string[];
  /** Words that put a text on the event when two of them appear together. */
  pairs: string[];
  /** CLIP_SOURCES keys that carry it. */
  sources: string[];
  /** What to look for, plainly: the long sessions, the press conferences. */
  watch: string[];
  /** Angles to prepare before it starts. */
  angles: string[];
  /** The official page. */
  link: string;
  /** Days before the start it shows as coming up (default 21). */
  before?: number;
  /** Days after the end it is still harvested (default 3: late uploads). */
  after?: number;
  /** Said when something about it is not settled. */
  note?: string;
}

const BOC_WATCH = [
  "The decision at 9:45 am and the Governor's press conference at 10:30 am, whole",
  "The Governor's hard answers: on jobs, on which inflation counts, on what comes next",
];
const BOC_ANGLES = [
  "The rate against the inflation measures the Bank says it watches (total CPI, CPI-trim, CPI-median)",
  "Whether the Governor still names maximum sustainable employment, as the 2026 mandate's wording changed",
];

/** One Bank of Canada decision day; `mpr` when the Monetary Policy Report comes with it. */
function boc(day: string, mpr: boolean): ClipEvent {
  return {
    id: `boc-${day}`,
    name: `Bank of Canada rate decision${mpr ? " and Monetary Policy Report" : ""}`,
    kind: "Central bank",
    start: day,
    end: day,
    where: "Ottawa",
    why: "Every mortgage and loan in the country follows it, and the Governor answers questions for an hour.",
    strong: ["macklem", "boc"],
    pairs: ["bank", "canada", "rate", "interest", "inflation"],
    sources: ["boc", "cpac"],
    watch: BOC_WATCH,
    angles: BOC_ANGLES,
    link: "https://www.bankofcanada.ca/press/upcoming-events/",
    before: 7,
    after: 1,
  };
}

/** One Federal Reserve decision, its press conference on the second day. */
function fomc(start: string, end: string): ClipEvent {
  return {
    id: `fomc-${end}`,
    name: "US Federal Reserve rate decision",
    kind: "Central bank",
    start,
    end,
    where: "Washington",
    why: "What the Fed does moves the Canadian dollar and the Bank of Canada's room to act.",
    strong: ["fomc", "warsh"],
    pairs: ["federal", "reserve", "fed", "rate", "inflation"],
    sources: ["fed"],
    watch: ["The Chair's press conference on the second day, whole"],
    angles: ["What the Chair says about tariffs, prices and Canada"],
    link: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
    before: 5,
    after: 1,
  };
}

/** The radar, soonest first once sorted. Sources for the dates: the G20
 *  Research Group and gov.uk (G20), davos.ch (Davos), the Bank of Canada's
 *  2027 schedule (bankofcanada.ca, July 2026), the Federal Reserve's 2027
 *  calendar (12 November 2026), the House of Commons' return (HOUSE_RETURNS). */
export const EVENTS: ClipEvent[] = [
  {
    id: "g20-2026",
    name: "G20 leaders' summit",
    kind: "Summit",
    start: "2026-12-14",
    end: "2026-12-15",
    where: "Trump National Doral, Miami",
    why: "Carney, Trump, Putin, Xi and Modi at one table, with long plenary sessions on camera.",
    strong: ["g20", "doral"],
    pairs: ["miami", "summit", "plenary", "leaders", "mar-a-lago"],
    sources: ["cpac", "wh", "pmo", "cbc", "ctv", "global"],
    watch: [
      "Every plenary session, whole (CPAC and the White House both post them)",
      "Each leader's closing press conference, Trump's in Doral above all",
      "Bilateral meetings and signing ceremonies with remarks",
    ],
    angles: [
      "Carney's fiscal claims at the table against his own budget (the piece is written)",
      "What Carney said to Putin about the UN Charter",
      "Tariffs: what was said in the room and what was not",
    ],
    link: "https://g20.utoronto.ca/summits/2026miami.html",
    after: 4,
  },
  {
    id: "davos-2027",
    name: "World Economic Forum, Davos",
    kind: "Conference",
    start: "2027-01-18",
    end: "2027-01-22",
    where: "Davos, Switzerland",
    why: "Leaders' set-piece speeches and panels; Carney's 2026 Davos speech drew a standing ovation.",
    strong: ["davos", "wef"],
    pairs: ["world", "economic", "forum"],
    sources: ["pmo", "cpac", "eu", "wh"],
    watch: [
      "Every Canadian minister's and Carney's speech or panel, whole",
      "Trump's and von der Leyen's speeches",
    ],
    angles: [
      "A year on from 'This fiction was useful': what Carney promised in Davos in 2026 and what followed",
    ],
    link: "https://www.davos.ch/en/experience/events/world-economic-forum-annual-meeting-2027",
  },
  {
    id: "house-returns-2027",
    name: "The House of Commons returns",
    kind: "Parliament",
    start: "2027-01-25",
    end: "2027-01-29",
    where: "Ottawa",
    why: "The first Question Periods after six weeks away: every party's opening lines for the winter sitting.",
    strong: [],
    pairs: [],
    sources: ["house", "senate", "committees"],
    watch: ["Each day's Question Period, as every sitting day"],
    angles: ["What each party said before the break that it will be asked about now"],
    link: "https://www.ourcommons.ca/en/sitting-calendar",
    before: 14,
  },
  fomc("2027-01-26", "2027-01-27"),
  boc("2027-01-27", true),
  boc("2027-03-03", false),
  fomc("2027-03-16", "2027-03-17"),
  boc("2027-04-28", true),
  fomc("2027-04-27", "2027-04-28"),
  boc("2027-06-02", false),
  fomc("2027-06-08", "2027-06-09"),
  boc("2027-07-21", true),
  fomc("2027-07-27", "2027-07-28"),
  boc("2027-09-08", false),
  fomc("2027-09-14", "2027-09-15"),
  boc("2027-10-27", true),
  fomc("2027-11-16", "2027-11-17"),
  {
    id: "g20-2027",
    name: "G20 leaders' summit",
    kind: "Summit",
    start: "2027-11-27",
    end: "2027-11-28",
    where: "Manchester Central, Manchester",
    why: "The UK hosts. The summit after Miami: what each leader promised there is on the record.",
    strong: ["g20"],
    pairs: ["manchester", "summit", "plenary", "leaders", "burnham"],
    sources: ["cpac", "pmo", "wh", "eu", "cbc", "ctv", "global"],
    watch: [
      "Every plenary session, whole",
      "Each leader's closing press conference",
      "Carney's bilateral meetings with remarks",
    ],
    angles: [
      "What Canada said at Miami (spending, the civil service, AI security) against the year since",
      "The Canada, Brazil and Mexico group a year on",
    ],
    link: "https://www.gov.uk/government/news/manchester-to-host-world-leaders-at-the-2027-g20-summit",
    before: 60,
    after: 4,
  },
  boc("2027-12-08", false),
];

/** Today in Ottawa, YYYY-MM-DD. */
export const localDay = (now: Date) =>
  now.toLocaleDateString("en-CA", { timeZone: "America/Toronto" });

const shift = (day: string, days: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + days * 86400_000).toISOString().slice(0, 10);

/** The days it is treated as on: from the day before it starts to `after`
 *  days after it ends. */
export function windowOf(e: ClipEvent): { from: string; to: string } {
  return { from: shift(e.start, -1), to: shift(e.end, e.after ?? 3) };
}

export function stateOf(
  e: ClipEvent,
  now = new Date(),
): "on" | "harvest" | "soon" | "later" | "past" {
  const d = localDay(now);
  const w = windowOf(e);
  if (d > w.to) return "past";
  if (d >= e.start && d <= e.end) return "on";
  if (d >= w.from && d <= w.to) return d > e.end ? "harvest" : "on";
  return d >= shift(e.start, -(e.before ?? 21)) ? "soon" : "later";
}

/** Events treated as stories now: in their window, with words. */
export function liveEvents(now = new Date(), list = EVENTS): ClipEvent[] {
  return list.filter((e) => e.strong.length > 0 && ["on", "harvest"].includes(stateOf(e, now)));
}

/** Events in their run-up (to show on Overview), soonest first. */
export function soonEvents(now = new Date(), list = EVENTS): ClipEvent[] {
  return byStart(list.filter((e) => stateOf(e, now) === "soon"));
}

export const byStart = (list: ClipEvent[]) =>
  [...list].sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));

/** Whole days until it starts (0 on the day; negative once begun). */
export function daysUntil(e: ClipEvent, now = new Date()): number {
  return Math.round(
    (Date.parse(`${e.start}T12:00:00Z`) - Date.parse(`${localDay(now)}T12:00:00Z`)) / 86400_000,
  );
}

const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
/** "14 to 15 December 2026", "27 January 2027". */
export function whenWords(e: Pick<ClipEvent, "start" | "end">): string {
  const [ys, ms, ds] = e.start.split("-").map(Number) as [number, number, number];
  const [ye, me, de] = e.end.split("-").map(Number) as [number, number, number];
  const m = (n: number) => MONTHS[n - 1] ?? "";
  if (e.start === e.end) return `${ds} ${m(ms)} ${ys}`;
  if (ys === ye && ms === me) return `${ds} to ${de} ${m(me)} ${ye}`;
  if (ys === ye) return `${ds} ${m(ms)} to ${de} ${m(me)} ${ye}`;
  return `${ds} ${m(ms)} ${ys} to ${de} ${m(me)} ${ye}`;
}

/** "in 12 days", "tomorrow", "on now", "ended 2 days ago". */
export function countdown(e: ClipEvent, now = new Date()): string {
  const s = stateOf(e, now);
  const d = daysUntil(e, now);
  if (d > 0) return d === 1 ? "Tomorrow" : `In ${d} days`;
  if (s === "on") return "On now";
  if (s === "harvest" || s === "past") {
    const ago = Math.round(
      (Date.parse(`${localDay(now)}T12:00:00Z`) - Date.parse(`${e.end}T12:00:00Z`)) / 86400_000,
    );
    return ago <= 0 ? "Ends today" : `Ended ${ago === 1 ? "yesterday" : `${ago} days ago`}`;
  }
  return d === 1 ? "Tomorrow" : `In ${d} days`;
}

/** The first message of the research conversation an event starts. Pure. */
export function eventBrief(
  e: ClipEvent,
  pieces: Array<{ route: string; title: string }>,
  site = "https://canopticon.com",
): string {
  return [
    `Prepare for an event on the radar: ${e.name}, ${e.where}, ${whenWords(e)}.`,
    "",
    `Why it matters here: ${e.why}`,
    ...(e.note ? ["", `Not settled yet: ${e.note}`] : []),
    "",
    "What the clipper will watch for:",
    ...e.watch.map((w) => `- ${w}`),
    "",
    "Angles to prepare:",
    ...e.angles.map((a) => `- ${a}`),
    ...(pieces.length
      ? [
          "",
          "What this site has already published that bears on it:",
          ...pieces.map((p) => `- ${p.title}: ${site}${p.route}`),
        ]
      : []),
    "",
    `Official page: ${e.link}`,
    "",
    "Research what will be on the table and the record the people at it bring: what they promised, what they said last time, the figures that will be quoted and where they come from. Name the questions worth asking on camera and the claims worth checking the moment they are made. Give me the points first, before writing anything long.",
  ].join("\n");
}

/** The SQL that finds an event's recordings by their titles: any strong word.
 *  Null for an event on the calendar only. Pure. */
export function eventTitleSql(e: ClipEvent): { where: string; args: string[] } | null {
  if (!e.strong.length) return null;
  return {
    where: `(${e.strong.map(() => "lower(s.title) LIKE ?").join(" OR ")})`,
    args: e.strong.map((w) => `%${w.toLowerCase()}%`),
  };
}
