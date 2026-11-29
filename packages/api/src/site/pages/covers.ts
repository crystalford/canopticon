// Covers (2026-11-29, third pass): charts. A piece's cover is a small figure
// of what it says: a bar chart on a real scale, a number line, two lines
// parting, a flow of causes, a chain with a missing link, a column sum. The
// author found the type-as-image covers goofy and the illustrations (cups,
// spirals, seesaws) unprofessional, and asked for "graphs and charts", mostly
// black and white, with one quiet colour used deliberately.
//
// So every cover stands on one ground, draws its data in black, its context
// in grey, what is missing dashed, and gives one mark (the point) its topic's
// colour (ACCENTS, TOPIC_ACCENT): a colour always means the same subject.
// The subject is named plainly at the top, the logomark sits in the corner.
//
// One function decides a piece's cover (coverFor): its entry in
// content/covers.json, else one drawn from its type's own fields (a theory's
// or an essay's formula as a flow, a report's or a question's own title). A
// chart shows only figures written in the piece; a shape with no figures
// (two lines parting, a dip and return) carries no numbers.
//
// Rules: no gradients, glows or shadows; no outlined type; the bottom right
// corner left clear for the mark. Must not import layout.ts (a cycle).

import { article, coverSpec, method, paper, probe, term, theory } from "../content/store";
import { markAt } from "../mark";
import { SEMIBOLD_CHARS, SEMIBOLD_WIDTHS } from "../og/metrics";

// ---- colours ----------------------------------------------------------------

/** The quiet colours a cover's one accent can take, one per family of
 *  topics. Clean, never muddy (the author found olive and ochre dark): they
 *  mark the point, they do not fill the card. Red is kept to the drugs and public health topic, where a warning
 *  colour fits. */
export const ACCENTS: Record<string, string> = {
  indigo: "#3d63c9",
  teal: "#1f8f99",
  green: "#2e9a62",
  rose: "#d0557f",
  plum: "#8b4fc0",
  brick: "#d14b36",
  amber: "#d98f1a",
  steel: "#5b6f8c",
};

/** A topic's colour, fixed: the same subject wears the same colour on every
 *  cover. Anything unlisted (probes with no theory, Other) is steel. */
export const TOPIC_ACCENT: Record<string, string> = {
  "McLuhan & media theory": "plum",
  "Canadian media": "plum",
  "Health & self-care": "teal",
  "Drugs & public health": "brick",
  "Habits & maintenance": "green",
  "AI-directed development": "indigo",
  "ADHD & attention": "rose",
  "Attention & feeds": "rose",
  "Canadian economy & policy": "amber",
  "Canadian politics & power": "amber",
  Economics: "amber",
  "Prices & markets": "amber",
  Housing: "amber",
  Polling: "amber",
  "Net-zero finance": "amber",
  "Video & design": "steel",
  "Attribution & credit": "steel",
};
export const accentFor = (topic?: string | null): string =>
  ACCENTS[TOPIC_ACCENT[topic ?? ""] ?? "steel"] ?? "#5b6f8c";

const GROUND = "#f6f7f8";
const INKD = "#1d2026"; // the data, and the words
const MUTED = "#5d6472"; // labels
const NEUTRAL = "#a9afb9"; // context marks
const AXIS = "#c3c9d2";
const GRID = "#e2e5ea";
const TRACK = "#e8eaee";

const F = 'font-family="Geist,system-ui,sans-serif"';

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
const f1 = (v: number) => v.toFixed(1);

// ---- widths -------------------------------------------------------------------

const SW = new Map<string, number>();
{
  const chars = [...SEMIBOLD_CHARS];
  chars.forEach((c, i) => SW.set(c, SEMIBOLD_WIDTHS[i] ?? 600));
}
/** Width of a line in Geist SemiBold at `s` (a little wide for 500: safe). */
function tw(t: string, s: number): number {
  return ([...t].reduce((a, c) => a + (SW.get(c) ?? 600), 0) / 1000) * s;
}
/** The size at which `t` fits `maxw`, no larger than `maxs`. */
const fit = (t: string, maxw: number, maxs: number) => Math.min(maxs, (maxs * maxw) / tw(t, maxs));

// ---- drawing state --------------------------------------------------------------

interface Ctx {
  id: string;
  acc: string;
  texts: string[];
}

/** Marks on a word: * the point (accent), ! where it fails (accent, crossed),
 *  ? missing (dashed), ~ context (grey). */
type Mark = "" | "hot" | "bad" | "ghost" | "fade";
function mk(t: string): [string, Mark] {
  const m = ({ "*": "hot", "!": "bad", "?": "ghost", "~": "fade" } as const)[t[0] as "*"];
  return m ? [t.slice(1), m] : [t, ""];
}

/** A scale's own label (0, 50%, 1×): drawn, not recorded as a word of
 *  the piece. */
function axisLabel(x: number, y: number, t: string, anchor: "start" | "middle" | "end" = "middle") {
  return `<text x="${f1(x)}" y="${f1(y)}" font-size="10" font-weight="500" fill="${MUTED}" text-anchor="${anchor}" ${F}>${esc(t)}</text>`;
}

function T(
  c: Ctx,
  x: number,
  y: number,
  t: string,
  size = 12,
  fill = MUTED,
  w = 500,
  anchor: "start" | "middle" | "end" = "start",
): string {
  c.texts.push(t);
  return `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1(size)}" font-weight="${w}" fill="${fill}" text-anchor="${anchor}" ${F}>${esc(t)}</text>`;
}
/** A word in the colour its mark gives it. */
const markFill = (c: Ctx, m: Mark) =>
  m === "hot" || m === "bad" ? c.acc : m === "ghost" || m === "fade" ? MUTED : INKD;
const markWeight = (m: Mark) => (m === "hot" || m === "bad" ? 600 : 500);

const hline = (x1: number, x2: number, y: number, col = AXIS, w = 1) =>
  `<path d="M${f1(x1)} ${f1(y)}H${f1(x2)}" stroke="${col}" stroke-width="${w}"/>`;
const bar = (x: number, y: number, w: number, h: number, col: string) =>
  `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(w, 4))}" height="${h}" rx="3" fill="${col}"/>`;
const arrowHead = (x: number, y: number, col: string) =>
  `<path d="M${f1(x)} ${f1(y)}l-7 -4v8z" fill="${col}"/>`;

// ---- units ----------------------------------------------------------------------
// Each draws the body of a cover between y = 62 (under the subject) and 236.

type Args = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const strs = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
const num = (v: unknown, d = 0) => (typeof v === "number" ? v : d);

/** A flow of causes: nodes on one line, an arrow to each (or a plain link,
 *  `plain`), labels above and below in turn. The last node is the point
 *  unless another is marked. */
function flow(c: Ctx, a: Args): string {
  const raw = strs(a.nodes);
  const anyMark = raw.some((n) => /^[*!?~]/.test(n));
  const nodes = raw.map((n, i) => mk(!anyMark && i === raw.length - 1 ? `*${n}` : n));
  const n = nodes.length;
  const plain = a.plain === true;
  const xs = nodes.map((_, i) => 40 + (i * 320) / Math.max(1, n - 1));
  const y = 146;
  // First and last labels hang inward from their node; the rest are centred.
  // The largest size (14 down to 10) at which no two labels on one side of
  // the line touch; side by side if that holds at 12 or more, else taking
  // turns above and below.
  const extent = (i: number, size: number): [number, number] => {
    const x = xs[i] ?? 0;
    const w = tw(nodes[i]?.[0] ?? "", size);
    return i === 0 ? [x - 6, x - 6 + w] : i === n - 1 ? [x + 6 - w, x + 6] : [x - w / 2, x + w / 2];
  };
  const fits = (size: number, stride: number) => {
    for (let i = 0; i + stride < n; i++)
      if ((extent(i, size)[1] ?? 0) + 10 > (extent(i + stride, size)[0] ?? 0)) return false;
    return extent(0, size)[0] >= 18 && extent(n - 1, size)[1] <= 382;
  };
  const best = (stride: number) => {
    for (let size = 14; size >= 10; size -= 0.5) if (fits(size, stride)) return size;
    return 0;
  };
  const side = best(1);
  const alternate = side < 12 && n > 1;
  const size = alternate ? best(2) || 10 : side;
  let o = "";
  for (let i = 0; i < n - 1; i++) {
    const ghost = nodes[i + 1]?.[1] === "ghost" || nodes[i]?.[1] === "ghost";
    const x1 = (xs[i] ?? 0) + 8;
    const x2 = (xs[i + 1] ?? 0) - (plain || ghost ? 8 : 13);
    o += ghost
      ? `<path d="M${f1(x1)} ${y}H${f1(x2)}" stroke="${NEUTRAL}" stroke-width="1.4" stroke-dasharray="3 4"/>`
      : `<path d="M${f1(x1)} ${y}H${f1(x2)}" stroke="${INKD}" stroke-width="1.3"/>${plain ? "" : arrowHead((xs[i + 1] ?? 0) - 8, y, INKD)}`;
  }
  nodes.forEach(([t, m], i) => {
    const x = xs[i] ?? 0;
    if (m === "ghost")
      o += `<circle cx="${f1(x)}" cy="${y}" r="6" fill="${GROUND}" stroke="${c.acc}" stroke-width="1.6" stroke-dasharray="2.5 2.5"/>`;
    else if (m === "hot" || m === "bad")
      o += `<circle cx="${f1(x)}" cy="${y}" r="6.5" fill="${c.acc}"/>`;
    else
      o += `<circle cx="${f1(x)}" cy="${y}" r="5" fill="${plain ? INKD : GROUND}" stroke="${m === "fade" ? NEUTRAL : INKD}" stroke-width="1.5"/>`;
    const anchor = i === 0 ? "start" : i === n - 1 ? "end" : "middle";
    const lx = i === 0 ? x - 6 : i === n - 1 ? x + 6 : x;
    const below = alternate ? i % 2 === 1 : m === "ghost";
    const fill = m === "ghost" ? c.acc : markFill(c, m);
    o += T(
      c,
      lx,
      below ? y + 30 : y - 18,
      t,
      size,
      fill,
      markWeight(m) + (m === "ghost" ? 100 : 0),
      anchor,
    );
    if (m === "bad")
      o += `<path d="M${f1(x - 4)} ${y - 4}l8 8m0 -8l-8 8" stroke="${GROUND}" stroke-width="1.6"/>`;
  });
  if (a.note) o += T(c, 22, 228, str(a.note), 11.5);
  return o;
}

/** Words in a row joined by thin arrows (and + − =), one row per path: two
 *  routes set against each other, read like a sentence. */
function paths(c: Ctx, a: Args): string {
  const rows = strs(a.rows);
  const n = rows.length;
  const gap = n === 1 ? 0 : Math.min(46, 120 / (n - 1));
  let y = num(a.cy, 150) - ((n - 1) * gap) / 2;
  let o = "";
  for (const row of rows) {
    const parts = row.split(/\s+([→+−=>])\s+/);
    const lead = /^([→+−=>])\s+/.exec(parts[0] ?? "");
    if (lead) parts.splice(0, 1, lead[1] ?? "", (parts[0] ?? "").slice(lead[0].length));
    const words = parts.filter((_, i) => (lead ? i % 2 === 1 : i % 2 === 0));
    const total =
      words.reduce((s, w) => s + tw(mk(w)[0], 15.5), 0) + (parts.length - words.length) * 30;
    const size = Math.min(15.5, (15.5 * 340) / total);
    let x = 30;
    parts.forEach((p, i) => {
      const isOp = lead ? i % 2 === 0 : i % 2 === 1;
      if (isOp) {
        if (p === "→") {
          o += `<path d="M${f1(x + 5)} ${f1(y - size * 0.33)}h${f1(size * 1.0)}" stroke="${NEUTRAL}" stroke-width="1.3"/>${arrowHead(x + 5 + size * 1.0 + 5, y - size * 0.33, NEUTRAL)}`;
          x += size * 1.0 + 16;
        } else {
          o += T(c, x + 4, y, p, size, NEUTRAL, 500);
          x += tw(p, size) + 12;
        }
        return;
      }
      const [t, m] = mk(p);
      const w = tw(t, size);
      o += T(c, x, y, t, size, markFill(c, m), markWeight(m));
      if (m === "ghost")
        o += `<path d="M${f1(x)} ${f1(y + 4)}h${f1(w)}" stroke="${c.acc}" stroke-width="1.3" stroke-dasharray="2.5 2.5"/>`;
      if (m === "hot")
        o += `<path d="M${f1(x)} ${f1(y + 5)}h${f1(w)}" stroke="${c.acc}" stroke-width="1.6"/>`;
      x += w;
    });
    y += gap;
  }
  if (a.note) o += T(c, 22, 228, str(a.note), 11.5);
  return o;
}

/** A column sum: the terms one under another with their signs, a rule, the
 *  result in the accent. A term marked ? is the one left out. */
function sum(c: Ctx, a: Args): string {
  const terms = strs(a.terms);
  const res = str(a.result);
  const n = terms.length;
  const step = Math.min(27, 118 / n);
  const size = Math.min(16, step * 0.66);
  let y = 150 - ((n - 1) * step) / 2 - 18;
  let o = "";
  let widest = tw(res, 17);
  terms.forEach((raw, i) => {
    const op = /^([+−=])\s+/.exec(raw);
    const [t, m] = mk(op ? raw.slice(op[0].length) : raw);
    if (op ?? i > 0) o += T(c, 40, y, op?.[1] ?? "+", size, NEUTRAL, 500, "middle");
    o += T(c, 58, y, t, size, m === "ghost" ? MUTED : markFill(c, m), 500);
    if (m === "ghost")
      o += `<path d="M58 ${f1(y - size * 0.32)}h${f1(tw(t, size))}" stroke="${MUTED}" stroke-width="1.2"/>`;
    widest = Math.max(widest, tw(t, size));
    y += step;
  });
  y += 2;
  o += hline(32, 66 + widest, y - step * 0.5, INKD, 1.2);
  o += T(c, 40, y + 14, "=", 17, NEUTRAL, 500, "middle") + T(c, 58, y + 14, res, 17, c.acc, 600);
  if (a.note) o += T(c, 22, 228, str(a.note), 11.5);
  return o;
}

/** Bars on a real scale with their gridlines: a few things on one measure.
 *  rows: [label, value or null (no data, dashed), its words, lit]. */
function bars(c: Ctx, a: Args): string {
  const rows = (Array.isArray(a.rows) ? a.rows : []) as Array<
    [string, number | null, string, boolean]
  >;
  const max = num(a.max, 100);
  const tick = str(a.tick);
  const x0 = 116;
  const W = 210;
  const step = Math.min(34, 118 / rows.length);
  let y = 82;
  let o = "";
  for (const v of [0, max / 2, max]) {
    const x = x0 + (W * v) / max;
    o += `<path d="M${f1(x)} 72V${f1(y + rows.length * step - 10)}" stroke="${GRID}"/>`;
    o += axisLabel(x, y + rows.length * step + 4, `${v}${tick}`);
  }
  for (const [label, v, words, hot] of rows) {
    o += T(c, x0 - 10, y + 11, label, Math.min(13, fit(label, 96, 13)), INKD, 500, "end");
    if (v === null)
      o += `<path d="M${x0} ${f1(y + 7)}H${x0 + W}" stroke="${NEUTRAL}" stroke-dasharray="3 4"/>${T(c, x0 + 8, y + 3, words, 11)}`;
    else {
      const w = (W * v) / max;
      o += bar(x0, y, w, 14, hot ? c.acc : INKD);
      o += T(c, x0 + w + 8, y + 11, words, 11.5, hot ? c.acc : INKD, hot ? 600 : 500);
    }
    y += step;
  }
  if (a.note) o += T(c, 22, 228, str(a.note), 11.5);
  return o;
}

/** Two or three conditions as bars with no scale: how they compare, in the
 *  piece's own words. rows: [label, word, share 0..1, lit]. */
function pairs(c: Ctx, a: Args): string {
  const rows = (Array.isArray(a.rows) ? a.rows : []) as Array<[string, string, number, boolean]>;
  const step = Math.min(56, 150 / rows.length);
  let y = 150 - ((rows.length - 1) * step) / 2 - 14;
  let o = "";
  for (const [label, word, v, hot] of rows) {
    const w = 260 * v;
    o += T(c, 30, y, label, Math.min(13, fit(label, 330, 13)));
    o += bar(30, y + 8, w, 16, hot ? c.acc : INKD);
    o += T(
      c,
      30 + w + 10,
      y + 19,
      word,
      Math.min(14, fit(word, 330 - w - 20, 14)),
      hot ? c.acc : INKD,
      600,
    );
    y += step;
  }
  if (a.note) o += T(c, 22, 228, str(a.note), 11.5);
  return o;
}

/** A number line with its values, and a range between them shaded.
 *  points: [value, figure, words, lit]; zone: [from, to, words]. */
function numline(c: Ctx, a: Args): string {
  const lo = num(a.lo);
  const hi = num(a.hi, 1);
  const x0 = 40;
  const x1 = 360;
  const y = 164;
  const X = (v: number) => x0 + ((x1 - x0) * (v - lo)) / (hi - lo);
  let o = "";
  const zone = a.zone as [number, number, string] | undefined;
  if (zone)
    o += `<rect x="${f1(X(zone[0]))}" y="${y - 10}" width="${f1(X(zone[1]) - X(zone[0]))}" height="20" fill="${TRACK}"/>${T(c, (X(zone[0]) + X(zone[1])) / 2, y + 40, zone[2], 11, MUTED, 500, "middle")}`;
  o += hline(x0, x1, y, INKD, 1.3);
  const ticks = (Array.isArray(a.ticks) ? a.ticks : [lo, hi]) as number[];
  for (const v of ticks)
    o += `<path d="M${f1(X(v))} ${y}v6" stroke="${INKD}" stroke-width="1.3"/>${axisLabel(X(v), y + 22, String(v))}`;
  if (a.per) o += T(c, x1, y - 14, str(a.per), 10.5, MUTED, 500, "end");
  for (const [v, fig, words, hot] of (a.points ?? []) as Array<[number, string, string, boolean]>) {
    const col = hot ? c.acc : INKD;
    o += `<circle cx="${f1(X(v))}" cy="${y}" r="6" fill="${col}"/>`;
    o +=
      T(c, X(v), y - 42, fig, 24, col, 650, "middle") +
      T(c, X(v), y - 24, words, 11.5, col, 500, "middle");
  }
  return o;
}

/** Two tracks over time; the second breaks, and the gap is named. */
function tracks(c: Ctx, a: Args): string {
  return `${
    T(c, 30, 96, str(a.a), 13) +
    bar(30, 104, 340, 6, INKD) +
    T(c, 30, 154, str(a.b), 13) +
    bar(30, 162, 118, 6, INKD) +
    bar(252, 162, 118, 6, INKD)
  }<path d="M152 165H248" stroke="${c.acc}" stroke-width="1.6" stroke-dasharray="3 4"/>${T(c, 200, 192, str(a.gap), 14, c.acc, 600, "middle")}<path d="M150 118V200M250 118V200" stroke="${AXIS}" stroke-dasharray="2 3"/>`;
}

/** Two lines parting from one start: what rose and what fell. No values. */
function slope(c: Ctx, a: Args): string {
  const up = strs(a.up);
  const down = strs(a.down);
  return `${
    hline(30, 370, 202, AXIS) + (a.start ? T(c, 30, 218, str(a.start), 10.5) : "")
  }<path d="M36 148 C120 146 200 128 262 94" fill="none" stroke="${c.acc}" stroke-width="2"/><circle cx="262" cy="94" r="4.5" fill="${c.acc}"/><path d="M36 148 L111 158 L186 170 L262 182" fill="none" stroke="${INKD}" stroke-width="2" stroke-linejoin="round"/><circle cx="262" cy="182" r="4.5" fill="${INKD}"/><circle cx="36" cy="148" r="4.5" fill="${INKD}"/>${T(c, 272, 90, up[0] ?? "", Math.min(12, fit(up[0] ?? "", 96, 12)), c.acc, 600)}${T(c, 272, 105, up[1] ?? "", Math.min(11, fit(up[1] ?? "", 96, 11)), c.acc, 500)}${T(c, 272, 178, down[0] ?? "", Math.min(12, fit(down[0] ?? "", 96, 12)), INKD, 600)}${T(c, 272, 193, down[1] ?? "", Math.min(11, fit(down[1] ?? "", 96, 11)), MUTED, 500)}`;
}

/** A range on a scale of multiples, against a reference at 1×. */
function range(c: Ctx, a: Args): string {
  const max = num(a.max, 9);
  const lo = num(a.lo);
  const hi = num(a.hi);
  const x0 = 34;
  const W = 320;
  const X = (v: number) => x0 + (W * v) / max;
  let o = "";
  for (let v = 0; v <= max; v++)
    o += `<path d="M${f1(X(v))} 84V172" stroke="${GRID}"/>${axisLabel(X(v), 188, `${v}×`)}`;
  o += `<path d="M${f1(X(1))} 78V172" stroke="${INKD}" stroke-width="1.5"/>${T(c, X(1) + 6, 90, str(a.ref), 11.5, INKD, 500)}`;
  o += bar(X(lo), 124, X(hi) - X(lo), 18, c.acc) + T(c, X(lo), 116, str(a.label), 12, c.acc, 600);
  if (a.per) o += T(c, X(hi), 162, str(a.per), 10.5, MUTED, 500, "end");
  return o;
}

/** n in 100, as a grid of squares, with the figure and what it counts. */
function waffle(c: Ctx, a: Args): string {
  const n = num(a.n);
  let o = "";
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const col = i % 10;
    o += `<rect x="${34 + col * 12}" y="${72 + r * 12}" width="10" height="10" rx="1.5" fill="${i >= 100 - n ? c.acc : "#d9dce1"}"/>`;
  }
  return (
    o +
    T(c, 176, 122, `${n}%`, 34, INKD, 650) +
    T(c, 176, 144, str(a.label), Math.min(12, fit(str(a.label), 180, 12)), INKD, 500) +
    T(c, 176, 162, str(a.rest), Math.min(12, fit(str(a.rest), 180, 12)), c.acc, 600)
  );
}

/** A level over time that falls during a shaded period and returns after
 *  it. labels: [the level, the period, the low, the return]. No values. */
function curve(c: Ctx, a: Args): string {
  const [l0, l1, l2, l3] = strs(a.labels);
  return `${hline(30, 370, 200, AXIS)}<rect x="120" y="70" width="130" height="130" fill="${TRACK}"/>${T(c, 185, 86, l1 ?? "", 11, MUTED, 500, "middle")}<path d="M30 96 C80 96 100 100 125 142 C150 184 200 188 250 188 C290 188 310 124 360 100" fill="none" stroke="${INKD}" stroke-width="2"/><path d="M250 188 C290 188 310 124 360 100" fill="none" stroke="${c.acc}" stroke-width="2"/>${T(c, 32, 86, l0 ?? "", 13, INKD, 600)}${T(c, 185, 166, l2 ?? "", 12, MUTED, 500, "middle")}${T(c, 366, 90, l3 ?? "", 13, c.acc, 600, "end")}`;
}

/** Something done every day against something done now and then, as two
 *  strips of ticks; one rare tick is named. */
function strips(c: Ctx, a: Args): string {
  let o = T(c, 30, 92, str(a.a), 13);
  for (let i = 0; i < 30; i++)
    o += `<rect x="${f1(32 + i * 11.3)}" y="100" width="2.5" height="18" rx="1" fill="${INKD}"/>`;
  o += T(c, 30, 156, str(a.b), 13);
  for (const x of [66, 198, 330])
    o += `<rect x="${x}" y="164" width="2.5" height="18" rx="1" fill="${c.acc}"/>`;
  return `${o}<path d="M199 160V132" stroke="${c.acc}" stroke-dasharray="2 3"/>${T(c, 205, 142, str(a.out), 13, c.acc, 600)}`;
}

/** How sure each reading is: an interval per row about one true value,
 *  narrowing to the lit one. rows: [label, half width, lit]. */
function intervals(c: Ctx, a: Args): string {
  const rows = (Array.isArray(a.rows) ? a.rows : []) as Array<[string, number, boolean]>;
  const cx = 236;
  let o = `<path d="M${cx} 70V198" stroke="${AXIS}" stroke-dasharray="3 3"/>`;
  if (a.truth) o += T(c, cx, 214, str(a.truth), 10.5, MUTED, 500, "middle");
  const step = Math.min(30, 120 / rows.length);
  let y = 92;
  for (const [label, half, hot] of rows) {
    const col = hot ? c.acc : INKD;
    o += T(c, 30, y + 4, label, Math.min(13.5, fit(label, 110, 13.5)), col, hot ? 600 : 500);
    o += `<path d="M${cx - half} ${y}H${cx + half}" stroke="${col}" stroke-width="1.5"/><path d="M${cx - half} ${y - 5}v10M${cx + half} ${y - 5}v10" stroke="${col}" stroke-width="1.5"/><circle cx="${f1(cx + half * 0.35)}" cy="${y}" r="4.5" fill="${col}"/>`;
    y += step;
  }
  return o;
}

/** A level that steps down and stays down, with one spike above it. */
function steps(c: Ctx, a: Args): string {
  return `${hline(30, 370, 202, AXIS)}<path d="M30 102H150V172H370" fill="none" stroke="${INKD}" stroke-width="1.8" stroke-linejoin="round"/><path d="M150 102H370" stroke="${NEUTRAL}" stroke-dasharray="3 4"/><path d="M244 172 C256 172 260 106 270 106 C280 106 284 172 296 172" fill="none" stroke="${c.acc}" stroke-width="2"/>${T(c, 32, 92, str(a.a), 13, INKD, 500)}${T(c, 160, 192, str(a.b), 13, INKD, 500)}${T(c, 270, 96, str(a.spike), 13, c.acc, 600, "middle")}`;
}

/** Two columns: what passes from one side to the other, and what stays. */
function handoff(c: Ctx, a: Args): string {
  let o = T(c, 40, 86, str(a.from), 11) + T(c, 232, 86, str(a.to), 11);
  let y = 112;
  for (const w of strs(a.passed)) {
    o += T(c, 40, y, w, 14.5, INKD, 500);
    o += `<path d="M146 ${y - 4}H220" stroke="${INKD}" stroke-width="1.3"/>${arrowHead(227, y - 4, INKD)}`;
    o += T(c, 232, y, w, 14.5, INKD, 600);
    y += 30;
  }
  const kept = str(a.kept);
  o += T(c, 40, y, kept, 14.5, MUTED, 500);
  o += `<path d="M146 ${y - 4}H220" stroke="${NEUTRAL}" stroke-dasharray="3 4"/>`;
  o += T(c, 232, y, kept, 14.5, c.acc, 600);
  o += `<path d="M232 ${y + 5}h${f1(tw(kept, 14.5))}" stroke="${c.acc}" stroke-width="1.3" stroke-dasharray="2.5 2.5"/>`;
  if (a.note) o += T(c, 232, y + 24, str(a.note), 10.5, c.acc, 500);
  return o;
}

/** Two lists under their headings, side by side; a word marked ? is the
 *  one missing (grey, a dashed rule under it). */
function lists(c: Ctx, a: Args): string {
  let o = T(c, 40, 86, str(a.lh), 11) + T(c, 220, 86, str(a.rh), 11, c.acc, 600);
  o += hline(40, 180, 94, AXIS) + hline(220, 360, 94, c.acc);
  const col = (words: string[], x: number) =>
    words.forEach((raw, i) => {
      const [w, m] = mk(raw);
      const y = 118 + i * 26;
      o += T(c, x, y, w, 14.5, markFill(c, m), markWeight(m));
      if (m === "ghost")
        o += `<path d="M${x} ${y + 5}h${f1(tw(w, 14.5))}" stroke="${MUTED}" stroke-width="1.1" stroke-dasharray="2.5 2.5"/>`;
    });
  col(strs(a.left), 40);
  col(strs(a.right), 220);
  if (a.note) o += T(c, 22, 228, str(a.note), 11.5);
  return o;
}

/** A checklist: items ticked down to the last, which is the point. */
function checklist(c: Ctx, a: Args): string {
  const items = strs(a.items);
  const done = num(a.done, items.length);
  let o = "";
  let y = 92;
  items.forEach((t, i) => {
    const on = i < done;
    o += `<rect x="34" y="${y - 11}" width="13" height="13" rx="2.5" fill="${on ? INKD : "none"}" stroke="${on ? INKD : NEUTRAL}" stroke-width="1.3"/>`;
    if (on)
      o += `<path d="M37 ${y - 4.5}l3 3l5 -6" fill="none" stroke="${GROUND}" stroke-width="1.6"/>`;
    o += T(c, 56, y, t, 14.5, on ? INKD : MUTED, 500);
    y += 26;
  });
  if (a.out) o += hline(34, 200, y - 10, AXIS) + T(c, 34, y + 12, str(a.out), 13.5, c.acc, 600);
  return o;
}

/** A piece's paragraphs as a row of blocks, the load-bearing ones lit. */
function blocks(c: Ctx, a: Args): string {
  const count = num(a.count, 8);
  const lit = new Set((Array.isArray(a.lit) ? a.lit : []) as number[]);
  const w = (320 - (count - 1) * 6) / count;
  let o = T(c, 34, 96, str(a.label), 11);
  for (let i = 0; i < count; i++) {
    const on = lit.has(i);
    o += `<rect x="${f1(34 + i * (w + 6))}" y="106" width="${f1(w)}" height="54" rx="3" fill="${on ? c.acc : "#dfe2e7"}"/>`;
  }
  o += T(c, 34, 186, str(a.out), 13.5, c.acc, 600);
  if (a.note) o += T(c, 34, 204, str(a.note), 11);
  return o;
}

/** A coined word at its roots, each half with its meaning, then what it
 *  names as a row of words. */
function roots(c: Ctx, a: Args): string {
  const A = str(a.a);
  const B = str(a.b);
  const s = Math.min(40, fit(A + B, 330, 40));
  const wa = tw(A, s);
  let o = T(c, 30, 118, A, s, INKD, 600) + T(c, 30 + wa, 118, B, s, c.acc, 600);
  o += `<path d="M30 128h${f1(wa - 4)}" stroke="${INKD}"/><path d="M${f1(30 + wa)} 128h${f1(tw(B, s))}" stroke="${c.acc}"/>`;
  const xb = Math.max(30 + wa, 30 + tw(str(a.ma), 11) + 14);
  o += T(c, 30, 144, str(a.ma), 11) + T(c, xb, 144, str(a.mb), 11, c.acc, 500);
  if (a.say) o += T(c, 370, 84, str(a.say), 10.5, MUTED, 500, "end");
  if (a.row) o += paths(c, { rows: [str(a.row)], cy: 196 });
  return o;
}

/** A line spoken or written, with who said it. */
function quote(c: Ctx, a: Args): string {
  const t = str(a.line);
  const s = Math.min(24, fit(t, 330, 24));
  return `<rect x="30" y="${f1(150 - s)}" width="2" height="${f1(s * 1.6)}" fill="${c.acc}"/>${T(c, 44, 150, t, s, INKD, 500)}${a.by ? T(c, 44, 150 + s * 0.6 + 14, str(a.by), 11) : ""}`;
}

/** A title of its own, set plainly over a few lines, under a small label
 *  (a report's kind, a question, a scene's heading); a fact at the foot. */
function titled(c: Ctx, a: Args): string {
  const text = str(a.text);
  const words = text.split(/\s+/);
  let best: string[] = [text];
  let bestSize = 0;
  for (let k = 1; k <= 4; k++) {
    const lines: string[] = [];
    let cur = "";
    const target = text.length / k;
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (cur && next.length > target * 1.12 && lines.length < k - 1) {
        lines.push(cur);
        cur = w;
      } else cur = next;
    }
    lines.push(cur);
    const size = Math.min(30, ...lines.map((l) => fit(l, 330, 30)), 118 / (lines.length * 1.18));
    if (size > bestSize + 0.5) {
      bestSize = size;
      best = lines;
    }
  }
  let o = a.label ? T(c, 30, 40, str(a.label), 11, c.acc, 600) + hline(30, 370, 52, GRID) : "";
  const hot = new Set(strs(a.hot).map((w) => w.toLowerCase()));
  let y = 92 + bestSize * 0.75;
  for (const l of best) {
    if (hot.size) {
      let x = 30;
      for (const w of l.split(" ")) {
        const lit = hot.has(w.replace(/[^\p{L}\p{N}'-]/gu, "").toLowerCase());
        o += T(c, x, y, w, bestSize, lit ? c.acc : INKD, 600);
        x += tw(`${w} `, bestSize);
      }
    } else o += T(c, 30, y, l, bestSize, INKD, 600);
    y += bestSize * 1.18;
  }
  if (a.note) o += T(c, 30, 226, str(a.note), 10.5);
  return o;
}

const UNITS: Record<string, (c: Ctx, a: Args) => string> = {
  flow,
  paths,
  sum,
  bars,
  pairs,
  numline,
  tracks,
  slope,
  range,
  waffle,
  curve,
  strips,
  intervals,
  steps,
  handoff,
  lists,
  checklist,
  blocks,
  term: roots,
  quote,
  titled,
};
export const UNIT_NAMES = Object.keys(UNITS);

// ---- one cover --------------------------------------------------------------------

export interface CoverSpec {
  unit: string;
  /** The subject, named at the top; a `titled` cover names its own. */
  subj?: string;
  [arg: string]: unknown;
}

/** One cover as a whole SVG, with every string it drew (for the check that
 *  each is the piece's own). `uid` makes its ids unique on the page; `topic`
 *  gives the accent. */
export function drawCover(
  spec: CoverSpec,
  uid: string,
  topic?: string | null,
): { svg: string; texts: string[] } {
  const { unit, subj, ...args } = spec;
  const draw = UNITS[unit];
  if (!draw) throw new Error(`unknown cover unit: ${unit}`);
  const c: Ctx = { id: uid.replace(/[^A-Za-z0-9_-]/g, ""), acc: accentFor(topic), texts: [] };
  let head = "";
  if (subj) {
    const s = Math.max(14, fit(subj, 350, 22));
    head = T(c, 22, 38, subj, s, INKD, 600) + hline(22, 378, 50, GRID);
  }
  const body = draw(c, args);
  return {
    svg: `<svg class="cv-svg" viewBox="0 0 400 250" aria-hidden="true" focusable="false"><rect width="400" height="250" fill="${GROUND}"/>${head}${body}${markAt(364, 214, 24, true)}</svg>`,
    texts: c.texts,
  };
}

// ---- which cover a piece gets -------------------------------------------------

/** What a cover needs to know about a piece with no chosen cover. */
export interface CoverSubject {
  route: string;
  kind: string;
  title: string;
  topic?: string | undefined;
  /** A report's kind of document in its own words ("Evidence review"). */
  sub?: string | undefined;
  /** A report's facts ("76 sources"). */
  stat?: string | undefined;
}

const beforeColon = (t: string) => (t.split(/:\s| — | – /)[0] ?? t).trim();

/** A formula's first line with two to five parts, as one row of words. */
function rowOf(formula: string | undefined): string | null {
  for (const raw of (formula ?? "").split("||")) {
    const line = raw.trim();
    const parts = line.split(/\s+[→+−=>]\s+/);
    if (parts.length >= 2 && parts.length <= 5 && parts.every((p) => p.length <= 40)) {
      const cut = line.lastIndexOf(parts[parts.length - 1] ?? "");
      return `${line.slice(0, cut)}*${line.slice(cut)}`;
    }
  }
  return null;
}

const SCENE_HEADING = /^(INT\.|EXT\.|INT\/EXT\.|INT\.\/EXT\.|I\/E\.?|EST\.)\s/i;
const SCENE_CUE = /^[A-Z][A-Z0-9 .'\-]{0,38}(\s*\([A-Z.' ]+\))?:?$/;

/** A scene's heading, first cue and first spoken line, from its screenplay
 *  block. */
function firstLines(body: string): { heading: string; cue: string; speech: string } | null {
  const block = /```screenplay\n([\s\S]*?)```/.exec(body)?.[1];
  if (!block) return null;
  const blocks = block.split(/\n\s*\n/).map((b) => b.split("\n").map((l) => l.trim()));
  const heading = blocks.find((b) => b.length === 1 && SCENE_HEADING.test(b[0] ?? ""))?.[0];
  for (const b of blocks) {
    const first = b[0] ?? "";
    if (
      b.length > 1 &&
      SCENE_CUE.test(first) &&
      first === first.toUpperCase() &&
      !SCENE_HEADING.test(first)
    ) {
      const speech = b.slice(1).find((l) => l && !/^\(.*\)$/.test(l));
      if (heading && speech)
        return { heading: heading.toUpperCase(), cue: first.replace(/:$/, ""), speech };
    }
  }
  return null;
}

/** A poem's or lyric's first line or two. */
function firstVerse(body: string): string | null {
  const block = /```verse\n([\s\S]*?)```/.exec(body)?.[1];
  if (!block) return null;
  const lines = block
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const one = lines[0] ?? "";
  return (one.length < 30 && lines[1] ? `${one} ${lines[1]}` : one) || null;
}

/** The cover a piece with no chosen cover gets from its type's own fields. */
function byType(s: CoverSubject): CoverSpec {
  const [, section, slug = ""] = s.route.split("/");
  const own = (label: string, text = beforeColon(s.title), note?: string): CoverSpec => ({
    unit: "titled",
    label,
    text,
    ...(note ? { note } : {}),
  });

  if (section === "articles" || section === "papers") {
    const a = section === "articles" ? article(slug) : paper(slug);
    const row = rowOf(a?.glance_formula);
    if (row) return { unit: "paths", subj: beforeColon(s.title), rows: [row] };
    return own(section === "papers" ? "essay" : "brief");
  }
  if (section === "theories") {
    const row = rowOf(theory(slug)?.glance_formula);
    return row ? { unit: "paths", subj: s.title, rows: [row] } : own("theory");
  }
  if (section === "methods") {
    const parts = (method(slug)?.glance_formula ?? "").split(/\s*→\s*/).filter(Boolean);
    if (parts.length >= 3)
      return {
        unit: "checklist",
        subj: s.title,
        items: parts.slice(0, -1).slice(0, 4),
        out: parts[parts.length - 1] ?? "",
      };
    return own("method");
  }
  if (section === "probes") {
    const p = probe(slug);
    if (p?.form === "Scene") {
      const f = firstLines(p.body);
      if (f) return { unit: "titled", label: f.heading, text: f.speech, note: f.cue };
    }
    if (p && (p.form === "Poem" || p.form === "Lyrics")) {
      const v = firstVerse(p.body);
      if (v) return { unit: "titled", label: p.form.toLowerCase(), text: v };
    }
    return own(p ? p.form.toLowerCase() : "probe");
  }
  if (section === "concepts") {
    const t = term(slug);
    const r = t?.roots;
    if (t && r && r.length === 2) {
      const [a, b] = r.map((x) => x.split("|"));
      return {
        unit: "term",
        subj: t.title,
        a: a?.[0] ?? "",
        ma: a?.[1] ?? "",
        b: b?.[0] ?? "",
        mb: b?.[1] ?? "",
        ...(t.say ? { say: t.say } : {}),
      };
    }
    return own("term", s.title, t?.plain);
  }
  if (s.kind === "Open problem") return own("open question", s.title);
  if (s.kind === "Research") {
    const kind = s.sub ? (s.sub.split(/\s+·\s+/)[0] ?? "").toLowerCase() : "";
    const cap = s.stat ? (s.stat.split(/\s+·\s+/).pop() ?? "") : "";
    return own(kind && kind !== "research" ? kind : "report", beforeColon(s.title), cap);
  }
  return own(s.kind.toLowerCase());
}

/** The cover spec for a piece: its chosen cover, else one from its type. */
export function coverSpecFor(s: CoverSubject): CoverSpec {
  const key = s.route.replace(/^\//, "");
  return (coverSpec(key) as CoverSpec | null) ?? byType(s);
}

/** A method's or probe's topic is its theory's; anything else its own. */
function topicOf(s: CoverSubject): string | undefined {
  if (s.topic) return s.topic;
  const [, section, slug = ""] = s.route.split("/");
  const th =
    section === "methods"
      ? method(slug)?.theory
      : section === "probes"
        ? probe(slug)?.theory
        : undefined;
  return th ? theory(th)?.topic : undefined;
}

/** The cover for a piece, as an SVG. `uid` must be unique on the page. */
export function coverFor(s: CoverSubject, uid: string): string {
  const topic = topicOf(s);
  try {
    return drawCover(coverSpecFor(s), uid, topic).svg;
  } catch {
    // A cover must never take a page down: draw its title instead.
    return drawCover({ unit: "titled", text: beforeColon(s.title) }, uid, topic).svg;
  }
}
