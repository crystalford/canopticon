// /names/<slug> (2026-12-25): one name, with what Ottawa agreed to pay it and
// what was said about it on the same line of time. The reads are
// src/names/read.ts; docs/areas/names.md says why it is built this way.

import { searchedWords } from "../../clips/said";
import { clipCardHtml } from "../../clips/shelf";
import type { NameDef } from "../../names/list";
import {
  type Agreement,
  FIRST_QUARTER,
  type Line,
  type NamePage,
  partyName,
  quarterName,
  quarterOf,
} from "../../names/read";
import { sourceUrl } from "../../records/store";
import { storyDef } from "../content/store";
import { libraryRowForRoute } from "../data";
import { esc, pageHead, shell } from "../layout";
import { longDate } from "../theme";
import type { Crumb } from "../types";
import { entryList, entryOfItem } from "./entry";
import { paidHref, paidRecordHref } from "./paid";
import { exact, money } from "./records";
import { marked } from "./said";

const n = (x: number) => x.toLocaleString("en-CA");
const many = (x: number, a: string, b = `${a}s`) => `${n(x)} ${x === 1 ? a : b}`;
const times = (x: number) => (x === 1 ? "once" : x === 2 ? "twice" : `${n(x)} times`);

/** The page's first sentence, which can be read aloud as it is. */
export function nameLead(d: NameDef, p: NamePage): string {
  const said = p.house.count
    ? `has been named ${times(p.house.count)} in Question Period since December 2015`
    : "has never been named in Question Period since December 2015";
  return p.agreements.length
    ? `Ottawa has agreed to pay ${d.name} ${money(p.total)} in ${many(p.agreements.length, "agreement")}, and it ${said}.`
    : `${d.name} ${said}.`;
}

const others = (d: NameDef): string =>
  d.others.length
    ? `<dl class="nm-o">${d.others.map((o) => `<div><dt>${esc(o.name)}</dt><dd>${esc(o.where)}</dd></div>`).join("")}</dl>`
    : "";

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** The money and the talk on one line of time: a dot for what was first
 *  reported in a quarter, sized by the amount, over a bar for how often the
 *  name was said in it. */
export function timeline(p: NamePage): string {
  const last = Math.max(quarterOf(p.to), ...p.house.quarters.map(([q]) => q));
  const early = p.agreements.map((a) => a.quarter ?? FIRST_QUARTER);
  const from = Math.min(FIRST_QUARTER, ...early);
  const wide = last - from + 1;
  const said = new Map(p.house.quarters);
  const peak = Math.max(1, ...said.values());
  const paid = new Map<number, number>();
  for (const a of p.agreements)
    if (a.quarter !== null && a.value) paid.set(a.quarter, (paid.get(a.quarter) ?? 0) + a.value);
  const at = (q: number) => pct((q - from + 0.5) / wide);
  const each = p.agreements.filter((a) => a.quarter !== null && a.value);
  const top = Math.max(1, ...each.map((a) => a.value ?? 0));
  const dots = each
    .map((a, i) => {
      const q = a.quarter as number;
      const v = a.value ?? 0;
      const size = Math.max(9, Math.round(46 * Math.sqrt(v / top)));
      const label = i === 0;
      return `<span class="nm-dot${(q - from) / wide > 0.5 ? " r" : ""}" style="--x:${at(q)};--d:${size}px" title="${esc(`${money(v)} first reported, ${quarterName(q)}`)}">${label ? `<b>${esc(money(v))}<small>${esc(quarterName(q))}</small></b>` : ""}</span>`;
    })
    .join("");
  const peakAt = p.house.quarters.find(([, v]) => v === peak)?.[0] ?? last;
  const bars = Array.from({ length: wide }, (_, i) => {
    const q = from + i;
    const v = said.get(q) ?? 0;
    return `<i style="--h:${pct(v / peak)}"${v ? ` title="${esc(`Named ${times(v)}, ${quarterName(q)}`)}"` : ""}>${v && q === peakAt ? `<b${i / wide > 0.6 ? ' class="r"' : ""}>${n(v)}<small>${esc(quarterName(q))}</small></b>` : ""}</i>`;
  }).join("");
  const years = Array.from({ length: Math.floor(last / 4) - Math.ceil(from / 4) + 1 }, (_, i) => {
    const y = Math.ceil(from / 4) + i;
    return `<span style="--x:${pct((y * 4 - from) / wide)}"${y % 2 ? ' class="odd"' : ""}>${y}</span>`;
  }).join("");
  const byYear = new Map<number, { said: number; paid: number }>();
  const put = (q: number, k: "said" | "paid", v: number) => {
    const y = Math.floor(q / 4);
    const had = byYear.get(y) ?? { said: 0, paid: 0 };
    had[k] += v;
    byYear.set(y, had);
  };
  for (const [q, v] of said) put(q, "said", v);
  for (const [q, v] of paid) put(q, "paid", v);
  const table = `<details class="nm-tb"><summary>The numbers by year</summary><table><thead><tr><th>Year</th><th>First reported</th><th>Times named</th></tr></thead><tbody>${[
    ...byYear,
  ]
    .sort((a, b) => b[0] - a[0])
    .map(
      ([y, v]) =>
        `<tr><td>${y}</td><td>${v.paid ? esc(money(v.paid)) : "None"}</td><td>${v.said ? n(v.said) : "None"}</td></tr>`,
    )
    .join("")}</tbody></table></details>`;
  return `<figure class="nm-t" aria-label="When money was agreed and when the name was said, ${quarterName(from)} to ${quarterName(last)}">${
    paid.size
      ? `<div class="nm-r"><h3>Money agreed</h3><div class="nm-rail">${dots}</div></div>`
      : ""
  }<div class="nm-r"><h3>Named in Question Period</h3><div class="nm-bars">${bars}</div><div class="nm-y" aria-hidden="true">${years}</div></div>${table}</figure>`;
}

const dates = (a: Agreement) => {
  const reported = a.quarter === null ? "" : `First reported ${quarterName(a.quarter)}`;
  const end = a.end ? `runs to ${longDate(a.end)}` : "";
  return [reported, end].filter(Boolean).join(", ");
};

function agreementRow(a: Agreement, top: number): string {
  const change =
    a.updates && a.first !== null && a.value !== null && a.first !== a.value
      ? `${a.value > a.first ? "Up" : "Down"} from ${exact(a.first)}`
      : a.updates
        ? `Updated ${times(a.updates)}, same amount`
        : "";
  return `<li><a href="${esc(paidRecordHref(a.org, a.ref))}"><b class="nn-a">${esc(money(a.value))}</b><span class="nn-b"><b>${esc(a.what || "No description filed")}</b><span>${esc(a.orgTitle)}</span><small>${esc([dates(a), change].filter(Boolean).join(". "))}</small></span><i class="nn-w" style="--w:${Math.max(1, Math.round(((a.value ?? 0) / top) * 100))}%" aria-hidden="true"></i></a></li>`;
}

function moneyPart(d: NameDef, p: NamePage): string {
  const shown = p.agreements.slice(0, 5);
  const top = Math.max(1, ...p.agreements.map((a) => a.value ?? 0));
  const beside = (d.beside ?? [])
    .map((b, i) => ({ b, total: p.beside[i]?.total ?? 0 }))
    .filter((x) => x.total > 0)
    .map(
      ({ b, total }) =>
        `<p class="nm-n"><b>${esc(b.name)}</b> ${esc(b.line(money(total)))} <a class="ulink" href="${esc(paidHref({ q: b.filed[0] as string, only: true }))}">See its agreements</a></p>`,
    )
    .join("");
  const list = shown.length
    ? `<ol class="nn-l">${shown.map((a) => agreementRow(a, top)).join("")}</ol>${p.agreements.length > shown.length ? `<p><a class="btn" href="${esc(paidHref({ q: d.filed[0] as string, only: true }))}">All ${n(p.agreements.length)} agreements</a></p>` : ""}`
    : "<p>Nothing in the government's file of grants and contributions.</p>";
  return `<section class="nm-s" aria-labelledby="nm-money"><h2 id="nm-money">What Ottawa agreed to pay</h2>${list}${beside}</section>`;
}

function said(l: Line, words: string[]): string {
  return `<li><blockquote>${marked(l.text, words)}</blockquote><p class="said-m"><b>${esc(l.name)}</b> <span>${esc([l.detail, partyName(l.party)].filter(Boolean).join(", "))}</span></p><p class="said-t">${esc(longDate(l.day))}${l.subject ? `, on ${esc(l.subject)}` : ""}${l.french ? ". Said in French: this is Hansard's English translation" : ""}. <a class="ulink" href="${esc(l.href)}" rel="noopener">Read it in Hansard</a></p></li>`;
}

function housePart(d: NameDef, p: NamePage): string {
  const h = p.house;
  if (!h.count)
    return `<section class="nm-s"><h2>In Question Period</h2><p>Nobody has said this name there since December 2015.</p></section>`;
  const words = searchedWords(d.said.join(" ")).filter((w) => !["canada", "the"].includes(w));
  const topParty = Math.max(1, ...h.parties.map(([, v]) => v));
  const bar = (label: string, small: string, v: number, top: number) =>
    `<li><span>${esc(label)}${small ? ` <small>${esc(small)}</small>` : ""}</span><i style="--w:${pct(v / top)}" aria-hidden="true"></i><b>${n(v)}</b></li>`;
  const topMember = Math.max(1, ...h.members.map((m) => m.n));
  return `<section class="nm-s" aria-labelledby="nm-said"><h2 id="nm-said">Who has named it in Question Period</h2><div class="nm-2"><div><h3>By party</h3><ol class="nm-b">${h.parties.map(([k, v]) => bar(partyName(k), "", v, topParty)).join("")}</ol></div><div><h3>The most often</h3><ol class="nm-b">${h.members.map((m) => bar(m.name, partyName(m.party), m.n, topMember)).join("")}</ol></div></div></section><section class="nm-s" aria-labelledby="nm-last"><h2 id="nm-last">The newest from each party</h2><ol class="said-l">${h.newest.map((l) => said(l, words)).join("")}</ol>${h.first && h.first.href !== h.newest[0]?.href ? `<h3>The first</h3><ol class="said-l">${said(h.first, words)}</ol>` : ""}<p class="nm-m"><a class="btn" href="/said?q=${encodeURIComponent(d.name)}&amp;in=hansard">Search what was said about ${esc(d.name)}</a></p></section>`;
}

function videoPart(d: NameDef, p: NamePage): string {
  if (!p.clips.length && !p.video) return "";
  const count = p.video
    ? `<p>${esc(d.name)} comes up ${p.video.more ? "600 or more times" : times(p.video.count)} in the recordings read here, from Parliament and the news, since ${esc(longDate(p.video.from))}. <a class="ulink" href="/said?q=${encodeURIComponent(d.name)}&amp;in=video">Search them</a></p>`
    : "";
  return `<section class="nm-s" aria-labelledby="nm-video"><h2 id="nm-video">On video</h2>${count}${p.clips.length ? `<ul class="clip-grid">${p.clips.map((c) => clipCardHtml({ ...c, dek: null })).join("")}</ul>` : ""}</section>`;
}

function piecesPart(d: NameDef, p: NamePage): string {
  const list = p.pieces.flatMap((s) => {
    const row = libraryRowForRoute(`/articles/${s}`);
    return row ? [entryOfItem(row)] : [];
  });
  const story = d.story ? storyDef(d.story) : null;
  if (!list.length && !story) return "";
  return `<section class="nm-s" aria-labelledby="nm-pieces"><h2 id="nm-pieces">Written here</h2>${story ? `<p>Part of the story <a class="ulink" href="/stories/${esc(story.slug)}">${esc(story.title)}</a>.</p>` : ""}${entryList(list)}</section>`;
}

const about = (d: NameDef, p: NamePage): string =>
  `The payments are federal grants and contributions, from the Government of Canada's own file as it stood on ${longDate(p.loaded)}. Each amount is what was agreed, which can be more than has been paid; contracts, tax credits and provincial money are not in it. The quarter is when a department first reported the agreement. What was said is from Hansard, the House's own record of Question Period, to ${longDate(p.to)}: every question or answer that says ${d.said.length > 1 ? `${d.said.slice(0, -1).join(", ")} or ${d.said.at(-1)}` : d.said[0]}, or is listed under it.${p.video ? " The words of the recordings are captions or a machine transcript, and can be wrong." : ""}`;

const TRAIL: Crumb[] = [
  ["Library", "/library"],
  ["Federal payments", "/paid"],
];

export function renderName(
  d: NameDef,
  p: NamePage | null,
  opts: { signedIn?: boolean } = {},
): string {
  const body = `${pageHead({
    title: d.name,
    trail: [...TRAIL, [d.name]],
    dek: p ? nameLead(d, p) : d.what,
  })}<div class="col-wide nm">${
    p
      ? `<div class="nm-w"><p>${esc(d.what)}</p>${others(d)}</div>${timeline(p)}${moneyPart(d, p)}${housePart(d, p)}${videoPart(d, p)}${piecesPart(d, p)}<p class="clip-src">${esc(about(d, p))}</p>`
      : '<p class="pay-w">The file is being loaded again. Try in a few minutes.</p>'
  }</div>`;
  return shell({
    title: `${d.name}: what it was paid and what was said`,
    description: p ? nameLead(d, p) : d.what,
    path: `/names/${d.slug}`,
    nav: "library",
    signedIn: opts.signedIn ?? false,
    noindex: !p || !!d.unlisted,
    body,
  });
}

/** The same page as text, for AI tools: /names/<slug>.md */
export function nameMarkdown(d: NameDef, p: NamePage | null): string {
  if (!p) return `# ${d.name}\n\nThe file is being loaded again. Try in a few minutes.\n`;
  const quote = (l: Line) => `- ${l.day}, ${l.name} (${partyName(l.party)}): "${l.text}" ${l.href}`;
  return `${[
    `# ${d.name}`,
    "",
    nameLead(d, p),
    "",
    d.what,
    ...d.others.map((o) => `- Also ${o.name}: ${o.where}`),
    "",
    "## What Ottawa agreed to pay",
    "",
    ...p.agreements.map(
      (a) =>
        `- ${exact(a.value) || "No amount given"}, ${a.orgTitle}: ${a.what || "no description filed"}. ${dates(a)}. Source: ${sourceUrl(a.org, a.ref)}`,
    ),
    "",
    "## Named in Question Period",
    "",
    ...p.house.quarters.map(([q, v]) => `- ${quarterName(q)}: ${v}`),
    "",
    `By party: ${p.house.parties.map(([k, v]) => `${partyName(k)} ${v}`).join(", ")}.`,
    "",
    "The newest from each party:",
    "",
    ...p.house.newest.map(quote),
    "",
    "## Written here",
    "",
    ...p.pieces.map((s) => `- https://canopticon.com/articles/${s}`),
    "",
    about(d, p),
  ].join("\n")}\n`;
}
