// THE GRAPHICS INSIDE PIECES (2026-12-24, the author: "the graphics we did
// make … can be used in the articles (like stats and graphs and stuff) but the
// actual thumbnail is different"). One number from a piece, drawn as lights in
// the dark, with its point said in one plain sentence. It stands above the
// short version, in place of the drawn cover.
//
// The words are text on the page and the marks are drawn in CSS, so on a phone
// the words keep their size and the marks wrap. Every figure shown must be in
// the piece's own text (tests/graphics.test.ts).

import { esc } from "./layout";

type Tone = "teal" | "red" | "blue";

type Common = {
  /** The point, in one sentence a person would say. */
  say: string;
  tone: Tone;
  /** What one mark stands for, and where the figure is from. */
  note: string;
};

export type Graphic = Common &
  (
    | {
        /** Rows on one scale: the longest fills two lines. */
        kind: "rows";
        rows: Array<{ label: string; marks: number; lit?: boolean }>;
      }
    | {
        /** Out of a hundred, side by side. */
        kind: "hundred";
        groups: Array<{ n: number; label: string }>;
      }
    | {
        /** A whole, and the part of it that is lit. */
        kind: "part";
        marks: number;
        lit: number;
        is: string;
        rest: string;
      }
    | {
        /** A handful of things counted one by one, a square each, in groups:
         *  lit, half lit, or an outline. */
        kind: "count";
        groups: Array<{ n: number; label: string; as: "lit" | "half" | "off" }>;
      }
  );

const GRAPHICS: Record<string, Graphic> = {
  "/articles/canadas-climate-loans-and-the-grants-record": {
    kind: "part",
    tone: "teal",
    say: "Almost all of the money in these four climate deals has to be repaid",
    marks: 68,
    lit: 67,
    is: "$673 million has to be repaid",
    rest: "$10 million does not",
    note: "Each bar is about $10 million. From Global Affairs Canada's briefing, November 2025.",
  },
  "/articles/canadas-car-industry-1965-to-2026": {
    kind: "rows",
    tone: "red",
    say: "Canada builds less than half the vehicles it did in 1999",
    rows: [
      { label: "1999: 3.1 million", marks: 31 },
      { label: "2025: 1.2 million", marks: 12, lit: true },
    ],
    note: "Each pair of lights is 100,000 vehicles.",
  },
  "/articles/ending-homelessness-against-the-last-target": {
    kind: "hundred",
    tone: "blue",
    say: "With an apartment and a support team, twice as many people stayed housed",
    groups: [
      { n: 62, label: "with a support team" },
      { n: 31, label: "with the usual services" },
    ],
    note: "Homeless people with serious mental illness, housed for all of the last six months of a Canadian study, 2009 to 2013.",
  },
  "/articles/ontarios-payments-to-car-and-battery-makers": {
    kind: "rows",
    tone: "teal",
    say: "Ontario has paid NextStar more than any other car or battery maker",
    rows: [
      { label: "NextStar Energy: $611.4 million", marks: 31, lit: true },
      { label: "City of St. Thomas, for Volkswagen's site: $367.6 million", marks: 18 },
      { label: "General Motors of Canada: $178.2 million", marks: 9 },
    ],
    note: "Each pair of lights is about $20 million, paid from 2022-23 to 2025-26. From Ontario's Public Accounts.",
  },
  "/articles/india-trade-deals-and-mobility": {
    kind: "rows",
    tone: "blue",
    say: "The places in India's trade deals are few beside the people Canada already takes",
    rows: [
      { label: "Economic immigrants from India to Canada in 2025: 68,085", marks: 38 },
      { label: "The largest yearly quota in India's trade deals: 1,800", marks: 1, lit: true },
    ],
    note: "Each pair of lights is about 1,800 people.",
  },
  "/articles/ontario-gig-minimum-wage-against-driver-earnings": {
    kind: "rows",
    tone: "red",
    say: "Ontario's minimum for gig drivers is about half of what they already grossed",
    rows: [
      { label: "Grossed per hour with a passenger or on the way to one: $33.18", marks: 33 },
      { label: "Ontario's minimum for that hour: $17.60", marks: 18, lit: true },
      { label: "Kept per hour logged in, after costs: $5.97", marks: 6 },
    ],
    note: "Each pair of lights is about $1. The median Toronto ride-hail driver, January to April 2024.",
  },
  "/articles/cochrane-insufficient-evidence-a-decade-on": {
    kind: "count",
    tone: "blue",
    say: "Three of 13 medical questions left open in 2013 have been answered since",
    groups: [
      { n: 3, label: "answered by trials since", as: "lit" },
      { n: 5, label: "partly answered", as: "half" },
      { n: 5, label: "still open", as: "off" },
    ],
    note: "Each square is one Cochrane review from 2013 that found insufficient evidence.",
  },
  "/articles/nice-research-recommendations-a-decade-on": {
    kind: "count",
    tone: "teal",
    say: "Two of the 18 research questions NICE asked in 2014 have been answered",
    groups: [
      { n: 2, label: "answered by trials since", as: "lit" },
      { n: 6, label: "partly answered", as: "half" },
      { n: 10, label: "still open", as: "off" },
    ],
    note: "Each square is one research question from four NICE guidelines published in 2014.",
  },
  "/articles/screening-questions-the-task-force-left-open": {
    kind: "count",
    tone: "red",
    say: "One of 14 open screening questions has been answered",
    groups: [
      { n: 1, label: "answered by a trial since", as: "lit" },
      { n: 5, label: "partly answered", as: "half" },
      { n: 8, label: "still open", as: "off" },
    ],
    note: "Each square is one question the US Preventive Services Task Force left open between 2011 and 2018.",
  },
  "/articles/patient-research-priorities-a-decade-on": {
    kind: "count",
    tone: "blue",
    say: "Half of what patients asked a decade ago now has a clear answer",
    groups: [
      { n: 8, label: "answered", as: "lit" },
      { n: 5, label: "partly answered", as: "half" },
      { n: 3, label: "still open", as: "off" },
    ],
    note: "Each square is one of 16 treatment questions ranked by patients, carers and clinicians between 2010 and 2016.",
  },
  "/articles/which-open-questions-get-answered": {
    kind: "hundred",
    tone: "teal",
    say: "Open questions about a drug get answered. Most of the others do not",
    groups: [
      { n: 50, label: "drug and supplement questions were answered" },
      { n: 10, label: "or so of the other questions were" },
    ],
    note: "61 medical questions listed as open between 2010 and 2018.",
  },
  "/articles/pay-on-proof": {
    kind: "part",
    tone: "teal",
    say: "Wisconsin paid only for the jobs Foxconn delivered",
    marks: 68,
    lit: 1,
    is: "About $37.4 million awarded by the end of 2021",
    rest: "Nearly $3 billion offered in 2017",
    note: "The whole is the 2017 offer, and one bar is lit.",
  },
  "/articles/temporary-residents-five-per-cent-target": {
    kind: "rows",
    tone: "red",
    say: "To meet the 5% goal, more people would have to leave each quarter than in any quarter since 2021",
    rows: [
      { label: "Needed each quarter to the end of 2027: about 215,000", marks: 43, lit: true },
      { label: "The most in any quarter, in 2024: 183,874", marks: 37 },
      { label: "The latest quarter: 138,913", marks: 28 },
    ],
    note: "Each pair of lights is about 5,000 people leaving the count of temporary residents. The series begins in July 2021.",
  },
  "/articles/four-years-of-growth-from-more-people": {
    kind: "rows",
    tone: "blue",
    say: "Canada's economy grew no faster than its population",
    rows: [
      { label: "Real GDP: up 7.2%", marks: 36, lit: true },
      { label: "Population: up 7.3%", marks: 37 },
    ],
    note: "Each pair of lights is about a fifth of a per cent, over the four years to the third quarter of 2026.",
  },
  "/articles/the-2024-subsidy-jump": {
    kind: "rows",
    tone: "teal",
    say: "Almost all of the 2024 jump came in three months",
    rows: [
      { label: "January to March: $31.0 billion", marks: 31, lit: true },
      { label: "April to June: $1.0 billion", marks: 1 },
      { label: "July to September: $1.1 billion", marks: 1 },
      { label: "October to December: $1.5 billion", marks: 2 },
    ],
    note: "Each pair of lights is about $1 billion of federal capital transfers to business in 2024.",
  },
  "/articles/who-runs-on-public-money": {
    kind: "part",
    tone: "red",
    say: "Very little of the money promised for batteries has been paid",
    marks: 68,
    lit: 3,
    is: "$1.26 billion paid to March 2026",
    rest: "$30.7 billion promised",
    note: "The whole is everything promised to the battery supply chain, and three bars are lit.",
  },
  "/articles/temporary-support-checked": {
    kind: "count",
    tone: "blue",
    say: "Six of fifteen temporary supports were extended or made permanent",
    groups: [
      { n: 6, label: "extended or made permanent", as: "lit" },
      { n: 3, label: "ran past the end date, then ended", as: "half" },
      { n: 6, label: "ended on schedule or early", as: "off" },
    ],
    note: "Each square is one support a government in Canada announced with an end date.",
  },
  "/articles/what-stellantis-owes-for-brampton": {
    kind: "rows",
    tone: "red",
    say: "Stellantis has offered back about a tenth of what Ottawa paid it",
    rows: [
      { label: "Paid by Ottawa to March 2025: $222.4 million", marks: 22 },
      { label: "Offered back by Stellantis: $24 million", marks: 2, lit: true },
    ],
    note: "Each pair of lights is about $10 million.",
  },
  "/articles/budget-2026-numbers-side-by-side": {
    kind: "rows",
    tone: "teal",
    say: "This year's deficit is below the spring plan, and new measures added to it",
    rows: [
      { label: "The spring plan: $65.3 billion", marks: 33 },
      { label: "Before the budget's new measures: $43.8 billion", marks: 22 },
      { label: "The budget: $62.3 billion", marks: 31, lit: true },
    ],
    note: "Each pair of lights is about $2 billion of the 2026-27 deficit. From the Parliamentary Budget Officer.",
  },
  "/articles/ai-forecasts-2016-checked-2026": {
    kind: "part",
    tone: "blue",
    say: "Of 32 tasks researchers made forecasts for in 2016, AI can now do 14",
    marks: 32,
    lit: 14,
    is: "14 done",
    rest: "The rest partly done or not done",
    note: "Each bar is one task.",
  },
  "/articles/federal-sunset-clauses-checked": {
    kind: "count",
    tone: "teal",
    say: "Five of eight federal laws with an end date did end, on time or sooner",
    groups: [
      { n: 5, label: "ended on time or early", as: "lit" },
      { n: 2, label: "renewed or extended", as: "half" },
      { n: 1, label: "removed before its date", as: "off" },
    ],
    note: "Each square is one federal law with a clause that ends it.",
  },
  "/articles/three-immigration-reversals-checked": {
    kind: "rows",
    tone: "blue",
    say: "Canada admitted fewer permanent residents in 2025 than in 2024, and more than in 2015",
    rows: [
      { label: "2006: 251,640", marks: 25 },
      { label: "2015: 271,845", marks: 27 },
      { label: "2024: 483,640", marks: 48 },
      { label: "2025: 393,770", marks: 39, lit: true },
    ],
    note: "Each pair of lights is about 10,000 people.",
  },
  "/articles/ai-finds-flaws-in-hours": {
    kind: "rows",
    tone: "red",
    say: "Attackers used to take two months to use a new software flaw. Now they take days",
    rows: [
      { label: "2018 and 2019: 63 days", marks: 32 },
      { label: "2020 to early 2021: 44 days", marks: 22 },
      { label: "2021 and 2022: 32 days", marks: 16 },
      { label: "2023: five days", marks: 3, lit: true },
    ],
    note: "Each pair of lights is about two days, from a flaw being made public to its first use. Averages from Mandiant.",
  },
  "/articles/canada-world-bank-climate-fund-loans": {
    kind: "part",
    tone: "blue",
    say: "Most of Canada's $180 million for the climate fund is for loans",
    marks: 36,
    lit: 34,
    is: "$170 million is for loans",
    rest: "$10 million is for grants",
    note: "Each bar is $5 million.",
  },
  "/articles/global-affairs-program-list": {
    kind: "rows",
    tone: "red",
    say: "Global Affairs went from 43 programs to 8 in one year",
    rows: [
      { label: "2024-25: 43 programs", marks: 43 },
      { label: "2025-26: 8 programs", marks: 8, lit: true },
    ],
    note: "Each pair of lights is one program on the department's list.",
  },
  "/articles/slopaganda-and-reach": {
    kind: "rows",
    tone: "blue",
    say: "AI fakes were far more of the images than of the views",
    rows: [
      { label: "Share of the election images: 7.9%", marks: 16 },
      { label: "Share of the views: 0.5%", marks: 1, lit: true },
    ],
    note: "Each pair of lights is about half a per cent. Images collected on X in the last week of the 2025 federal election.",
  },
  "/articles/ai-mathematics-was-it-open": {
    kind: "count",
    tone: "teal",
    say: "Eight of the 13 problems the AI worked on had already been solved",
    groups: [
      { n: 8, label: "already solved in earlier papers", as: "lit" },
      { n: 5, label: "what looked like new solutions", as: "half" },
    ],
    note: "Each square is one problem listed as open that a Google DeepMind team addressed.",
  },
  "/articles/coal-export-ban-and-the-vista-mine": {
    kind: "rows",
    tone: "red",
    say: "The coal Canada ships abroad makes three times the emissions of the coal power left at home",
    rows: [
      { label: "Coal power in Canada: 14 million tonnes", marks: 14 },
      {
        label: "Coal shipped from Canada and burned abroad: 42 million tonnes",
        marks: 42,
        lit: true,
      },
    ],
    note: "Each pair of lights is a million tonnes of emissions in 2024.",
  },
  "/articles/topping-up-low-wages-in-canada": {
    kind: "part",
    tone: "teal",
    say: "About 9% of the people entitled to the Canada Workers Benefit miss out",
    marks: 68,
    lit: 6,
    is: "About 9% never file a tax return",
    rest: "The rest are reached through the tax system",
    note: "The whole is everyone entitled to the benefit.",
  },
  "/articles/the-cosign-problem": {
    kind: "hundred",
    tone: "blue",
    say: "Asked to persuade the other side, most people argued from their own side's values",
    groups: [
      { n: 74, label: "liberals wrote in their own side's values" },
      { n: 9, label: "wrote in the other side's values" },
    ],
    note: "Among the conservatives it was about 70% and 8%. From Feinberg and Willer's experiments.",
  },
  "/articles/section-107-referrals-checked": {
    kind: "rows",
    tone: "red",
    say: "The referrals made before a stoppage were settled in days. The rest took months or years",
    rows: [
      { label: "West Coast ports, before a stoppage: 6 days", marks: 1, lit: true },
      { label: "WestJet, before a stoppage: 15 days", marks: 1, lit: true },
      { label: "CN: 228 days", marks: 11 },
      { label: "Canada Post: 535 days", marks: 27 },
      { label: "Port of Montreal: 703 days", marks: 35 },
    ],
    note: "Each pair of lights is up to 20 days, from the referral to a contract.",
  },
  "/articles/a-third-of-the-places": {
    kind: "rows",
    tone: "teal",
    say: "India sends about three times as many economic immigrants as the next country",
    rows: [
      { label: "India: 30.2%", marks: 30, lit: true },
      { label: "Cameroon: 9.4%", marks: 9 },
      { label: "The Philippines: 7.7%", marks: 8 },
    ],
    note: "Each pair of lights is about one in a hundred of Canada's economic immigrants in 2025.",
  },
  "/articles/ottawa-targets-follow-results": {
    kind: "rows",
    tone: "blue",
    say: "After a miss, Ottawa lowers the next target more than twice as often as it raises it",
    rows: [
      { label: "Missed, and the next target was eased: 15.0%", marks: 15, lit: true },
      { label: "Missed, and the next target was raised: 6.5%", marks: 7 },
    ],
    note: "Each pair of lights is about one missed target in a hundred. The others were left where they were.",
  },
  "/articles/west-coast-lng-nineteen-billion": {
    kind: "part",
    tone: "teal",
    say: "Two-thirds of the capacity in the report is already running or committed",
    marks: 50,
    lit: 33,
    is: "33.1 million tonnes running or committed",
    rest: "The rest of the 50 million is undecided",
    note: "Each bar is about a million tonnes a year.",
  },
  "/articles/rumble-users-per-person": {
    kind: "rows",
    tone: "red",
    say: "Rumble counts almost five users for every American who says they use it",
    rows: [
      { label: "Rumble: 4.8 counted for each", marks: 48, lit: true },
      { label: "Pinterest: about 1.1 counted for each", marks: 11 },
    ],
    note: "Ten pairs of lights are one counted user.",
  },
  "/articles/car-deals-ottawa-and-ontario-split": {
    kind: "rows",
    tone: "teal",
    say: "In the first year of Toyota's payments, Ottawa paid its whole share and Ontario about a third",
    rows: [
      { label: "Ottawa paid 100% of what it promised", marks: 20 },
      { label: "Ontario paid 36%", marks: 7, lit: true },
    ],
    note: "Each pair of lights is about 5% of the government's own promise to Toyota.",
  },
  "/articles/what-ten-clean-checks-prove": {
    kind: "rows",
    tone: "blue",
    say: "Ten clean checks leave room for an error in every four answers",
    rows: [
      { label: "After 10 clean checks: up to 25.9% could be wrong", marks: 26, lit: true },
      { label: "After 30: up to 9.5%", marks: 10 },
      { label: "After 200: up to 1.5%", marks: 2 },
    ],
    note: "Each pair of lights is about one wrong answer in a hundred, at 95% confidence.",
  },
  "/articles/fred-hutch-hsv-gene-therapy-in-2026": {
    kind: "hundred",
    tone: "red",
    say: "The gene therapy cleared far less of the virus in guinea pigs than in mice",
    groups: [
      { n: 97, label: "of the hidden virus cleared in mice, at best" },
      { n: 30, label: "or more, cleared in guinea pigs" },
    ],
    note: "Guinea pigs relapse the way people do. No human trial has been filed.",
  },
  "/articles/defence-money-up-reserves-cut": {
    kind: "part",
    tone: "blue",
    say: "More than half of National Defence's increase is the Coast Guard, moved from another department",
    marks: 68,
    lit: 37,
    is: "$4,089.2 million came with the Coast Guard",
    rest: "Everything else in the $7,538.2 million",
    note: "The whole is the increase in National Defence's spending authorities, from its own quarterly report.",
  },
};

export const graphicFor = (route: string): Graphic | null =>
  Object.hasOwn(GRAPHICS, route) ? (GRAPHICS[route] as Graphic) : null;

export const graphicRoutes = (): string[] => Object.keys(GRAPHICS);

/** Which of a hundred windows are lit: scattered, and the same every time. */
export function litOf(n: number, of = 100): boolean[] {
  const order = Array.from({ length: of }, (_, i) => i);
  let seed = 7 + n;
  for (let i = of - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j] as number, order[i] as number];
  }
  const on = new Set(order.slice(0, n));
  return Array.from({ length: of }, (_, i) => on.has(i));
}

const marks = (lit: boolean[]) => lit.map((l) => (l ? "<b></b>" : "<i></i>")).join("");

function body(g: Graphic): string {
  if (g.kind === "rows") {
    const most = Math.max(...g.rows.map((r) => r.marks));
    return g.rows
      .map(
        (r) =>
          `<p class="gfx-l${r.lit ? "" : " dim"}">${esc(r.label)}</p><span class="gfx-row${r.lit ? " lit" : ""}" style="--n:${most + (most % 2)}" aria-hidden="true">${"<i></i>".repeat(r.marks)}</span>`,
      )
      .join("");
  }
  if (g.kind === "hundred")
    return `<div class="gfx-hs">${g.groups
      .map(
        (h) =>
          `<div><span class="gfx-h" aria-hidden="true">${marks(litOf(h.n))}</span><p class="gfx-n">${h.n} in 100</p><p class="gfx-w">${esc(h.label)}</p></div>`,
      )
      .join("")}</div>`;
  if (g.kind === "count")
    return `<span class="gfx-c" aria-hidden="true">${g.groups
      .map((c) => `<i class="${c.as}"></i>`.repeat(c.n))
      .join("")}</span><ul class="gfx-k">${g.groups
      .map(
        (c) => `<li><i class="${c.as}" aria-hidden="true"></i><b>${c.n}</b> ${esc(c.label)}</li>`,
      )
      .join("")}</ul>`;
  return `<span class="gfx-p" aria-hidden="true">${marks(
    Array.from({ length: g.marks }, (_, i) => i < g.lit),
  )}</span><div class="gfx-two"><p class="gfx-l">${esc(g.is)}</p><p class="gfx-l dim">${esc(g.rest)}</p></div>`;
}

export function graphicHtml(route: string): string {
  const g = graphicFor(route);
  if (!g) return "";
  return `<figure class="gfx ${g.tone}"><p class="gfx-s">${esc(g.say)}</p>${body(g)}<figcaption>${esc(g.note)}</figcaption></figure>`;
}

export const GRAPHICS_CSS = `
.gfx { --lit: #fff; --glow: #2c5ccd; --soft: #deeaff; --off: rgba(255, 255, 255, .09); --bg: #050c24; position: relative; margin: 0 0 12px; padding: 34px 36px 28px; border-radius: 18px; overflow: hidden; background: radial-gradient(120% 90% at 20% 0%, color-mix(in srgb, var(--glow) 20%, var(--bg)), var(--bg) 70%); color: #fff; }
.gfx.teal { --glow: #0080a0; --soft: #aaf0fa; --bg: #03141f; }
.gfx.red { --glow: #d6182c; --soft: #ffc4c4; --bg: #1a0407; }
.gfx.blue { --glow: #2c5ccd; --soft: #deeaff; --bg: #050c24; }
.prose .gfx p, .gfx p { margin: 0; color: inherit; }
.prose .gfx .gfx-s { max-width: 19em; margin-bottom: 26px; font-size: clamp(25px, 3.1vw, 36px); line-height: 1.08; font-weight: 650; letter-spacing: -.035em; text-wrap: balance; }
.prose .gfx .gfx-l { font-size: clamp(19px, 2.1vw, 25px); line-height: 1.2; font-weight: 600; letter-spacing: -.02em; }
.prose .gfx .gfx-l.dim, .prose .gfx .gfx-w { color: var(--soft); }
.gfx-row { display: grid; grid-template-columns: repeat(calc(var(--n) / 2), minmax(0, 1fr)); row-gap: 10px; margin: 14px 0 28px; }
.gfx-row:last-of-type { margin-bottom: 6px; }
.gfx-row i { --pair: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 20'%3E%3Ccircle cx='8' cy='10' r='6'/%3E%3Ccircle cx='24' cy='10' r='6'/%3E%3C/svg%3E"); aspect-ratio: 2 / 1; background: color-mix(in srgb, var(--glow) 82%, #000); -webkit-mask: var(--pair) center / 100% 100% no-repeat; mask: var(--pair) center / 100% 100% no-repeat; }
.gfx-row.lit { filter: drop-shadow(0 0 6px var(--glow)) drop-shadow(0 0 3px var(--glow)); }
.gfx-row.lit i { background: #fff; }
.gfx-hs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 44px; }
.gfx-h { display: grid; grid-template-columns: repeat(20, minmax(0, 1fr)); gap: 5px 4px; }
.gfx-h b, .gfx-h i { aspect-ratio: 3 / 5; border-radius: 1px; background: var(--off); }
.gfx-h b { background: #f4f7ff; filter: drop-shadow(0 0 5px var(--glow)); }
.prose .gfx .gfx-n { margin-top: 18px; font-size: clamp(30px, 4vw, 46px); line-height: 1; font-weight: 700; letter-spacing: -.04em; }
.prose .gfx .gfx-w { margin-top: 7px; font-size: clamp(16px, 1.7vw, 20px); line-height: 1.25; }
.gfx-p { display: grid; grid-template-columns: repeat(34, minmax(0, 1fr)); gap: 9px 6px; margin-bottom: 22px; }
.gfx-p b, .gfx-p i { height: 62px; border-radius: 1px; }
.gfx-p b { background: linear-gradient(#fff, var(--soft) 45%, var(--glow)); }
.gfx-p i { border: 2px solid var(--soft); box-sizing: border-box; }
.gfx-c { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 26px; }
.gfx-c i { width: 60px; aspect-ratio: 1; }
.gfx-c i, .gfx-k i { border-radius: 14%; box-sizing: border-box; }
.gfx i.lit { background: linear-gradient(150deg, #fff 30%, var(--soft)); filter: drop-shadow(0 0 7px var(--glow)); }
.gfx i.half { background: var(--glow); }
.gfx i.off { border: 1.5px solid var(--soft); opacity: .55; }
.prose .gfx .gfx-k, .gfx-k { list-style: none; margin: 0; padding: 0; display: grid; gap: 9px; font-size: clamp(17px, 1.9vw, 21px); line-height: 1.25; }
.prose .gfx .gfx-k li, .gfx-k li { display: grid; grid-template-columns: 16px auto 1fr; gap: 0 11px; align-items: baseline; margin: 0; padding: 0; color: var(--soft); }
.gfx-k li::before { content: none !important; }
.gfx-k i { width: 16px; height: 16px; align-self: center; }
.gfx-k b { color: #fff; font-weight: 700; font-variant-numeric: tabular-nums; }
.gfx-two { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 24px; }
.gfx figcaption { margin-top: 24px; font-size: var(--t-sm); line-height: 1.45; color: rgba(255, 255, 255, .66); }
@media (max-width: 640px) {
  .gfx { padding: 24px 20px 20px; border-radius: 16px; }
  .prose .gfx .gfx-s { margin-bottom: 20px; }
  .gfx-row { row-gap: 7px; }
  .gfx-hs { gap: 22px; }
  .gfx-h { grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 4px; }
  .gfx-h b, .gfx-h i { aspect-ratio: 1; }
  .gfx-p { grid-template-columns: repeat(17, minmax(0, 1fr)); gap: 7px 5px; }
  .gfx-p b, .gfx-p i { height: 40px; }
  .gfx-p i { border-width: 1.5px; }
  .gfx-c { gap: 9px; }
  .gfx-c i { width: 38px; }
}
@media (forced-colors: active) { .gfx b, .gfx i { forced-color-adjust: none; } }
`;
