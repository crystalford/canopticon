import type { Glance } from "../content/store";
import { esc } from "../layout";
import { inline } from "../md";

/** The short version, read before the long one: a few words, the formula
 *  (lines joined by " || ", arrows drawn), one sentence, and about thirty
 *  seconds to say aloud (folded). Theories, essays and papers all carry it. */
/** `figure`, when given, is the piece's drawing (a theory's emblem), set
 *  under its few words. */
export function glance(g: Glance, figure = ""): string {
  if (!g.glance_words && !g.glance_sentence) return "";
  const lines = String(g.glance_formula ?? "")
    .split("||")
    .map((l) => l.trim())
    .filter(Boolean);
  const formula = lines.length
    ? `<div class="gl-f" aria-label="As a formula">${lines
        .map(
          (l) =>
            `<p>${esc(l)
              .split("→")
              .map((part) => part.trim())
              .join('<span class="gl-arrow" aria-hidden="true">→</span>')}</p>`,
        )
        .join("")}</div>`
    : "";
  return `<section class="glance" aria-label="At a glance">
  <div class="gl-l">At a glance</div>
  ${g.glance_words ? `<p class="gl-w">${esc(g.glance_words)}</p>` : ""}
  ${figure ? `<div class="gl-fig">${figure}</div>` : ""}
  ${formula}
  ${g.glance_sentence ? `<p class="gl-s">${inline(g.glance_sentence)}</p>` : ""}
  ${g.glance_aloud ? `<details class="gl-a"><summary>Say it in thirty seconds</summary><p>${inline(g.glance_aloud)}</p></details>` : ""}
</section>`;
}

/** One formula line as chips joined by arrows; a part that ends in a
 *  question mark, or is the word "unknown", is drawn dashed. */
export function chips(line: string): string {
  const chip = (part: string) => {
    const open = /\?$/.test(part) || /^unknown$/i.test(part);
    return `<span class="sv-c${open ? " open" : ""}">${esc(part)}</span>`;
  };
  // Each arrow travels with the chip it points to, so a line never ends on
  // an arrow when it wraps.
  return line
    .split("→")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, i) =>
      i
        ? `<span class="sv-p"><span class="sv-ar" aria-hidden="true">→</span>${chip(part)}</span>`
        : chip(part),
    )
    .join("");
}

/** One formula line as a row of steps (2026-12-24): each part in its own
 *  box, an arrow between, the same width across the panel. A part that asks
 *  a question is drawn dashed, as a chip is. The parts are not numbered: a
 *  method's formula is shorter than its list of steps. */
export function flowSteps(line: string): string {
  const parts = line
    .split("→")
    .map((p) => p.trim())
    .filter(Boolean);
  // Up to five across; six or seven break into two even rows.
  const across = parts.length <= 5 ? parts.length : Math.ceil(parts.length / 2);
  return `<ol class="sv-flow" aria-label="As a formula" style="--c:${across}">${parts
    .map((p) => {
      const open = /\?$/.test(p) || /^unknown$/i.test(p);
      return `<li${open ? ' class="open"' : ""}>${esc(p)}</li>`;
    })
    .join("")}</ol>`;
}

/** The short version as the top of a reading page (2026-11-29): one panel,
 *  the piece in miniature. On the left its drawing, or its formula where it
 *  has none; on the right the few words, the sentence, and what folds away
 *  (thirty seconds aloud, the thesis in full). The same unit is the piece's
 *  card on an index. */
export function shortVersion(
  g: Glance,
  opts: {
    figure?: string;
    cover?: string;
    thesis?: string;
    help?: string;
    /** A graphic already stands above it (site/graphics.ts): words only. */
    alone?: boolean;
  } = {},
): string {
  if (!g.glance_words && !g.glance_sentence) return "";
  const lines = String(g.glance_formula ?? "")
    .split("||")
    .map((l) => l.trim())
    .filter(Boolean);
  const formula = lines.length
    ? `<ul class="sv-f" aria-label="As a formula">${lines.map((l) => `<li>${chips(l)}</li>`).join("")}</ul>`
    : "";
  // The piece's chart (its cover, covers.ts) stands on the left; the formula
  // then sits with the words on the right.
  const left = opts.alone
    ? ""
    : opts.cover
      ? `<div class="sv-fig sv-cover">${opts.cover}</div>`
      : opts.figure
        ? `<div class="sv-fig">${opts.figure}</div>`
        : formula
          ? `<div class="sv-fig sv-fig-f">${formula}</div>`
          : "";
  return `<section class="glance short" aria-label="The short version">
  ${left}
  <div class="sv-say">
  <p class="sv-l">The short version</p>
  ${g.glance_words ? `<p class="sv-w">${esc(g.glance_words)}</p>` : ""}
  ${opts.figure || opts.cover || opts.alone ? formula : ""}
  ${g.glance_sentence ? `<p class="gl-s">${inline(g.glance_sentence)}</p>` : ""}
  ${opts.help ? `<p class="sv-help"><b>What helps</b>${inline(opts.help)}</p>` : ""}
  ${g.glance_aloud ? `<details class="gl-a"><summary>Say it in thirty seconds</summary><p>${inline(g.glance_aloud)}</p></details>` : ""}
  ${opts.thesis ? `<details class="gl-a"><summary>The thesis in full</summary><p><strong>Thesis.</strong> ${inline(opts.thesis)}</p></details>` : ""}
  </div>
</section>`;
}

/** The same panel for pieces whose short version is made of other parts
 *  (2026-12-02): a method's formula with what it takes and gives, a term's
 *  plain handle and definition, an open question as it stands. The cover on
 *  the left, the words on the right; every string but `words` and `label`
 *  is HTML the caller has already escaped. */
export function briefPanel(o: {
  cover?: string;
  label: string;
  words?: string;
  /** Formula lines joined by " || ". */
  formula?: string;
  sentence?: string;
  rows?: Array<[string, string]>;
  foot?: string;
  /** The sentence is the whole panel (a definition, a question): set larger. */
  big?: boolean;
  /** No cover beside it (the page opens on a photograph): the panel takes
   *  the full width, its formula set as a row of steps and its rows side by
   *  side. */
  flow?: boolean;
}): string {
  const lines = String(o.formula ?? "")
    .split("||")
    .map((l) => l.trim())
    .filter(Boolean);
  const formula = !lines.length
    ? ""
    : o.flow
      ? lines.map(flowSteps).join("")
      : `<ul class="sv-f" aria-label="As a formula">${lines.map((l) => `<li>${chips(l)}</li>`).join("")}</ul>`;
  const rows = o.rows?.length
    ? `<dl class="sv-dl">${o.rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>`
    : "";
  return `<section class="glance short${o.flow ? " flow" : ""}" aria-label="${esc(o.label)}">
  ${o.cover ? `<div class="sv-fig sv-cover">${o.cover}</div>` : ""}
  <div class="sv-say">
  <p class="sv-l">${esc(o.label)}</p>
  ${o.words ? `<p class="sv-w">${esc(o.words)}</p>` : ""}
  ${formula}
  ${o.sentence ? `<p class="gl-s${o.big ? " big" : ""}">${o.sentence}</p>` : ""}
  ${rows}
  ${o.foot ? `<p class="sv-foot">${o.foot}</p>` : ""}
  </div>
</section>`;
}

/** The same short version as Markdown, for the .md twin and the feeds. */
export function glanceMarkdown(g: Glance): string[] {
  if (!g.glance_words && !g.glance_sentence) return [];
  return [
    "## At a glance",
    "",
    ...(g.glance_words ? [`**In a few words:** ${g.glance_words}`, ""] : []),
    ...(g.glance_formula
      ? [
          `**As a formula:** ${String(g.glance_formula)
            .split("||")
            .map((l) => l.trim())
            .join("; ")}`,
          "",
        ]
      : []),
    ...(g.glance_sentence ? [`**In one sentence:** ${g.glance_sentence}`, ""] : []),
    ...(g.glance_aloud ? [`**Said aloud:** ${g.glance_aloud}`, ""] : []),
  ];
}
