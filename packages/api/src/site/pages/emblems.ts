// A theory's emblem (2026-11-29): one small drawing of what the theory says
// happens, made for that theory, on its card. The author found the generic
// ring (six or seven tiny labels round an ellipse) basic and alike from card
// to card, and asked for each idea simplified and drawn deliberately. Every
// word an emblem shows is the theory's own (tests/emblems.test.ts checks each
// one against the theory's file). A theory with no emblem yet keeps its ring.
//
// One vocabulary for all of them, set by classes in styles.ts: chips (a white
// rounded label; `hot` = the working path, in cobalt; `bad` = where it fails,
// in brick; `ghost` = what is missing, dashed), lines, small labels. Drawn at
// 360 × 200, about the size it shows on a card.

import { esc } from "../layout";
import { MEDIUM_CHARS, MEDIUM_WIDTHS } from "../og/metrics";

const W = 360;
const H = 200;

/** Width of a label in Geist Medium at `size` px. */
export function textWidth(s: string, size: number): number {
  let w = 0;
  for (const ch of s) {
    const i = MEDIUM_CHARS.indexOf(ch);
    w += i >= 0 ? (MEDIUM_WIDTHS[i] ?? 560) : 560;
  }
  return (w / 1000) * size;
}

type Kind = "" | "hot" | "bad" | "ghost";
const FS = 12;
const PAD = 10;
const CH = 26;

/** A chip's width for a label. */
const chipW = (s: string) => Math.round(textWidth(s, FS) + PAD * 2);

/** A chip whose left edge is x and whose middle is y. */
function chip(x: number, y: number, s: string, kind: Kind = ""): string {
  const w = chipW(s);
  return `<g class="em-c${kind ? ` ${kind}` : ""}"><rect x="${x}" y="${y - CH / 2}" width="${w}" height="${CH}" rx="${CH / 2}"/><text x="${x + w / 2}" y="${y + 4}" text-anchor="middle">${esc(s)}</text></g>`;
}

/** A small label. */
function label(x: number, y: number, s: string, cls = "em-t", anchor = "start"): string {
  return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${esc(s)}</text>`;
}

/** An arrow from (x1,y) to (x2,y), its head drawn, never a marker (ids would
 *  collide between cards). */
function arrowH(x1: number, x2: number, y: number, kind: Kind = ""): string {
  const c = kind ? ` ${kind}` : "";
  return `<path class="em-l${c}" d="M${x1} ${y}H${x2 - 1}"/><path class="em-h${c}" d="M${x2 - 5} ${y - 3.5}L${x2} ${y}L${x2 - 5} ${y + 3.5}"/>`;
}

/** Chips in a row with arrows between, centred on the plate. */
function row(y: number, items: Array<[string, Kind]>, gap = 18, x0?: number): string {
  const widths = items.map(([s]) => chipW(s));
  const total = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
  let x = x0 ?? Math.round((W - total) / 2);
  const out: string[] = [];
  items.forEach(([s, k], i) => {
    out.push(chip(x, y, s, k));
    x += widths[i] ?? 0;
    const next = items[i + 1];
    if (next) {
      out.push(arrowH(x + 3, x + gap - 3, y, next[1] === "ghost" ? "ghost" : ""));
      x += gap;
    }
  });
  return out.join("");
}

const svg = (body: string, title: string) =>
  `<svg class="em" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${body}</svg>`;

// ---- the emblems ------------------------------------------------------------

/** Better, so you stop: the symptom falls while the routine runs, the
 *  routine stops, and the symptom comes back. */
function selfExtinguishing(): string {
  const base = 150;
  return svg(
    [
      `<rect class="em-band" x="62" y="30" width="90" height="${base - 30}" rx="8"/>`,
      `<rect class="em-band faint" x="268" y="30" width="74" height="${base - 30}" rx="8"/>`,
      label(107, 46, "Routine works", "em-t hot", "middle"),
      `<path class="em-base" d="M20 ${base}H340"/>`,
      label(20, 22, "Symptom", "em-k"),
      `<path class="em-curve" d="M22 58C42 58 56 58 70 70S118 136 152 138"/>`,
      `<path class="em-curve bad" d="M152 138C190 138 214 58 256 58"/>`,
      `<path class="em-curve faint" d="M256 58C272 58 280 62 294 78S326 124 340 128"/>`,
      `<path class="em-l bad dash" d="M152 30V${base}"/>`,
      label(160, 46, "Routine stops", "em-t bad"),
      `<circle class="em-dot" cx="152" cy="138" r="4.5"/>`,
      `<path class="em-l" d="M152 ${base + 4}V${base + 12}"/>`,
      chip(Math.round(152 - chipW("Read as cured") / 2), base + 28, "Read as cured", "ghost"),
    ].join(""),
    "The symptom falls while the routine works, the routine stops, and the symptom returns.",
  );
}

/** Confidence without reasons: the conclusion and the confidence cross to
 *  the receiver; the reasons stay with the sender. */
function certaintyHandoff(): string {
  const panel = (x: number, name: string) =>
    `<rect class="em-p" x="${x}" y="22" width="140" height="160" rx="14"/>${label(x + 16, 44, name, "em-k")}`;
  const centred = (px: number, y: number, s: string, k: Kind = "") =>
    chip(Math.round(px + (140 - chipW(s)) / 2), y, s, k);
  return svg(
    [
      panel(14, "Sender"),
      panel(206, "Receiver"),
      centred(14, 78, "conclusion"),
      centred(14, 114, "confidence"),
      centred(14, 150, "reasons", "bad"),
      centred(206, 78, "conclusion"),
      centred(206, 114, "confidence"),
      centred(206, 150, "reasons", "ghost"),
      arrowH(158, 202, 78, "hot"),
      arrowH(158, 202, 114, "hot"),
    ].join(""),
    "The conclusion and the confidence pass from sender to receiver; the reasons stay behind.",
  );
}

/** Borrowed heat: when the answer arrives before a guess, there is nothing to
 *  correct; a guess first gives the answer something to correct. */
function cognitiveEctothermy(): string {
  return svg(
    [
      label(20, 42, "Answer before guess", "em-k"),
      row(
        70,
        [
          ["question", ""],
          ["answer", ""],
          ["nothing to correct", "ghost"],
        ],
        18,
        20,
      ),
      label(20, 122, "Guess first", "em-k"),
      row(
        150,
        [
          ["guess", "hot"],
          ["answer", ""],
          ["correction", ""],
          ["learning", "hot"],
        ],
        16,
        20,
      ),
    ].join(""),
    "Answer before guess: nothing to correct. Guess first: the answer brings a correction, and learning.",
  );
}

/** Unseen reliance: it arrives, becomes ground, and is seen only when it is
 *  removed. */
function groundBlindness(): string {
  const fw = 104;
  const xs = [14, 128, 242];
  const names = ["It arrives", "It becomes ground", "Removed"];
  const out: string[] = [];
  xs.forEach((x, n) => {
    out.push(`<rect class="em-p" x="${x}" y="22" width="${fw}" height="128" rx="14"/>`);
    out.push(label(x + fw / 2, 172, names[n] ?? "", "em-t", "middle"));
    // The ground: the other things in steady use around it.
    for (const [dx, dy] of [
      [16, 36],
      [74, 36],
      [16, 112],
      [74, 112],
      [45, 36],
      [45, 112],
    ] as const)
      out.push(
        `<rect class="em-obj faint" x="${x + dx}" y="${dy}" width="14" height="14" rx="4"/>`,
      );
    const cx = x + fw / 2 - 20;
    if (n === 0) out.push(`<rect class="em-obj" x="${cx}" y="64" width="40" height="40" rx="10"/>`);
    if (n === 1)
      out.push(`<rect class="em-obj faint" x="${cx}" y="64" width="40" height="40" rx="10"/>`);
    if (n === 2) {
      out.push(`<rect class="em-gap" x="${cx}" y="64" width="40" height="40" rx="10"/>`);
      out.push(label(x + fw / 2, 190, "what it was doing", "em-t bad", "middle"));
    }
  });
  out.push(arrowH(119, 127, 84), arrowH(233, 241, 84));
  return svg(out.join(""), "It arrives, becomes ground, and is seen only when removed.");
}

/** A mechanism held as a chain of cue words; the link that will not come
 *  back is where understanding stops. */
function mechanismChain(): string {
  const words = ["hook", "hollow", "push", "settle", "pry"];
  const gap = 20;
  const widths = words.map((w) => chipW(w));
  const total = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  let x = Math.round((W - total) / 2);
  const y = 96;
  const out: string[] = [label(x, 44, "Zipper", "em-k")];
  let breakX = 0;
  words.forEach((w, i) => {
    out.push(chip(x, y, w, i === 3 ? "ghost" : ""));
    x += widths[i] ?? 0;
    if (i < words.length - 1) {
      if (i === 2) {
        breakX = x + gap / 2;
        out.push(
          `<path class="em-l bad" d="M${x + 2} ${y}h4M${x + gap - 6} ${y}h4"/><path class="em-x" d="M${breakX - 4} ${y - 4}l8 8M${breakX + 4} ${y - 4}l-8 8"/>`,
        );
      } else {
        out.push(`<path class="em-link" d="M${x} ${y}h${gap}"/>`);
      }
      x += gap;
    }
  });
  out.push(`<path class="em-l bad" d="M${breakX} ${y + 14}V${y + 40}"/>`);
  out.push(label(breakX, y + 58, "where understanding stops", "em-t bad", "middle"));
  return svg(
    out.join(""),
    "A zipper as a chain: hook, hollow, push, settle, pry; the link that will not come back is where understanding stops.",
  );
}

/** Mark each paragraph by its job; the core and the limits, in order, are the
 *  skeleton. */
function loadBearingCore(): string {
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
  const top = 34;
  const step = 18;
  const out: string[] = [label(20, 24, "Paragraphs", "em-k")];
  const kept: number[] = [];
  jobs.forEach(([job, w], i) => {
    const y = top + i * step;
    const k = job === "core" ? "core" : job === "limit" ? "limit" : "";
    out.push(label(92, y + 9, job, `em-t${k ? " hot" : ""}`, "end"));
    out.push(
      `<rect class="em-bar${k ? ` ${k}` : ""}" x="100" y="${y}" width="${Math.round(w * 0.86)}" height="11" rx="5.5"/>`,
    );
    if (k) kept.push(w);
  });
  out.push(arrowH(240, 268, top + 3.5 * step + 5, "hot"));
  out.push(label(278, 24, "Skeleton", "em-k"));
  const sy = top + 2 * step;
  kept.forEach((w, i) =>
    out.push(
      `<rect class="em-bar ${i === 2 ? "limit" : "core"}" x="278" y="${sy + i * step}" width="${Math.round(w * 0.42)}" height="11" rx="5.5"/>`,
    ),
  );
  return svg(
    out.join(""),
    "Each paragraph marked by its job; the core and the limits, in order, make the skeleton.",
  );
}

/** Habits rest on non-habits: the habit runs daily while the supply under it
 *  drops; when it runs out the chain breaks. */
function restockGap(): string {
  const days = 7;
  const x0 = 72;
  const dx = 42;
  const out: string[] = [label(20, 50, "Habit", "em-k"), label(20, 104, "Supply", "em-k")];
  const levels = [62, 52, 42, 32, 22, 12, 0];
  for (let i = 0; i < days; i++) {
    const x = x0 + i * dx;
    const broken = i >= 5;
    out.push(
      broken
        ? `<circle class="em-ring bad" cx="${x}" cy="46" r="7"/>`
        : `<circle class="em-dot ink" cx="${x}" cy="46" r="7"/>`,
    );
    if (i < days - 1) {
      const lc = i >= 4 ? "em-l bad dash" : "em-l";
      out.push(`<path class="${lc}" d="M${x + 10} 46H${x + dx - 10}"/>`);
    }
    const h = levels[i] ?? 0;
    if (h)
      out.push(
        `<rect class="em-bar${i >= 3 ? " low" : " core"}" x="${x - 12}" y="${164 - h}" width="24" height="${h}" rx="5"/>`,
      );
  }
  out.push(`<path class="em-base" d="M${x0 - 20} 164H${x0 + 6 * dx + 20}"/>`);
  out.push(`<path class="em-l hot dash" d="M${x0 - 20} 132H${x0 + 6 * dx + 20}"/>`);
  out.push(label(x0 + 6 * dx + 20, 124, "set level", "em-t hot", "end"));
  out.push(label(x0 + 6 * dx, 184, "Runs out", "em-t bad", "middle"));
  out.push(label(x0 + 5.5 * dx, 24, "Chain breaks", "em-t bad", "middle"));
  return svg(
    out.join(""),
    "The habit runs daily while the supply under it drops; when it runs out, the chain breaks.",
  );
}

const EMBLEMS: Record<string, { draw: () => string; words: string[] }> = {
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
    words: ["habit", "supply", "set level", "runs out", "chain breaks"],
  },
};

/** The emblem for a theory, or "" when it has none yet. */
export function emblem(slug: string): string {
  return EMBLEMS[slug]?.draw() ?? "";
}

/** The words an emblem shows, for the test that holds them to the theory. */
export function emblemWords(slug: string): string[] {
  return EMBLEMS[slug]?.words ?? [];
}

export const EMBLEM_SLUGS = Object.keys(EMBLEMS);
