// /about (2026-12-01): what the site is for, how a piece is built (shown once
// with a real chain), what is here, who writes it, how to use and cite it.
// It replaced the hand-built page, whose longest section described the site's
// plumbing for machines; that now lives in llms.txt.

import { AUTHOR } from "../author";
import { allMethods, allTheories, fields } from "../content/store";
import { allTags, hubTopics } from "../data";
import { SITE_HEAD, SITE_LINE, SUPPORT_URL, esc, pageHead, shell } from "../layout";

export const CONTACT = "chris@canopticon.com";

/** The worked example: one chain from question to second run. */
const CHAIN: Array<[string, string, string, string]> = [
  [
    "Question",
    "Why would an MSG maker matter to AI chips?",
    "A video on Ajinomoto, whose insulating film sits inside chip substrates.",
    "",
  ],
  [
    "Theory",
    "The buried bottleneck",
    "When demand surges, the limit sits several layers down, where one or two makers supply it.",
    "/theories/the-buried-bottleneck",
  ],
  [
    "Brief",
    "AI data centres, descended",
    "Followed down its bill of materials, the build-out ends at inputs with one or a few makers.",
    "/articles/ai-data-centres-descended",
  ],
  [
    "Method",
    "Descend the bill of materials",
    "The same descent as steps, with an instruction to paste into an AI tool.",
    "/methods/descend-the-bill-of-materials",
  ],
  [
    "Second run",
    "Rearmament, descended",
    "The method run again on artillery shells and the layers beneath them.",
    "/articles/rearmament-descended",
  ],
];

const SECTIONS: Array<[string, string, string]> = [
  [
    "/stories",
    "Stories",
    "What is being followed, each story with its pieces and video in one place.",
  ],
  ["/theories", "Theories", "Named patterns, each with its claim, graded evidence and references."],
  ["/essays", "Essays", "The arguments, short and long, the McLuhan series among them."],
  [
    "/research",
    "Research",
    "Full research reports, and briefs that answer one question from them.",
  ],
  ["/videos", "Videos", "Clips from Parliament and other public recordings, with the words."],
  ["/methods", "Methods", "Procedures built from the theories, to run by hand or in an AI tool."],
  ["/lexicon", "Lexicon", "The words coined here, and the standard terms the pieces rely on."],
  ["/proposals", "Proposals", "Ideas for doing something differently, argued, some with a demo."],
  ["/probes", "Probes", "Work in progress: story ideas, scenes, poems and short probes."],
];

/** The chain as five steps, on About and the front page. */
export function chainHtml(): string {
  return `<div class="ab-chain">${CHAIN.map(
    ([role, title, line, href], i) =>
      `<${href ? `a href="${href}"` : "div"} class="ab-step"><span class="ab-r">${i + 1}. ${esc(role)}</span><span class="ab-st">${esc(title)}</span><span class="ab-sl">${esc(line)}</span></${href ? "a" : "div"}>`,
  ).join("")}</div>`;
}

export function renderAbout(opts: { signedIn?: boolean } = {}): string {
  const sections = SECTIONS.map(
    ([href, name, line]) =>
      `<a href="${href}" class="ab-sec"><span class="ab-sn">${esc(name)}</span><span class="ab-sl">${esc(line)}</span></a>`,
  ).join("");
  const fieldChips = hubTopics()
    .filter((t) => fields().some((f) => f.name === t.name))
    .map(
      (t) =>
        `<a href="/topics/${esc(t.slug)}" class="tagchip">${esc(t.name)} <span>${t.count}</span></a>`,
    )
    .join("");
  const theories = allTheories().length;
  const methods = allMethods().length;

  const body = `${pageHead({
    title: SITE_HEAD,
    label: "The site",
    dek: "Canopticon started in July 2026. Most writing ends at an argument. Each piece here leaves something behind: a pattern with a name, a claim set against the figures, or a method a reader can run. The subjects range widely; the way each piece is made stays the same.",
    after:
      '<div class="ph-a"><a href="/follow" class="btn sm primary">Follow by email</a><a href="/theories" class="btn sm">Start with the theories</a></div>',
  })}
<div class="ab-body">
<section id="how" class="ab-block"><h2 class="sec-h">How a piece is built</h2><p class="ab-p">A question leads to a research report. When the report shows a pattern, it becomes a theory: a name, a claim and propositions graded by their evidence. Briefs and essays apply it to something current, a method turns it into steps, and later pieces go back to check what happened. There are ${theories} theories so far and ${methods} methods. One chain, start to finish:</p>${chainHtml()}</section>
<section id="sections" class="ab-block"><h2 class="sec-h">What's here</h2><div class="ab-grid">${sections}</div><p class="ab-p" style="margin-top:18px">Every piece is filed under one of seven subjects and can carry any number of <a href="/tags" class="ulink">tags</a> (${allTags().length} so far), such as a place or a question that runs across several.</p><div class="tagchips">${fieldChips}</div></section>
<section id="m-author" class="ab-block ab-two"><div><h2 class="sec-h">Who writes it</h2><p class="ab-p">Chris Telford is an independent writer and developer in Ontario. Before Canopticon he built advertising technology and worked in film and live broadcasting. He builds the tools the site runs on.</p><p class="ab-p">Write to him at <a href="mailto:${CONTACT}" class="ulink">${CONTACT}</a>.</p></div><div class="card ab-card"><h3>About the site</h3><dl class="ab-dl"><dt>Started</dt><dd>July 2026</dd><dt>Written by</dt><dd>Chris Telford</dd><dt>Licence</dt><dd>CC BY 4.0</dd><dt>Privacy</dt><dd><a href="/privacy" class="ulink">What is collected</a></dd></dl></div></section>
<section id="use" class="ab-block"><h2 class="sec-h">Use it</h2><div class="ab-grid three">
<div class="ab-sec"><span class="ab-sn">Follow</span><span class="ab-sl">One email a week, filtered to the kinds and subjects you choose, or <a href="/feed.xml" class="ulink">RSS</a>. Each subject and tag has its own feed. <a href="/follow" class="ulink">Follow</a></span></div>
<div class="ab-sec"><span class="ab-sn">Connect an AI tool</span><span class="ab-sl">Add <code>canopticon.com/mcp</code> as a connector in Claude, ChatGPT or another tool that takes MCP connectors. It can then search the site, list what is new, read any page and fetch a method ready to run.</span></div>
<div class="ab-sec"><span class="ab-sn">Use the data</span><span class="ab-sl">Every table in an essay or brief downloads as CSV from the link under it. Add <code>.md</code> to any page's address for its text as Markdown; <a href="/llms.txt" class="ulink">llms.txt</a> lists everything.</span></div>
</div></section>
<section id="cite" class="ab-block ab-two"><div><h2 class="sec-h">How to cite</h2><p class="ab-p">Each theory, essay, brief and paper has a citation at its foot to copy. Theories are versioned, so cite the version you read. Everything is CC BY 4.0: reuse it, quote it or build on it, with credit to Chris Telford and a link to the page.</p></div><div class="card ab-card"><h3>Example</h3><p class="ab-cite">Telford, C. (2026). The buried bottleneck. Canopticon. canopticon.com/theories/the-buried-bottleneck</p></div></section>
${SUPPORT_URL ? `<section id="support" class="ab-block"><h2 class="sec-h">Support the work</h2><p class="ab-p">Canopticon is independent and free to read. If it is useful to you, <a href="${esc(SUPPORT_URL)}" class="ulink">you can buy Chris a coffee</a>.</p></section>` : ""}
</div>`;

  const ld = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    name: "About Canopticon",
    url: "https://canopticon.com/about",
    mainEntity: {
      ...AUTHOR,
      description:
        "Independent writer and developer. Author of Canopticon, an independent research publication.",
      knowsAbout: [
        "Marshall McLuhan",
        "Media theory",
        "Health evidence",
        "Learning",
        "Canadian economy",
        "Generative AI",
      ],
    },
  };
  return shell({
    title: "About",
    description: SITE_LINE,
    path: "/about",
    mainClass: "ab-page",
    signedIn: opts.signedIn ?? false,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body,
  });
}
