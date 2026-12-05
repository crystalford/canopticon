import type { EvidenceRow, Figures, SequenceStep } from "../content/store";
import { esc } from "../layout";
import { inline } from "../md";
import { cycleSvg } from "./theory";

/** A bar chart drawn in HTML and CSS (no script, sharp at any width): one row
 *  per "Label|value", bars scaled to the largest, the value written beside
 *  each, and where the numbers come from under it. Every value is already in
 *  the piece's own text (the build checks), so the chart only shows what the
 *  piece says. */
export function chartHtml(f: Figures): string {
  const rows = (f.chart ?? [])
    .map((b) => {
      const [label = "", value = ""] = b.split("|").map((x) => x.trim());
      return { label, value, n: Number(value) };
    })
    .filter((r) => r.label && Number.isFinite(r.n));
  if (rows.length < 2) return "";
  const max = Math.max(...rows.map((r) => Math.abs(r.n))) || 1;
  // Thousands get separators, as the prose writes them ("28,900", not "28900").
  const grouped = (v: string) =>
    v.replace(/^(-?)(\d{4,})(?=\.|$)/, (_, s, d) => s + d.replace(/\B(?=(\d{3})+$)/g, ","));
  const show = (v: string) => `${f.chart_prefix ?? ""}${grouped(v)}${f.chart_unit ?? ""}`;
  return `<figure class="chart" aria-label="${esc(f.chart_title ?? "Chart")}">
  <figcaption class="ch-t">${esc(f.chart_title ?? "")}</figcaption>
  <ol class="ch-bars">${rows
    .map(
      (r) =>
        `<li><span class="ch-l">${esc(r.label)}</span><span class="ch-b"><span class="ch-fill" style="width:${Math.max(1, Math.round((Math.abs(r.n) / max) * 100))}%"></span></span><span class="ch-v">${esc(show(r.value))}</span></li>`,
    )
    .join("")}</ol>
  ${f.chart_note ? `<p class="ch-n">${inline(f.chart_note)}</p>` : ""}
  ${f.chart_source ? `<p class="ch-src">Source: ${inline(f.chart_source)}</p>` : ""}
</figure>`;
}

/** Text of a heading, without tags or its leading number. */
function headText(h: string): string {
  return h
    .replace(/<[^>]*>/g, "")
    .replace(/^\s*\d+[.)]?\s*/, "")
    .trim()
    .toLowerCase();
}

/** Put a figure after the first paragraph under the section whose heading
 *  starts with `after`; with no match, under the first section. */
export function placeAfter(html: string, after: string | undefined, figure: string): string {
  if (!figure) return html;
  const heads = [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)];
  const want = (after ?? "").trim().toLowerCase();
  const head = (want && heads.find((m) => headText(m[1] ?? "").startsWith(want))) || heads[0];
  if (!head || head.index === undefined) return html + figure;
  const p = html.indexOf("</p>", head.index);
  if (p < 0) return html + figure;
  return html.slice(0, p + 4) + figure + html.slice(p + 4);
}

/** A sequence's refs as the reader sees them: "[1, 2]", "the record". */
export function seqRefs(refs: string): string {
  const r = refs
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const nums = r.filter((x) => /^\d+$/.test(x));
  const parts = [
    nums.length ? `[${nums.join(", ")}]` : "",
    r.includes("record") ? "(the record)" : "",
  ];
  return parts.filter(Boolean).join(" ");
}

/** The label a line carries: its date, or its place in a chain. */
export function seqWhen(f: Figures, s: SequenceStep, i: number): string {
  return f.sequence_kind === "chain" ? s.when || String(i + 1) : s.when;
}

/** A sequence (2026-12-05): the story as an ordered list of sourced facts,
 *  one line each, set as a rail of dates (a timeline) or numbered steps (a
 *  chain). On the piece it links to its own page; on its own page it does not. */
export function sequenceHtml(
  f: Figures,
  opts: { slug?: string | undefined; standalone?: boolean } = {},
): string {
  const steps = f.sequence ?? [];
  if (!steps.length) return "";
  const chain = f.sequence_kind === "chain";
  const rows = steps
    .map(
      (s, i) =>
        `<li><span class="sq-w">${esc(seqWhen(f, s, i))}</span><p class="sq-x">${inline(s.what)} <span class="sq-r">${esc(seqRefs(s.refs))}</span></p></li>`,
    )
    .join("");
  const own =
    opts.slug && !opts.standalone
      ? `<p class="sq-a"><a href="/articles/${esc(opts.slug)}/sequence" class="ulink">This ${chain ? "chain" : "timeline"} on its own page</a></p>`
      : "";
  return `<figure class="seq${chain ? " chain" : ""}" id="sequence" aria-label="${esc(f.sequence_title ?? "Sequence")}">
  ${opts.standalone ? "" : `<figcaption class="sq-t">${esc(f.sequence_title ?? "")}</figcaption>`}
  <ol class="sq-l">${rows}</ol>${own}
</figure>`;
}

/** The same, for a Markdown twin. */
export function sequenceMarkdown(f: Figures): string[] {
  const steps = f.sequence ?? [];
  if (!steps.length) return [];
  return [
    `## ${f.sequence_title ?? "Sequence"}`,
    "",
    ...steps.map((s, i) => `- **${seqWhen(f, s, i)}.** ${s.what} ${seqRefs(s.refs)}`.trimEnd()),
    "",
  ];
}

/** An essay's or paper's figures, placed in its body: the sequence at the top
 *  (or under the section it names), then the loop, then the chart, then what
 *  it is good for. */
export function withFigures(html: string, f: Figures): string {
  let out = html;
  if (f.sequence?.length) {
    const seq = sequenceHtml(f, { slug: (f as { slug?: string }).slug });
    const want = (f.sequence_after ?? "top").trim().toLowerCase();
    const first = out.search(/<h2\b/);
    out =
      want === "top"
        ? first >= 0
          ? out.slice(0, first) + seq + out.slice(first)
          : seq + out
        : placeAfter(out, f.sequence_after, seq);
  }
  if (f.cycle?.length)
    out = placeAfter(out, f.cycle_after, cycleSvg(f.cycle, f.cycle_exit, f.cycle_cut));
  if (f.chart?.length) out = placeAfter(out, f.chart_after, chartHtml(f));
  if (f.evidence?.length) out = placeAfter(out, f.evidence_after, evidenceHtml(f));
  return out;
}

/** The verdicts in the order a reader wants them: what works first. */
export const VERDICT_LABEL: Record<EvidenceRow["verdict"], string> = {
  helps: "Helps",
  might: "Might help",
  none: "No effect found",
  harm: "Harm found",
  unknown: "Not properly tested",
};

/** GRADE's four levels, as dots out of four and in its own plain meaning. */
export const CERTAINTY_DOTS: Record<EvidenceRow["certainty"], number> = {
  high: 4,
  moderate: 3,
  low: 2,
  "very low": 1,
};
const CERTAINTY_MEANS: Record<EvidenceRow["certainty"], string> = {
  high: "more research is unlikely to change the answer",
  moderate: "more research may change it",
  low: "more research is likely to change it",
  "very low": "any answer is very uncertain",
};

/** What holds research back, in a fixed list so a page can count them. */
export const LIMIT_LABEL: Record<string, [string, string]> = {
  few: ["Few studies", "only one or two studies have tested it"],
  small: ["Small trials", "too few people to rule out chance"],
  "one group": ["One research group", "not yet repeated by independent teams"],
  unblinded: ["Not blinded", "people knew what they were taking"],
  disagree: ["Studies disagree", "results vary widely from study to study"],
  "maker-funded": ["Maker-funded", "paid for by the product's maker"],
  "different form": [
    "Different form",
    "tested as a drug, in formula or in a group unlike the people who take the supplement",
  ],
  "marker only": ["Marker only", "measured a blood marker, not how people fared"],
  "no placebo": ["No placebo", "compared with nothing, so expectation can explain the result"],
  "lab only": ["Lab only", "shown in cells or animals, not in people"],
  "stopped early": ["Stopped early", "ended before reaching its planned size"],
  observational: [
    "Not randomised",
    "compared places or people as they were, so other differences can explain the result",
  ],
  bias: ["Risk of bias", "most of the studies were judged at high risk of bias"],
};

function dots(c: EvidenceRow["certainty"]): string {
  const n = CERTAINTY_DOTS[c] ?? 0;
  return `<span class="ev-dots" aria-hidden="true">${[1, 2, 3, 4]
    .map((i) => `<i${i <= n ? ' class="on"' : ""}></i>`)
    .join("")}</span>`;
}

/** What it is good for: each outcome tested, grouped by verdict, with how
 *  sure anyone can be and what limits the research; then which limits hold
 *  the evidence back most often, counted over the rows; then the key. */
export function evidenceHtml(f: Figures): string {
  const rows = f.evidence ?? [];
  if (!rows.length) return "";
  const order = Object.keys(VERDICT_LABEL) as EvidenceRow["verdict"][];
  const groups = order
    .map((v) => ({ v, rows: rows.filter((r) => r.verdict === v) }))
    .filter((g) => g.rows.length);
  const row = (r: EvidenceRow) => {
    const c = r.certainty;
    const cert = `${c[0]?.toUpperCase()}${c.slice(1)}`;
    return `<li class="ev-r">
      <div class="ev-o"><span class="ev-b ev-b-${r.verdict}">${esc(VERDICT_LABEL[r.verdict])}</span><span class="ev-n">${inline(r.outcome)}</span><span class="ev-f">${inline(r.finding)}${
        r.refs
          ? ` <span class="ev-ref">${r.refs
              .split(",")
              .map((x) => x.trim())
              .filter((x) => x && x !== "record")
              .map((x) => `[${esc(x)}]`)
              .join(" ")}</span>`
          : ""
      }</span></div>
      <div class="ev-c" title="${esc(cert)} certainty: ${esc(CERTAINTY_MEANS[c] ?? "")}">${dots(c)}<span>${esc(cert)}<span class="ev-cw"> certainty</span></span></div>
      <div class="ev-s">${esc(r.studies)}${r.against ? `<span class="ev-vs">against ${esc(r.against)}</span>` : ""}</div>
      <div class="ev-l">${r.limits.map((l) => `<span class="ev-chip">${esc(LIMIT_LABEL[l]?.[0] ?? l)}</span>`).join("")}</div>
    </li>`;
  };
  const tally = new Map<string, number>();
  for (const r of rows) for (const l of r.limits) tally.set(l, (tally.get(l) ?? 0) + 1);
  const top = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  const most = top[0]?.[1] ?? 1;
  return `<section class="ev" aria-label="${esc(f.evidence_title ?? "What it is good for")}">
  <h3 class="ev-t">${esc(f.evidence_title ?? "What it is good for")}</h3>
  <p class="ev-d">Each use is rated twice: what trials in people found, and how sure anyone can be of it. Low certainty means more research could change the size of the effect; it is not a finding that it fails. Not properly tested means nobody has run the trial.</p>
  <div class="ev-head" aria-hidden="true"><span>Outcome</span><span>How sure</span><span>Studies</span><span>What limits it</span></div>
  ${groups
    .map(
      (g) => `<div class="ev-g ev-${g.v}">
    <p class="ev-v"><span class="ev-sw"></span>${esc(VERDICT_LABEL[g.v])}<span class="ev-k">${g.rows.length}</span></p>
    <ul class="ev-rows">${g.rows.map(row).join("")}</ul>
  </div>`,
    )
    .join("")}
  ${
    top.length
      ? `<div class="ev-why"><p class="ev-wt">What holds the evidence back</p><ol class="ev-wl">${top
          .map(
            ([l, n]) =>
              `<li><span class="ev-wn">${esc(LIMIT_LABEL[l]?.[0] ?? l)}</span><span class="ev-wb"><span style="width:${Math.round((n / most) * 100)}%"></span></span><span class="ev-wc">${n} of ${rows.length}</span><span class="ev-wm">${esc(LIMIT_LABEL[l]?.[1] ?? "")}</span></li>`,
          )
          .join("")}</ol></div>`
      : ""
  }
  <details class="ev-key"><summary>How to read this</summary>
    <p><b>Verdict</b> is what the trials in people found for that outcome. <b>How sure</b> uses the four levels reviewers grade evidence by: ${(
      Object.keys(CERTAINTY_MEANS) as EvidenceRow["certainty"][]
    )
      .map((c) => `${dots(c)} ${esc(c)}, ${esc(CERTAINTY_MEANS[c])}`)
      .join("; ")}.</p>
  </details>
</section>`;
}

/** The same, for the Markdown twin. */
export function evidenceMarkdown(f: Figures): string[] {
  const rows = f.evidence ?? [];
  if (!rows.length) return [];
  return [
    `## ${f.evidence_title ?? "What it is good for"}`,
    "",
    "| Outcome | Verdict | How sure | Studies | What limits it |",
    "|---|---|---|---|---|",
    ...rows.map(
      (r) =>
        `| ${r.outcome}: ${r.finding} | ${VERDICT_LABEL[r.verdict]} | ${r.certainty} | ${r.studies}${r.against ? `, against ${r.against}` : ""} | ${r.limits.map((l) => LIMIT_LABEL[l]?.[0] ?? l).join(", ")} |`,
    ),
    "",
  ];
}
