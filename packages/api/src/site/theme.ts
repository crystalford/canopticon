// The Black Box palette as data: which colours a kind or a topic wears.
// docs/blackbox/README.md §Design tokens; the per-topic pairs are the ones the
// prototypes use (pages/Canopticon Library.dc.html, `TB`). A colour pair is
// [background, text].

export type Pair = readonly [string, string];

const SAND: Pair = ["#efebe1", "#15171c"];

export const KIND_COLOURS: Record<string, Pair> = {
  Theory: ["#e8e7fb", "#3b30a0"],
  Method: ["#dcf1ec", "#136457"],
  Probe: ["#fbeae3", "#8f3b22"],
  Proposal: ["#f6e6ef", "#8a2457"],
  Article: ["#e4ecf7", "#1f4e8c"],
  Essay: ["#e4ecf7", "#1f4e8c"],
  Brief: ["#e1eeee", "#1d5a5e"],
  Paper: ["#e4ecf7", "#1f4e8c"],
  Research: SAND,
  Concept: ["#e3f0e6", "#1f5e36"],
  "Open problem": ["#fbe9df", "#8a3a1f"],
  Project: ["#f3e9d4", "#6b4e14"],
  Personal: ["#f3e9d4", "#6b4e14"],
  Question: SAND,
  Figure: SAND,
  Topic: SAND,
};

export const TOPIC_COLOURS: Record<string, Pair> = {
  // The seven fields (2026-12-01, content/fields.json); the old topics below
  // stay for anything stored before them.
  "Media & attention": ["#efe6f6", "#5a2d82"],
  "Mind & learning": ["#e4ecf7", "#1f4e8c"],
  Health: ["#e3f0e6", "#1f5e36"],
  "Economy & markets": ["#f3e9d4", "#6b4e14"],
  "Politics & power": ["#fbe9df", "#8a3a1f"],
  "Work, tools & habits": ["#e3f0e6", "#1f5e36"],
  "Lab notes": SAND,
  "McLuhan & media theory": ["#efe6f6", "#5a2d82"],
  "ADHD & attention": ["#e4ecf7", "#1f4e8c"],
  "Attention & feeds": ["#e4ecf7", "#1f4e8c"],
  "AI-directed development": ["#e4ecf7", "#1f4e8c"],
  "Habits & maintenance": ["#e3f0e6", "#1f5e36"],
  "Health & self-care": ["#e3f0e6", "#1f5e36"],
  "Attribution & credit": ["#fbe9df", "#8a3a1f"],
  "Prices & markets": ["#f3e9d4", "#6b4e14"],
  Economics: ["#f3e9d4", "#6b4e14"],
  "Video & design": SAND,
  "Canadian politics & power": ["#fbe9df", "#8a3a1f"],
  "Canadian economy & policy": ["#f3e9d4", "#6b4e14"],
  "Canadian media": ["#efe6f6", "#5a2d82"],
  Polling: ["#e4ecf7", "#1f4e8c"],
  Housing: ["#f3e9d4", "#6b4e14"],
  "Net-zero finance": ["#e3f0e6", "#1f5e36"],
  "Drugs & public health": ["#e3f0e6", "#1f5e36"],
  Other: SAND,
};

export const kindColours = (kind: string): Pair => KIND_COLOURS[kind] ?? SAND;

/** The tint a topic's covers stand on when nothing was chosen for a piece
 *  (BUILD-PLAN.md section 3): one fixed map, spread across the six tints so
 *  a list does not come out one colour. Names are the covers' tints. */
const TOPIC_GROUND: Record<string, string> = {
  "Media & attention": "lilac",
  "Mind & learning": "sky",
  Health: "mint",
  "Economy & markets": "lemon",
  "Politics & power": "blush",
  "Work, tools & habits": "fog",
  "Lab notes": "fog",
  "McLuhan & media theory": "lilac",
  "ADHD & attention": "sky",
  "Attention & feeds": "blush",
  "AI-directed development": "fog",
  "Habits & maintenance": "mint",
  "Health & self-care": "mint",
  "Drugs & public health": "blush",
  "Attribution & credit": "lemon",
  "Prices & markets": "lemon",
  Economics: "lemon",
  "Canadian economy & policy": "sky",
  "Canadian politics & power": "blush",
  "Canadian media": "lilac",
  "Video & design": "fog",
  Polling: "sky",
  Housing: "lemon",
  "Net-zero finance": "mint",
};
export const topicGround = (topic: string): string | undefined => TOPIC_GROUND[topic];

/** What a kind is called where a reader sees it. The stored kinds stay as
 *  they are ("Concept", "Open problem"); the site's own words are the pages'
 *  names: a term lives in the Lexicon, an open question on Open questions. */
const KIND_LABELS: Record<string, string> = {
  Concept: "Term",
  "Open problem": "Open question",
  Article: "Essay",
  // Essays and papers are one kind to a reader (2026-11-29).
  Paper: "Essay",
};
export const kindLabel = (kind: string): string => KIND_LABELS[kind] ?? kind;
export const topicColours = (topic: string): Pair => TOPIC_COLOURS[topic] ?? SAND;

/** The slug rule (site-records.schema.json): lowercase, & → and,
 *  non-alphanumerics → -. "Prices & markets" → "prices-and-markets". */
export function topicSlug(topic: string): string {
  return topic
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Inline style for a coloured pill. Colours are data (one per topic), so
 *  they ride on the element; everything else about a pill is the class. */
export function pairStyle([bg, fg]: Pair): string {
  return `background:${bg};color:${fg}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "10 Oct" from "2026-10-10". */
export function shortDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso || "—";
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}`;
}

/** "10 October 2026" from "2026-10-10". */
export function longDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso || "date unknown";
  return `${Number(m[3])} ${MONTHS_LONG[Number(m[2]) - 1]} ${m[1]}`;
}

/** "Oct 2026" from "2026-10-10". */
export function monthYear(iso: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(iso);
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "";
}
