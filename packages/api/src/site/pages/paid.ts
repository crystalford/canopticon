// /paid (2026-12-25): search federal grants and contributions, for anyone, and
// one record's page. Beside the payments stands what was said about the same
// name in the House and on video, from /said.

import type { Around } from "../../records/open";
import { type GrantRecord, placeOf } from "../../records/shape";
import {
  type Ask,
  type Found,
  type Loaded,
  type Org,
  PAGE,
  type Row,
  SORTS,
  type Sort,
  type Sums,
  sourceUrl,
} from "../../records/store";
import { esc, pageHead, shell } from "../layout";
import { longDate } from "../theme";
import { placeTabs } from "../types";
import { AMOUNTS, KINDS, RECIPIENT_TYPES, exact, money, periods } from "./records";

const n = (x: number) => x.toLocaleString("en-CA");
const many = (x: number, a: string, b = `${a}s`) => `${n(x)} ${x === 1 ? a : b}`;
const TITLE = "Search federal payments";
const EXAMPLES = ["NextStar", "World Bank", "Canada Media Fund", "Terry Fox", "PowerCo"];
const ORDER: Record<Sort, string> = {
  largest: "Largest first",
  newest: "Newest first",
  smallest: "Smallest first",
  oldest: "Oldest first",
};

export type PaidAsk = Ask & { when?: string; only?: boolean; sums?: boolean };
export const SITE_PAID = "https://canopticon.com";

/** The search a page's address asks for. "A | B" as the recipient is either
 *  name: a company can be in the file under several. */
export function asksOf(ask: PaidAsk): Ask {
  const { q, only, when: _w, sums: _s, ...rest } = ask;
  if (!q) return rest;
  return only
    ? {
        ...rest,
        payees: q
          .split("|")
          .map((x) => x.trim())
          .filter(Boolean),
      }
    : { ...rest, q };
}
const askedFor = (ask: PaidAsk) => (ask.q ?? "").replace(/\s*\|\s*/g, " or ");

/** The page's address for a search, with some of it changed. */
export function paidHref(ask: PaidAsk, page?: number): string {
  const q = new URLSearchParams();
  const put = (k: string, v: string | number | undefined) => {
    if (v !== undefined && v !== "") q.set(k, String(v));
  };
  put("q", ask.q);
  put("in", ask.only ? "recipient" : undefined);
  put("org", ask.org);
  put("min", ask.min);
  put("when", ask.when);
  // Exact dates, where no named period stands for them.
  put("from", ask.when ? undefined : ask.from);
  put("to", ask.when ? undefined : ask.to);
  put("kind", ask.kind);
  put("sums", ask.sums ? 1 : undefined);
  put("sort", ask.sort && ask.sort !== "largest" ? ask.sort : undefined);
  put("page", page && page > 1 ? page : undefined);
  return `/paid${q.size ? `?${q}` : ""}`;
}
export const paidRecordHref = (org: string, ref: string) =>
  `/paid/record?${new URLSearchParams({ org, ref })}`;

export interface PaidPage {
  at: Loaded | null;
  ask: PaidAsk;
  orgs: Org[];
  /** Null before a search, or when it was not run. */
  found: Found | null;
  /** How the total adds up, when the address asks for it. */
  sums?: Sums | null;
  around: Around | null;
  today: string;
  /** Why a search was not run, in a sentence. */
  why?: string;
}

const opt = (value: string | number, name: string, now: string | number | undefined) =>
  `<option value="${esc(String(value))}"${String(now ?? "") === String(value) ? " selected" : ""}>${esc(name)}</option>`;

function form(p: PaidPage): string {
  const { ask } = p;
  const more = !!(
    ask.only ||
    ask.org ||
    ask.min ||
    ask.when ||
    (ask.sort && ask.sort !== "largest")
  );
  return `<form class="pay-f" method="get" action="/paid" role="search"><div class="pay-q"><label class="vh" for="pay-q">Who or what to look for</label><input id="pay-q" type="search" name="q" value="${esc(ask.q ?? "")}" placeholder="A company, a town, a charity or a subject" autocomplete="off"><button type="submit" class="btn primary">Search</button></div><details${more ? " open" : ""}><summary>Narrow it</summary><div class="pay-n"><label><span>Look in</span><select name="in">${opt("", "The whole record", ask.only ? "recipient" : "")}${opt("recipient", "Who it went to", ask.only ? "recipient" : "")}</select></label><label><span>Department</span><select name="org">${opt("", "Every department", ask.org)}${p.orgs.map((o) => opt(o.org, o.title, ask.org)).join("")}</select></label><label><span>Amount</span><select name="min">${opt("", "Any amount", ask.min)}${AMOUNTS.map(([v, name]) => opt(v, name, ask.min)).join("")}</select></label><label><span>Started</span><select name="when">${opt("", "Any time", ask.when)}${periods(
    p.today,
  )
    .map((w) => opt(w.id, w.name, ask.when))
    .join("")}</select></label><label><span>Order</span><select name="sort">${SORTS.map((s) =>
    opt(s, ORDER[s], ask.sort ?? "largest"),
  ).join("")}</select></label></div></details></form>`;
}

const when = (r: { start: string; end: string }) =>
  r.start && r.end
    ? `${longDate(r.start)} to ${longDate(r.end)}`
    : r.start
      ? `From ${longDate(r.start)}`
      : "";

function row(r: Row): string {
  const what = r.title || r.description || r.program;
  const short = what.length > 180 ? `${what.slice(0, 180).replace(/\s+\S*$/, "")}…` : what;
  return `<li><a href="${esc(paidRecordHref(r.org, r.ref))}"><b class="pay-a">${esc(money(r.value))}</b><span class="pay-b"><b>${esc(r.recipient || "No recipient named")}</b>${short ? `<span>${esc(short)}</span>` : ""}<small>${[r.org_title, when(r)].filter(Boolean).map(esc).join(". ")}</small></span></a></li>`;
}

/** What was said about the same name, and what is written here on it. */
export function aroundHtml(a: Around | null, q: string): string {
  if (!a || !(a.house || a.video || a.pieces.length)) return "";
  const said = (where: string) => `/said?q=${encodeURIComponent(q)}&in=${where}`;
  const rows = [
    a.house
      ? `<li><a href="${esc(said("hansard"))}"><b>${many(a.house.count, "answer")} in Question Period</b><span>The newest is ${esc(a.house.name)}, ${esc(longDate(a.house.day))}</span></a></li>`
      : "",
    a.video
      ? `<li><a href="${esc(said("video"))}"><b>${a.video.more ? "30 or more" : n(a.video.count)} ${a.video.count === 1 ? "moment" : "moments"} on video</b><span>In Parliament and other public recordings</span></a></li>`
      : "",
    ...a.pieces.map(
      (p) =>
        `<li><a href="${esc(p.route)}"><b>${esc(p.title)}</b><span>On Canopticon</span></a></li>`,
    ),
  ];
  return `<aside class="pay-o" aria-labelledby="pay-o"><h2 id="pay-o">Also on “${esc(q)}”</h2><ul>${rows.join("")}</ul></aside>`;
}

/** How the total adds up. A report that cites a total links here. */
function sumsHtml(s: Sums, total: number): string {
  const table = (name: string, list: Sums["year"], none: string) =>
    list.length
      ? `<table><caption>${name}${list.length >= s.most && name !== "By year it started" ? `, the ${s.most} largest` : ""}</caption><thead><tr><th scope="col">${name.replace(/^By (\w)/, (_, c: string) => c.toUpperCase())}</th><th scope="col">Agreements</th><th scope="col">Agreed</th></tr></thead><tbody>${list
          .map(
            (r) =>
              `<tr><th scope="row">${esc(r.k || none)}</th><td>${n(r.n)}</td><td>${esc(exact(r.total))}</td></tr>`,
          )
          .join("")}</tbody></table>`
      : "";
  return `<section class="pay-s" aria-labelledby="pay-s"><h2 id="pay-s">How it adds up</h2><p>${esc(exact(total))} in all${s.blank ? `. ${many(s.blank, "record gives", "records give")} no amount` : ""}.</p>${table("By year it started", s.year, "No start given")}${table("By recipient", s.recipient, "Not named")}${table("By department", s.department, "Not named")}${table("By program", s.program, "No program given")}</section>`;
}

function results(p: PaidPage): string {
  const { ask, found: f } = p;
  if (p.why) return `<p class="pay-w" role="status">${esc(p.why)}</p>`;
  if (!f)
    return `<section class="pay-t"><h2>Try</h2><p>${EXAMPLES.map((e) => `<a href="/paid?q=${encodeURIComponent(e)}" class="chipb">${esc(e)}</a>`).join("")}</p></section><p class="said-p"><a href="/never-named"><b>Never named in Question Period</b><span>Organizations with large federal agreements that nobody has named there since 2015</span></a></p>`;
  const beside = aroundHtml(p.around, ask.q ?? "");
  const head = f.count
    ? `<header class="pay-h"><h2>${esc(money(f.total))} agreed</h2><p>${many(f.count, "grant or contribution", "grants and contributions")}${f.count > PAGE ? `, ${n((f.page - 1) * PAGE + 1)} to ${n((f.page - 1) * PAGE + f.rows.length)} shown` : ""}</p></header>`
    : "";
  const list = f.count
    ? `<ol class="pay-l">${f.rows.map(row).join("")}</ol>${
        f.page > 1 || f.more
          ? `<nav class="pay-g" aria-label="Pages">${f.page > 1 ? `<a class="btn" href="${esc(paidHref(ask, f.page - 1))}">Back</a>` : ""}${f.more ? `<a class="btn" href="${esc(paidHref(ask, f.page + 1))}">Next ${PAGE}</a>` : ""}</nav>`
          : ""
      }`
    : `<section class="pay-t"><h2>Nothing in the file matches</h2><p>Every word has to appear in the record. The file uses legal names, so a company can be under one you don't expect: Stellantis is FCA Canada.</p></section>`;
  const adds = p.sums
    ? sumsHtml(p.sums, f.total)
    : f.count > 1 && f.page === 1
      ? `<p class="pay-sl"><a class="ulink" href="${esc(paidHref({ ...ask, sums: true }))}">How it adds up, by year, recipient, department and program</a></p>`
      : "";
  return `${head}${f.count ? adds : ""}<div class="pay-r${beside ? " two" : ""}"><div>${list}</div>${beside}</div>`;
}

const about = (at: Loaded | null) =>
  `<p class="clip-src">From the Government of Canada's own file of grants and contributions${at?.loaded ? `, as it stood on ${esc(longDate(at.loaded))}` : ""}. Each amount is what was agreed, which can be more than has been paid. An agreement that was updated is counted once, at its latest amount; five departments, Indigenous Services the largest, file only the change, so each of their updates is a record of its own. Contracts, loans outside the program, tax credits and provincial money are not in it. <a href="https://search.open.canada.ca/grants/" rel="noopener">The government's own search</a> has the latest.</p>`;

export function renderPaid(p: PaidPage, opts: { signedIn?: boolean } = {}): string {
  const q = askedFor(p.ask);
  const asked = !!(p.found || p.why);
  const body = `${pageHead({
    title: TITLE,
    trail: [["Library", "/library"], ["Federal payments"]],
    after: placeTabs("/paid"),
    dek: p.at
      ? `Look up a company, a town or a charity in ${n(p.at.rows)} federal grants and contributions, and see what was said about it in Parliament.`
      : "Federal grants and contributions, and what was said about them in Parliament.",
  })}<div class="col-wide pay">${
    p.at
      ? `${form(p)}${results(p)}`
      : '<p class="pay-w">The file is being loaded again. Try in a few minutes.</p>'
  }${about(p.at)}</div>`;
  return shell({
    title: q ? `“${q}”: federal payments` : TITLE,
    description:
      "Search every federal grant and contribution in Canada: who it went to, how much was agreed and what for, beside what was said about it in the House of Commons.",
    path: "/paid",
    nav: "library",
    signedIn: opts.signedIn ?? false,
    noindex: asked,
    body,
  });
}

export function renderPaidRecord(
  p: { at: Loaded | null; record: GrantRecord | null; same: Row[]; around: Around | null },
  opts: { signedIn?: boolean } = {},
): string {
  const r = p.record;
  const page = (title: string, body: string) =>
    shell({
      title,
      description: "One federal grant or contribution, from the Government of Canada's own file.",
      path: "/paid/record",
      nav: "library",
      signedIn: opts.signedIn ?? false,
      noindex: true,
      body,
    });
  if (!r)
    return page(
      "Record not found",
      `${pageHead({ title: "That record is not in the file", trail: [["Library", "/library"], ["Federal payments", "/paid"], ["Not found"]], dek: "It may have been withdrawn since the file was last loaded." })}<div class="col-wide pay"><p><a href="/paid" class="btn">Search federal payments</a></p></div>`,
    );
  // Where a person lives is in the file and is left out here.
  const person = r.recipientType === "P";
  const fact = (k: string, v: string) => (v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : "");
  const facts = [
    fact("Department", r.orgTitle),
    fact("Program", r.program),
    fact("Dates", when(r)),
    fact("Recipient type", RECIPIENT_TYPES[r.recipientType] ?? ""),
    fact("Where", person ? "" : placeOf(r)),
    fact("Kind", KINDS[r.kind] ?? ""),
    fact(
      "First agreed",
      r.amendments && r.firstValue !== null && r.firstValue !== r.value ? exact(r.firstValue) : "",
    ),
    fact("Updated", r.amendments ? (r.amendments === 1 ? "Once" : `${r.amendments} times`) : ""),
    fact("Reference number", r.ref),
  ].join("");
  const says = [
    ["What it is for", r.description],
    ["Expected results", r.results],
    ["More from the department", r.more],
  ]
    .filter(([, t]) => t)
    .map(([h, t]) => `<h2>${h}</h2><p>${esc(t ?? "")}</p>`)
    .join("");
  const same = p.same.length
    ? `<section><h2>Others to the same recipient</h2><ol class="pay-l">${p.same.map(row).join("")}</ol></section>`
    : "";
  const beside = aroundHtml(p.around, r.recipient);
  return page(
    `${money(r.value)} to ${r.recipient || "a recipient not named"}`,
    `${pageHead({
      title: `${money(r.value)} to ${r.recipient || "a recipient not named"}`,
      trail: [["Library", "/library"], ["Federal payments", "/paid"], ["Record"]],
      dek: r.title && r.title !== r.agreementNumber ? r.title : "",
    })}<div class="col-wide pay"><div class="pay-r${beside ? " two" : ""}"><div class="pay-d"><dl>${facts}</dl>${says || "<p>The department filed no description with this record.</p>"}<p><a href="${esc(sourceUrl(r.org, r.ref))}" class="btn primary" rel="noopener">See it on the government's site</a></p>${same}</div>${beside}</div>${about(p.at)}</div>`,
  );
}

/** The search as text, for AI tools: /paid.md?q=… */
export function paidMarkdown(p: PaidPage): string {
  const f = p.found;
  if (!f)
    return `# ${TITLE}\n\n${p.why ?? "Add ?q=<words>, and optionally &in=recipient, &min=<dollars> and &sort=newest."}\n`;
  return `${[
    `# Federal grants and contributions: "${askedFor(p.ask)}"`,
    "",
    `${n(f.count)} records, ${money(f.total)} agreed in all. Page ${f.page}.`,
    ...(p.sums
      ? [
          "",
          "## By year it started",
          "",
          ...p.sums.year.map((r) => `- ${r.k || "No start given"}: ${n(r.n)}, ${exact(r.total)}`),
          "",
          "## By recipient",
          "",
          ...p.sums.recipient.map((r) => `- ${r.k || "Not named"}: ${n(r.n)}, ${exact(r.total)}`),
          "",
          "## Records",
        ]
      : []),
    "",
    ...f.rows.map(
      (r) =>
        `- ${exact(r.value) || "No amount given"} to ${r.recipient || "a recipient not named"}, by ${r.org_title}${r.title || r.program ? `, for ${r.title || r.program}` : ""}${r.start ? `, from ${r.start}` : ""}${r.end ? ` to ${r.end}` : ""}. Source: ${sourceUrl(r.org, r.ref)}`,
    ),
    "",
    `From the Government of Canada's grants and contributions file${p.at?.loaded ? `, loaded ${p.at.loaded}` : ""}. Each amount is what was agreed, which can be more than has been paid. An agreement that was updated is counted once, at its latest amount; five departments (isc-sac, aandc-aadnc, phac-aspc, cannor, wage) file only the change, so each of their updates is a record of its own.`,
  ].join("\n")}\n`;
}
