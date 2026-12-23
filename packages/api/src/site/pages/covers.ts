// Covers. A piece's cover is its short version as a small figure: its point
// drawn large, and its name as a caption at the foot beside the logomark.
//
// The look (2026-12-22, replacing the white card on a soft wash of
// 2026-11-29): each piece stands on one deep colour and is drawn in white.
// Quieter shapes are a lighter shade of the same colour and the point is the
// one solid white shape. The drawings are the "plates" below; a unit with no
// plate keeps its earlier drawing, repainted for the field (onField).
//
// Colour: one of six cool colours (HUES), fixed by the piece's address so a
// list comes out varied.
//
// One function decides a piece's cover (coverFor): its entry in
// content/covers.json, else one drawn from its type's own fields. A chart
// shows only figures written in the piece; a shape with no figures carries
// no numbers. No outlined type. Must not import layout.ts (a cycle).

import { article, coverSpec, method, paper, probe, term, theory } from "../content/store";
import { markAt } from "../mark";
import { SEMIBOLD_CHARS, SEMIBOLD_WIDTHS } from "../og/metrics";

// ---- colours ----------------------------------------------------------------

/** A cover's colour: the field (two stops, a faint diagonal) and a lighter
 *  shade of it for the quieter shapes. A piece's colour is fixed by its
 *  address, not its topic, so a list comes out varied (the author found
 *  colour-by-topic made every cover in a section look the same). All six
 *  are cool, so a full list does not read as a rainbow (his concern). */
export const HUES: Array<{ name: string; a: string; b: string; tint: string }> = [
  { name: "navy", a: "#1b2550", b: "#0e1430", tint: "#6f80c8" },
  { name: "cobalt", a: "#2a52db", b: "#1836a6", tint: "#a3b7fc" },
  { name: "ocean", a: "#0d6078", b: "#07404f", tint: "#62b6cc" },
  { name: "plum", a: "#52308a", b: "#371f62", tint: "#a58ad6" },
  { name: "slate", a: "#343d4b", b: "#1f252f", tint: "#8e98a8" },
  { name: "ink", a: "#22252c", b: "#101216", tint: "#8b919c" },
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
const FIRST_HUE = { name: "navy", a: "#1b2550", b: "#0e1430", tint: "#6f80c8" };
export const hueFor = (seed: string) => HUES[hashOf(seed) % HUES.length] ?? FIRST_HUE;

const GROUND = "#ffffff"; // the chips, and a node's inside
const INKD = "#1d2026"; // the data, and the words
const MUTED = "#5d6472"; // labels
const NEUTRAL = "#8f97a6"; // context marks
const AXIS = "#aab2c0";
const GRID = "#e6e9ee";
const _TRACK = "#eef0f4";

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
  /** The plate's field (its deeper stop) and the lighter shade of it. */
  deep: string;
  tint: string;
  /** Which drawing the plate used ("slabs", "dial"), for the tests. */
  kind?: string;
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

function axisSign(x: number, y: number, t: string, fill = MUTED) {
  return `<text x="${f1(x)}" y="${f1(y)}" font-size="12" font-weight="600" fill="${fill}" text-anchor="middle" ${F}>${esc(t)}</text>`;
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
const _markFill = (c: Ctx, m: Mark) =>
  m === "hot" || m === "bad" ? c.acc : m === "ghost" || m === "fade" ? MUTED : INKD;
const _markWeight = (m: Mark) => (m === "hot" || m === "bad" ? 600 : 500);

const hline = (x1: number, x2: number, y: number, col = AXIS, w = 1) =>
  `<path d="M${f1(x1)} ${f1(y)}H${f1(x2)}" stroke="${col}" stroke-width="${w}"/>`;
const _bar = (x: number, y: number, w: number, h: number, col: string) =>
  `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(w, 4))}" height="${h}" rx="3" fill="${col}"/>`;
const _arrowHead = (x: number, y: number, col: string) =>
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

// ---- the figures --------------------------------------------------------------
// One vocabulary, the method cards': soft grey marks (SOFT) on pale tracks
// (PALE), quiet labels, and the point in the cobalt with a soft band behind
// its row. Nothing is drawn in black but the words that lead.

const SOFT = "#c9cfdb";
const PALE = "#eef0f4";
const band = (c: Ctx, x: number, y: number, w: number, h: number) =>
  `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="7" fill="${c.chip}"/>`;
const cap = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(w, h))}" height="${f1(h)}" rx="${f1(h / 2)}" fill="${fill}"/>`;
const sq = (cx: number, cy: number, fill: string, r = 4.5) =>
  `<rect x="${f1(cx - r)}" y="${f1(cy - r)}" width="${f1(2 * r)}" height="${f1(2 * r)}" rx="3" fill="${fill}"/>`;
const noteLine = (c: Ctx, a: Args) => (a.note ? T(c, 28, 230, str(a.note), 11.5) : "");
const floor = (a: Args) => (a.note ? 210 : 234);

const duoFits = (x: string, y: string) => Math.min(fit(x, 132, 14), fit(y, 132, 14)) >= 12;

/** Two things, the first leading to the second: a quiet card, an arrow, and
 *  the point's card in the band. */
function duo(
  c: Ctx,
  from: [string, Mark],
  to: [string, Mark],
  top: number,
  bottom: number,
): string {
  // Taller cards and larger words (2026-12-22): two words were all a cover
  // held, in cards a third of its height.
  const H = 72;
  const y = (top + bottom) / 2 - H / 2;
  const size = Math.min(16.5, fit(from[0], 132, 16.5), fit(to[0], 132, 16.5));
  const ghost = to[1] === "ghost";
  const mid = y + H / 2;
  return `<rect x="28.5" y="${f1(y + 0.5)}" width="151" height="${H - 1}" rx="11" fill="#ffffff" stroke="${SOFT}"/>${T(c, 104, mid + size * 0.36, from[0], size, INKD, 600, "middle")}<path d="M188 ${f1(mid)}h18" stroke="${SOFT}" stroke-width="1.6"/><path d="M212 ${f1(mid)}l-7 -4v8z" fill="${SOFT}"/>${
    ghost
      ? `<rect x="220.5" y="${f1(y + 0.5)}" width="151" height="${H - 1}" rx="11" fill="#ffffff" stroke="${NEUTRAL}" stroke-dasharray="3 3"/>`
      : `<rect x="220" y="${f1(y)}" width="152" height="${H}" rx="11" fill="${c.chip}"/>`
  }${T(c, 296, mid + size * 0.36, to[0], size, ghost ? MUTED : c.acc, 600, "middle")}`;
}

/** Three or four short steps along a line, their names beneath, the point's
 *  marker filled and its name in the band. Null when the names will not fit. */
function stepper(c: Ctx, items: Array<[string, Mark]>, top: number, bottom: number): string | null {
  const n = items.length;
  const colW = 344 / n;
  const size = Math.min(12.5, ...items.map(([t]) => fit(t, colW - 14, 12.5)));
  if (size < 10.5) return null;
  const y = (top + bottom) / 2 - 16;
  const xs = items.map((_, i) => 28 + colW * (i + 0.5));
  let o = `<path d="M${f1(xs[0] ?? 0)} ${f1(y)}H${f1(xs[n - 1] ?? 0)}" stroke="${SOFT}" stroke-width="1.6"/>`;
  items.forEach(([t, m], i) => {
    const x = xs[i] ?? 0;
    const hot = m === "hot" || m === "bad";
    if (hot) o += band(c, x - colW / 2 + 4, y + 16, colW - 8, 26);
    o +=
      m === "ghost"
        ? `<rect x="${f1(x - 5)}" y="${f1(y - 5)}" width="10" height="10" rx="3.5" fill="#ffffff" stroke="${NEUTRAL}" stroke-dasharray="2 2"/>`
        : hot
          ? sq(x, y, c.acc, 5.5)
          : `<rect x="${f1(x - 5)}" y="${f1(y - 5)}" width="10" height="10" rx="3.5" fill="${i === 0 ? "#ffffff" : SOFT}" stroke="${SOFT}" stroke-width="1.5"/>`;
    o += T(
      c,
      x,
      y + 29 + size * 0.36,
      t,
      size,
      hot ? c.acc : i === 0 ? INKD : MUTED,
      hot || i === 0 ? 600 : 500,
      "middle",
    );
  });
  return o;
}

/** A flow of causes; the last is the point unless another is marked. Two
 *  things are a pair of cards, three or four short ones a line of steps,
 *  anything longer a list down a rail: the same idea, not the same picture. */
function flow(c: Ctx, a: Args): string {
  const raw = strs(a.nodes);
  const anyMark = raw.some((n) => /^[*!]/.test(n));
  const items = raw.map((n, i) =>
    mk(!anyMark && i === raw.length - 1 && !/^[?~]/.test(n) ? `*${n}` : n),
  );
  const [first, second] = items;
  let o: string | null = null;
  if (items.length === 2 && first && second && duoFits(first[0], second[0]))
    o = duo(c, first, second, 60, floor(a));
  else if (items.length <= 4 && a.plain !== true) o = stepper(c, items, 60, floor(a));
  return (o ?? rail(c, items, 28, 372, 60, floor(a))) + noteLine(c, a);
}

/** Two routes, a rail each, side by side (one route: as a flow). */
function paths(c: Ctx, a: Args): string {
  const rows = strs(a.rows).map(railItems);
  if (rows.length === 1) {
    const r = rows[0] ?? [];
    const [first, second] = r;
    const one =
      r.length === 2 && first && second && duoFits(first[0], second[0])
        ? duo(c, first, second, 60, floor(a))
        : rail(c, r, 28, 372, 60, floor(a));
    return one + noteLine(c, a);
  }
  const w = (344 - 12 * (rows.length - 1)) / rows.length;
  const most = Math.max(...rows.map((r) => r.length));
  const hgt = Math.min(floor(a) - 72, most * 27 + 20);
  const top = 66 + (floor(a) - 66 - hgt) / 2;
  return (
    rows
      .map((r, i) => {
        const x = 28 + i * (w + 12);
        return `<rect x="${f1(x + 0.5)}" y="${f1(top + 0.5)}" width="${f1(w - 1)}" height="${f1(hgt)}" rx="10" fill="#ffffff" stroke="${PALE}" stroke-width="1.5"/>${rail(c, r, x + 6, x + w - 6, top + 8, top + hgt - 8)}`;
      })
      .join("") + noteLine(c, a)
  );
}

/** Parts that add up to a result: each term with its sign in a small
 *  marker, a rule, then the result in the band. A term marked ? is left out. */
function sum(c: Ctx, a: Args): string {
  const terms = strs(a.terms).map((t, i) => {
    const op = /^([+−=])\s+/.exec(t);
    const [w, m] = mk(op ? t.slice(op[0].length) : t);
    return { sign: op?.[1] ?? (i === 0 ? "" : "+"), w, m };
  });
  const n = terms.length + 1;
  const h = Math.min(28, (floor(a) - 66) / n);
  const size = Math.min(13.5, h * 0.5);
  let y = 62 + (floor(a) - 62 - n * h - 6) / 2;
  let o = "";
  for (const { sign, w, m } of terms) {
    const cy = y + h / 2;
    const minus = sign === "−" || m === "ghost";
    o += `<rect x="${f1(31)}" y="${f1(cy - 8)}" width="16" height="16" rx="5" fill="${minus ? "#ffffff" : PALE}"${minus ? ` stroke="${NEUTRAL}" stroke-dasharray="2 2"` : ""}/>`;
    if (sign) o += axisSign(39, cy + 4, sign);
    o += T(c, 58, cy + size * 0.36, w, size, minus ? MUTED : INKD, 500);
    y += h;
  }
  o += `<path d="M31 ${f1(y + 3)}H372" stroke="${SOFT}" stroke-width="1.5"/>`;
  y += 6;
  o += `${band(c, 28, y + 1, 344, h - 2)}<rect x="31" y="${f1(y + h / 2 - 8)}" width="16" height="16" rx="5" fill="${c.acc}"/>`;
  o += axisSign(39, y + h / 2 + 4, "=", "#ffffff");
  o += T(
    c,
    58,
    y + h / 2 + size * 0.36,
    str(a.result),
    Math.min(size + 0.5, fit(str(a.result), 300, size + 0.5)),
    c.acc,
    600,
  );
  return o + noteLine(c, a);
}

/** Bars on a real scale: each row its name, a pale track with its bar, and
 *  its words; the point's row in the band. A row with no value is dashed.
 *  rows: [label, value or null, its words, lit]. */
function bars(c: Ctx, a: Args): string {
  // Redrawn 2026-12-22: each row is its label and its figure on one line with
  // the bar under them, as `pairs` is, so a long label keeps its size (it had
  // been shrunk into a 76-unit column, to a size nobody could read) and the
  // rows fill the card's height.
  const rows = (Array.isArray(a.rows) ? a.rows : []) as Array<
    [string, number | null, string, boolean]
  >;
  const max = num(a.max, 100);
  const tick = str(a.tick);
  const x0 = 40;
  const axis = 18;
  const h = Math.min(56, (floor(a) - 66 - axis) / Math.max(1, rows.length));
  // Rows that reach the foot of the card stop short of the logomark's corner.
  const low = 62 + (floor(a) - 62 - axis - rows.length * h) / 2 + rows.length * h + axis > 204;
  const W = low ? 296 : 320;
  const big = h >= 40;
  const type = big ? 13.5 : Math.max(10.5, h * 0.36);
  const thick = big ? 11 : Math.max(6, h * 0.24);
  let y = 62 + (floor(a) - 62 - axis - rows.length * h) / 2;
  let o = "";
  for (const [label, v, words, hot] of rows) {
    const line = y + h / 2 - (big ? 6 : 3);
    const barY = y + h / 2 + (big ? 3 : 2);
    if (hot) o += band(c, 28, y + 3, W + 24, h - 6);
    const wordSize = Math.min(type, fit(words, 130, type));
    const room = W - Math.min(130, tw(words, wordSize)) - 14;
    o += T(
      c,
      x0,
      line,
      label,
      Math.min(type, fit(label, room, type)),
      hot ? c.acc : MUTED,
      hot ? 600 : 500,
    );
    o += T(c, x0 + W, line, words, wordSize, hot ? c.acc : INKD, 600, "end");
    if (v === null)
      o += `<rect x="${x0 + 0.5}" y="${f1(barY + 0.5)}" width="${W - 1}" height="${f1(thick - 1)}" rx="${f1((thick - 1) / 2)}" fill="#ffffff" stroke="${NEUTRAL}" stroke-dasharray="3 3"/>`;
    else
      o +=
        cap(x0, barY, W, thick, hot ? "#ffffff" : PALE) +
        cap(x0, barY, (W * v) / max, thick, hot ? c.acc : SOFT);
    y += h;
  }
  o +=
    axisLabel(x0, y + 13, `0${tick}`, "start") + axisLabel(x0 + W, y + 13, `${max}${tick}`, "end");
  return o + noteLine(c, a);
}

/** Two or three conditions with no scale: each a row with its bar and its
 *  word; the point's row in the band. rows: [label, word, share, lit]. */
function pairs(c: Ctx, a: Args): string {
  const rows = (Array.isArray(a.rows) ? a.rows : []) as Array<[string, string, number, boolean]>;
  const h = Math.min(58, (floor(a) - 66) / rows.length);
  let y = 62 + (floor(a) - 62 - rows.length * h) / 2;
  let o = "";
  for (const [label, word, v, hot] of rows) {
    if (hot) o += band(c, 28, y + 3, 344, h - 6);
    o += T(
      c,
      40,
      y + h / 2 - 6,
      label,
      Math.min(12.5, fit(label, 200, 12.5)),
      hot ? c.acc : MUTED,
      hot ? 600 : 500,
    );
    o += T(
      c,
      360,
      y + h / 2 - 6,
      word,
      Math.min(13, fit(word, 120, 13)),
      hot ? c.acc : INKD,
      600,
      "end",
    );
    o +=
      cap(40, y + h / 2 + 3, 320, 10, hot ? "#ffffff" : PALE) +
      cap(40, y + h / 2 + 3, 320 * v, 10, hot ? c.acc : SOFT);
    y += h;
  }
  return o + noteLine(c, a);
}

/** A number line: a pale track, the range between two values in the band,
 *  and each value over its marker. points: [value, figure, words, lit]. */
function numline(c: Ctx, a: Args): string {
  const lo = num(a.lo);
  const hi = num(a.hi, 1);
  const x0 = 44;
  const x1 = 356;
  const y = 160;
  const X = (v: number) => x0 + ((x1 - x0) * (v - lo)) / (hi - lo);
  let o = cap(x0 - 6, y - 5, x1 - x0 + 12, 10, PALE);
  const zone = a.zone as [number, number, string] | undefined;
  if (zone)
    o +=
      cap(X(zone[0]), y - 5, X(zone[1]) - X(zone[0]), 10, c.chip) +
      T(c, (X(zone[0]) + X(zone[1])) / 2, y + 38, zone[2], 11, MUTED, 500, "middle");
  const ticks = (Array.isArray(a.ticks) ? a.ticks : [lo, hi]) as number[];
  for (const v of ticks) o += axisLabel(X(v), y + 22, String(v));
  if (a.per) o += T(c, x1 + 6, y - 14, str(a.per), 10.5, MUTED, 500, "end");
  for (const [v, fig, words, hot] of (a.points ?? []) as Array<[number, string, string, boolean]>) {
    const col = hot ? c.acc : INKD;
    o += sq(X(v), y, hot ? c.acc : "#8f97a6", 6);
    o +=
      T(c, X(v), y - 40, fig, 25, col, 650, "middle") +
      T(c, X(v), y - 22, words, 11.5, hot ? c.acc : MUTED, hot ? 600 : 500, "middle");
  }
  return o;
}

/** Two tracks over time; the second breaks, and the gap is the point. */
function tracks(c: Ctx, a: Args): string {
  return `${
    T(c, 38, 100, str(a.a), 12.5, MUTED) +
    cap(38, 108, 324, 10, SOFT) +
    band(c, 28, 134, 344, 66) +
    T(c, 38, 156, str(a.b), 12.5, c.acc, 600) +
    cap(38, 164, 108, 10, c.acc) +
    cap(254, 164, 108, 10, c.acc)
  }<rect x="150.5" y="164.5" width="99" height="9" rx="4.5" fill="#ffffff" stroke="${c.acc}" stroke-dasharray="3 3"/>${T(c, 200, 192, str(a.gap), 12, c.acc, 600, "middle")}`;
}

/** Two lines parting from one start: what rose (the point) and what fell. */
function slope(c: Ctx, a: Args): string {
  const up = strs(a.up);
  const down = strs(a.down);
  return `<path d="M40 204H250" stroke="${PALE}" stroke-width="2"/>${a.start ? T(c, 40, 222, str(a.start), 10.5) : ""}<path d="M44 150 L112 160 L180 172 L248 184" fill="none" stroke="${SOFT}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M44 150 C118 148 190 130 248 96" fill="none" stroke="${c.acc}" stroke-width="3" stroke-linecap="round"/>${sq(44, 150, "#8f97a6", 5)}${sq(248, 96, c.acc, 5)}${sq(248, 184, SOFT, 5)}${band(c, 262, 76, 110, 42)}${T(c, 271, 93, up[0] ?? "", Math.min(12, fit(up[0] ?? "", 94, 12)), c.acc, 600)}${T(c, 271, 109, up[1] ?? "", Math.min(11, fit(up[1] ?? "", 94, 11)), c.acc, 500)}${T(c, 271, 181, down[0] ?? "", Math.min(12, fit(down[0] ?? "", 94, 12)), INKD, 600)}${T(c, 271, 197, down[1] ?? "", Math.min(11, fit(down[1] ?? "", 94, 11)), MUTED, 500)}`;
}

/** A range of multiples against a reference at 1×: two rows on one scale. */
function range(c: Ctx, a: Args): string {
  const max = num(a.max, 9);
  const lo = num(a.lo);
  const hi = num(a.hi);
  const x0 = 40;
  const W = 320;
  const X = (v: number) => x0 + (W * v) / max;
  let o =
    T(c, 40, 92, str(a.ref), 12.5, MUTED) +
    cap(x0, 100, W, 10, PALE) +
    cap(x0, 100, X(1) - x0, 10, SOFT);
  o += band(c, 28, 126, 344, 58) + T(c, 40, 148, str(a.label), 12.5, c.acc, 600);
  if (a.per) o += T(c, 360, 148, str(a.per), 11, c.acc, 500, "end");
  o += cap(x0, 158, W, 10, "#ffffff") + cap(X(lo), 158, X(hi) - X(lo), 10, c.acc);
  for (const v of [0, 1, lo, hi]) o += axisLabel(X(v), 204, `${v}×`);
  return o;
}

/** n in 100, as a grid of squares, with the figure and what it counts. */
function waffle(c: Ctx, a: Args): string {
  const n = num(a.n);
  let o = "";
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const col = i % 10;
    o += `<rect x="${40 + col * 13}" y="${74 + r * 13}" width="10.5" height="10.5" rx="3" fill="${i >= 100 - n ? c.acc : PALE}"/>`;
  }
  return (
    o +
    T(c, 196, 126, `${n}%`, 38, c.acc, 700) +
    T(c, 196, 150, str(a.label), Math.min(12.5, fit(str(a.label), 170, 12.5)), INKD, 500) +
    T(c, 196, 168, str(a.rest), Math.min(12.5, fit(str(a.rest), 170, 12.5)), MUTED, 500)
  );
}

/** A level over time that falls during a period (the pale panel) and
 *  returns after it (the point). labels: [the level, the period, the low,
 *  the return]. No values. */
function curve(c: Ctx, a: Args): string {
  const [l0, l1, l2, l3] = strs(a.labels);
  return `<rect x="124" y="70" width="124" height="134" rx="10" fill="${PALE}"/>${T(c, 186, 88, l1 ?? "", 11.5, MUTED, 500, "middle")}<path d="M40 204H360" stroke="${PALE}" stroke-width="2"/><path d="M40 104 C86 104 104 108 128 146 C152 184 200 188 248 188" fill="none" stroke="${SOFT}" stroke-width="3" stroke-linecap="round"/><path d="M248 188 C288 188 308 128 356 106" fill="none" stroke="${c.acc}" stroke-width="3" stroke-linecap="round"/>${sq(40, 104, "#8f97a6", 5)}${sq(248, 188, SOFT, 5)}${sq(356, 106, c.acc, 5)}${T(c, 50, 94, l0 ?? "", 12.5, INKD, 600)}${T(c, 186, 176, l2 ?? "", 11.5, MUTED, 500, "middle")}${band(c, 366 - tw(l3 ?? "", 12.5) - 18, 72, tw(l3 ?? "", 12.5) + 16, 22)}${T(c, 358, 87, l3 ?? "", 12.5, c.acc, 600, "end")}`;
}

/** Something done every day against something done now and then: two rows
 *  of marks, the rare row in the band and one of its marks named. */
function strips(c: Ctx, a: Args): string {
  let o = T(c, 38, 96, str(a.a), 12.5, MUTED);
  for (let i = 0; i < 27; i++)
    o += `<rect x="${f1(38 + i * 12.1)}" y="104" width="7" height="14" rx="3" fill="${SOFT}"/>`;
  o += band(c, 28, 136, 344, 64) + T(c, 38, 157, str(a.b), 12.5, c.acc, 600);
  for (const i of [3, 14, 25])
    o += `<rect x="${f1(38 + i * 12.1)}" y="166" width="7" height="14" rx="3" fill="${c.acc}"/>`;
  return o + T(c, 362, 157, str(a.out), Math.min(12, fit(str(a.out), 170, 12)), c.acc, 500, "end");
}

/** How sure each reading is: each row a capsule about one true value,
 *  narrowing to the point's. rows: [label, half width, lit]. */
function intervals(c: Ctx, a: Args): string {
  const rows = (Array.isArray(a.rows) ? a.rows : []) as Array<[string, number, boolean]>;
  const cx = 256;
  const h = Math.min(32, (floor(a) - 68) / rows.length);
  let y = 66 + (floor(a) - 66 - rows.length * h) / 2;
  let o = `<path d="M${cx} ${f1(y)}V${f1(y + rows.length * h)}" stroke="${SOFT}" stroke-width="1.5" stroke-dasharray="3 3"/>`;
  for (const [label, half, hot] of rows) {
    const cy = y + h / 2;
    if (hot) o += band(c, 28, y + 2, 344, h - 4);
    o += T(
      c,
      38,
      cy + 4.5,
      label,
      Math.min(12.5, fit(label, 100, 12.5)),
      hot ? c.acc : MUTED,
      hot ? 600 : 500,
    );
    const hw = half * 0.9;
    o += cap(cx - hw, cy - 5, 2 * hw, 10, hot ? c.acc : SOFT);
    y += h;
  }
  return o;
}

/** A level that steps down and stays down (the point), with one spike. */
function steps(c: Ctx, a: Args): string {
  return `<path d="M40 206H360" stroke="${PALE}" stroke-width="2"/><path d="M150 104H360" stroke="${SOFT}" stroke-width="1.5" stroke-dasharray="3 4"/><path d="M40 104H150" stroke="${SOFT}" stroke-width="3" stroke-linecap="round"/><path d="M150 104V176H360" fill="none" stroke="${c.acc}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M238 176 C252 176 256 112 266 112 C276 112 280 176 294 176z" fill="${c.chip}"/><path d="M238 176 C252 176 256 112 266 112 C276 112 280 176 294 176" fill="none" stroke="${SOFT}" stroke-width="2.5" stroke-linecap="round"/>${T(c, 42, 94, str(a.a), 12.5, MUTED, 500)}${T(c, 266, 102, str(a.spike), 12.5, INKD, 600, "middle")}${T(c, 160, 197, str(a.b), 12.5, c.acc, 600)}`;
}

/** Two small cards: what passes from one to the other (arrows), and what
 *  stays behind (the point, dashed on the far side). */
function handoff(c: Ctx, a: Args): string {
  const passed = strs(a.passed);
  const kept = str(a.kept);
  const rows = passed.length + 1;
  const h = Math.min(30, 112 / rows);
  const top = 92;
  let o = `<rect x="28.5" y="66.5" width="143" height="${f1(top - 56 + rows * h)}" rx="10" fill="#ffffff" stroke="${PALE}" stroke-width="1.5"/><rect x="228.5" y="66.5" width="143" height="${f1(top - 56 + rows * h)}" rx="10" fill="#ffffff" stroke="${PALE}" stroke-width="1.5"/>`;
  o += T(c, 40, 84, str(a.from), 11, MUTED) + T(c, 240, 84, str(a.to), 11, MUTED);
  passed.forEach((w, i) => {
    const cy = top + i * h + h / 2;
    o +=
      cap(38, cy - 11, 123, 22, PALE) +
      T(c, 99.5, cy + 4.5, w, Math.min(12.5, fit(w, 108, 12.5)), INKD, 500, "middle");
    o += `<path d="M180 ${f1(cy)}h34" stroke="${SOFT}" stroke-width="1.6"/><path d="M220 ${f1(cy)}l-7 -4v8z" fill="${SOFT}"/>`;
    o +=
      cap(238, cy - 11, 123, 22, PALE) +
      T(c, 299.5, cy + 4.5, w, Math.min(12.5, fit(w, 108, 12.5)), INKD, 500, "middle");
  });
  const cy = top + passed.length * h + h / 2;
  o +=
    cap(38, cy - 11, 123, 22, c.chip) +
    T(c, 99.5, cy + 4.5, kept, Math.min(12.5, fit(kept, 108, 12.5)), c.acc, 600, "middle");
  o += `<path d="M180 ${f1(cy)}h34" stroke="${SOFT}" stroke-width="1.6" stroke-dasharray="3 4"/>`;
  o += `<rect x="238.5" y="${f1(cy - 10.5)}" width="122" height="21" rx="10.5" fill="#ffffff" stroke="${NEUTRAL}" stroke-dasharray="3 3"/>${T(c, 299.5, cy + 4.5, kept, Math.min(12.5, fit(kept, 108, 12.5)), MUTED, 500, "middle")}`;
  return o + noteLine(c, a);
}

/** Two lists under their headings, each a small card with a rail. */
function lists(c: Ctx, a: Args): string {
  const col = (head: string, words: string[], x: number) =>
    `<rect x="${x + 0.5}" y="66.5" width="165" height="${floor(a) - 72}" rx="10" fill="#ffffff" stroke="${PALE}" stroke-width="1.5"/>${T(c, x + 12, 84, head, 11, MUTED)}${rail(
      c,
      words.map((w) => mk(w)),
      x + 6,
      x + 160,
      92,
      floor(a) - 12,
    )}`;
  return col(str(a.lh), strs(a.left), 28) + col(str(a.rh), strs(a.right), 206) + noteLine(c, a);
}

/** A checklist down a rail: ticked items, then what comes out in the band. */
function checklist(c: Ctx, a: Args): string {
  const items = strs(a.items);
  const done = num(a.done, items.length);
  const n = items.length + (a.out ? 1 : 0);
  const h = Math.min(27, 166 / n);
  let y = 64 + (170 - n * h) / 2;
  let o = "";
  items.forEach((t, i) => {
    const on = i < done;
    const cy = y + h / 2;
    o += `<rect x="${f1(33)}" y="${f1(cy - 7)}" width="14" height="14" rx="4.5" fill="${on ? SOFT : "#ffffff"}"${on ? "" : ` stroke="${SOFT}" stroke-width="1.5"`}/>`;
    if (on)
      o += `<path d="M${f1(36.5)} ${f1(cy)}l2.6 2.6l4.6 -5.4" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    o += T(c, 58, cy + 4.6, t, Math.min(13, fit(t, 300, 13)), on ? INKD : MUTED, 500);
    y += h;
  });
  if (a.out) {
    const cy = y + h / 2;
    o += `${band(c, 28, y + 1, 344, h - 2)}<rect x="33" y="${f1(cy - 7)}" width="14" height="14" rx="4.5" fill="${c.acc}"/>${T(c, 58, cy + 4.6, str(a.out), 13, c.acc, 600)}`;
  }
  return o;
}

/** A piece's paragraphs as a row of blocks, the load-bearing ones lit, and
 *  what they make in the band. */
function blocks(c: Ctx, a: Args): string {
  const count = num(a.count, 8);
  const lit = new Set((Array.isArray(a.lit) ? a.lit : []) as number[]);
  const w = (324 - (count - 1) * 7) / count;
  let o = T(c, 38, 92, str(a.label), 11.5, MUTED);
  for (let i = 0; i < count; i++)
    o += `<rect x="${f1(38 + i * (w + 7))}" y="102" width="${f1(w)}" height="58" rx="7" fill="${lit.has(i) ? c.acc : PALE}"/>`;
  o += band(c, 28, 174, 344, 28) + sq(40, 188, c.acc) + T(c, 58, 192.6, str(a.out), 13, c.acc, 600);
  if (a.note) o += T(c, 38, 222, str(a.note), 11);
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

// ---- the plates (2026-12-22) ------------------------------------------------------
// The cover redrawn from a blank page, after the author asked for a design
// that was "improved dramatically" and not held to the earlier one: each
// piece stands on one deep colour and is drawn in white, with the quieter
// shapes in a lighter shade of the same colour and the point as the one
// solid white shape. A count is the things counted, amounts are slabs,
// columns or circles, shares are a dial, a chain ends in one large disc or
// climbs as steps, a procedure is a numbered list. The piece's name is a
// caption at the foot beside the mark. Which drawing a piece gets is fixed
// by its data and its address, so a list comes out varied.

const WHITE = "#ffffff";
/** How solid a lighter shape is when a white figure sits inside it. At 0.45
 *  white on it measures at least 3.7:1 on every one of the six colours
 *  (cobalt is the weakest); at 0.62 cobalt fell to 3.0. */
const QUIET = 0.45;
/** Text on a plate. `quiet` text is furniture (a list number, "not yet") and
 *  is not recorded as a word of the piece. */
function P(
  c: Ctx,
  x: number,
  y: number,
  t: string,
  size: number,
  o: {
    w?: number;
    a?: "start" | "middle" | "end";
    op?: number;
    fill?: string;
    quiet?: boolean;
    tight?: number;
  } = {},
): string {
  if (!o.quiet) c.texts.push(t);
  const op = o.op !== undefined && o.op < 1 ? ` fill-opacity="${o.op}"` : "";
  return `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1(size)}" font-weight="${o.w ?? 500}" fill="${o.fill ?? WHITE}"${op} text-anchor="${o.a ?? "start"}" letter-spacing="${f1(-(o.tight ?? 0.012) * size)}" ${F}>${esc(t)}</text>`;
}
const box = (x: number, y: number, w: number, h: number, fill: string, op = 1, r = 0) =>
  `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(w, 0))}" height="${f1(h)}" rx="${r}" fill="${fill}"${op < 1 ? ` fill-opacity="${op}"` : ""}/>`;
const rule = (x1: number, y1: number, x2: number, y2: number, col = WHITE, op = 0.2, w = 1) =>
  `<path d="M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}" stroke="${col}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;
/** Words broken over lines no wider than `maxw`. */
function lines(t: string, size: number, maxw: number, max = 3): string[] {
  const out = [""];
  for (const word of t.split(/\s+/)) {
    const last = out[out.length - 1] ?? "";
    const trial = last ? `${last} ${word}` : word;
    if (!last || tw(trial, size) <= maxw) out[out.length - 1] = trial;
    else out.push(word);
  }
  return out.slice(0, max);
}
const PM = 24; // the plate's margin
const PTOP = 26;
const PBOT = 190;

type BarRow = [string, number | null, string, boolean];

/** Small whole numbers, drawn as the things counted. */
function counted(c: Ctx, rows: BarRow[]): string {
  c.kind = "counted";
  const most = Math.max(...rows.map((r) => r[1] ?? 0));
  const [cols, s, gap] = most > 36 ? [12, 9.5, 3] : [9, 12.5, 3.5];
  let o = "";
  rows.slice(0, 2).forEach(([label, n, words, hot], i) => {
    const x = PM + i * 184;
    const m = /^(\$?[\d.,]+[a-zA-Z%]?)\s*(.*)$/.exec(words);
    const figure = m?.[1] ?? words;
    const unit = m?.[2] ?? "";
    const col = hot ? WHITE : c.tint;
    o += P(c, x, 46, label, Math.min(13, fit(label, 168, 13)), {
      w: hot ? 600 : 500,
      op: hot ? 1 : 0.8,
    });
    o += P(c, x, 104, figure, 62, { w: 650, fill: col, tight: 0.045 });
    if (unit)
      o += P(
        c,
        x + tw(figure, 62) * 0.94 + 8,
        104,
        unit,
        Math.min(15, fit(unit, 168 - tw(figure, 62) - 10, 15)),
        { fill: col },
      );
    for (let k = 0; k < (n ?? 0); k++)
      o += box(
        x + (k % cols) * (s + gap),
        120 + Math.floor(k / cols) * (s + gap),
        s,
        s,
        col,
        hot ? 1 : 0.78,
        2.6,
      );
  });
  return o;
}

/** Amounts as slabs running in from the edge; the figure sits inside a slab
 *  long enough to hold it, else at the margin. rows: [label, share, words, lit]. */
function slabs(c: Ctx, rows: Array<[string, number, string, boolean]>): string {
  c.kind = "slabs";
  const n = rows.length;
  const h = (PBOT - PTOP + 4) / n;
  const thick = n <= 2 ? 46 : n === 3 ? 31 : n === 4 ? 22 : 14;
  const val = n <= 2 ? 30 : n === 3 ? 23 : n === 4 ? 18 : 15;
  const lab = n <= 3 ? 13 : n === 4 ? 12 : 11;
  let o = "";
  rows.forEach(([label, v, words, hot], i) => {
    const by = PTOP + i * h + h - thick - 4;
    const end = PM + 352 * Math.max(0, Math.min(v, 1));
    const mid = by + thick / 2 + val * 0.35;
    const size = Math.min(val, fit(words, 200, val));
    o += P(c, PM, by - 7, label, Math.min(lab, fit(label, 352, lab)), {
      w: hot ? 600 : 500,
      op: hot ? 1 : 0.8,
    });
    o += box(-4, by, end + 4, thick, hot ? WHITE : c.tint, hot ? 1 : QUIET, 3);
    if (end > 400 - PM - tw(words, size) - 14)
      o += P(c, end - 12, mid, words, size, {
        w: 650,
        a: "end",
        fill: hot ? c.deep : WHITE,
        tight: 0.035,
      });
    else o += P(c, 400 - PM, mid, words, size, { w: 650, a: "end", tight: 0.035 });
  });
  return o;
}

/** Amounts as columns standing on the foot, each with its figure and name.
 *  The columns share the plate's width. */
function columns(c: Ctx, rows: BarRow[]): string {
  c.kind = "columns";
  const n = rows.length;
  const gap = 14;
  const w = (352 - (n - 1) * gap) / n;
  const max = Math.max(...rows.map((r) => r[1] ?? 0), 1);
  let o = "";
  rows.forEach(([label, v, words, hot], i) => {
    const x = PM + i * (w + gap);
    const h = Math.max(6, (104 * (v ?? 0)) / max);
    const y = 204 - h;
    o += box(x, y, w, h + 4, hot ? WHITE : c.tint, hot ? 1 : 0.62, 3);
    o += P(c, x, y - 9, words, Math.min(21, fit(words, w - 2, 21)), { w: 650, tight: 0.03 });
    [...lines(label, 11.5, w - 2, 2)].reverse().forEach((ln, k) => {
      o += P(c, x, y - 33 - k * 14, ln, 11.5, {
        w: hot ? 600 : 500,
        op: hot ? 1 : 0.8,
        quiet: true,
      });
    });
    c.texts.push(label);
  });
  return o;
}

/** Amounts as circles, their areas in proportion, standing on one line with
 *  each one's name under it. A circle too small to hold its figure wears it
 *  above. */
function circles(c: Ctx, rows: BarRow[]): string {
  c.kind = "circles";
  const max = Math.max(...rows.map((r) => r[1] ?? 0), 1);
  const share = rows.map((r) => Math.sqrt((r[1] ?? 0) / max));
  const gap = 16;
  const base = 158;
  let R = 64;
  const slots = () => share.map((s) => Math.max(2 * Math.max(13, R * s), 64));
  while (R > 30 && slots().reduce((a, b) => a + b, 0) + (rows.length - 1) * gap > 352) R -= 2;
  const slot = slots();
  let x = PM + (352 - slot.reduce((a, b) => a + b, 0) - (rows.length - 1) * gap) / 2;
  let o = rule(PM, base + 0.5, 400 - PM, base + 0.5, WHITE, 0.2);
  rows.forEach(([label, , words, hot], i) => {
    const r = Math.max(13, R * (share[i] ?? 0));
    const w = slot[i] ?? 64;
    const cx = x + w / 2;
    const cy = base - r;
    o += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="${hot ? WHITE : c.tint}"${hot ? "" : ` fill-opacity="${QUIET}"`}/>`;
    o +=
      r >= 30 && fit(words, 2 * r - 14, 19) >= 12.5
        ? P(c, cx, cy + 6, words, Math.min(19, fit(words, 2 * r - 14, 19)), {
            w: 650,
            a: "middle",
            fill: hot ? c.deep : WHITE,
            tight: 0.03,
          })
        : P(c, cx, cy - r - 7, words, Math.min(14, fit(words, w + gap - 4, 14)), {
            w: 650,
            a: "middle",
          });
    lines(label, 11, w + gap - 6, 3).forEach((ln, k) => {
      o += P(c, cx, base + 16 + k * 12.5, ln, 11, {
        w: hot ? 600 : 500,
        a: "middle",
        op: hot ? 1 : 0.84,
        quiet: true,
      });
    });
    c.texts.push(label);
    x += w + gap;
  });
  return o;
}

/** Shares as rings on a dial, with each one's name and words beside it.
 *  rows: [label, words, share, lit]. */
function dial(c: Ctx, rows: Array<[string, string, number, boolean]>): string {
  c.kind = "dial";
  const cx = 298;
  const cy = 110;
  const n = rows.length;
  let o = "";
  rows.forEach(([, , v, hot], i) => {
    const r = 78 - i * 25;
    const share = Math.max(0.004, Math.min(v, 0.9999));
    const a = 2 * Math.PI * share;
    o += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${WHITE}" stroke-opacity="0.11" stroke-width="17"/>`;
    o += `<path d="M${cx} ${cy - r}A${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${f1(cx + r * Math.sin(a))} ${f1(cy - r * Math.cos(a))}" fill="none" stroke="${hot ? WHITE : c.tint}"${hot ? "" : ' stroke-opacity="0.8"'} stroke-width="17"/>`;
  });
  const block = n <= 2 ? 62 : 46;
  let y = PTOP + (164 - n * block) / 2 + 6;
  for (const [label, words, , hot] of rows) {
    const vs = n <= 2 ? 34 : 25;
    o += P(c, PM, y + 14, label, Math.min(13, fit(label, 180, 13)), {
      w: hot ? 600 : 500,
      op: hot ? 1 : 0.8,
    });
    o += P(c, PM, y + 18 + vs, words, Math.min(vs, fit(words, 180, vs)), {
      w: 650,
      fill: hot ? WHITE : c.tint,
      tight: 0.04,
    });
    y += block + (n <= 2 ? 10 : 4);
  }
  return o;
}

/** A chain as small steps on a line that end in one large disc: the point.
 *  The steps share the room left of the disc, each label inside its own share. */
function chain(c: Ctx, nodes: string[], note = ""): string {
  c.kind = "chain";
  const cy = 108;
  const R = 70;
  const cx = 400 - PM - R + 26;
  const small = nodes.length - 1;
  const room = cx - R - 16 - PM;
  const col = room / small;
  const size = small === 1 ? 17 : small === 2 ? 13.5 : 12;
  let o = `${rule(PM + 9.5, cy, cx - R - 12, cy, c.tint, 0.9, 2.2)}<path d="M${f1(cx - R - 3)} ${cy}l-10 -5.5v11z" fill="${c.tint}"/>`;
  for (let i = 0; i < small; i++) {
    const x = PM + 9.5 + i * col;
    o += `<circle cx="${f1(x)}" cy="${cy}" r="9.5" fill="${c.deep}" stroke="${c.tint}" stroke-width="2.4"/>`;
    lines(nodes[i] ?? "", size, col - 14, 4).forEach((ln, k) => {
      o += P(c, x - 9, cy + 36 + k * (size + 4), ln, size, { op: 0.9, quiet: true });
    });
    c.texts.push(nodes[i] ?? "");
  }
  const last = nodes[nodes.length - 1] ?? "";
  const big = last.length < 16 ? 17 : 15;
  const ls = lines(last, big, 2 * R - 44, 4);
  const y0 = cy - ((ls.length - 1) * (big + 4)) / 2 + big * 0.34;
  o += `<circle cx="${f1(cx)}" cy="${cy}" r="${R}" fill="${WHITE}"/>`;
  ls.forEach((ln, k) => {
    o += P(c, cx - 11, y0 + k * (big + 4), ln, big, {
      w: 650,
      a: "middle",
      fill: c.deep,
      quiet: true,
    });
  });
  c.texts.push(last);
  if (note)
    o += P(c, PM, 192, note, Math.min(12.5, fit(note, 2 * (cx - R) - 60, 12.5)), { op: 0.7 });
  return o;
}

/** A chain as steps that climb to the point. */
function stair(c: Ctx, nodes: string[]): string {
  c.kind = "stair";
  const n = nodes.length;
  const sw = 352 / n;
  const sh = n <= 3 ? 34 : 27;
  let o = "";
  nodes.forEach((t, i) => {
    const hot = i === n - 1;
    const x = PM + i * sw;
    const top = 186 - (i + 1) * sh;
    const size = n <= 3 ? 13 : 12;
    o += box(
      x,
      top,
      sw + (hot ? 40 : 0),
      210 - top,
      hot ? WHITE : c.tint,
      hot ? 1 : 0.32 + 0.16 * i,
    );
    [...lines(t, size, sw - 10)].reverse().forEach((ln, k) => {
      o += P(c, x + 2, top - 9 - k * (size + 3.5), ln, size, {
        w: hot ? 650 : 500,
        op: hot ? 1 : 0.88,
        quiet: true,
      });
    });
    c.texts.push(t);
  });
  return o;
}

/** One or two routes, each a line of steps joined by an arrow or a sign; the
 *  point in a white pill. One route alone is set large enough to cross the
 *  plate, and may carry a note under it. */
function routes(c: Ctx, rows: string[], note = ""): string {
  c.kind = "routes";
  const n = rows.length;
  const h = (PBOT - PTOP) / n;
  let o = "";
  rows.forEach((row, i) => {
    const bits = row.split(/\s+([→+−=>])\s+/);
    const parts = bits.filter((_, k) => k % 2 === 0).map((p) => mk(p.trim()));
    const ops = bits.filter((_, k) => k % 2 === 1);
    const marked = parts.some(([, m]) => m === "hot");
    const y = PTOP + i * h + h / 2 - (note && n === 1 ? 10 : 0);
    const total = parts.reduce((s, [t], k) => s + tw(t, 14) + (k ? 28 : 0), 0);
    const size = Math.min(n === 1 ? 23 : 17, (14 * 322) / (total + 24));
    const u = size / 14;
    let x = PM;
    parts.forEach(([t, m], k) => {
      if (k) {
        const op = ops[k - 1] ?? "→";
        o +=
          op === "→"
            ? `${rule(x + 6 * u, y, x + 17 * u, y, c.tint, 0.95, 1.8 * u)}<path d="M${f1(x + 23 * u)} ${f1(y)}l${f1(-7 * u)} ${f1(-4 * u)}v${f1(8 * u)}z" fill="${c.tint}"/>`
            : P(c, x + 14 * u, y + size * 0.35, op, size * 1.05, {
                w: 600,
                a: "middle",
                fill: c.tint,
                quiet: true,
              });
        x += 28 * u;
      }
      const w = tw(t, size);
      if (m === "hot" || (!marked && k === parts.length - 1 && n === 1 && parts.length > 1)) {
        o += box(x - 2, y - size * 1.05, w + size * 1.5, size * 2.1, WHITE, 1, size * 1.05);
        o += P(c, x - 2 + size * 0.75, y + size * 0.35, t, size, { w: 650, fill: c.deep });
        x += w + size * 1.5 + 2;
      } else {
        o += P(c, x, y + size * 0.35, t, size, { op: m === "fade" || m === "ghost" ? 0.55 : 0.92 });
        x += w;
      }
    });
    if (i < n - 1) o += rule(PM, PTOP + (i + 1) * h, 400 - PM, PTOP + (i + 1) * h, WHITE, 0.18);
    if (note && n === 1)
      o += P(c, PM, y + size * 2.6 + 6, note, Math.min(13, fit(note, 340, 13)), { op: 0.7 });
  });
  return o;
}

/** Rows under fine rules, the last a white band: a procedure and its result,
 *  or a sum and what it comes to. */
function ledger(
  c: Ctx,
  rows: Array<{
    lead: string;
    text: string;
    dim?: boolean;
    struck?: boolean;
    tail?: "tick" | "notyet";
  }>,
  out: { lead: string; text: string },
): string {
  c.kind = "ledger";
  const n = rows.length + 1;
  const h = (204 - PTOP + 10) / n;
  const y0 = PTOP - 10;
  let o = "";
  rows.forEach((r, i) => {
    const y = y0 + i * h;
    const base = y + h / 2 + 5.5;
    const size = Math.min(15.5, fit(r.text, 250, 15.5));
    if (i < n - 2) o += rule(PM, y + h, 400 - PM, y + h, WHITE, 0.2);
    o += P(c, PM, base, r.lead, 17, { w: 600, fill: c.tint, quiet: true });
    o += P(c, PM + 34, base, r.text, size, { op: r.dim ? 0.55 : 0.92 });
    if (r.struck)
      o += rule(PM + 34, base - 5, PM + 34 + tw(r.text, size), base - 5, WHITE, 0.55, 1.3);
    if (r.tail === "tick")
      o += `<path d="M${400 - PM - 15} ${f1(base - 5)}l4.4 4.4 8-9.6" fill="none" stroke="${c.tint}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (r.tail === "notyet")
      o += P(c, 400 - PM, base, "not yet", 12.5, { a: "end", op: 0.55, quiet: true });
  });
  const y = y0 + (n - 1) * h;
  const base = y + h / 2 + 5.5;
  o += box(0, y + 2, 400, h - 2, WHITE);
  o +=
    out.lead === "="
      ? P(c, PM, base, "=", 19, { w: 600, fill: c.deep, quiet: true })
      : `<path d="M${PM} ${f1(base - 5)}h13m-5 -5l5 5-5 5" fill="none" stroke="${c.deep}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  o += P(c, PM + 34, base, out.text, Math.min(17, fit(out.text, 300, 17)), {
    w: 650,
    fill: c.deep,
  });
  return o;
}

/** Two short lists side by side under their headings; the point in a pill. */
function twoLists(c: Ctx, a: Args): string {
  c.kind = "twoLists";
  let o = "";
  const cols: Array<[string, string[], number]> = [
    [str(a.lh), strs(a.left), PM],
    [str(a.rh), strs(a.right), 212],
  ];
  for (const [head, items, x] of cols) {
    o +=
      P(c, x, 46, head, Math.min(12.5, fit(head, 160, 12.5)), { w: 600, op: 0.74 }) +
      rule(x, 56, x + 164, 56, WHITE, 0.22);
    items.slice(0, 4).forEach((it, k) => {
      const [t, m] = mk(it);
      const y = 82 + k * 30;
      const size = Math.min(14.5, fit(t, 156, 14.5));
      if (m === "hot")
        o +=
          box(x - 8, y - 19, 172, 28, WHITE, 1, 6) + P(c, x, y, t, size, { w: 650, fill: c.deep });
      else o += P(c, x, y, t, size, { op: m === "fade" || m === "ghost" ? 0.55 : 0.92 });
    });
  }
  return o;
}

/** A piece with no chart: what it is, its title set large, and, for a report,
 *  one dot for each source it cites. */
function titlePlate(c: Ctx, a: Args): string {
  c.kind = "titlePlate";
  const n = Number(/^(\d+) sources?$/.exec(str(a.note))?.[1] ?? 0);
  const room = n ? 196 : 344;
  const text = str(a.text);
  const most = (s: number) => (n ? 4 : s > 24 ? 2 : s > 19 ? 3 : 4);
  let size = n ? 21 : 30;
  while (size > 14 && lines(text, size, room, 9).length > most(size)) size -= 1;
  const ls = lines(text, size, room, 5);
  let o = a.label ? P(c, PM, 44, str(a.label), 12.5, { w: 600, op: 0.74 }) : "";
  c.texts.push(text);
  ls.forEach((ln, k) => {
    o += P(c, PM, 62 + size * 0.8 + k * size * 1.22, ln, size, {
      w: 600,
      tight: 0.022,
      quiet: true,
    });
  });
  if (a.note)
    o += P(c, PM, 190, str(a.note), Math.min(13, fit(str(a.note), 344, 13)), { op: 0.85 });
  if (n) {
    const [s, gap] = n <= 110 ? [9, 4.6] : n <= 190 ? [7, 3.6] : [5.4, 2.8];
    const cols = Math.floor((142 + gap) / (s + gap));
    const shown = Math.min(n, cols * Math.floor(166 / (s + gap)));
    const x0 = 400 - PM - (cols * (s + gap) - gap);
    const y0 = 190 - (Math.ceil(shown / cols) * (s + gap) - gap);
    for (let k = 0; k < shown; k++)
      o += `<circle cx="${f1(x0 + (k % cols) * (s + gap) + s / 2)}" cy="${f1(y0 + Math.floor(k / cols) * (s + gap) + s / 2)}" r="${f1(s / 2)}" fill="${c.tint}" fill-opacity="0.9"/>`;
  }
  return o;
}

/** The plate for a spec, or null where the unit keeps its earlier drawing
 *  (repainted for the field by `onField`). `h` is the piece's own number,
 *  which picks between two drawings of the same data. */
function plate(c: Ctx, unit: string, a: Args, h: number): string | null {
  if (unit === "bars") {
    const rows = (Array.isArray(a.rows) ? a.rows : []) as BarRow[];
    if (!rows.length) return null;
    const max = num(a.max, Math.max(...rows.map((r) => r[1] ?? 0), 1));
    const whole = rows.every((r) => Number.isInteger(r[1]) && (r[1] ?? 0) > 0 && (r[1] ?? 0) <= 54);
    if (whole && rows.length <= 2) return counted(c, rows);
    const any = rows.every((r) => r[1] !== null);
    const least = Math.min(...rows.map((r) => r[1] ?? 0)) / max;
    if (any && h % 3 === 0 && rows.length <= 3 && least >= 0.004) return circles(c, rows);
    if (
      any &&
      h % 3 === 1 &&
      rows.length >= 3 &&
      rows.length <= 4 &&
      least >= 0.12 &&
      rows.every((r) => r[0].length <= 22)
    )
      return columns(c, rows);
    return slabs(
      c,
      rows.map((r) => [r[0], (r[1] ?? 0) / max, r[2], r[3]]),
    );
  }
  if (unit === "pairs") {
    const rows = (Array.isArray(a.rows) ? a.rows : []) as Array<[string, string, number, boolean]>;
    if (!rows.length || a.note) return null;
    const figures = rows.every((r) => /\d/.test(r[1]) && r[1].length <= 12);
    if (figures && h % 2 === 1)
      return slabs(
        c,
        rows.map((r) => [r[0], r[2], r[1], r[3]]),
      );
    return rows.length <= 3 ? dial(c, rows) : null;
  }
  if (unit === "flow") {
    const items = strs(a.nodes).map(mk);
    const plain = items.every(([, m], i) => m === "" || (m === "hot" && i === items.length - 1));
    if (!plain || items.length < 2 || items.length > 4) return null;
    if (a.note)
      return items.length <= 3
        ? chain(
            c,
            items.map(([t]) => t),
            str(a.note),
          )
        : null;
    const words = items.map(([t]) => t);
    return items.length >= 3 && h % 2 === 0 ? stair(c, words) : chain(c, words);
  }
  if (unit === "paths") {
    const rows = strs(a.rows);
    if (!rows.length || rows.length > 2 || (a.note && rows.length > 1)) return null;
    return routes(c, rows, str(a.note));
  }
  if (unit === "checklist") {
    const items = strs(a.items);
    const done = num(a.done, items.length);
    if (!items.length || items.length > 5) return null;
    return ledger(
      c,
      items.map((t, i) => ({
        lead: String(i + 1),
        text: t,
        dim: i >= done,
        tail: i < done ? "tick" : "notyet",
      })),
      { lead: "→", text: str(a.out) },
    );
  }
  if (unit === "sum") {
    const terms = strs(a.terms);
    if (!terms.length || terms.length > 5) return null;
    return ledger(
      c,
      terms.map((t) => {
        const m = /^([+−-])?\s*(.*)$/.exec(t);
        const sign = m?.[1] ?? "";
        const [text, mark] = mk(m?.[2] ?? t);
        const minus = sign === "−" || sign === "-";
        return {
          lead: sign,
          text,
          dim: minus || mark === "ghost" || mark === "fade",
          struck: minus,
        };
      }),
      { lead: "=", text: mk(str(a.result))[0] },
    );
  }
  if (unit === "lists")
    return strs(a.left).length <= 4 && strs(a.right).length <= 4 ? twoLists(c, a) : null;
  if (unit === "titled") return a.hot ? null : titlePlate(c, a);
  return null;
}

/** An earlier unit's drawing, made for a white card, repainted for the
 *  field: ink becomes white, grey marks the lighter shade, the point white
 *  on a faint band. */
function onField(body: string, c: Ctx): string {
  const shape: Record<string, [string, number]> = {
    [GROUND]: [WHITE, 0.1],
    [INKD]: [WHITE, 1],
    [MUTED]: [WHITE, 0.8],
    [NEUTRAL]: [c.tint, 1],
    [AXIS]: [WHITE, 0.4],
    [GRID]: [WHITE, 0.16],
    [SOFT]: [c.tint, 0.7],
    [PALE]: [WHITE, 0.12],
    [POINT]: [WHITE, 1],
    [POINT_BAND]: [WHITE, 0.16],
  };
  return body.replace(/<(\w+)\b[^>]*>/g, (tag, name: string) =>
    tag.replace(/(fill|stroke)="(#[0-9a-fA-F]{6})"/g, (m: string, attr: string, hex: string) => {
      if (name === "text" && hex === GROUND) return `${attr}="${c.deep}"`;
      const to = shape[hex];
      return to ? `${attr}="${to[0]}"${to[1] < 1 ? ` ${attr}-opacity="${to[1]}"` : ""}` : m;
    }),
  );
}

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
): { svg: string; texts: string[]; kind: string } {
  const { unit, subj, ...args } = spec;
  const draw = UNITS[unit];
  if (!draw) throw new Error(`unknown cover unit: ${unit}`);
  const id = uid.replace(/[^A-Za-z0-9_-]/g, "");
  const key = seed ?? subj ?? unit;
  const hue = hueFor(key);
  const c: Ctx = {
    id,
    acc: POINT,
    chip: POINT_BAND,
    chipLine: POINT_BAND,
    texts: [],
    deep: hue.b,
    tint: hue.tint,
  };
  // The plate (2026-12-22): the drawing fills a deep field, the piece's name
  // is a caption in a darker strip at the foot, and the mark sits beside it.
  // A unit with no plate of its own keeps its earlier drawing, repainted.
  const drawn = plate(c, unit, args, hashOf(`${key}:${unit}`));
  const body = drawn ?? `<g transform="translate(0 -36)">${onField(draw(c, args), c)}</g>`;
  const caption = subj
    ? P(c, PM, 231.5, subj, Math.max(10, fit(subj, 300, 12.5)), { op: 0.86 })
    : "";
  return {
    svg: `<svg class="cv-svg" viewBox="0 0 400 250" aria-hidden="true" focusable="false"><defs><linearGradient id="cvw-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hue.a}"/><stop offset="1" stop-color="${hue.b}"/></linearGradient><pattern id="cvd-${id}" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#ffffff" fill-opacity="0.085"/></pattern><clipPath id="cvc-${id}"><rect width="400" height="204"/></clipPath></defs><rect width="400" height="250" fill="url(#cvw-${id})"/><rect width="400" height="204" fill="url(#cvd-${id})"/><g clip-path="url(#cvc-${id})">${body}</g><rect y="204" width="400" height="46" fill="#000000" fill-opacity="0.16"/>${caption}${markAt(354, 216, 22, false)}</svg>`,
    texts: c.texts,
    kind: c.kind ?? unit,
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
  if (section === "proposals") return own("proposal");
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
