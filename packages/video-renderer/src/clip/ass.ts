// The ASS primitives the cutter draws with (2026-12-09, split out of cut.ts
// so the look, look.ts, can use them too): times, safe text, the logomark's
// outline as a drawing, circles and rounded rectangles.

const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, "0");
/** ASS time: h:mm:ss.cc */
export function assTime(s: number): string {
  const cs = Math.round(Math.max(0, s) * 100);
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const sec = Math.floor((cs % 6000) / 100);
  return `${h}:${pad(m)}:${pad(sec)}.${pad(cs % 100)}`;
}

export const assText = (t: string) =>
  t.replace(/\s+/g, " ").trim().replace(/\\/g, "\\\\").replace(/[{}]/g, "");

// The logomark's c, from the site's own drawing (api/src/site/mark.ts) on its
// 64-unit box: drawn as a vector so it needs no font and stays crisp.
export const C_PATH =
  "M26.59 45.54Q22.37 45.54 19.23 43.86Q16.08 42.18 14.33 39.13Q12.58 36.08 12.58 32Q12.58 27.92 14.33 24.9Q16.08 21.87 19.23 20.17Q22.37 18.46 26.59 18.46Q30.34 18.46 33.31 19.78Q36.29 21.1 38.14 23.53Q39.99 25.95 40.32 29.36L30.77 29.74Q30.48 27.44 29.38 26.31Q28.27 25.18 26.59 25.18Q24.43 25.18 23.28 26.96Q22.13 28.74 22.13 32Q22.13 35.31 23.28 37.09Q24.43 38.86 26.59 38.86Q28.32 38.86 29.45 37.74Q30.58 36.61 30.77 34.16L40.32 34.45Q40.03 37.86 38.23 40.35Q36.43 42.85 33.46 44.19Q30.48 45.54 26.59 45.54Z";
export const DOT = { cx: 46.62, cy: 40.45, r: 4.8 };

/** An SVG path of M, L, Q and Z, as an ASS drawing scaled by k (libass has
 *  cubic curves only, so each quadratic is raised to a cubic). */
export function assDrawing(d: string, k: number): string {
  const n = (v: number) => (Math.round(v * k * 100) / 100).toString();
  const toks = d.match(/[MLQZ]|-?\d*\.?\d+/g) ?? [];
  const out: string[] = [];
  let i = 0;
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  while (i < toks.length) {
    const c = toks[i++];
    if (c === "M" || c === "L") {
      x = Number(toks[i++]);
      y = Number(toks[i++]);
      if (c === "M") {
        sx = x;
        sy = y;
      }
      out.push(`${c === "M" ? "m" : "l"} ${n(x)} ${n(y)}`);
    } else if (c === "Q") {
      const qx = Number(toks[i++]);
      const qy = Number(toks[i++]);
      const ex = Number(toks[i++]);
      const ey = Number(toks[i++]);
      const c1x = x + (2 / 3) * (qx - x);
      const c1y = y + (2 / 3) * (qy - y);
      const c2x = ex + (2 / 3) * (qx - ex);
      const c2y = ey + (2 / 3) * (qy - ey);
      out.push(`b ${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(ex)} ${n(ey)}`);
      x = ex;
      y = ey;
    } else if (c === "Z") {
      out.push(`l ${n(sx)} ${n(sy)}`);
      x = sx;
      y = sy;
    }
  }
  return out.join(" ");
}

/** A circle as four cubic curves. */
export function circle(cx: number, cy: number, r: number, k: number): string {
  const n = (v: number) => (Math.round(v * k * 100) / 100).toString();
  const m = r * 0.5523;
  return [
    `m ${n(cx + r)} ${n(cy)}`,
    `b ${n(cx + r)} ${n(cy + m)} ${n(cx + m)} ${n(cy + r)} ${n(cx)} ${n(cy + r)}`,
    `b ${n(cx - m)} ${n(cy + r)} ${n(cx - r)} ${n(cy + m)} ${n(cx - r)} ${n(cy)}`,
    `b ${n(cx - r)} ${n(cy - m)} ${n(cx - m)} ${n(cy - r)} ${n(cx)} ${n(cy - r)}`,
    `b ${n(cx + m)} ${n(cy - r)} ${n(cx + r)} ${n(cy - m)} ${n(cx + r)} ${n(cy)}`,
  ].join(" ");
}

/** A rounded rectangle from (0, 0), w by h, corner radius r. */
export function rrect(w: number, h: number, r: number): string {
  const n = (v: number) => (Math.round(v * 100) / 100).toString();
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  const m = q * 0.5523;
  return [
    `m ${n(q)} 0`,
    `l ${n(w - q)} 0`,
    `b ${n(w - q + m)} 0 ${n(w)} ${n(q - m)} ${n(w)} ${n(q)}`,
    `l ${n(w)} ${n(h - q)}`,
    `b ${n(w)} ${n(h - q + m)} ${n(w - q + m)} ${n(h)} ${n(w - q)} ${n(h)}`,
    `l ${n(q)} ${n(h)}`,
    `b ${n(q - m)} ${n(h)} 0 ${n(h - q + m)} 0 ${n(h - q)}`,
    `l 0 ${n(q)}`,
    `b 0 ${n(q - m)} ${n(q - m)} 0 ${n(q)} 0`,
  ].join(" ");
}

/** The logomark (the c and the full stop) as one drawing in a `size` box. */
export function markGlyph(size: number): string {
  const k = size / 64;
  // A zero-length line at (0, 0) keeps the glyph where its 64-unit box says.
  return `m 0 0 l 0 0 ${assDrawing(C_PATH, k)} ${circle(DOT.cx, DOT.cy, DOT.r, k)}`;
}
