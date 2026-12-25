// Story files (2026-12-09, the author's idea: "a file or record on, for
// example the Stellantis thing, which has all of that in that container … it
// sort of makes a 'project' out of it which grows and accumulates"). One page
// per running story: where it stands, what comes next, where two statements
// do not fit together (only once the author has approved each), who said
// what, the figures, the dates, the video from the House and the Senate, the
// pieces, and what is still not known. Everything on it is in
// content/files/<slug>.md, checked at build; the clips come from the clip
// cache by story name.

import { dayWords } from "../../clips/data";
import { type ClipCard, clipCardHtml, clipsOfStory } from "../../clips/shelf";
import { AUTHOR } from "../author";
import type { FileFigure, FileStatement, StoryFile } from "../content/store";
import { allFiles } from "../content/store";
import { libraryRowForRoute } from "../data";
import { esc, pageHead, shell } from "../layout";
import { inline } from "../md";
import { longDate, topicSlug } from "../theme";
import { type Entry, entryGrid, entryOfItem } from "./entry";
import { byline, kindLine } from "./head";

const SITE = "https://canopticon.com";
const DESCRIPTION =
  "Story files by Chris Telford: one record per running story, with what each side has said, the figures, the dates, the video from Parliament and the pieces that look into it.";

const paras = (s: string) =>
  s
    .trim()
    .split(/\n\s*\n/)
    .map((p) => `<p>${inline(p.trim())}</p>`)
    .join("");

/** The contradictions a reader may see: the shown ones, and for the signed-in
 *  author the ones still to check. */
export function visibleContradictions(f: StoryFile, signedIn: boolean) {
  return f.contradictions.filter((c) => c.status === "shown" || (signedIn && c.status === "check"));
}

function clipWhere(id: string, clips: ClipCard[]): string {
  const c = clips.find((x) => x.id === id);
  const where = c ? c.where.charAt(0).toUpperCase() + c.where.slice(1) : "";
  return c ? `${where}, ${dayWords(c.day)}` : "A clip from Parliament";
}

function sourceLine(
  s: { sources: string[]; piece?: string; pieceTitle?: string; clip?: string },
  clips: ClipCard[],
) {
  if (s.clip)
    return `<a href="/clips/${esc(s.clip)}" class="ulink">${esc(clipWhere(s.clip, clips))}</a>, the House's closed captions.`;
  const src = s.sources.map(sourceLink).join("; ");
  const piece = s.piece
    ? ` <span class="sfs-in">Quoted in <a href="/articles/${esc(s.piece)}" class="ulink">${esc(s.pieceTitle ?? s.piece)}</a>${/[?!.]$/.test(s.pieceTitle ?? "") ? "" : "."}</span>`
    : "";
  return `${src}${piece}`;
}

/** A Sources line as a link: its words, linked to the address it ends with. */
function sourceLink(line: string): string {
  const m = /^(.*?)\s*(https?:\/\/\S+)\s*$/.exec(line);
  if (!m) return esc(line);
  const words = (m[1] ?? "").replace(/\.\s*$/, "");
  return `<a href="${esc(m[2] ?? "")}" rel="noopener">${esc(words)}</a>`;
}

function quote(s: FileStatement): string {
  return `${s.about ? `<span class="sfs-ab">${esc(s.about)}</span> ` : ""}“${esc(s.said)}”`;
}

function statementHtml(s: FileStatement, clips: ClipCard[]): string {
  return `<li class="sfs" id="s-${esc(s.id)}"><p class="sfs-q">${quote(s)}</p><p class="sfs-m">${s.role ? `${esc(s.role)}, ` : ""}${esc(s.when)}</p><p class="sfs-src">${sourceLine(s, clips)}</p></li>`;
}

function sideHtml(f: StoryFile, id: string, clips: ClipCard[]): string {
  const s = f.statements.find((x) => x.id === id);
  if (s)
    return `<div class="sfc-side"><p class="sfs-q">${quote(s)}</p><p class="sfs-m"><b>${esc(s.who)}</b>, ${esc(s.when)}</p><p class="sfs-src">${sourceLine(s, clips)}</p></div>`;
  const g = f.figures.find((x) => x.id === id) as FileFigure;
  return `<div class="sfc-side"><p class="sfc-num">${esc(g.figure)}</p><p class="sfs-m">${esc(g.what)}</p><p class="sfs-src">${sourceLine(g, clips)}</p></div>`;
}

/** The people and bodies quoted, in the order they first appear. */
function bySpeaker(list: FileStatement[]): Array<[string, FileStatement[]]> {
  const m = new Map<string, FileStatement[]>();
  for (const s of list) m.set(s.who, [...(m.get(s.who) ?? []), s]);
  return [...m.entries()];
}

function piecesOf(f: StoryFile): Entry[] {
  return [...f.pieces.map((p) => `/articles/${p}`), ...f.research.map((d) => `/p/${d}`)].flatMap(
    (route) => {
      const row = libraryRowForRoute(route);
      return row ? [entryOfItem(row)] : [];
    },
  );
}

export function renderFile(
  f: StoryFile,
  opts: { signedIn?: boolean; clips?: ClipCard[] } = {},
): string {
  const signedIn = opts.signedIn ?? false;
  const clips = opts.clips ?? clipsOfStory(f.story);
  const route = `/files/${f.slug}`;
  const url = `${SITE}${route}`;
  const shown = visibleContradictions(f, signedIn);
  const toCheck = shown.some((c) => c.status === "check");
  const next = f.next_date
    ? `<section class="sf-next" aria-label="What happens next"><p class="sf-next-d">${esc(longDate(f.next_date))}</p><p>${inline(f.next_what ?? "")}</p></section>`
    : "";

  const sections: Array<[string, string, string]> = [];
  sections.push(["where", "Where it stands", paras(f.body)]);
  if (shown.length)
    sections.push([
      "dont-fit",
      "Where the statements don't fit",
      `${toCheck ? `<p class="sfc-note">Only you can see the ones marked “To check”. Each goes public when you mark it shown in the file.</p>` : ""}${shown
        .map(
          (c) =>
            `<div class="sfc" id="c-${esc(c.id)}"><h3>${esc(c.title)}${c.status === "check" ? ' <span class="sfc-st">To check</span>' : ""}</h3><div class="sfc-pair">${sideHtml(f, c.a, clips)}${sideHtml(f, c.b, clips)}</div><p class="sfc-why">${inline(c.note)}</p></div>`,
        )
        .join("")}`,
    ]);
  if (clips.length)
    sections.push([
      "video",
      "Video",
      `<ul class="clip-grid">${clips.map((c) => clipCardHtml(c)).join("")}</ul>`,
    ]);
  sections.push([
    "said",
    "Who said what",
    bySpeaker(f.statements)
      .map(
        ([who, list]) =>
          `<h3>${esc(who)}</h3><ul class="sfs-list">${list.map((s) => statementHtml(s, clips)).join("")}</ul>`,
      )
      .join(""),
  ]);
  if (f.figures.length)
    sections.push([
      "figures",
      "The figures",
      `<table class="tbl sf-fig"><thead><tr><th>Figure</th><th>What it is</th><th>Source</th></tr></thead><tbody>${f.figures
        .map(
          (g) =>
            `<tr id="f-${esc(g.id)}"><td class="num">${esc(g.figure)}</td><td>${esc(g.what)}</td><td class="sf-src">${sourceLine(g, clips)}</td></tr>`,
        )
        .join("")}</tbody></table>`,
    ]);
  if (f.timeline.length)
    sections.push([
      "dates",
      "The dates",
      `<figure class="seq" aria-label="The dates"><ol class="sq-l">${f.timeline
        .map(
          (t) =>
            `<li><span class="sq-w">${esc(t.when)}</span><p class="sq-x">${inline(t.what)}${
              t.piece ? ` <a href="/articles/${esc(t.piece)}" class="sq-r">Source</a>` : ""
            }</p></li>`,
        )
        .join("")}</ol></figure>`,
    ]);
  const pieces = piecesOf(f);
  if (pieces.length) sections.push(["pieces", "The pieces in this file", entryGrid(pieces)]);
  if (f.open.length)
    sections.push([
      "open",
      "Not known yet",
      `<ul>${f.open.map((q) => `<li>${inline(q)}</li>`).join("")}</ul>`,
    ]);

  const col = `<div class="col prose sf-body">${sections
    .map(([id, h, b]) => `<section id="${id}"><h2>${esc(h)}</h2>${b}</section>`)
    .join("")}</div>`;
  const facts = [
    ["Opened", longDate(f.opened)],
    ["Updated", longDate(f.updated)],
    ...(f.next_date ? [["Next", longDate(f.next_date)]] : []),
    ["On the record", `${f.statements.length} statements, ${f.figures.length} figures`],
    ...(clips.length
      ? [["Video", `${clips.length} ${clips.length === 1 ? "clip" : "clips"}`]]
      : []),
    ["Pieces", String(pieces.length)],
  ]
    .map(([k, v]) => `<div class="pf-stack"><dt>${esc(k ?? "")}</dt><dd>${esc(v ?? "")}</dd></div>`)
    .join("");
  const toc = `<nav class="sf-toc" aria-label="In this file"><ul>${sections
    .map(([id, h]) => `<li><a href="#${id}">${esc(h)}</a></li>`)
    .join("")}</ul></nav>`;
  const rail = `<aside class="rail"><dl class="pfacts">${facts}</dl><div class="pfacts-a"><a class="btn sm" href="${esc(route)}.md">Markdown</a></div><div class="rail-sticky">${toc}</div></aside>`;

  const head = `<header class="rp-head">${kindLine(
    "File",
    { href: `/topics/${topicSlug(f.topic)}`, name: f.topic },
    "",
    [],
    [{ href: "/files", name: "Story files" }],
  )}<h1 class="h-display${f.title.length > 70 ? " long" : ""}">${esc(f.title)}</h1><p class="dek">${esc(f.dek)}</p>${byline(
    [
      `updated <time datetime="${esc(f.updated)}">${esc(longDate(f.updated))}</time>`,
      `${f.statements.length} statements`,
    ],
  )}</header>`;

  const ld = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "@id": url,
    name: f.title,
    headline: f.title,
    description: f.dek,
    genre: "Story file",
    url,
    datePublished: f.opened,
    dateModified: f.updated,
    author: AUTHOR,
    license: "https://creativecommons.org/licenses/by/4.0/",
    hasPart: f.pieces.map((p) => ({ "@type": "Article", url: `${SITE}/articles/${p}` })),
  };
  return shell({
    title: f.title,
    description: f.dek,
    path: route,
    nav: "stories",
    ogType: "article",
    mainClass: "long",
    signedIn,
    head: `<link rel="alternate" type="text/markdown" href="${esc(route)}.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `<div class="rpage sf-page">${head}${next}<div class="rr">${col}${rail}</div></div>`,
  });
}

export function renderFiles(opts: { signedIn?: boolean } = {}): string {
  const files = allFiles();
  const rows = files
    .map((f) => {
      const n = clipsOfStory(f.story).length;
      return `<li class="sf-row"><a href="/files/${esc(f.slug)}" class="sf-a"><span class="sf-t">${esc(f.title)}</span><span class="sf-d">${esc(f.dek)}</span><span class="sf-m">Updated ${esc(longDate(f.updated))}, ${f.statements.length} statements${n ? `, ${n} ${n === 1 ? "clip" : "clips"}` : ""}, ${f.pieces.length} pieces</span></a></li>`;
    })
    .join("");
  const body = `${pageHead({
    title: "Story files",
    trail: [["Stories", "/stories"], ["Story files"]],
    dek: "One file for each running story. It keeps what each side has said, the figures, the dates and the video from Parliament, with the pieces that look into it, and grows as the story goes on.",
  })}<div class="col"><ul class="sf-list">${rows}</ul></div>`;
  return shell({
    title: "Story files",
    description: DESCRIPTION,
    path: "/files",
    nav: "stories",
    signedIn: opts.signedIn ?? false,
    head: '<link rel="alternate" type="text/markdown" href="/files.md" />',
    body,
  });
}

/** A file as Markdown: the shown contradictions only, never the ones to check. */
export function fileMarkdown(f: StoryFile, clips: ClipCard[] = clipsOfStory(f.story)): string {
  const src = (s: { sources: string[]; clip?: string; piece?: string }) =>
    s.clip
      ? `${clipWhere(s.clip, clips)}, ${SITE}/clips/${s.clip}`
      : `${s.sources.join("; ")}${s.piece ? ` (quoted in ${SITE}/articles/${s.piece})` : ""}`;
  const q = (s: FileStatement) => `${s.about ? `${s.about} ` : ""}“${s.said}”`;
  const side = (id: string) => {
    const s = f.statements.find((x) => x.id === id);
    if (s) return `${s.who}, ${s.when}: ${q(s)}`;
    const g = f.figures.find((x) => x.id === id);
    return g ? `${g.figure}: ${g.what}` : id;
  };
  const shown = visibleContradictions(f, false);
  return [
    "---",
    `title: ${JSON.stringify(f.title)}`,
    'kind: "Story file"',
    `url: ${JSON.stringify(`${SITE}/files/${f.slug}`)}`,
    `updated: ${JSON.stringify(f.updated)}`,
    'author: "Chris Telford"',
    "---",
    "",
    `# ${f.title}`,
    "",
    `> ${f.dek}`,
    "",
    f.body.trim(),
    "",
    ...(f.next_date ? [`**Next: ${longDate(f.next_date)}.** ${f.next_what ?? ""}`, ""] : []),
    ...(shown.length
      ? [
          "## Where the statements don't fit",
          "",
          ...shown.flatMap((c) => [
            `### ${c.title}`,
            "",
            `- ${side(c.a)}`,
            `- ${side(c.b)}`,
            "",
            c.note,
            "",
          ]),
        ]
      : []),
    ...(clips.length
      ? ["## Video", "", ...clips.map((c) => `- ${c.title}: ${SITE}/clips/${c.id}`), ""]
      : []),
    "## Who said what",
    "",
    ...f.statements.map(
      (s) => `- **${s.who}**${s.role ? `, ${s.role}` : ""}, ${s.when}: ${q(s)} Source: ${src(s)}`,
    ),
    "",
    "## The figures",
    "",
    "| Figure | What it is | Source |",
    "|---|---|---|",
    ...f.figures.map((g) => `| ${g.figure} | ${g.what} | ${src(g).replace(/\|/g, "/")} |`),
    "",
    "## The dates",
    "",
    ...f.timeline.map((t) => `- **${t.when}.** ${t.what}`),
    "",
    "## The pieces in this file",
    "",
    ...f.pieces.map((p) => `- ${SITE}/articles/${p}`),
    ...f.research.map((d) => `- ${SITE}/p/${d}`),
    "",
    ...(f.open.length ? ["## Not known yet", "", ...f.open.map((q2) => `- ${q2}`), ""] : []),
  ].join("\n");
}

export function filesMarkdown(): string {
  return [
    "# Story files",
    "",
    "One file for each running story, by Chris Telford.",
    "",
    ...allFiles().map((f) => `- [${f.title}](${SITE}/files/${f.slug}): ${f.dek}`),
    "",
  ].join("\n");
}
