// /stories and /stories/<slug> (2026-12-24, the author, shown a mock: "Go
// ahead, looks great"). What the site is following: each story with a
// photograph, the newest first, then the news pieces that belong to none. A
// story's page is its pieces and its clips in one list, newest first, and
// what each side has said where it has a story file.

import { dayWords } from "../../clips/data";
import { type ClipCard, runTime } from "../../clips/shelf";
import { AUTHOR } from "../author";
import {
  type FileStatement,
  type Story,
  fields,
  projectReports,
  storyFile,
} from "../content/store";
import { esc, pageHead, shell } from "../layout";
import { photoFor, photoImg } from "../photos";
import { type StoryView, allStories, singlePieces, storyView } from "../stories";
import { longDate, topicSlug } from "../theme";
import { followLinks, placeTabs } from "../types";
import { type Entry, entryDate, entryList, entryRow } from "./entry";
import { collectionLd } from "./library";

const SITE = "https://canopticon.com";
const DEK =
  "What is being followed here, each story kept in one place and added to as it goes on: the pieces, the video and what each side has said.";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const holds = (v: StoryView) =>
  [count(v.pieces.length, "piece"), v.clips.length ? count(v.clips.length, "clip") : ""]
    .filter(Boolean)
    .join(", ");

/** The newest story, on its photograph. */
function leadStory(v: StoryView): string {
  const p = photoFor(`/articles/${v.story.photo}`);
  return `<a href="/stories/${esc(v.story.slug)}" class="pho lead${p ? "" : " bare"}">${p ? photoImg(p, "(max-width: 1240px) 100vw, 1180px", true) : ""}<span class="pho-b"><span class="pho-k">${esc(holds(v))}, updated ${esc(entryDate(v.updated))}</span><span class="pho-t">${esc(v.story.title)}</span><span class="pho-s">${esc(v.story.dek)}</span></span></a>`;
}

export function storyRow(v: StoryView): string {
  const p = photoFor(`/articles/${v.story.photo}`);
  return `<a href="/stories/${esc(v.story.slug)}" class="sy-row">${p ? `<span class="sy-i">${photoImg(p, "(max-width: 640px) 104px, 220px")}</span>` : ""}<span class="sy-b"><span class="sy-t">${esc(v.story.title)}</span><span class="sy-d">${esc(v.story.dek)}</span><span class="sy-m">${esc(holds(v))}, ${esc(entryDate(v.updated))}</span></span></a>`;
}

/** Chips that narrow a list, each a link. */
const chips = (label: string, list: Array<[string, string, boolean]>): string =>
  `<nav class="ptabs sub" aria-label="${esc(label)}">${list
    .map(
      ([name, href, on]) =>
        `<a href="${esc(href)}"${on ? ' aria-current="true"' : ""}>${esc(name)}</a>`,
    )
    .join("")}</nav>`;

export function renderStories(
  query: { field?: string | undefined } = {},
  opts: { signedIn?: boolean } = {},
): string {
  const every = allStories();
  const alone = singlePieces();
  const used = fields()
    .map((f) => f.name)
    .filter((n) => every.some((v) => v.story.field === n) || alone.some((e) => e.topic === n));
  const field = used.find((n) => topicSlug(n) === query.field) ?? "";
  const list = field ? every.filter((v) => v.story.field === field) : every;
  const singles = field ? alone.filter((e) => e.topic === field) : alone;
  const [lead, ...rest] = list;
  const body = `${pageHead({
    title: "Stories",
    dek: DEK,
    follow: followLinks("news"),
    after: placeTabs("/stories"),
  })}${chips("Subject", [
    ["All subjects", "/stories", !field],
    ...used.map((n): [string, string, boolean] => [
      n,
      `/stories?field=${topicSlug(n)}`,
      n === field,
    ]),
  ])}${lead ? `<section class="sy-list" aria-label="Stories">${leadStory(lead)}${rest.length ? `<div class="sy-rows">${rest.map(storyRow).join("")}</div>` : ""}</section>` : ""}${
    singles.length
      ? `<section class="sec" aria-labelledby="sy-one"><div class="sec-h"><h2 id="sy-one">Single pieces</h2><a href="/news" class="sec-a">All news</a></div>${entryList(singles)}</section>`
      : ""
  }`;
  return shell({
    title: "Stories",
    description:
      "The stories Canopticon is following, by Chris Telford: Canada's car industry, foreign aid, immigration, defence, federal powers and more, each with its pieces and video in one place.",
    path: "/stories",
    nav: "stories",
    noindex: Boolean(field),
    signedIn: opts.signedIn ?? false,
    head: `<link rel="alternate" type="text/markdown" href="/stories.md" />\n${collectionLd("Canopticon stories", DEK)}`,
    body,
  });
}

/** A clip in the same shape as a piece's row. Its class begins "clip-",
 *  which keeps ads off the page (adsAllowed in layout.ts). */
export function clipRow(c: ClipCard): string {
  const where = c.where.charAt(0).toUpperCase() + c.where.slice(1);
  return `<a href="/clips/${esc(c.id)}" class="clip-entr entr"><span class="ent-c clip-thumb"><img src="/clips/${esc(c.id)}.jpg" alt="" loading="lazy" width="320" height="180">${c.seconds ? `<span class="clip-dur">${runTime(c.seconds)}</span>` : ""}</span><span class="entr-b"><span class="ent-t">${esc(c.title)}</span>${c.dek ? `<span class="ent-s">${esc(c.dek)}</span>` : ""}</span><span class="entr-f"><b>Video</b><span>${esc(where)}</span><span>${esc(entryDate(c.day))}</span></span></a>`;
}

/** The names a story follows, each a way into what was paid and what was said
 *  (2026-12-26). */
function upTo(s: Story): string {
  const names = (s.follow ?? []).slice(0, 12);
  if (!names.length) return "";
  const row = (label: string, to: string, list: Array<[string, string]>) =>
    list.length
      ? `<p><b>${label}</b>${list.map(([name, q]) => `<a href="${to}${encodeURIComponent(q)}">${esc(name)}</a>`).join("")}</p>`
      : "";
  return `<section class="sec sy-look" aria-labelledby="sy-lk"><div class="sec-h"><h2 id="sy-lk">Look up a name in this story</h2></div>${row(
    "What Ottawa paid",
    "/paid?q=",
    names.flatMap(
      (n): Array<[string, string]> => (n.paid === "" ? [] : [[n.name, n.paid ?? n.name]]),
    ),
  )}${row(
    "What was said",
    "/said?q=",
    names.flatMap(
      (n): Array<[string, string]> => (n.said === "" ? [] : [[n.name, n.said ?? n.name]]),
    ),
  )}</section>`;
}

/** The published reports filed in it (2026-12-30, src/story/research.ts). */
function researchOf(s: Story): string {
  const list = projectReports(s.slug);
  if (!list.length) return "";
  return `<section class="sec pj" aria-labelledby="sy-rs"><div class="sec-h"><h2 id="sy-rs">The research</h2></div><ul class="pj-l">${list
    .map(
      (r) =>
        `<li><a href="/p/${esc(r.slug)}"><b>${esc(r.title)}</b><span>${esc(longDate(r.date))}</span></a></li>`,
    )
    .join("")}</ul></section>`;
}

/** One statement from each of the first few people quoted in the file. */
function oneEach(list: FileStatement[], max = 4): FileStatement[] {
  const who = new Map<string, FileStatement>();
  for (const s of list) if (!who.has(s.who)) who.set(s.who, s);
  return [...who.values()].slice(0, max);
}

export function renderStory(
  s: Story,
  query: { show?: string | undefined } = {},
  opts: { signedIn?: boolean } = {},
): string {
  const v = storyView(s);
  const path = `/stories/${s.slug}`;
  const file = s.file ? storyFile(s.file) : null;
  const show =
    query.show === "pieces" || (query.show === "video" && v.clips.length) ? query.show : "";
  const rows = [
    ...(show === "video" ? [] : v.pieces.map((e: Entry) => [e.date ?? "", entryRow(e)] as const)),
    ...(show === "pieces" ? [] : v.clips.map((c) => [c.day, clipRow(c)] as const)),
  ].sort((a, b) => b[0].localeCompare(a[0]));
  const narrow = v.clips.length
    ? chips("Show", [
        ["Everything", path, !show],
        [`Pieces ${v.pieces.length}`, `${path}?show=pieces`, show === "pieces"],
        [`Video ${v.clips.length}`, `${path}?show=video`, show === "video"],
      ])
    : "";
  const said = file
    ? `<section class="sec" aria-labelledby="sy-said"><div class="sec-h"><h2 id="sy-said">What each side has said</h2><a href="/files/${esc(file.slug)}#said" class="sec-a">All ${file.statements.length} statements</a></div><div class="sy-said">${oneEach(
        file.statements,
      )
        .map(
          (q) =>
            `<figure class="sy-q"><blockquote>${q.about ? `<span>${esc(q.about)}</span> ` : ""}“${esc(q.said)}”</blockquote><figcaption><b>${esc(q.who)}</b>, ${q.role ? `${esc(q.role)}, ` : ""}${esc(q.when)}${q.piece ? `. <a href="/articles/${esc(q.piece)}" class="ulink">Source</a>` : q.clip ? `. <a href="/clips/${esc(q.clip)}" class="ulink">Video</a>` : ""}</figcaption></figure>`,
        )
        .join(
          "",
        )}</div><p class="sy-more">The <a href="/files/${esc(file.slug)}" class="ulink">${esc(file.title)}</a> file has every statement, the figures and the dates.</p></section>`
    : "";
  const others = allStories()
    .filter((x) => x.story.slug !== s.slug)
    .slice(0, 4);
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE}${path}`,
    url: `${SITE}${path}`,
    name: s.title,
    description: s.dek,
    dateModified: v.updated,
    author: AUTHOR,
    hasPart: v.pieces.map((e) => ({
      "@type": "Article",
      name: e.title,
      url: `${SITE}${e.route}`,
    })),
  };
  return shell({
    title: s.title,
    description: s.dek,
    path,
    nav: "stories",
    noindex: Boolean(show),
    signedIn: opts.signedIn ?? false,
    head: `<link rel="alternate" type="text/markdown" href="${path}.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `${pageHead({
      title: s.title,
      trail: [["Stories", "/stories"], [s.title]],
      dek: esc(s.dek),
      facts: `${holds(v)}, updated ${entryDate(v.updated)}`,
      follow: followLinks("news"),
      after: narrow,
    })}<div class="entr-list">${rows.map(([, h]) => h).join("")}</div>${said}${researchOf(s)}${upTo(s)}${
      others.length
        ? `<section class="sec" aria-labelledby="sy-oth"><div class="sec-h"><h2 id="sy-oth">Other stories</h2><a href="/stories" class="sec-a">All stories</a></div><div class="sy-rows">${others.map(storyRow).join("")}</div></section>`
        : ""
    }`,
  });
}

/** On a piece's page: the story it belongs to, above the text. */
export function storyLineHtml(s: Story | null): string {
  return s
    ? `<div class="based zoom"><span class="based-l">In the story</span><a href="/stories/${esc(s.slug)}">${esc(s.title)}</a></div>`
    : "";
}

export function storiesMarkdown(): string {
  return [
    "# Stories",
    "",
    `> ${DEK}`,
    "",
    ...allStories().map(
      (v) =>
        `- [${v.story.title}](${SITE}/stories/${v.story.slug}): ${v.story.dek} (${holds(v)}, updated ${v.updated})`,
    ),
    "",
    "## Single pieces",
    "",
    ...singlePieces().map((e) => `- [${e.title}](${SITE}${e.route}), ${e.date}`),
    "",
  ].join("\n");
}

export function storyMarkdown(s: Story): string {
  const v = storyView(s);
  return [
    "---",
    `title: ${JSON.stringify(s.title)}`,
    'kind: "Story"',
    `url: ${JSON.stringify(`${SITE}/stories/${s.slug}`)}`,
    `updated: ${JSON.stringify(v.updated)}`,
    'author: "Chris Telford"',
    "---",
    "",
    `# ${s.title}`,
    "",
    `> ${s.dek}`,
    "",
    "## Pieces",
    "",
    ...v.pieces.map(
      (e) => `- ${longDate(e.date ?? "")}: [${e.title}](${SITE}${e.route}). ${e.sentence}`,
    ),
    "",
    ...(v.clips.length
      ? [
          "## Video",
          "",
          ...v.clips.map((c) => `- ${dayWords(c.day)}: [${c.title}](${SITE}/clips/${c.id})`),
          "",
        ]
      : []),
    ...(s.file ? ["## What each side has said", "", `- ${SITE}/files/${s.file}`, ""] : []),
  ].join("\n");
}
