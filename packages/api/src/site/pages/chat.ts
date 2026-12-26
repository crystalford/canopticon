// Admin's chat (2026-12-24, the author's chatbot CMS; docs/areas/admin.md).
// One box: say what should change on the site, or what to write. A change is
// shown old and new with the page as it would look; a piece is shown as it is
// written. Nothing is live until Publish.

import type { AddOnId } from "../../addons/list";
import { on } from "../../addons/state";
import type { PieceState } from "../../chat/piece";
import type { Change, Chat, ChatMessage } from "../../chat/store";
import { goneTo } from "../../clips/board";
import { type ClipRow, clipHeadline } from "../../clips/data";
import type { Making } from "../../story/making";
import { waitsOnDocument } from "../../write/check";
import { offLength } from "../../write/length";
import { wordCount } from "../../write/progress";
import { catalog } from "../catalog";
import { shown, withEdits } from "../edits";
import { esc, shell } from "../layout";
import { type AdminPlace, adminFrame } from "./admin-frame";
import { TICK, box, cost, day, inStory, prose } from "./chat-parts";
import { mark } from "./clips-board";
import { entryRow } from "./entry";
import { photoCard, renderFront } from "./front";
import { PICK, pointsScreen, questionOf, reportScreen, steps, workPanel } from "./research";
import { stepsSummary } from "./write";

const page = (title: string, path: string, body: string, place: AdminPlace = "home") =>
  shell({
    title,
    description: "Change the site, or write a piece, by asking.",
    path,
    signedIn: true,
    noindex: true,
    mainClass: "adm-page",
    body: adminFrame(place, `${body}<script>${SCRIPT}</script>`, { flush: true }),
  });

/** A start that is an address has a page of its own. */
const STARTS: Array<[string, string, AddOnId?]> = [
  ["Write a piece", "Write a piece about ", "pieces"],
  ["Research a question", "/admin/research", "research"],
  ["Test a claim", "/admin/research?what=claim", "research"],
  ["Read a document", "Read "],
  ["Change the front page", "Lead the front page with "],
  ["Change a title or photo", "Change the title of "],
];

/** The box's first words, when another page sends him here to begin. */
export const beginWith = (what: string | undefined): string =>
  what === "piece" && on("pieces")
    ? "Write a piece about "
    : what === "research" && on("research")
      ? "Research this: "
      : "";

const FIELD_WORDS = {
  lead: "Top of the front page",
  title: "Title",
  line: "Line under the title",
  photo: "Photo",
} as const;

const titleAt = (route: string) => {
  const e = catalog().find((i) => i.route === route)?.entry;
  return e ? shown(e).title : route;
};

/** Something he uploaded that waits for a decision. */
export type WaitingUpload = { title: string; about: string };
/** Work begun before there was a chat for it. */
export type OlderWork = {
  href: string;
  title: string;
  what: string;
  cents: number;
  updatedAt: string;
};
const LISTED = 8;

export function renderChatHome(a: {
  chats: Chat[];
  older?: OlderWork[];
  waiting: Change[];
  uploads?: WaitingUpload[];
  monthCents: number;
  /** How Claude is reached, or null when it is not connected. */
  route: "gateway" | "anthropic" | null;
  error?: string | undefined;
  done?: string | undefined;
  /** What the box opens with (beginWith). */
  say?: string;
  /** What else needs him, from the clipper: each a line, why, and where to go. */
  needs?: Array<{ href: string; title: string; about: string; act: string }>;
  /** The best clips of the last two days (admin-home.ts), best first. */
  best?: ClipRow[];
  /** What he has begun and put work into, newest first (story/making.ts). */
  making?: Making[];
}): string {
  const row = (href: string, title: string, about: string, act = "") =>
    `<a href="${esc(href)}" class="ac-row"><span><b>${esc(title)}</b><span>${esc(about)}</span></span>${act ? `<span class="btn sm">${act}</span>` : ""}</a>`;
  const changes = a.waiting.flatMap((c) => {
    const e = c.edits[0];
    if (!e) return [];
    const where = e.field === "lead" ? "" : `, ${titleAt(e.route)}`;
    const more = c.edits.length > 1 ? `, and ${c.edits.length - 1} more` : "";
    return [
      row(`/admin/chat/${c.chatId}`, e.says, `${FIELD_WORDS[e.field]}${where}${more}`, "Look"),
    ];
  });
  const uploads = (a.uploads ?? []).slice(0, 4);
  const rest = (a.uploads ?? []).length - uploads.length;
  const waiting = [
    ...changes,
    ...uploads.map((u) => row("/admin/uploads", u.title, u.about, "Open")),
    ...(rest > 0 ? [row("/admin/uploads", `${rest} more uploads`, "Waiting for you", "Open")] : []),
    ...(a.needs ?? []).map((n) => row(n.href, n.title, n.about, n.act)),
  ].join("");
  // The day's clips, where each has gone, and a way to it (2026-12-26): Home
  // had the work and the chats, and nothing of what the clipper made.
  const clips = (a.best ?? [])
    .map((r) => {
      const gone = [...goneTo(r)].filter(([, g]) => g.due === undefined).map(([p]) => p);
      const score = r.post_score != null ? r.post_score + (r.post_timing ?? 0) : null;
      return `<a href="/admin/clips/${r.id}" class="ac-clip"><span class="cb-t"><img src="/clips/${r.id}.jpg" alt="" loading="lazy">${score !== null ? `<em>${score}</em>` : ""}</span><b>${esc(clipHeadline(r))}</b><span>${gone.length ? gone.map((p) => mark(p, 20)).join("") : "Posted nowhere yet"}</span></a>`;
    })
    .join("");
  const begun = (a.making ?? []).slice(0, 5);
  const more = (a.making ?? []).length - begun.length;
  const making = begun
    .map((m) => row(m.href, m.title, `${m.kind}, ${m.state}. ${day(m.at)}`))
    .join("");
  // One list, whichever door the work came in by.
  const all = [
    ...a.chats.map((c) => ({
      href: `/admin/chat/${c.id}`,
      title: c.title,
      about: c.working ? "Working now" : `${day(c.updatedAt)}, ${cost(c.cents)}`,
      at: c.updatedAt,
    })),
    ...(a.older ?? []).map((o) => ({
      href: o.href,
      title: o.title,
      about: `${o.what[0]?.toUpperCase()}${o.what.slice(1)}, ${day(o.updatedAt)}, ${cost(o.cents)}`,
      at: o.updatedAt,
    })),
  ].sort((x, y) => y.at.localeCompare(x.at));
  const rows = all.map((x) => row(x.href, x.title, x.about));
  const older = rows.slice(LISTED);
  const chats = `${rows.slice(0, LISTED).join("")}${older.length ? `<details class="ac-more"><summary>${older.length} older</summary>${older.join("")}</details>` : ""}`;
  const billed =
    a.route === "gateway"
      ? "Billed to your Cloudflare account."
      : a.route === "anthropic"
        ? "Claude is billed to your own key."
        : "";
  return page(
    "Home",
    "/admin",
    `<div class="ac-home"><h1>What do you want to do?</h1>${a.done ? `<p class="adm-flash" role="status">${esc(a.done)}</p>` : ""}${a.error ? `<p class="adm-flash bad" role="alert">${esc(a.error)}</p>` : ""}${
      a.route
        ? `${box("/op/chat/start", "Say it in your own words", true, "", a.say)}<div class="ac-starts" data-ac-starts hidden>${STARTS.filter(
            ([, , of]) => !of || on(of),
          )
            .map(([name, text]) =>
              text.startsWith("/")
                ? `<a href="${text}">${esc(name)}</a>`
                : `<button type="button" data-ac-start="${esc(text)}">${esc(name)}</button>`,
            )
            .join("")}</div>`
        : '<p class="adm-flash bad">Claude is not connected. Paste your key in <a href="/admin/settings">Settings</a>.</p>'
    }${waiting ? `<section class="ac-list"><h2>Needs you</h2>${waiting}</section>` : ""}${clips ? `<section class="ac-clips"><h2>Best clips, last two days <a href="/admin/clips">All clips</a></h2><div>${clips}</div></section>` : ""}${making ? `<section class="ac-list"><h2>Pick up where you left off</h2>${making}${more > 0 ? `<p class="ac-all"><a href="/admin/making">${more} more in Making</a></p>` : ""}</section>` : ""}${rows.length ? `<section class="ac-list"><h2>Recent chats</h2>${chats}</section>` : ""}<p class="ac-note">${on("files") ? '<a href="/admin/uploads">All your uploads</a>' : ""} <a href="/admin/today">What ran today</a> <span>${a.route ? `${cost(a.monthCents)} spent here this month. ${billed}` : ""}</span></p></div>`,
  );
}

/** The change as cards: the piece on the front page and in a list. */
function cardsOf(c: Change): string {
  const routes = [...new Set(c.edits.map((e) => (e.field === "lead" ? e.now : e.route)))].filter(
    (r): r is string => !!r && r !== "/",
  );
  const lead = c.edits.some((e) => e.field === "lead");
  return withEdits(c.edits, () =>
    routes
      .slice(0, 3)
      .map((r) => {
        const e = catalog().find((i) => i.route === r)?.entry;
        return e ? photoCard(e, lead && c.edits.find((x) => x.field === "lead")?.now === r) : "";
      })
      .join(""),
  );
}

const STATUS = {
  waiting: "",
  live: "Live on the site",
  undone: "Undone. The site is as it was before.",
  dropped: "Set aside. Nothing changed.",
  replaced: "Replaced by the newer version below.",
} as const;

function changeCard(c: Change, cents: number): string {
  const many = new Set(c.edits.filter((e) => e.field !== "lead").map((e) => e.route)).size > 1;
  const rows = c.edits
    .map(
      (e) =>
        `<div class="ac-ed"><h3>${esc(FIELD_WORDS[e.field])}${many && e.field !== "lead" ? `<span>${esc(titleAt(e.route))}</span>` : ""}</h3><p class="was"><span class="vh">Was: </span>${esc(e.was)}</p><p class="now"><span class="vh">Would be: </span>${esc(e.says)}</p></div>`,
    )
    .join("");
  const act = (name: string, words: string, primary = false) =>
    `<button type="submit" class="btn${primary ? " primary" : ""}" formaction="/op/chat/change/${esc(c.id)}/${name}">${words}</button>`;
  const foot =
    c.status === "waiting"
      ? `${act("publish", "Publish", true)}${act("drop", "Leave it as it is")}`
      : c.status === "live"
        ? `<span class="ac-live">${TICK}${STATUS.live}</span>${act("undo", "Undo")}<a class="btn" href="/?fresh=1">See the site</a>`
        : c.status === "undone"
          ? `<span>${STATUS.undone}</span>${act("publish", "Publish it again")}`
          : `<span>${STATUS[c.status]}</span>`;
  const over = c.status === "replaced" || c.status === "dropped";
  const cards = over ? "" : cardsOf(c);
  return `<form method="post" class="ac-ch${over ? " over" : ""}" id="c-${esc(c.id)}">${cards ? `<div class="ac-pic" inert>${cards}</div>` : ""}${rows}<div class="ac-act">${foot}${c.status === "waiting" ? `<a class="ac-full" href="/admin/chat/change/${esc(c.id)}/preview" target="_blank" rel="noopener">See the whole page</a>` : ""}${cents ? `<span class="ac-c">${cost(cents)}</span>` : ""}</div></form>`;
}

/** The conversation with the writer, each run of steps folded into a line. */
function pieceLog(p: PieceState): string {
  const out: string[] = [];
  let run: string[] = [];
  const flush = () => {
    if (run.length === 1) out.push(`<ul class="ac-did"><li>${TICK}${esc(run[0] ?? "")}</li></ul>`);
    else if (run.length)
      out.push(
        `<details class="ac-steps"><summary>${TICK}${esc(stepsSummary(run))}</summary><ul>${run.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></details>`,
      );
    run = [];
  };
  for (const i of p.items) {
    if (i.who === "activity" || i.who === "update") {
      run.push(i.text);
      continue;
    }
    flush();
    if (i.who === "you") out.push(`<div class="ac-me">${prose(i.text)}</div>`);
    else if (i.who === "claude") out.push(`<div class="ac-it">${prose(i.text)}</div>`);
    else
      out.push(
        (i.toolUseId && p.cards.get(i.toolUseId)) || `<p class="ac-prop">${esc(i.text)}</p>`,
      );
  }
  flush();
  return out.join("");
}

/** Where the work stands, with its buttons. Nothing before there is a page. */
/** Nothing was written: why, and what to do about it. */
function emptyCard(p: PieceState, chat: Chat, asked: string): string {
  if (p.draft.kind !== "article" || p.stopped) return "";
  const s = chat.story;
  return `<div class="ac-ch" id="piece"><div class="ac-ed"><h3>Nothing is written yet</h3><p class="ac-dek">If it asked you something, answer below. The writer works from what you kept and what is already on the site, and does not go on the web. Research does, and the piece can be written from that.</p></div>${s && on("research") ? inStory(s, `Research this on the web, so a piece can be written from it: ${asked}`, "Research it first", true) : ""}${s ? `<p class="ac-next"><a class="btn" href="/admin/search?for=${esc(s)}">Find more to keep</a></p>` : ""}</div>`;
}

function pieceCard(p: PieceState, chat: Chat, asked = ""): string {
  const d = p.draft;
  // A report has screens of its own (research.ts).
  if (d.kind === "research") return "";
  const to = (action: string, label: string, primary = false) =>
    `<button type="submit" class="btn${primary ? " primary" : ""}" formaction="${action}">${label}</button>`;
  const read = `<a class="btn ac-read" href="/admin/write/${esc(d.id)}/preview" target="_blank" rel="noopener">${d.kind === "read" ? "See what it found" : "Read it"}</a>`;
  const card = (
    kind: string,
    title: string,
    line: string,
    why: string,
    buttons: string,
    foot: string,
    after = "",
  ) =>
    `<div class="ac-ch" id="piece"><form method="post"><div class="ac-ed"><h3>${kind}</h3><p class="now">${esc(title)}</p>${line ? `<p class="ac-dek">${line}</p>` : ""}</div>${why}<div class="ac-act">${buttons}${read}<span class="ac-c">${foot}</span></div></form>${after}</div>`;
  if (d.kind === "read") {
    if (!p.read?.readId) return "";
    const on = `/op/read/${esc(p.read.readId)}`;
    return card(
      "What it found",
      d.meta.title?.replace(/^Read: /, "") ?? "The document",
      p.read.receipt,
      "",
      p.read.shown
        ? `<span class="ac-live">${TICK}On the document's page</span>${to(`${on}/hide`, "Take it off")}`
        : to(`${on}/show`, "Show it on the document's page", true),
      cost(chat.cents),
    );
  }
  if (!d.body.trim()) return emptyCard(p, chat, asked);
  const words = wordCount(d.body);
  const file = `<a class="ac-dl" href="/admin/write/${esc(d.id)}/article.md" download>Download it</a>`;
  const ready = !p.problems.length;
  const off = offLength(d.meta.length, words) ? ` (you asked for ${d.meta.length?.say})` : "";
  const foot = `${words.toLocaleString("en-CA")} words${esc(off)}, ${cost(chat.cents)}. ${file}`;
  const stop = p.live ? "Before the changes can be published" : "Before it can be published";
  // What the chat can fix is asked of it; a document still waiting is his to
  // publish, so that one leads to it.
  const fixable = p.problems.filter((x) => !waitsOnDocument(x));
  const acts = `${fixable.length ? `<button type="button" class="btn ac-fix" data-ac-ask="${esc(`Fix what keeps this from publishing:\n${fixable.map((x) => `- ${x}`).join("\n")}`)}">Ask it to fix this</button>` : ""}${fixable.length < p.problems.length ? `<a class="btn ac-fix" href="/admin/uploads">Open your uploads</a>` : ""}`;
  const why = p.problems.length
    ? `<div class="ac-ed"><h3>${stop}</h3><ul class="ac-why">${p.problems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${acts}</div>`
    : "";
  const own = `/op/chat/${esc(chat.id)}/piece`;
  const route = p.live ? `/articles/${p.live.slug}` : "";
  const buttons = p.live
    ? `<span class="ac-live">${TICK}Live on the site</span>${p.live.changed && ready ? to(`${own}/publish`, "Publish the changes", true) : ""}${to(`${own}/down`, "Take it down")}<a class="btn" href="${esc(route)}?fresh=1">See it</a>`
    : ready
      ? to(`${own}/publish`, "Publish", true)
      : "";
  // A piece written here has no photograph; the site's chat can find one.
  const photo = p.live
    ? `<form method="post" action="/op/chat/start" enctype="multipart/form-data" class="ac-next"><input type="hidden" name="text" value="${esc(`Find a photo for ${route}`)}" /><button type="submit" class="btn">Find a photo for it</button></form>`
    : "";
  return card(
    "The piece",
    d.meta.title || "Untitled",
    d.meta.dek ? esc(d.meta.dek) : "",
    why,
    buttons,
    foot,
    photo,
  );
}

export function renderChat(a: {
  chat: Chat;
  messages: ChatMessage[];
  changes: Change[];
  /** Send the open question as soon as the page is up. */
  start: boolean;
  /** The piece this chat is writing. */
  piece?: PieceState | null;
  /** The story it was begun from. */
  story?: { slug: string; title: string } | null;
  /** Research: the points, in place of the report. */
  at?: string | undefined;
  error?: string | undefined;
  done?: string | undefined;
}): string {
  const piece = a.piece ?? null;
  if (piece?.draft.kind === "research") return researchChat({ ...a, piece });
  const said = a.messages
    .map((m) => {
      if (m.role === "user") return `<div class="ac-me">${prose(m.text)}</div>`;
      const c = m.changeId ? a.changes.find((x) => x.id === m.changeId) : undefined;
      return `${m.did.length ? `<ul class="ac-did">${m.did.map((d) => `<li>${TICK}${esc(d)}</li>`).join("")}</ul>` : ""}${m.text ? `<div class="ac-it">${prose(m.text)}</div>` : ""}${c ? changeCard(c, m.cents) : ""}`;
    })
    .join("");
  const log = `${said}${piece ? pieceLog(piece) : ""}`;
  const working = a.chat.working;
  const open =
    !working && (piece ? piece.stopped : a.messages[a.messages.length - 1]?.role === "user");
  const send = `/op/chat/${esc(a.chat.id)}/send`;
  const again = `<form method="post" action="${send}" class="ac-again" data-ac-again${a.start ? " hidden" : ""}><p>${piece?.items.length ? "It stopped before it finished." : "This one was not answered."}</p><button type="submit" class="btn">${piece?.items.length ? "Go on" : "Try again"}</button></form>`;
  const last = [...a.changes].reverse().find((c) => c.status === "waiting");
  // Written from points he picked: the way back to them.
  const from = /^[a-f0-9]{16}$/.test(piece?.draft.meta.fromChat ?? "")
    ? piece?.draft.meta.fromChat
    : undefined;
  const drawn = !!piece && (piece.draft.kind === "read" || !!piece.draft.body.trim());
  const shownAs =
    piece?.draft.kind === "article"
      ? piece.live
        ? piece.live.changed
          ? "Changes not live"
          : "Live"
        : "Not live"
      : "Private";
  const heading = piece?.draft.kind === "read" ? "What it found" : "As it would look";
  const side = piece
    ? drawn
      ? `<aside class="ac-side" aria-label="${heading}"><div class="ac-side-h"><b>${heading}</b><span>${shownAs}</span></div><div class="ac-frame"><iframe src="/admin/write/${esc(piece.draft.id)}/preview" title="${heading}" loading="lazy" data-ac-piece></iframe></div></aside>`
      : ""
    : last
      ? `<aside class="ac-side" aria-label="The page as it would look"><div class="ac-side-h"><b>As it would look</b><span>Not live</span></div><div class="ac-frame"><iframe src="/admin/chat/change/${esc(last.id)}/preview#fp-new" title="The page as it would look" loading="lazy" data-ac-frame></iframe></div></aside>`
      : "";
  return page(
    a.chat.title,
    `/admin/chat/${a.chat.id}`,
    `<div class="ac${side ? " two" : ""}" data-ac="${send}"${a.start && open ? " data-ac-go" : ""}><section class="ac-talk"><div class="ac-top"><h1>${esc(a.chat.title)}</h1><a href="/admin" class="btn sm">New chat</a></div>${from ? steps(2, [`/admin/chat/${from}`, `/admin/chat/${from}?at=points`]) : ""}${a.story ? `<p class="ac-in">In the story <a href="/admin/stories/${esc(a.story.slug)}" class="ulink">${esc(a.story.title)}</a></p>` : ""}<div class="ac-log" data-ac-log aria-live="polite">${log}${piece && !working ? pieceCard(piece, a.chat, a.messages.find((m) => m.role === "user")?.text ?? "") : ""}${a.error ? `<p class="ac-bad" role="alert">${esc(a.error)}</p>` : ""}${a.done ? `<p class="ac-ok" role="status">${esc(a.done)}</p>` : ""}${working ? `<div class="ac-wait" data-ac-poll>${esc(a.chat.line ?? "Working…")}</div>` : ""}${open ? again : ""}</div>${box(send, piece?.draft.kind === "article" && drawn ? "Ask for a change to the piece" : "Reply")}</section>${side}</div>`,
  );
}

/** A question being researched: what it has while it works, then the report or
 *  the points it could make, with what was said folded under it. */
function researchChat(a: Parameters<typeof renderChat>[0] & { piece: PieceState }): string {
  const { chat, piece } = a;
  const send = `/op/chat/${esc(chat.id)}/send`;
  const asked = a.messages.find((m) => m.role === "user")?.text ?? "";
  const now = piece.research?.now ?? null;
  const drawn = !!piece.draft.body.trim() && !now;
  const row = piece.research?.points;
  const points = drawn && a.at === "points" && !!row;
  // What he has said since it was first written stays in view, with its answer.
  let last = -1;
  piece.items.forEach((x, i) => {
    if (x.who === "you") last = i;
  });
  const own = a.messages
    .map((m) => `<div class="${m.role === "user" ? "ac-me" : "ac-it"}">${prose(m.text)}</div>`)
    .join("");
  const early = `${own}${pieceLog({ ...piece, items: last < 0 ? piece.items : piece.items.slice(0, last) })}`;
  const late = last < 0 ? "" : pieceLog({ ...piece, items: piece.items.slice(last) });
  const waiting = chat.working
    ? `<div class="ac-wait" data-ac-poll>${esc(chat.line ?? "Working…")}</div>`
    : "";
  const open = piece.stopped && !chat.working;
  const pointing = row?.status === "working";
  const again = `<form method="post" action="${send}" class="ac-again" data-ac-again${a.start ? " hidden" : ""}><p>${pointing ? "The points are not worked out yet." : "It stopped before it finished."}</p><button type="submit" class="btn">Go on</button></form>`;
  const told = `<details class="rs-said"><summary>What was said</summary><div>${early}</div></details>`;
  const flash = `${a.error ? `<p class="ac-bad" role="alert">${esc(a.error)}</p>` : ""}${a.done ? `<p class="ac-ok" role="status">${esc(a.done)}</p>` : ""}`;
  const body = drawn
    ? `${points ? "" : late}${flash}${pointing || (last >= 0 && !points) ? `${waiting}${open ? again : ""}` : ""}${points ? pointsScreen(piece, chat) : reportScreen(piece, chat)}${pointing || (last >= 0 && !points) ? "" : `${waiting}${open ? again : ""}`}${points ? "" : told}`
    : `<section class="rs">${piece.draft.meta.mode === "thesis" ? "" : steps(0)}<h1 class="rs-h">${esc(questionOf(asked))}</h1><div data-rs-now>${now && (chat.working || now.notes || now.pages) ? workPanel(now) : ""}</div></section>${flash}${last < 0 ? "" : late}${waiting}${open ? again : ""}${piece.items.length || a.messages.length > 1 ? told : ""}`;
  const side = drawn
    ? `<aside class="ac-side" aria-label="The report"><div class="ac-side-h"><b>The report</b><span>Private</span></div><div class="ac-frame"><iframe src="/admin/write/${esc(piece.draft.id)}/preview" title="The report" loading="lazy" data-ac-piece></iframe></div></aside>`
    : "";
  return page(
    chat.title,
    `/admin/chat/${chat.id}`,
    `<div class="ac${side ? " two" : ""}" data-ac="${send}" data-rs${a.start && open ? " data-ac-go" : ""}><section class="ac-talk"><div class="ac-top"><p><a href="/admin/research">Your research</a></p></div>${a.story ? `<p class="ac-in">In the story <a href="/admin/stories/${esc(a.story.slug)}" class="ulink">${esc(a.story.title)}</a></p>` : ""}<div class="ac-log" data-ac-log aria-live="polite">${body}</div><div${points ? " hidden" : ""}>${box(send, drawn ? "Ask for a change to the report" : "Reply")}</div></section>${side}</div>${points ? `<script>${PICK}</script>` : ""}`,
    "research",
  );
}

/** The whole page with a change on it: the front page when the change shows
 *  there, else the piece as it is listed. */
export function renderChangePreview(c: Change): string {
  const routes = c.edits.map((e) => e.route);
  return withEdits(c.edits, () => {
    const front = renderFront({});
    // Only the top of the page is in view, so a piece further down is shown
    // on its own instead.
    const top = front.slice(front.indexOf('class="fp-top"')).split("</section>")[0] ?? "";
    if (c.edits.some((e) => e.field === "lead") || routes.some((r) => top.includes(`href="${r}"`)))
      return front;
    const entries = [...new Set(routes)].flatMap(
      (r) => catalog().find((i) => i.route === r)?.entry ?? [],
    );
    return shell({
      title: "As it would look",
      description: "A change that is not live yet.",
      path: "/admin/chat",
      noindex: true,
      body: `<section class="fp-top"><div class="sec-h fp-sh"><h2 id="fp-new">As a card</h2></div>${entries.map((e) => photoCard(e, true)).join("")}</section><section class="sec"><div class="sec-h"><h2>In a list</h2></div><div class="entr-list">${entries.map(entryRow).join("")}</div></section>`,
    });
  });
}

/** Runs the box wherever it stands: Home, a chat, a story. */
export const SCRIPT = `(function(){
var d=document,root=d.querySelector("[data-ac]"),form=d.querySelector("[data-ac-form]"),box=form&&form.querySelector("textarea");
var starts=d.querySelector("[data-ac-starts]");
if(starts){starts.hidden=false;starts.addEventListener("click",function(e){var b=e.target.closest("[data-ac-start]");if(!b)return;box.value=b.getAttribute("data-ac-start");box.focus();box.setSelectionRange(box.value.length,box.value.length);});}
if(box)box.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&matchMedia("(pointer:fine)").matches){e.preventDefault();form.requestSubmit();}});
var file=form&&form.querySelector("[data-ac-file]"),names=form&&form.querySelector("[data-ac-files]");
function label(){var n=file.files.length;names.textContent=!n?"Add a file":n===1?file.files[0].name:n+" files";}
if(file){file.addEventListener("change",label);label();}
if(!root){if(form)form.addEventListener("submit",function(e){if(!box.value.trim()&&!file.files.length){e.preventDefault();return;}form.classList.add("busy");});return;}
var log=root.querySelector("[data-ac-log]"),url=root.getAttribute("data-ac"),busy=false;
function stopper(w){var b=d.createElement("button");b.type="button";b.className="btn sm ac-stop";b.textContent="Stop";b.onclick=function(){b.disabled=true;b.textContent="Stopping…";fetch(url.replace(/send$/,"stop"),{method:"POST"});};w.parentNode.insertBefore(b,w.nextSibling);return b;}
function add(cls,text){var n=d.createElement("div");n.className=cls;n.textContent=text;log.appendChild(n);return n;}
function down(){var l=log.lastElementChild;if(l)l.scrollIntoView({block:"nearest"});}
function again(){location.replace(location.pathname+(/[?&]at=points/.test(location.search)&&root.hasAttribute("data-rs")?"?at=points":""));}
function panel(s){var p=root.querySelector("[data-rs-now]");if(p&&s.panel)p.innerHTML=s.panel;}
function state(){return fetch(location.pathname+"/state",{headers:{accept:"application/json"}}).then(function(r){return r.json();});}
function poll(w){busy=true;form.classList.add("busy");
setTimeout(function(){state().then(function(s){if(!s.working){again();return;}w.textContent=s.now||"Working…";panel(s);poll(w);}).catch(function(){poll(w);});},4000);}
function run(data){
if(busy)return;busy=true;form.classList.add("busy");
var ag=log.querySelector("[data-ac-again]");if(ag)ag.remove();
var card=d.getElementById("piece");if(card&&!root.hasAttribute("data-rs"))card.hidden=true;
if(root.querySelector("[data-rs-now]")){var lk=setInterval(function(){if(!busy){clearInterval(lk);return;}state().then(panel).catch(function(){});},7000);}
var text=data&&data.get("text");if(data)add("ac-me",text||"Added a file");
var w=add("ac-wait","Looking…");down();
var problem="",started=false;
function fail(m,kept){var sb=log.querySelector(".ac-stop");if(sb)sb.remove();busy=false;form.classList.remove("busy");w.className="ac-bad";w.textContent=m;if(kept||!data){var b=d.createElement("button");b.type="button";b.className="btn";b.textContent="Try again";b.onclick=function(){w.remove();run(null);};w.appendChild(b);}else{box.value=text;}down();}
fetch(url,{method:"POST",headers:{accept:"application/x-ndjson"},body:data||new FormData()}).then(function(r){
if(!r.ok||!r.body)throw new Error("The site did not answer ("+r.status+").");
started=true;
var rd=r.body.getReader(),dec=new TextDecoder(),buf="",t0=Date.now();
var clock=setInterval(function(){if(!w.isConnected){clearInterval(clock);return;}if(Date.now()-t0>25000&&!w.querySelector("span")){var n=d.createElement("span");n.textContent="You can leave this page. It keeps going.";w.appendChild(n);if(!log.querySelector(".ac-stop"))stopper(w);}},3000);
function step(){return rd.read().then(function(x){
if(x.done){clearInterval(clock);return;}buf+=dec.decode(x.value,{stream:true});var ls=buf.split("\\n");buf=ls.pop();
ls.forEach(function(l){if(!l.trim())return;var e=JSON.parse(l);if(e.type==="did"){var keep=w.querySelector("span");w.textContent=e.text;if(keep)w.appendChild(keep);down();}if(e.type==="error")problem=e.message;});
return step();});}
return step();
}).then(function(){if(problem){fail(problem,true);return;}again();}).catch(function(e){
if(started){w.textContent="Still working…";poll(w);return;}
fail(e.message||"The connection dropped. Try again.");});
}
var quote="",qb=form.querySelector("[data-ac-quote]");
window.addEventListener("message",function(e){if(e.origin!==location.origin||!e.data||e.data.type!=="canopticon-flag")return;quote=e.data.text||"";qb.hidden=!quote;qb.textContent=quote;box.placeholder="What should change here?";box.focus();});
qb.addEventListener("click",function(){quote="";qb.hidden=true;});
form.addEventListener("submit",function(e){e.preventDefault();var t=box.value.trim();if(busy||(!t&&!file.files.length))return;var f=new FormData(form);f.set("text",quote?"> "+quote+"\\n\\n"+t:t);box.value="";file.value="";label();quote="";qb.hidden=true;run(f);});
var ag=log.querySelector("[data-ac-again]");
if(ag)ag.addEventListener("submit",function(e){e.preventDefault();run(null);});
var fr=root.querySelector("[data-ac-frame],[data-ac-piece]");
if(fr){var wide=fr.hasAttribute("data-ac-piece")?760:1180;var fit=function(){var p=fr.parentElement,s=Math.min(1,p.clientWidth/wide);if(!s)return;fr.style.width=p.clientWidth/s+"px";fr.style.height=p.clientHeight/s+"px";fr.style.transform="scale("+s+")";};fit();if(window.ResizeObserver)new ResizeObserver(fit).observe(fr.parentElement);}
log.querySelectorAll("[data-ac-ask]").forEach(function(fix){fix.addEventListener("click",function(){var f=new FormData();f.set("text",fix.getAttribute("data-ac-ask"));run(f);});});
var p=log.querySelector("[data-ac-poll]");
if(p){stopper(p);poll(p);down();}
else if(root.hasAttribute("data-ac-go")){history.replaceState(null,"",location.pathname+(/at=points/.test(location.search)?"?at=points":""));run(null);}
else if(log.children.length>3&&!location.hash&&!root.hasAttribute("data-rs"))form.scrollIntoView({block:"end"});
})();`;
