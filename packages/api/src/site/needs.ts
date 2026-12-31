// Home's "Needs you" (2026-12-27, the author: "i dont want lots of work for me
// to do.. and when i click these, it goes to another page, which requires
// either opening or doing something there, so again like as little friction as
// possible"). Everything here is settled where it stands: it opens to show what
// it is, its buttons answer without leaving the page, and each has an Undo.
// "Not now" takes it off the list. What is only work he could do (a script to
// record, a clip that could go to YouTube) is not here: nothing is waiting on
// it, and it is under "Pick up where you left off" or on the clips themselves.

import type { Change } from "../chat/store";
import { type ClipRow, clipHeadline } from "../clips/data";
import { type ClipRecord, recordOf, waitingToRead } from "../clips/record";
import type { Env } from "../env";
import { getSecret, putSecret } from "../write/stored-key";
import type { AdminModel, AdminPiece } from "./admin-data";
import type { StaleMark } from "./content/store";
import { esc } from "./layout";

export interface NeedAct {
  /** Where the button posts, and what it carries. */
  to: string;
  send?: Record<string, string>;
  label: string;
  primary?: boolean;
  /** What the line says once it is done, and how to take it back. */
  done: string;
  undo?: { to: string; send?: Record<string, string> };
  /** Where the result can be seen. */
  see?: string;
}
export interface Need {
  key: string;
  title: string;
  about: string;
  /** Shown when it is opened, already safe. */
  inside?: string;
  acts: NeedAct[];
  /** The whole thing on its own page, for when he wants it. */
  more?: { href: string; label: string };
}

const ASIDE = "home_aside";

/** What he put aside, and until when. */
export async function asideNow(env: Env, now = new Date()): Promise<Record<string, string>> {
  try {
    const all = JSON.parse((await getSecret(env, ASIDE)).value ?? "{}") as Record<string, string>;
    return Object.fromEntries(Object.entries(all).filter(([, until]) => until > now.toISOString()));
  } catch {
    return {};
  }
}
export async function setAside(
  env: Env,
  key: string,
  days: number,
  now = new Date(),
): Promise<void> {
  const all = await asideNow(env, now);
  delete all[key];
  if (days > 0) all[key] = new Date(now.getTime() + days * 86400_000).toISOString();
  await putSecret(env, ASIDE, JSON.stringify(all), "put aside on Home");
}
const aside = (key: string, days: number, label = "Not now"): NeedAct => ({
  to: "/op/home/aside",
  send: { key, days: String(days) },
  label,
  done: days === 1 ? "Off the list until tomorrow" : "Off the list",
  undo: { to: "/op/home/aside", send: { key, days: "0" } },
});

/** The opening of a document as plain paragraphs: headings, lists and marks
 *  dropped, a few hundred words at most. Pure. */
export function opening(md: string, max = 620): string[] {
  const out: string[] = [];
  let n = 0;
  for (const block of md.replace(/^---[\s\S]*?\n---\n/, "").split(/\n\s*\n/)) {
    const t = block.trim();
    if (!t || /^(#|\||```|!\[|>|---)/.test(t)) continue;
    const text = t
      .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, "")
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[*_`]+/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (text.length < 60) continue;
    const cut = text.length > max - n ? `${text.slice(0, max - n).replace(/\s+\S*$/, "")}…` : text;
    out.push(cut);
    n += cut.length;
    if (n >= max - 40) break;
  }
  return out;
}

const length = (p: AdminPiece) =>
  `about ${(Math.max(1, Math.round(p.chars / 600)) * 100).toLocaleString("en-CA")} words`;

function upload(p: AdminPiece): Need {
  const personal = p.sortedAs === "personal";
  const undo = { to: `/op/admin/${p.id}/undo` };
  const keep: NeedAct = {
    to: `/op/admin/${p.id}/private`,
    label: personal ? "Keep private" : "Not now",
    done: personal ? "Kept private" : "Kept in Uploads, off this list",
    undo,
    ...(personal ? { primary: true } : {}),
  };
  const go: NeedAct = {
    to: `/op/admin/${p.id}/publish`,
    label: "Publish",
    primary: true,
    done: "On the site",
    undo: { to: `/op/admin/${p.id}/unpublish` },
    see: `/p/${p.slug}`,
  };
  return {
    key: `upload:${p.id}`,
    title: p.title,
    about: personal
      ? "Your upload, held private. Nobody else can see it"
      : `Your upload, ${length(p)}. Not on the site yet`,
    inside: opening(p.head)
      .map((t) => `<p>${esc(t)}</p>`)
      .join(""),
    acts: personal ? [keep] : [go, keep],
    more: { href: `/admin/review/${p.id}`, label: "Read all of it" },
  };
}

/** What was found behind a clip, as he would read it on its page. */
export function lookedUp(c: ClipRow, r: ClipRecord): Need {
  const said = r.claims
    .slice(0, 4)
    .map(
      (x) =>
        `<li><p>“${esc(x.quote)}”${x.who ? ` <span>${esc(x.who)}</span>` : ""}</p><p>${esc(x.says)}${x.passages[0]?.url ? ` Source: <a href="${esc(x.passages[0].url)}" target="_blank" rel="noopener">${esc(x.passages[0].title)}</a>` : ""}</p></li>`,
    )
    .join("");
  const back = r.background
    .slice(0, 2)
    .map((b) => `<p>${esc(b.text)}</p>`)
    .join("");
  const n = r.claims.length;
  return {
    key: `lookup:${c.id}`,
    title: clipHeadline(c),
    about: n
      ? `${n} ${n === 1 ? "thing" : "things"} said in this clip, checked against sources`
      : "The background to this clip, looked up",
    inside: `${said ? `<ul>${said}</ul>` : ""}${back}`,
    acts: [
      {
        to: "/op/admin/clips/record/show",
        send: { id: c.id },
        label: "Add it to the clip’s page",
        primary: true,
        done: "On the clip’s page",
        undo: { to: "/op/admin/clips/record/hide", send: { id: c.id } },
        see: `/clips/${c.id}`,
      },
      {
        to: "/op/admin/clips/record/leave",
        send: { id: c.id },
        label: "Leave it off",
        done: "Left off",
        undo: { to: "/op/admin/clips/record/hide", send: { id: c.id } },
      },
    ],
    more: { href: `/admin/clips/${c.id}/preview`, label: "See it as it would look" },
  };
}

const fieldWords: Record<string, string> = {
  lead: "The top story on the front page",
  title: "A title",
  headline: "A headline",
  dek: "The line under a title",
  photo: "A photo",
};

export function change(c: Change): Need | null {
  const e = c.edits[0];
  if (!e) return null;
  const at = `/op/chat/change/${c.id}`;
  return {
    key: `change:${c.id}`,
    title: e.says,
    about: `${fieldWords[e.field] ?? "A change"}, suggested in a chat${c.edits.length > 1 ? `, with ${c.edits.length - 1} more` : ""}`,
    inside: c.edits
      .map(
        (x) => `<p><span>Now:</span> ${esc(x.was)}</p><p><span>Would be:</span> ${esc(x.says)}</p>`,
      )
      .join(""),
    acts: [
      {
        to: `${at}/publish`,
        label: "Publish",
        primary: true,
        done: "On the site",
        undo: { to: `${at}/undo` },
      },
      { to: `${at}/drop`, label: "Leave it as it is", done: "Left as it is" },
    ],
    more: { href: `/admin/chat/${c.chatId}#c-${c.id}`, label: "Open the chat" },
  };
}

/** Everything waiting on him, the quickest to settle first. */
export async function needsOf(
  env: Env,
  a: {
    changes: Change[];
    desk: AdminModel | null;
    alerts: Array<{ key: string; text: string; detail: string }>;
    stale: StaleMark[];
    clips: boolean;
  },
  now = new Date(),
): Promise<Need[]> {
  const off = await asideNow(env, now);
  const out: Need[] = [];
  for (const x of a.alerts)
    out.push({
      key: `alert:${x.key}`,
      title: x.text,
      about: x.detail,
      acts: [aside(`alert:${x.key}`, 1, "Not today")],
      more: {
        href:
          x.key === "checks"
            ? "/admin/clips"
            : `/admin/clips/sources${x.key === "downloader" ? "" : `#src-${x.key}`}`,
        label: "Look at it",
      },
    });
  for (const c of a.changes) {
    const n = change(c);
    if (n) out.push(n);
  }
  if (a.clips) {
    const { clipById } = await import("../clips/data");
    for (const id of (await waitingToRead(env)).slice(0, 6)) {
      const [c, k] = await Promise.all([clipById(env, id), recordOf(env, id)]);
      if (c && k) out.push(lookedUp(c, k.record));
    }
  }
  for (const p of a.desk?.waiting ?? []) out.push(upload(p));
  for (const p of a.desk?.failed ?? [])
    out.push({
      key: `failed:${p.id}`,
      title: p.filename,
      about: "No text could be read in this file, only pictures of pages",
      acts: [aside(`failed:${p.id}`, 365)],
      more: { href: "/admin/uploads", label: "Add a version with text" },
    });
  if (a.stale.length) {
    const key = `stale:${a.stale.map((m) => m.route).join(",")}`.slice(0, 300);
    out.push({
      key,
      title: `${a.stale.length} ${a.stale.length === 1 ? "piece quotes" : "pieces quote"} a document that has changed`,
      about: "The quotes may need checking again",
      inside: `<ul>${a.stale
        .map(
          (m) =>
            `<li><a href="${esc(m.route)}">${esc(m.title)}</a> <span>${esc(m.docs.map((d) => d.title).join(", "))}</span></li>`,
        )
        .join("")}</ul>`,
      acts: [aside(key, 30)],
    });
  }
  return out.filter((n) => !off[n.key]);
}

const fields = (send: Record<string, string> = {}) =>
  Object.entries(send)
    .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`)
    .join("");

function line(n: Need): string {
  const acts = n.acts
    .map(
      (x) =>
        `<form method="post" action="${esc(x.to)}" data-done="${esc(x.done)}"${x.see ? ` data-see="${esc(x.see)}"` : ""}${x.undo ? ` data-undo="${esc(x.undo.to)}" data-undo-send="${esc(JSON.stringify(x.undo.send ?? {}))}"` : ""}>${fields(x.send)}<button type="submit" class="btn sm${x.primary ? " primary" : ""}">${esc(x.label)}</button></form>`,
    )
    .join("");
  const more = n.more
    ? `<a class="btn sm nd-m" href="${esc(n.more.href)}">${esc(n.more.label)}</a>`
    : "";
  const head = `<b>${esc(n.title)}</b><span>${esc(n.about)}</span>`;
  return `<li class="nd" data-need>${
    n.inside
      ? `<details><summary>${head}</summary><div class="nd-in">${n.inside}${more}</div></details>`
      : `<div class="nd-h">${head}</div>`
  }<div class="nd-a" data-need-acts>${acts}${n.inside ? "" : more}</div></li>`;
}

/** How many are shown before the rest are folded away. */
export const NEEDS_SHOWN = 3;

export function needsList(needs: Need[]): string {
  if (!needs.length) return "";
  const rest = needs.slice(NEEDS_SHOWN);
  return `<section class="ac-list" id="needs"><h2>Needs you</h2><ul class="nd-l">${needs.slice(0, NEEDS_SHOWN).map(line).join("")}</ul>${
    rest.length
      ? `<details class="ac-more"><summary>${rest.length} more</summary><ul class="nd-l">${rest.map(line).join("")}</ul></details>`
      : ""
  }</section>`;
}

/** A button answers in place: the line says what happened, with Undo. Without
 *  JavaScript each is an ordinary form. */
export const NEEDS_JS = `(function(){
var d=document,post=function(u,b){return fetch(u,{method:"POST",body:b}).then(function(r){var m=/[?&]error=([^&#]*)/.exec(r.url);if(!r.ok||m)throw new Error(m?decodeURIComponent(m[1].replace(/\\+/g," ")):"That did not work. Try again.");})};
d.querySelectorAll("[data-need]").forEach(function(li){var acts=li.querySelector("[data-need-acts]"),was=acts.innerHTML,fold=li.querySelector("details");
var say=function(t){var s=d.createElement("span");s.className="nd-s";s.setAttribute("role","status");s.textContent=t;return s};
li.addEventListener("submit",function(e){e.preventDefault();var f=e.target,b=new URLSearchParams(new FormData(f)),x=f.dataset;
acts.querySelectorAll("button").forEach(function(q){q.disabled=true});
post(f.action,b).then(function(){if(fold)fold.open=false;li.classList.add("done");acts.textContent="";acts.append(say(x.done));
if(x.see){var a=d.createElement("a");a.className="nd-m";a.href=x.see;a.textContent="See it";acts.append(a)}
if(x.undo){var u=d.createElement("button");u.type="button";u.className="btn sm";u.textContent="Undo";acts.append(u);u.onclick=function(){u.disabled=true;post(x.undo,new URLSearchParams(JSON.parse(x.undoSend))).then(function(){li.classList.remove("done");acts.innerHTML=was}).catch(function(q){u.disabled=false;acts.append(say(q.message))})}}
}).catch(function(q){acts.innerHTML=was;acts.append(say(q.message))})})});
})();`;
