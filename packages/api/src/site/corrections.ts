// The corrections ledger (2026-12-04, the top pick harvested from the author's
// report The Mechanics of Uncaptured Dissent: a voice that corrects itself in
// public, with dates). Every correction, replacement, retitling and
// withdrawal of a published piece, newest first. Served at /corrections, and
// each corrected piece that is still at its address carries a line pointing
// here. Add an entry whenever a published piece is corrected, replaced,
// retitled or withdrawn; tests/corrections.test.ts checks every route.
// Ordinary revisions that add material (a second pass, a new section) are
// not corrections and are not listed.

export type CorrectionKind = "Corrected" | "Replaced" | "Retitled" | "Withdrawn";

export interface Correction {
  /** ISO date the change went live. */
  date: string;
  kind: CorrectionKind;
  /** The piece's title as it stands (or stood, if withdrawn). */
  title: string;
  /** Where it lives now; absent when a withdrawn piece is no longer served. */
  route?: string;
  /** What was wrong or what changed, in plain words. */
  what: string;
}

export const CORRECTIONS: Correction[] = [
  {
    date: "2026-12-23",
    kind: "Corrected",
    title: "Canada's $180 million for a World Bank climate fund",
    route: "/articles/canada-world-bank-climate-fund-loans",
    what: "Said the government's public record leaves out that most of the money is repayable. That is true of the federal grants record. A Global Affairs Canada briefing document for a parliamentary committee appearance in November 2025, before the agreement was signed, calls up to $170 million of it an unconditionally repayable contribution, and it is posted online. The piece now says so and refers to the grants record by name. The figures are unchanged.",
  },
  {
    date: "2026-12-16",
    kind: "Corrected",
    title: "India's share of Canada's economic immigration",
    route: "/articles/a-third-of-the-places",
    what: "Argued that Canada should \"keep visa terms out of trade deals\". Canada's own trade deals already let business people from many partners work here without a Labour Market Impact Assessment, so that was never Canada's practice. The argument now asks for no immigration terms for one country in a trade deal (yearly quotas, set numbers of work visas, post-study rights, working holidays), beyond the business entry Canada gives every partner, and links the new brief on India's trade deals.",
  },
  {
    date: "2026-12-11",
    kind: "Corrected",
    title: "Ottawa's battery bet",
    route: "/articles/ottawas-battery-bet",
    what: 'Said the Brampton plant "has since been sold to Roshel" and, in its table, "Brampton sold to Roshel". Stellantis had agreed to sell it, and the sale never closed: on 11 December Stellantis kept the plant under an agreement with Ottawa, Ontario and Unifor. Both lines now say so.',
  },
  {
    date: "2026-12-10",
    kind: "Replaced",
    title: "The Bank of Canada's interest rate, December 2026",
    route: "/articles/bank-of-canada-mandate-and-the-december-decision",
    what: "Published on 30 November as \"Is the Bank of Canada's 2.5% rate tight or loose? It depends on which inflation counts, and the new mandate changed that,\" before the 9 December decision. Rewritten after the decision around three points: the rate against each measure of inflation, wages against prices month by month (checked against Statistics Canada's tables), and the renewed mandate. It had said hiring fell three months running; November's figures, published 4 December, showed 24,000 jobs added.",
  },
  {
    date: "2026-12-07",
    kind: "Corrected",
    title: "Ottawa's 5% goal for temporary residents",
    route: "/articles/temporary-residents-five-per-cent-target",
    what: "Was \"Temporary residents under 5% by the end of 2027: after September's revision, the count has to fall three times as fast as in its record year.\" Retitled to name the subject and rebuilt around three points: the immigration minister's 26 November projection of 5.5% or less; Statistics Canada's first estimates, which counted expiring permits as departures and overstated the fall by about 330,000 over three quarters against its revised series; and the flows into and out of the count, which show the record fall came from fewer arrivals. The earlier figures are kept.",
  },
  {
    date: "2026-12-07",
    kind: "Corrected",
    title: "Canada's ammunition plants and its own reserve, 2026",
    route: "/articles/rearmament-descended",
    what: "Was \"Rearmament, descended: the shells stalled on metal parts, and the layers below them have few makers.\" Corrected: the piece said the shell build-up stalled at the metal bodies; the inspector general's own table shows 46,000 bodies a month in March 2026 against 36,000 rounds filled, so the filling plants were the tighter limit that month, while officials named the bodies the limiting factor for the 100,000 goal. Rebuilt around Canada: the Ingersoll plant's share of US shell bodies, the Auditor General's October 2026 audit of Canada's own ammunition, and the four resilience agreements with what was paid on them by March 2026. The supply chain below the shell is kept as a table.",
  },
  {
    date: "2026-12-07",
    kind: "Corrected",
    title: "The exponential time hypothesis, 1999 to 2026",
    route: "/articles/after-the-exponential-time-hypothesis",
    what: 'Was "The exponential time hypothesis fell to an algorithm with no use in practice. What stood on it is being moved to a hypothesis from 1990." Retitled to name the subject, and the opening rewritten as three points that lead with the researchers affected. Corrected: the piece had said the hypothesis was "a reason to stop looking"; it now says the hypothesis decided where effort went, in the words of a researcher in the field, since problems that contradicted it waited behind it rather than being abandoned. Added: how each hypothesis in the table fell, and that the papers do not say when work on the new algorithms began. The arXiv year-by-year count moved to the method section; the figures are unchanged.',
  },
  {
    date: "2026-12-07",
    kind: "Corrected",
    title: "India's share of Canada's economic immigration",
    route: "/articles/a-third-of-the-places",
    what: "Retitled from \"A third of the places from one country: India plans its emigration as an export, and Canada should stop letting that plan set its intake,\" and the opening rewritten as three points and the author's view. Corrected: the opening had said the trade deal would make visas for Indian workers and students more predictable; that is what India asks for, and Canada's published objectives promise only to explore easier entry for business people. The body had said India plans the concentration; it now says India plans its emigration, and nothing published shows it planning Canada's intake. The 398 consultation submissions are now described as a letter-writing campaign, as the government's report says. Added: the December 2025 court application to withhold Nijjar trial information, the July 2026 RCMP remark and its scope, India's 2025 study-permit share, the trade-agreement permit route, the applicant pool, Cameroon, the Charter objection and the reasoning for 15%. A sentence about franchises was removed.",
  },
  {
    date: "2026-12-07",
    kind: "Corrected",
    title: "Roshel and the Brampton plant",
    route: "/articles/roshel-and-the-brampton-plant",
    what: "Added that Ontario says the $55 million it paid Stellantis was for retooling the Windsor plant and none went to Brampton, as Global News reported on 12 November; the piece had presented the money as Ontario's share of the Brampton claim and said Ontario had not announced a claim against either company.",
  },
  {
    date: "2026-12-07",
    kind: "Corrected",
    title: "Ontario's payments to car and battery makers, 2020 to 2026",
    route: "/articles/ontarios-payments-to-car-and-battery-makers",
    what: "Added that Ontario says the $55 million it paid Stellantis was for retooling the Windsor plant and none went to Brampton, as Global News reported on 12 November; the piece had said the money went toward Windsor and Brampton and grouped it with GM's payments for plants that now stand idle.",
  },
  {
    date: "2026-12-06",
    kind: "Corrected",
    title: "Ottawa's grants to business",
    route: "/articles/who-runs-on-public-money",
    what: "Added that Ontario agreed in July 2023 to pay a third of the per-battery incentives in the NextStar and Volkswagen agreements, so Ottawa's own share of their $27.7 billion would be about $18.5 billion; the piece had said only that Ontario's contracts covered part of the same plants. Added that Umicore says it drew nothing on its incentives, against $58 million listed as paid to it in the Public Accounts.",
  },
  {
    date: "2026-12-06",
    kind: "Replaced",
    title: "Ottawa's grants to business",
    route: "/articles/who-runs-on-public-money",
    what: 'Published on 30 November as "Who runs on public money: Canada\'s business support by sector, and which of it pays a standing cost." Rewritten on 6 December, first as "Canada\'s support for business" (live for about an hour), then as this signed argument: a count of every federal grant and contribution to a business since 2017, what the battery-plant deals have been paid, and what Ottawa does not publish. The sector tour, the clean-technology credits and Trans Mountain were dropped; the 2024 settlement finding stays in the brief that made it.',
  },
  {
    date: "2026-12-06",
    kind: "Replaced",
    title: "Medical questions listed as open, a decade later",
    route: "/articles/which-open-questions-get-answered",
    what: 'Published on 30 November as "Which open medical questions get answered? Sixty-one, checked a decade on." Rewritten to lead with its points. Its explanation that drug questions get answered because someone can keep the return was replaced: counted, three of the ten answered drug questions were a company testing its own drug, and seven of the ten were settled by single trials of a few hundred people. The counts are unchanged.',
  },
  {
    date: "2026-12-06",
    kind: "Replaced",
    title: "Ottawa's plan to end homelessness",
    route: "/articles/ending-homelessness-against-the-last-target",
    what: "Published on 30 November as \"Ending homelessness in ten years: months before the budget, Ottawa's target for chronic homelessness was no further rise.\" Rewritten around three questions the plan leaves open: who pays to run the new homes, what the last federal program to build homes for homeless people delivered, and what Canada's own trial found a home does. The earlier figures stand; the Rapid Housing Initiative, the city audits and the At Home/Chez Soi trial were added.",
  },
  {
    date: "2026-12-06",
    kind: "Retitled",
    title: "Ottawa's yearly performance targets, 2018 to 2026",
    route: "/articles/ottawa-targets-follow-results",
    what: 'Published on 5 December as "Ottawa\'s targets follow its results. Chronic homelessness is 46% above the baseline, and the target has moved up behind it." The title overstated the finding: after a missed target, the next target stayed the same 78.5% of the time and was eased 15.0% of the time. Retitled, and the short version now says that most targets stay the same. The counts are unchanged.',
  },
  {
    date: "2026-12-04",
    kind: "Retitled",
    title:
      "Ottawa's back-to-work power, checked: Bill C-39 rules out the two referrals that settled in days",
    route: "/articles/section-107-referrals-checked",
    what: 'Published the same day as "Ten back-to-work referrals, checked: arbitrators set three contracts, the parties settled four, and no court has ruled." Retitled and rewritten to open on its main finding, with a note that the two fast cases are few and each had a deal reached and voted down first. The ten referrals, their outcomes and the sources are unchanged.',
  },
  {
    date: "2026-12-03",
    kind: "Replaced",
    title:
      "Rumble (RUM Group, rumble.com): How Big It Is, How the Numbers Are Built, and Where the Business Went",
    route: "/p/rumble-how-big-it-is-and-how-the-numbers-are-built",
    what: "First published from text pasted into a conversation, which had lost the report's citation numbers and its list of links. Replaced with the original file: citations [1] to [113] in the text and a Sources list of 113 links.",
  },
  {
    date: "2026-12-03",
    kind: "Replaced",
    title:
      "Generative Video, December 2026: Why Clips Stay Short, Where the Field Stands, and What Has to Change",
    route: "/p/generative-video-why-clips-stay-short",
    what: "First published from pasted text without its citation numbers or links. Replaced with the original file: citations [1] to [102] and a Sources list of 102 links.",
  },
  {
    date: "2026-12-01",
    kind: "Corrected",
    title: "Ottawa's grants to business",
    route: "/articles/who-runs-on-public-money",
    what: "The brief gave $87.7 billion in federal and provincial business subsidies for 2024 without saying that about $23 billion of it was one payment: the settlement for First Nations children paid in early 2024. Its summary, thesis and first section now say so and link the brief that found it.",
  },
  {
    date: "2026-11-28",
    kind: "Withdrawn",
    title: "Make and do: how a hard definition sticks",
    what: "Its handle, make and do for Aristotle's making and acting, did not hold up against the Nicomachean Ethics (VI.4–5), which keeps the two apart. Taken down for a rewrite.",
  },
  {
    date: "2026-11-28",
    kind: "Withdrawn",
    title: "How one word can bring back an idea",
    what: "It used the make-and-do handle, and it described a practice as the author's own that he had never stated. Taken down for a rewrite.",
  },
  {
    date: "2026-10-10",
    kind: "Withdrawn",
    title: "The change you stop seeing",
    route: "/articles/the-change-you-stop-seeing",
    what: "It asserted one pattern across five fields by quoting a line from each, which is analogy offered as evidence. Kept at its address, marked as withdrawn.",
  },
];

/** The entries for one piece, newest first. */
export function correctionsFor(route: string): Correction[] {
  return CORRECTIONS.filter((c) => c.route === route);
}
