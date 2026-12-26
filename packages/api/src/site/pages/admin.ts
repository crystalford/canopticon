// /admin/uploads (2026-12-24; it was the right half of Writing). "Waiting for
// you": one card per decision, each with one primary action and a ⋯ menu;
// decided cards come back with Show decided.
//
// "Nothing publishes without Publish." An upload is read and sorted by its
// shape (lib/sort-upload.ts) and waits here as working-material. Every
// button is a plain form POST to /op/admin/* (operator/routes/admin.ts), so
// the page works without script; /site.js adds drag-and-drop.

import { SORT_LABELS, type SortedAs } from "../../lib/sort-upload";
import type { Draft } from "../../write/drafts";
import type { ReadBadge } from "../../write/read";
import type { AdminModel, AdminPiece } from "../admin-data";
import { allArticles, staleMarks } from "../content/store";
import { hubTopics } from "../data";
import { esc, shell } from "../layout";
import { kindColours, shortDate } from "../theme";
import { adminFrame, adminHead } from "./admin-frame";

const KIND_PAIR: Record<string, readonly [string, string]> = {
  research: kindColours("Research"),
  article: kindColours("Article"),
  paper: kindColours("Paper"),
  personal: kindColours("Personal"),
  concept: kindColours("Concept"),
  failed: ["#fbe9df", "#8a3a1f"],
};

const STATUS_PAIR = {
  ready: ["#e3f0e6", "#1f5e36"],
  held: ["#f3e9d4", "#6b4e14"],
  needs: ["#fbe9df", "#8a3a1f"],
  done: ["#efebe1", "#15171c"],
} as const;

function chip(label: string, pair: readonly [string, string]): string {
  return `<span class="d-chip" style="background:${pair[0]};color:${pair[1]}">${esc(label)}</span>`;
}

/** The ⋯ menu: secondary actions, each a real button or link. */
function more(items: string[]): string {
  const list = items.filter(Boolean);
  return list.length
    ? `<details class="more"><summary aria-label="More actions" title="More">⋯</summary><div class="more-menu">${list.join("")}</div></details>`
    : "";
}

function card(args: {
  kind: string;
  kindLabel: string;
  status: string;
  statusPair: readonly [string, string];
  when: string;
  title: string;
  note: string;
  /** The one primary action, then the ⋯ menu. */
  act?: string;
  /** Below the note (a disclosure, a list). */
  after?: string;
  /** The form the card's buttons belong to, as an opening tag. */
  form?: string;
  muted?: boolean;
}): string {
  const inner = `<div class="d-top">${chip(args.kindLabel, KIND_PAIR[args.kind] ?? KIND_PAIR.research ?? ["#efebe1", "#15171c"])}${chip(args.status, args.statusPair)}${args.when ? `<span class="d-when">${esc(args.when)}</span>` : ""}</div><div class="d-main"><div class="d-title">${esc(args.title)}</div>${args.act ? `<div class="d-act">${args.act}</div>` : ""}</div><div class="d-note">${args.note}</div>${args.after ?? ""}`;
  return `<div class="d-card${args.muted ? " muted" : ""}">${args.form ? `${args.form}${inner}</form>` : inner}</div>`;
}

/** Read it, or the read there is, as a menu item. */
function readItem(p: AdminPiece, r: ReadBadge | undefined): string {
  return r?.draftId
    ? `<a href="/admin/write/${esc(r.draftId)}">Its read</a>`
    : `<button type="submit" formaction="/op/read/${esc(p.slug)}" formnovalidate>Read it</button>`;
}
function readNote(r: ReadBadge | undefined): string {
  if (!r) return "";
  const bits = [
    r.status === "reading" ? "Read it started" : `Read ${shortDate(r.startedAt.slice(0, 10))}`,
    `${r.kept} kept`,
    ...(r.dropped ? [`<span style="color:var(--brick)">${r.dropped} dropped</span>`] : []),
    ...(r.status === "shown" ? ["on its page"] : []),
  ];
  return `. ${bits.join(", ")}`;
}

const SORT_WHY =
  "A report with a TL;DR, key findings and numbered sources is read as research; a piece with an abstract and references is a paper; a first-person argument is an article; a file that names you or your health is held as personal.";

function waitingCard(p: AdminPiece, topics: string[], r?: ReadBadge): string {
  const personal = p.sortedAs === "personal";
  const kinds = (Object.keys(SORT_LABELS) as SortedAs[])
    .map(
      (k) =>
        `<label class="d-kind"><input type="radio" name="sorted_as" value="${k}"${k === p.sortedAs ? " checked" : ""} /><span>${SORT_LABELS[k]}</span></label>`,
    )
    .join("");
  const topicOpts = ["", ...topics]
    .map(
      (t) =>
        `<option value="${esc(t)}"${t === p.topic ? " selected" : ""}>${t ? esc(t) : "Choose a subject"}</option>`,
    )
    .join("");
  const change = `<details class="d-change"><summary>${p.topic ? "Change its kind or subject" : "Choose its subject"}</summary><p class="d-why">Filed as ${esc(SORT_LABELS[p.sortedAs].toLowerCase())} because it ${esc(p.sortedWhy)}.</p><div class="d-row"><span class="d-lab">Kind</span>${kinds}</div><div class="d-row"><label class="d-lab" for="t-${esc(p.id)}">Subject</label><select id="t-${esc(p.id)}" name="topic" class="d-select">${topicOpts}</select></div><div class="d-row">${SORT_WHY}</div></details>`;
  const note = personal
    ? `Held because it ${esc(p.sortedWhy)}. Nobody else can see it unless you publish it.`
    : `About ${Math.max(100, Math.round(p.chars / 600) * 100).toLocaleString("en-CA")} words${readNote(r)}`;
  return card({
    kind: p.sortedAs,
    kindLabel: SORT_LABELS[p.sortedAs],
    status: personal ? "Held private" : "Ready to publish",
    statusPair: personal ? STATUS_PAIR.held : STATUS_PAIR.ready,
    when: shortDate(p.createdAt.slice(0, 10)),
    title: p.title,
    note,
    form: `<form method="post" action="/op/admin/${esc(p.id)}/publish" class="d-form">`,
    act: `<button type="submit" class="btn${personal ? "" : " primary"}">${personal ? "Publish anyway" : "Publish"}</button>${more(
      [
        `<a href="/admin/review/${esc(p.id)}">Review</a>`,
        personal ? "" : readItem(p, r),
        `<button type="submit" formaction="/op/admin/${esc(p.id)}/private">Keep private</button>`,
        `<button type="submit" formaction="/op/admin/${esc(p.id)}/remove" class="danger">Remove</button>`,
      ],
    )}`,
    after: change,
  });
}

function failedCard(p: AdminPiece): string {
  return card({
    kind: "failed",
    kindLabel: "Could not be read",
    status: "Needs a text version",
    statusPair: STATUS_PAIR.needs,
    when: shortDate(p.createdAt.slice(0, 10)),
    title: p.filename,
    note: "There is no text in this file, only pictures of pages. Upload a version with text in it, or remove it.",
    form: `<form method="post" action="/op/library/${esc(p.id)}/replace" enctype="multipart/form-data" class="d-form">`,
    act: `<label class="btn file">Upload text<input type="file" name="file" accept=".md,.txt,.pdf,.docx" required data-autosubmit /></label><noscript><button type="submit" class="btn">Send</button></noscript>${more(
      [
        `<button type="submit" formaction="/op/admin/${esc(p.id)}/remove" formenctype="application/x-www-form-urlencoded" formnovalidate class="danger">Remove</button>`,
      ],
    )}`,
  });
}

function doneCard(p: AdminPiece, label: string, undo: string, r?: ReadBadge): string {
  return card({
    kind: p.sortedAs,
    kindLabel: SORT_LABELS[p.sortedAs],
    status: label,
    statusPair: STATUS_PAIR.done,
    when: shortDate((p.publishedAt ?? p.createdAt).slice(0, 10)),
    title: p.title,
    note:
      p.status === "published"
        ? `Live at <a href="/p/${esc(p.slug)}" class="ulink">/p/${esc(p.slug)}</a>${readNote(r)}`
        : "Stored, read, and not public.",
    muted: true,
    form: `<form method="post" action="${esc(undo)}" class="d-form">`,
    act: `<button type="submit" class="btn sm"><span class="g" aria-hidden="true">↶</span> Undo</button>${
      p.status === "published" ? more([readItem(p, r)]) : ""
    }`,
  });
}

/** News pieces to come back to (2026-12-01): a `follow_up` date in an
 *  article's front matter, listed here from two weeks before it until done. */
export function followUps(
  now: Date = new Date(),
): Array<{ slug: string; title: string; date: string; note: string; overdue: boolean }> {
  const today = now.toISOString().slice(0, 10);
  const soon = new Date(now.getTime() + 14 * 86400000).toISOString().slice(0, 10);
  return allArticles()
    .filter((a) => a.follow_up && a.follow_up <= soon)
    .map((a) => ({
      slug: a.slug,
      title: a.title,
      date: String(a.follow_up),
      note: a.follow_up_note ?? "",
      overdue: String(a.follow_up) < today,
    }))
    .sort((x, y) => x.date.localeCompare(y.date));
}

/** Stale marks (2026-12-03): pieces whose quoted or cited documents changed
 *  since they were checked against them. Re-check, then record with
 *  `node scripts/build-content.mjs --mark-checked=<slug>`. */
export function staleCard(marks = staleMarks()): string {
  if (!marks.length) return "";
  return card({
    kind: "article",
    kindLabel: "Re-check",
    status: "Sources changed",
    statusPair: STATUS_PAIR.needs,
    when: "",
    title: `${marks.length} ${marks.length === 1 ? "piece rests" : "pieces rest"} on a document that changed`,
    note: marks
      .map(
        (m) =>
          `<a href="${esc(m.route)}" class="ulink">${esc(m.title)}</a>: ${m.docs.map((d) => esc(d.title)).join(", ")}`,
      )
      .join("<br>"),
  });
}

export interface AdminFlash {
  uploaded?: string | undefined;
  ingested?: string | undefined;
  dupes?: string | undefined;
  dedup?: string | undefined;
  error?: string | undefined;
  done?: string | undefined;
  /** Whether Claude is connected (claudeRoute), for the head's line. */
  claude?: boolean;
}

function flash(f: AdminFlash): string {
  if (f.error) return `<p class="d-flash bad">${esc(f.error)}</p>`;
  if (f.dedup) return `<p class="d-flash">That file is already here, so nothing was added.</p>`;
  if (f.ingested) {
    const dupes = Number(f.dupes ?? 0);
    return `<p class="d-flash">Read ${esc(f.ingested)} files from the zip${dupes ? `, ${dupes} already in the record` : ""}. Each waits below until you publish it.</p>`;
  }
  if (f.uploaded)
    return `<p class="d-flash">Read and sorted. It waits below until you publish it.</p>`;
  if (f.done) return `<p class="d-flash">${esc(f.done)}</p>`;
  return "";
}

export interface DeskModel {
  /** Show decided is on. */
  decided?: boolean;
}

interface Row {
  href: string;
  title: string;
  status: string;
  tone: "" | "bad" | "done" | "proj";
}

/** One conversation as a row: its kind, what state it is in, and when. Only
 *  what the drafts list already carries (it never reads a draft's text). */
export function draftRow(d: Draft, read?: ReadBadge): Row & { finished: boolean } {
  const kind =
    d.kind === "read"
      ? "Read"
      : d.kind === "research"
        ? d.meta.mode === "thesis"
          ? "Thesis"
          : d.meta.mode === "deepen"
            ? "Deepen"
            : "Research"
        : "Article";
  const bits: string[] = [];
  let tone: Row["tone"] = "";
  let finished = false;
  if (d.kind === "read") {
    if (read) {
      bits.push(`${read.kept} kept`);
      if (read.proposed) bits.push(`${read.proposed} need you`);
      if (read.status === "shown") {
        bits.push("on its page");
        finished = !read.proposed;
        if (finished) tone = "done";
      }
      if (read.dropped) {
        bits.push(`${read.dropped} dropped`);
      }
    } else bits.push("not started");
  } else if (d.kind === "research") {
    const flags = d.meta.review?.length ?? 0;
    if (d.meta.savedAs) {
      bits.push("saved to Admin");
      tone = "done";
      finished = true;
    } else if (!d.usage.cents) bits.push("not started");
    else if (d.meta.review) bits.push(flags ? `reviewed · ${flags} flagged` : "reviewed");
    else bits.push("in progress");
  } else if (d.status === "published") {
    bits.push("live");
    tone = "done";
    finished = true;
  } else bits.push(d.usage.cents ? "draft" : "not started");
  const fallback =
    d.kind === "research"
      ? d.meta.mode === "thesis"
        ? "Untitled thesis test"
        : "Untitled research"
      : "Untitled draft";
  return {
    href: `/admin/write/${d.id}`,
    title: (d.meta.title || fallback).replace(/^Read: /, ""),
    status: [kind, ...bits, shortDate(d.updatedAt.slice(0, 10))].join(" · "),
    tone,
    finished,
  };
}

export function renderAdmin(
  model: AdminModel,
  f: AdminFlash = {},
  reads: Map<string, ReadBadge> = new Map(),
  desk: DeskModel = {},
): string {
  const topics = hubTopics().map((t) => t.name);
  const cards = [
    ...model.waiting.map((p) => waitingCard(p, topics, reads.get(p.slug))),
    ...model.failed.map(failedCard),
    staleCard(),
  ].filter(Boolean);
  const open = model.waiting.length + model.failed.length;
  const decided = [
    ...model.published.map((p) =>
      doneCard(p, "Published", `/op/admin/${p.id}/unpublish`, reads.get(p.slug)),
    ),
    ...model.kept.map((p) => doneCard(p, "Kept private", `/op/admin/${p.id}/undo`)),
  ];
  const on = !!desk.decided;

  const tools = `<div class="q-tools"><form method="get" action="/admin/uploads"><button type="submit" class="toggle" name="decided" value="${on ? "0" : "1"}" aria-pressed="${on}"><span class="sw" aria-hidden="true"></span>Show decided<span class="n">${decided.length}</span></button></form><a href="/op/export" class="btn" title="Every document, article and paper, as Markdown in a few zips"><span class="g g-dl" aria-hidden="true">↓</span>Download the record <span class="sub">.zip</span></a></div>`;

  const add = `<div class="q-add" data-drop><form method="post" action="/op/admin/link" class="q-url"><span class="plus" aria-hidden="true">+</span><label for="q-url" class="vh">Paste a link</label><input id="q-url" type="url" name="url" placeholder="Paste a link or drop a file" required /><button type="submit" class="btn sm">Add</button></form><form method="post" action="/op/feed/upload" enctype="multipart/form-data" data-upload-form><label class="btn ghost file">Choose files<input type="file" name="file" multiple accept=".md,.markdown,.txt,.html,.pdf,.docx,.zip" data-autosubmit /></label><noscript><button type="submit" class="btn">Upload</button></noscript></form></div>`;

  const queue = `<div class="q-list">${cards.join("")}${open ? "" : '<div class="d-clear">Nothing waiting. Add something above.</div>'}</div>${
    on && decided.length
      ? `<h3 class="desk-gh" style="margin:28px 0 10px">Decided this week <span>${decided.length}</span></h3><div class="q-list">${decided.join("")}</div>`
      : ""
  }`;

  return shell({
    title: "Your uploads",
    description: "Admin: uploads waiting for a decision.",
    path: "/admin/uploads",
    noindex: true,
    signedIn: true,
    waiting: open,
    mainClass: "adm-page",
    body: adminFrame(
      "home",
      `<p class="up-back"><a href="/admin">Home</a></p>${adminHead(
        "Your uploads",
        `${open ? `${open} waiting. ` : ""}Nothing here is on the site until you publish it.`,
        tools,
      )}${flash(f)}${add}${queue}`,
    ),
  });
}
