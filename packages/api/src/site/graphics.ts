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
}
@media (forced-colors: active) { .gfx b { forced-color-adjust: none; } }
`;
