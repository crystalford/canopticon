// Admin's Overview (2026-12-08): the day's clip, what is coming up, and the
// log of what ran. Nothing here asks for a decision; the decisions live on
// their own pages (Clips, Email, Share), a click away in the side column.

import { type ClipRow, clipHeadline, dayWords, setting } from "../../clips/data";
import type { ActivityItem } from "../admin-activity";
import { esc, shell } from "../layout";
import { followUps } from "./admin";
import { adminFrame, adminHead } from "./admin-frame";

const TORONTO = "America/Toronto";

const clockOf = (at: string) =>
  /T/.test(at)
    ? new Date(at)
        .toLocaleTimeString("en-CA", { timeZone: TORONTO, hour: "numeric", minute: "2-digit" })
        .replace(/\./g, "")
    : "";

const dayOf = (at: string) =>
  /T/.test(at) ? new Date(at).toLocaleDateString("en-CA", { timeZone: TORONTO }) : at.slice(0, 10);

const KIND_WORD: Record<ActivityItem["kind"], string> = {
  check: "Checked",
  clip: "Clip",
  post: "Posted",
  publish: "Published",
  email: "Email",
  share: "Shared",
};

function todayClip(r: ClipRow | null, xConnected: boolean): string {
  if (!r)
    return `<section class="adm-card adm-clip"><h2>Today's clip</h2><p class="adm-q">No clip chosen yet. The clipper picks one each sitting day after 6 pm.</p></section>`;
  const state = r.x_url
    ? "Posted to X"
    : r.clip_key
      ? xConnected
        ? "Ready to post"
        : "On the site; X is not connected"
      : "Chosen, not cut yet";
  const thumb = r.clip_key
    ? `<a href="/clips/${r.id}" class="adm-clip-i"><img src="/clips/${r.id}.jpg" alt="" width="320" height="180"></a>`
    : "";
  const go = r.x_url
    ? `<a href="${esc(r.x_url)}" class="btn sm" rel="noopener">See it on X</a>`
    : `<a href="/admin/clips#c-${r.id}" class="btn sm primary">${xConnected && r.clip_key ? "Post it" : "Open in Clips"}</a>`;
  return `<section class="adm-card adm-clip"><h2>Today's clip</h2><div class="adm-clip-b">${thumb}<div><div class="adm-k">${esc(setting(r).replace(/^the /, "The "))}, ${esc(dayWords(r.day))}</div><h3><a href="/clips/${r.id}">${esc(clipHeadline(r))}</a></h3>${r.dek ? `<p class="adm-q">${esc(r.dek)}</p>` : ""}<div class="adm-row"><span class="adm-tag${r.x_url ? " ok" : ""}">${esc(state)}</span>${go}</div></div></div></section>`;
}

const SHORT = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const shortDay = (d: string) => `${Number(d.slice(8, 10))} ${SHORT[Number(d.slice(5, 7)) - 1]}`;
const UP_SHOWN = 6;

function comingUp(now?: Date): string {
  const due = followUps(now);
  const rows = due.length
    ? due
        .slice(0, UP_SHOWN)
        .map(
          (d) =>
            `<li><time>${esc(shortDay(d.date))}</time><a href="/articles/${esc(d.slug)}">${esc(d.title)}</a>${d.note ? `<span>${esc(d.note)}</span>` : ""}</li>`,
        )
        .join("")
    : "";
  const more =
    due.length > UP_SHOWN ? `<p class="adm-q adm-more">And ${due.length - UP_SHOWN} more.</p>` : "";
  return `<section class="adm-card adm-up"><h2>Coming up</h2>${rows ? `<ol class="adm-up-l">${rows}</ol>${more}` : '<p class="adm-q">Nothing dated in the next two weeks.</p>'}</section>`;
}

function log(items: ActivityItem[]): string {
  if (!items.length)
    return `<section class="adm-card"><h2>Activity</h2><p class="adm-q">Nothing has run in the last two weeks.</p></section>`;
  const byDay = new Map<string, ActivityItem[]>();
  for (const i of items) {
    const d = dayOf(i.at);
    byDay.set(d, [...(byDay.get(d) ?? []), i]);
  }
  const days = [...byDay.entries()]
    .map(
      ([d, list]) =>
        `<li class="adm-day"><h3>${esc(dayWords(d))}</h3><ul>${list
          .map((i) => {
            const t = i.href
              ? `<a href="${esc(i.href)}"${/^https?:/.test(i.href) ? ' rel="noopener"' : ""}>${esc(i.text)}</a>`
              : esc(i.text);
            return `<li class="adm-ev k-${i.kind}"><span class="adm-ev-k">${esc(KIND_WORD[i.kind])}</span><span class="adm-ev-t">${t}</span><time>${esc(clockOf(i.at))}</time></li>`;
          })
          .join("")}</ul></li>`,
    )
    .join("");
  return `<section class="adm-card"><h2>Activity</h2><ol class="adm-log">${days}</ol></section>`;
}

export function renderOverview(a: {
  clip: ClipRow | null;
  activity: ActivityItem[];
  xConnected: boolean;
  flash?: { done?: string | undefined; error?: string | undefined };
  now?: Date;
}): string {
  const today = (a.now ?? new Date()).toLocaleDateString("en-CA", {
    timeZone: TORONTO,
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const flash = a.flash?.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash?.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const body = `${adminHead("Overview", esc(today))}${flash}<div class="adm-grid"><div class="adm-col">${todayClip(a.clip, a.xConnected)}${log(a.activity)}</div><div class="adm-col">${comingUp(a.now)}</div></div>`;
  return shell({
    title: "Admin",
    description: "Admin: what ran, and what it made.",
    path: "/admin",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("overview", body),
  });
}
