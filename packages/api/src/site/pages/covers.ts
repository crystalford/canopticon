// Covers (2026-11-29): type as image. A piece's cover is drawn from its own
// words and figures in Geist Black and flat inks — the words dissolving, cut
// short, struck, stacked; a formula with its operators at full size; figures
// sized by what they say; a plain shape cropped by the frame. Ported as it
// stands from docs/blackbox/prototypes/units.py (the coordinates and the
// fitting are the same), so docs/blackbox/prototypes/covers-all.html is the
// reference for how each should look.
//
// One function decides a piece's cover (coverFor): its entry in
// content/covers.json, chosen by the design pass, else a cover drawn from its
// type's own fields (BUILD-PLAN.md section 3). There is no generic cover.
//
// Rules the units keep: no outlined type (text is never fill="none"), no
// gradients, glows or shadows, no amber, no type stretched by scaling, and the
// bottom right corner left clear for the logomark.
//
// Must not import layout.ts (styles.ts imports it; a cycle), as emblems.ts.

import { article, coverSpec, method, paper, probe, term, theory } from "../content/store";
import { markAt } from "../mark";
import { topicGround } from "../theme";
import { BLACK_CHARS, BLACK_WIDTHS } from "./cover-metrics";

// ---- inks -----------------------------------------------------------------

const K = "#0b0c0f";
const WH = "#ffffff";
export const INK: Record<string, string> = {
  cobalt: "#2b50d6",
  red: "#dc3b2c",
  violet: "#6f4fe8",
  green: "#0c9a6e",
  pink: "#ee5396",
  yellow: "#ffdd00",
};
export const TINT: Record<string, string> = {
  sky: "#dbe5ff",
  lilac: "#e6defd",
  mint: "#cdeede",
  blush: "#fbd9e2",
  lemon: "#fbf3b4",
  fog: "#e9ecf1",
};
export const GROUND: Record<string, string> = { black: K, white: WH, ...INK, ...TINT };
/** The ink a ground takes when a cover names none. */
const DEFAULT_INK: Record<string, string> = {
  black: "yellow",
  white: "red",
  sky: "cobalt",
  lilac: "violet",
  mint: "green",
  blush: "red",
  lemon: "red",
  fog: "cobalt",
  cobalt: "yellow",
  violet: "yellow",
  green: "yellow",
  red: "black",
  pink: "black",
  yellow: "red",
};
const DARK_GROUNDS = new Set(["black", "cobalt", "red", "violet", "green", "pink"]);

const F = 'font-family="Geist,system-ui,sans-serif"';
const M = 'font-family="IBM Plex Mono,ui-monospace,monospace"';

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const f1 = (v: number) => v.toFixed(1);
const f2 = (v: number) => v.toFixed(2);
/** A number as Python's default print would show a coordinate: short. */
const n = (v: number) => String(Math.round(v * 100) / 100);

function hexmix(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => Number.parseInt(h.replace("#", "").slice(i, i + 2), 16);
  let out = "#";
  for (const i of [0, 2, 4])
    out += Math.round(ch(a, i) * (1 - t) + ch(b, i) * t)
      .toString(16)
      .padStart(2, "0");
  return out;
}

// ---- widths ---------------------------------------------------------------

const GW = new Map<string, number>();
{
  const chars = [...BLACK_CHARS];
  chars.forEach((c, i) => GW.set(c, BLACK_WIDTHS[i] ?? 600));
}
const adv = (c: string) => GW.get(c) ?? 600;

/** Width of a line set in Geist Black at `s`, with its tracking. */
function tw(t: string, s: number, ls?: number): number {
  const track = ls ?? -0.045 * s;
  const cs = [...t];
  return (cs.reduce((a, c) => a + adv(c), 0) / 1000) * s + track * cs.length;
}

/** The size at which `t` fits `maxw`, no larger than `maxs`. */
function fit(t: string, maxw: number, maxs: number, lsK = -0.045): number {
  const w = tw(t, maxs, lsK * maxs);
  return w <= maxw ? maxs : (maxs * maxw) / w;
}

// ---- one cover's drawing state --------------------------------------------

interface Ctx {
  id: string;
  bg: string;
  fg: string;
  ink: string;
  pale: string;
  pale2: string;
  texts: string[];
}

function T(
  c: Ctx,
  x: number,
  y: number,
  t: string,
  size: number,
  fill?: string | null,
  anchor = "start",
  ls?: number,
  extra = "",
  w = 900,
): string {
  c.texts.push(t);
  const track = ls ?? -0.045 * size;
  return `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1(size)}" font-weight="${w}" fill="${fill || c.fg}" text-anchor="${anchor}" letter-spacing="${f2(track)}" ${F}${extra ? ` ${extra}` : ""}>${esc(t)}</text>`;
}

/** A small label in the mono face. */
function m(
  c: Ctx,
  x: number,
  y: number,
  t: string,
  fill?: string | null,
  anchor = "start",
  size = 10.5,
  w = 500,
): string {
  c.texts.push(t);
  return `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${w}" fill="${fill || c.fg}" text-anchor="${anchor}" ${M}>${esc(t)}</text>`;
}

/** Each letter with its own x, for devices that move letters one by one. */
function letters(x: number, t: string, size: number, ls?: number): Array<[string, number, number]> {
  const track = ls ?? -0.045 * size;
  const out: Array<[string, number, number]> = [];
  let at = x;
  for (const ch of t) {
    const a = (adv(ch) / 1000) * size;
    out.push([ch, at, a]);
    at += a + track;
  }
  return out;
}

function strike(c: Ctx, x: number, y: number, w: number, size: number, col?: string): string {
  return `<rect x="${f1(x - 4)}" y="${f1(y - size * 0.31)}" width="${f1(w + 8)}" height="${f1(size * 0.095)}" fill="${col ?? c.ink}"/>`;
}

// ---- lines of words -------------------------------------------------------

/** A line's device: lit, faded, struck, reversed out in a band, left out as
 *  bars, set out of line, cut short, tilted, or with letters slipping. */
export type Style =
  | null
  | "hot"
  | "pale"
  | "struck"
  | "band"
  | "gap"
  | "jitter"
  | "cut"
  | "lean"
  | "small"
  | ["leak", number[]];

function line(c: Ctx, x: number, y: number, t: string, size: number, style: Style = null): string {
  const key = Array.isArray(style) ? style[0] : style;
  const w = tw(t, size);
  if (key === "hot") return T(c, x, y, t, size, c.ink);
  if (key === "pale") return T(c, x, y, t, size, c.pale);
  if (key === "struck") return T(c, x, y, t, size) + strike(c, x, y, w, size);
  if (key === "band")
    return `<rect x="0" y="${f1(y - size * 0.76)}" width="400" height="${f1(size * 0.96)}" fill="${c.ink}"/>${T(c, x, y, t, size, c.ink !== K ? c.bg : WH)}`;
  if (key === "gap") {
    c.texts.push(t);
    let out = "";
    for (const [ch, lx, a] of letters(x, t, size))
      if (ch !== " ")
        out += `<rect x="${f1(lx + 1)}" y="${f1(y - size * 0.085)}" width="${f1(Math.max(2, a - 5))}" height="${f1(size * 0.085)}" fill="${c.ink}"/>`;
    return out;
  }
  if (key === "jitter") {
    c.texts.push(t);
    let out = "";
    letters(x, t, size, 0).forEach(([ch, lx, a], i) => {
      const dy = ((((i * 37) % 7) - 3) * size * 0.022).toFixed(1);
      const rot = ((((i * 53) % 9) - 4) * 1.6).toFixed(1);
      out += `<text x="${f1(lx)}" y="${f1(y + Number(dy))}" font-size="${f1(size)}" font-weight="900" fill="${c.fg}" transform="rotate(${rot} ${f1(lx + a / 2)} ${f1(y - size * 0.3)})" ${F}>${esc(ch)}</text>`;
    });
    return out;
  }
  if (key === "cut") {
    const cw = w * 0.66;
    const cid = `ct${c.id}_${Math.round(y)}`;
    return `<clipPath id="${cid}"><rect x="0" y="${f1(y - size)}" width="${f1(x + cw)}" height="${f1(size * 1.3)}"/></clipPath><g clip-path="url(#${cid})">${T(c, x, y, t, size)}</g><rect x="${f1(x + cw)}" y="${f1(y - size * 0.76)}" width="${f1(size * 0.07)}" height="${f1(size * 0.9)}" fill="${c.ink}"/>`;
  }
  if (key === "lean")
    return `<g transform="rotate(-7 ${n(x)} ${n(y)})">${T(c, x, y, t, size, c.ink)}</g>`;
  if (key === "leak" && Array.isArray(style)) {
    c.texts.push(t);
    const drops = style[1];
    let out = "";
    letters(x, t, size).forEach(([ch, lx, a], i) => {
      const k = drops.indexOf(i);
      if (k >= 0) {
        const dy = size * (0.2 + 0.11 * k);
        const rot = 10 + 7 * k;
        out += `<text x="${f1(lx)}" y="${f1(y + dy)}" font-size="${f1(size)}" font-weight="900" fill="${c.ink}" transform="rotate(${rot} ${f1(lx + a / 2)} ${f1(y + dy - size * 0.3)})" ${F}>${esc(ch)}</text>`;
      } else
        out += `<text x="${f1(lx)}" y="${f1(y)}" font-size="${f1(size)}" font-weight="900" fill="${c.fg}" ${F}>${esc(ch)}</text>`;
    });
    return out;
  }
  return T(c, x, y, t, size);
}

type Line = string | [string, Style];
const asLine = (l: Line): [string, Style] => (typeof l === "string" ? [l, null] : l);

interface StackArgs {
  lines: Line[];
  cap?: string;
  top?: string;
  lead?: number;
  maxs?: number;
  x?: number;
  small?: number;
}
/** Words stacked, each line fitted to the width. */
function stack(c: Ctx, a: StackArgs): string {
  const lead = a.lead ?? 0.84;
  const maxs = a.maxs ?? 150;
  const x = a.x ?? 16;
  const small = a.small ?? 32;
  const rows = a.lines.map(asLine);
  const y0 = 14 + (a.top ? 14 : 0);
  const y1 = 238 - (a.cap ? 22 : 0);
  let sizes = rows.map(([t, st], i) => {
    const last = i === rows.length - 1;
    const mw = 384 - x - (last && !a.cap ? 36 : 0);
    if (st === "small") return Math.min(small, fit(t, mw * 0.7, small));
    if (st === "jitter") return fit(t, mw, maxs, 0);
    return fit(t, mw, maxs);
  });
  let h = sizes.reduce((s, v) => s + v * lead, 0);
  if (h > y1 - y0) {
    const k = (y1 - y0) / h;
    sizes = sizes.map((s) => s * k);
    h = y1 - y0;
  }
  let y = y0 + (y1 - y0 - h) / 2;
  let out = "";
  rows.forEach(([t, st], i) => {
    const s = sizes[i] ?? 0;
    out += line(c, x, y + s * 0.745, t, s, st === "small" ? null : st);
    y += s * lead;
  });
  if (a.top) out += m(c, x + 2, 26, a.top);
  if (a.cap) out += m(c, x + 2, 232, a.cap);
  return out;
}

interface RowsArgs {
  word: string;
  n?: number;
  gap?: number;
  label?: string;
  struck?: number[];
  cap?: string;
}
/** One word on every row; one row left out, or some struck. */
function rows(c: Ctx, a: RowsArgs): string {
  const count = a.n ?? 4;
  const s = Math.min(fit(a.word, 368, 120), (222 - (a.cap ? 20 : 0)) / (count * 0.86));
  let out = "";
  let y = 14;
  for (let i = 0; i < count; i++) {
    const base = y + s * 0.745;
    if (i === a.gap) {
      c.texts.push(a.word);
      if (a.label) out += m(c, 18, base - s * 0.2, a.label, c.ink, "start", 10.5, 600);
    } else {
      out +=
        T(c, 16, base, a.word, s) +
        ((a.struck ?? []).includes(i) ? strike(c, 16, base, tw(a.word, s), s) : "");
    }
    y += s * 0.86;
  }
  if (a.cap) out += m(c, 18, 232, a.cap);
  return out;
}

interface GrowArgs {
  lines: string | string[];
  notes?: string[];
}
/** Lines growing down the frame; the last runs off the bottom. */
function grow(c: Ctx, a: GrowArgs): string {
  const one = typeof a.lines === "string";
  const ls = typeof a.lines === "string" ? Array(5).fill(a.lines) : a.lines;
  let out = "";
  let y = 10;
  const s0 = one ? 16 : 22;
  ls.forEach((t: string, i: number) => {
    const s = one ? s0 * 1.62 ** i : Math.min(fit(t, 368, 150), s0 * 1.55 ** i);
    out += T(c, 14, y + s * 0.745, t, s);
    y += s * 0.84;
  });
  (a.notes ?? []).forEach((t, i) => {
    out += m(c, 386, 24 + i * 13, t, c.fg, "end");
  });
  return out;
}

interface FunnelArgs {
  lines: string[];
  cap?: string;
}
/** Lines shrinking down the frame, the last in the ink. */
function funnel(c: Ctx, a: FunnelArgs): string {
  const count = a.lines.length;
  const s = fit(a.lines[0] ?? "", 368, 92);
  const sizes = a.lines.map((t, i) => Math.min(s * 0.8 ** i, fit(t, 336, 92)));
  const avail = 222 - (a.cap ? 20 : 0);
  const body = sizes.reduce((x, z) => x + z * 0.82, 0);
  const gapy = Math.min(Math.max(0, (avail - body) / Math.max(1, count - 1)), 26);
  let y = 14 + (avail - body - gapy * (count - 1)) / 2;
  let out = "";
  a.lines.forEach((t, i) => {
    const si = sizes[i] ?? 0;
    out += T(c, 16, y + si * 0.745, t, si, i === count - 1 ? c.ink : null);
    y += si * 0.82 + gapy;
  });
  if (a.cap) out += m(c, 18, 234, a.cap);
  return out;
}

interface ShrinkArgs {
  word: string;
  n?: number;
  cap?: string;
}
function shrink(c: Ctx, a: ShrinkArgs): string {
  const count = a.n ?? 5;
  let out = "";
  let y = 10;
  const s = fit(a.word, 372, 150);
  for (let i = 0; i < count; i++) {
    const si = s * 0.66 ** i;
    out += T(c, 14, y + si * 0.745, a.word, si, i === count - 1 ? c.ink : null);
    y += si * 0.86;
  }
  if (a.cap) out += m(c, 386, 26, a.cap, null, "end");
  return out;
}

interface StaggerArgs {
  word: string;
  n?: number;
  cap?: string;
}
function stagger(c: Ctx, a: StaggerArgs): string {
  const count = a.n ?? 4;
  const s = Math.min(fit(a.word, 300, 110), 200 / (count * 0.84));
  const offs = [0, 58, -34, 86, 20];
  let out = "";
  let y = 12;
  for (let i = 0; i < count; i++) {
    out += T(c, 16 + (offs[i % 5] ?? 0), y + s * 0.745, a.word, s, i === 1 ? c.ink : null);
    y += s * 0.84;
  }
  if (a.cap) out += m(c, 18, 234, a.cap);
  return out;
}

interface ParaArgs {
  text: string;
  hot?: string[];
  pale?: string[];
  struck?: string[];
  gap?: string[];
  maxs?: number;
  y0?: number;
  y1?: number;
  cap?: string;
  lead?: number;
  x0?: number;
  x1?: number;
}
/** A paragraph in Geist Black filling the frame; words can be lit, faded,
 *  struck or left out. */
function para(c: Ctx, a: ParaArgs): string {
  const words = a.text.split(/\s+/).filter(Boolean);
  const y0 = a.y0 ?? 14;
  const y1 = a.y1 ?? 204;
  const x0 = a.x0 ?? 16;
  const x1 = a.x1 ?? 384;
  const lead = a.lead ?? 0.86;
  type Placed = Array<[string, number]>;
  const lay = (s: number): Placed[] | null => {
    const sp = (adv(" ") / 1000) * s * 0.8;
    const lines: Placed[] = [[]];
    let x = x0;
    for (const wd of words) {
      const w = tw(wd, s);
      if (w > x1 - x0) return null;
      const cur = lines[lines.length - 1] as Placed;
      if (x + w > x1 && cur.length) {
        lines.push([]);
        x = x0;
      }
      (lines[lines.length - 1] as Placed).push([wd, x]);
      x += w + sp;
    }
    return lines.length * s * lead <= y1 - y0 ? lines : null;
  };
  let lo = 10;
  let hi = a.maxs ?? 70;
  let best = lay(lo);
  let bs = lo;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    const l = lay(mid);
    if (l) {
      best = l;
      bs = mid;
      lo = mid;
    } else hi = mid;
  }
  const norm = (w: string) => w.replace(/^[.,;:·]+|[.,;:·]+$/g, "").toLowerCase();
  const hot = new Set(a.hot ?? []);
  const pale = new Set(a.pale ?? []);
  const struck = new Set(a.struck ?? []);
  const gap = new Set(a.gap ?? []);
  let out = "";
  let y = y0;
  for (const ln of best ?? []) {
    const base = y + bs * 0.745;
    for (const [wd, x] of ln) {
      const k = norm(wd);
      const fill = hot.has(k) ? c.ink : pale.has(k) ? hexmix(c.bg, c.fg, 0.34) : null;
      if (gap.has(k)) out += line(c, x, base, wd, bs, "gap");
      else
        out +=
          T(c, x, base, wd, bs, fill) + (struck.has(k) ? strike(c, x, base, tw(wd, bs), bs) : "");
    }
    y += bs * lead;
  }
  if (a.cap) out += m(c, x0 + 2, 232, a.cap);
  return out;
}

interface OverArgs {
  top: string;
  base: string;
  struck?: string[];
  pale?: string[];
  cap?: string;
}
/** One word resting on a line of others. */
function over(c: Ctx, a: OverArgs): string {
  const s = fit(a.top, 368, 124);
  const b = 14 + s * 0.745;
  const out = `${T(c, 16, b, a.top, s)}<rect x="16" y="${f1(b + s * 0.08)}" width="368" height="8" fill="${c.fg}"/>`;
  return (
    out +
    para(c, {
      text: a.base,
      ...(a.struck ? { struck: a.struck } : {}),
      ...(a.pale ? { pale: a.pale } : {}),
      y0: b + s * 0.08 + 16,
      y1: a.cap ? 204 : 206,
      maxs: 40,
      ...(a.cap ? { cap: a.cap } : {}),
    })
  );
}

interface CeilingArgs {
  label: string;
  text: string;
  hot?: string[];
}
/** Words crowding up under a bar. */
function ceiling(c: Ctx, a: CeilingArgs): string {
  const out = `<rect x="0" y="0" width="400" height="50" fill="${c.fg}"/>${T(c, 16, 35, a.label, fit(a.label, 368, 28), c.bg)}`;
  return (
    out +
    para(c, {
      text: a.text,
      ...(a.hot ? { hot: a.hot } : {}),
      y0: 54,
      y1: 206,
      maxs: 58,
      lead: 0.8,
    })
  );
}

// ---- single devices -------------------------------------------------------

interface DissolveArgs {
  word: string;
  top?: string;
  cap?: string;
}
/** A word breaking into dots towards the right. */
function dissolve(c: Ctx, a: DissolveArgs): string {
  const s = fit(a.word, 420, 104);
  let dots = "";
  let i = 0;
  for (let cx = 150; cx < 404; cx += 6, i++) {
    const r = Math.max(0.35, 3.7 * Math.max(0, 1 - (cx - 150) / 236) ** 1.15);
    for (let cy = 56; cy < 184; cy += 6)
      dots += `<circle cx="${cx}" cy="${cy + (i % 2 ? 3 : 0)}" r="${f2(r)}" fill="#fff"/>`;
  }
  let out = `<mask id="dv${c.id}"><rect width="150" height="250" fill="#fff"/>${dots}</mask>`;
  if (a.top) out += T(c, 20, 60, a.top, 34, null, "start", undefined, "", 800);
  out += `<g mask="url(#dv${c.id})">${T(c, -4, 156, a.word, s)}</g>`;
  if (a.cap) out += m(c, 20, 222, a.cap, hexmix(c.fg, c.bg, 0.4), "start", 10.5, 400);
  return out;
}

interface TruncateArgs {
  sentence: string;
}
/** One sentence on five lines, each cut shorter. */
function truncate(c: Ctx, a: TruncateArgs): string {
  const s = fit(a.sentence, 368, 44);
  const full = tw(a.sentence, s);
  let out = "";
  [1.02, 0.92, 0.72, 0.49, 0.25].forEach((k, i) => {
    const y = 50 + i * 42;
    const wd = 18 + full * k;
    out += `<clipPath id="tr${i}_${c.id}"><rect x="0" y="${y - 40}" width="${f1(wd)}" height="50"/></clipPath><g clip-path="url(#tr${i}_${c.id})">${T(c, 18, y, a.sentence, s)}</g>`;
    if (i) out += `<rect x="${f1(wd)}" y="${y - 31}" width="7" height="38" fill="${c.ink}"/>`;
  });
  return out;
}

interface MissingArgs {
  word: string;
  hide: number[];
  tail?: string;
}
/** A word with some letters left out as bars. */
function missing(c: Ctx, a: MissingArgs): string {
  c.texts.push(a.word);
  const s = fit(a.word, 372, 132);
  const y = a.tail ? 152 : 170;
  let out = "";
  letters(14, a.word, s).forEach(([ch, lx, w], i) => {
    if (a.hide.includes(i))
      out += `<rect x="${f1(lx + 3)}" y="${y - 10}" width="${f1(w - 8)}" height="11" fill="${c.ink}"/>`;
    else
      out += `<text x="${f1(lx)}" y="${y}" font-size="${f1(s)}" font-weight="900" fill="${c.fg}" ${F}>${esc(ch)}</text>`;
  });
  if (a.tail) out += T(c, 20, 222, a.tail, 44);
  return out;
}

interface RedactArgs {
  top: string;
  small: string;
  word: string;
  frm: number;
  to: number;
  cap?: string;
}
/** Two lines; part of the second blacked out. */
function redact(c: Ctx, a: RedactArgs): string {
  const s1 = fit(a.top, 372, 104);
  const s2 = fit(a.word, 300, 72);
  const ls = letters(14, a.word, s2);
  const from = ls[a.frm] ?? [" ", 14, 0];
  const to = ls[a.to] ?? from;
  const x0 = from[1];
  const x1 = to[1] + to[2];
  let out = `${T(c, 12, 108, a.top, s1)}${m(c, 18, 134, a.small)}${T(c, 14, 196, a.word, s2, c.ink)}<rect x="${f1(x0 - 2)}" y="142" width="${f1(x1 - x0 + 2)}" height="62" fill="${K}"/>`;
  if (a.cap) out += m(c, 18, 232, a.cap, null, "start", 10.5, 400);
  return out;
}

interface StepArgs {
  a: string;
  b: string;
  cap?: string;
  up?: boolean;
}
/** Two words on a line that steps down (or up). */
function step(c: Ctx, a: StepArgs): string {
  const s = Math.min(fit(a.a, 184, 96), fit(a.b, 190, 96));
  const wa = tw(a.a, s);
  const [ya, yb] = a.up ? [172, 122] : [122, 172];
  let out = `<path d="M0 ${ya}H${f1(16 + wa)}V${yb}H400" fill="none" stroke="${c.fg}" stroke-width="4"/>`;
  out += T(c, 12, ya - 6, a.a, s) + T(c, 20 + wa, yb - 6, a.b, s, c.ink);
  if (a.cap) out += m(c, 18, 226, a.cap, null, "start", 10.5, 400);
  return out;
}

interface FadeArgs {
  word: string;
  labels: [string, string, string];
}
/** A word three times: plain, faded, then reversed out of a band. */
function fade(c: Ctx, a: FadeArgs): string {
  const s = fit(a.word, 268, 80);
  const out = `${T(c, 10, 80, a.word, s)}${T(c, 10, 154, a.word, s, c.pale)}<rect x="0" y="166" width="300" height="74" fill="${c.ink}"/>${T(c, 10, 228, a.word, s, c.bg)}`;
  return (
    out +
    m(c, 388, 36, a.labels[0], null, "end") +
    m(c, 388, 110, a.labels[1], hexmix(c.fg, c.bg, 0.45), "end") +
    m(c, 388, 184, a.labels[2], c.ink, "end")
  );
}

interface QuietArgs {
  a: string;
  b: string;
  la?: string;
  lb?: string;
}
/** A word, and a second faded to a pale solid under it. */
function quiet(c: Ctx, a: QuietArgs): string {
  const s = Math.min(fit(a.a, 372, 96), fit(a.b, 372, 96));
  let out = T(c, 10, 108, a.a, s) + T(c, 10, 202, a.b, s, c.pale);
  if (a.la) out += m(c, 386, 36, a.la, null, "end");
  if (a.lb) out += m(c, 350, 230, a.lb, c.ink, "end");
  return out;
}

interface SpreadArgs {
  a: string;
  b: string;
  filler: string;
  cap?: string;
}
/** A word pulled apart, with something else filling the gap. */
function spread(c: Ctx, a: SpreadArgs): string {
  const s = 118;
  let out = T(c, 6, 164, a.a, s) + T(c, 396, 164, a.b, s, null, "end");
  for (let i = 0; i < 5; i++)
    out += m(
      c,
      190,
      112 + i * 13,
      a.filler,
      i !== 2 ? c.ink : hexmix(c.ink, WH, 0.5),
      "start",
      8.6,
      400,
    );
  if (a.cap) out += m(c, 14, 228, a.cap, hexmix(c.fg, c.bg, 0.4), "start", 10.5, 400);
  return out;
}

interface RunoffArgs {
  head: string;
  ln: string;
}
/** A line repeated down the frame and off the bottom. */
function runoff(c: Ctx, a: RunoffArgs): string {
  const s = fit(a.ln, 330, 40);
  let out = T(c, 16, 46, a.head, 30, c.bg !== K ? K : WH);
  for (let i = 0; i < 6; i++) out += T(c, 16, 84 + i * 38, a.ln, s, c.bg !== WH ? WH : K);
  return out;
}

interface PressArgs {
  a: string;
  b: string;
  cap?: string;
}
/** One word set wide and easy, the other set tight. */
function press(c: Ctx, a: PressArgs): string {
  const sa = 30;
  const sb = fit(a.b, 372, 150, -0.11);
  let out =
    T(c, 18, 62, a.a, sa, null, "start", sa * 0.42) +
    T(c, 12, 190, a.b, sb, c.ink, "start", -0.11 * sb);
  if (a.cap) out += m(c, 18, 232, a.cap);
  return out;
}

interface LeaveArgs {
  word: string;
  cap?: string;
  top?: string;
}
/** A word leaving by the right edge. */
function leave(c: Ctx, a: LeaveArgs): string {
  let out = T(c, 150, 176, a.word, 190);
  if (a.top) out += m(c, 18, 30, a.top);
  if (a.cap) out += T(c, 16, 228, a.cap, fit(a.cap, 320, 26), c.ink);
  return out;
}

interface MirrorArgs {
  word: string;
  cap?: string;
}
/** A word and its reflection, faded. */
function mirror(c: Ctx, a: MirrorArgs): string {
  const s = fit(a.word, 368, 104);
  const y = 122;
  let out = `${T(c, 16, y, a.word, s)}<g transform="translate(0 ${2 * y + 8}) scale(1 -1)">${T(c, 16, y, a.word, s, c.pale)}</g>`;
  if (a.cap) out += m(c, 18, 26, a.cap);
  return out;
}

interface StraddleArgs {
  word: string;
  frac?: number;
  cap?: string;
  top?: string;
}
/** A word half inside a black block and half out of it. */
function straddle(c: Ctx, a: StraddleArgs): string {
  const s = fit(a.word, 380, 120);
  const x = (400 - tw(a.word, s)) / 2;
  const px = 400 * (a.frac ?? 0.5);
  let out = `<rect x="0" y="0" width="${n(px)}" height="250" fill="${K}"/>`;
  out += `<clipPath id="sa${c.id}"><rect x="0" y="0" width="${n(px)}" height="250"/></clipPath><clipPath id="sb${c.id}"><rect x="${n(px)}" y="0" width="400" height="250"/></clipPath>`;
  out += `<g clip-path="url(#sa${c.id})">${T(c, x, 150, a.word, s, WH)}</g><g clip-path="url(#sb${c.id})">${T(c, x, 150, a.word, s, c.ink)}</g>`;
  if (a.top) out += m(c, 16, 30, a.top, WH);
  if (a.cap) out += m(c, px + 14, 232, a.cap);
  return out;
}

interface FigureGroundArgs {
  big: string;
  small: string;
  lbig?: string;
  lsmall?: string;
}
/** The ground word huge and faint; the figure word small and sharp on it. */
function figureground(c: Ctx, a: FigureGroundArgs): string {
  let out = T(c, -12, 196, a.big, 220, c.pale) + T(c, 20, 78, a.small, 46);
  if (a.lsmall) out += m(c, 22, 98, a.lsmall);
  if (a.lbig) out += m(c, 22, 232, a.lbig, c.ink, "start", 10.5, 600);
  return out;
}

const blend = (body: string) => `<g style="mix-blend-mode:multiply">${body}</g>`;

interface OverprintArgs {
  a: string;
  b: string;
  cap?: string;
  inks?: [string, string];
}
/** Two words printed over each other. */
function overprint(c: Ctx, a: OverprintArgs): string {
  const [ia, ib] = a.inks ?? ["pink", "cobalt"];
  const sa = fit(a.a, 390, 150);
  const sb = fit(a.b, 372, 100);
  let out =
    blend(T(c, 4, 132, a.a, sa, INK[ia] ?? c.ink)) +
    blend(T(c, 14, 204, a.b, sb, INK[ib] ?? c.ink));
  if (a.cap) out += m(c, 18, 236, a.cap, K, "start", 10.5, 600);
  return out;
}

interface MixArgs {
  lines: string[];
  inks?: string[];
  cap?: string;
}
/** Words printed into each other. */
function mix(c: Ctx, a: MixArgs): string {
  const inks = a.inks ?? ["red", "violet", "green"];
  const count = a.lines.length;
  let out = "";
  let y = 14;
  a.lines.forEach((t, i) => {
    const s = fit(t, 372, count < 3 ? 112 : 90);
    out += blend(T(c, 12, y + s * 0.745, t, s, INK[inks[i % inks.length] ?? "red"]));
    y += s * (count > 2 ? 0.64 : 0.68);
  });
  if (a.cap) out += m(c, 18, 234, a.cap, K, "start", 10.5, 600);
  return out;
}

interface BlankArgs {
  text: string;
  cap?: string;
}
/** A blank page with its cursor, and one line at the foot. */
function blank(c: Ctx, a: BlankArgs): string {
  let out = `<rect x="20" y="22" width="7" height="58" fill="${c.ink}"/>${T(c, 20, 226, a.text, 30)}`;
  if (a.cap) out += m(c, 22, 196, a.cap, hexmix(c.fg, c.bg, 0.45));
  return out;
}

interface WallArgs {
  a: string;
  b: string;
  whisper: string;
}
/** Two words either side of a thick wall, and what comes through it. */
function wall(c: Ctx, a: WallArgs): string {
  const sa = fit(a.a, 150, 60);
  const sb = fit(a.b, 150, 60);
  let out = `<rect x="188" y="0" width="24" height="250" fill="${c.fg}"/>${T(c, 176, 140, a.a, sa, null, "end")}${T(c, 224, 140, a.b, sb)}`;
  for (let i = 0; i < 4; i++)
    out += m(
      c,
      224,
      168 + i * 14,
      a.whisper,
      i === 0 ? c.ink : hexmix(c.ink, c.bg, 0.25 + i * 0.2),
      "start",
      9.5,
    );
  return out;
}

// ---- methods: each acts out its own procedure, what comes out lit at the foot

function foot(c: Ctx, outLine: string): string {
  return T(c, 16, 232, outLine, fit(outLine, 330, 24), c.ink);
}

interface ChecklistArgs {
  items: string[];
  out_line: string;
  done?: number;
}
/** A checklist: done boxes filled and ticked, the rest open. */
function checklist(c: Ctx, a: ChecklistArgs): string {
  const count = a.items.length;
  const done = a.done ?? count;
  const rh = 186 / count;
  const bx = Math.min(rh * 0.62, 30);
  const s = Math.min(rh * 0.74, ...a.items.map((t) => fit(t, 384 - 16 - rh * 0.9, 60)));
  let out = "";
  a.items.forEach((t, i) => {
    const cy = 14 + rh * (i + 0.5);
    const x = 16;
    const y = cy - bx / 2;
    // A tick is a stroke on a filled box; the open box is a square line.
    // Neither is type.
    if (i < done)
      out += `<rect x="${x}" y="${f1(y)}" width="${f1(bx)}" height="${f1(bx)}" fill="${c.fg}"/><path d="M${f1(x + bx * 0.22)} ${f1(cy)}l${f1(bx * 0.2)} ${f1(bx * 0.2)}l${f1(bx * 0.36)} -${f1(bx * 0.42)}" fill="none" stroke="${c.bg}" stroke-width="${f1(bx * 0.14)}"/>`;
    else
      out += `<rect x="${x + 2}" y="${f1(y + 2)}" width="${f1(bx - 4)}" height="${f1(bx - 4)}" fill="none" stroke="${c.fg}" stroke-width="4"/>`;
    out += T(c, x + bx + 12, cy + s * 0.34, t, s, i < done ? null : c.pale2);
  });
  return out + foot(c, a.out_line);
}

interface MarkedArgs {
  count: number;
  lit: number[];
  out_line: string;
  top?: string;
  label?: string;
}
/** Numbered things in two rows, some marked in the ink. */
function marked(c: Ctx, a: MarkedArgs): string {
  const per = Math.floor((a.count + 1) / 2);
  const s = Math.min(96, 368 / per / 0.66);
  let out = "";
  for (let i = 0; i < a.count; i++) {
    const r = Math.floor(i / per);
    const col = i % per;
    const x = 16 + col * (368 / per);
    const y = (a.top ? 26 : 14) + s * 0.74 + r * s * 0.86;
    c.texts.push(String(i + 1));
    out += `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1(s)}" font-weight="900" fill="${a.lit.includes(i + 1) ? c.ink : c.pale2}" letter-spacing="${f1(-0.045 * s)}" ${F}>${i + 1}</text>`;
  }
  if (a.top) out += m(c, 18, 24, a.top);
  if (a.label) out += m(c, 384, 24, a.label, c.ink, "end", 10.5, 600);
  return out + foot(c, a.out_line);
}

interface LinksArgs {
  words: string[];
  out_line: string;
}
/** Words as blocks joined corner to corner, stepping down: a chain. */
function links(c: Ctx, a: LinksArgs): string {
  const count = a.words.length;
  const bh = 178 / count;
  const s = bh * 0.7;
  const widths = a.words.map((w) => tw(w, s) + s * 0.7);
  const total = widths.reduce((x, w) => x + w, 0) - (count - 1) * s * 0.35;
  const k = Math.min(1, 368 / total);
  let out = "";
  let x = 16;
  a.words.forEach((w, i) => {
    const bw = (widths[i] ?? 0) * k;
    const y = 14 + i * bh;
    const col = i % 2 === 0 ? c.fg : c.ink;
    out += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(bw)}" height="${f1(bh + 1)}" fill="${col}"/>${T(c, x + s * 0.32 * k, y + bh * 0.5 + s * k * 0.34, w, s * k, c.bg)}`;
    x += bw - s * 0.35 * k;
  });
  return out + foot(c, a.out_line);
}

interface DrainArgs {
  word: string;
  marker: string;
  end: string;
  out_line: string;
  at?: number;
  top?: string;
}
/** A bar of one word that runs out, with a marker set ahead of the end. */
function drain(c: Ctx, a: DrainArgs): string {
  const y = 62;
  const bh = 82;
  const s = bh * 0.8;
  const full = 368;
  const mx = 16 + full * (a.at ?? 0.6);
  let out = `<rect x="16" y="${y}" width="${full}" height="${bh}" fill="${c.pale}"/><rect x="16" y="${y}" width="${f1(full * 0.8)}" height="${bh}" fill="${c.fg}"/>`;
  const run = Array(6).fill(a.word).join(" ");
  c.texts.push(a.word);
  out += `<clipPath id="dr${c.id}"><rect x="16" y="${y}" width="${f1(full * 0.8)}" height="${bh}"/></clipPath><g clip-path="url(#dr${c.id})">${T(c, 26, y + bh * 0.76, run, s, c.bg)}</g>`;
  c.texts.pop();
  out += `<rect x="${f1(mx - 5)}" y="${y - 18}" width="10" height="${bh + 36}" fill="${c.ink}"/>${m(c, mx + 10, y - 8, a.marker, c.ink, "start", 10.5, 600)}${m(c, 384, y + bh + 16, a.end, null, "end")}`;
  if (a.top) out += m(c, 18, 30, a.top);
  return out + foot(c, a.out_line);
}

interface PushArgs {
  a: string;
  b: string;
  label?: string;
  frac?: number;
}
/** A block coming in from the right against a few words held at the left. */
function push(c: Ctx, a: PushArgs): string {
  const px = 400 * (a.frac ?? 0.36);
  const al = a.a.split("|");
  const bl = a.b.split("|");
  const on = c.ink !== K ? c.bg : WH;
  let out = `<rect x="${n(px)}" y="0" width="${n(400 - px)}" height="250" fill="${c.ink}"/>`;
  const sa = Math.min(...al.map((t) => fit(t, px - 28, 80)));
  let y = 125 - al.length * sa * 0.42 + sa * 0.74;
  for (const t of al) {
    out += T(c, 14, y, t, sa);
    y += sa * 0.86;
  }
  const sb = Math.min(...bl.map((t) => fit(t, 400 - px - 48, 110)));
  y = 125 - bl.length * sb * 0.42 + sb * 0.74;
  for (const t of bl) {
    out += T(c, px + 18, y, t, sb, on);
    y += sb * 0.86;
  }
  if (a.label) out += m(c, px + 20, 28, a.label, on);
  c.bg = c.ink;
  return out;
}

// ---- formulas -------------------------------------------------------------

type FormulaRow = [string, string] | [string, string, Style];
interface FormulaArgs {
  rows: FormulaRow[];
  cap?: string;
  maxs?: number;
}
/** The piece's formula, the operators drawn in the ink at full size. */
function formula(c: Ctx, a: FormulaArgs): string {
  const rowsN = a.rows.map((r): [string, string, Style] => [r[0], r[1], r[2] ?? null]);
  const count = rowsN.length;
  const avail = 226 - (a.cap ? 20 : 0);
  const s = Math.min(a.maxs ?? 76, avail / (count * 0.9));
  const ops = rowsN.filter((r) => r[0]).map((r) => adv(r[0]));
  const widest = ops.length ? Math.max(...ops) : 0;
  let out = "";
  let y = 14 + (avail - count * s * 0.9) / 2;
  rowsN.forEach(([op, t, st], i) => {
    const opw = op ? (widest / 1000 + 0.14) * s : 0;
    const mw = 368 - opw - (i === count - 1 && !a.cap ? 34 : 0);
    const si = Math.min(s, fit(t, mw, s));
    const base = y + s * 0.78;
    if (op) {
      c.texts.push(op);
      out += `<text x="14" y="${f1(base)}" font-size="${f1(s)}" font-weight="900" fill="${c.ink}" ${F}>${esc(op)}</text>`;
    }
    out += line(c, 16 + opw, base, t, si, st);
    y += s * 0.9;
  });
  if (a.cap) out += m(c, 18, 232, a.cap);
  return out;
}

// ---- numbers --------------------------------------------------------------

interface NumbersArgs {
  big: string;
  blabel: string;
  others: Array<[string, string, string | null]>;
  cap?: string;
}
/** Figures sized by what they say. */
function numbers(c: Ctx, a: NumbersArgs): string {
  const s = fit(a.big, 246, 128);
  let out = T(c, 4, 150, a.big, s) + m(c, 14, 178, a.blabel);
  let y = 98;
  for (const [fig, label, st] of a.others) {
    const col = st === "bad" ? c.ink : null;
    out += T(c, 262, y, fig, fit(fig, 126, 62), col);
    label.split("|").forEach((l, j) => {
      out += m(c, 264, y + 18 + j * 14, l, col);
    });
    y += 72;
  }
  if (a.cap) out += m(c, 14, 232, a.cap, hexmix(c.fg, c.bg, 0.4), "start", 10.5, 400);
  return out;
}

interface NumberArgs {
  fig: string;
  label: string;
  sub?: string;
  sublabel?: string;
}
/** One figure, huge, with what it counts. */
function number(c: Ctx, a: NumberArgs): string {
  const s = fit(a.fig, 384, 150);
  let out = T(c, 4, 150, a.fig, s) + m(c, 14, 182, a.label);
  if (a.sub)
    out +=
      T(c, 14, 228, a.sub, 20, c.bg !== K ? K : c.ink) +
      (a.sublabel ? m(c, 22 + tw(a.sub, 20), 227, a.sublabel, c.bg !== K ? K : WH) : "");
  return out;
}

interface RatioArgs {
  a: string;
  la: string;
  b: string;
  lb: string;
}
/** One figure leading to another. */
function ratio(c: Ctx, a: RatioArgs): string {
  const sa = 46;
  const sb = fit(a.b, 240, 98);
  const wa = tw(a.a, sa);
  let out = T(c, 14, 150, a.a, sa) + T(c, 22 + wa, 150, "→", sa, c.ink) + T(c, 146, 160, a.b, sb);
  a.la.split("|").forEach((l, j) => {
    out += m(c, 16, 176 + j * 14, l);
  });
  return out + m(c, 150, 196, a.lb);
}

interface GridArgs {
  lit: Array<[number, number]>;
  nrows: number;
  ncols: number;
  words: string[];
  cap?: string;
}
/** A grid of units, some lit, and the words beside it. */
function grid(c: Ctx, a: GridArgs): string {
  let out = "";
  const on = (r: number, col: number) => a.lit.some(([x, y]) => x === r && y === col);
  for (let r = 0; r < a.nrows; r++)
    for (let col = 0; col < a.ncols; col++)
      out += `<circle cx="${40 + col * 46}" cy="${42 + r * 52}" r="18" fill="${on(r, col) ? c.fg : "none"}" stroke="${c.fg}" stroke-width="2.2"/>`;
  let y = 112;
  for (const wd of a.words) {
    out += T(c, 262, y, wd, fit(wd, 126, 36));
    y += 36;
  }
  if (a.cap)
    a.cap.split("|").forEach((l, j) => {
      out += m(c, 264, y - 14 + j * 13, l, c.bg !== K ? K : WH, "start", 9.5);
    });
  return out;
}

interface AxisArgs {
  points: Array<[number, string, string, string | null]>;
  per?: string;
  cap?: string;
}
/** A number line with its figures standing on it. */
function axis(c: Ctx, a: AxisArgs): string {
  let out = `<rect x="0" y="150" width="400" height="12" fill="${c.fg}"/>`;
  for (const [pos, fig, label, st] of a.points) {
    const x = 24 + pos * 330;
    const col = st === "bad" ? c.ink : c.fg;
    out += `<rect x="${f1(x)}" y="128" width="12" height="56" fill="${col}"/>${T(c, x - 6, 118, fig, 92, col)}`;
    label.split("|").forEach((l, j) => {
      out += T(c, x, 212 + j * 22, l, 22, col);
    });
  }
  if (a.per) out += m(c, 384, 30, a.per, null, "end");
  if (a.cap) out += m(c, 18, 236, a.cap);
  return out;
}

interface BarsArgs {
  rws: Array<[string, string, number, boolean]>;
}
/** Bars filled with their own word. */
function bars(c: Ctx, a: BarsArgs): string {
  const count = a.rws.length;
  const bh = count === 2 ? 62 : 42;
  const gap = count > 1 ? (212 - count * (bh + 16)) / Math.max(1, count - 1) : 0;
  let out = "";
  let y = 22;
  a.rws.forEach(([label, word, frac, hot], i) => {
    const col = hot ? c.ink : c.fg;
    const bw = 16 + 348 * frac;
    const s = bh * 0.84;
    const run = Array(8).fill(word).join(" ");
    out += m(c, 20, y, label, col, "start", 10.5, hot ? 600 : 500);
    c.texts.push(word);
    out += `<clipPath id="gb${i}_${c.id}"><rect x="20" y="${f1(y + 8)}" width="${f1(bw)}" height="${bh}"/></clipPath><rect x="20" y="${f1(y + 8)}" width="${f1(bw)}" height="${bh}" fill="${col}"/><g clip-path="url(#gb${i}_${c.id})">${T(c, 28, y + 8 + bh * 0.77, run, s, c.bg)}</g>`;
    c.texts.pop();
    y += bh + 16 + gap;
  });
  return out;
}

// ---- graphs ---------------------------------------------------------------

interface CurveArgs {
  kind: "dip" | "cross" | "diverge" | "arch" | "bell" | "ratchet";
  labels?: [string, string, string];
  line?: string;
  up?: string;
  down?: string;
  start?: string;
  cap?: string;
  title?: string;
  left?: string;
  right?: string;
  mid?: string;
  tail?: string;
  word?: string;
}
/** A real plot, with the line and its words at poster weight. */
function curve(c: Ctx, a: CurveArgs): string {
  const { fg, ink } = c;
  let out = "";
  if (a.kind === "dip") {
    const [l0, l1, l2] = a.labels ?? ["", "", ""];
    out = `<path d="M30 28V204H384" fill="none" stroke="${fg}" stroke-width="1.5"/><path d="M112 28V204M242 28V204" stroke="${fg}" stroke-width="1" stroke-dasharray="2 4"/>`;
    out += `<path d="M30 72H112C152 72 152 176 192 176H242" fill="none" stroke="${fg}" stroke-width="12"/><path d="M242 176C282 176 282 84 322 84H384" fill="none" stroke="${ink}" stroke-width="12"/>`;
    out +=
      m(c, 36, 44, l0) +
      m(c, 118, 44, l1, INK.cobalt) +
      m(c, 248, 44, l2, ink) +
      T(c, 30, 238, a.line ?? "", fit(a.line ?? "", 310, 30));
  } else if (a.kind === "cross") {
    out = `<path d="M26 128C150 128 200 122 384 56" fill="none" stroke="${ink}" stroke-width="13"/><path d="M26 128C150 128 200 136 384 196" fill="none" stroke="${fg}" stroke-width="13"/><circle cx="26" cy="128" r="11" fill="${c.bg === K ? INK.yellow : fg}"/>`;
    out +=
      T(c, 384, 40, a.up ?? "", fit(a.up ?? "", 300, 40), ink, "end") +
      T(c, 352, 238, a.down ?? "", fit(a.down ?? "", 300, 40), fg, "end");
    if (a.start) out += m(c, 22, 160, a.start, c.bg === K ? INK.yellow : fg);
  } else if (a.kind === "diverge") {
    out = `<path d="M22 196C140 190 250 150 384 40" fill="none" stroke="${ink}" stroke-width="13"/><path d="M22 196C150 192 260 176 384 150" fill="none" stroke="${fg}" stroke-width="13"/>`;
    out +=
      T(c, 16, 60, a.up ?? "", fit(a.up ?? "", 230, 56), ink) +
      T(c, 352, 236, a.down ?? "", fit(a.down ?? "", 250, 30), fg, "end");
    if (a.cap) out += m(c, 18, 84, a.cap);
  } else if (a.kind === "arch") {
    out = `<path d="M14 200C116 200 128 70 200 70S284 200 386 200" fill="none" stroke="${fg}" stroke-width="13"/><circle cx="200" cy="70" r="15" fill="${INK.cobalt}"/><circle cx="270" cy="131" r="12" fill="${INK.red}"/>`;
    out +=
      T(c, 200, 40, a.title ?? "", fit(a.title ?? "", 360, 32), fg, "middle") +
      m(c, 16, 240, a.left ?? "", INK.cobalt, "start", 10.5, 600) +
      m(c, 352, 240, a.right ?? "", INK.red, "end", 10.5, 600);
  } else if (a.kind === "bell") {
    out = `<path d="M-10 206C118 206 128 40 200 40S282 206 410 206z" fill="${fg}"/>${T(c, 200, 184, a.mid ?? "", fit(a.mid ?? "", 150, 46), c.bg, "middle")}<circle cx="322" cy="170" r="10" fill="${ink}"/>`;
    out +=
      T(c, 388, 124, a.tail ?? "", fit(a.tail ?? "", 110, 26), ink, "end") +
      (a.cap ? m(c, 16, 232, a.cap) : "");
  } else if (a.kind === "ratchet") {
    out = `<path d="M0 214H96V172H192V130H288V88H400" fill="none" stroke="${fg}" stroke-width="13"/>`;
    [96, 192, 288].forEach((x, i) => {
      out += `<rect x="${x - 6.5}" y="${172 - i * 42 - 6.5}" width="13" height="13" fill="${ink}"/>`;
    });
    out +=
      T(c, 16, 74, a.word ?? "", fit(a.word ?? "", 250, 76)) +
      T(c, 16, 110, a.line ?? "", fit(a.line ?? "", 200, 26), ink);
  }
  return out;
}

interface VersusArgs {
  left: [string, string[]];
  right: [string, string[]];
  inks?: [string, string];
  across?: boolean;
}
/** Two halves on two grounds, side by side or one over the other. */
function versus(c: Ctx, a: VersusArgs): string {
  const [il, ir] = a.inks ?? ["red", "cobalt"];
  const gl = GROUND[il] ?? K;
  const gr = GROUND[ir] ?? K;
  const lit = (g: string) => (DARK_GROUNDS.has(g) ? WH : K);
  const fl = lit(il);
  const fr = lit(ir);
  let out: string;
  if (a.across) {
    out = `<rect x="0" y="0" width="400" height="125" fill="${gl}"/><rect x="0" y="125" width="400" height="125" fill="${gr}"/>`;
    const sl = fit(a.left[0], 368, 96);
    const sr = fit(a.right[0], 330, 96);
    out +=
      T(c, 14, 62 + sl * 0.36, a.left[0], sl, fl) + T(c, 14, 187 + sr * 0.36, a.right[0], sr, fr);
    if (a.left[1].length) out += m(c, 384, 26, a.left[1].join(" "), fl, "end");
    if (a.right[1].length) out += m(c, 384, 150, a.right[1].join(" "), fr, "end");
  } else {
    const s = Math.min(fit(a.left[0], 168, 92), fit(a.right[0], 168, 92));
    out = `<rect x="0" y="0" width="200" height="250" fill="${gl}"/><rect x="200" y="0" width="200" height="250" fill="${gr}"/>`;
    out += T(c, 14, 132, a.left[0], s, fl) + T(c, 214, 132, a.right[0], s, fr);
    a.left[1].forEach((l, j) => {
      out += m(c, 16, 156 + j * 14, l, fl);
    });
    a.right[1].forEach((l, j) => {
      out += m(c, 216, 156 + j * 14, l, fr);
    });
  }
  c.bg = gr;
  return out;
}

// ---- drawn for one piece each ---------------------------------------------

interface CurdleArgs {
  a_label: string;
  a_word: string;
  b_label: string;
  b_word: string;
}
function curdle(c: Ctx, a: CurdleArgs): string {
  c.texts.push(a.a_word);
  let out = m(c, 20, 36, a.a_label);
  [...a.a_word].forEach((ch, i) => {
    out += `<text x="${20 + i * 41}" y="84" font-size="42" font-weight="${Math.max(300, 800 - i * 50)}" fill="${K}" opacity="${Math.max(0.12, 1 - i * 0.11).toFixed(2)}" ${F}>${esc(ch)}</text>`;
  });
  return (
    out +
    m(c, 20, 122, a.b_label, c.ink) +
    T(c, 12, 206, a.b_word, fit(a.b_word, 330, 104, -0.14), c.ink, "start", -15)
  );
}

interface BigxArgs {
  top: string;
  left: string[];
  right: string[];
  foot: string;
}
function bigx(c: Ctx, a: BigxArgs): string {
  let out = `<path d="M30 -30L370 280M370 -30L30 280" stroke="${WH}" stroke-width="74"/>${m(c, 200, 24, a.top, WH, "middle")}`;
  a.left.forEach((t, i) => {
    out += m(c, 14, 112 + i * 18, t, WH);
  });
  a.right.forEach((t, i) => {
    out += m(c, 386, 112 + i * 18, t, WH, "end");
  });
  return out + m(c, 200, 240, a.foot, INK.pink, "middle");
}

interface TittleArgs {
  pre: string;
  post: string;
  line1: string;
  line2: string;
}
/** A word whose i carries a round dot in the ink: f(i)re. */
function tittle(c: Ctx, a: TittleArgs): string {
  c.texts.push(`${a.pre}i${a.post}`);
  const out = `<text x="10" y="176" font-size="170" font-weight="900" fill="${WH}" letter-spacing="-7.6" ${F}>${esc(a.pre)}</text><rect x="82" y="88" width="34" height="88" fill="${WH}"/><circle cx="99" cy="50" r="27" fill="${c.ink}"/><text x="124" y="176" font-size="170" font-weight="900" fill="${WH}" letter-spacing="-7.6" ${F}>${esc(a.post)}</text>`;
  return out + m(c, 16, 212, a.line1, WH) + m(c, 16, 228, a.line2, "#8a909c", "start", 10.5, 400);
}

interface DipshapeArgs {
  top: string;
  bottom: string;
}
function dipshape(c: Ctx, a: DipshapeArgs): string {
  const out = `<path d="M-20 70H104C150 70 150 176 196 176H236C282 176 282 70 328 70H420" fill="none" stroke="${K}" stroke-width="22"/><circle cx="238" cy="176" r="14" fill="${WH}"/>`;
  return out + T(c, 20, 232, a.bottom, fit(a.bottom, 320, 30), WH) + m(c, 20, 36, a.top, WH);
}

// ---- drawn from a type's own fields ---------------------------------------

interface RootsArgs {
  a: string;
  b: string;
  ma: string;
  mb: string;
  say?: string;
}
/** A coined word split at its roots, each half with its meaning under it. */
function roots(c: Ctx, a: RootsArgs): string {
  const s = fit(a.a + a.b, 372, 110);
  const wa = tw(a.a, s);
  const x = (400 - tw(a.a + a.b, s)) / 2;
  let out = T(c, x, 132, a.a, s) + T(c, x + wa, 132, a.b, s, c.ink);
  out += m(c, x + 4, 160, a.ma) + m(c, x + wa + 4, 160, a.mb, c.ink, "start", 10.5, 600);
  if (a.say) out += m(c, 384, 30, a.say, null, "end");
  return out;
}

interface PageArgs {
  heading: string;
  cue: string;
  speech: string;
  after?: string;
}
/** A scene: its heading as a script page's, then the first line spoken. */
function page(c: Ctx, a: PageArgs): string {
  const out =
    m(c, 18, 30, a.heading, null, "start", 10.5, 600) +
    m(c, 18, 62, a.cue, c.ink, "start", 10.5, 600);
  return (
    out +
    para(c, { text: a.speech, y0: 70, y1: a.after ? 204 : 232, maxs: 54 }) +
    (a.after ? m(c, 18, 232, a.after) : "")
  );
}

// ---- the units by name ----------------------------------------------------

// Each unit takes its own argument shape; covers.json is checked at build
// (scripts/build-content.mjs) and in tests/covers.test.ts.
// biome-ignore lint/suspicious/noExplicitAny: one table of differently-shaped units
type Unit = (c: Ctx, a: any) => string;
const UNITS: Record<string, Unit> = {
  roots,
  page,
  stack,
  rows,
  grow,
  funnel,
  shrink,
  stagger,
  para,
  over,
  ceiling,
  dissolve,
  truncate,
  missing,
  redact,
  step,
  fade,
  quiet,
  spread,
  runoff,
  press,
  leave,
  mirror,
  straddle,
  figureground,
  overprint,
  mix,
  blank,
  wall,
  formula,
  numbers,
  number,
  ratio,
  grid,
  axis,
  bars,
  curve,
  versus,
  curdle,
  bigx,
  tittle,
  dipshape,
  checklist,
  marked,
  links,
  drain,
  push,
};
export const UNIT_NAMES = Object.keys(UNITS);

/** A cover as content/covers.json gives it: its unit, ground, optional ink
 *  and stamp, and the unit's own arguments. */
export interface CoverSpec {
  unit: string;
  ground: string;
  ink?: string;
  stamp?: boolean;
  [arg: string]: unknown;
}

/** One cover as a whole SVG, with every string it drew (for the check that
 *  each is the piece's own). `uid` makes its ids unique on the page. */
export function drawCover(spec: CoverSpec, uid: string): { svg: string; texts: string[] } {
  const { unit, ground, ink, stamp, ...args } = spec;
  const draw = UNITS[unit];
  const bg = GROUND[ground];
  if (!draw || !bg) throw new Error(`unknown cover unit or ground: ${unit}, ${ground}`);
  const fg = DARK_GROUNDS.has(ground) ? WH : K;
  const inkName = ink ?? DEFAULT_INK[ground] ?? "red";
  const c: Ctx = {
    id: uid.replace(/[^A-Za-z0-9_-]/g, ""),
    bg,
    fg,
    ink: inkName === "black" ? K : inkName === "white" ? WH : (INK[inkName] ?? INK.red ?? K),
    pale: hexmix(bg, fg, fg === K ? 0.15 : 0.28),
    pale2: hexmix(bg, fg, fg === K ? 0.3 : 0.4),
    texts: [],
  };
  const body = draw(c, args);
  const darkTile = stamp ?? c.bg !== K;
  return {
    svg: `<svg class="cv-svg" viewBox="0 0 400 250" aria-hidden="true" focusable="false"><rect width="400" height="250" fill="${bg}"/>${body}${markAt(364, 214, 24, darkTile)}</svg>`,
    texts: c.texts,
  };
}

// ---- which cover a piece gets ---------------------------------------------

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

const tints = Object.keys(TINT);
function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** A piece's ground when nothing was chosen for it: its topic's tint, else
 *  one fixed by its address, so a list does not come out one colour. */
function groundOf(s: CoverSubject): string {
  return (s.topic && topicGround(s.topic)) || tints[hashOf(s.route) % tints.length] || "fog";
}

/** A title (to its colon) set as lines of about even length: the line count
 *  that lets the words stand largest. */
function titleLines(text: string, maxLines = 4): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words;
  let best: string[] = [text];
  let bestSize = 0;
  for (let k = 1; k <= Math.min(maxLines, words.length); k++) {
    // Greedy split at an even share of the characters.
    const target = text.length / k;
    const lines: string[] = [];
    let cur: string[] = [];
    for (const w of words) {
      const next = [...cur, w].join(" ");
      if (cur.length && next.length > target * 1.15 && lines.length < k - 1) {
        lines.push(cur.join(" "));
        cur = [w];
      } else cur.push(w);
    }
    if (cur.length) lines.push(cur.join(" "));
    const sizes = lines.map((l) => fit(l, 368, 150));
    const h = sizes.reduce((a, s) => a + s * 0.84, 0);
    const scale = Math.min(1, 182 / h);
    const size = Math.min(...sizes) * scale;
    if (size > bestSize) {
      bestSize = size;
      best = lines;
    }
  }
  return best;
}

const beforeColon = (t: string) => (t.split(/:\s| — | – /)[0] ?? t).trim();

/** A formula's first line short enough to set (two to four parts), as rows. */
function formulaRows(formula: string | undefined): FormulaRow[] | null {
  for (const raw of (formula ?? "").split("||")) {
    const l = raw.trim();
    if (!l) continue;
    const parts = l.split(/\s+([→+−=>])\s+/);
    // parts: [text, op, text, op, text…]
    const rows: FormulaRow[] = [["", parts[0] ?? ""]];
    for (let i = 1; i + 1 < parts.length; i += 2) rows.push([parts[i] ?? "", parts[i + 1] ?? ""]);
    if (rows.length >= 2 && rows.length <= 4 && rows.every((r) => r[1].length <= 40)) {
      const last = rows[rows.length - 1];
      if (last) rows[rows.length - 1] = [last[0], last[1], "hot"];
      return rows;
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

/** The cover a piece with no chosen cover gets from its type's own fields
 *  (BUILD-PLAN.md section 3, "How a piece gets its cover"). */
function byType(s: CoverSubject): CoverSpec {
  const ground = groundOf(s);
  const [, section, slug = ""] = s.route.split("/");
  const plainTitle = (t: string): CoverSpec => ({
    unit: "stack",
    ground,
    lines: titleLines(beforeColon(t)),
  });

  if (section === "articles" || section === "papers") {
    const a = section === "articles" ? article(slug) : paper(slug);
    const rows = formulaRows(a?.glance_formula);
    if (rows) return { unit: "formula", ground, rows };
    if (a?.glance_words) return { unit: "stack", ground, lines: titleLines(a.glance_words, 3) };
    return plainTitle(s.title);
  }
  if (section === "theories") {
    const rows = formulaRows(theory(slug)?.glance_formula);
    return rows ? { unit: "formula", ground, rows } : plainTitle(s.title);
  }
  if (section === "methods") {
    const mt = method(slug);
    const parts = (mt?.glance_formula ?? "").split(/\s*→\s*/).filter(Boolean);
    if (parts.length >= 3)
      return {
        unit: "checklist",
        ground,
        items: parts.slice(0, -1).slice(0, 4),
        out_line: parts[parts.length - 1] ?? "",
      };
    return plainTitle(s.title);
  }
  if (section === "probes") {
    const p = probe(slug);
    if (p?.form === "Scene") {
      const f = firstLines(p.body);
      if (f) return { unit: "page", ground, ...f };
    }
    if (p && (p.form === "Poem" || p.form === "Lyrics")) {
      const v = firstVerse(p.body);
      if (v) return { unit: "para", ground, text: v, maxs: 60, y1: 232, lead: 0.92 };
    }
    return {
      unit: "stack",
      ground,
      lines: titleLines(beforeColon(s.title), 3),
      ...(p ? { cap: p.form.toLowerCase() } : {}),
    };
  }
  if (section === "concepts") {
    const t = term(slug);
    const r = t?.roots;
    if (t && r && r.length === 2) {
      const [a, b] = r.map((x) => x.split("|"));
      return {
        unit: "roots",
        ground: "white",
        ink: "violet",
        a: a?.[0] ?? "",
        ma: a?.[1] ?? "",
        b: b?.[0] ?? "",
        mb: b?.[1] ?? "",
        ...(t.say ? { say: t.say } : {}),
      };
    }
    return {
      unit: "stack",
      ground,
      lines: titleLines(s.title, 2),
      ...(t?.plain ? { cap: t.plain } : {}),
    };
  }
  if (s.kind === "Open problem") {
    const words = s.title.split(/\s+/);
    const main = [...words]
      .map((w) => w.replace(/[^\p{L}\p{N}'-]/gu, "").toLowerCase())
      .sort((x, y) => y.length - x.length)[0];
    return {
      unit: "para",
      ground: "white",
      text: s.title,
      ...(main ? { hot: [main] } : {}),
      maxs: 66,
      y1: 232,
    };
  }
  if (s.kind === "Research") {
    // Its kind of document in its own words, unless that is only "Research".
    const kind = s.sub ? (s.sub.split(/\s+·\s+/)[0] ?? "").toLowerCase() : "";
    const top = kind === "research" ? "" : kind;
    const cap = s.stat ? (s.stat.split(/\s+·\s+/).pop() ?? "") : "";
    return {
      unit: "stack",
      ground,
      lines: titleLines(beforeColon(s.title)),
      ...(top ? { top } : {}),
      ...(cap ? { cap } : {}),
    };
  }
  return plainTitle(s.title);
}

/** The cover spec for a piece: its chosen cover, else one from its type. */
export function coverSpecFor(s: CoverSubject): CoverSpec {
  const key = s.route.replace(/^\//, "");
  return (coverSpec(key) as CoverSpec | null) ?? byType(s);
}

/** The cover for a piece, as an SVG. `uid` must be unique on the page
 *  (a density and the slug will do). */
export function coverFor(s: CoverSubject, uid: string): string {
  try {
    return drawCover(coverSpecFor(s), uid).svg;
  } catch {
    // A cover must never take a page down: draw its title instead.
    return drawCover(
      { unit: "stack", ground: groundOf(s), lines: titleLines(beforeColon(s.title)) },
      uid,
    ).svg;
  }
}
