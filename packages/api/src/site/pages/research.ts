// The research tool's screens (2026-12-26, the author's ask: "the research
// tool needs design improvements"). Four of them, in the order the work goes:
// ask, watch it work, the report, and the points it could make. They are drawn
// inside the question's own chat (chat.ts), so leaving and coming back, and
// asking for a change, work as they do everywhere else.

import { on } from "../../addons/state";
import type { PieceState, ResearchNow } from "../../chat/piece";
import type { Chat } from "../../chat/store";
import { offLength } from "../../write/length";
import { ABOUT_CENTS, type Backing, type Point, VERDICT_WORDS, wording } from "../../write/points";
import { wordCount } from "../../write/progress";
import { esc, shell } from "../layout";
import { adminFrame } from "./admin-frame";
import { SCRIPT } from "./chat";
import { box, cost, day, differsHtml, inStory, prose } from "./chat-parts";
import { searchBack } from "./clips-tabs";
import { rowFold, rowOf } from "./rows";
import { reportChecks } from "./write";

const n = (k: number, one: string, many = `${one}s`) =>
  `${k.toLocaleString("en-CA")} ${k === 1 ? one : many}`;

const STEPS = ["Research", "Points", "Piece"] as const;
/** Where this question has got to, each step a way to it once it is there. */
export function steps(at: 0 | 1 | 2, hrefs: Array<string | null> = []): string {
  return `<ol class="rs-steps" aria-label="Where this is">${STEPS.map((name, i) => {
    const cls = i === at ? "on" : hrefs[i] ? "done" : "";
    const here = i === at ? ' aria-current="step"' : "";
    return `<li class="${cls}"${here}>${i !== at && hrefs[i] ? `<a href="${esc(hrefs[i] ?? "")}">${name}</a>` : `<span>${name}</span>`}</li>`;
  }).join("")}</ol>`;
}
/** The steps for a question, from what it has. */
const stepsOf = (p: PieceState, chat: Chat, at: 0 | 1): string => {
  if (p.draft.meta.mode === "thesis" || !on("pieces")) return "";
  const own = `/admin/chat/${chat.id}`;
  const row = p.research?.points;
  return steps(at, [
    own,
    row?.points.length ? `${own}?at=points` : null,
    row?.pieceChat ? `/admin/chat/${row.pieceChat}` : null,
  ]);
};

const nums = (list: Array<[number, string]>): string =>
  `<dl class="rs-nums">${list.map(([k, what]) => `<div><dt>${esc(what)}</dt><dd>${k.toLocaleString("en-CA")}</dd></div>`).join("")}</dl>`;

/** What he asked, as a heading: without the words the chat put round it. */
export const questionOf = (asked: string): string => {
  const line =
    (asked.split(/\n\s*\n/)[0] ?? "")
      .replace(/^\s*(?:please\s+)?(?:research this|research|test this claim)\s*:\s*/i, "")
      .replace(/\s+/g, " ")
      .trim() || "Your question";
  const text = `${line[0]?.toUpperCase() ?? ""}${line.slice(1)}`;
  return text.length > 170 ? `${text.slice(0, 170).replace(/\s+\S*$/, "")}…` : text;
};

// ---- while it works -----------------------------------------------------------------

/** What it has so far. Sent again every few seconds, so it says only what the
 *  record already holds. */
export function workPanel(w: ResearchNow, now = new Date()): string {
  const min = Math.floor((now.getTime() - Date.parse(w.since)) / 60_000);
  const rows = w.sections
    .map(
      (s) =>
        `<li><b>${esc(s.heading)}</b><span${s.written ? ' class="ok"' : ""}>${s.written ? "Written" : s.facts ? n(s.facts, "fact") : "Reading"}</span></li>`,
    )
    .join("");
  // A report picked up again a day later has no true running time.
  const ran = min >= 1 && min < 90 ? `${n(min, "minute")} so far. ` : "";
  const any = w.pages || w.notes || w.known || w.sections.length;
  return `${
    any
      ? nums([
          [w.pages, w.pages === 1 ? "page read" : "pages read"],
          [w.notes, w.notes === 1 ? "fact checked" : "facts checked"],
          [w.known, "you already had"],
        ])
      : ""
  }${rows ? `<ol class="rs-parts">${rows}</ol>` : ""}<p class="rs-note">${ran}${any ? "" : "It is planning what to look into. "}Most take about twenty minutes. You can leave this page and it keeps going.</p>`;
}

// ---- the report ---------------------------------------------------------------------

/** The report's own short version, which opens it. */
export function shortVersion(body: string): string {
  const at = /(?:^|\n)## TL;DR[^\n]*\n([\s\S]*?)(?=\n## |$)/.exec(body);
  const text = (at?.[1] ?? "").trim();
  return /_\(to write\)_/.test(text) ? "" : text;
}
const sourceCount = (body: string): number =>
  (body.split("\n## Sources")[1]?.match(/^\s*(?:\[?\d+\]?[.)]?|-) /gm) ?? []).length;

const post = (action: string, label: string, cls = "btn") =>
  `<button type="submit" class="${cls}" formaction="${esc(action)}">${label}</button>`;

/** The step after the report: what it could say. */
function toPoints(p: PieceState, chat: Chat): string {
  const row = p.research?.points;
  const here = `/op/chat/${esc(chat.id)}/points`;
  if (!on("pieces") || p.draft.body.trim().length < 400) return "";
  const ready = row?.points.filter((x) => x.verdict !== "fails").length ?? 0;
  if (row?.points.length)
    return `<a class="btn primary" href="/admin/chat/${esc(chat.id)}?at=points">${ready ? `See the ${n(ready, "point")} it could make` : "See what did not hold up"}</a>`;
  if (chat.working) return "";
  return `${row?.status === "failed" ? `<p class="ac-bad">${esc(row.problem ?? "The points could not be worked out.")}</p>` : ""}<form method="post" class="rs-one"><button type="submit" class="btn primary" formaction="${here}">${row?.status === "failed" ? "Try the points again" : "Find the points it could make"}</button></form><p class="rs-note">One reader finds them and a second argues against each. About two minutes and ${ABOUT_CENTS}¢.</p>`;
}

export function reportScreen(p: PieceState, chat: Chat): string {
  const d = p.draft;
  const r = p.research;
  if (!r || !d.body.trim()) return "";
  const base = `/op/write/${esc(d.id)}`;
  const words = wordCount(d.body);
  const cites = sourceCount(d.body);
  const kept = d.meta.savedAs;
  const ready = !p.problems.length;
  const claim = d.meta.mode === "thesis";
  const off = offLength(d.meta.length, words);
  const checks = `${differsHtml(r.differs)}${reportChecks(d)}`;
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  const open =
    r.differs.length +
    (d.meta.review ?? []).filter((f) => flat(d.body).includes(flat(f.sentence))).length;
  const problems = p.problems.length
    ? `<div class="rs-fix"><h2>Before it can be kept or written from</h2><ul>${p.problems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><button type="button" class="btn" data-ac-ask="${esc(`Fix what keeps this from Admin:\n${p.problems.map((x) => `- ${x}`).join("\n")}`)}">Ask it to fix this</button></div>`
    : "";
  const written = r.points?.pieceChat;
  const look = `${n(r.pages, "page")} read on the web${r.looked ? `, ${r.looked} looked up in your payments, Question Period and recordings` : ""}${r.known ? `, ${n(r.known, "fact")} you already had` : ""}.`;
  const rows = [
    checks
      ? rowFold(
          {
            title: "Checks",
            about: open ? `${n(open, "thing")} to look at` : "Everything raised has been changed",
            id: "checks",
          },
          `<div class="rs-checks">${checks}</div>`,
        )
      : "",
    d.body.trim().length >= 400
      ? rowFold(
          { title: "Go deeper", about: "Follow up what this one left open" },
          `<form method="post"><p class="rs-say">A second round of research starts from this report and keeps everything in it. This one stays as it is.</p><div class="rs-acts">${post(`${base}/deepen?with=free`, "Go deeper")}${post(`${base}/deepen?with=claude`, "Go deeper with Claude, costs more")}</div></form>`,
        )
      : "",
    rowFold(
      {
        title: "Keep, download or publish",
        about: kept ? "In your uploads, not public until you publish" : "Not kept yet",
        id: "keep",
      },
      `<form method="post"><div class="rs-acts">${ready ? post(`${base}/save`, kept && r.update ? "Update it in your uploads" : "Keep it in your uploads") : ""}<a class="btn" href="/admin/write/${esc(d.id)}/article.md" download>Download it</a>${kept ? '<a class="btn" href="/admin/uploads">Publish it</a>' : ""}</div></form>${
        kept && on("pieces")
          ? `<p class="rs-say">Or write from the whole report, without picking a point first.</p>${chat.story ? inStory(chat.story, `Write a piece from the research report "${d.meta.title || "Untitled"}" (${kept}).`, "Write a piece from it") : `<form method="post">${post(`${base}/article`, "Write a piece from it")}</form>`}`
          : ""
      }`,
    ),
  ].join("");
  const short = shortVersion(d.body);
  return `<section class="rs" id="piece">${stepsOf(p, chat, 0)}<h1 class="rs-h">${esc(d.meta.title || "Untitled")}</h1>${short ? `<div class="rs-ans">${prose(short)}</div>` : ""}${nums(
    [
      [cites, cites === 1 ? "source" : "sources"],
      [r.cited, "from your records"],
      [words, "words"],
    ],
  )}<div class="rs-go">${written ? `<a class="btn primary" href="/admin/chat/${esc(written)}">Open the piece written from it</a>${toPoints(p, chat).replace("btn primary", "btn")}` : claim ? "" : toPoints(p, chat)}<a class="btn ac-read" href="/admin/write/${esc(d.id)}/preview" target="_blank" rel="noopener">Read the report</a></div>${problems}<div class="rw-c">${rows}</div><p class="rs-note">${look} ${off ? `You asked for ${esc(d.meta.length?.say ?? "")}. ` : ""}${cost(chat.cents)} so far.</p></section>`;
}

// ---- the points ---------------------------------------------------------------------

const host = (url: string) => {
  if (url.startsWith("/")) return "Your records";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
const OWN = "canopticon.com";
const fact = (b: Backing): string => {
  const own = host(b.url) === OWN || b.url.startsWith("/");
  const q = b.quote.length > 260 ? `${b.quote.slice(0, 260).replace(/\s+\S*$/, "")}…` : b.quote;
  return `<li><b>${esc(b.claim)}</b><q>${esc(q)}</q><a href="${esc(b.url)}" class="ulink" target="_blank" rel="noopener">${esc(own ? "Your records" : host(b.url))}</a></li>`;
};

function pointCard(p: Point, first: boolean): string {
  const says = wording(p);
  const changed = says !== p.point;
  const failed = p.verdict === "fails";
  const cls = failed ? "no" : p.verdict === "limit" ? "lim" : "";
  const inside = [
    p.loose.length
      ? `<div class="pt-s"><h3>Check first</h3><p>${esc(p.loose.join(", "))} ${p.loose.length === 1 ? "is" : "are"} not in the facts below. The writer is told to find ${p.loose.length === 1 ? "it" : "them"} in the report or leave ${p.loose.length === 1 ? "it" : "them"} out.</p></div>`
      : "",
    p.carries.length
      ? `<div class="pt-s"><h3>What carries it</h3><ul>${p.carries.map(fact).join("")}</ul></div>`
      : `<div class="pt-s"><h3>What carries it</h3><p>Nothing in this report does.</p></div>`,
    `<div class="pt-s vs"><h3>The best case against it</h3><p>${esc(p.against)}</p>${p.counters.length ? `<ul>${p.counters.map(fact).join("")}</ul>` : ""}</div>`,
    changed ? `<div class="pt-s"><h3>How it was first put</h3><p>${esc(p.point)}</p></div>` : "",
    `<div class="pt-s"><button type="button" class="btn sm" data-ac-ask="${esc(`Research this point further, and put what you find in the report: ${says} Look hardest for anything that settles this objection: ${p.against}`)}">Dig into this one</button></div>`,
  ].join("");
  const words = `<span class="pt-w"><span class="pt-p">${esc(says)}</span>${p.why && !failed ? `<span class="pt-y">${esc(p.why)}</span>` : ""}<span class="pt-v ${cls}">${p.own ? "Yours. " : ""}${VERDICT_WORDS[p.verdict]}</span></span>`;
  return `<li class="pt${failed ? " out" : ""}">${failed ? `<div class="pt-t">${words}</div>` : `<label class="pt-t"><input type="checkbox" name="p" value="${p.n}">${words}</label>`}<details${first ? " open" : ""}><summary>${failed ? "Why not" : "The evidence and the case against it"}</summary>${inside}</details></li>`;
}

export function pointsScreen(p: PieceState, chat: Chat): string {
  const row = p.research?.points;
  const here = `/op/chat/${esc(chat.id)}/points`;
  if (!row) return "";
  const good = row.points.filter((x) => x.verdict !== "fails");
  const out = row.points.filter((x) => x.verdict === "fails");
  const again = chat.working
    ? ""
    : `<form method="post" action="${here}"><button type="submit" class="btn">Look again</button></form>`;
  const stale =
    p.research?.changed && !chat.working
      ? `<div class="rs-fix"><h2>The report has changed since these were worked out</h2>${again}</div>`
      : "";
  const cards = good.map((x, i) => pointCard(x, i === 0)).join("");
  const go = good.length
    ? `<div class="pt-bar"><button type="submit" class="btn primary" data-rs-write>Write a piece from the ones you picked</button></div>`
    : "";
  const own = chat.working
    ? ""
    : rowFold(
        { title: "Say your own point", about: "The second reader argues against it the same way" },
        `<form method="post" action="${here}" class="rs-own"><label class="vh" for="rs-own">Your point</label><textarea id="rs-own" name="own" rows="3" maxlength="600" required placeholder="One sentence, the way you would say it"></textarea><button type="submit" class="btn">Argue against it</button></form>`,
      );
  const redo =
    !stale && !chat.working
      ? rowFold(
          { title: "Look for different points", about: `Replaces these. About ${ABOUT_CENTS}¢` },
          again,
        )
      : "";
  return `<section class="rs" id="piece">${stepsOf(p, chat, 1)}<h1 class="rs-h">${good.length ? `${n(good.length, "point")} it could make` : "None of the points held up"}</h1><p class="rs-sub">${good.length > 1 ? "Pick one, or two or three that belong together. " : ""}${good.length ? "A second reader argued against each one." : "The case against each one is below. Going deeper may change that."}</p>${stale}${row.status === "failed" ? `<p class="ac-bad">${esc(row.problem ?? "That did not work. Try again.")}</p>` : ""}<form method="post" action="${here}/write" data-rs-pick><ol class="pts">${cards}</ol>${go}</form>${out.length ? `<h2 class="rs-h2">Did not hold up</h2><ol class="pts">${out.map((x) => pointCard(x, false)).join("")}</ol>` : ""}${own || redo ? `<div class="rw-c">${own}${redo}</div>` : ""}</section>`;
}

/** Counts what is picked on the button. The form works without it. */
export const PICK = `(function(){var f=document.querySelector("[data-rs-pick]"),b=f&&f.querySelector("[data-rs-write]");if(!b)return;function c(){var k=f.querySelectorAll("input[name=p]:checked").length;b.disabled=!k||k>3;b.textContent=!k?"Pick a point to write from":k>3?"Pick three at most":k===1?"Write a piece from this point":"Write a piece from these "+k;}f.addEventListener("change",c);addEventListener("pageshow",c);c();f.addEventListener("submit",function(){setTimeout(function(){b.disabled=true;b.textContent="Starting the piece…";},0);});})();`;

// ---- asking -------------------------------------------------------------------------

/** A question he has asked before, with where it stands. */
export interface Asked {
  href: string;
  title: string;
  state: string;
  at: string;
}

const choice = (name: string, value: string, words: string, picked = false) =>
  `<label><input type="radio" name="${name}" value="${value}"${picked ? " checked" : ""}><span>${esc(words)}</span></label>`;

export function renderResearch(a: {
  list: Asked[];
  connected: boolean;
  claim?: boolean;
  say?: string;
  error?: string | undefined;
}): string {
  const group = (name: string, inside: string) =>
    `<fieldset class="rs-seg"><legend>${name}</legend>${inside}</fieldset>`;
  // The choices sit inside the box's own form, under what he types.
  const ask = box(
    "/op/research/start",
    a.claim ? "A claim you have heard, in one sentence" : "What do you want to know?",
    true,
    "",
    a.say ?? "",
  ).replace(
    "</form>",
    `</form><div class="rs-opts">${group("What for", `${choice("what", "question", "Find out", !a.claim)}${choice("what", "claim", "Test a claim", a.claim)}`)}${group("How long", `${choice("length", "", "As long as it needs", true)}${choice("length", "short", "Short")}`)}${group("Who does it", `${choice("who", "usual", "Usual team, about 50¢", true)}${choice("who", "claude", "Claude, costs more")}`)}</div>`,
  );
  const form = ask
    .replaceAll('type="radio"', 'type="radio" form="rs-ask"')
    .replace("data-ac-form>", 'data-ac-form id="rs-ask">');
  const shown = a.list.slice(0, 12);
  const rest = a.list.slice(12);
  const row = (x: Asked) =>
    rowOf({ href: x.href, title: questionOf(x.title), about: esc(`${x.state}. ${day(x.at)}`) });
  return shell({
    title: "Research",
    description: "Ask a question and have it researched.",
    path: "/admin/research",
    signedIn: true,
    noindex: true,
    mainClass: "adm-page",
    body: adminFrame(
      "search",
      `<div class="ac-home rs-home">${searchBack()}<h1>Research a question</h1><p class="rs-sub">It reads the web and everything you already have. A report takes about twenty minutes, then it shows you the points it could make.</p>${a.error ? `<p class="adm-flash bad" role="alert">${esc(a.error)}</p>` : ""}${a.connected ? form : '<p class="adm-flash bad">Claude is not connected. Paste your key in <a href="/admin/settings">Settings</a>.</p>'}${shown.length ? `<section class="rw"><h2>Your research</h2><div class="rw-c">${shown.map(row).join("")}${rest.length ? `<details class="rs-more"><summary>${rest.length} older</summary>${rest.map(row).join("")}</details>` : ""}</div></section>` : ""}</div><script>${SCRIPT}</script>`,
      { flush: true },
    ),
  });
}
