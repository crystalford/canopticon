// /never-named (2026-12-25): who was agreed the most in federal grants and
// contributions without anybody in the House saying the name in Question
// Period. The list and the counts are src/records/never-named.ts.

import { type Counted, FROM, type NeverNamed } from "../../records/never-named";
import { esc, pageHead, shell } from "../layout";
import { longDate } from "../theme";
import { money } from "./records";

const TITLE = "Never named in Question Period";
const n = (x: number) => x.toLocaleString("en-CA");
const many = (x: number, a: string, b = `${a}s`) => `${n(x)} ${x === 1 ? a : b}`;
const search = (c: Counted) =>
  `/paid?${new URLSearchParams({ q: c.filed[0] as string, in: "recipient" })}`;
const years = (c: Counted) => {
  const a = c.first.slice(0, 4);
  const b = c.last.slice(0, 4);
  return a === b ? `from ${a}` : `from ${a} to ${b}`;
};

const filedAs = (c: Counted): string =>
  !c.number
    ? ""
    : c.underNumber < c.total
      ? `${money(c.underNumber)} of it filed as ${c.number}`
      : `Filed as ${c.number}`;

const lead = (d: NeverNamed): string =>
  `Ottawa has agreed to pay these ${n(d.count)} organizations ${money(d.total)} since December 2015, and nobody has said their names in Question Period in that time.`;

const CHECKED =
  "Each organization was looked for by its short and earlier names as well as its legal one. United Nations bodies, foreign governments, development banks, provinces, cities and universities are left out. The list is not complete.";
const LIMITS =
  "Question Period is where members question the government. Debates and committees are not searched, so a name could have come up there. A member may also have described one of these without naming it.";
const MONEY =
  "Each amount is what was agreed, which can be more than has been paid. An agreement that was updated is counted once, at its latest amount.";

function row(c: Counted, top: number): string {
  const said = c.latest
    ? `<small>Named ${c.times === 1 ? "once" : `${n(c.times ?? 0)} times`}, ${c.times === 1 ? "" : "most recently "}by ${esc(c.latest.name)} on ${esc(longDate(c.latest.day))}</small>`
    : "";
  return `<li><a href="${esc(search(c))}"><b class="nn-a">${esc(money(c.total))}</b><span class="nn-b"><b>${esc(c.name)}</b>${c.number ? `<em class="nn-n">${esc(filedAs(c))}</em>` : ""}<span>${esc(c.what)}</span><small>${many(c.n, "agreement")} ${years(c)}</small>${said}</span><i class="nn-w" style="--w:${Math.max(1, Math.round((c.total / top) * 100))}%" aria-hidden="true"></i></a></li>`;
}

const source = (d: NeverNamed): string =>
  `The payments are from the Government of Canada's own file of grants and contributions, as it stood on ${longDate(d.loaded)}. The names were looked for in Hansard, the House's own record, from ${longDate(FROM)} to ${longDate(d.to)}.`;

export function renderNeverNamed(d: NeverNamed | null, opts: { signedIn?: boolean } = {}): string {
  const top = d
    ? Math.max(1, ...[...d.groups.flatMap((g) => g.names), ...d.named].map((c) => c.total))
    : 1;
  const group = (id: string, title: string, dek: string, near: string, names: Counted[]) =>
    `<section class="nn-g" aria-labelledby="nn-${id}"><h2 id="nn-${id}">${esc(title)}</h2><p>${esc(dek)}${near ? ` ${esc(near)}` : ""}</p><ol class="nn-l">${names.map((c) => row(c, top)).join("")}</ol></section>`;
  const body = `${pageHead({
    title: TITLE,
    trail: [["Library", "/library"], ["Federal payments", "/paid"], ["Never named"]],
    dek: d?.count ? lead(d) : "Who was paid by Ottawa and never named in the House of Commons.",
  })}<div class="col-wide nn">${
    d
      ? `${d.groups.map((g) => group(g.id, g.title, g.dek, g.near, g.names)).join("")}${
          d.named.length
            ? group(
                "said",
                "Named, but rarely",
                "The House has said these names, though only a few times.",
                "",
                d.named,
              )
            : ""
        }<section class="nn-h"><h2>What this covers</h2><p>${esc(CHECKED)}</p><p>${esc(LIMITS)}</p><p>${esc(MONEY)}</p><p class="nn-d"><a class="btn" href="/paid">Search federal payments</a><a class="btn" href="/said">Search what was said</a></p></section>`
      : '<p class="pay-w">The file is being loaded again. Try in a few minutes.</p>'
  }${d ? `<p class="clip-src">${esc(source(d))}</p>` : ""}</div>`;
  return shell({
    title: TITLE,
    description: d?.count
      ? lead(d)
      : "Organizations paid by the federal government and never named in Question Period.",
    path: "/never-named",
    nav: "library",
    signedIn: opts.signedIn ?? false,
    noindex: !d?.count,
    body,
  });
}

/** The same list as text, for AI tools: /never-named.md */
export function neverNamedMarkdown(d: NeverNamed | null): string {
  if (!d) return `# ${TITLE}\n\nThe file is being loaded again. Try in a few minutes.\n`;
  const line = (c: Counted) =>
    `- ${c.name}: ${money(c.total)}. ${c.number ? `${filedAs(c)}. ` : ""}${c.what} ${many(c.n, "agreement")} ${years(c)}.${c.latest ? ` Named ${n(c.times ?? 0)} ${c.times === 1 ? "time" : "times"}, the latest on ${c.latest.day}.` : ""} Searched for in Hansard as: ${c.said.join("; ")}.`;
  return `${[
    `# ${TITLE}`,
    "",
    lead(d),
    ...d.groups.flatMap((g) => [
      "",
      `## ${g.title}`,
      "",
      `${g.dek}${g.near ? ` ${g.near}` : ""}`,
      "",
      ...g.names.map(line),
    ]),
    ...(d.named.length ? ["", "## Named, but rarely", "", ...d.named.map(line)] : []),
    "",
    "## What this covers",
    "",
    CHECKED,
    "",
    LIMITS,
    "",
    MONEY,
    "",
    source(d),
  ].join("\n")}\n`;
}
