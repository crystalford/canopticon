// Admin's Overview (2026-12-08), made the home screen (2026-12-10, the
// author: "bring it together… I'm gonna be using it"): the automation's state
// in a strip, what waits on a decision with a way to act on each, what goes
// out next, the day's best clips, then what is coming up and what ran.

import { type ClipRow, clipHeadline, dayWords, setting } from "../../clips/data";
import { countdown, daysUntil, soonEvents } from "../../clips/events";
import { type LanePlace, slotWords } from "../../clips/queue";
import type { ActivityItem } from "../admin-activity";
import type { Home } from "../admin-home";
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

const SHORT = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const shortDay = (d: string) => `${Number(d.slice(8, 10))} ${SHORT[Number(d.slice(5, 7)) - 1]}`;
const UP_SHOWN = 6;

function comingUp(now?: Date): string {
  const due = followUps(now).filter((d) => !d.overdue);
  // Events in their run-up (2026-12-16, clips/events.ts), rate decisions
  // only in their last week, before the follow-ups.
  const evs = soonEvents(now ?? new Date())
    .filter((e) => e.kind !== "Central bank" || daysUntil(e, now ?? new Date()) <= 7)
    .slice(0, 4);
  const evRows = evs
    .map(
      (e) =>
        `<li><time>${esc(shortDay(e.start))}</time><a href="/admin/clips/events#${esc(e.id)}">${esc(e.name)}</a><span>${esc(e.where)}. ${esc(countdown(e, now ?? new Date()))}.</span></li>`,
    )
    .join("");
  const rows =
    due.length || evRows
      ? evRows +
        due
          .slice(0, UP_SHOWN)
          .map(
            (d) =>
              `<li><time>${esc(shortDay(d.date))}</time><a href="/articles/${esc(d.slug)}">${esc(d.title)}</a>${d.note ? `<span>${esc(d.note)}</span>` : ""}</li>`,
          )
          .join("")
      : "";
  const more =
    due.length > UP_SHOWN ? `<p class="adm-q adm-more">And ${due.length - UP_SHOWN} more.</p>` : "";
  return `<section class="adm-card adm-up"><h2>Coming up</h2>${rows ? `<ol class="adm-up-l">${rows}</ol>${more}` : '<p class="adm-q">Nothing dated in the next two weeks.</p>'}<p class="adm-q adm-more"><a href="/admin/clips/events" class="ulink">Every event on the radar</a></p></section>`;
}

function log(items: ActivityItem[]): string {
  if (!items.length)
    return `<section class="adm-card"><h2>Activity</h2><p class="adm-q">Nothing has run in the last two weeks.</p></section>`;
  const byDay = new Map<string, ActivityItem[]>();
  for (const i of items) {
    const d = dayOf(i.at);
    byDay.set(d, [...(byDay.get(d) ?? []), i]);
  }
  const entries = [...byDay.entries()];
  const dayHtml = (list: Array<[string, ActivityItem[]]>) =>
    list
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
  const shown = dayHtml(entries.slice(0, 3));
  const rest = entries.slice(3);
  return `<section class="adm-card"><h2>Activity</h2><ol class="adm-log">${shown}</ol>${rest.length ? `<details class="hm-fold"><summary>Earlier (${rest.length} day${rest.length === 1 ? "" : "s"})</summary><ol class="adm-log">${dayHtml(rest)}</ol></details>` : ""}</section>`;
}

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** "8:00 pm" today, "Fri 7:00 am" another day. */
function when(iso: string | null, now: Date): string {
  if (!iso) return "later";
  const w = slotWords(iso);
  return slotWords(now.toISOString()).slice(0, 3) === w.slice(0, 3) ? w.replace(/^\S+ /, "") : w;
}

function strip(h: Home, waiting: number): string {
  const tile = (label: string, value: string, sub: string, href: string, tone = "") =>
    `<a href="${href}" class="hm-t${tone ? ` ${tone}` : ""}"><span class="hm-tk">${esc(label)}</span><span class="hm-tv">${value}</span><span class="hm-ts">${esc(sub)}</span></a>`;
  const caps = h.next?.caps;
  const xs = h.next ? `${h.next.x.today}<small> of ${caps?.x ?? "?"}</small>` : "?";
  const ss = h.next ? `${h.next.shorts.today}<small> of ${caps?.shorts ?? "?"}</small>` : "?";
  return `<div class="hm-strip">${[
    tile(
      "Autopilot",
      `<i class="hm-dot${h.autopilot ? " on" : ""}"></i>${h.autopilot ? "On" : "Paused"}`,
      h.autopilot ? "Posting 7 am to 11 pm" : "Nothing posts by itself",
      "/admin/clips",
      h.autopilot ? "" : "warn",
    ),
    tile(
      "Cut today",
      String(h.work?.cut.length ?? 0),
      `${h.work?.planned ?? 0} waiting to be cut`,
      "/admin/clips",
    ),
    tile(
      "Posted to X",
      xs,
      h.x ? `@${h.x.replace(/^@/, "")}` : "Not connected",
      "/admin/clips",
      h.x ? "" : "warn",
    ),
    tile(
      "TikTok",
      ss,
      h.buffer ? "Through Buffer" : "Buffer not connected",
      "/admin/clips",
      h.buffer ? "" : "warn",
    ),
    tile("Spent today", money(h.spentCents), `${money(h.monthCents)} this month`, "/admin/clips"),
    tile(
      "Uploads waiting",
      String(waiting),
      waiting ? "To read and publish" : "Nothing waiting",
      "/admin/uploads",
    ),
  ].join("")}</div>`;
}

function needsYou(h: Home, waiting: number, now: Date): string {
  const rows: string[] = [];
  const row = (n: number | string, text: string, detail: string, action: string) =>
    rows.push(
      `<li class="hm-need"><span class="hm-n">${esc(String(n))}</span><div><b>${esc(text)}</b>${detail ? `<p>${detail}</p>` : ""}</div><div class="hm-act">${action}</div></li>`,
    );
  const link = (href: string, label: string, primary = false) =>
    `<a href="${href}" class="btn sm${primary ? " primary" : ""}">${esc(label)}</a>`;
  for (const al of h.alerts ?? [])
    row(
      "!",
      al.text,
      esc(al.detail),
      link(
        al.key === "checks"
          ? "/admin/clips"
          : `/admin/clips/sources${al.key === "downloader" ? "" : `#src-${al.key}`}`,
        al.key === "checks" ? "Clips" : "Sources",
      ),
    );
  if (!h.autopilot)
    row(
      "!",
      "Autopilot is paused",
      "Cuts are made but nothing posts unless you send it.",
      `<form method="post" action="/op/admin/clips/autopilot"><input type="hidden" name="on" value="1"><button type="submit" class="btn sm primary">Turn it on</button></form>`,
    );
  const overdue = followUps(now).filter((d) => d.overdue);
  if (overdue.length)
    row(
      overdue.length,
      `${overdue.length === 1 ? "Follow-up" : "Follow-ups"} past due`,
      overdue
        .slice(0, 3)
        .map(
          (d) =>
            `<a href="/articles/${esc(d.slug)}" class="ulink">${esc(d.title)}</a> <span class="adm-k">(${esc(dayWords(d.date))}${d.note ? `: ${esc(d.note)}` : ""})</span>`,
        )
        .join("<br>"),
      "",
    );
  if (h.stale.length)
    row(
      h.stale.length,
      `${h.stale.length === 1 ? "Piece" : "Pieces"} to re-check against changed sources`,
      h.stale
        .slice(0, 3)
        .map((m) => `<a href="${esc(m.route)}" class="ulink">${esc(m.title)}</a>`)
        .join(", "),
      link("/admin/uploads", "Open uploads"),
    );
  if (h.stories.length)
    row(
      h.stories.length,
      `${h.stories.length === 1 ? "Story" : "Stories"} with strong clips and no piece`,
      h.stories
        .slice(0, 3)
        .map(
          (s) =>
            `${esc(s.story)} <span class="adm-k">(${s.clips} clip${s.clips === 1 ? "" : "s"}, best ${s.best})</span>`,
        )
        .join(", "),
      link("/admin/clips/stories", "See the stories", true),
    );
  if (h.toUpload)
    row(
      h.toUpload,
      `${h.toUpload === 1 ? "Clip" : "Clips"} scored 7 or more not on YouTube yet`,
      "Buffer posts three a day there; the rest are ranked for uploading by hand.",
      link("/admin/clips/uploads", "To upload"),
    );
  if (waiting)
    row(
      waiting,
      `${waiting === 1 ? "Upload" : "Uploads"} waiting to publish`,
      "",
      link("/admin/uploads", "Open uploads"),
    );
  if (!h.x || !h.buffer)
    row(
      "!",
      `${[!h.x ? "X" : "", !h.buffer ? "Buffer" : ""].filter(Boolean).join(" and ")} not connected`,
      "Clips cannot post there until it is.",
      link("/admin/settings", "Settings"),
    );
  return `<section class="adm-card hm-needs"><h2>Needs you</h2>${rows.length ? `<ol class="hm-need-l">${rows.join("")}</ol>` : '<p class="adm-q">Nothing waits on you. The schedule is doing the rest.</p>'}</section>`;
}

function goingOut(h: Home, now: Date): string {
  const lane = (name: string, m: Map<string, LanePlace> | undefined, connected: boolean) => {
    const slots = [...(m?.entries() ?? [])]
      .filter(([, p]) => p.at)
      .sort((x, y) => x[1].pos - y[1].pos)
      .slice(0, 3);
    const body = !connected
      ? '<p class="adm-q">Not connected.</p>'
      : !h.autopilot
        ? '<p class="adm-q">Paused.</p>'
        : slots.length
          ? `<ol class="hm-sched">${slots
              .map(
                ([id, p]) =>
                  `<li><time>${esc(when(p.at, now))}</time><a href="/admin/clips/${esc(id)}">${esc(p.headline ?? "A clip")}</a>${p.score != null ? `<span class="ap-sc">${p.score}</span>` : ""}</li>`,
              )
              .join("")}</ol>`
          : '<p class="adm-q">Nothing more today.</p>';
    return `<div class="hm-lane"><h3>${esc(name)}</h3>${body}</div>`;
  };
  return `<section class="adm-card"><h2>Going out next <a href="/admin/clips" class="hm-h-a">Clips</a></h2>${lane("X", h.line?.x, Boolean(h.x))}${lane("TikTok", h.line?.shorts, h.buffer)}</section>`;
}

function bestClips(list: ClipRow[]): string {
  if (!list.length)
    return `<section class="adm-card"><h2>Best clips, last two days</h2><p class="adm-q">Nothing cut in the last two days. The House sits again on 25 January; press conferences and the Senate are read as they come.</p></section>`;
  const cards = list
    .map((r) => {
      const score = (r.post_score ?? 0) + (r.post_timing ?? 0);
      return `<a href="/admin/clips/${r.id}" class="hm-clip"><img src="/clips/${r.id}.jpg" alt="" width="320" height="180" loading="lazy"><span class="hm-clip-m"><span class="adm-k">${esc(setting(r).replace(/^the /, "The "))}, ${esc(dayWords(r.day))}</span><b>${esc(clipHeadline(r))}</b><span class="hm-clip-s"><span class="ap-sc">${score}</span>${r.x_id ? '<span class="adm-tag ok">X</span>' : ""}${r.buffer_sent ? '<span class="adm-tag ok">Buffer</span>' : ""}</span></span></a>`;
    })
    .join("");
  return `<section class="adm-card"><h2>Best clips, last two days <a href="/admin/clips" class="hm-h-a">All cuts</a></h2><div class="hm-clips">${cards}</div></section>`;
}

/** Big today (2026-12-13): the day's biggest news stories by how many outlets
 *  carry them, each with the clips cut on it, the site's pieces on it,
 *  footage that mentions it and has not been cut, and what to make. */
function bigToday(cards: NonNullable<Home["big"]>): string {
  if (!cards.length) return "";
  const at = cards[0]?.story.taken_at;
  const time = at
    ? new Date(at).toLocaleTimeString("en-CA", {
        timeZone: TORONTO,
        hour: "numeric",
        minute: "2-digit",
      })
    : "";
  const form = (action: string, fields: Record<string, string>, label: string, primary = false) =>
    `<form method="post" action="${action}">${Object.entries(fields)
      .map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`)
      .join(
        "",
      )}<button type="submit" class="btn sm${primary ? " primary" : ""}">${esc(label)}</button></form>`;
  const one = (c: NonNullable<Home["big"]>[number]) => {
    const s = c.story;
    const facts = (
      s.event
        ? ["On the event radar", s.event.when]
        : [
            `${s.outlets.length} outlets`,
            `${s.politics} politics headline${s.politics === 1 ? "" : "s"}`,
            s.top === 1 ? "Google's top story" : s.top ? `number ${s.top} on Google News` : "",
          ]
    ).filter(Boolean);
    const clips = c.clips.length
      ? `<ul class="hm-big-l">${c.clips
          .map(
            (k) =>
              `<li><a href="/admin/clips/${esc(k.id)}">${esc(k.headline)}</a> <span class="ap-sc">${k.score}</span></li>`,
          )
          .join("")}</ul>`
      : '<p class="adm-q">None cut yet.</p>';
    const pieces = c.pieces.length
      ? `<ul class="hm-big-l">${c.pieces
          .map((p) => `<li><a href="${esc(p.route)}">${esc(p.title)}</a></li>`)
          .join("")}</ul>`
      : '<p class="adm-q">Nothing on it yet.</p>';
    const footage = c.footage
      .map(
        (h) =>
          `<li><p>${h.speaker ? `<b>${esc(h.speaker)}</b>: ` : ""}${esc(h.text)}</p><span class="adm-k">${esc(h.title)}, ${esc(dayWords(h.day))}</span>${form("/op/admin/clips/library/cut", { source: h.source_id, from: String(h.from), to: String(h.to), q: c.search }, "Cut this")}</li>`,
      )
      .join("");
    const best = c.clips[0];
    const article = c.pieces.find((p) => p.route.startsWith("/articles/"));
    const acts = [
      best
        ? form(
            "/op/admin/clips/commentary/new",
            { id: best.id },
            "Record commentary on the best clip",
            true,
          )
        : "",
      c.deskStory
        ? form(
            "/op/admin/clips/stories/write",
            { story: c.deskStory },
            c.pieces.length ? "Write the update" : "Write a piece",
          )
        : "",
      article
        ? form(
            "/op/admin/clips/essay/new",
            { slug: article.route.replace("/articles/", "") },
            "Make a video essay",
          )
        : "",
      c.search
        ? `<a class="btn sm ghost" href="/admin/clips/library?q=${encodeURIComponent(c.search)}">All footage on it</a><a class="btn sm ghost" href="/admin/clips/library?in=hansard&amp;q=${encodeURIComponent(c.search)}">What the House said before</a>`
        : "",
    ].join("");
    return `<li class="hm-big"><div class="hm-big-h"><span class="hm-big-n">${s.rank}</span><div><b>${s.link ? `<a href="${esc(s.link)}" rel="noopener">${esc(s.title)}</a>` : esc(s.title)}</b><span class="adm-k">${esc(facts.join(", "))}</span></div></div><div class="hm-big-b"><div><h3>Clips on it</h3>${clips}</div><div><h3>On the site</h3>${pieces}</div></div>${footage ? `<div class="hm-big-f"><h3>In the footage, not cut</h3><ul>${footage}</ul></div>` : ""}${acts ? `<div class="cc-acts">${acts}</div>` : ""}</li>`;
  };
  const shown = cards.slice(0, 3).map(one).join("");
  const rest = cards.slice(3);
  return `<section class="adm-card hm-bigs"><h2>Big today <span class="hm-h-a adm-k">${time ? `as of ${esc(time)}` : ""}</span></h2><p class="adm-q">The stories most outlets are carrying, from Google News and the Globe, CBC and Global politics feeds.</p><ol class="hm-big-ol">${shown}</ol>${rest.length ? `<details class="hm-fold"><summary>${rest.length} more in the news</summary><ol class="hm-big-ol">${rest.map(one).join("")}</ol></details>` : ""}</section>`;
}

export function renderOverview(a: {
  home: Home;
  waiting: number;
  flash?: { done?: string | undefined; error?: string | undefined };
  now?: Date;
}): string {
  const now = a.now ?? new Date();
  const today = now.toLocaleDateString("en-CA", {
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
  const body = `<p class="up-back"><a href="/admin">Home</a></p>${adminHead("What ran", esc(today))}${flash}${strip(a.home, a.waiting)}<div class="adm-grid"><div class="adm-col">${bigToday(a.home.big ?? [])}${needsYou(a.home, a.waiting, now)}${bestClips(a.home.best)}${log(a.home.activity)}</div><div class="adm-col">${goingOut(a.home, now)}${comingUp(now)}</div></div>`;
  return shell({
    title: "What ran",
    description: "Admin: what needs you, what goes out next, and what ran.",
    path: "/admin/today",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("home", body),
  });
}
