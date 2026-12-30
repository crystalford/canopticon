// /admin/stories/<slug> (2026-12-25, step 4 of docs/admin-plan.md; the author,
// of one story first: "go"). A story in one place: what the record holds on it
// and what he kept, what has been made from it, and a box to ask for more. The
// lists behind each row carry the same buttons as the one search, and Keep.
// Since 30 December 2026 it is called a project in Admin, and holds the
// research filed in it (project-admin.ts). The addresses and the code keep
// the older word.

import type { AddOnId } from "../../addons/list";
import { on } from "../../addons/state";
import { clipHeadline, dayWords } from "../../clips/data";
import { searchedWords } from "../../clips/said";
import { runTime } from "../../clips/shelf";
import type { Subject } from "../../clips/subjects";
import type { VideoHit } from "../../find/all";
import type { Found } from "../../records/store";
import type { FollowName, House, Video } from "../../story/find";
import { LIST, looksIn } from "../../story/find";
import type { MyStory } from "../../story/own";
import { type KeepKind, type Kept, moneyRef, videoRef } from "../../story/store";
import type { Report, StoryDesk } from "../../story/view";
import type { Story } from "../content/store";
import { esc, shell } from "../layout";
import { photoFor, photoImg } from "../photos";
import { longDate } from "../theme";
import { adminFrame, adminHead } from "./admin-frame";
import { SCRIPT } from "./chat";
import { box } from "./chat-parts";
import { cutButton, findButton, houseRow, moneyRow, row, videoRow } from "./find";
import { researchCard } from "./project-admin";
import type { Narrowed } from "./project-parts";
import { money, recordHref } from "./records";
import { marked } from "./said";

const n = (x: number) => x.toLocaleString("en-CA");
const many = (x: number, one: string, more = `${one}s`) => `${n(x)} ${x === 1 ? one : more}`;
const listed = (l: string[]) =>
  l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : (l[0] ?? "");
const at = (s: Story, part = "") => `/admin/stories/${s.slug}${part ? `/${part}` : ""}`;

const page = (s: Story, title: string, path: string, body: string, script = "") =>
  shell({
    title,
    description: `Admin: the project ${s.title}.`,
    path,
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", `${body}${script ? `<script>${script}</script>` : ""}`),
  });

/** One line that opens a list, or the thing itself. */
const line = (href: string, title: string, about: string, tag = "") =>
  `<a href="${esc(href)}" class="stp-row"><span class="stp-b"><b>${esc(title)}</b>${about ? `<span>${about}</span>` : ""}</span>${tag ? `<span class="stp-tag${tag === "Live" ? " on" : ""}">${esc(tag)}</span>` : ""}<svg class="stp-go" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>`;

const STARTS: Array<[string, string, AddOnId?]> = [
  ["What is new", "What has been said or agreed since my last piece?"],
  ["Find what someone said", "What has been said about "],
  ["Write a piece", "Write a piece from what I kept, about ", "pieces"],
  ["Research a question", "Research this: ", "research"],
];

function gathered(d: StoryDesk): string {
  const s = d.story;
  const since = (x: number) =>
    x && d.last ? `. <b class="stp-new">${n(x)} since your last piece</b>` : "";
  const failed = (what: string) => `<p class="stp-row off">${what} could not be read just now.</p>`;
  const rows: string[] = [];
  const count = (k: KeepKind) => d.kept.filter((x) => x.kind === k).length;
  rows.push(
    d.kept.length
      ? line(
          at(s, "kept"),
          `${n(d.kept.length)} kept by you`,
          esc(
            listed(
              [
                count("money") ? many(count("money"), "agreement") : "",
                count("house") ? many(count("house"), "answer") : "",
                count("video") ? many(count("video"), "moment") : "",
              ].filter(Boolean),
            ),
          ),
        )
      : `<p class="stp-row off">Nothing kept yet. Open a list or <a href="/admin/search?for=${esc(s.slug)}" class="ulink">search</a>, and press Keep on what you want to use. What you keep is what the writer is given.</p>`,
  );
  if (!d.names.length)
    rows.push(
      `<p class="stp-row off">Add a name below, and everything the record holds on it shows here.</p>`,
    );
  if (!on("payments")) rows.push("");
  else if (!d.money) rows.push(failed("Federal agreements"));
  else if (d.money.count) {
    const who = [
      ...new Set(
        d.money.rows.map((r) =>
          r.recipient.replace(/,? (Inc|Limited|Ltd|Company|Canada Company)\.?$/i, ""),
        ),
      ),
    ];
    rows.push(
      line(
        at(s, "money"),
        `${many(d.money.count, "federal agreement")}, ${money(d.money.total)}`,
        esc(`The largest to ${listed(who.slice(0, 3))}`),
      ),
    );
  }
  if (!on("hansard")) rows.push("");
  else if (!d.house) rows.push(failed("Question Period"));
  else if (d.house.count)
    rows.push(
      line(
        at(s, "house"),
        `${many(d.house.count, "answer")} in Question Period`,
        `The last on ${esc(dayWords(d.house.rows[0]?.day ?? ""))}${since(d.house.since)}`,
      ),
    );
  if (!on("recordings")) rows.push("");
  else if (!d.video) rows.push(failed("The recordings"));
  else if (d.video.count)
    rows.push(
      line(
        at(s, "video"),
        `${n(d.video.count)}${d.video.more ? "+" : ""} ${d.video.count === 1 ? "moment" : "moments"} on video`,
        `In ${many(d.video.recordings, "recording")}${since(d.video.since)}`,
      ),
    );
  if (s.file && d.statements)
    rows.push(
      line(
        `/files/${s.file}`,
        `${n(d.statements)} statements on file`,
        "Who said what, with where it is from",
      ),
    );
  if (d.reports.length)
    rows.push(
      line(
        at(s, "research"),
        many(d.reports.length, "research report"),
        "What your pieces on it rest on",
      ),
    );
  const names = `<details class="stp-names" id="names"${d.names.length ? "" : " open"}><summary>${
    d.names.length
      ? `It looks for ${esc(
          listed([
            ...d.names.slice(0, 3).map((x) => x.name),
            ...(d.names.length > 3 ? [`${d.names.length - 3} more`] : []),
          ]),
        )}`
      : "Names to look for"
  }</summary><ul>${d.names
    .map(
      (x) =>
        `<li><form method="post" action="/op/stories/${esc(s.slug)}/names"><input type="hidden" name="name" value="${esc(x.name)}"><input type="hidden" name="drop" value="1"><span>${esc(x.name)}${x.paid && x.paid !== x.name ? ` <i>paid as ${esc(x.paid)}</i>` : ""}</span><button type="submit" aria-label="Stop looking for ${esc(x.name)}">×</button></form></li>`,
    )
    .join(
      "",
    )}</ul><form method="post" action="/op/stories/${esc(s.slug)}/names" class="stp-add"><label class="vh" for="stp-name">Another name</label><input id="stp-name" name="name" maxlength="60" placeholder="Another name or subject" autocomplete="off"><button type="submit" class="btn">Add</button></form></details>`;
  return `<section class="adm-card stp-s" aria-labelledby="stp-g"><div class="stp-h"><h2 id="stp-g">Gathered</h2><a href="/admin/search?for=${esc(s.slug)}" class="btn sm">Search for more</a></div>${rows.join("")}${names}</section>`;
}

/** How many of what was made are listed before the rest is folded away. */
const SHOWN = 5;

/** What could be made from what is gathered, for a story with nothing made. */
function ways(d: StoryDesk): string {
  const to = (part: string, text: string) =>
    `<a href="${at(d.story, part)}" class="ulink">${text}</a>`;
  const can = [
    on("clips") && d.video?.count ? to("video", "cut a clip from a recording") : "",
    on("cards") && d.money?.count ? to("money", "make a card from a payment") : "",
  ].filter(Boolean);
  return can.length ? ` You can ${can.join(" or ")}, or ask for a piece below.` : "";
}

function made(d: StoryDesk): string {
  type Made = { day: string; html: string };
  const out: Made[] = [];
  const published = new Set(d.pieces.map((p) => p.route));
  const open: string[] = [];
  for (const w of d.work) {
    if (w.slug && published.has(`/articles/${w.slug}`)) continue;
    const what =
      w.kind === "article"
        ? "Piece"
        : w.kind === "research"
          ? "Research"
          : w.kind === "read"
            ? "Close reading"
            : "Chat";
    const day = w.updatedAt.slice(0, 10);
    // A question that was answered is finished; a piece not out yet is not.
    const going =
      w.working || (w.kind === "article" && !w.slug) || (w.kind === "research" && !w.savedAs);
    const html = line(
      `/admin/chat/${w.id}`,
      w.title,
      `${what}, ${esc(longDate(day))}`,
      w.working ? "Working now" : w.slug ? "Live" : going ? (w.written ? "Draft" : "Started") : "",
    );
    if (going) open.push(html);
    else out.push({ day, html });
  }
  // A piece opens where it is sent out from; that page leads to the site.
  for (const p of d.pieces)
    out.push({
      day: p.date ?? "",
      html: line(
        `/admin/published/piece?at=${encodeURIComponent(p.route)}`,
        p.title,
        `${esc(p.type)}, ${esc(longDate(p.date ?? ""))}`,
        "Live",
      ),
    });
  for (const j of d.cutting) {
    const failed = j.status === "failed";
    open.unshift(
      `<div class="stp-row"><span class="stp-b"><b>${esc(failed ? "A clip could not be cut" : "A clip is being cut")}</b><span>${esc(failed ? (j.line ?? "Press Cut it again.") : j.stage || "It takes a few minutes. Open this page again to see it.")}</span></span></div>`,
    );
  }
  for (const m of d.recorded) {
    const html = line(
      m.href,
      m.title,
      esc(`${m.kind}, ${m.state}`),
      m.state === "on the site" ? "Live" : m.yours ? "Ready for you" : "Working now",
    );
    if (m.state === "on the site") out.push({ day: m.at.slice(0, 10), html });
    else open.push(html);
  }
  for (const c of d.cards)
    out.push({
      day: c.updatedAt.slice(0, 10),
      html: line(
        `${recordHref(c.org, c.ref, d.story.slug)}#card`,
        `${money(c.record.value)} to ${c.record.recipient || "a recipient not named"}`,
        `Record card, ${esc(longDate(c.updatedAt.slice(0, 10)))}`,
      ),
    });
  for (const c of d.clips ?? []) {
    const len = c.clip_start != null && c.clip_end != null ? c.clip_end - c.clip_start : 0;
    out.push({
      day: c.day,
      html: line(
        `/admin/clips/${c.id}`,
        clipHeadline(c),
        `Clip${len ? `, ${runTime(len)}` : ""}, ${esc(dayWords(c.day))}`,
        c.public ? "Live" : "Not on the site",
      ),
    });
  }
  out.sort((a, b) => b.day.localeCompare(a.day));
  const all = [...open, ...out.map((x) => x.html)];
  const rest = all.slice(SHOWN);
  const clips =
    d.clips === null ? `<p class="stp-row off">Your clips could not be read just now.</p>` : "";
  return `<section class="adm-card stp-s" aria-labelledby="stp-m"><h2 id="stp-m">Made</h2>${all.slice(0, SHOWN).join("") || (clips ? "" : `<p class="stp-row off">Nothing made from it yet.${ways(d)}</p>`)}${clips}${rest.length ? `<details class="stp-more"><summary>${n(rest.length)} more</summary>${rest.join("")}</details>` : ""}</section>`;
}

const act = (s: MyStory, to: "close" | "open" | "show" | "hide", label: string) =>
  `<form method="post" action="/op/stories/${esc(s.slug)}/${to}"><button type="submit" class="btn">${esc(label)}</button></form>`;

/** Its page on the site: a project's when it holds published research. */
const siteAt = (s: MyStory, reports: number) =>
  `/${s.own && reports ? "projects" : "stories"}/${esc(s.slug)}`;

/** Its name, whether it is on the site, and closing it. */
function manage(s: MyStory, reports: number): string {
  const to = siteAt(s, reports);
  const site = !s.own
    ? '<p class="stp-w">It is on the site. A new name shows there too.</p>'
    : s.live
      ? `<p class="stp-w">Anyone can read it at <a href="${to}" class="ulink">canopticon.com${to}</a>. It shows its published reports, pieces and clips, never what you kept or a report still waiting.</p>${act(s, "hide", "Take it off the site")}`
      : s.pieces.length || reports
        ? `<p class="stp-w">Only you can see it. On the site it would show its published reports, pieces and clips, never what you kept or a report still waiting.</p>${act(s, "show", "Put it on the site")}`
        : '<p class="stp-w">Only you can see it. It can go on the site once a report or a piece in it is published.</p>';
  return `<details class="adm-card stp-set"><summary>Name and settings</summary><form method="post" action="/op/stories/${esc(s.slug)}/edit" class="nst-f"><label><b>Name</b><input name="title" value="${esc(s.title)}" maxlength="90" required autocomplete="off"></label><label><b>What it is about</b><input name="dek" value="${esc(s.dek)}" maxlength="240" autocomplete="off"></label><button type="submit" class="btn primary">Save</button></form><div class="stp-two"><h3>The site</h3>${site}</div><div class="stp-two"><h3>${s.closed ? "Closed" : "Finished with it?"}</h3><p class="stp-w">${s.closed ? "It is off your list. Everything in it is still here." : "Closing takes it off your list. Everything in it stays, and you can open it again."}</p>${s.closed ? act(s, "open", "Open it again") : act(s, "close", "Close the project")}</div></details>`;
}

export function renderStoryPage(
  d: StoryDesk,
  a: {
    connected: boolean;
    show?: string | undefined;
    error?: string | undefined;
    done?: string | undefined;
    /** What its research is narrowed to, and where a report can be moved. */
    by?: Narrowed;
    others?: MyStory[];
  },
): string {
  const s = d.story;
  const show = a.show === "gathered" || a.show === "made" || a.show === "research" ? a.show : "";
  const research = researchCard(d, a.by ?? { find: "", subject: "" }, a.others ?? []);
  const chips = `<nav class="fd-c" aria-label="Show">${[
    ["Everything", ""],
    ...(research ? [["Research", "research"]] : []),
    ["Made", "made"],
    ["Gathered", "gathered"],
  ]
    .map(
      ([label, id]) =>
        `<a href="${at(s)}${id ? `?show=${id}` : ""}"${show === id ? ' aria-current="page"' : ""}>${label}</a>`,
    )
    .join("")}${a.connected ? '<a href="#ask">Ask</a>' : ""}</nav>`;
  const note = a.error
    ? `<div class="adm-flash bad" role="alert">${esc(a.error)}</div>`
    : a.done
      ? `<div class="adm-flash" role="status">${esc(a.done)}</div>`
      : "";
  const ask = a.connected
    ? `<section class="stp-ask" id="ask" aria-label="Ask">${box("/op/chat/start", "Ask about this project, or make something from it", false, s.slug)}<div class="ac-starts" data-ac-starts hidden>${STARTS.filter(
        ([, , of]) => !of || on(of),
      )
        .map(
          ([name, text]) =>
            `<button type="button" data-ac-start="${esc(text)}">${esc(name)}</button>`,
        )
        .join("")}</div></section>`
    : '<p class="adm-flash bad">Claude is not connected. Paste your key in <a href="/admin/settings">Settings</a>.</p>';
  const rest = `${show === "" || show === "made" ? made(d) : ""}${show === "" || show === "gathered" ? gathered(d) : ""}`;
  // With research in it, that is the page, and the rest stands beside it.
  const body =
    show || !research
      ? `<div class="stp${show ? " one" : ""}">${show === "research" ? research : rest}</div>`
      : `<div class="stp pj-two">${research}<div class="stp one">${rest}</div></div>`;
  const out = d.filed.filter((r) => r.live).length;
  return page(
    s,
    s.title,
    at(s),
    `<p class="up-back"><a href="/admin/clips/stories">Projects</a></p>${adminHead(
      s.title,
      esc(s.dek),
      s.live && (s.pieces.length || out)
        ? `<a href="${siteAt(s, out)}" class="btn">See it on the site</a>`
        : '<span class="stp-only">Only you can see this</span>',
    )}${s.closed ? `<div class="adm-flash">This project is closed. ${act(s, "open", "Open it again")}</div>` : ""}${note}${chips}${body}${ask}${manage(s, out)}`,
    SCRIPT,
  );
}

// ---- the lists behind the rows ---------------------------------------------

export type StoryList =
  | { part: "kept"; kept: Kept[] }
  | { part: "money"; found: Found | null }
  | { part: "house"; found: House | null }
  | { part: "video"; found: Video | null }
  | { part: "research"; reports: Report[] };

const KIND_WORDS: Record<KeepKind, string> = {
  money: "Federal agreements",
  house: "In the House",
  video: "On video",
};

export function renderStoryList(a: {
  story: Story;
  names: FollowName[];
  kept: Kept[];
  /** The one name the list is narrowed to. */
  name: string;
  list: StoryList;
  /** The kept moments on video, with the clip already cut over each. */
  moments?: Map<string, VideoHit>;
  error?: string | undefined;
  done?: string | undefined;
}): string {
  const { story: s, list, name } = a;
  const has = new Set(a.kept.map((k) => `${k.kind}-${k.ref}`));
  const keep = (kind: KeepKind, ref: string) => {
    const on = has.has(`${kind}-${ref}`);
    return `<form method="post" action="/op/stories/${esc(s.slug)}/keep" id="k-${esc(encodeURIComponent(`${kind}-${ref}`))}"><input type="hidden" name="kind" value="${kind}"><input type="hidden" name="ref" value="${esc(ref)}"><input type="hidden" name="from" value="${list.part}"><input type="hidden" name="name" value="${esc(name)}">${on ? '<input type="hidden" name="drop" value="1">' : ""}<button type="submit" class="btn sm${on ? " kept" : ""}"${on ? ' title="Press to let it go"' : ""}>${on ? "Kept" : "Keep"}</button></form>`;
  };
  const cardFrom = (ref: string) => {
    const [org = "", ...rest] = ref.split("|");
    return on("cards")
      ? `<a href="${esc(recordHref(org, rest.join("|"), s.slug))}#card" class="btn sm">Make a card</a>`
      : "";
  };
  // What can be made of a kept thing is offered beside it.
  const makeOf = (x: Kept) => {
    if (x.kind === "money") return cardFrom(x.ref);
    const m = a.moments?.get(x.ref);
    return x.kind === "video" && m
      ? cutButton(m, name, back)
      : x.kind === "house" && !/said in French/.test(x.about)
        ? findButton(x.ref, name, back)
        : "";
  };
  const words = searchedWords(
    (name ? a.names.filter((x) => x.name === name) : a.names)
      .map((x) => x.said ?? x.name)
      .join(" "),
  );
  const card = (h: string, about: string, rows: string[]) =>
    `<section class="adm-card fd-s"><div class="fd-h"><h2>${esc(h)}</h2>${about ? `<span>${esc(about)}</span>` : ""}</div><ul class="fd-l">${rows.join("")}</ul></section>`;
  const failed =
    '<section class="adm-card fd-s"><div class="fd-h"><h2>That could not be read just now</h2></div><p class="fd-m">The record did not answer in time. Try again in a minute.</p></section>';
  const none = `<section class="adm-card fd-s"><div class="fd-h"><h2>Nothing${name ? ` for ${esc(name)}` : ""}</h2></div><p class="fd-m">${list.part === "money" ? "The government's file uses legal names. If a company comes up empty, add its legal or older name on the project's page." : "Nothing in this part of the record names it."}</p></section>`;
  const back = `story:${s.slug}:${list.part}`;
  const from = s.from ? ` It starts on ${longDate(s.from)}.` : "";
  let title = "";
  let about = "";
  let body = "";
  if (list.part === "money") {
    title = "Federal agreements";
    about =
      "Grants and contributions to the names this project looks for, largest first. Each amount is what was agreed, which can be more than has been paid.";
    const f = list.found;
    body = !f
      ? failed
      : f.count
        ? card(
            `${many(f.count, "agreement")}, ${money(f.total)}`,
            f.more ? `The ${f.rows.length} largest` : "",
            f.rows.map((r) =>
              moneyRow(r, `${keep("money", moneyRef(r))}${cardFrom(moneyRef(r))}`, s.slug),
            ),
          )
        : none;
  } else if (list.part === "house") {
    title = "Said in Question Period";
    about = `Every question and answer that names one of them, from Hansard, newest first.${from}`;
    const f = list.found;
    body = !f
      ? failed
      : f.count
        ? card(
            many(f.count, "answer"),
            f.count > f.rows.length ? `The newest ${f.rows.length}` : "",
            f.rows.map((h) => houseRow(h, words, name, keep("house", h.item_id), back)),
          )
        : none;
  } else if (list.part === "video") {
    title = "Said on video";
    about = `Sentences in the recordings that name one of them, newest first. The words are from live captions, which can mishear.${from}`;
    const f = list.found;
    body = !f
      ? failed
      : f.count
        ? card(
            `${n(f.count)}${f.more ? "+" : ""} moments in ${many(f.recordings, "recording")}`,
            f.count > f.rows.length ? `The newest ${LIST}` : "",
            f.rows.map((h) => videoRow(h, words, name, keep("video", videoRef(h)), back)),
          )
        : none;
  } else if (list.part === "research") {
    title = "Research on it";
    about = "The reports your pieces in this project rest on, and any researched from its chats.";
    body = card(
      many(list.reports.length, "report"),
      "",
      list.reports.map((r) =>
        row(
          `<a href="/p/${esc(r.id)}">${esc(r.title)}</a>`,
          esc(r.date ? longDate(r.date) : ""),
          `<a href="/p/${esc(r.id)}" class="btn sm">Open</a>`,
        ),
      ),
    );
  } else {
    title = "Kept for this project";
    about =
      "What you kept, word for word. A piece or research started from this project is given all of it.";
    body =
      (["money", "house", "video"] as const)
        .map((k) => {
          const rows = list.kept.filter((x) => x.kind === k);
          return rows.length
            ? card(
                KIND_WORDS[k],
                n(rows.length),
                rows.map((x) => {
                  const long = x.title.length > 420;
                  const text =
                    k === "money"
                      ? esc(x.title)
                      : long
                        ? `<details class="stp-full"><summary>“${marked(x.title.slice(0, 300).replace(/\s+\S*$/, ""), words)} …”</summary>“${marked(x.title, words)}”</details>`
                        : `“${marked(x.title, words)}”`;
                  return row(
                    text,
                    `${esc(x.about.replace(/\d{4}-\d{2}-\d{2}/g, longDate))}.${x.href ? ` <a href="${esc(x.href)}" class="ulink"${x.href.startsWith("/") ? "" : ' rel="noopener"'}>${k === "money" ? "The record" : k === "house" ? "Read it in Hansard" : "Full recording"}</a>` : ""}`,
                    `${keep(k, x.ref)}${makeOf(x)}`,
                    k === "money" ? "" : "said",
                  );
                }),
              )
            : "";
        })
        .join("") ||
      '<section class="adm-card fd-s"><div class="fd-h"><h2>Nothing kept yet</h2></div><p class="fd-m">Open the agreements, Question Period or the recordings from the project and press Keep.</p></section>';
  }
  const narrow =
    list.part === "money" || list.part === "house" || list.part === "video"
      ? `<nav class="fd-c wrap" aria-label="Name"><a href="${at(s, list.part)}"${name ? "" : ' aria-current="page"'}>All</a>${a.names
          .filter((x) => looksIn(list.part as KeepKind, x))
          .map(
            (x) =>
              `<a href="${at(s, list.part)}?name=${encodeURIComponent(x.name)}"${x.name === name ? ' aria-current="page"' : ""}>${esc(x.name)}</a>`,
          )
          .join("")}</nav>`
      : "";
  const note = a.error
    ? `<div class="adm-flash bad" role="alert">${esc(a.error)}</div>`
    : a.done
      ? `<div class="adm-flash" role="status">${esc(a.done)}</div>`
      : "";
  return page(
    s,
    `${title}: ${s.title}`,
    at(s, list.part),
    `<p class="up-back"><a href="${at(s)}">${esc(s.title)}</a></p>${adminHead(title, esc(about))}${note}${narrow}${body}`,
  );
}

/** What his clips are about and no story covers (2026-12-26): each opens those
 *  clips, where one can be followed as a story. */
export function subjectsFree(list: Subject[]): string {
  const free = list.filter((s) => !s.story && s.clips.length >= 3).slice(0, 10);
  if (!free.length) return "";
  return `<section class="stp-free" aria-labelledby="sf-h"><h2 id="sf-h">Your clips are also about</h2><div class="subj">${free
    .map(
      (s) =>
        `<a href="/admin/clips?story=${encodeURIComponent(s.name)}">${esc(s.name)} <small>${s.clips.length}</small></a>`,
    )
    .join("")}</div></section>`;
}

/** On Admin's Projects tab, above the clipper's own list: every one he is on,
 *  the reports in none of them, and the closed ones folded away. */
export function storyDoors(
  list: MyStory[],
  clips: Map<string, number>,
  reports: Map<string, number> = new Map(),
  loose = 0,
): string {
  const about = (s: MyStory) => {
    const c = clips.get(s.slug) ?? 0;
    const r = reports.get(s.slug) ?? 0;
    if (r)
      return listed([
        many(r, "report"),
        ...(s.pieces.length ? [many(s.pieces.length, "piece")] : []),
        ...(c ? [many(c, "clip")] : []),
      ]);
    const holds = [
      s.pieces.length ? many(s.pieces.length, "piece") : "",
      c ? many(c, "clip") : "",
    ].filter(Boolean);
    return holds.length
      ? `${holds.join(" and ")} on the site`
      : s.dek || "Nothing made from it yet";
  };
  const row_ = (s: MyStory) => {
    const p = s.photo ? photoFor(`/articles/${s.photo}`) : null;
    return line(at(s), s.title, esc(about(s)), s.live ? "" : "Only you").replace(
      '<span class="stp-b">',
      `<span class="stp-i">${p ? photoImg(p, "96px") : `<i aria-hidden="true">${esc(s.title.replace(/^the /i, "").charAt(0).toUpperCase())}</i>`}</span><span class="stp-b">`,
    );
  };
  const open = list.filter((s) => !s.closed);
  const closed = list.filter((s) => s.closed);
  return `<section class="adm-card stp-s stp-doors" aria-label="Your projects">${open.map(row_).join("") || '<p class="stp-row off">No projects yet. Start one, or search for something and keep it.</p>'}${loose ? line("/admin/stories/unfiled", "Not in a project", `${many(loose, "report")} to file`) : ""}${closed.length ? `<details class="stp-more"><summary>Closed (${n(closed.length)})</summary>${closed.map(row_).join("")}</details>` : ""}</section>`;
}
