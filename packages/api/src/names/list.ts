// The names with a page of their own (2026-12-25, the author: "Go ahead", on
// one page for each name, Stellantis first so he can look at one before the
// rest). Matched by hand: a company is paid under one name and spoken of by
// others, and nothing but a person reading both can join them.
// docs/areas/names.md says how one is added.

export interface NameDef {
  slug: string;
  name: string;
  /** What it is, in a sentence or two. */
  what: string;
  /** The recipient as the government's payments file spells it, every
   *  spelling. Capitals do not matter. */
  filed: string[];
  /** Every name it is said by, each looked for as a phrase. */
  said: string[];
  /** The other names, and where each is used, for the reader. */
  others: Array<{ name: string; where: string }>;
  /** The story it belongs to (content/stories.json), and the names its clips
   *  are filed under. */
  story?: string;
  clips?: string[];
  /** Another recipient a reader would confuse it with. `line` is given what
   *  Ottawa agreed to pay that one. */
  beside?: Array<{ name: string; filed: string[]; line: (amount: string) => string }>;
  /** Live, but linked from nowhere and kept out of search engines until the
   *  author has looked at it. */
  unlisted?: boolean;
}

export const NAMES: NameDef[] = [
  {
    slug: "stellantis",
    name: "Stellantis",
    what: "The car maker behind Chrysler, Dodge, Jeep and Ram. It was formed in January 2021, when Fiat Chrysler merged with the French company PSA.",
    filed: ["FCA Canada Inc.", "FCA Canada Inc"],
    said: ["Stellantis", "Fiat Chrysler", "Chrysler", "FCA Canada"],
    others: [
      { name: "FCA Canada", where: "in the government's payments file" },
      { name: "Fiat Chrysler", where: "before 2021" },
      { name: "Chrysler", where: "still used in the House" },
    ],
    story: "car-industry",
    clips: ["Stellantis"],
    beside: [
      {
        name: "NextStar Energy",
        filed: ["NextStar Energy Inc."],
        line: (a) =>
          `The Windsor battery plant is a separate company. Stellantis sold its share of it in February 2026. Ottawa has agreed to pay it ${a}.`,
      },
    ],
    unlisted: true,
  },
];

export const nameDef = (slug: string): NameDef | null => NAMES.find((n) => n.slug === slug) ?? null;
