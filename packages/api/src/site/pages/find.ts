// /admin/search (2026-12-24, step 3 of docs/admin-plan.md): one box over
// everything the site can look through. All shows the best few of each part,
// each with what can be done with it; a part on its own shows the rest. The
// two pages that were here before (What was paid, What was said) are the
// fuller searches of their part, with their own filters.

import { on } from "../../addons/state";
import { dayWords, setting } from "../../clips/data";
import type { HansardHit } from "../../clips/hansard";
import { hansardLink } from "../../clips/hansard";
import { stretchFor } from "../../clips/library";
import { excerpt, momentHref, searchedWords } from "../../clips/said";
import { runTime } from "../../clips/shelf";
import { type AllFound, MOST, type Part, type VideoHit, partOn, yoursCount } from "../../find/all";
import type { Row } from "../../records/store";
import { type KeepKind, moneyRef, videoRef } from "../../story/store";
import { type Fact, ended } from "../../write/facts";
import { esc, shell } from "../layout";
import { kindLabel, longDate } from "../theme";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";
import { money, recordHref } from "./records";
import { marked } from "./said";

const FEW = 4;

const NAMES: Record<Part, string> = {
  money: "Money",
  house: "In the House",
  video: "Recordings",
  facts: "Checked facts",
  yours: "Yours",
};

/** What each part looks through, for the page before anything is typed. */
export interface FindSize {
  payments: number;
  answers: number;
  since: string;
  recordings: number;
  facts?: { facts: number; reports: number };
}

const n = (x: number) => x.toLocaleString("en-CA");
const many = (x: number) => (x >= MOST ? `${MOST}+` : n(x));
const hrefOf = (q: string, part?: Part, keeping = "") =>
  `/admin/search?q=${encodeURIComponent(q)}${part ? `&in=${part}` : ""}${keeping ? `&for=${keeping}` : ""}`;

/** The story things are being kept for, and what it has. */
export interface KeepingFor {
  slug: string;
  title: string;
  kept: Set<string>;
  names: string[];
}

/** Keep, on a thing found: for the story being kept for, or the page that asks
 *  which one. */
function keepOf(kind: KeepKind, ref: string, q: string, only: Part | undefined, k?: KeepingFor) {
  const part = only ?? "";
  if (!k)
    return `<a href="/admin/stories/keep?${esc(new URLSearchParams({ kind, ref, q, ...(part ? { in: part } : {}) }).toString())}" class="btn sm">Keep for a story</a>`;
  const on = k.kept.has(`${kind}-${ref}`);
  const f = { from: "search", kind, ref, q, in: part, ...(on ? { drop: "1" } : {}) };
  return `<form method="post" action="/op/stories/${esc(k.slug)}/keep" id="k-${esc(encodeURIComponent(`${kind}-${ref}`))}">${Object.entries(
    f,
  )
    .map(([n, v]) => `<input type="hidden" name="${n}" value="${esc(v)}">`)
    .join(
      "",
    )}<button type="submit" class="btn sm${on ? " kept" : ""}"${on ? ' title="Press to let it go"' : ""}>${on ? "Kept" : "Keep"}</button></form>`;
}

export const row = (title: string, meta: string, acts: string, cls = "") =>
  `<li class="fd-r${cls ? ` ${cls}` : ""}"><div class="fd-b"><p class="fd-t">${title}</p><p class="fd-m">${meta}</p></div>${acts ? `<div class="fd-a">${acts}</div>` : ""}</li>`;

const post = (
  action: string,
  fields: Record<string, string | number>,
  label: string,
  back = "search",
) =>
  `<form method="post" action="${action}">${Object.entries({ ...fields, back })
    .map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(String(v))}">`)
    .join("")}<button type="submit" class="btn sm">${esc(label)}</button></form>`;

/** `more` is what else can be done with it, before its own button. */
export function moneyRow(r: Row, more = "", story = ""): string {
  const href = recordHref(r.org, r.ref, story);
  const what = r.title || r.description || r.program;
  return row(
    `<a href="${esc(href)}"><span class="fd-amt">${esc(money(r.value))}</span> ${esc(r.recipient || "No recipient named")}</a>`,
    [
      r.org_title,
      what ? (what.length > 110 ? `${what.slice(0, 110).replace(/\s+\S*$/, "")}…` : what) : "",
      r.start ? `Started ${longDate(r.start)}` : "",
    ]
      .filter(Boolean)
      .map(esc)
      .join(". "),
    `${more}<a href="${esc(href)}" class="btn sm">Open</a>`,
  );
}

/** Finds the video of something said in the House, and cuts it. */
export const findButton = (item: string, q: string, back?: string): string =>
  on("clips") ? post("/op/admin/clips/library/hansard", { item, q }, "Find the video", back) : "";

/** Cuts a moment, or opens the clip already cut over it. */
export function cutButton(h: VideoHit, q: string, back?: string): string {
  if (h.clip) return `<a href="/admin/clips/${esc(h.clip.id)}" class="btn sm">Open the clip</a>`;
  if (!on("clips")) return "";
  const st = stretchFor(h);
  return post(
    "/op/admin/clips/library/cut",
    { source: h.source_id, from: st.from, to: st.to, q },
    `Cut it, ${runTime(st.to - st.from)}`,
    back,
  );
}

export function houseRow(
  h: HansardHit,
  words: string[],
  q: string,
  more = "",
  back?: string,
): string {
  const who = [h.name, h.detail, h.party].filter(Boolean).map(esc).join(", ");
  const fr = h.lang === "FR" ? " Said in French; this is Hansard's translation." : "";
  return row(
    `“${marked(excerpt(h.text, words, 260), words)}”`,
    `<b>${who}</b>${who.endsWith(".") ? "" : "."} Question Period, ${esc(dayWords(h.day))}${h.subject ? `, on ${esc(h.subject)}` : ""}.${fr} <a href="${esc(hansardLink(h))}" rel="noopener" class="ulink">Read it in Hansard</a>`,
    `${more}${h.lang === "FR" ? "" : findButton(h.item_id, q, back)}`,
    "said",
  );
}

export function videoRow(
  h: VideoHit,
  words: string[],
  q: string,
  more = "",
  back?: string,
): string {
  const where = setting({ source: h.source, source_title: h.title, reasons: "" });
  const at = momentHref(h.source, h.page_url, h.t);
  return row(
    `“${marked(h.text, words)}”`,
    `<b>${h.speaker ? `${esc(h.speaker)}${h.party ? `, ${esc(h.party)}` : ""}` : "Speaker not named"}</b>. ${esc(where.charAt(0).toUpperCase() + where.slice(1))}, ${esc(dayWords(h.day))}.${at ? ` <a href="${esc(at)}" rel="noopener" class="ulink">Full recording</a>` : ""}`,
    `${more}${cutButton(h, q, back)}`,
    "said",
  );
}

/** A cut asked for while searching for a story belongs to that story. */
const backOf = (k?: KeepingFor | null) => (k ? `story:${k.slug}:search` : undefined);

/** One part: its heading with how many, its rows, and the way to the rest. */
function part(p: Part, count: string, rows: string[], more: string, under = ""): string {
  return `<section class="adm-card fd-s" aria-labelledby="fd-${p}"><div class="fd-h"><h2 id="fd-${p}">${NAMES[p]}</h2>${count ? `<span>${count}</span>` : ""}</div><ul class="fd-l">${rows.join("")}</ul>${under}${more}</section>`;
}

const all = (href: string, label: string) =>
  `<p class="fd-all"><a href="${esc(href)}" class="ulink">${esc(label)}</a></p>`;

function moneyPart(f: AllFound, only: Part | undefined, k?: KeepingFor): string {
  const m = f.money;
  if (!m?.count) return "";
  const list = m.rows.slice(0, only ? 30 : FEW);
  const total = `${n(m.count)} ${m.count === 1 ? "grant or contribution" : "grants and contributions"}, ${money(m.total)} in all`;
  const rest =
    m.count > list.length || only
      ? all(
          `/admin/records?q=${encodeURIComponent(f.q)}`,
          only ? "Narrow these by department, amount or date" : `All ${n(m.count)}, with filters`,
        )
      : "";
  // Where only some hold the words side by side, those lead.
  const order =
    m.together && m.together < m.count
      ? `${n(m.together)} with the words together first`
      : "largest first";
  return part(
    "money",
    `${total}, ${order}`,
    list.map((r) => moneyRow(r, keepOf("money", moneyRef(r), f.q, only, k), k?.slug)),
    rest,
  );
}

function housePart(f: AllFound, words: string[], only: Part | undefined, k?: KeepingFor): string {
  const h = f.house;
  if (!h?.length) return "";
  const list = h.slice(0, only ? MOST : FEW);
  return part(
    "house",
    `${many(h.length)} ${h.length === 1 ? "answer" : "answers"}, best match first`,
    list.map((x) => houseRow(x, words, f.q, keepOf("house", x.item_id, f.q, only, k), backOf(k))),
    only
      ? all(
          `/admin/clips/library?in=hansard&q=${encodeURIComponent(f.q)}`,
          "Narrow these to one member",
        )
      : h.length > list.length
        ? all(hrefOf(f.q, "house", k?.slug), "More from the House")
        : "",
  );
}

function videoPart(f: AllFound, words: string[], only: Part | undefined, k?: KeepingFor): string {
  const v = f.video;
  if (!v?.length) return "";
  const list = v.slice(0, only ? MOST : FEW);
  return part(
    "video",
    `${many(v.length)} ${v.length === 1 ? "moment" : "moments"}, best match first`,
    list.map((x) => videoRow(x, words, f.q, keepOf("video", videoRef(x), f.q, only, k), backOf(k))),
    !only && v.length > list.length
      ? all(hrefOf(f.q, "video", k?.slug), "More from the recordings")
      : "",
  );
}

const siteName = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
/** What the research found, with its source, its report, and what stands
 *  against it. */
function factRow(x: Fact, words: string[], q: string): string {
  const other = (l: Fact["links"][number]) =>
    `<span class="fd-x"><b>${l.how === "disagrees" ? "Another source disagrees" : l.newer ? "A newer figure" : "It replaced"}</b>: ${esc(ended(l.claim))} <a href="${esc(l.url)}" rel="noopener" class="ulink">${esc(siteName(l.url))}</a>, ${esc(longDate(l.on))}. ${esc(ended(l.why))}</span>`;
  return row(
    marked(x.claim, words),
    `“${marked(excerpt(x.quote, words, 320), words)}” <a href="${esc(x.url)}" rel="noopener" class="ulink">${esc(x.title.length > 90 ? siteName(x.url) : x.title)}</a>. Noted ${esc(longDate(x.on))}${x.report ? `, for <a href="/admin/write/${esc(x.draftId)}" class="ulink">${esc(x.report)}</a>` : ""}.${x.links.map(other).join("")}`,
    `<form method="post" action="/op/facts/${esc(x.id)}/out"><input type="hidden" name="q" value="${esc(q)}"><button type="submit" class="btn sm" title="No search or new report will find it">Take it out</button></form>`,
    "said",
  );
}

function factsPart(f: AllFound, words: string[], only: Part | undefined): string {
  const k = f.facts;
  if (!k?.length) return "";
  const list = k.slice(0, only ? MOST : FEW);
  return part(
    "facts",
    `${many(k.length)} from your research, best match first`,
    list.map((x) => factRow(x, words, f.q)),
    !only && k.length > list.length ? all(hrefOf(f.q, "facts"), "More checked facts") : "",
  );
}

function yoursPart(f: AllFound, words: string[], only: boolean): string {
  const y = f.yours;
  if (!y || !yoursCount(y)) return "";
  const pieces = y.pieces.map((p) =>
    row(
      `<a href="${esc(p.route)}">${esc(p.headline ?? p.title)}</a>`,
      [
        p.shelf === "investigation" ? "Investigation" : kindLabel(p.kind),
        p.date ? longDate(p.date) : "",
      ]
        .filter(Boolean)
        .map(esc)
        .join(", "),
      `<a href="${esc(p.route)}" class="btn sm">Open</a>`,
    ),
  );
  const clips = y.clips.map((c) =>
    row(
      `<a href="/admin/clips/${esc(c.id)}">${esc(c.title)}</a>`,
      `Clip${c.seconds ? `, ${runTime(c.seconds)}` : ""}, ${esc(dayWords(c.day))}${c.live ? "" : ", not on the site"}`,
      `<a href="/admin/clips/${esc(c.id)}" class="btn sm">Open</a>`,
    ),
  );
  const chats = y.chats.map((c) =>
    row(
      `<a href="/admin/chat/${esc(c.id)}">${esc(c.title)}</a>`,
      `Chat, ${esc(longDate(c.at.slice(0, 10)))}`,
      `<a href="/admin/chat/${esc(c.id)}" class="btn sm">Open</a>`,
    ),
  );
  const passages = y.passages.map((p) =>
    row(
      marked(excerpt(p.text, words, 260), words),
      `<b>In</b> ${esc(p.title)}`,
      `<a href="${esc(p.href)}" class="btn sm">Open</a>`,
      "said",
    ),
  );
  const count = `${n(yoursCount(y))} found`;
  if (!only) {
    // The best of each kind, a piece first, so clips do not crowd out the rest.
    const mixed = [
      ...pieces.slice(0, 2),
      ...clips.slice(0, 2),
      ...chats.slice(0, 1),
      ...passages.slice(0, 1),
      ...pieces.slice(2),
      ...clips.slice(2),
      ...passages.slice(1),
    ].slice(0, FEW + 1);
    return part(
      "yours",
      count,
      mixed,
      yoursCount(y) > mixed.length ? all(hrefOf(f.q, "yours"), "Everything of yours") : "",
    );
  }
  const group = (h: string, rows: string[]) =>
    rows.length
      ? `<section class="adm-card fd-s"><div class="fd-h"><h2>${h}</h2><span>${n(rows.length)}</span></div><ul class="fd-l">${rows.slice(0, 60).join("")}</ul></section>`
      : "";
  return `${group("Pieces and research", pieces)}${group("Clips", clips)}${group("Chats", chats)}${group("Inside the research", passages)}`;
}

const TRIES = ["NextStar", "Canada Water Agency", '"supply management"', "Stellantis"];

export function renderFind(a: {
  found: AllFound | null;
  only?: Part | undefined;
  size: FindSize;
  flash?: { error?: string | undefined; done?: string | undefined };
  /** A fact just taken out, which can be put back. */
  out?: string | undefined;
  /** The story things found are kept for. */
  keeping?: KeepingFor | undefined;
}): string {
  const k = a.keeping;
  const f = a.found?.q ? a.found : null;
  const q = f?.q ?? "";
  const note = a.flash?.error
    ? `<div class="adm-flash bad" role="alert">${esc(a.flash.error)}</div>`
    : a.flash?.done
      ? `<div class="adm-flash" role="status">${esc(a.flash.done)}${a.out ? ` <form method="post" action="/op/facts/${esc(a.out)}/back" class="fd-undo"><input type="hidden" name="q" value="${esc(q)}"><button type="submit" class="btn sm">Undo</button></form>` : ""}</div>`
      : "";
  const box = `<form class="fd-f" method="get" action="/admin/search" role="search">${a.only ? `<input type="hidden" name="in" value="${a.only}">` : ""}${k ? `<input type="hidden" name="for" value="${esc(k.slug)}">` : ""}<label class="vh" for="fd-q">Search everything</label><input id="fd-q" type="search" name="q" value="${esc(q)}" placeholder="A name, a company or words" autocomplete="off"><button type="submit" class="btn primary">Search</button></form>`;

  let body = "";
  if (!f) {
    const line = (p: Part, what: string, href: string, label: string) =>
      !partOn(p)
        ? ""
        : `<li class="fd-r"><div class="fd-b"><p class="fd-t">${NAMES[p]}</p><p class="fd-m">${what}</p></div><div class="fd-a"><a href="${href}" class="btn sm">${label}</a></div></li>`;
    body = `${k ? `<div class="fd-for on"><p>Keeping for <a href="/admin/stories/${esc(k.slug)}" class="ulink">${esc(k.title)}</a></p><div class="fd-a"><a href="/admin/search" class="btn sm">Stop</a></div></div>` : ""}<p class="fd-try"><span>Try</span>${TRIES.map(
      (t) => `<a href="${esc(hrefOf(t, undefined, k?.slug))}" class="chipb">${esc(t)}</a>`,
    ).join(
      "",
    )}</p><section class="adm-card fd-s"><div class="fd-h"><h2>What it looks through</h2></div><ul class="fd-l">${line(
      "money",
      a.size.payments
        ? `${n(a.size.payments)} federal grants and contributions: who got them, how much, and what for.`
        : "Federal grants and contributions. The file is not loaded at the moment.",
      "/admin/records",
      "With filters",
    )}${line(
      "house",
      a.size.answers
        ? `${n(a.size.answers)} questions and answers in Question Period since ${esc(a.size.since.slice(0, 4))}, from Hansard.`
        : "Question Period, from Hansard.",
      "/admin/clips/library?in=hansard",
      "By member",
    )}${line(
      "video",
      `What was said in ${n(a.size.recordings)} recordings: Parliament, news conferences, the Bank of Canada, the UN and the rest.${on("clips") ? " Any moment can be cut." : ""}`,
      "/admin/clips/library",
      "Paste a link",
    )}${line(
      "facts",
      a.size.facts?.facts
        ? `${n(a.size.facts.facts)} facts from ${n(a.size.facts.reports)} research ${a.size.facts.reports === 1 ? "report" : "reports"}, each checked against its page. New research starts from these.`
        : "What your research has found, each fact checked against its page.",
      "/admin",
      "Research something",
    )}${line(
      "yours",
      "Your pieces and research, every clip, and your chats.",
      "/library",
      "The Library",
    )}</ul></section>`;
  } else {
    const words = searchedWords(q);
    const counts: Record<Part, string | null> = {
      money: f.money ? n(f.money.count) : null,
      house: f.house ? many(f.house.length) : null,
      video: f.video ? many(f.video.length) : null,
      facts: f.facts ? many(f.facts.length) : null,
      yours: f.yours ? n(yoursCount(f.yours)) : null,
    };
    const parts = (Object.keys(NAMES) as Part[]).filter(partOn);
    // On one part's page the others were not searched, so they show no count.
    const chips = `<nav class="fd-c" aria-label="Show"><a href="${esc(hrefOf(q, undefined, k?.slug))}"${a.only ? "" : ' aria-current="page"'}>All</a>${parts
      .map(
        (p) =>
          `<a href="${esc(hrefOf(q, p, k?.slug))}"${a.only === p ? ' aria-current="page"' : ""}>${NAMES[p]}${(!a.only || a.only === p) && counts[p] !== null ? ` <span>${counts[p]}</span>` : ""}</a>`,
      )
      .join("")}</nav>`;
    const looked = a.only && partOn(a.only) ? [a.only] : parts;
    const html = [
      a.only && a.only !== "money" ? "" : moneyPart(f, a.only, k),
      a.only && a.only !== "house" ? "" : housePart(f, words, a.only, k),
      a.only && a.only !== "video" ? "" : videoPart(f, words, a.only, k),
      a.only && a.only !== "facts" ? "" : factsPart(f, words, a.only),
      a.only && a.only !== "yours" ? "" : yoursPart(f, words, !!a.only),
    ].join("");
    const failed = looked.filter((p) => f[p] === null).map((p) => NAMES[p]);
    const none = looked.filter((p) => f[p] !== null && counts[p] === "0").map((p) => NAMES[p]);
    const listWords = (l: string[]) =>
      l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : (l[0] ?? "");
    const said = q.replace(/["“”]/g, "").trim();
    const bar = k
      ? `<div class="fd-for on"><p>Keeping for <a href="/admin/stories/${esc(k.slug)}" class="ulink">${esc(k.title)}</a></p><div class="fd-a">${
          k.names.some((x) => x.toLowerCase() === said.toLowerCase())
            ? ""
            : `<form method="post" action="/op/stories/${esc(k.slug)}/names"><input type="hidden" name="from" value="search"><input type="hidden" name="q" value="${esc(q)}"><input type="hidden" name="in" value="${a.only ?? ""}"><input type="hidden" name="name" value="${esc(said)}"><button type="submit" class="btn sm">Always look for “${esc(said)}”</button></form>`
        }<a href="${esc(hrefOf(q, a.only))}" class="btn sm">Stop</a></div></div>`
      : `<div class="fd-for"><p>Worth following?</p><div class="fd-a"><a href="/admin/stories/new?${esc(new URLSearchParams({ title: said, names: said, q }).toString())}" class="btn sm primary">Start a story about “${esc(said)}”</a></div></div>`;
    body = `${bar}${chips}${
      failed.length
        ? `<div class="adm-flash bad">${esc(listWords(failed))} did not answer in time. <a href="${esc(hrefOf(q, a.only, k?.slug))}">Search again</a>.</div>`
        : ""
    }${html}${
      html && none.length
        ? `<p class="fd-none">Nothing for “${esc(q)}” in ${esc(listWords(none))}.</p>`
        : ""
    }${
      html || failed.length === looked.length
        ? ""
        : `<section class="adm-card fd-s"><div class="fd-h"><h2>Nothing matches “${esc(q)}”</h2></div><p class="fd-m">Every word has to appear. Try fewer words, or a single name.${a.only ? ` <a href="${esc(hrefOf(q, undefined, k?.slug))}" class="ulink">Look everywhere</a>.` : ""}</p></section>`
    }`;
  }
  return shell({
    title: q ? `${q}, search` : "Search",
    description: "Admin: search payments, what was said, recordings and your own work.",
    path: "/admin/search",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame(
      "search",
      `${adminHead("Search", f ? "" : "One box over everything you have switched on, and everything you have made.")}${clipsTabs("search")}${note}${box}${body}`,
    ),
  });
}
