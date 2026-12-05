// A piece's sequence on its own page (2026-12-05): /articles/<slug>/sequence,
// with a Markdown twin (.md) and the data the video tool reads (.json). The
// sequence is the piece's own front matter (`sequence`), checked at build:
// every line sourced, every number and quotation in the piece's text. The page
// is short on purpose: the lines, the sources they cite, and the piece.

import type { Article } from "../content/store";
import { esc, pageHead, shell } from "../layout";
import { inline } from "../md";
import { longDate } from "../theme";
import { seqRefs, seqWhen, sequenceHtml } from "./figure";

/** The numbered Sources of a piece, by number. */
export function sourcesOf(body: string): Map<number, string> {
  const block = (body.split(/^## Sources\s*$/m)[1] ?? "").split(/^## /m)[0] ?? "";
  const out = new Map<number, string>();
  for (const line of block.split("\n")) {
    const m = /^(\d+)\.\s+(.*)$/.exec(line.trim());
    if (m) out.set(Number(m[1]), m[2] ?? "");
  }
  return out;
}

/** The Sources numbers a sequence cites, in order of first use. */
function citedNumbers(a: Article): number[] {
  const seen: number[] = [];
  for (const s of a.sequence ?? [])
    for (const r of s.refs.split(","))
      if (/^\d+$/.test(r.trim()) && !seen.includes(Number(r.trim()))) seen.push(Number(r.trim()));
  return seen.sort((x, y) => x - y);
}

const kindWord = (a: Article) => (a.sequence_kind === "chain" ? "chain" : "timeline");

export function sequenceDescription(a: Article): string {
  const s = a.sequence ?? [];
  const first = s[0];
  const last = s[s.length - 1];
  const span =
    a.sequence_kind === "chain" || !first || !last ? "" : `, from ${first.when} to ${last.when}`;
  return `${a.sequence_title}: ${s.length} lines${span}, each with its source. From the ${a.form.toLowerCase()} "${a.title}".`;
}

export function renderSequence(a: Article, opts: { signedIn?: boolean } = {}): string {
  const sources = sourcesOf(a.body);
  const cited = citedNumbers(a)
    .map((n) => `<li value="${n}">${inline(sources.get(n) ?? "")}</li>`)
    .join("");
  const usesRecord = (a.sequence ?? []).some((s) => s.refs.includes("record"));
  const body = `${pageHead({
    title: a.sequence_title ?? a.title,
    label: kindWord(a) === "chain" ? "Chain" : "Timeline",
    dek: `From the ${a.form.toLowerCase()} “${a.title}”, ${longDate(a.date)}.`,
  })}<div class="col prose sq-page">${sequenceHtml(a, { standalone: true })}
<p class="sq-read"><a href="/articles/${esc(a.slug)}" class="btn">Read the ${esc(a.form.toLowerCase())}</a> <a href="/articles/${esc(a.slug)}/sequence.md" class="btn ghost sm">Markdown</a> <a href="/articles/${esc(a.slug)}/sequence.json" class="btn ghost sm">Data (JSON)</a></p>
${cited ? `<h2>Sources</h2><ol class="srcs">${cited}</ol>` : ""}${usesRecord ? "<p>Lines marked “the record” rest on the research documents the piece is based on.</p>" : ""}</div>`;
  return shell({
    title: `${a.sequence_title}: a ${kindWord(a)}`,
    description: sequenceDescription(a),
    path: `/articles/${a.slug}/sequence`,
    signedIn: opts.signedIn ?? false,
    body,
  });
}

export function sequenceTwin(a: Article): string {
  const sources = sourcesOf(a.body);
  const lines = (a.sequence ?? []).map((s, i) =>
    `- **${seqWhen(a, s, i)}.** ${s.what} ${seqRefs(s.refs)}`.trimEnd(),
  );
  const cited = citedNumbers(a).map((n) => `${n}. ${sources.get(n) ?? ""}`);
  return [
    "---",
    `title: ${JSON.stringify(a.sequence_title)}`,
    `kind: ${JSON.stringify(kindWord(a))}`,
    `from: ${JSON.stringify(`https://canopticon.com/articles/${a.slug}`)}`,
    `date: ${JSON.stringify(a.date)}`,
    'author: "Chris Telford"',
    "---",
    "",
    `# ${a.sequence_title}`,
    "",
    `From the ${a.form.toLowerCase()} [${a.title}](https://canopticon.com/articles/${a.slug}).`,
    "",
    ...lines,
    "",
    ...(cited.length ? ["## Sources", "", ...cited, ""] : []),
  ].join("\n");
}

/** The data a video or another site reads: the lines in order, each with the
 *  full text of the sources it cites. */
export function sequenceJson(a: Article): unknown {
  const sources = sourcesOf(a.body);
  return {
    title: a.sequence_title,
    kind: kindWord(a),
    url: `https://canopticon.com/articles/${a.slug}/sequence`,
    piece: {
      title: a.title,
      form: a.form,
      date: a.date,
      url: `https://canopticon.com/articles/${a.slug}`,
      words: a.glance_words,
    },
    author: "Chris Telford",
    license: "CC BY 4.0",
    lines: (a.sequence ?? []).map((s, i) => ({
      when: seqWhen(a, s, i),
      what: s.what,
      sources: s.refs
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean)
        .map((r) => (r === "record" ? "the record" : (sources.get(Number(r)) ?? r))),
    })),
  };
}
