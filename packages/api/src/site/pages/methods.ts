// /methods — procedures you can run (2026-11-28). A method is a theory's
// protocol made into a tool: steps a person can follow, the exact instruction
// for a language model, a worked example on a piece from this site, and where
// it fails. Each also downloads as a Claude skill (SKILL.md), so it can be
// installed and run on any piece of writing. Results shown here were run by
// the author and stored; nothing on these pages calls a model.

import { AUTHOR } from "../author";
import type { Method } from "../content/store";
import { allMethods, theory } from "../content/store";
import { esc, shell } from "../layout";
import { articleHtml, inline } from "../md";
import { photoFor } from "../photos";
import { longDate, topicSlug } from "../theme";
import { followLinks, trailTo } from "../types";
import { argToc, citeBlock, sectionAnswers } from "./article";
import { coverFor } from "./covers";
import { briefPanel } from "./glance";
import { byline, kindLine, pieceHead } from "./head";
import { type ListQuery, renderListing } from "./listing";
import { readNext } from "./read-next";

const SITE = "https://canopticon.com";
export const METHODS_URL = `${SITE}/methods`;

/** The body without the instruction's own section: the page shows the
 *  instruction in its own panel, with a copy button and the skill link. */
function bodyWithoutInstruction(m: Method): string {
  return m.body.replace(/^## The instruction\s*$[\s\S]*?(?=^## )/m, "");
}

/** A skill name Claude accepts: lowercase words joined by hyphens. */
export const skillName = (m: Method) => m.slug.replace(/[^a-z0-9-]/g, "").slice(0, 64);

function theoryLink(m: Method): string {
  const t = theory(m.theory);
  return t ? `<a href="/theories/${esc(t.slug)}" class="ulink">${esc(t.title)}</a>` : "";
}

export function renderMethods(query: ListQuery = {}, opts: { signedIn?: boolean } = {}): string {
  const list = allMethods();
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": METHODS_URL,
    url: METHODS_URL,
    name: "Methods",
    description:
      "Procedures built from the theories and the research behind them, each as steps for a person and an instruction for a language model.",
    author: AUTHOR,
    hasPart: list.map((m) => ({
      "@type": "HowTo",
      name: m.title,
      url: `${METHODS_URL}/${m.slug}`,
    })),
  };
  return renderListing(
    {
      base: "/methods",
      title: "Methods",
      dek: 'Procedures you can run, each built from one of the theories and the research behind it. Every method gives the steps for a person, the exact instruction for a language model, a worked example and where it fails, and downloads as a skill for Claude. Why the section exists: <a href="/articles/research-becomes-a-procedure" class="ulink">Research gets used when it becomes a procedure</a>.',
      trail: trailTo({ section: "methods" }),
      follow: followLinks("method"),
      types: ["method"],
      facets: ["field"],
      layout: "bar",
      view: "cards",
      one: "method",
      many: "methods",
      shell: {
        title: "Methods",
        description:
          "Procedures built from the theories and the research behind them: steps for a person, an instruction for a language model, a worked example, and where each fails.",
        path: "/methods",
        nav: "methods",
        head: `<link rel="alternate" type="text/markdown" href="/methods.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
      },
    },
    query,
    opts,
  );
}

export function renderMethod(m: Method, opts: { signedIn?: boolean } = {}): string {
  const body = articleHtml(bodyWithoutInstruction(m), { docTitle: () => null });
  const url = `${METHODS_URL}/${m.slug}`;
  const t = theory(m.theory);
  const cite = `Telford, C. (${m.date.slice(0, 4)}). ${m.title} (version ${m.version}). Canopticon. canopticon.com/methods/${m.slug}`;
  const route = `/methods/${m.slug}`;
  // The reading page's top (2026-12-02): what it is in words, the byline,
  // and the method in brief as one panel beside its cover.
  const top = [
    pieceHead(route, {
      kline: kindLine(
        "Method",
        t ? { href: `/topics/${topicSlug(t.topic)}`, name: t.topic } : undefined,
      ),
      title: m.title,
      long: m.title.length > 70,
      dek: `<p class="dek">${esc(m.dek)}</p>`,
      byline: byline([
        `<time datetime="${esc(m.date)}">${esc(longDate(m.date))}</time>`,
        `${m.steps.length} steps`,
        `version ${m.version}`,
      ]),
    }),
    briefPanel({
      // The drawn cover stands in only for a method with no photograph.
      ...(photoFor(route)
        ? { flow: true }
        : {
            cover: coverFor(
              { route, kind: "Method", title: m.title, topic: t?.topic },
              `sv-${m.slug}`,
            ),
          }),
      label: "The method in brief",
      formula: m.glance_formula,
      rows: [
        ["Use it", inline(m.use_when)],
        ["Takes", inline(m.input)],
        ["Gives", inline(m.output)],
      ],
    }),
  ].join("");
  const instruction = `<section class="mth-inst" id="the-instruction" aria-labelledby="mth-inst-h"><div class="mth-inst-h"><h2 id="mth-inst-h">The instruction</h2><span class="mth-inst-a"><button type="button" class="btn sm" data-copy-target="mth-inst-t">Copy</button><a class="btn sm primary" href="/methods/${esc(m.slug)}/SKILL.md" download="SKILL.md">Download as a skill</a></span></div><p class="mth-inst-p">Paste it, followed by the piece, into a conversation with a language model. As a skill, save the file in a folder named <code>${esc(skillName(m))}</code> in your Claude skills.</p><pre class="mth-inst-t" id="mth-inst-t">${esc(m.instruction)}</pre></section>`;
  // The instruction panel sits where its section was: after Steps.
  const at = body.html.search(/<h2[^>]*>(?:<span[^>]*>\d+<\/span>)?Worked example<\/h2>/);
  const html =
    at >= 0 ? body.html.slice(0, at) + instruction + body.html.slice(at) : body.html + instruction;
  const sources = `<section class="panel cols" aria-label="Sources and citation">${
    t
      ? `<div><h3>The theory behind it</h3><div class="src-list"><a class="src-pill" href="/theories/${esc(t.slug)}">${esc(t.title)}</a></div></div>`
      : ""
  }<div><h3>Plain text</h3><div class="src-list"><a class="src-pill" href="/methods/${esc(m.slug)}.md">This method as Markdown</a><a class="src-pill" href="/methods/${esc(m.slug)}/SKILL.md">As a Claude skill</a></div></div>${citeBlock(cite)}</section>`;
  const heads = body.heads.flatMap((h) =>
    h.text === "Worked example"
      ? [{ n: "", text: "The instruction", href: "#the-instruction" }, h]
      : [h],
  );
  const col = `<article class="col prose theory">${html}${sources}</article>`;
  const answers = sectionAnswers(m.body);
  const facts = `<dl class="pfacts"><div><dt>Steps</dt><dd>${m.steps.length}</dd></div><div><dt>Version</dt><dd>${m.version}</dd></div>${
    t ? `<div><dt>From the theory</dt><dd>${theoryLink(m)}</dd></div>` : ""
  }</dl><div class="pfacts-a"><a class="btn sm" href="${esc(route)}.md">Markdown</a><a class="btn sm" href="${esc(route)}/SKILL.md" download="SKILL.md">As a skill</a></div>`;
  const rail = `<aside class="rail">${facts}${argToc(
    heads,
    heads.map((h) => answers.get(h.text)),
    "In this method",
  )}</aside>`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    "@id": url,
    name: m.title,
    description: m.dek,
    url,
    datePublished: m.date,
    version: String(m.version),
    author: AUTHOR,
    license: "https://creativecommons.org/licenses/by/4.0/",
    ...(t ? { isBasedOn: `${SITE}/theories/${t.slug}` } : {}),
    step: m.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, text: s })),
  };
  return shell({
    title: `${m.title}: a method`,
    description: m.dek,
    path: `/methods/${m.slug}`,
    nav: "methods",
    progress: true,
    ogType: "article",
    mainClass: "long",
    signedIn: opts.signedIn ?? false,
    head: `<link rel="alternate" type="text/markdown" href="/methods/${esc(m.slug)}.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `<div class="rpage">${top}<div class="rr">${col}${rail}</div>${readNext(route)}</div>`,
  });
}

/** The method as Markdown: the .md twin, the feeds and llms-full.txt. */
export function methodMarkdown(m: Method): string {
  const t = theory(m.theory);
  return [
    `# ${m.title}`,
    "",
    `> ${m.dek}`,
    "",
    `- **In short:** ${m.glance_formula.replace(/\s*\|\|\s*/g, "; ")}`,
    `- **Use it:** ${m.use_when}`,
    `- **Takes:** ${m.input}`,
    `- **Gives:** ${m.output}`,
    ...(t ? [`- **From the theory:** [${t.title}](${SITE}/theories/${t.slug})`] : []),
    `- **Version:** ${m.version}`,
    `- **As a Claude skill:** ${SITE}/methods/${m.slug}/SKILL.md`,
    "",
    m.body.trim(),
    "",
  ].join("\n");
}

/** Every method, for /methods.md. */
export function methodsMarkdown(): string {
  return [
    "# Methods",
    "",
    "> Procedures built from the theories on canopticon.com and the research behind them, by Chris Telford. Each gives steps for a person, the exact instruction for a language model, a worked example and where it fails, and downloads as a Claude skill. CC BY 4.0.",
    "",
    ...allMethods().flatMap((m) => [
      `## [${m.title}](${SITE}/methods/${m.slug})`,
      "",
      m.dek,
      "",
      `Use it: ${m.use_when}`,
      "",
    ]),
  ].join("\n");
}

/** The method as a Claude skill: name and description in front matter (the
 *  description says when to use it), then the instruction, the steps behind
 *  it and where it fails, with its address so it can be checked. */
export function methodSkill(m: Method): string {
  const fails = /^## Where it fails\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(m.body)?.[1]?.trim();
  const description = `${m.title}. ${m.use_when}`.replace(/\s+/g, " ").slice(0, 1000);
  return [
    "---",
    `name: ${skillName(m)}`,
    `description: ${JSON.stringify(description)}`,
    "---",
    "",
    `# ${m.title}`,
    "",
    m.dek,
    "",
    `Method version ${m.version}, from canopticon.com/methods/${m.slug} (Chris Telford, CC BY 4.0). The research behind it: canopticon.com/theories/${m.theory}.`,
    "",
    `**Takes:** ${m.input}`,
    "",
    `**Gives:** ${m.output}`,
    "",
    "## What to do",
    "",
    m.instruction,
    "",
    ...(fails ? ["## Where it fails", "", fails, ""] : []),
  ].join("\n");
}
