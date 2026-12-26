// How long a piece is to be (2026-12-26). He asked for a short piece and was
// given two thousand words: nothing had counted them. What he asks for is read
// here from his own words, and the words are counted in code each time the
// writer saves. With no length asked for, nothing is held to one, so an essay
// or a report runs as long as its evidence.

export interface LengthAsked {
  min?: number;
  max?: number;
  /** What he asked for, for the writer: "about 500 words". */
  say: string;
}

const count = (n: number) => n.toLocaleString("en");
const near = (n: number, say = `about ${count(n)} words`): LengthAsked => ({
  min: Math.round(n * 0.85),
  max: Math.round(n * 1.15),
  say,
});
const N = "(\\d{1,3}(?:,\\d{3})+|\\d{2,5})";
const PIECE = "(?:piece|article|essay|post|story|write-?up|explainer|version|brief)";
/** Not one he already has: "the short report", "my long essay". */
const NEW = "(?<!\\b(?:the|that|this|those|these|my|your|our|his|her|their|its)\\s+)\\b";
const THIS = "(?:it|this|(?:the |this )?(?:whole )?(?:piece|article|essay|report|draft|thing))";
/** A part of a piece, whose length is not the piece's. */
const PARTS =
  "(?:sections?|paragraphs?|intro(?:duction)?|summary|abstract|tl;?dr|opening|ending|conclusion|top|headings?|title|sentences?|lines?|captions?|quotes?|quotations?|table|box|dek)";

/** The length a message asks for, or null when it asks for none. `now` is how
 *  long the piece is, for "half as long". A message about one part of it, or
 *  about a passage he has quoted, is about that part. Pure. */
export function lengthAsked(
  text: string,
  now = 0,
  kind: "article" | "research" | "read" = "article",
): LengthAsked | null {
  if (kind === "read" || /^> /m.test(text)) return null;
  const t = text
    .toLowerCase()
    .replace(/’/g, "'")
    // "a 300-word section", "a summary of 100 words"
    .replace(new RegExp(`${N}[ -]words?\\s+(?:[a-z]+\\s+)?${PARTS}\\b`, "g"), " ")
    .replace(new RegExp(`\\b${PARTS}\\s+(?:[a-z]+\\s+){0,3}${N}[ -]words?`, "g"), " ");
  const find = (re: string) => new RegExp(re).exec(t);
  if (now && find(`\\b${PARTS}\\b`)) return null;
  // Fewer than a hundred words is a line, never a piece.
  const at = (s: string | undefined) => {
    const n = Number((s ?? "").replace(/,/g, ""));
    return n >= 100 ? n : 0;
  };

  let m = find(`${N}\\s*(?:-|–|to|and)\\s*${N}[ -]words?`);
  if (m && at(m[1]) && at(m[2])) {
    const [a, b] = [at(m[1]), at(m[2])].sort((x, y) => x - y) as [number, number];
    return { min: a, max: b, say: `${count(a)} to ${count(b)} words` };
  }
  if (now) {
    // "Cut 200 words" is off what there is; "cut it to 500 words" is a length.
    m = find(
      `(?:cut|remove|trim|lose|drop|take(?: out)?)\\s+(?:${THIS}\\s+)?(?:down\\s+)?(?:by\\s+)?(?:about\\s+|another\\s+)?${N}[ -]words?`,
    );
    if (m) return near(Math.max(100, now - at(m[1])));
    m = find(
      `(?:add\\s+(?:about\\s+|another\\s+)?${N}[ -]words?|${N}\\s+(?:more|extra)\\s+words?)`,
    );
    if (m) return near(now + at(m[1] ?? m[2]));
  }
  m = find(
    `(?:under|below|no more than|not more than|at most|up to|max(?:imum)?(?: of)?|less than|fewer than|within)\\s+${N}[ -]words?`,
  );
  if (m && at(m[1])) return { max: at(m[1]), say: `at most ${count(at(m[1]))} words` };
  m = find(`(?:at least|over|more than|minimum(?: of)?|no less than)\\s+${N}[ -]words?`);
  if (m && at(m[1])) return { min: at(m[1]), say: `at least ${count(at(m[1]))} words` };
  m = find(`${N}[ -]words?`);
  if (m && at(m[1])) return near(at(m[1]));

  if (now) {
    const half = Math.round(now / 2);
    if (
      find("\\bhalf (?:as long|the (?:length|size|words))\\b") ||
      find(`\\b(?:cut|chop|trim|shorten|reduce) ${THIS} (?:down )?(?:in|by) half\\b`)
    )
      return near(half, `it half as long: about ${count(half)} words`);
    if (find("\\btwice (?:as long|the length)\\b") || find(`\\bdouble (?:${THIS}|the length)\\b`))
      return near(now * 2, `it twice as long: about ${count(now * 2)} words`);
    if (find(`\\bmake ${THIS} a third shorter\\b`)) return near(Math.round((now * 2) / 3));
    const how = "(?:a (?:bit|little|lot) |much |way )?";
    const is = `\\b(?:it's|it is|that's|${THIS} is) (?:still )?(?:just )?(?:a (?:bit|little) |way |much |far )?`;
    if (
      find(`\\bmake ${THIS} ${how}shorter\\b`) ||
      find(`${is}too long\\b`) ||
      find(`\\bshorten ${THIS}\\b`) ||
      find(`\\bcut ${THIS} down\\b`)
    ) {
      const n = Math.round(now * 0.65);
      return near(n, `it shorter: about ${count(n)} words`);
    }
    if (
      find(`\\bmake ${THIS} ${how}longer\\b`) ||
      find(`${is}too short\\b`) ||
      find(`\\b(?:expand|lengthen) ${THIS}\\b`)
    ) {
      const n = Math.round(now * 1.3);
      return { min: n, say: `it longer: at least ${count(n)} words` };
    }
  }
  const short = `(?:\\w+\\s+)?${kind === "research" ? "report" : PIECE}\\b`;
  if (kind !== "research" && find(`${NEW}(?:very short|really short|quick)\\s+${short}`))
    return { min: 200, max: 400, say: "a very short piece: 200 to 400 words" };
  if (find(`${NEW}(?:short|shorter|brief)\\s+${short}`) || find("\\bkeep it (?:short|brief)\\b"))
    return kind === "research"
      ? { min: 600, max: 1200, say: "a short report: 600 to 1,200 words" }
      : { min: 300, max: 650, say: "a short piece: 300 to 650 words" };
  // A research report is already long by itself.
  if (
    kind !== "research" &&
    (find(`${NEW}(?:long|longer|full-?length|in-?depth|in depth|detailed)\\s+${short}`) ||
      find("\\b(?:long-?form|make it long)\\b"))
  )
    return { min: 1800, say: "a long piece: at least 1,800 words" };
  return null;
}

export const under = (a: LengthAsked, n: number) => a.min !== undefined && n < a.min;
const over = (a: LengthAsked, n: number) => a.max !== undefined && n > a.max;
export const offLength = (a: LengthAsked | undefined, n: number): boolean =>
  !!a && (under(a, n) || over(a, n));

/** What the writer is told each time it saves. Pure. */
export function lengthLine(a: LengthAsked | undefined, n: number): string {
  const is = `LENGTH: ${count(n)} words, not counting Sources or headings.`;
  if (!a) return is;
  if (over(a, n))
    return `${is} Chris asked for ${a.say}. Cut it to ${count(a.max ?? n)} words or fewer before you finish: take out the weakest evidence, the repetition and any point that does not carry the piece. Keep whole, plain sentences; do not shorten by squeezing more into each one. Say in the chat what you left out.`;
  if (under(a, n))
    return `${is} Chris asked for ${a.say}. Add what the piece does not say yet, from documents you have read. Never pad: if the evidence will not fill it, stop there and tell him in the chat.`;
  return `${is} That is the length Chris asked for (${a.say}).`;
}
