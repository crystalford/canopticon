// The machine face of the Black Box site: RSS, JSON Feed, per-topic feeds,
// llms.txt and llms-full.txt. docs/blackbox/BACKEND.md.
//
// Generated per request from the content store, so a feed can never disagree
// with the page it points at (standing rule 3), and regenerating "at publish
// time" is simply deploying. Items carry full content, not just the dek. Every
// feed names its WebSub hub, in the body and in a Link header.

import type { Article, Method, Paper, Proposal, Theory } from "./content/store";
import {
  allMethods,
  allPapers,
  allProposals,
  allTheories,
  fieldOf,
  fields,
  libraryItems,
  oldTopics,
  researchDoc,
} from "./content/store";
import { docTitle, listedArticles, topicOf } from "./data";
import type { FollowKind } from "./digest";
import { SITE_LINE, esc } from "./layout";
import { articleHtml, documentHtml } from "./md";
import { glanceMarkdown } from "./pages/glance";
import { lexiconMarkdown } from "./pages/lexicon";
import { methodMarkdown } from "./pages/methods";
import { allStories } from "./stories";
import { topicSlug } from "./theme";

export const SITE = "https://canopticon.com";
export const HUB = "https://pubsubhubbub.appspot.com/";
const DESCRIPTION = SITE_LINE;
/** Newest-first items per feed. Full content makes a feed heavy; a reader
 *  that wants everything has llms-full.txt and the Library. */
const MAX_ITEMS = 30;

export interface FeedItem {
  url: string;
  title: string;
  summary: string;
  html: string;
  date: string;
  topic: string;
  kind: string;
  /** Which kind a reader follows it under (site/digest.ts). */
  follow: FollowKind;
  /** Open tags (content/fields.json). */
  tags?: string[];
}

const tagsOf = (x: unknown): string[] =>
  Array.isArray((x as { tags?: unknown })?.tags) ? (x as { tags: string[] }).tags : [];

/** Relative links inside rendered content become absolute: a feed is read
 *  somewhere that is not canopticon.com. */
const absolute = (h: string) => h.replace(/(href|src)="\//g, `$1="${SITE}/`);

function articleItem(a: Article): FeedItem {
  return {
    url: `${SITE}/articles/${a.slug}`,
    title: a.headline || a.title,
    summary: a.dek,
    html: absolute(
      `${a.thesis ? `<p><strong>Thesis.</strong> ${esc(a.thesis)}</p>` : ""}${articleHtml(a.body, { docTitle }).html}`,
    ),
    date: a.date,
    topic: topicOf(a),
    kind: a.form,
    follow:
      a.news === true || a.news === "true" ? "news" : a.form === "Brief" ? "research" : "essay",
    tags: tagsOf(a),
  };
}

function paperItem(p: Paper): FeedItem {
  return {
    url: `${SITE}/papers/${p.slug}`,
    title: p.title,
    summary: p.dek ?? "",
    html: absolute(documentHtml(p.body).html),
    date: p.date,
    topic: topicOf(p),
    kind: "Paper",
    follow: "essay",
    tags: tagsOf(p),
  };
}

/** A theory as Markdown: the claim, the graded propositions with the studies
 *  each rests on, the body, and the references with what was read. */
export function theoryMarkdown(t: Theory): string {
  const glance = glanceMarkdown(t);
  return [
    ...glance,
    `**Claim.** ${t.claim}`,
    "",
    "## Propositions",
    "",
    "Strong = measured directly in at least two independent studies. Moderate = follows from established findings; not tested as stated. Proposed = put forward here; not yet tested.",
    "",
    ...t.propositions.map(
      (p, i) =>
        `${i + 1}. ${p.statement} (${p.grade})${p.basis ? ` \u2014 ${p.basis}` : ""}${
          p.refs.length ? ` References: ${p.refs.map((r) => `[${r}]`).join(" ")}.` : ""
        }`,
    ),
    "",
    t.body.trim(),
    "",
    "## References",
    "",
    ...t.references.map(
      (r, i) => `${i + 1}. ${r.text}${r.url ? ` ${r.url}` : ""} (read: ${r.read})`,
    ),
  ].join("\n");
}

function theoryItem(t: Theory): FeedItem {
  return {
    url: `${SITE}/theories/${t.slug}`,
    title: `${t.title} (theory)`,
    summary: t.claim,
    html: absolute(documentHtml(theoryMarkdown(t)).html),
    date: t.revised ?? t.date,
    topic: t.topic,
    kind: "Theory",
    follow: "theory",
    tags: tagsOf(t),
  };
}

function methodItem(m: Method, topic: string, tags: string[] = []): FeedItem {
  return {
    url: `${SITE}/methods/${m.slug}`,
    title: `${m.title} (method)`,
    summary: m.dek,
    html: absolute(documentHtml(methodMarkdown(m)).html),
    date: m.date,
    topic,
    kind: "Method",
    follow: "method",
    tags,
  };
}

function proposalItem(p: Proposal): FeedItem {
  return {
    url: `${SITE}/proposals/${p.slug}`,
    title: p.title,
    summary: p.dek,
    html: absolute(documentHtml(p.body).html),
    date: p.date,
    topic: p.topic,
    kind: "Proposal",
    follow: "proposal",
    tags: tagsOf(p),
  };
}

/** Every publishable item, newest first. Investigations stay on their shelf. */
export function feedItems(topics: string[] = [], kinds: string[] = [], tag = ""): FeedItem[] {
  const theoryTopic = new Map(allTheories().map((t) => [t.slug, t.topic]));
  const theoryTags = new Map(allTheories().map((t) => [t.slug, tagsOf(t)]));
  const items: FeedItem[] = [
    ...allTheories().map(theoryItem),
    ...listedArticles().map(articleItem),
    ...allPapers().map(paperItem),
    ...allMethods().map((m) =>
      methodItem(m, theoryTopic.get(m.theory) ?? "", theoryTags.get(m.theory) ?? []),
    ),
    ...allProposals().map(proposalItem),
  ];
  for (const r of libraryItems()) {
    if (r.kind !== "Research" || r.shelf === "investigation" || !r.doc) continue;
    const d = researchDoc(r.doc);
    if (!d) continue;
    items.push({
      url: `${SITE}/p/${d.id}`,
      title: r.title,
      summary: r.dek,
      html: "",
      date: r.date,
      topic: r.topic,
      kind: "Research",
      follow: "research",
      tags: tagsOf(r),
    });
  }
  const wanted = new Set(topics);
  const wantedKinds = new Set(kinds);
  const sorted = items
    .filter((i) => !wanted.size || wanted.has(i.topic))
    .filter((i) => !wantedKinds.size || wantedKinds.has(i.follow))
    .filter((i) => !tag || (i.tags ?? []).includes(tag))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  // Theories are few and are the site's core, so every one stays in the feed; the
  // newest of everything else fills the rest of the cap.
  const theories = sorted.filter((i) => i.kind === "Theory").length;
  const rest = sorted
    .filter((i) => i.kind !== "Theory")
    .slice(0, Math.max(0, MAX_ITEMS - theories));
  const list = sorted.filter((i) => i.kind === "Theory" || rest.includes(i));
  // Research bodies are rendered only for the items that made the cut.
  for (const i of list) {
    if (i.kind === "Research" && !i.html) {
      const d = researchDoc(i.url.slice(`${SITE}/p/`.length));
      i.html = d ? absolute(documentHtml(d.body).html) : "";
    }
  }
  return list;
}

/** Topic names from a "?t=a,b" list of slugs (or names). */
export function topicsFromParam(t: string | undefined): string[] {
  if (!t) return [];
  const bySlug = new Map(libraryItems().map((r) => [topicSlug(r.topic), r.topic]));
  // An old topic's slug (before the seven fields) reads as its field.
  for (const f of fields()) bySlug.set(topicSlug(f.name), f.name);
  for (const old of oldTopics()) bySlug.set(topicSlug(old), fieldOf(old));
  return t
    .split(",")
    .map((s) => bySlug.get(topicSlug(s.trim())))
    .filter((x): x is string => !!x);
}

const rfc822 = (iso: string) => new Date(`${iso}T15:00:00Z`).toUTCString();

export function rssFeed(items: FeedItem[], self: string, title = "Canopticon"): string {
  const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
<title>${esc(title)}</title>
<link>${SITE}/</link>
<description>${esc(DESCRIPTION)}</description>
<language>en-ca</language>
<atom:link rel="self" type="application/rss+xml" href="${esc(self)}"/>
<atom:link rel="hub" href="${HUB}"/>
${items[0] ? `<lastBuildDate>${rfc822(items[0].date)}</lastBuildDate>\n` : ""}${items
  .map(
    (i) => `<item>
<title>${esc(i.title)}</title>
<link>${esc(i.url)}</link>
<guid isPermaLink="true">${esc(i.url)}</guid>
<pubDate>${rfc822(i.date)}</pubDate>
<dc:creator>Chris Telford</dc:creator>
<category>${esc(i.topic)}</category>
<category>${esc(i.kind)}</category>
<description>${esc(i.summary)}</description>
<content:encoded>${cdata(i.html)}</content:encoded>
</item>`,
  )
  .join("\n")}
</channel>
</rss>
`;
}

export function jsonFeed(items: FeedItem[], self: string, title = "Canopticon"): string {
  return JSON.stringify({
    version: "https://jsonfeed.org/version/1.1",
    title,
    home_page_url: `${SITE}/`,
    feed_url: self,
    description: DESCRIPTION,
    language: "en-CA",
    authors: [{ name: "Chris Telford", url: `${SITE}/about` }],
    hubs: [{ type: "WebSub", url: HUB }],
    items: items.map((i) => ({
      id: i.url,
      url: i.url,
      title: i.title,
      summary: i.summary,
      content_html: i.html,
      date_published: `${i.date}T15:00:00Z`,
      tags: [i.topic, i.kind],
    })),
  });
}

/** WebSub discovery on the response itself, as well as in the body. */
export function feedHeaders(contentType: string, self: string): Record<string, string> {
  return {
    "content-type": contentType,
    "cache-control": "public, max-age=900",
    link: `<${HUB}>; rel="hub", <${self}>; rel="self"`,
  };
}

// ---- llms.txt ---------------------------------------------------------------

const oneLine = (s: string, n = 180) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

/** H1, a summary blockquote, the feeds, then one H2 per topic listing every
 *  public document with a one-line description (BACKEND.md). */
export function llmsTxt(): string {
  const rows = libraryItems().filter((r) => r.kind !== "Project");
  const byTopic = new Map<string, typeof rows>();
  for (const r of rows) {
    const t = r.shelf === "investigation" ? "Investigations" : r.topic || "Other";
    byTopic.set(t, [...(byTopic.get(t) ?? []), r]);
  }
  const order = [...byTopic].sort(
    (a, b) =>
      Number(a[0] === "Investigations") - Number(b[0] === "Investigations") ||
      b[1].length - a[1].length,
  );
  const out = [
    "# Canopticon",
    "",
    `> ${SITE_LINE}`,
    "",
    "> Its places: stories, what the site is following, each with its pieces and video together; ideas; videos; and the Library, which holds everything. Its kinds of work: theories, the author's ideas stated formally (claim, propositions graded by their evidence, primary references); essays, the arguments for them, short and long; research, the documents themselves kept whole, and briefs that answer one question from them; a lexicon of the terms coined here; methods, procedures built from the theories, each with an instruction for a language model and a downloadable Claude skill; proposals, ideas for how something could be done differently, argued from sources, some with a working demo; and probes, his ideas in progress: story ideas, scenes, characters, short probes, poems and notes on what he is building. Every quote in a brief, essay or theory links to the stored document it came from. Licensed CC BY 4.0.",
    "",
    `Places: ${SITE}/stories (as Markdown: ${SITE}/stories.md) · ${SITE}/ideas · ${SITE}/videos · ${SITE}/library. Sections: ${SITE}/theories · ${SITE}/essays · ${SITE}/research · ${SITE}/lexicon · ${SITE}/methods · ${SITE}/proposals · ${SITE}/probes · the McLuhan series at ${SITE}/papers · open questions at ${SITE}/questions · news at ${SITE}/news · story files (one record per running story: what each side said, the figures, the dates, the video) at ${SITE}/files · the Checked series (lists, promises, forecasts and figures set against what happened since) at ${SITE}/checked.`,
    "",
    `Feeds: ${SITE}/feed.xml (RSS), ${SITE}/feed.json (JSON Feed). Pieces are filed under seven subjects (${fields()
      .map((f) => f.name)
      .join(
        ", ",
      )}), each with a feed under ${SITE}/feeds/, and carry open tags, each with a page and feed under ${SITE}/tags. Every document has a Markdown twin: add .md to its address. Full text of every theory, essay, brief and paper: ${SITE}/llms-full.txt. Every coined term with its definition: ${SITE}/lexicon. Tables in essays and briefs download as CSV under each table (/articles/<slug>/table-<n>.csv). MCP server (search, read pages, run methods, find videos and who said what): ${SITE}/mcp`,
    "",
    `Videos: clips from the House of Commons, the Senate, the Prime Minister, the White House, the US Senate, the United Nations and other public recordings, each with who spoke, the words as captioned and its source, at ${SITE}/videos (as Markdown: ${SITE}/videos.md?q=<words>; each clip at ${SITE}/clips/<id>.md; feeds ${SITE}/videos/feed.xml and ${SITE}/videos/feed.json). Find who said something, in Hansard's Question Period since 2016 and in the recordings: ${SITE}/said (as Markdown: ${SITE}/said.md?q=<words>&who=<name>).`,
    "",
  ];
  out.push("## Stories", "");
  for (const v of allStories())
    out.push(`- [${v.story.title}](${SITE}/stories/${v.story.slug}): ${oneLine(v.story.dek)}`);
  out.push("");
  for (const [topic, list] of order) {
    out.push(`## ${topic}`, "");
    for (const r of list.sort((a, b) => b.date.localeCompare(a.date))) {
      out.push(
        `- [${r.title.replace(/[[\]]/g, "")}](${SITE}${r.route}): ${oneLine(r.dek || r.kind)}`,
      );
    }
    out.push("");
  }
  const proposals = allProposals();
  if (proposals.length) {
    out.push("## Proposals", "");
    for (const p of proposals)
      out.push(
        `- [${p.title.replace(/[[\]]/g, "")}](${SITE}/proposals/${p.slug}): ${oneLine(p.dek)}`,
      );
    out.push("");
  }
  return out.join("\n");
}

/** Every article and paper, whole, as Markdown — quotes kept as the essay
 *  contract writes them, so a machine can check each one against its source. */
export function llmsFullTxt(): string {
  const parts = [
    "# Canopticon — every theory, method, paper, essay and brief, in full",
    "",
    '> By Chris Telford. CC BY 4.0. In essays and briefs, text inside <q doc="…"> is a verbatim quotation from the research document at https://canopticon.com/p/<doc>; everything else is the author\'s own.',
    "",
  ];
  parts.push("---", "", lexiconMarkdown(), "");
  for (const m of allMethods())
    parts.push(
      "---",
      "",
      `# ${m.title} (method)`,
      "",
      `URL: ${SITE}/methods/${m.slug} · version ${m.version}, ${m.date} · skill: ${SITE}/methods/${m.slug}/SKILL.md`,
      "",
      methodMarkdown(m),
      "",
    );
  for (const p of allProposals())
    parts.push(
      "---",
      "",
      `# ${p.title} (proposal)`,
      "",
      `URL: ${SITE}/proposals/${p.slug} · ${p.revised ?? p.date} · ${p.topic}${p.demo ? ` · demo: ${SITE}/proposals/${p.slug}/demo` : ""}`,
      "",
      `> ${p.dek}`,
      "",
      p.body.trim(),
      "",
    );
  for (const t of allTheories()) {
    parts.push(
      "---",
      "",
      `# ${t.title} (theory)`,
      "",
      `URL: ${SITE}/theories/${t.slug} · version ${t.version ?? 1}, ${t.revised ?? t.date} · ${t.topic}${t.doi ? ` · DOI ${t.doi}` : ""}`,
      "",
      theoryMarkdown(t),
      "",
    );
  }
  for (const a of listedArticles()) {
    parts.push(
      "---",
      "",
      `# ${a.title}`,
      "",
      `URL: ${SITE}/articles/${a.slug} · ${a.date} · ${topicOf(a)}`,
      "",
      a.thesis ? `Thesis: ${a.thesis}\n` : "",
      a.body.trim(),
      "",
    );
  }
  for (const p of allPapers()) {
    parts.push("---", "", `URL: ${SITE}/papers/${p.slug} · ${p.date}`, "", p.body.trim(), "");
  }
  return parts.join("\n");
}
