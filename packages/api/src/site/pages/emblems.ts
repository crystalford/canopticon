// A theory's emblem (2026-11-29): one drawing of what the theory says
// happens, made for that theory. The author found the generic ring basic and
// alike from card to card, and asked for each idea simplified and drawn
// deliberately, beautiful enough to share on its own. Every word an emblem
// shows is the theory's own (tests/emblems.test.ts checks each against the
// theory's file); "What helps" is the one phrase of the drawings' own.
//
// The rules, from the research on diagrams (Tversky; Mayer; Red Blob Games):
// an arrow means "causes", a plain line "comes next"; one thing is lit (a soft
// glow) and nothing is decoration; a label sits beside what it names; the
// same colour means the same thing everywhere — cobalt is the working path
// and the way out, brick is where it fails, dashed is what is missing; time
// runs left to right and more is up.
//
// One source, three places: the site (classes and tokens, so dark mode
// follows), and the share card and the downloadable picture (og/figure.ts),
// which inline the same rules with the light values, for resvg.

import { MEDIUM_CHARS, MEDIUM_WIDTHS } from "../og/metrics";

/** Escaped for an attribute or text (its own, not layout's: styles.ts
 *  imports this file, and layout imports styles). */
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const W = 360;
const H = 200;

export type Hue = "blue" | "violet" | "teal" | "rose";

/** Every colour an emblem uses: [light, dark]. styles.ts writes them onto
 *  :root (and the dark blocks); the exported pictures use the light ones. */
export const EMBLEM_TOKENS: Record<string, readonly [string, string]> = {
  "em-chip": ["#ffffff", "#1b1f28"],
  "em-chip-line": ["#d6dce7", "#323947"],
  "em-ink": ["#0f1218", "#eef0f3"],
  "em-text": ["#394050", "#c6cbd4"],
  "em-muted": ["#697184", "#8f96a3"],
  "em-line": ["#9fa8b8", "#5b6474"],
  "em-panel": ["#ffffff", "#151922"],
  "em-hot-a": ["#5a86f8", "#7a9cff"],
  "em-hot-b": ["#2747c9", "#4566e6"],
  "em-hot-soft": ["#dce5fd", "#202c4f"],
  "em-hot-ink": ["#1f44be", "#aabdff"],
  "em-on-hot": ["#ffffff", "#ffffff"],
  "em-bad": ["#d2452b", "#ff7656"],
  "em-bad-soft": ["#fbe5de", "#301a15"],
  "em-bad-line": ["#efbfb1", "#5d3528"],
  "em-bad-ink": ["#9e321b", "#ffab98"],
  "em-glow": ["#ffffff", "#4f6fe0"],
  "em-blue-a": ["#f1f5ff", "#0f1629"],
  "em-blue-b": ["#d9e3fd", "#16234a"],
  "em-violet-a": ["#f6f3ff", "#141029"],
  "em-violet-b": ["#e2d9fb", "#231a48"],
  "em-teal-a": ["#effaf7", "#0c1c19"],
  "em-teal-b": ["#d0ece4", "#12322b"],
  "em-rose-a": ["#fff5f2", "#1e1210"],
  "em-rose-b": ["#f7ddd5", "#361b15"],
};

/** The tokens as CSS declarations, light (0) or dark (1). */
export function emblemTokens(mode: 0 | 1): string {
  return Object.entries(EMBLEM_TOKENS)
    .map(([k, v]) => `  --${k}: ${v[mode]};`)
    .join("\n");
}

const RULES = `.em { display: block; width: 100%; height: auto; }
.em text { font-family: {font}; }
.em-wa { stop-color: {em-blue-a}; } .em-wb { stop-color: {em-blue-b}; }
.h-violet .em-wa { stop-color: {em-violet-a}; } .h-violet .em-wb { stop-color: {em-violet-b}; }
.h-teal .em-wa { stop-color: {em-teal-a}; } .h-teal .em-wb { stop-color: {em-teal-b}; }
.h-rose .em-wa { stop-color: {em-rose-a}; } .h-rose .em-wb { stop-color: {em-rose-b}; }
.em-ha { stop-color: {em-hot-a}; } .em-hb { stop-color: {em-hot-b}; }
.em-ga { stop-color: {em-glow}; stop-opacity: .95; } .em-gb { stop-color: {em-glow}; stop-opacity: 0; }
.em-c rect { fill: {em-chip}; stroke: {em-chip-line}; stroke-width: 1; }
.em-c text { font-size: 12px; font-weight: 500; fill: {em-ink}; }
.em-c.hot rect { stroke: none; }
.em-c.hot text { fill: {em-on-hot}; font-weight: 600; }
.em-c.soft rect { fill: {em-hot-soft}; stroke: none; }
.em-c.soft text { fill: {em-hot-ink}; font-weight: 600; }
.em-c.bad rect { fill: {em-bad-soft}; stroke: {em-bad-line}; }
.em-c.bad text { fill: {em-bad-ink}; }
.em-c.ghost rect { fill: none; stroke: {em-line}; stroke-dasharray: 3 3; }
.em-c.ghost text { fill: {em-muted}; }
.em-l { fill: none; stroke: {em-line}; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.em-l.hot { stroke: {em-hot-b}; }
.em-l.bad { stroke: {em-bad}; }
.em-l.dash { stroke-dasharray: 4 4; }
.em-ah { fill: {em-line}; }
.em-ah.hot { fill: {em-hot-b}; }
.em-ah.bad { fill: {em-bad}; }
.em-k { font-size: 11px; font-weight: 600; fill: {em-text}; }
.em-t { font-size: 11px; font-weight: 500; fill: {em-muted}; }
.em-t.hot { fill: {em-hot-ink}; font-weight: 600; }
.em-t.bad { fill: {em-bad}; font-weight: 600; }
.em-p { fill: {em-panel}; stroke: {em-chip-line}; stroke-width: 1; }
.em-p.dim { opacity: .62; }
.em-base { stroke: {em-chip-line}; stroke-width: 1; }
.em-band { fill: {em-hot-soft}; opacity: .75; }
.em-curve { fill: none; stroke: {em-ink}; stroke-width: 2.6; stroke-linecap: round; }
.em-curve.bad { stroke: {em-bad}; }
.em-dot { fill: {em-ink}; }
.em-ring { fill: none; stroke: {em-bad}; stroke-width: 1.6; stroke-dasharray: 2.5 2.5; }
.em-obj { fill: {em-chip-line}; }
.em-gap { fill: none; stroke: {em-hot-b}; stroke-width: 1.8; stroke-dasharray: 4 3; }
.em-x { stroke: {em-bad}; stroke-width: 2.2; stroke-linecap: round; }
.em-bar { fill: {em-chip-line}; }
.em-bar.soft { fill: {em-hot-soft}; }
.em-bar.low { fill: {em-bad-line}; }`;

/** The emblem rules, with each token resolved by `paint`: on the site,
 *  var(--token); in an exported picture, its light value. */
export function emblemRules(paint: "site" | "light"): string {
  return RULES.replace(/\{([a-z-]+)\}/g, (_m, k: string) => {
    if (k === "font") return paint === "site" ? "var(--sans)" : "Geist";
    return paint === "site" ? `var(--${k})` : (EMBLEM_TOKENS[k]?.[0] ?? "#000");
  });
}

// ---- drawing primitives -------------------------------------------------------

/** Width of a label in Geist Medium at `size` px. */
export function textWidth(s: string, size: number): number {
  let w = 0;
  for (const ch of s) {
    const i = MEDIUM_CHARS.indexOf(ch);
    w += i >= 0 ? (MEDIUM_WIDTHS[i] ?? 560) : 560;
  }
  return (w / 1000) * size;
}

type Kind = "" | "hot" | "soft" | "bad" | "ghost";
const CH = 26;
const chipW = (s: string) => Math.round(textWidth(s, 12) + 22);

/** The drawing's own ids, so two emblems on one page never share one. */
interface Ctx {
  id: string;
}

function chip(c: Ctx, x: number, y: number, s: string, kind: Kind = ""): string {
  const w = chipW(s);
  // A style attribute, so the class rule's fill does not win over the gradient.
  const fill = kind === "hot" ? ` style="fill:url(#${c.id}-hot)"` : "";
  return `<g class="em-c${kind ? ` ${kind}` : ""}"><rect x="${x}" y="${y - CH / 2}" width="${w}" height="${CH}" rx="${CH / 2}"${fill}/><text x="${x + w / 2}" y="${y + 4}" text-anchor="middle">${esc(s)}</text></g>`;
}

function label(x: number, y: number, s: string, cls = "em-t", anchor = "start"): string {
  return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${esc(s)}</text>`;
}

/** An arrow, which means "causes" or "leads to": a line and a filled head
 *  pointing at (x2, y2). */
function arrow(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  kind: Kind = "",
  dash = false,
): string {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const L = 7;
  const s = 3.6;
  const bx = x2 - Math.cos(a) * L;
  const by = y2 - Math.sin(a) * L;
  const px = -Math.sin(a) * s;
  const py = Math.cos(a) * s;
  const k = kind === "hot" || kind === "soft" ? " hot" : kind === "bad" ? " bad" : "";
  return `<path class="em-l${k}${dash ? " dash" : ""}" d="M${r(x1)} ${r(y1)}L${r(bx)} ${r(by)}"/><path class="em-ah${k}" d="M${r(x2)} ${r(y2)}L${r(bx + px)} ${r(by + py)}L${r(bx - px)} ${r(by - py)}Z"/>`;
}

const r = (n: number) => Math.round(n * 10) / 10;

/** The soft light behind the one thing the drawing is about. */
const glow = (c: Ctx, x: number, y: number, rad: number) =>
  `<circle cx="${x}" cy="${y}" r="${rad}" fill="url(#${c.id}-glow)"/>`;

/** Chips in a row, joined by arrows. */
function row(c: Ctx, x0: number, y: number, items: Array<[string, Kind]>, gap = 18): string {
  const out: string[] = [];
  let x = x0;
  items.forEach(([s, k], i) => {
    out.push(chip(c, x, y, s, k));
    x += chipW(s);
    const next = items[i + 1];
    if (next) {
      out.push(
        arrow(x + 3, y, x + gap - 3, y, next[1] === "hot" || next[1] === "soft" ? "hot" : ""),
      );
      x += gap;
    }
  });
  return out.join("");
}

function frame(c: Ctx, hue: Hue, title: string, body: string): string {
  return `<svg class="em h-${hue}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><defs><linearGradient id="${c.id}-wash" x1="0" y1="0" x2="1" y2="1"><stop class="em-wa" offset="0"/><stop class="em-wb" offset="1"/></linearGradient><linearGradient id="${c.id}-hot" x1="0" y1="0" x2="0" y2="1"><stop class="em-ha" offset="0"/><stop class="em-hb" offset="1"/></linearGradient><radialGradient id="${c.id}-glow"><stop class="em-ga" offset="0"/><stop class="em-gb" offset="1"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#${c.id}-wash)"/>${body}</svg>`;
}

// ---- the emblems ------------------------------------------------------------

/** Better, so you stop: the symptom falls while the routine works; when the
 *  routine stops it comes back, and the way out keeps it down. */
function selfExtinguishing(c: Ctx): string {
  const base = 150;
  return frame(
    c,
    "teal",
    "The symptom falls while the routine works. Read as cured, the routine stops and the symptom returns; the way out keeps it down.",
    [
      `<rect class="em-band" x="58" y="26" width="94" height="${base - 26}" rx="10"/>`,
      label(105, 44, "Routine works", "em-t hot", "middle"),
      `<path class="em-base" d="M20 ${base}H340"/>`,
      label(20, 18, "Symptom", "em-k"),
      glow(c, 152, 136, 38),
      `<path class="em-curve" d="M22 56C42 56 56 56 70 68S118 134 152 136"/>`,
      `<path class="em-curve bad" d="M152 136C190 136 214 56 256 56H292"/>`,
      `<path class="em-l bad dash" d="M152 26V${base}"/>`,
      label(160, 44, "Routine stops", "em-t bad"),
      arrow(152, 136, 336, 136, "hot", true),
      label(336, 126, "What helps", "em-t hot", "end"),
      `<circle class="em-dot" cx="152" cy="136" r="4.5"/>`,
      chip(c, Math.round(152 - chipW("Read as cured") / 2), base + 26, "Read as cured", "ghost"),
    ].join(""),
  );
}

/** Confidence without reasons: the conclusion and the confidence cross to
 *  the receiver; the reasons stay with the sender. The way out sends them. */
function certaintyHandoff(c: Ctx): string {
  const panel = (x: number, name: string) =>
    `<rect class="em-p" x="${x}" y="14" width="140" height="150" rx="14"/>${label(x + 16, 36, name, "em-k")}`;
  const mid = (px: number, s: string) => Math.round(px + (140 - chipW(s)) / 2);
  return frame(
    c,
    "blue",
    "The conclusion and the confidence pass from sender to receiver; the reasons stay behind. The way out sends them too.",
    [
      glow(c, 276, 132, 46),
      panel(14, "Sender"),
      panel(206, "Receiver"),
      chip(c, mid(14, "conclusion"), 64, "conclusion"),
      chip(c, mid(14, "confidence"), 98, "confidence"),
      chip(c, mid(14, "reasons"), 132, "reasons", "bad"),
      chip(c, mid(206, "conclusion"), 64, "conclusion", "hot"),
      chip(c, mid(206, "confidence"), 98, "confidence", "hot"),
      chip(c, mid(206, "reasons"), 132, "reasons", "ghost"),
      arrow(158, 64, 202, 64, "hot"),
      arrow(158, 98, 202, 98, "hot"),
      arrow(158, 132, 202, 132, "hot", true),
      `<path class="em-l hot dash" d="M180 140V174"/>`,
      label(180, 190, "What helps", "em-t hot", "middle"),
    ].join(""),
  );
}

/** Borrowed heat: when the answer arrives before a guess there is nothing to
 *  correct; a guess first gives the answer something to correct. */
function cognitiveEctothermy(c: Ctx): string {
  return frame(
    c,
    "violet",
    "Answer before guess: nothing to correct. Guess first: the answer brings a correction, and learning.",
    [
      `<rect class="em-p dim" x="14" y="14" width="332" height="76" rx="14"/>`,
      label(28, 36, "Answer before guess", "em-k"),
      row(
        c,
        28,
        64,
        [
          ["question", ""],
          ["answer", ""],
          ["nothing to correct", "ghost"],
        ],
        18,
      ),
      glow(c, 296, 154, 44),
      `<rect class="em-p" x="14" y="102" width="332" height="84" rx="14"/>`,
      label(28, 124, "Guess first", "em-t hot"),
      label(332, 124, "What helps", "em-t hot", "end"),
      row(
        c,
        28,
        156,
        [
          ["guess", "hot"],
          ["answer", ""],
          ["correction", ""],
          ["learning", "soft"],
        ],
        12,
      ),
    ].join(""),
  );
}

/** Unseen reliance: it arrives, becomes part of the ground, and what it was
 *  doing shows only when it is removed. */
function groundBlindness(c: Ctx): string {
  const fw = 104;
  const xs = [14, 128, 242];
  const names = ["It arrives", "It becomes ground", "Removed"];
  const out: string[] = [glow(c, 294, 82, 60)];
  xs.forEach((x, n) => {
    out.push(`<rect class="em-p" x="${x}" y="16" width="${fw}" height="128" rx="14"/>`);
    out.push(label(x + fw / 2, 164, names[n] ?? "", n === 2 ? "em-t hot" : "em-t", "middle"));
    for (const [dx, dy] of [
      [16, 30],
      [45, 30],
      [74, 30],
      [16, 116],
      [45, 116],
      [74, 116],
    ] as const)
      out.push(`<rect class="em-obj" x="${x + dx}" y="${dy}" width="14" height="14" rx="4"/>`);
    const cx = x + fw / 2 - 20;
    if (n === 0)
      out.push(`<rect x="${cx}" y="60" width="40" height="40" rx="10" fill="url(#${c.id}-hot)"/>`);
    if (n === 1) out.push(`<rect class="em-obj" x="${cx}" y="60" width="40" height="40" rx="10"/>`);
    if (n === 2) {
      out.push(`<rect class="em-gap" x="${cx}" y="60" width="40" height="40" rx="10"/>`);
      out.push(label(x + fw / 2, 182, "what it was doing", "em-t hot", "middle"));
    }
  });
  out.push(arrow(119, 80, 127, 80), arrow(233, 80, 241, 80));
  return frame(
    c,
    "rose",
    "It arrives, becomes ground, and what it was doing shows only when it is removed.",
    out.join(""),
  );
}

/** A mechanism held as a chain of cue words, each causing the next; the link
 *  that will not come back is where understanding stops. */
function mechanismChain(c: Ctx): string {
  const words = ["hook", "hollow", "push", "settle", "pry"];
  const gap = 18;
  const widths = words.map((w) => chipW(w));
  const total = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  let x = Math.round((W - total) / 2);
  const y = 88;
  const out: string[] = [label(x, 40, "Zipper", "em-k")];
  let breakX = 0;
  const parts: string[] = [];
  words.forEach((w, i) => {
    parts.push(chip(c, x, y, w, i === 3 ? "ghost" : i < 3 ? "soft" : ""));
    x += widths[i] ?? 0;
    if (i < words.length - 1) {
      if (i === 2) {
        breakX = x + gap / 2;
        parts.push(
          `<path class="em-x" d="M${breakX - 4} ${y - 4}l8 8M${breakX + 4} ${y - 4}l-8 8"/>`,
        );
      } else parts.push(arrow(x + 2, y, x + gap - 2, y, i < 2 ? "hot" : ""));
      x += gap;
    }
  });
  out.push(glow(c, breakX, y, 40), ...parts);
  out.push(`<path class="em-l bad" d="M${breakX} ${y + 16}V${y + 42}"/>`);
  out.push(label(breakX, y + 60, "where understanding stops", "em-t bad", "middle"));
  return frame(
    c,
    "violet",
    "A zipper as a chain: hook, hollow, push, settle, pry, each causing the next; the link that will not come back is where understanding stops.",
    out.join(""),
  );
}

/** Mark each paragraph by its job; the core and the limits, in order, are the
 *  skeleton. */
function loadBearingCore(c: Ctx): string {
  const jobs: Array<[string, number]> = [
    ["frame", 120],
    ["core", 150],
    ["elaboration", 136],
    ["core", 112],
    ["aside", 96],
    ["limit", 128],
    ["restatement", 104],
    ["core", 140],
  ];
  const out: string[] = [
    `<rect class="em-p" x="14" y="14" width="228" height="172" rx="14"/>`,
    label(28, 36, "Paragraphs", "em-k"),
  ];
  const kept: Array<[string, number]> = [];
  jobs.forEach(([job, w], i) => {
    const y = 48 + i * 17;
    const lit = job === "core" || job === "limit";
    out.push(label(98, y + 8.5, job, lit ? "em-t hot" : "em-t", "end"));
    out.push(
      job === "core"
        ? `<rect x="106" y="${y}" width="${Math.round(w * 0.8)}" height="10" rx="5" fill="url(#${c.id}-hot)"/>`
        : `<rect class="em-bar${job === "limit" ? " soft" : ""}" x="106" y="${y}" width="${Math.round(w * 0.8)}" height="10" rx="5"/>`,
    );
    if (lit) kept.push([job, w]);
  });
  out.push(glow(c, 310, 100, 56));
  out.push(arrow(248, 100, 268, 100, "hot"));
  out.push(`<rect class="em-p" x="274" y="42" width="72" height="116" rx="12"/>`);
  out.push(label(310, 62, "Skeleton", "em-k", "middle"));
  kept.forEach(([job, w], i) =>
    out.push(
      job === "core"
        ? `<rect x="284" y="${76 + i * 18}" width="${Math.round(w * 0.34)}" height="10" rx="5" fill="url(#${c.id}-hot)"/>`
        : `<rect class="em-bar soft" x="284" y="${76 + i * 18}" width="${Math.round(w * 0.34)}" height="10" rx="5"/>`,
    ),
  );
  return frame(
    c,
    "blue",
    "Each paragraph marked by its job; the core and the limits, in order, make the skeleton.",
    out.join(""),
  );
}

/** Habits rest on non-habits: the habit runs daily while the supply under it
 *  drops; restocked at a set level it holds, left to run out the chain breaks. */
function restockGap(c: Ctx): string {
  const x0 = 78;
  const dx = 40;
  const levels = [62, 52, 42, 32, 22, 12, 0];
  const out: string[] = [label(20, 50, "Habit", "em-k"), label(20, 112, "Supply", "em-k")];
  out.push(glow(c, x0 + 3 * dx, 120, 40));
  for (let i = 0; i < 7; i++) {
    const x = x0 + i * dx;
    if (i < 6) {
      const broken = i >= 4;
      out.push(`<path class="em-l${broken ? " bad dash" : ""}" d="M${x + 10} 46H${x + dx - 10}"/>`);
    }
    out.push(
      i >= 5
        ? `<circle class="em-ring" cx="${x}" cy="46" r="7"/>`
        : `<circle cx="${x}" cy="46" r="7" fill="url(#${c.id}-hot)"/>`,
    );
    const h = levels[i] ?? 0;
    if (h)
      out.push(
        i <= 2
          ? `<rect x="${x - 12}" y="${164 - h}" width="24" height="${h}" rx="5" fill="url(#${c.id}-hot)"/>`
          : `<rect class="em-bar${i === 3 ? " soft" : " low"}" x="${x - 12}" y="${164 - h}" width="24" height="${h}" rx="5"/>`,
      );
  }
  out.push(`<path class="em-base" d="M${x0 - 20} 164H${x0 + 6 * dx + 20}"/>`);
  out.push(`<path class="em-l hot dash" d="M${x0 - 20} 132H${x0 + 6 * dx + 20}"/>`);
  out.push(label(x0 + 6 * dx + 20, 124, "set level", "em-t hot", "end"));
  out.push(arrow(x0 + 3 * dx, 128, x0 + 3 * dx, 98, "hot"));
  out.push(label(x0 + 3 * dx + 8, 104, "Restock", "em-t hot"));
  out.push(label(x0 + 6 * dx, 184, "Runs out", "em-t bad", "middle"));
  out.push(label(x0 + 5.5 * dx, 24, "Chain breaks", "em-t bad", "middle"));
  return frame(
    c,
    "teal",
    "The habit runs daily while the supply under it drops; restocked at a set level it holds, and left to run out the chain breaks.",
    out.join(""),
  );
}

/** Early data, checked: the first reading carries four errors it cannot see;
 *  each level of second reading reaches the ones it removes. */
function secondReading(c: Ctx): string {
  const errs: Array<[string, number]> = [
    ["expectation", 62],
    ["recovery", 94],
    ["other changes", 126],
    ["what can't be felt", 158],
  ];
  const ex = (s: string) => 30 + chipW(s) + 3;
  const lv = 232;
  const out: string[] = [
    glow(c, 280, 110, 70),
    `<rect class="em-p dim" x="14" y="14" width="176" height="172" rx="14"/>`,
    label(30, 36, "First reading", "em-k"),
    `<rect class="em-p" x="214" y="14" width="132" height="172" rx="14"/>`,
    label(lv, 36, "Second reading", "em-t hot"),
  ];
  for (const [s, y] of errs) out.push(chip(c, 30, y, s, "bad"));
  out.push(
    arrow(lv - 3, 62, ex("expectation"), 62, "hot"),
    arrow(lv - 3, 110, ex("recovery"), 96, "hot"),
    arrow(lv - 3, 110, ex("other changes"), 124, "hot"),
    arrow(lv - 3, 158, ex("what can't be felt"), 158, "hot"),
    chip(c, lv, 62, "blind", "hot"),
    chip(c, lv, 110, "off period", "hot"),
    chip(c, lv, 158, "measure", "hot"),
  );
  return frame(
    c,
    "rose",
    "The first reading carries expectation, recovery, other changes and what can't be felt. A second reading removes them: a blind removes expectation, an off period recovery and other changes, a measure what can't be felt.",
    out.join(""),
  );
}

/** The hue each theory's drawing wears; its methods wear it too. */
const HUES: Record<string, Hue> = {
  "self-extinguishing-maintenance": "teal",
  "the-certainty-handoff": "blue",
  "cognitive-ectothermy": "violet",
  "ground-blindness": "rose",
  "the-mechanism-chain": "violet",
  "the-load-bearing-core": "blue",
  "the-restock-gap": "teal",
  "the-second-reading": "rose",
};

/** A method as its procedure (2026-11-29): a small checklist panel on its
 *  theory's colour — what goes in at the top, the formula's parts down a
 *  line, and what comes out at the foot, lit. The author found the dotted
 *  track unclear and disliked its circles; every word here is the method's
 *  own formula, which the build already checks. */
export function methodFigure(
  slug: string,
  formula: string,
  steps: number,
  theory?: string,
): string {
  const c: Ctx = { id: `em-m-${slug}` };
  const parts = formula
    .split(/\s*(?:\|\||→)\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  const n = parts.length;
  const px = 44;
  const pw = W - 2 * px;
  const pitch = Math.min(26, Math.floor(105 / Math.max(1, n - 1)));
  const ph = 44 + pitch * (n - 1) + 20;
  const y0 = Math.round((H - ph) / 2);
  const top = y0 + 44;
  const last = top + pitch * (n - 1);
  const out: string[] = [
    glow(c, px + 40, last, 46),
    `<rect class="em-p" x="${px}" y="${y0}" width="${pw}" height="${ph}" rx="14"/>`,
    label(px + 18, y0 + 22, "The method", "em-k"),
    label(px + pw - 18, y0 + 22, `${steps} steps`, "em-t", "end"),
    `<path class="em-l" d="M${px + 23} ${top}V${last}"/>`,
  ];
  const mx = px + 18;
  parts.forEach((p, k) => {
    const y = top + k * pitch;
    const end = k === n - 1;
    if (end)
      out.push(
        `<rect class="em-band" x="${px + 8}" y="${y - 11}" width="${pw - 16}" height="22" rx="8"/>`,
      );
    out.push(
      end
        ? `<rect x="${mx}" y="${y - 5}" width="10" height="10" rx="3" style="fill:url(#${c.id}-hot)"/>`
        : `<rect class="${k === 0 ? "em-p" : "em-obj"}" x="${mx}" y="${y - 5}" width="10" height="10" rx="3"/>`,
    );
    out.push(label(mx + 22, y + 4, p, end ? "em-t hot" : k === 0 ? "em-k" : "em-t"));
  });
  return frame(
    c,
    (theory && HUES[theory]) || "blue",
    `The method in ${steps} steps: ${parts.join(", then ")}.`,
    out.join(""),
  );
}

const EMBLEMS: Record<string, { draw: (c: Ctx) => string; words: string[] }> = {
  "self-extinguishing-maintenance": {
    draw: selfExtinguishing,
    words: ["Symptom", "Routine works", "Read as cured", "Routine stops"],
  },
  "the-certainty-handoff": {
    draw: certaintyHandoff,
    words: ["sender", "receiver", "conclusion", "confidence", "reasons"],
  },
  "cognitive-ectothermy": {
    draw: cognitiveEctothermy,
    words: [
      "answer before guess",
      "question",
      "nothing to correct",
      "guess",
      "correction",
      "learning",
    ],
  },
  "ground-blindness": {
    draw: groundBlindness,
    words: ["It arrives", "It becomes ground", "Removed", "what it was doing"],
  },
  "the-mechanism-chain": {
    draw: mechanismChain,
    words: ["zipper", "hook", "hollow", "push", "settle", "pry", "where understanding stops"],
  },
  "the-load-bearing-core": {
    draw: loadBearingCore,
    words: [
      "paragraph",
      "frame",
      "core",
      "elaboration",
      "aside",
      "limit",
      "restatement",
      "skeleton",
    ],
  },
  "the-restock-gap": {
    draw: restockGap,
    words: ["habit", "supply", "set level", "restock", "runs out", "chain breaks"],
  },
  "the-second-reading": {
    draw: secondReading,
    words: [
      "first reading",
      "second reading",
      "expectation",
      "recovery",
      "other changes",
      "what can't be felt",
      "blind",
      "off period",
      "measure",
    ],
  },
};

/** The emblem for a theory, or "" when it has none yet. */
export function emblem(slug: string): string {
  const e = EMBLEMS[slug];
  return e ? e.draw({ id: `em-${slug}` }) : "";
}

/** The words an emblem shows, for the test that holds them to the theory. */
export function emblemWords(slug: string): string[] {
  return EMBLEMS[slug]?.words ?? [];
}

export const EMBLEM_SLUGS = Object.keys(EMBLEMS);
