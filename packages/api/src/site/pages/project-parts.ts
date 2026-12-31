// A project's research as a list (2026-12-30): found by its words, narrowed to
// a subject, grouped by the day each report was made. Admin's page of a project
// and the one readers open draw it with the same code; Admin adds a control
// beside each report. Links and a form, so it works with no script.

import type { ProjectReport } from "../../story/research";
import { esc } from "../layout";
import { longDate } from "../theme";

export interface Narrowed {
  find: string;
  subject: string;
}
export const narrowed = (q: (k: string) => string | undefined): Narrowed => ({
  find: (q("find") ?? "").trim().slice(0, 80),
  subject: (q("subject") ?? "").trim().slice(0, 40),
});

const flat = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, " ");

/** The reports a page shows: every word looked for is in the title. Pure. */
export function pick<R extends ProjectReport>(list: R[], by: Narrowed): R[] {
  const words = flat(by.find).split(" ").filter(Boolean);
  return list.filter(
    (r) =>
      (!by.subject || r.subject === by.subject) && words.every((w) => flat(r.title).includes(w)),
  );
}

/** The subjects used in a project, each with how many, in the order they
 *  first come up. */
export function subjectsOf(list: ProjectReport[]): Array<[string, number]> {
  const n = new Map<string, number>();
  for (const r of list) if (r.subject) n.set(r.subject, (n.get(r.subject) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
}

/** Few enough to read down without a search box. */
const SHORT = 8;

export function researchList<R extends ProjectReport>(
  path: string,
  list: R[],
  by: Narrowed,
  /** Markup beside a report, and under it. */
  beside: (r: R) => string = () => "",
  href: (r: R) => string = (r) => `/p/${r.slug}`,
): string {
  const to = (x: Partial<Narrowed>) => {
    const q = new URLSearchParams(
      Object.entries({ ...by, ...x }).filter(([, v]) => v) as Array<[string, string]>,
    ).toString();
    return esc(`${path}${q ? `?${q}` : ""}#research`);
  };
  const subjects = subjectsOf(list);
  const box =
    list.length > SHORT
      ? `<form class="pj-f" method="get" action="${esc(path)}#research" role="search">${by.subject ? `<input type="hidden" name="subject" value="${esc(by.subject)}">` : ""}<label class="vh" for="pj-q">Find a report</label><input id="pj-q" type="search" name="find" value="${esc(by.find)}" maxlength="80" placeholder="Find a report" autocomplete="off"><button type="submit" class="btn">Find</button></form>`
      : "";
  const chips =
    subjects.length > 1
      ? `<nav class="fd-c wrap pj-c" aria-label="Subject"><a href="${to({ subject: "" })}"${by.subject ? "" : ' aria-current="true"'}>All <span>${list.length}</span></a>${subjects
          .map(
            ([s, n]) =>
              `<a href="${to({ subject: s })}"${by.subject === s ? ' aria-current="true"' : ""}>${esc(s)} <span>${n}</span></a>`,
          )
          .join("")}</nav>`
      : "";
  const shown = pick(list, by);
  const days = new Map<string, R[]>();
  for (const r of shown) days.set(r.date, [...(days.get(r.date) ?? []), r]);
  const rows = [...days]
    .map(
      ([day, rs]) =>
        `<h3 class="pj-d">${esc(longDate(day))}</h3><ul class="pj-l">${rs
          .map(
            (r) =>
              `<li><a href="${esc(href(r))}"><b>${esc(r.title)}</b>${r.subject ? `<span>${esc(r.subject)}</span>` : ""}</a>${beside(r)}</li>`,
          )
          .join("")}</ul>`,
    )
    .join("");
  return `${box}${chips}${rows || `<p class="pj-n">No report ${by.find ? `has “${esc(by.find)}” in its title` : "is filed here"}. <a href="${to({ find: "", subject: "" })}" class="btn sm">See them all</a></p>`}`;
}
