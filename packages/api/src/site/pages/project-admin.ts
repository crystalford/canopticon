// The research of a project in Admin (2026-12-30): the card on a project's
// page, with a way to move each report or take it out, and the page of reports
// that are in no project yet (src/story/research.ts).

import type { MyStory } from "../../story/own";
import type { FiledReport } from "../../story/research";
import type { StoryDesk } from "../../story/view";
import { esc, shell } from "../layout";
import { longDate } from "../theme";
import { adminFrame, adminHead } from "./admin-frame";
import { type Narrowed, researchList } from "./project-parts";

/** Where a report opens: its page, or the reading of one still waiting. */
const open = (r: FiledReport) => (r.live ? `/p/${r.slug}` : `/admin/review/${r.id}`);
const many = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

const options = (list: MyStory[]) =>
  list.map((s) => `<option value="${esc(s.slug)}">${esc(s.title)}</option>`).join("");

/** Which project a report goes to: a list and a button. */
const place = (id: string, list: MyStory[], button: string, label: string) =>
  `<label class="vh" for="to-${esc(id)}">${esc(label)}</label><select id="to-${esc(id)}" name="to" required><option value="">Choose a project</option>${options(list)}</select><button type="submit" class="btn sm">${button}</button>`;

export function researchCard(d: StoryDesk, by: Narrowed, others: MyStory[]): string {
  if (!d.filed.length) return "";
  const slug = d.story.slug;
  const waiting = d.filed.filter((r) => !r.live).length;
  const state = !waiting
    ? "All on the site"
    : waiting === d.filed.length
      ? "Only you can see them"
      : `${waiting} only you can see`;
  const takes =
    d.takesNew === null
      ? ""
      : `<form method="post" action="/op/stories/${esc(slug)}/new-reports" class="pj-new"><p>${d.takesNew ? "New reports from the chats these came from are filed here each evening. Only you can see one until you publish it." : "New reports are not filed here by themselves."}</p><input type="hidden" name="on" value="${d.takesNew ? "" : "1"}"><button type="submit" class="btn sm">${d.takesNew ? "Stop" : "File them here"}</button></form>`;
  const beside = (r: FiledReport) =>
    `${r.live ? "" : '<span class="stp-tag">Only you</span>'}<details class="pj-m"><summary aria-label="Move ${esc(r.title)}"><span aria-hidden="true">⋯</span></summary><div>${
      others.length
        ? `<form method="post" action="/op/stories/${esc(slug)}/move"><input type="hidden" name="ref" value="${esc(r.id)}">${place(r.id, others, "Move it", "Move to")}</form>`
        : ""
    }<form method="post" action="/op/stories/${esc(slug)}/move"><input type="hidden" name="ref" value="${esc(r.id)}"><button type="submit" class="btn sm">Take it out of this project</button></form></div></details>`;
  return `<section class="adm-card stp-s pj" id="research" aria-labelledby="pj-r"><div class="stp-h"><h2 id="pj-r">Research</h2><span class="stp-tag">${esc(`${many(d.filed.length, "report")}. ${state}`)}</span></div>${takes}${researchList(`/admin/stories/${slug}`, d.filed, by, beside, open)}</section>`;
}

export function renderUnfiled(
  reports: FiledReport[],
  projects: MyStory[],
  a: { error?: string | undefined; done?: string | undefined } = {},
): string {
  const note = a.error
    ? `<div class="adm-flash bad" role="alert">${esc(a.error)}</div>`
    : a.done
      ? `<div class="adm-flash" role="status">${esc(a.done)}</div>`
      : "";
  const rows = reports
    .map(
      (r) =>
        `<li><a href="${esc(open(r))}"><b>${esc(r.title)}</b><span>${esc(longDate(r.date))}${r.live ? "" : ", only you can see it"}</span></a><form method="post" action="/op/stories/file" class="pj-to"><input type="hidden" name="ref" value="${esc(r.id)}">${place(r.id, projects, "File it", "File in")}</form></li>`,
    )
    .join("");
  return shell({
    title: "Not in a project",
    description: "Admin: reports in no project.",
    path: "/admin/stories/unfiled",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame(
      "stories",
      `<p class="up-back"><a href="/admin/clips/stories">Projects</a></p>${adminHead(
        "Not in a project",
        "Reports from your chats that no project holds yet. Filing one changes nothing about who can read it.",
        '<a href="/admin/stories/new" class="btn">Start a project</a>',
      )}${note}<section class="adm-card stp-s">${rows ? `<ul class="pj-l">${rows}</ul>` : '<p class="stp-row off">Every report is in a project.</p>'}</section>`,
    ),
  });
}
