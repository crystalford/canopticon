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
    title:
      "Who runs on public money: Canada's business support by sector, and which of it pays a standing cost",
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
