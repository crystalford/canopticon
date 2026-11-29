// Covers (2026-11-29, fourth pass). A piece's cover is its short version as
// a small figure: its subject named at the top, then its point as chips
// joined by arrows on a soft colour wash, or as a chart where the piece has
// figures (bars on a real scale, a number line, two lines parting). The
// author chose the short-version panel's look as the standard ("a subtle
// gradient and nice pills, just needs the subject and the logo") after
// finding type-as-image goofy and the flat grey charts too muted.
//
// Colour: one of the site's own soft washes with its strong ink (HUES),
// fixed by the piece's address so a list comes out varied. The logomark sits
// in the bottom right corner.
//
// One function decides a piece's cover (coverFor): its entry in
// content/covers.json, else one drawn from its type's own fields. A chart
// shows only figures written in the piece; a shape with no figures carries
// no numbers. No outlined type. Must not import layout.ts (a cycle).

import { article, coverSpec, method, paper, probe, term, theory } from "../content/store";
import { markAt } from "../mark";
import { SEMIBOLD_CHARS, SEMIBOLD_WIDTHS } from "../og/metrics";

// ---- colours ----------------------------------------------------------------

/** A cover's colour: a soft wash (two stops, a faint diagonal) and one
 *  strong ink for the point, the arrows and the lit chip. They are the
 *  site's own pill and icon colours. A piece's colour is fixed by its
 *  address, not its topic, so a list comes out varied (the author found
 *  colour-by-topic made every cover in a section look the same). */
export const HUES: Array<{ name: string; a: string; b: string }> = [
  { name: "blue", a: "#f1f5ff", b: "#dbe5ff" },
  { name: "violet", a: "#f6f2ff", b: "#e4dafd" },
  { name: "teal", a: "#ecfaf5", b: "#cfeee2" },
  { name: "rose", a: "#fff3ef", b: "#fbdcd2" },
];
/** The one ink for the point on every cover: the site's cobalt, as on the
 *  method cards the author held up as the standard. */
const POINT = "#2b50d6";
const POINT_BAND = "#e6ecff";
/** Named inks other marks borrow (term-mark.ts). */
export const ACCENTS: Record<string, string> = {
  indigo: "#2b50d6",
  plum: "#6a4bdc",
  steel: "#5b6f8c",
};
function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  // A last stir, so addresses that share a prefix spread across the colours.
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return h >>> 0;
}
const FIRST_HUE = { name: "blue", a: "#f1f5ff", b: "#dbe5ff" };
export const hueFor = (seed: string) => HUES[hashOf(seed) % HUES.length] ?? FIRST_HUE;

const GROUND = "#ffffff"; // the chips, and a node's inside
const INKD = "#1d2026"; // the data, and the words
const MUTED = "#5d6472"; // labels
const NEUTRAL = "#8f97a6"; // context marks
const AXIS = "#aab2c0";
const GRID = "#e6e9ee";
const TRACK = "#eef0f4";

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
  /** A chip's fill and edge: the wash's two stops. */
  chip: string;
  chipLine: string;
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

/** Words as chips joined by operators, wrapped over as many lines as they
 *  need (the short-version panel's look, which the author chose as the
 *  standard): a white chip for a word, the lit chip filled in the ink, a
 *  dashed chip for what is missing, a pale one for context. An operator
 *  leads the line it wraps to. Rows are separate lines of thought. */
function chipRows(c: Ctx, rows: string[], top: number, bottom: number): string {
  type Tok = { op: string } | { t: string; m: Mark };
  const parse = (row: string): Tok[] => {
    const parts = row.split(/\s+([→+−=>])\s+/);
    const out: Tok[] = [];
    const lead = /^([→+−=>])\s+/.exec(parts[0] ?? "");
    if (lead) {
      out.push({ op: lead[1] ?? "" });
      parts[0] = (parts[0] ?? "").slice(lead[0].length);
    }
    parts.forEach((p, i) => {
      if (i % 2 === 1) out.push({ op: p });
      else {
        const [t, m] = mk(p);
        out.push({ t, m });
      }
    });
    return out;
  };
  const parsed = rows.map(parse);
  const layout = (size: number) => {
    const padX = size * 0.72;
    const h = size * 1.95;
    const opW = size * 1.5;
    const lines: Array<Array<{ tok: Tok; x: number; w: number }>> = [];
    for (const toks of parsed) {
      let line: Array<{ tok: Tok; x: number; w: number }> = [];
      let x = 28;
      let pendingOp: Tok | null = null;
      for (const tok of toks) {
        if ("op" in tok) {
          pendingOp = tok;
          continue;
        }
        const w = tw(tok.t, size) + padX * 2;
        const need = (pendingOp ? opW : 0) + w;
        if (line.length && x + need > 374) {
          lines.push(line);
          line = [];
          x = 28;
        }
        if (pendingOp) {
          line.push({ tok: pendingOp, x, w: opW });
          x += opW;
          pendingOp = null;
        }
        line.push({ tok, x, w });
        x += w + 2;
      }
      if (line.length) lines.push(line);
    }
    const widest = Math.max(
      ...lines.map((l) => (l[l.length - 1]?.x ?? 0) + (l[l.length - 1]?.w ?? 0)),
    );
    return { lines, h, widest, gap: h * 0.34 };
  };
  let size = 15.5;
  let L = layout(size);
  while (size > 10.5 && (L.widest > 376 || L.lines.length * (L.h + L.gap) - L.gap > bottom - top)) {
    size -= 0.5;
    L = layout(size);
  }
  const blockH = L.lines.length * (L.h + L.gap) - L.gap;
  let y = top + (bottom - top - blockH) / 2;
  let o = "";
  for (const line of L.lines) {
    for (const { tok, x, w } of line) {
      const base = y + L.h / 2 + size * 0.35;
      if ("op" in tok) {
        c.texts.push(tok.op);
        if (tok.op === "→") {
          const ax = x + w * 0.2;
          const ay = y + L.h / 2;
          o += `<path d="M${f1(ax)} ${f1(ay)}h${f1(w * 0.5)}" stroke="${c.acc}" stroke-width="1.5"/><path d="M${f1(ax + w * 0.5 + 5)} ${f1(ay)}l-6 -3.6v7.2z" fill="${c.acc}"/>`;
        } else
          o += `<text x="${f1(x + w / 2 - 1)}" y="${f1(base)}" font-size="${f1(size * 1.05)}" font-weight="500" fill="${c.acc}" text-anchor="middle" ${F}>${esc(tok.op)}</text>`;
        continue;
      }
      const { t, m } = tok;
      const r = size * 0.55;
      if (m === "ghost")
        o += `<rect x="${f1(x + 0.75)}" y="${f1(y + 0.75)}" width="${f1(w - 1.5)}" height="${f1(L.h - 1.5)}" rx="${f1(r)}" fill="none" stroke="${NEUTRAL}" stroke-width="1.2" stroke-dasharray="3 3"/>`;
      else
        o +=
          m === "hot" || m === "bad"
            ? `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(L.h)}" rx="${f1(r)}" fill="${c.acc}"/>`
            : `<rect x="${f1(x + 0.5)}" y="${f1(y + 0.5)}" width="${f1(w - 1)}" height="${f1(L.h - 1)}" rx="${f1(r)}" fill="${m === "fade" ? GROUND : c.chip}" stroke="${c.chipLine}"/>`;
      const fill =
        m === "hot" || m === "bad" ? "#ffffff" : m === "ghost" || m === "fade" ? MUTED : INKD;
      o += T(c, x + w / 2, base, t, size, fill, m === "hot" || m === "bad" ? 600 : 500, "middle");
    }
    y += L.h + L.gap;
  }
  return o;
}

/** A chain as a list down a rail (the method cards' look, which the author
 *  chose over chips in a row): a small marker for each item on one line, the
 *  first item in ink, the rest quiet, and the point in a soft band with its
 *  marker filled. An item marked ? is the one missing: a dashed marker. */
function rail(
  c: Ctx,
  items: Array<[string, Mark]>,
  x0: number,
  x1: number,
  top: number,
  bottom: number,
): string {
  const n = items.length;
  const h = Math.min(27, (bottom - top) / Math.max(1, n));
  const size = Math.min(13.5, h * 0.52, ...items.map(([t]) => fit(t, x1 - x0 - 40, 13.5)));
  let y = top + (bottom - top - n * h) / 2;
  const rx = x0 + 12;
  let o = `<path d="M${f1(rx)} ${f1(y + h / 2)}V${f1(y + (n - 0.5) * h)}" stroke="#c9cfdb" stroke-width="1.5"/>`;
  items.forEach(([t, m], i) => {
    const cy = y + h / 2;
    const hot = m === "hot" || m === "bad";
    if (hot)
      o += `<rect x="${f1(x0)}" y="${f1(y + 1)}" width="${f1(x1 - x0)}" height="${f1(h - 2)}" rx="7" fill="${c.chip}"/>`;
    o +=
      m === "ghost"
        ? `<rect x="${f1(rx - 4.5)}" y="${f1(cy - 4.5)}" width="9" height="9" rx="3" fill="#ffffff" stroke="${NEUTRAL}" stroke-dasharray="2 2"/>`
        : `<rect x="${f1(rx - 4.5)}" y="${f1(cy - 4.5)}" width="9" height="9" rx="3" fill="${hot ? c.acc : i === 0 ? "#ffffff" : "#c9cfdb"}"${i === 0 && !hot ? ' stroke="#c9cfdb" stroke-width="1.5"' : ""}/>`;
    const fill = hot ? c.acc : i === 0 ? INKD : MUTED;
    o += T(c, x0 + 30, cy + size * 0.36, t, size, fill, hot || i === 0 ? 600 : 500);
    if (m === "ghost")
      o += `<path d="M${f1(x0 + 30)} ${f1(cy + size * 0.36 + 4)}h${f1(tw(t, size))}" stroke="${NEUTRAL}" stroke-dasharray="2.5 2.5"/>`;
    y += h;
  });
  return o;
}

const railItems = (row: string): Array<[string, Mark]> =>
  row
    .replace(/^[→+−=>]\s+/, "")
    .split(/\s+[→+−=>]\s+/)
    .map((p) => mk(p));

/** A flow of causes, down a rail; the last is the point unless another is
 *  marked. */
function flow(c: Ctx, a: Args): string {
  const raw = strs(a.nodes);
  const anyMark = raw.some((n) => /^[*!]/.test(n));
  const items = raw.map((n, i) =>
    mk(!anyMark && i === raw.length - 1 && !/^[?~]/.test(n) ? `*${n}` : n),
  );
  return (
    rail(c, items, 28, 372, 60, a.note ? 210 : 234) +
    (a.note ? T(c, 28, 230, str(a.note), 11.5) : "")
  );
}

/** Two routes, a rail each, side by side (one route: one rail). */
function paths(c: Ctx, a: Args): string {
  const rows = strs(a.rows).map(railItems);
  const bottom = a.note ? 210 : 234;
  const note = a.note ? T(c, 28, 230, str(a.note), 11.5) : "";
  if (rows.length === 1) return rail(c, rows[0] ?? [], 28, 372, 60, bottom) + note;
  const w = (344 - 12 * (rows.length - 1)) / rows.length;
  return (
    rows.map((r, i) => rail(c, r, 28 + i * (w + 12), 28 + i * (w + 12) + w, 60, bottom)).join("") +
    note
  );
}

/** Parts that add up to a result, down a rail, the result the point. A term
 *  marked ? is the one left out. */
function sum(c: Ctx, a: Args): string {
  const items: Array<[string, Mark]> = [
    ...strs(a.terms).map((t) => mk(t.replace(/^[+−=]\s+/, ""))),
    [str(a.result), "hot"],
  ];
  return (
    rail(c, items, 28, 372, 60, a.note ? 210 : 234) +
    (a.note ? T(c, 28, 230, str(a.note), 11.5) : "")
  );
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
  if (a.row) o += chipRows(c, [str(a.row)], 160, 236);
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
  seed?: string | null,
): { svg: string; texts: string[] } {
  const { unit, subj, ...args } = spec;
  const draw = UNITS[unit];
  if (!draw) throw new Error(`unknown cover unit: ${unit}`);
  const id = uid.replace(/[^A-Za-z0-9_-]/g, "");
  const hue = hueFor(seed ?? subj ?? unit);
  const c: Ctx = { id, acc: POINT, chip: POINT_BAND, chipLine: POINT_BAND, texts: [] };
  const head = subj ? T(c, 28, 42, subj, Math.max(14, fit(subj, 340, 21)), INKD, 650) : "";
  const body = draw(c, args);
  // A card within a card: the wash, then a white card that holds the subject
  // and the figure (drawn on a 400 by 250 field, set a little smaller), with
  // the logomark in the card's corner.
  return {
    svg: `<svg class="cv-svg" viewBox="0 0 400 250" aria-hidden="true" focusable="false"><defs><linearGradient id="cvw-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hue.a}"/><stop offset="1" stop-color="${hue.b}"/></linearGradient></defs><rect width="400" height="250" fill="url(#cvw-${id})"/><rect x="18.5" y="16.5" width="363" height="217" rx="14" fill="#ffffff" stroke="${hue.b}"/><g transform="translate(22 15) scale(0.89)">${head}${body}</g>${markAt(346, 198, 24, true)}</svg>`,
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

/** The cover for a piece, as an SVG. `uid` must be unique on the page. Its
 *  colour is fixed by its address. */
export function coverFor(s: CoverSubject, uid: string): string {
  try {
    return drawCover(coverSpecFor(s), uid, s.route).svg;
  } catch {
    // A cover must never take a page down: draw its title instead.
    return drawCover({ unit: "titled", text: beforeColon(s.title) }, uid, s.route).svg;
  }
}
