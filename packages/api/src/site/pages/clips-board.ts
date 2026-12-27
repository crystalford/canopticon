// The Clips list (2026-12-26, the author: "come up with a more creative design
// way to display which clips were shared where. so if i scroll (or filter) i
// can easily see whether it was shared on tiktok, bluesky, youtube1, youtube2").
// Every place a clip can go is a column. The logo is there, with its views,
// when the clip went; an empty square is a way to send it. The logos over the
// columns are the filters. Everything is an address, so a filtered list can be
// kept, and it works without a script.

import { on } from "../../addons/state";
import {
  type Board,
  type BoardQuery,
  EVERYTHING,
  GOOD,
  type Gone,
  LENGTHS,
  PANEL,
  PLACE_NAMES,
  type Place,
  SORTS,
  SORT_BY,
  STAGES,
  STEP,
  TALLS,
  WHENS,
  boardHref,
  dayBefore,
  goneTo,
  narrowed,
  press,
  tooLate,
} from "../../clips/board";
import { type ClipRow, VERTICAL_MAX_S, clipHeadline, cutMoment, dayWords } from "../../clips/data";
import { KIND_WORDS } from "../../clips/editor";
import { jobFor } from "../../clips/jobs";
import { X_MAX_S, ottawaDay, slotWords } from "../../clips/queue";
import { fitsShort } from "../../clips/short-fit";
import { esc, shell } from "../layout";
import { networkIcon } from "../network-icons";
import { adminFrame } from "./admin-frame";
import {
  type Chip,
  type RowArgs,
  SHAPE_ICON,
  headed,
  jobBar,
  length,
  plannedLength,
  postChips,
  shareFile,
  sourceLabel,
  sourceTags,
} from "./clips-admin";
import { clipsTabs } from "./clips-tabs";

export interface BoardArgs extends RowArgs {
  board: Board;
  query: BoardQuery;
  /** Where things stand, drawn (clips-admin.ts `standLine`). */
  stand: string;
}

/** A place's logo; the two YouTube channels are told apart by a number. */
export function mark(p: Place, size = 30): string {
  const n = p === "youtube" ? "1" : p === "youtube2" ? "2" : "";
  return `<span class="cb-ic">${networkIcon(p, size)}${n ? `<b>${n}</b>` : ""}</span>`;
}

/** 940, 1.2k, 14k: a column of them has to be read down. */
export const short = (n: number): string =>
  n < 1000
    ? String(n)
    : n < 9950
      ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`
      : n < 999_500
        ? `${Math.round(n / 1000)}k`
        : `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
const clock = (s: number) =>
  `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const brief = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-CA", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** Which account a column is, for its title. */
const account = (p: Place, a: RowArgs): string =>
  (p === "youtube"
    ? a.youtube
    : p === "youtube2"
      ? a.youtube2
      : p === "youtube3"
        ? a.youtube3
        : null) ?? PLACE_NAMES[p];

/** Why a clip cannot go somewhere, in words. */
function whyNot(p: Place, r: ClipRow, a: RowArgs): string {
  const len = length(r);
  if ((p === "youtube3") !== (r.source === "kino"))
    return p === "youtube3"
      ? "Only Kino clips go here."
      : "Kino clips go to the Kino channel only.";
  if (!r.public) return "Put it on the site first, on the clip's page.";
  if (p === "x" && a.x && len !== null && len > X_MAX_S)
    return "Longer than 2:20, the most X takes.";
  const open =
    p === "x"
      ? !!a.x
      : p === "youtube2"
        ? !!a.youtube2
        : p === "youtube3"
          ? !!a.youtube3
          : !!(a.networks as Record<string, string> | undefined)?.[p] ||
            (a.outlets ?? []).some((o) => o.id === p && o.via) ||
            (p === "youtube" && !!a.youtube);
  if (!open) return `${PLACE_NAMES[p]} is not connected. Connect it in Settings.`;
  if (!fitsShort(r)) return "Longer than the three minutes it takes.";
  return `${PLACE_NAMES[p]} takes the vertical, and there is none yet.`;
}

/** What each button in a square's menu says: which version, and as what. */
function choice(c: Chip, r: ClipRow, p: Place): string {
  const kind = `The ${c.shape}${/Short$/.test(c.label) ? ", as a Short" : ""}`;
  if (c.state === "hand")
    return `<a class="cb-do" href="${esc(c.href ?? "")}" download="canopticon-clip-${r.id}-vertical.mp4" data-share-video data-share-text="${esc(r.post ?? r.quote ?? "")}">${SHAPE_ICON[c.shape]}<span data-share-label>Share the ${c.shape} by hand</span></a><p>Buffer takes no posts for now. This hands you the video and copies the caption; you post it in ${esc(PLACE_NAMES[p])}.</p>`;
  return `<button type="submit" class="cb-do" formaction="${esc(c.action ?? "")}"${c.name ? ` name="${c.name}" value="${esc(c.value ?? "")}"` : ""}>${SHAPE_ICON[c.shape]}<span>${kind}</span></button>`;
}

const PLUS =
  '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9"/></svg>';
const SAVE =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/></svg>';

const menu = (label: string, face: string, title: string, inside: string, cls = "") =>
  `<details class="cb-m${cls}" data-cb-m><summary aria-label="${esc(label)}" title="${esc(label)}">${face}</summary><div class="cb-pop"><strong>${title}</strong>${inside}</div></details>`;

/** One square: the logo and how it is doing, or the way to send it there. */
export function cell(
  p: Place,
  r: ClipRow,
  a: RowArgs,
  gone: Map<Place, Gone>,
  chips: Chip[],
  back: string,
): string {
  const g = gone.get(p);
  const name = PLACE_NAMES[p];
  const form = (inside: string) =>
    `<form method="post"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="from" value="list"><input type="hidden" name="at" value="${esc(back)}">${inside}</form>`;
  if (g?.due !== undefined) {
    const when = g.due ? slotWords(g.due) : "Scheduled";
    return menu(
      `${name}: ${g.due ? `goes out ${when}` : "in Buffer's schedule"}`,
      `<span class="cb-on due">${mark(p)}<small>${esc(when)}</small></span>`,
      `${esc(name)}, not out yet`,
      p === "x"
        ? form(
            '<button type="submit" class="cb-do" formaction="/op/admin/clips/hold"><span>Hold it back</span></button>',
          )
        : "<p>It is in Buffer's schedule.</p>",
    );
  }
  if (g) {
    const day = g.at ? brief(ottawaDay(new Date(g.at))) : "";
    const says = g.views ? short(g.views) : g.hand ? "By hand" : day || "Posted";
    const both = p === "youtube" && gone.has("youtube2") && g.views;
    const title = `On ${account(p, a)}${day ? `, posted ${day}` : ""}${g.views ? `, ${g.views.toLocaleString("en-CA")} views${both ? " on both channels together" : ""}` : ""}`;
    const inner = `${mark(p)}<small${g.views ? "" : ' class="d"'}>${esc(says)}</small>`;
    return g.url
      ? `<a class="cb-on" href="${esc(g.url)}" target="_blank" rel="noopener" title="${esc(title)}" aria-label="${esc(title)}">${inner}</a>`
      : `<span class="cb-on" title="${esc(title)}">${inner}</span>`;
  }
  const mine = chips.filter((c) => c.id === p && (c.state === "go" || c.state === "hand"));
  const len = length(r);
  if (mine.length) {
    const queue =
      p === "x"
        ? '<button type="submit" class="cb-do" formaction="/op/admin/clips/queue"><span>Queue it for the next slot</span></button>'
        : "";
    return menu(
      `Not on ${name} yet. Post it`,
      `<span class="cb-no">${PLUS}</span>`,
      `Post to ${esc(name)}`,
      form(`${mine.map((c) => choice(c, r, p)).join("")}${queue}`),
    );
  }
  const why = whyNot(p, r, a);
  const make =
    /none yet/.test(why) && r.clip_key && (len === null || len <= VERTICAL_MAX_S)
      ? form(
          `<button type="submit" class="cb-do" formaction="/op/admin/clips/vertical">${SHAPE_ICON.vertical}<span>Make the vertical</span></button>`,
        )
      : "";
  return menu(
    `Not on ${name}`,
    '<span class="cb-no x" aria-hidden="true"></span>',
    `Not on ${esc(name)}`,
    `<p>${esc(why)}</p>${make}`,
  );
}

/** What stands beside a clip's title: when, from where, and anything wrong. */
function about(r: ClipRow, a: BoardArgs, now: Date): string {
  const at = cutMoment(r);
  const day = at ? ottawaDay(at) : r.day;
  const fresh = a.seenBefore && at && at.toISOString() > a.seenBefore;
  const tags = [
    fresh ? '<span class="adm-tag new">New</span>' : "",
    r.status === "failed" ? '<span class="adm-tag bad">Cutting failed</span>' : "",
    r.status === "interpreted"
      ? '<span class="adm-tag bad">Set aside: spoken in French</span>'
      : "",
    r.clip_key && !r.public ? '<span class="adm-tag">Off the site</span>' : "",
    /"service":"failed"/.test(r.buffer_sent ?? "")
      ? '<span class="adm-tag bad">A post failed</span>'
      : "",
  ].join("");
  const time = at
    ? at.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: "America/Toronto",
      })
    : "";
  const when = [
    day === ottawaDay(now) ? time.toLowerCase() : `${brief(day)}, ${time.toLowerCase()}`,
    r.day !== day ? `recorded ${brief(r.day)}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  return `<div class="cb-by">${sourceTags(r)}<span>${esc(when)}</span>${r.story ? `<a href="${esc(boardHref(a.query, { story: a.query.story === r.story ? "" : r.story }))}" class="cb-sub" title="${a.query.story === r.story ? "Show every subject again" : "Only the clips on this"}">${esc(r.story)}</a>` : ""}${tags}</div>`;
}

const pic = (r: ClipRow, cutting = false) => {
  const len = length(r);
  return `${r.clip_key ? `<img src="/clips/${r.id}.jpg?v=${encodeURIComponent(r.updated_at ?? "")}" alt="" loading="lazy">` : `<i>${cutting ? "Being cut" : "No video"}</i>`}${len !== null ? `<em>${clock(len)}</em>` : ""}`;
};
const scoreOf = (r: ClipRow) =>
  r.post_score != null ? r.post_score + (r.post_timing ?? 0) : waits(r) ? (r.score ?? null) : null;
const waits = (r: ClipRow) => r.status === "planned" || r.status === "cutting";

/** A cut that is not made yet: the day it was recorded, when it was chosen,
 *  and the way to have it now. */
function waitRow(r: ClipRow, a: BoardArgs, now: Date): string {
  const job = jobFor(a.jobs ?? [], r.id);
  const href = `/admin/clips/${r.id}`;
  const today = ottawaDay(now);
  const at = cutMoment(r);
  const chosen = at
    ? `chosen ${dayName(ottawaDay(at), today).replace(/^(To|Yester)day$/, (x) => x.toLowerCase())} at ${at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).toLowerCase()}`
    : "";
  const late = tooLate(r.day, today);
  const score = scoreOf(r);
  const does = job
    ? jobBar(job)
    : r.status === "cutting"
      ? '<span class="cb-line">Being cut now</span>'
      : `<form method="post" class="cb-go"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/cut-planned">Cut it now</button><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form>`;
  return `<li class="cb-r wait" id="c-${r.id}"><div class="cb-b"><h3><a href="${href}">${esc(clipHeadline(r))}</a></h3><div class="cb-by">${sourceTags(r)}<span><b>Recorded ${esc(dayName(r.day, today, true))}</b>${chosen ? `, ${esc(chosen)}` : ""}. About ${clock(plannedLength(r))} long</span>${late ? '<span class="adm-tag">Too old to be cut by itself</span>' : ""}</div>${r.dek ? `<p class="cb-line">${esc(r.dek)}</p>` : ""}</div><span class="cb-s${score !== null && score >= GOOD ? " hi" : ""}" title="Score, out of 10">${score ?? ""}</span>${does}</li>`;
}

/** "Today", "Yesterday", "Thursday, 24 December"; `inline` for mid-sentence. */
function dayName(d: string, today: string, inline = false): string {
  const near = d === today ? "Today" : d === dayBefore(today) ? "Yesterday" : "";
  if (near) return inline ? `${near.toLowerCase()}, ${brief(d)}` : near;
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

function listRow(r: ClipRow, a: BoardArgs, now: Date): string {
  const job = jobFor(a.jobs ?? [], r.id);
  // One he is here to read opens as its page, with the button at its top.
  const href = `/admin/clips/${r.id}${a.query.read ? "/preview" : ""}`;
  const gone = goneTo(r);
  const { chips } = postChips(r, a);
  const back = boardHref(a.query, { n: a.query.n }).split("?")[1] ?? "";
  const score = scoreOf(r);
  const under = job
    ? jobBar(job)
    : r.status === "failed"
      ? `<div class="cb-bad">${r.error ? `<p>${esc(r.error)}</p>` : ""}<form method="post" action="/op/admin/clips/retry"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm">Try again</button></form></div>`
      : headed(r, a)
        ? `<p class="cb-line">${esc(headed(r, a))}</p>`
        : "";
  const can = r.status === "cut" && !!r.clip_key;
  const cells = on("social")
    ? a.board.places
        .map(
          (p) =>
            `<div class="cb-c">${can || gone.has(p.id) ? cell(p.id, r, a, gone, chips, back) : ""}</div>`,
        )
        .join("")
    : "";
  const save = r.clip_key
    ? menu(
        "Share or save the video",
        `<span class="cb-sv">${SAVE}</span>`,
        "Share or save",
        `${r.vertical_key ? shareFile(r, "vertical", "cb-do", "The vertical") : ""}${shareFile(r, "horizontal", "cb-do", "The horizontal")}<p>The caption is copied with it.</p>`,
        " last",
      )
    : "";
  return `<li class="cb-r" id="c-${r.id}"><a href="${href}" class="cb-t" tabindex="-1" aria-hidden="true">${pic(r, !!job)}</a><div class="cb-b"><h3><a href="${href}">${esc(clipHeadline(r))}</a></h3>${about(r, a, now)}${under}</div><span class="cb-s${score !== null && score >= GOOD ? " hi" : ""}" title="Posting score, out of 10">${score ?? ""}</span><div class="cb-cs">${cells}</div>${save}</li>`;
}

function wallCard(r: ClipRow, a: BoardArgs, now: Date): string {
  const gone = goneTo(r);
  const score = scoreOf(r);
  const lit = on("social")
    ? `<span class="cb-lit">${a.board.places
        .map((p) => {
          const g = gone.get(p.id);
          return g && g.due === undefined
            ? `<span title="On ${esc(PLACE_NAMES[p.id])}">${mark(p.id, 24)}</span>`
            : `<i title="Not on ${esc(PLACE_NAMES[p.id])}"></i>`;
        })
        .join("")}</span>`
    : "";
  const total = [...gone.values()].reduce((n, g) => n + (g.views ?? 0), 0);
  return `<li class="cb-w" id="c-${r.id}"><a href="/admin/clips/${r.id}"><span class="cb-t">${pic(r)}${lit}</span><b>${esc(clipHeadline(r))}</b></a>${about(r, a, now)}<p class="cb-line">${[score !== null ? `Scored ${score}` : "", total ? `${short(total)} views` : ""].filter(Boolean).join(", ")}</p></li>`;
}

/** The strip of days: how many clips were cut on each, and how many of those
 *  went anywhere. Each is a way to that day. */
function strip(a: BoardArgs, now: Date): string {
  const { days } = a.board;
  const q = a.query;
  const most = Math.max(4, ...days.map((d) => d.n));
  const first = days[0]?.day ?? "";
  const last = days.at(-1)?.day ?? "";
  const today = ottawaDay(now);
  const later = last < today ? dayBefore(last, -days.length) : "";
  const arrow = (d: string, label: string, to: string) =>
    `<a class="cb-ar" href="${esc(boardHref(q, { to }))}" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg></a>`;
  const bars = days
    .map((d) => {
      const at = q.day === d.day;
      const says = `${dayWords(d.day)}: ${d.n} ${d.n === 1 ? "clip" : "clips"}${d.n ? `, ${d.out} posted` : ""}`;
      const num = Number(d.day.slice(8));
      const month = num === 1 || d.day === first ? brief(d.day).replace(/[\d. ]/g, "") : "";
      const inner = `<span class="cb-bar"><i style="height:${d.n ? Math.max(9, Math.round((d.n / most) * 100)) : 0}%"><u style="height:${d.n ? Math.round((d.out / d.n) * 100) : 0}%"></u></i></span><small>${num}</small>${month ? `<small class="m">${month}</small>` : ""}`;
      return d.n || at
        ? `<a href="${esc(boardHref(q, { day: at ? "" : d.day }))}" class="cb-d${at ? " on" : ""}${d.day === today ? " now" : ""}" title="${esc(says)}" aria-label="${esc(says)}"${at ? ' aria-current="date"' : ""}>${inner}</a>`
        : `<span class="cb-d none" title="${esc(says)}">${inner}</span>`;
    })
    .join("");
  return `<div class="cb-strip" role="group" aria-label="Clips cut each day">${arrow("M15 6l-6 6 6 6", "Earlier days", dayBefore(first))}<div class="cb-days" data-cb-days>${bars}</div>${later ? arrow("M9 6l6 6-6 6", "Later days", later >= today ? "" : later) : ""}</div>`;
}

/** The logos over the columns, which filter: posted there, not posted there,
 *  everything. */
function heads(a: BoardArgs): string {
  const q = a.query;
  return a.board.places
    .map((p) => {
      const state = q.on.includes(p.id) ? "on" : q.off.includes(p.id) ? "off" : "";
      const name = PLACE_NAMES[p.id];
      const says = state === "on" ? "Posted" : state === "off" ? "Not yet" : name;
      const next =
        state === "on"
          ? `Show the clips not on ${name} yet`
          : state === "off"
            ? "Show every clip again"
            : `Show only the clips on ${name}`;
      return `<a href="${esc(boardHref(q, press(q, p.id)))}" class="cb-hd ${state}" title="${esc(`${account(p.id, a)}. ${next}`)}" aria-label="${esc(`${name}, ${p.out} of ${p.of} posted. ${next}`)}">${mark(p.id, 26)}<b>${esc(says)}</b><small>${state === "off" ? p.of - p.out : p.out}</small></a>`;
    })
    .join("");
}

/** The row that sorts, over the list and always in reach: press to sort by
 *  it, press again to turn it round. */
function sorts(q: BoardQuery): string {
  const only = q.stage === "wait" ? ["Date", "Score", "Length"] : null;
  return `<nav class="cb-sort" aria-label="Sort by"><span>Sort</span>${SORT_BY.filter(
    (s) => !only || only.includes(s.name),
  )
    .map(({ name, ways: [first, second] }) => {
      const up = q.sort === second;
      const at = up || q.sort === first;
      const to = q.sort === first ? second : first;
      return `<a href="${esc(boardHref(q, { sort: to }))}" class="${at ? "on" : ""}"${at ? ' aria-current="true"' : ""} title="${esc(at ? `${SORTS[q.sort]} first. Press for ${SORTS[to].toLowerCase()}` : SORTS[first])}">${at ? esc(SORTS[q.sort]) : name}${at ? `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${up ? "M8 13V3M4 7l4-4 4 4" : "M8 3v10M4 9l4 4 4-4"}"/></svg>` : ""}</a>`;
    })
    .join("")}</nav>`;
}

/** Every other way to narrow the list, in one panel. */
function panel(a: BoardArgs): string {
  const q = a.query;
  const n = PANEL.filter((k) => q[k] !== "" && q[k] !== null).length;
  const pick = (name: string, label: string, at: string, options: Array<[string, string]>) =>
    `<label><span>${label}</span><select name="${name}">${options.map(([v, t]) => `<option value="${esc(v)}"${v === at ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  const ten: Array<[string, string]> = Array.from({ length: 11 }, (_, i) => [`${i}`, `${i}`]);
  const stories = a.board.stories
    .slice(0, 150)
    .map((s): [string, string] => [s.name, `${s.name} (${s.n})`]);
  if (q.story && !stories.some(([k]) => k === q.story))
    stories.unshift([q.story, `${q.story} (0)`]);
  const kinds = a.board.kinds.map((k): [string, string] => [
    k.key,
    `${KIND_WORDS[k.key] ?? k.key.charAt(0).toUpperCase() + k.key.slice(1)} (${k.n})`,
  ]);
  if (q.kind && !kinds.some(([k]) => k === q.kind))
    kinds.unshift([q.kind, `${KIND_WORDS[q.kind] ?? q.kind} (0)`]);
  return `<details class="cb-m cb-more-f" data-cb-m><summary class="${n ? "set" : ""}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>Filters${n ? ` <b>${n}</b>` : ""}</summary><div class="cb-pop"><strong>Filters</strong><div class="cb-pf">${pick(
    "stage",
    "Where it stands",
    q.stage,
    Object.entries(STAGES).map(([k, v]): [string, string] => [k, k ? v : "Every clip that is cut"]),
  )}${pick("story", "Story", q.story, [["", "Every story"], ...stories])}${pick("kind", "Kind", q.kind, [["", "Every kind"], ...kinds])}${pick("tall", "Vertical", q.tall, Object.entries(TALLS))}${pick("min", "Score from", q.min === null ? "" : String(q.min), [["", "Any"], ...ten])}${pick("max", "Score up to", q.max === null ? "" : String(q.max), [["", "Any"], ...ten])}<label><span>Cut from</span><input type="date" name="since" value="${esc(q.since)}"></label><label><span>Cut up to</span><input type="date" name="until" value="${esc(q.until)}"></label></div><button type="submit" class="btn primary">Show them</button></div></details>`;
}

/** What the panel is holding, said beside the count, each with a way off. */
function held(q: BoardQuery): string {
  const off = (label: string, change: Partial<BoardQuery>) =>
    `<a href="${esc(boardHref(q, change))}" class="cb-chip on" title="Take this off">${esc(label)} <span aria-hidden="true">×</span></a>`;
  return [
    q.stage ? off(STAGES[q.stage], { stage: "" }) : "",
    q.story ? off(q.story, { story: "" }) : "",
    q.kind ? off(KIND_WORDS[q.kind] ?? q.kind, { kind: "" }) : "",
    q.tall ? off(TALLS[q.tall], { tall: "" }) : "",
    q.min !== null || q.max !== null
      ? off(
          q.min !== null && q.max !== null
            ? `Score ${q.min} to ${q.max}`
            : q.min !== null
              ? `Score ${q.min} or more`
              : `Score ${q.max} or less`,
          { min: null, max: null },
        )
      : "",
    q.since || q.until
      ? off(
          q.since && q.until
            ? `Cut ${brief(q.since)} to ${brief(q.until)}`
            : q.since
              ? `Cut since ${brief(q.since)}`
              : `Cut up to ${brief(q.until)}`,
          { since: "", until: "" },
        )
      : "",
  ].join("");
}

/** The cuts chosen and not made yet, in one line that leads to them. */
function waiting(a: BoardArgs): string {
  const w = a.board.waiting;
  if (!w?.n) return "";
  const older = w.n - w.today - w.yesterday;
  const days = [
    w.today ? `${w.today} recorded today` : "",
    w.yesterday ? `${w.yesterday} yesterday` : "",
    older ? `${older} the day before` : "",
  ]
    .filter(Boolean)
    .join(", ");
  return `<a class="cb-wait" href="${esc(boardHref({ ...a.query, ...EVERYTHING }, { stage: "wait" }))}"><b>${w.n} waiting to be cut</b><span>${esc(days)}</span></a>`;
}

const select = (
  name: string,
  label: string,
  now: string,
  options: Array<[string, string]>,
): string =>
  `<label class="cb-sel${now ? " set" : ""}"><span>${label}</span><select name="${name}" data-cb-go>${options.map(([v, t]) => `<option value="${esc(v)}"${v === now ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;

export function renderClipsBoard(a: BoardArgs, now = new Date()): string {
  const q = a.query;
  const b = a.board;
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const keep = (["on", "off", "day", "to", "sort"] as const)
    .map((k) => {
      const v = q[k];
      const s = Array.isArray(v) ? v.join(",") : v;
      return s ? `<input type="hidden" name="${k}" value="${esc(s)}">` : "";
    })
    .join("");
  const flags = (["nowhere", "good", "talk", "read"] as const)
    .map((k) => (q[k] ? `<input type="hidden" name="${k}" value="1">` : ""))
    .join("");
  const look = (v: "list" | "wall", label: string, icon: string) =>
    `<a href="${esc(boardHref(q, { view: v, n: q.n }))}" class="${q.view === v ? "on" : ""}"${q.view === v ? ' aria-current="true"' : ""} title="${label}"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${icon}</svg><span class="vh">${label}</span></a>`;
  const from = b.from.map((x): [string, string] => [x.key, `${sourceLabel(x.key)} (${x.n})`]);
  if (q.from && !from.some(([k]) => k === q.from))
    from.unshift([q.from, `${sourceLabel(q.from as never)} (0)`]);
  const bar = `<form method="get" action="/admin/clips" class="cb-f" role="search" data-cb-f>${keep}${flags}<label class="cb-q"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><span class="vh">Search the clips</span><input type="search" name="q" value="${esc(q.q)}" placeholder="Search titles, people and what was said" enterkeyhint="search" autocomplete="off"></label><div class="cb-sels">${panel(a)}${select("from", "From", q.from, [["", "Every source"], ...from])}${select(
    "when",
    "Cut",
    q.when,
    Object.entries(WHENS).sort((x, y) => Number(x[0]) - Number(y[0])),
  )}${select("len", "Length", q.len, Object.entries(LENGTHS))}${q.stage === "wait" ? "" : `<div class="cb-look" role="group" aria-label="Show as">${look("list", "List", '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>')}${look("wall", "Pictures", '<rect x="4" y="5" width="7" height="6" rx="1.2"/><rect x="13" y="5" width="7" height="6" rx="1.2"/><rect x="4" y="13" width="7" height="6" rx="1.2"/><rect x="13" y="13" width="7" height="6" rx="1.2"/>')}</div>`}</div><noscript><button type="submit" class="btn sm">Show</button></noscript></form>`;
  const chip = (k: "nowhere" | "good" | "talk" | "read", label: string) =>
    b.chips[k] || q[k]
      ? `<a href="${esc(boardHref(q, { [k]: !q[k] }))}" class="cb-chip${q[k] ? " on" : ""}"${q[k] ? ' aria-current="true"' : ""}>${label} <small>${b.chips[k]}</small></a>`
      : "";
  const any = narrowed(q);
  const count = `<p class="cb-n"><b>${b.total.toLocaleString("en-CA")}</b> ${b.total === 1 ? "clip" : "clips"}${q.day ? `, cut ${esc(dayWords(q.day))}` : ""}${any ? ` <a href="${esc(boardHref({ ...q, ...EVERYTHING }))}" class="ulink">Clear</a>` : ""}</p>`;
  const wait = q.stage === "wait";
  const chips = `<div class="cb-chips">${count}${held(q)}${on("social") && !wait ? chip("nowhere", "Posted nowhere yet") : ""}${chip("good", `Scored ${GOOD} and up`)}${chip("talk", "Worth a commentary")}${chip("read", "Looked up, for you to read")}</div>`;
  // Newest first and by the day recorded are read by the day; the rest is one
  // ranking.
  const today = ottawaDay(now);
  const dayOf = (r: ClipRow) => {
    if (q.sort === "recorded" || q.sort === "earliest" || waits(r)) return r.day;
    const at = cutMoment(r);
    return at ? ottawaDay(at) : r.day;
  };
  const recorded = q.sort === "recorded" || q.sort === "earliest";
  const byDay = recorded || q.sort === "" || q.sort === "old";
  const groups: Array<{ name: string; rows: ClipRow[] }> = [];
  for (const r of b.rows) {
    const d = dayOf(r);
    const name = byDay
      ? recorded || wait
        ? `Recorded ${dayName(d, today).replace(/^(To|Yester)day$/, (x) => x.toLowerCase())}`
        : dayName(d, today)
      : "";
    const g = groups.at(-1);
    if (g && g.name === name) g.rows.push(r);
    else groups.push({ name, rows: [r] });
  }
  const one = wait ? waitRow : q.view === "wall" ? wallCard : listRow;
  const list = groups
    .map(
      (g) =>
        `${g.name ? `<h2 class="cb-g">${esc(g.name)}</h2>` : ""}<ol class="${q.view === "wall" && !wait ? "cb-wall" : "cb-l"}">${g.rows.map((r) => one(r, a, now)).join("")}</ol>`,
    )
    .join("");
  const none = `<div class="cb-none"><h2>No clips here</h2><p>${q.q ? `Nothing with “${esc(q.q)}” in its title, its people or what was said${any && (q.on.length || q.off.length || q.day || q.from || q.len || q.when) ? ", with these filters" : ""}.` : any ? "No clip fits every filter you have on." : "Nothing has been cut yet."}</p>${any ? '<a href="/admin/clips" class="btn">Show every clip</a>' : ""}</div>`;
  const more =
    b.total > b.rows.length
      ? `<p class="cb-more"><a href="${esc(boardHref(q, { n: q.n + STEP }))}#c-${b.rows.at(-1)?.id ?? ""}" class="btn">Show ${Math.min(STEP, b.total - b.rows.length)} more</a><span>${b.rows.length} of ${b.total.toLocaleString("en-CA")}</span></p>`
      : "";
  const cols = on("social") && !wait ? b.places.length : 0;
  const body = `<header class="cb-h"><div><h1>Clips</h1><p>${a.stand}</p></div><a href="/admin/clips/library#find" class="btn">Find a moment you saw</a></header>${clipsTabs("clips")}${note}
${bar}${wait ? "" : strip(a, now)}${chips}${wait ? '<p class="cb-tell">Every half hour the next three are cut: newest recordings first, then the best.</p>' : any ? "" : waiting(a)}
<div class="cb ${wait ? "list" : q.view}" style="--cols:${cols}"><div class="cb-top">${sorts(q)}${cols ? `<div class="cb-cs">${heads(a)}</div>` : ""}</div>${b.rows.length ? list : none}</div>${more}<script>${SCRIPT}</script>`;
  return shell({
    title: "Clips",
    description: "Every clip, and where each one has gone.",
    path: "/admin/clips",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page cb-page",
    body: adminFrame("clips", body),
  });
}

/** Choosing from a list is enough to filter, one menu is open at a time, and
 *  the strip opens on its last day. All of it works without this. */
const SCRIPT = `(function(){var d=document,f=d.querySelector("[data-cb-f]");
if(f){f.addEventListener("change",function(e){if(e.target.hasAttribute("data-cb-go"))f.requestSubmit();});
f.addEventListener("submit",function(){f.querySelectorAll("input,select").forEach(function(x){if(!x.value)x.disabled=true;});});
addEventListener("pageshow",function(){f.querySelectorAll("input,select").forEach(function(x){x.disabled=false;});});}
var s=d.querySelector("[data-cb-days]");if(s){var on=s.querySelector(".on");s.scrollLeft=on?on.offsetLeft-s.clientWidth/2:s.scrollWidth;}
function shut(but){d.querySelectorAll("[data-cb-m][open]").forEach(function(m){if(m!==but)m.open=false;});}
d.addEventListener("click",function(e){shut(e.target.closest&&e.target.closest("[data-cb-m]"));});
d.addEventListener("keydown",function(e){if(e.key==="Escape"){var m=d.querySelector("[data-cb-m][open]");shut(null);if(m)m.querySelector("summary").focus();}});
})();`;
