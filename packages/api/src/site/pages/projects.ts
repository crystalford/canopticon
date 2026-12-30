// /projects and /projects/<slug> (2026-12-30): the author's research, kept by
// what it is for. A project's page lists its published reports and whatever has
// been published from it. His chat, what he keeps and a report still waiting
// are in Admin only: nothing here reads them (site/projects.ts).

import { esc, pageHead, shell } from "../layout";
import { type ProjectView, allProjects } from "../projects";
import { longDate } from "../theme";
import { placeTabs } from "../types";
import { entryDate, entryRow } from "./entry";
import { type Narrowed, researchList } from "./project-parts";
import { clipRow } from "./stories";

const SITE = "https://canopticon.com";
const DEK =
  "The research behind each thing being worked on here, kept together and added to as it goes on.";
const many = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

const holds = (p: ProjectView) =>
  [
    many(p.reports.length, "report"),
    p.pieces.length ? many(p.pieces.length, "piece") : "",
    p.clips.length ? many(p.clips.length, "clip") : "",
  ]
    .filter(Boolean)
    .join(", ");

export function renderProjects(opts: { signedIn?: boolean } = {}): string {
  const rows = allProjects()
    .map(
      (p) =>
        `<li><a href="/projects/${esc(p.story.slug)}"><b>${esc(p.story.title)}</b><span>${esc(p.story.dek)}</span><span>${esc(holds(p))}, updated ${esc(entryDate(p.updated))}</span></a></li>`,
    )
    .join("");
  return shell({
    title: "Projects",
    description:
      "Research from Canopticon kept by project: every report made for a film, a book, a tool or a line of inquiry, together on one page, newest first.",
    path: "/projects",
    nav: "library",
    signedIn: opts.signedIn ?? false,
    head: '<link rel="alternate" type="text/markdown" href="/projects.md" />',
    body: `${pageHead({
      title: "Projects",
      trail: [["Library", "/library"], ["Projects"]],
      dek: DEK,
      after: placeTabs("/projects"),
    })}${rows ? `<ul class="pj-l pj-all">${rows}</ul>` : '<p class="pj-n">No project is on the site yet.</p>'}`,
  });
}

export function renderProject(
  p: ProjectView,
  by: Narrowed,
  opts: { signedIn?: boolean } = {},
): string {
  const s = p.story;
  const path = `/projects/${s.slug}`;
  const out = [
    ...p.pieces.map((e) => [e.date ?? "", entryRow(e)] as const),
    ...p.clips.map((c) => [c.day, clipRow(c)] as const),
  ].sort((a, b) => b[0].localeCompare(a[0]));
  const about =
    s.dek || `${many(p.reports.length, "research report")} filed under ${s.title} at Canopticon.`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE}${path}`,
    url: `${SITE}${path}`,
    name: s.title,
    description: about,
    dateModified: p.updated,
    hasPart: p.reports.map((r) => ({
      "@type": "Report",
      name: r.title,
      url: `${SITE}/p/${r.slug}`,
      datePublished: r.date,
    })),
  };
  return shell({
    title: s.title,
    description: about,
    path,
    nav: "library",
    noindex: Boolean(by.find || by.subject),
    signedIn: opts.signedIn ?? false,
    head: `<link rel="alternate" type="text/markdown" href="${path}.md" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `${pageHead({
      title: s.title,
      trail: [["Projects", "/projects"], [s.title]],
      dek: esc(s.dek),
      facts: `${holds(p)}, updated ${entryDate(p.updated)}`,
    })}${
      out.length
        ? `<section class="sec" aria-labelledby="pj-out"><div class="sec-h"><h2 id="pj-out">Made from it</h2></div><div class="entr-list">${out.map(([, h]) => h).join("")}</div></section>`
        : ""
    }<section class="sec pj" id="research" aria-labelledby="pj-r"><div class="sec-h"><h2 id="pj-r">The research</h2></div>${researchList(path, p.reports, by)}</section>`,
  });
}

export const projectsMarkdown = (): string =>
  [
    "# Projects",
    "",
    `> ${DEK}`,
    "",
    ...allProjects().map(
      (p) =>
        `- [${p.story.title}](${SITE}/projects/${p.story.slug}): ${p.story.dek} (${holds(p)}, updated ${p.updated})`,
    ),
    "",
  ].join("\n");

export const projectMarkdown = (p: ProjectView): string =>
  [
    "---",
    `title: ${JSON.stringify(p.story.title)}`,
    'kind: "Project"',
    `url: ${JSON.stringify(`${SITE}/projects/${p.story.slug}`)}`,
    `updated: ${JSON.stringify(p.updated)}`,
    "---",
    "",
    `# ${p.story.title}`,
    "",
    ...(p.story.dek ? [`> ${p.story.dek}`, ""] : []),
    ...(p.pieces.length
      ? [
          "## Made from it",
          "",
          ...p.pieces.map((e) => `- ${longDate(e.date ?? "")}: [${e.title}](${SITE}${e.route})`),
          "",
        ]
      : []),
    "## The research",
    "",
    ...p.reports.map(
      (r) =>
        `- ${longDate(r.date)}: [${r.title.replace(/[[\]]/g, "")}](${SITE}/p/${r.slug})${r.subject ? `, ${r.subject}` : ""}`,
    ),
    "",
  ].join("\n");
