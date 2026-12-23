// The demo for the proposal "Where your tax goes, line by line" (2026-12-22):
// the pitch laid out as a system, four screens on one address. It is an
// invented service with its own look, marked a concept, and it borrows nothing
// from a government page.
//
//   receipt  where your tax went (the word "receipt" is never shown: the author
//            found it a metaphor nobody would follow), at three levels, the federal one down to the program
//   say      an equal share, three ways to use it, and what the choice does
//   back     loans, guarantees and investments, with what has come back
//   debt     what was borrowed in your name, and what is owed
//
// Every screen is a plain GET page: the server does the arithmetic from the
// query, so it works with no script, and nothing entered is kept. The program
// list is Treasury Board's own for 2025-26 (content/tax-programs.json, counted
// for the proposal); every other figure is one the proposal states and sources.

import data from "../../../content/tax-programs.json";
import { esc, shell } from "../layout";
import { kindLine } from "./head";
import { money } from "./tax-demo";

export const ACCOUNT_SLUG = "your-tax-line-by-line";
const ROUTE = `/proposals/${ACCOUNT_SLUG}/demo`;
const PIECE = `/proposals/${ACCOUNT_SLUG}`;

export type Kind = "law" | "essential" | "open";
export interface Program {
  dept: string;
  code: string;
  name: string;
  /** Spent in 2025-26, in dollars. A few lines are negative: money returned. */
  cost: number;
  kind: Kind;
}

const KIND: Record<string, Kind> = { l: "law", e: "essential", v: "open" };
const DEPTS = data.depts as Record<string, string>;

export const PROGRAMS: Program[] = (data.programs as Array<Array<string | number>>).map((r) => ({
  dept: DEPTS[String(r[0])] ?? String(r[0]),
  code: String(r[1]),
  name: String(r[2]),
  cost: Number(r[3]) * 1e6,
  kind: KIND[String(r[4])] ?? "open",
}));
const BY_CODE = new Map(PROGRAMS.map((p) => [p.code, p]));

/** The departments' own internal services: one line here, 440 in the data. */
export const INTERNAL = Number(data.internal) * 1e6;
const PROGRAM_TOTAL = PROGRAMS.reduce((a, p) => a + p.cost, 0);
/** Everything the list holds: what a federal tax dollar is divided by. */
export const LISTED = PROGRAM_TOTAL + INTERNAL;

/** The lines a filer may move money between: voted, not essential, and spending. */
export const OPEN = PROGRAMS.filter((p) => p.kind === "open" && p.cost > 0);
const OPEN_TOTAL = OPEN.reduce((a, p) => a + p.cost, 0);
/** A fifth of the open lines' budgets: the first year's floor is 80%. */
export const POOL = OPEN_TOTAL * 0.2;
const FILERS = 33_000_000;
/** Every filer's share of the pool, to the nearest ten dollars. */
export const SHARE = Math.round(POOL / FILERS / 10) * 10;

// Ontario's 2025-26 expense, and one 2025 property tax bill, as the proposal gives them.
const ONTARIO: ReadonlyArray<readonly [string, number]> = [
  ["Health", 97.5 / 236.3],
  ["Education", 40.1 / 236.3],
  ["Interest on the debt", 15.5 / 236.3],
  ["Everything else", (236.3 - 97.5 - 40.1 - 15.5) / 236.3],
];
const LOCAL: ReadonlyArray<readonly [string, number]> = [
  ["Region", 2504 / 4671],
  ["City", 1739 / 4671],
  ["Schools", 428 / 4671],
];

// The debt line, for each person (the proposal's arithmetic).
const DEBT: ReadonlyArray<readonly [string, string, number]> = [
  ["Borrowed in 2025–26", "$39.3 billion", 940],
  ["Interest paid on old debt", "$53.5 billion", 1280],
  ["Federal debt at the end of the year", "$1,306.1 billion", 31200],
];

export type View = "receipt" | "say" | "back" | "debt";
export type Mode = "parl" | "crowd" | "own";
type Filter = "all" | Kind;

export interface Account {
  view: View;
  tax: number;
  ontario: number;
  property: number;
  household: number;
  q: string;
  filter: Filter;
  page: number;
  mode: Mode;
  /** The lines a reader placed money on, in the order placed. */
  placed: Array<{ program: Program; amount: number }>;
}

const amount = (v: string | undefined, fallback: number, max: number) => {
  if (v === undefined || v.trim() === "") return fallback;
  const n = Number(v.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), max) : fallback;
};

const oneOf = <T extends string>(v: string | undefined, all: readonly T[], fallback: T): T =>
  all.includes(v as T) ? (v as T) : fallback;

/** A reader's placed lines: "CODE.250_CODE.50". Only open lines count, each
 *  once, in whole dollars, and never more than the share in all. */
export function placedFrom(p: string | undefined): Account["placed"] {
  const out: Account["placed"] = [];
  let left = SHARE;
  for (const part of String(p ?? "").split("_")) {
    const [code, raw] = part.split(".");
    const program = BY_CODE.get(code ?? "");
    const n = Math.floor(Number(raw));
    if (!program || program.kind !== "open" || program.cost <= 0) continue;
    if (!Number.isFinite(n) || n <= 0 || out.some((x) => x.program.code === program.code)) continue;
    const take = Math.min(n, left);
    if (take <= 0) break;
    out.push({ program, amount: take });
    left -= take;
  }
  return out;
}

/** The account a query describes: amounts clamped, anything unknown ignored. */
export function account(q: Record<string, string | undefined>): Account {
  return {
    view: oneOf(q.v, ["receipt", "say", "back", "debt"] as const, "receipt"),
    tax: amount(q.tax, 9000, 10_000_000),
    ontario: amount(q.on, 0, 10_000_000),
    property: amount(q.prop, 0, 1_000_000),
    household: Math.min(Math.max(amount(q.hh, 1, 12), 1), 12),
    q: String(q.q ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60),
    filter: oneOf(q.k, ["all", "law", "essential", "open"] as const, "all"),
    page: Math.max(amount(q.pg, 1, 100), 1),
    mode: oneOf(q.m, ["parl", "crowd", "own"] as const, "parl"),
    placed: placedFrom(q.p),
  };
}

/** What a federal program cost this taxpayer: their tax divided as Ottawa's
 *  listed spending was divided. */
export const costTo = (tax: number, program: Program) => (tax * program.cost) / LISTED;

/** The lines matching a search and a kind, largest first (as the data is). */
export function matching(q: string, filter: Filter, from: readonly Program[] = PROGRAMS) {
  const words = q.toLowerCase().split(" ").filter(Boolean);
  return from.filter((p) => {
    if (filter !== "all" && p.kind !== filter) return false;
    const hay = `${p.name} ${p.dept}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** Small amounts with their cents: a program can cost a taxpayer 40 cents. */
export function cash(n: number): string {
  if (n < 0) return `−${cash(-n)}`;
  if (n < 0.005) return "under 1 cent";
  if (n < 1) return `${Math.round(n * 100)} cents`;
  if (n < 100) return `$${n.toFixed(2)}`;
  return money(n);
}

const pct = (x: number) => `${(x * 100).toFixed(x > 0 && x < 0.1 ? 1 : 0)}%`;

/** The address of a screen, carrying only what differs from the defaults. */
function href(a: Account, change: Partial<Record<string, string | number>> = {}): string {
  const now: Record<string, string | number> = {
    v: a.view,
    tax: a.tax,
    on: a.ontario,
    prop: a.property,
    hh: a.household,
    q: a.q,
    k: a.filter,
    pg: a.page,
    m: a.mode,
    p: a.placed.map((x) => `${x.program.code}.${x.amount}`).join("_"),
    ...change,
  };
  const defaults: Record<string, string | number> = {
    v: "receipt",
    tax: 9000,
    on: 0,
    prop: 0,
    hh: 1,
    q: "",
    k: "all",
    pg: 1,
    m: "parl",
    p: "",
  };
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(now))
    if (String(v) !== String(defaults[k])) s.set(k, String(v));
  const qs = s.toString();
  return qs ? `${ROUTE}?${qs}` : ROUTE;
}

/** The hidden fields a form needs to stay on its screen with its amounts. */
function carried(a: Account, keys: readonly string[]): string {
  const all: Record<string, string | number> = {
    v: a.view,
    tax: a.tax,
    on: a.ontario,
    prop: a.property,
    m: a.mode,
    p: a.placed.map((x) => `${x.program.code}.${x.amount}`).join("_"),
  };
  return keys
    .filter((k) => String(all[k] ?? "") !== "")
    .map((k) => `<input type="hidden" name="${k}" value="${esc(String(all[k]))}" />`)
    .join("");
}

const TABS: ReadonlyArray<readonly [View, string]> = [
  ["receipt", "Where your tax went"],
  ["say", "Your say"],
  ["back", "What came back"],
  ["debt", "The debt line"],
];

function tabs(a: Account): string {
  return `<nav class="ta-tabs" aria-label="The four parts">${TABS.map(
    ([v, label], i) =>
      `<a href="${esc(href(a, { v, q: "", k: "all", pg: 1 }))}"${a.view === v ? ' aria-current="page"' : ""}><span aria-hidden="true">${i + 1}</span>${label}</a>`,
  ).join("")}</nav>`;
}

const TAG: Record<Kind, readonly [string, string]> = {
  law: ["Fixed by law", "Paid under a standing law, with no yearly vote. Outside anyone's choice."],
  essential: ["Essential", "Voted each year, and marked essential. It stays with Parliament."],
  open: ["Open", "Voted each year. A filer could move part of its budget."],
};
const tag = (k: Kind) =>
  `<span class="ta-tag ta-${k}" title="${esc(TAG[k][1])}">${TAG[k][0]}</span>`;

const PER_PAGE = 20;

function pager(a: Account, total: number): string {
  const pages = Math.max(Math.ceil(total / PER_PAGE), 1);
  const page = Math.min(a.page, pages);
  if (pages < 2) return "";
  const prev =
    page > 1 ? `<a class="btn sm" href="${esc(href(a, { pg: page - 1 }))}">Previous</a>` : "";
  const next =
    page < pages ? `<a class="btn sm" href="${esc(href(a, { pg: page + 1 }))}">Next</a>` : "";
  return `<div class="ta-pager"><span>Page ${page} of ${pages}</span>${prev}${next}</div>`;
}

function searchForm(a: Account, kinds: boolean, label: string): string {
  const select = kinds
    ? `<label class="ta-sel"><span>Show</span><select name="k">${(
        [
          ["all", "Every line"],
          ["law", "Fixed by law"],
          ["essential", "Essential"],
          ["open", "Open"],
        ] as const
      )
        .map(([v, l]) => `<option value="${v}"${a.filter === v ? " selected" : ""}>${l}</option>`)
        .join("")}</select></label>`
    : "";
  return `<form class="ta-search" method="get" action="${ROUTE}" role="search">${carried(a, ["v", "tax", "on", "prop", "m", "p"])}
<label class="ta-q"><span>${label}</span><input type="search" name="q" value="${esc(a.q)}" placeholder="weather, veterans, housing" /></label>${select}
<button type="submit" class="btn">Search</button></form>`;
}

// ---- 1. the receipt ----------------------------------------------------------

function levelCard(title: string, paid: number, rows: string, note: string): string {
  return `<section class="ta-level"><h3>${title}</h3><p class="ta-big">${money(paid)}</p>${rows}<p class="ta-fine">${note}</p></section>`;
}

const splitRows = (paid: number, parts: ReadonlyArray<readonly [string, number]>) =>
  `<dl class="ta-split">${parts
    .map(([l, share]) => `<div><dt>${l}</dt><dd>${cash(paid * share)}</dd></div>`)
    .join("")}</dl>`;

function receipt(a: Account): string {
  const sum = (k: Kind) =>
    PROGRAMS.filter((p) => p.kind === k).reduce((t, p) => t + costTo(a.tax, p), 0);
  const parts: Array<[string, string, number, string]> = [
    [
      "ta-b-law",
      "Fixed by law",
      sum("law"),
      "72 programs such as Old Age Security and the health transfer",
    ],
    ["ta-b-ess", "Essential", sum("essential"), "3 examples marked in this demo"],
    ["ta-b-open", "Open", sum("open"), "voted each year; part of it could follow your say"],
    [
      "ta-b-int",
      "Internal services",
      (a.tax * INTERNAL) / LISTED,
      "the departments' own finance, staff and computers",
    ],
  ];
  const bar = `<div class="td-bar" role="img" aria-label="${esc(
    parts.map(([, l, v]) => `${l} ${cash(v)}`).join(", "),
  )}">${parts
    .map(
      ([cls, , v]) =>
        `<span class="${cls}" style="flex-grow:${a.tax ? Math.max(v / a.tax, 0).toFixed(4) : 1}"></span>`,
    )
    .join("")}</div>`;
  const legend = `<dl class="ta-leg">${parts
    .map(
      ([cls, l, v, what]) =>
        `<div><dt><span class="td-sw ${cls}" aria-hidden="true"></span>${l}</dt><dd><b>${cash(v)}</b><span>${what}</span></dd></div>`,
    )
    .join("")}</dl>`;

  const federal = `<section class="ta-level ta-wide"><h3>Ottawa</h3><p class="ta-big">${money(a.tax)}</p>${bar}${legend}</section>`;
  const ontario = a.ontario
    ? levelCard(
        "Ontario",
        a.ontario,
        splitRows(a.ontario, ONTARIO),
        "Divided the way Ontario's 2025–26 spending was. Its programs are not gathered here line by line.",
      )
    : `<section class="ta-level ta-empty"><h3>Ontario</h3><p>Add the Ontario tax you paid to see this level.</p></section>`;
  const local = a.property
    ? levelCard(
        "City, region and schools",
        a.property,
        splitRows(a.property, LOCAL),
        "Divided the way one 2025 Niagara Falls bill was. Other cities split differently.",
      )
    : `<section class="ta-level ta-empty"><h3>City, region and schools</h3><p>Add your property tax to see this level.</p></section>`;

  const found = matching(a.q, a.filter);
  const pages = Math.max(Math.ceil(found.length / PER_PAGE), 1);
  const page = Math.min(a.page, pages);
  const shown = found.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const rows = shown
    .map(
      (p) =>
        `<li><div class="ta-what"><b>${esc(p.name)}</b><span>${esc(p.dept)}</span></div><div class="ta-cost"><b>${cash(costTo(a.tax, p))}</b><span>${p.cost < 0 ? "money returned" : `of ${money(p.cost)}`}</span></div>${tag(p.kind)}</li>`,
    )
    .join("");
  const count =
    found.length === PROGRAMS.length
      ? `All ${PROGRAMS.length} programs, largest first`
      : `${found.length} of ${PROGRAMS.length} programs`;
  const list = found.length
    ? `<ol class="ta-list" start="${(page - 1) * PER_PAGE + 1}">${rows}</ol>${pager(a, found.length)}`
    : `<p class="td-n">No program matches. Try one word, such as a department's name.</p>`;

  return `<h2 class="td-h">Where your tax went in 2025–26</h2>
<div class="ta-levels">${federal}${ontario}${local}</div>
<h3 class="ta-h3" id="lines">Ottawa's part, line by line</h3>
<p class="ta-count">${count}. Beside each: what it cost you, and what it cost in all.</p>
${searchForm(a, true, "Search the programs")}
${list}`;
}

function receiptForm(a: Account): string {
  const field = (id: string, name: string, label: string, v: number, hint: string) =>
    `<div class="ta-field"><label for="${id}">${label}</label><span class="td-dollar"><span aria-hidden="true">$</span><input type="number" id="${id}" name="${name}" min="0" step="1" inputmode="numeric" value="${v || ""}" placeholder="0" /></span><small>${hint}</small></div>`;
  return `<form class="td-form ta-form" method="get" action="${ROUTE}" data-live>
<input type="hidden" name="v" value="receipt" />
${field("ta-tax", "tax", "Federal income tax", a.tax, "Line 42000 of your return.")}
${field("ta-on", "on", "Ontario income tax", a.ontario, "Optional.")}
${field("ta-prop", "prop", "Property tax", a.property, "Optional. Renters pay it inside the rent.")}
<div class="td-go"><button type="submit" class="btn primary" data-demo-go>Show where it went</button><a class="btn quiet" href="${ROUTE}">Reset</a></div>
</form>`;
}

// ---- 2. the say ---------------------------------------------------------------

function modeCards(a: Account): string {
  const cards: ReadonlyArray<readonly [Mode, string, string]> = [
    ["parl", "Follow Parliament's budget", "What happens if you skip the page."],
    ["crowd", "Follow the people who chose", "Your share is divided the way theirs was."],
    ["own", "Choose line by line", "Put dollars on any open program."],
  ];
  return `<div class="ta-modes" role="group" aria-label="How to use your share">${cards
    .map(
      ([m, title, what]) =>
        `<a href="${esc(href(a, { m, q: "", pg: 1 }))}" class="ta-mode"${a.mode === m ? ' aria-current="true"' : ""}><span class="ta-radio" aria-hidden="true"></span><b>${title}</b><span>${what}</span></a>`,
    )
    .join("")}</div>`;
}

/** What this taxpayer's own tax put into a program last year, as a sentence.
 *  The choosing page shows it on every line, so a choice starts from what the
 *  person already paid for (the author: adding $50 or $250 felt blind). */
const lastYear = (a: Account, p: Program) =>
  a.tax > 0 ? `Last year, ${cash(costTo(a.tax, p))} of your tax went here.` : "";

/** The whole dollars a "Match last year" button puts on a program: what this
 *  taxpayer's tax paid into it last year. Nothing under a dollar. */
export const matchAmount = (tax: number, p: Program) => Math.round(costTo(tax, p));

function sayParliament(a: Account): string {
  const rows = OPEN.slice(0, 8)
    .map(
      (p) =>
        `<tr><th scope="row">${esc(p.name)}<span class="cs-p">${esc(p.dept)}</span></th>${a.tax > 0 ? `<td>${cash(costTo(a.tax, p))}</td>` : ""}<td>${cash((SHARE * p.cost) / OPEN_TOTAL)}</td></tr>`,
    )
    .join("");
  return `<p class="td-n">Your ${money(SHARE)} is spread over the ${OPEN.length} open programs in the same proportions as Parliament's budget. Nothing changes. These are the eight largest:</p>
<table class="td-t cs-t"><thead><tr><th scope="col">Program</th>${a.tax > 0 ? '<th scope="col">From your tax last year</th>' : ""}<th scope="col">From your share</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function sayCrowd(): string {
  return `<p class="td-n">Your ${money(SHARE)} is divided the way everyone who filled in the page divided theirs. Italy uses this rule for people who make no choice on its tax form.</p>
<p class="td-n">The two rules give different results. Say a quarter of filers fill in the page and none of them funds a program. If everyone else follows Parliament, that program gets 95% of what Parliament planned. If everyone else follows the people who chose, it gets 80%, its floor.</p>
<p class="td-n">This demo has no other filers, so it has no split to follow.</p>`;
}

function sayOwn(a: Account): string {
  const placedTotal = a.placed.reduce((t, x) => t + x.amount, 0);
  const left = SHARE - placedTotal;
  const withLine = (code: string, to: number) =>
    a.placed
      .map((x) => (x.program.code === code ? { ...x, amount: to } : x))
      .filter((x) => x.amount > 0)
      .map((x) => `${x.program.code}.${x.amount}`)
      .join("_");
  const lines = a.placed.length
    ? `<h3 class="ta-h3">Your lines</h3><ol class="ta-list ta-mine">${a.placed
        .map((x) => {
          const million = x.amount * 1e6;
          const less = Math.max(x.amount - 50, 0);
          const more = x.amount + Math.min(50, left);
          const name = esc(x.program.name);
          const same = Math.min(matchAmount(a.tax, x.program), x.amount + left);
          return `<li><div class="ta-what"><b>${name}</b><span>${esc(x.program.dept)}, ${money(x.program.cost)} a year</span>${a.tax > 0 ? `<span class="ta-last">${lastYear(a, x.program)} With your choice, ${cash(costTo(a.tax, x.program) + x.amount)}.</span>` : ""}<span class="ta-if">If a million people did the same: ${money(million)} more, ${pct(million / x.program.cost)} of its budget.</span></div><div class="ta-cost"><b>${money(x.amount)}</b><span>from you</span></div><div class="ta-acts"><a class="btn sm" href="${esc(href(a, { p: withLine(x.program.code, less) }))}" aria-label="$50 less for ${name}">−$50</a>${left > 0 ? `<a class="btn sm" href="${esc(href(a, { p: withLine(x.program.code, more) }))}" aria-label="$50 more for ${name}">+$50</a>` : ""}${same >= 1 && same !== x.amount ? `<a class="btn sm" href="${esc(href(a, { p: withLine(x.program.code, same) }))}" aria-label="Match last year for ${name}: ${money(same)}">Match last year, ${money(same)}</a>` : ""}<a class="btn sm quiet" href="${esc(href(a, { p: withLine(x.program.code, 0) }))}" aria-label="Remove ${name}">Remove</a></div></li>`;
        })
        .join("")}</ol>`
    : `<p class="td-n">You have not placed anything yet. Search below and add a program.</p>`;
  const meter = `<div class="ta-meter"><div class="td-mini"><span style="width:${((placedTotal / SHARE) * 100).toFixed(1)}%"></span></div><p><b>${money(placedTotal)}</b> placed, <b>${money(left)}</b> left. What you leave follows Parliament's budget.</p></div>`;

  const taken = new Set(a.placed.map((x) => x.program.code));
  const found = matching(a.q, "all", OPEN).filter((p) => !taken.has(p.code));
  const pages = Math.max(Math.ceil(found.length / PER_PAGE), 1);
  const page = Math.min(a.page, pages);
  const add = (p: Program, n: number) => {
    const give = Math.min(n, left);
    const next = [
      ...a.placed.map((x) => `${x.program.code}.${x.amount}`),
      `${p.code}.${give}`,
    ].join("_");
    return `<a class="btn sm" href="${esc(href(a, { p: next, pg: 1 }))}" aria-label="Add ${money(give)} to ${esc(p.name)}">Add ${money(give)}</a>`;
  };
  const match = (p: Program) => {
    const give = Math.min(matchAmount(a.tax, p), left);
    if (give < 1) return "";
    const next = [
      ...a.placed.map((x) => `${x.program.code}.${x.amount}`),
      `${p.code}.${give}`,
    ].join("_");
    return `<a class="btn sm primary" href="${esc(href(a, { p: next, pg: 1 }))}" aria-label="Match last year for ${esc(p.name)}: add ${money(give)}">Match last year, ${money(give)}</a>`;
  };
  const rows = found
    .slice((page - 1) * PER_PAGE, page * PER_PAGE)
    .map(
      (p) =>
        `<li><div class="ta-what"><b>${esc(p.name)}</b><span>${esc(p.dept)}, ${money(p.cost)} a year</span>${a.tax > 0 ? `<span class="ta-last">${lastYear(a, p)}</span>` : ""}</div><div class="ta-add">${left > 0 ? `${match(p)}${add(p, 50)}${left > 50 ? add(p, 250) : ""}` : ""}</div></li>`,
    )
    .join("");
  const picker =
    left > 0
      ? `<h3 class="ta-h3" id="add">Add a program</h3>
<p class="ta-count">${found.length} open programs${a.q ? " match" : a.tax > 0 ? ", starting with the ones your tax paid the most into" : ", largest first"}.</p>
${searchForm(a, false, "Search the open programs")}
${found.length ? `<ol class="ta-list ta-pick" start="${(page - 1) * PER_PAGE + 1}">${rows}</ol>${pager(a, found.length)}` : `<p class="td-n">No open program matches. A line fixed by law or marked essential cannot be chosen.</p>`}`
      : `<p class="td-n">Your share is fully placed. Take some off a line to add another.</p>`;
  const floor = `<p class="td-n">Each program you add to keeps its floor as well: in the first year, 80% of last year's budget. A program nobody adds to keeps only the floor, and the floor steps down to 70%, 60% and 50% in the years after.</p>`;
  return `${meter}${lines}${a.placed.length ? floor : ""}${picker}`;
}

function say(a: Account): string {
  const body = a.mode === "own" ? sayOwn(a) : a.mode === "crowd" ? sayCrowd() : sayParliament(a);
  const taxForm = `<form class="ta-hh" method="get" action="${ROUTE}">${carried(a, ["v", "on", "prop", "m", "p"])}
<label for="ta-say-tax">Federal income tax you paid last year</label><span class="td-dollar"><span aria-hidden="true">$</span><input type="number" id="ta-say-tax" name="tax" min="0" step="1" inputmode="numeric" value="${a.tax || ""}" placeholder="0" /></span><button type="submit" class="btn">Update</button></form>`;
  return `<h2 class="td-h">Your say: ${money(SHARE)}</h2>
<p class="td-n ta-lead">Every person who files a return gets the same share, whatever tax they paid. It comes from the ${OPEN.length} open programs, which each keep 80% of last year's budget. The other fifth, ${money(POOL)}, is divided between everyone who files.</p>
${taxForm}
${modeCards(a)}
<div class="ta-pane">${body}</div>`;
}

// ---- 3. what came back --------------------------------------------------------

function back(): string {
  const labels: ReadonlyArray<readonly [string, string]> = [
    ["Gift", "Money or goods given. Nothing is owed back."],
    ["Loan", "Money lent. It is owed back, with or without interest."],
    ["Guarantee", "A promise to pay if someone else does not."],
    ["Investment", "A share bought, or money put in a fund, for a return."],
  ];
  const rows: ReadonlyArray<readonly [string, string, string, string]> = [
    [
      "All support for Ukraine, as Ottawa totals it",
      "over $25.5 billion committed",
      "Gifts, loans and guarantees counted together",
      "Not stated",
    ],
    [
      "Loans to Ukraine outstanding at 31 March 2026",
      "$12.2 billion",
      "Loan: $7.3 billion lent directly, $4.9 billion to be repaid from income on frozen Russian assets",
      "No repayment listed. Debt service is suspended to the end of February 2030",
    ],
    [
      "Military assistance to Ukraine since 2022",
      "$6.5 billion committed",
      "Gift: equipment donated or bought, and training",
      "None expected",
    ],
    [
      "Canada Strong Fund, announced April 2026",
      "$25 billion",
      "Investment",
      "Nothing reported yet",
    ],
  ];
  return `<h2 class="td-h">What came back</h2>
<p class="td-n ta-lead">Every program on the list would carry one of four labels. Once a year, one statement would list each loan, guarantee and investment with what was paid out, what came back and what was written off. No such statement exists today.</p>
<dl class="ta-labels">${labels.map(([l, w]) => `<div><dt>${l}</dt><dd>${w}</dd></div>`).join("")}</dl>
<div class="ta-tiles"><div><b>$341.1 billion</b><span>in loans, investments and advances on Ottawa's books for 2025–26</span></div><div><b>$618.3 billion</b><span>in guarantees outstanding</span></div></div>
<table class="td-t ta-ledger cs-t"><caption>Four lines, from the government's own pages</caption><thead><tr><th scope="col">Line</th><th scope="col">Amount</th><th scope="col">Label</th><th scope="col">What has come back</th></tr></thead><tbody>${rows
    .map(
      ([line, amt, label, came]) =>
        `<tr><th scope="row">${line}</th><td>${amt}</td><td><span class="ta-k">Label: </span>${label}</td><td><span class="ta-k">Came back: </span>${came}</td></tr>`,
    )
    .join("")}</tbody></table>
<p class="td-n">We don't know whether Ottawa's loans and investments have earned or lost money overall. In 2014 the Auditor General could not work out what the rescue of GM and Chrysler had recovered and lost. The ledger is how that would be found out.</p>
<p class="td-n">Gains that have been collected would be shown with your tax and set against the year's borrowing. A payment to each person would be made only in a year with no deficit.</p>`;
}

// ---- 4. the debt line ----------------------------------------------------------

function debt(a: Account): string {
  const n = a.household;
  const rows = DEBT.map(
    ([what, total, each]) =>
      `<tr><th scope="row">${what}</th><td>${total}</td><td>about ${money(each)}</td>${n > 1 ? `<td>about ${money(each * n)}</td>` : ""}</tr>`,
  ).join("");
  const form = `<form class="ta-hh" method="get" action="${ROUTE}"><input type="hidden" name="v" value="debt" />${carried({ ...a, view: "debt" }, ["tax", "on", "prop"])}
<label for="ta-hh">People in your household</label><input type="number" id="ta-hh" name="hh" min="1" max="12" step="1" inputmode="numeric" value="${n}" /><button type="submit" class="btn">Show</button></form>`;
  return `<h2 class="td-h">The debt line</h2>
<p class="td-n ta-lead">What Ottawa borrowed in your name in 2025–26, what it paid in interest on old debt, and what it owes. Each figure is the total divided by everyone in Canada.</p>
${form}
<table class="td-t ta-debt cs-t"><thead><tr><th scope="col"></th><th scope="col">Total</th><th scope="col">For each person</th>${n > 1 ? `<th scope="col">For your household of ${n}</th>` : ""}</tr></thead><tbody>${rows}</tbody></table>
<p class="td-n">Ontario's line for the same year: a deficit of $13.0 billion and $15.5 billion in interest.</p>
<h3 class="ta-h3">The overspending account</h3>
<p class="td-n">The proposal takes Switzerland's rule. Spending has a ceiling set by a formula. Every dollar over it goes into an account, and the account has to be paid back out of later budgets. Its balance would be printed here. Canada has no such account, so this demo has no balance to show.</p>`;
}

// ---- the page ------------------------------------------------------------------

const TITLES: Record<View, string> = {
  receipt: "Where your tax went",
  say: "Your say",
  back: "What came back",
  debt: "The debt line",
};

export function renderTaxAccount(
  q: Record<string, string | undefined>,
  opts: { signedIn?: boolean } = {},
): string {
  const a = account(q);
  const out =
    a.view === "say"
      ? say(a)
      : a.view === "back"
        ? back()
        : a.view === "debt"
          ? debt(a)
          : receipt(a);
  const side = a.view === "receipt" ? receiptForm(a) : "";
  const body = `<div class="td ta">
<header class="td-head">${kindLine("Demo", { href: PIECE, name: "Where your tax goes, line by line" })}
<h1 class="h-display">The tax account</h1>
<p class="dek">The proposal <a class="ulink" href="${PIECE}">Where your tax goes, line by line</a>, laid out as something you could open: where your tax went, where you would send your share, what the government lent and got back, and what it borrowed.</p>
<p class="td-note"><b>A concept, not a government service.</b> No such system exists. The program list and its costs are the federal government's own for 2025–26. Nothing you enter is kept.</p>
</header>
${tabs(a)}
<div class="${side ? "td-grid ta-grid" : "ta-one"}">${side}<section class="td-out ta-out" data-demo-out aria-live="polite" aria-label="${TITLES[a.view]}">${out}</section></div>
<p class="td-foot">How it is worked out. Your federal tax is divided in the same proportions as the ${PROGRAMS.length} programs and the departments' internal services in Treasury Board's data for 2025–26, ${money(LISTED)} in all. Lines paid mostly under standing laws are marked fixed by law. Only three lines are marked essential here, the examples the proposal names: weather forecasts, food safety inspection and the census. The share is a fifth of the open programs' budgets divided by 33 million returns. Sources are in <a class="ulink" href="${PIECE}">the proposal</a>.</p>
</div>`;
  return shell({
    title: `${TITLES[a.view]}: the tax account, a demo`,
    description:
      "The proposal Where your tax goes, line by line, as a working page: where your tax went, down to the federal program, an equal share to place, what Ottawa's loans brought back, and the debt line. A concept, not a government service.",
    path: ROUTE,
    nav: "proposals",
    signedIn: opts.signedIn ?? false,
    noindex: Object.keys(q).length > 0,
    body,
  });
}
