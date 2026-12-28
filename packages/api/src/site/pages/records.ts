// Admin's Records desk (2026-12-22; src/records/shape.ts says what the
// database is). One page to search every federal grant and contribution by
// department, amount, date and words, and one page for a single record.
// Built as a finished page: it works with no script, and on a phone.

import { on } from "../../addons/state";
import { CONTEXT_MAX, type RecordCard } from "../../records/cards";
import { type GrantRecord, filedIn, placeOf } from "../../records/shape";
import {
  type Ask,
  type Found,
  type Loaded,
  type Org,
  PAGE,
  type Row,
  SORTS,
  type Sort,
  sourceUrl,
} from "../../records/store";
import { esc, shell } from "../layout";
import { X_LIMIT, countedLength } from "../share";
import { adminFrame, adminHead } from "./admin-frame";
import { searchBack } from "./clips-tabs";

/** Where the job that reloads the file is started. */
export const REFRESH_URL =
  "https://github.com/crystalford/canopticon/actions/workflows/records-load.yml";

// ---- words ------------------------------------------------------------------

/** Dollars as a person would say them: "$100 million", "$1.25 billion",
 *  "$74,741". Three figures at most above a million. */
export function money(v: number | null): string {
  if (v === null) return "No amount given";
  const sign = v < 0 ? "−" : "";
  const a = Math.abs(v);
  const short = (n: number) => String(Number(n.toPrecision(3)));
  if (a >= 1e9) return `${sign}$${short(a / 1e9)} billion`;
  if (a >= 1e6) return `${sign}$${short(a / 1e6)} million`;
  return `${sign}$${Math.round(a).toLocaleString("en-CA")}`;
}

/** Dollars to the cent where there are cents: "$100,000,000". */
export function exact(v: number | null): string {
  if (v === null) return "";
  const cents = Math.round(Math.abs(v) * 100) % 100 !== 0;
  return `${v < 0 ? "−" : ""}$${Math.abs(v).toLocaleString("en-CA", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function day(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

const dates = (start: string, end: string) =>
  start && end
    ? `${day(start)} to ${day(end)}`
    : start
      ? `from ${day(start)}`
      : end
        ? `to ${day(end)}`
        : "";

export const KINDS: Record<string, string> = {
  G: "Grant",
  C: "Contribution",
  O: "Other transfer payment",
};

/** The government's own names for who a recipient is. */
export const RECIPIENT_TYPES: Record<string, string> = {
  A: "Indigenous recipient",
  F: "For-profit organization",
  G: "Government",
  I: "International (non-government)",
  N: "Not-for-profit organization or charity",
  O: "Other",
  P: "Individual or sole proprietorship",
  S: "Academia",
};

const place = placeOf;

/** The fiscal quarter a record was filed for, from its reference number. */
export const quarterOf = (ref: string): string => {
  const at = filedIn(ref);
  const quarter = ["first", "second", "third", "fourth"][(at % 10) - 1];
  return at && quarter ? `Filed for the ${quarter} quarter of ${Math.floor(at / 10)}` : "";
};
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

// ---- the ask ----------------------------------------------------------------

export const AMOUNTS: ReadonlyArray<[number, string]> = [
  [100_000, "$100,000 or more"],
  [1_000_000, "$1 million or more"],
  [10_000_000, "$10 million or more"],
  [50_000_000, "$50 million or more"],
  [100_000_000, "$100 million or more"],
  [1_000_000_000, "$1 billion or more"],
];

const SORT_NAMES: Record<Sort, string> = {
  largest: "Largest first",
  newest: "Newest first",
  smallest: "Smallest first",
  oldest: "Oldest first",
};

export interface When {
  id: string;
  name: string;
  from: string;
  to: string;
}

/** The periods offered, worked out from today: the federal fiscal year runs
 *  from 1 April to 31 March. */
export function periods(today: string): When[] {
  const y = Number(today.slice(0, 4));
  const fy = today.slice(5) >= "04-01" ? y : y - 1;
  const fiscal = (start: number, id: string, lead: string): When => ({
    id,
    name: `${lead} (${start}–${String(start + 1).slice(2)})`,
    from: `${start}-04-01`,
    to: `${start + 1}-03-31`,
  });
  return [
    fiscal(fy, "fy", "This fiscal year"),
    fiscal(fy - 1, "fy-1", "Last fiscal year"),
    { id: "y", name: String(y), from: `${y}-01-01`, to: `${y}-12-31` },
    { id: "y-1", name: String(y - 1), from: `${y - 1}-01-01`, to: `${y - 1}-12-31` },
  ];
}

/** What the page was asked, read from its address. `when` is a period's id;
 *  exact dates win over it. */
export function askOf(
  query: (k: string) => string | undefined,
  today: string,
): Ask & { when?: string } {
  const text = (k: string) => (query(k) ?? "").trim();
  const ask: Ask & { when?: string } = {};
  if (text("q")) ask.q = text("q").slice(0, 120);
  if (text("org")) ask.org = text("org").slice(0, 40);
  const min = Number(text("min"));
  if (text("min") && Number.isFinite(min) && min > 0) ask.min = min;
  const kind = text("kind").toUpperCase();
  if (kind === "G" || kind === "C") ask.kind = kind;
  const sort = text("sort") as Sort;
  if (SORTS.includes(sort)) ask.sort = sort;
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  const when = periods(today).find((p) => p.id === text("when"));
  if (iso.test(text("from")) || iso.test(text("to"))) {
    if (iso.test(text("from"))) ask.from = text("from");
    if (iso.test(text("to"))) ask.to = text("to");
  } else if (when) {
    ask.when = when.id;
    ask.from = when.from;
    ask.to = when.to;
  }
  const page = Number(text("page"));
  if (Number.isInteger(page) && page > 1) ask.page = page;
  return ask;
}

/** The page's address for an ask, with some of it changed or dropped. */
export function hrefOf(
  ask: Ask & { when?: string },
  change: Record<string, string | number | undefined> = {},
): string {
  const all: Record<string, string | number | undefined> = {
    q: ask.q,
    org: ask.org,
    min: ask.min,
    kind: ask.kind,
    when: ask.when,
    from: ask.when ? undefined : ask.from,
    to: ask.when ? undefined : ask.to,
    sort: ask.sort && ask.sort !== "largest" ? ask.sort : undefined,
    page: ask.page,
    ...change,
  };
  const parts = Object.entries(all)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return `/admin/records${parts.length ? `?${parts.join("&")}` : ""}`;
}

/** A record's page. `story` is the story it was opened from, so the page leads
 *  back there and a card made on it belongs to that story. */
export const recordHref = (org: string, ref: string, story = "") =>
  `/admin/records/record?org=${encodeURIComponent(org)}&ref=${encodeURIComponent(ref)}${story ? `&for=${encodeURIComponent(story)}` : ""}`;

// ---- the search page --------------------------------------------------------

export interface RecordsPage {
  at: Loaded | null;
  ask: Ask & { when?: string };
  orgs: Org[];
  found: Found | null;
  today: string;
  /** Why the database could not answer, in its own words. */
  error?: string;
  /** How many cards have been made. */
  cards?: number;
}

function option(
  value: string | number,
  name: string,
  current: string | number | undefined,
): string {
  return `<option value="${esc(String(value))}"${String(current ?? "") === String(value) ? " selected" : ""}>${esc(name)}</option>`;
}

function form(p: RecordsPage): string {
  const { ask } = p;
  const exactDates = !ask.when && (ask.from || ask.to);
  const set = !!(ask.org || ask.min || ask.when || ask.kind || ask.sort || exactDates);
  const whenOptions = periods(p.today)
    .map((w) => option(w.id, w.name, ask.when))
    .join("");
  return `<form class="adm-card rc-ask" method="get" action="/admin/records" role="search">
<div class="rc-q"><label class="rc-vh" for="rc-q">Search the records</label><input id="rc-q" type="search" name="q" value="${esc(ask.q ?? "")}" placeholder="A recipient, a program, or words in the description" autocomplete="off"><button class="btn primary tall" type="submit">Search</button></div>
<details class="rc-d"${set ? " open" : ""}><summary>Filters and order</summary><div class="rc-f">
<label><span>Department</span><select name="org">${option("", "Every department", ask.org)}${p.orgs.map((o) => option(o.org, o.title, ask.org)).join("")}</select></label>
<label><span>Amount</span><select name="min">${option("", "Any amount", ask.min)}${AMOUNTS.map(([v, name]) => option(v, name, ask.min)).join("")}</select></label>
<label><span>Started</span><select name="when">${option("", exactDates ? "The dates below" : "Any time", ask.when)}${whenOptions}</select></label>
<label><span>Kind</span><select name="kind">${option("", "Grants and contributions", ask.kind)}${option("G", "Grants", ask.kind)}${option("C", "Contributions", ask.kind)}</select></label>
<label><span>Order</span><select name="sort">${SORTS.map((s) => option(s, SORT_NAMES[s], ask.sort ?? "largest")).join("")}</select></label>
<label><span>Started on or after</span><input type="date" name="from" value="${esc(ask.when ? "" : (ask.from ?? ""))}"></label><label><span>Started on or before</span><input type="date" name="to" value="${esc(ask.when ? "" : (ask.to ?? ""))}"></label></div><p>Exact dates are used in place of the Started choice.</p></details>
</form>`;
}

/** What is being asked, as chips that each take one part away. */
function chips(p: RecordsPage): string {
  const { ask } = p;
  const out: Array<[string, string]> = [];
  if (ask.q) out.push([`“${ask.q}”`, hrefOf(ask, { q: undefined, page: undefined })]);
  if (ask.org)
    out.push([
      p.orgs.find((o) => o.org === ask.org)?.title ?? ask.org,
      hrefOf(ask, { org: undefined, page: undefined }),
    ]);
  if (ask.min)
    out.push([
      AMOUNTS.find(([v]) => v === ask.min)?.[1] ?? `${money(ask.min)} or more`,
      hrefOf(ask, { min: undefined, page: undefined }),
    ]);
  const when = periods(p.today).find((w) => w.id === ask.when);
  if (when)
    out.push([
      /^\d/.test(when.name)
        ? `Started in ${when.name}`
        : `Started ${when.name.charAt(0).toLowerCase()}${when.name.slice(1)}`,
      hrefOf(ask, { when: undefined, page: undefined }),
    ]);
  else if (ask.from || ask.to)
    out.push([
      `Started ${dates(ask.from ?? "", ask.to ?? "")}`,
      hrefOf(ask, { from: undefined, to: undefined, page: undefined }),
    ]);
  if (ask.kind)
    out.push([`${KINDS[ask.kind]}s`, hrefOf(ask, { kind: undefined, page: undefined })]);
  if (!out.length) return "";
  return `<p class="rc-chips">${out
    .map(
      ([name, href]) =>
        `<a class="rc-chip" href="${esc(href)}" title="Remove">${esc(name)}<span aria-hidden="true">×</span><span class="rc-vh"> (remove)</span></a>`,
    )
    .join("")}<a class="rc-clear" href="/admin/records">Clear all</a></p>`;
}

export function rowHtml(r: Row): string {
  const words = r.title || r.description || r.program;
  const meta = [
    r.org_title,
    r.title && r.program && r.program !== r.title ? r.program : "",
    dates(r.start, r.end),
    place(r),
    r.amendments ? `updated ${times(r.amendments)}` : "",
  ].filter(Boolean);
  return `<li><a class="rc-row" href="${esc(recordHref(r.org, r.ref))}"><span class="rc-amt${r.value === null ? " none" : ""}">${esc(money(r.value))}</span><span class="rc-who">${esc(r.recipient || "No recipient named")}</span><span class="rc-what">${esc(words)}</span><span class="rc-meta">${meta.map((m) => `<span>${esc(m)}</span>`).join("")}</span></a></li>`;
}

function results(p: RecordsPage): string {
  const f = p.found;
  if (!f) return "";
  const asked = Object.keys(p.ask).some((k) => k !== "sort" && k !== "page");
  if (!f.count)
    return `<section class="adm-card rc-none"><h2>No record matches</h2><p>Nothing in the file matches all of that. Take one part away, or try fewer words: every word typed has to appear in the record.</p></section>`;
  const first = (f.page - 1) * PAGE + 1;
  const last = first + f.rows.length - 1;
  const head = `<header class="rc-sum"><h2>${f.count.toLocaleString("en-CA")} ${f.count === 1 ? "record" : "records"}${asked ? "" : " in all"}</h2><p>${esc(money(f.total))} in total${f.count > PAGE ? ` · showing ${first.toLocaleString("en-CA")} to ${last.toLocaleString("en-CA")}` : ""}</p></header>`;
  const pager =
    f.page > 1 || f.more
      ? `<nav class="rc-pg" aria-label="Pages">${f.page > 1 ? `<a class="btn" href="${esc(hrefOf(p.ask, { page: f.page > 2 ? f.page - 1 : undefined }))}">Previous ${PAGE}</a>` : "<span></span>"}${f.more ? `<a class="btn" href="${esc(hrefOf(p.ask, { page: f.page + 1 }))}">Next ${PAGE}</a>` : ""}</nav>`
      : "";
  return `<section class="rc-res">${head}<ol class="rc-list" start="${first}">${f.rows.map(rowHtml).join("")}</ol>${pager}</section>`;
}

function notLoaded(error?: string): string {
  return `<section class="adm-card rc-none"><h2>Nothing is loaded yet</h2><p>The desk reads Canopticon's own copy of the Government of Canada's grants and contributions file, about 1.4 million rows. A job on GitHub downloads the file and loads it; it takes a while, and the desk fills in when it finishes.</p><p><a class="btn primary" href="${REFRESH_URL}" rel="noopener">Open the loading job on GitHub</a></p>${error ? `<p class="rc-err">The database said: ${esc(error)}</p>` : ""}</section>`;
}

export function renderRecords(p: RecordsPage): string {
  const line = p.at
    ? `${p.at.rows.toLocaleString("en-CA")} federal grants and contributions, from the Government of Canada's own file${p.at.loaded ? `, loaded ${esc(day(p.at.loaded))}` : ""}.`
    : "Federal grants and contributions, from the Government of Canada's own file.";
  const head = `${searchBack()}${adminHead(
    "What was paid",
    line,
    `${p.cards && on("cards") ? `<a class="btn" href="/admin/records/cards">Cards (${p.cards})</a>` : ""}${p.at ? `<a class="btn" href="${REFRESH_URL}" rel="noopener" title="Starts on GitHub: the job downloads the file again and reloads it">Refresh</a>` : ""}`,
  )}`;
  const body = p.at
    ? `${form(p)}${chips(p)}${p.error ? `<section class="adm-card rc-none"><h2>The search did not run</h2><p class="rc-err">${esc(p.error)}</p><p>If the file is being reloaded right now, the database is busy until it finishes. Try again in a few minutes.</p></section>` : results(p)}`
    : notLoaded(p.error);
  return shell({
    title: "Records",
    description: "Admin: federal grants and contributions.",
    path: "/admin/records",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("search", `${head}${body}`),
  });
}

// ---- one record -------------------------------------------------------------

export interface RecordPage {
  record: GrantRecord | null;
  same: Row[];
  /** The record's card, if one has been made. */
  card?: RecordCard | null;
  flash?: { error?: string | undefined; done?: string | undefined };
  /** What was typed, when a save was refused. */
  typed?: { context?: string | undefined; piece?: string | undefined };
  /** The story it was opened from. */
  story?: { slug: string; title: string } | null;
}

export const cardPng = (org: string, ref: string, v = "") =>
  `/admin/records/card.png?org=${encodeURIComponent(org)}&ref=${encodeURIComponent(ref)}${v ? `&v=${encodeURIComponent(v)}` : ""}`;

/** A file name for a downloaded card. */
export const cardFile = (ref: string) =>
  `canopticon-record-${ref
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()}.png`;

/** The record's card: the picture once there is one, and the two things the
 *  author writes. Everything else on the card comes from the record. */
/** The words to post a card with: what the record says, then what he wrote.
 *  Pure. */
export function cardPost(r: GrantRecord, context: string): string {
  const when = r.start ? `, from ${day(r.start)}` : "";
  const says = `${money(r.value)} to ${r.recipient || "a recipient the record does not name"}, ${r.orgTitle}${when}.`;
  // His line is on the picture already, so it is left out when it would run
  // past what X takes.
  const both = context ? `${says}\n\n${context}` : says;
  return countedLength(both) <= X_LIMIT ? both : says;
}

/** Sending a card out: the words, and the networks that open with them
 *  filled in. He adds the picture and presses Post there. */
function sendCard(r: GrantRecord, card: RecordCard): string {
  const text = cardPost(r, card.context);
  const q = encodeURIComponent(text);
  const to = [
    ["X", `https://x.com/intent/post?text=${q}`],
    ["Threads", `https://www.threads.net/intent/post?text=${q}`],
    ["Bluesky", `https://bsky.app/intent/compose?text=${q}`],
  ]
    .map(
      ([n, h]) => `<a class="btn" href="${esc(h ?? "")}" target="_blank" rel="noopener">${n}</a>`,
    )
    .join("");
  return `<div class="rc-send"><h3>Send it out</h3><p class="rc-quiet first">Download the picture, open a network, and add the picture there. The words are filled in; change them before you post.</p><label class="vh" for="rc-post">The post</label><textarea id="rc-post" rows="5" readonly>${esc(text)}</textarea><p class="rc-acts"><button type="button" class="btn" data-copy-target="rc-post">Copy the words</button>${to}</p></div>`;
}

function cardSection(r: GrantRecord, p: RecordPage): string {
  const card = p.card ?? null;
  const context = p.typed?.context ?? card?.context ?? "";
  const piece = p.typed?.piece ?? card?.piece ?? "";
  const hidden = `<input type="hidden" name="org" value="${esc(r.org)}"><input type="hidden" name="ref" value="${esc(r.ref)}">${p.story ? `<input type="hidden" name="for" value="${esc(p.story.slug)}">` : ""}`;
  const picture = card
    ? `<figure class="rc-card"><img src="${esc(cardPng(r.org, r.ref, card.updatedAt))}" width="1200" height="675" alt="The card: ${esc(money(r.value))} to ${esc(r.recipient)}${card.context ? `. ${esc(card.context)}` : ""}"><figcaption><a class="btn primary" href="${esc(cardPng(r.org, r.ref, card.updatedAt))}" download="${esc(cardFile(r.ref))}">Download the picture</a>${card.piece ? `<a class="btn" href="${esc(card.piece)}">Open the piece it goes with</a>` : ""}</figcaption></figure>${sendCard(r, card)}`
    : "";
  return `<section class="adm-card rc-make" id="card"><h2>${card ? "The card" : "Make a card"}</h2>${card ? "" : `<p class="rc-quiet first">A picture of this record to post: the amount, the recipient, the department and the dates come from the record. You write one thing, what the record leaves out.</p>`}${picture}${card ? "<h3>Change the card</h3>" : ""}<form method="post" action="/op/records/card" class="rc-cf">${hidden}<label><span>What the record leaves out</span><textarea name="context" rows="3" maxlength="${CONTEXT_MAX}" placeholder="One or two plain sentences. About 200 characters fit on the card.">${esc(context)}</textarea></label><label><span>The piece it goes with, if there is one</span><input type="text" name="piece" value="${esc(piece)}" placeholder="/essays/the-name" autocomplete="off"></label><p class="rc-acts"><button class="btn primary" type="submit">${card ? "Save the changes" : "Make the card"}</button></p></form>${card ? `<form method="post" action="/op/records/card/remove" class="rc-rm">${hidden}<button class="btn warn" type="submit">Remove the card</button></form>` : ""}</section>`;
}

function fact(name: string, value: string, raw = false): string {
  return value ? `<div><dt>${esc(name)}</dt><dd>${raw ? value : esc(value)}</dd></div>` : "";
}

export function renderRecord(p: RecordPage): string {
  const r = p.record;
  const back = p.story
    ? `<p class="rc-back"><a href="/admin/stories/${esc(p.story.slug)}">‹ ${esc(p.story.title)}</a></p>`
    : `<p class="rc-back"><a href="/admin/records">‹ What was paid</a></p>`;
  if (!r) {
    return shell({
      title: "Record not found",
      description: "Admin: a federal grant or contribution.",
      path: "/admin/records/record",
      noindex: true,
      signedIn: true,
      app: true,
      mainClass: "adm-page",
      body: adminFrame(
        "search",
        `${back}<section class="adm-card rc-none"><h2>That record is not in the file</h2><p>A record is found by its department and reference number. It may have been withdrawn since the file was last loaded.</p></section>`,
      ),
    });
  }
  const flash = p.flash?.error
    ? `<div class="adm-flash bad">${esc(p.flash.error)}</div>`
    : p.flash?.done
      ? `<div class="adm-flash">${esc(p.flash.done)}</div>`
      : "";
  const source = sourceUrl(r.org, r.ref);
  const top = `<header class="rc-top"><p class="rc-kind">${esc(KINDS[r.kind] ?? "Transfer payment")} · ${esc(r.orgTitle)}</p><p class="rc-big${r.value === null ? " none" : ""}">${esc(money(r.value))}</p>${r.value !== null && exact(r.value) !== money(r.value) ? `<p class="rc-exact">${esc(exact(r.value))}</p>` : ""}<h1>${esc(r.recipient || "No recipient named")}</h1>${r.title && r.title !== r.agreementNumber ? `<p class="rc-title">${esc(r.title)}</p>` : ""}<p class="rc-acts"><a class="btn" href="${esc(source)}" rel="noopener">See it on the government's site</a></p></header>`;

  const facts = `<section class="adm-card"><h2>The record</h2><dl class="rc-dl">${[
    fact("Recipient", r.recipient),
    fact("Also known as", r.recipientOp && r.recipientOp !== r.recipient ? r.recipientOp : ""),
    fact("Recipient type", RECIPIENT_TYPES[r.recipientType] ?? ""),
    fact("Where", place(r)),
    fact("Department", r.orgTitle),
    fact("Program", r.program),
    fact("Dates", dates(r.start, r.end)),
    fact("Amount", r.value === null ? "No amount given" : exact(r.value)),
    fact("Kind", KINDS[r.kind] ?? ""),
    fact("Agreement number", r.agreementNumber),
    fact("Reference number", r.ref),
  ].join("")}</dl></section>`;

  const says = [
    r.description ? `<h3>Description</h3><p>${esc(r.description)}</p>` : "",
    r.results ? `<h3>Expected results</h3><p>${esc(r.results)}</p>` : "",
    r.more ? `<h3>Additional information</h3><p>${esc(r.more)}</p>` : "",
  ].join("");
  const text = says
    ? `<section class="adm-card rc-says"><h2>What the record says</h2>${says}</section>`
    : `<section class="adm-card rc-says"><h2>What the record says</h2><p class="rc-quiet">The department filed no description with this record.</p></section>`;

  const amended = r.history.length
    ? `<section class="adm-card"><h2>Updated ${times(r.amendments)}</h2><table class="rc-t"><thead><tr><th>Version</th><th>Dated</th><th>Amount filed</th></tr></thead><tbody>${r.history
        .map(
          ([n, d, v, ref], i) =>
            `<tr><td>${i === 0 ? "As first filed" : n === 0 ? "Filed again" : `Amendment ${n}`}</td><td>${esc(day(d) || quarterOf(ref ?? "") || (i === 0 ? day(r.start) : "No date given"))}</td><td>${esc(v === null ? "No amount given" : exact(v))}</td></tr>`,
        )
        .join(
          "",
        )}</tbody></table><p class="rc-quiet">Each row is what the department filed. Most departments file the new total each time, and the record shows the latest. Five file only the change: Indigenous Services, Crown-Indigenous Relations, Public Health, Women and Gender Equality, and the northern economic agency.</p></section>`
    : "";

  const same = p.same.length
    ? `<section class="adm-card"><h2>Other records for this recipient</h2><ol class="rc-list in">${p.same.map(rowHtml).join("")}</ol><p><a class="btn sm" href="${esc(hrefOf({ q: r.recipient }))}">Search for this recipient</a></p></section>`
    : "";

  return shell({
    title: `${r.recipient || "Record"}: ${money(r.value)}`,
    description: "Admin: a federal grant or contribution.",
    path: "/admin/records/record",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame(
      "search",
      `${back}${flash}${top}${on("cards") ? cardSection(r, p) : ""}${facts}${text}${amended}${same}`,
    ),
  });
}

// ---- the cards made ---------------------------------------------------------

export function renderCards(
  cards: RecordCard[],
  flash: { done?: string | undefined } = {},
): string {
  const head = adminHead(
    "Cards",
    "Pictures made from single records. Each shows the record and what it leaves out.",
  );
  const back = `<p class="rc-back"><a href="/admin/records">‹ What was paid</a></p>`;
  const list = cards.length
    ? `<ul class="rc-cards">${cards
        .map(
          (c) =>
            `<li><a href="${esc(recordHref(c.org, c.ref))}#card"><img loading="lazy" src="${esc(cardPng(c.org, c.ref, c.updatedAt))}" width="1200" height="675" alt="${esc(money(c.record.value))} to ${esc(c.record.recipient)}"></a><p class="rc-cw">${esc(c.record.recipient)}</p><p class="rc-cm">${esc(money(c.record.value))} · ${esc(c.record.orgTitle)} · made ${esc(day(c.createdAt.slice(0, 10)))}</p><p class="rc-acts"><a class="btn sm primary" href="${esc(cardPng(c.org, c.ref, c.updatedAt))}" download="${esc(cardFile(c.ref))}">Download</a><a class="btn sm" href="${esc(recordHref(c.org, c.ref))}#card">Change it</a>${c.piece ? `<a class="btn sm" href="${esc(c.piece)}">The piece</a>` : ""}</p></li>`,
        )
        .join("")}</ul>`
    : `<section class="adm-card rc-none"><h2>No cards yet</h2><p>Open a record and choose Make a card.</p><p><a class="btn primary" href="/admin/records">Search the records</a></p></section>`;
  return shell({
    title: "Cards",
    description: "Admin: cards made from federal records.",
    path: "/admin/records/cards",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame(
      "search",
      `${back}${head}${flash.done ? `<div class="adm-flash">${esc(flash.done)}</div>` : ""}${list}`,
    ),
  });
}
