// Videos (2026-12-27; the Clips list from 2026-12-26). Every video there is, cut
// from a recording or made in the Studio, in one list. The author: "way too big
// and bloated, we want it to be sleek and user friendly so every surface has a
// purpose". This page is for finding a video and sending it somewhere: a search,
// Filters, three buttons, and Share on every row, which opens everywhere it can
// go. Everything is an address, so a filtered list can be kept, and it works
// without a script.

import { on } from "../../addons/state";
import {
  type Board,
  type BoardQuery,
  EVERYTHING,
  GOOD,
  type Gone,
  LENGTHS,
  MADE,
  PLACE_NAMES,
  type Place,
  SORTS,
  STAGES,
  STEP,
  TALLS,
  WHENS,
  boardHref,
  dayBefore,
  goneTo,
  narrowed,
  olderFootage,
  tooLate,
} from "../../clips/board";
import { type ClipRow, clipHeadline, cutMoment, dayWords } from "../../clips/data";
import { KIND_WORDS } from "../../clips/editor";
import { jobFor } from "../../clips/jobs";
import { ottawaDay, slotWords } from "../../clips/queue";
import { esc, shell } from "../layout";
import { adminFrame } from "./admin-frame";
import {
  type RowArgs,
  headed,
  jobBar,
  length,
  plannedLength,
  sourceLabel,
  sourceTags,
} from "./clips-admin";
import { brief, mark, shareSheet, short } from "./share-sheet";

export interface BoardArgs extends RowArgs {
  board: Board;
  query: BoardQuery;
  /** Since when no clips are found or cut by themselves; null when they are. */
  paused?: string | null;
}

/** Pause finding and cutting clips, and turn it back on. */
function clipping(paused: string | null, now: Date): string {
  const at = paused ? new Date(paused) : null;
  const time = at
    ?.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "America/Toronto",
    })
    .toLowerCase();
  const day = at ? ottawaDay(at) : "";
  const since = at ? ` since ${day === ottawaDay(now) ? "" : `${brief(day)}, `}${time}` : "";
  const off = paused !== null;
  return `<form method="post" action="/op/admin/clips/clipping" class="cb-sw${off ? " off" : ""}"><input type="hidden" name="on" value="${off ? 1 : 0}"><button type="submit" role="switch" aria-checked="${!off}" aria-label="Find and cut new clips"><i></i></button><p><b>${off ? `New clips are paused${since}` : "Finding and cutting new clips"}</b><small>${off ? "Nothing is looked for or cut by itself. Posting carries on." : "From the news, Parliament and your other sources, by itself."}</small></p></form>`;
}

const clock = (s: number) =>
  `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
/** What stands beside a clip's title: when, from where, and anything wrong. */
function about(r: ClipRow, a: BoardArgs, now: Date): string {
  const at = cutMoment(r);
  const day = at ? ottawaDay(at) : r.day;
  const older = olderFootage(r.day, day, r.kind);
  const fresh = !older && a.seenBefore && at && at.toISOString() > a.seenBefore;
  const tags = [
    older ? `<span class="adm-tag">Older footage, ${esc(brief(r.day))}</span>` : "",
    fresh ? '<span class="adm-tag new">New</span>' : "",
    r.status === "failed" ? '<span class="adm-tag bad">Cutting failed</span>' : "",
    r.status === "interpreted"
      ? '<span class="adm-tag bad">Set aside: spoken in French</span>'
      : "",
    a.shorts?.has(r.id)
      ? '<span class="adm-tag">Short version</span>'
      : r.clip_key && !r.public
        ? '<span class="adm-tag">Off the site</span>'
        : "",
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
    r.day !== day && !older ? `footage from ${brief(r.day)}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  return `<div class="cb-by">${MADE.includes(r.kind ?? "") ? '<span class="cq-src">Made in the Studio</span>' : sourceTags(r)}<span>${esc(when)}</span>${tags}</div>`;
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

/** Where it is out, as logos, and how often it was seen in all. */
function wentTo(r: ClipRow, a: BoardArgs, gone: Map<Place, Gone>): string {
  const q = a.query;
  const score = scoreOf(r);
  const scored =
    score !== null &&
    (q.sort === "best" || q.sort === "low" || q.good || q.min !== null || q.max !== null)
      ? `Scored ${score}`
      : "";
  if (!on("social")) return scored;
  const out = [...gone].filter(([, g]) => g.due === undefined);
  const due = [...gone].filter(([, g]) => g.due !== undefined);
  const views = out.reduce((n, [, g]) => n + (g.views ?? 0), 0);
  const logos = a.board.places
    .filter((p) => out.some(([x]) => x === p.id))
    .map((p) => `<span title="On ${esc(PLACE_NAMES[p.id])}">${mark(p.id, 20)}</span>`)
    .join("");
  const words = out.length
    ? `<span class="vh">On ${esc(out.map(([p]) => PLACE_NAMES[p]).join(", "))}</span><span class="cb-lo" aria-hidden="true">${logos}</span>${views ? `<span>${short(views)} ${views === 1 ? "view" : "views"}</span>` : ""}`
    : due.length
      ? `<span>${due.some(([, g]) => g.due) ? `Goes out ${esc(slotWords(due.find(([, g]) => g.due)?.[1].due ?? ""))}` : "Scheduled"}</span>`
      : "<span>Not posted yet</span>";
  return `${words}${scored ? `<span>${scored}</span>` : ""}`;
}

const share = (r: ClipRow, a: BoardArgs) =>
  shareSheet(r, a, {
    places: a.board.places.map((p) => p.id),
    back: `<input type="hidden" name="from" value="list"><input type="hidden" name="at" value="${esc(boardHref(a.query, { n: a.query.n }).split("?")[1] ?? "")}">`,
  });

function listRow(r: ClipRow, a: BoardArgs, now: Date): string {
  const job = jobFor(a.jobs ?? [], r.id);
  // One he is here to read opens as its page, with the button at its top.
  const href = `/admin/clips/${r.id}${a.query.read ? "/preview" : ""}`;
  const gone = goneTo(r);
  const under = job
    ? jobBar(job)
    : r.status === "failed"
      ? `<div class="cb-bad">${r.error ? `<p>${esc(r.error)}</p>` : ""}<form method="post" action="/op/admin/clips/retry"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm">Try again</button></form></div>`
      : headed(r, a)
        ? `<p class="cb-line">${esc(headed(r, a))}</p>`
        : "";
  return `<li class="cb-r" id="c-${r.id}"><a href="${href}" class="cb-t" tabindex="-1" aria-hidden="true">${pic(r, !!job)}</a><div class="cb-b"><h3><a href="${href}">${esc(clipHeadline(r))}</a></h3>${about(r, a, now)}${under}</div><div class="cb-e"><div class="cb-to">${r.clip_key ? wentTo(r, a, gone) : ""}</div>${share(r, a)}</div></li>`;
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

/** The places he is asking about, as Filters sends them. */
const atOf = (q: BoardQuery) => [...q.on, ...q.off.map((p) => `-${p}`)].join(",");
const names = (l: Place[], word: string) => l.map((p) => PLACE_NAMES[p]).join(` ${word} `);
const atWords = (q: BoardQuery): string =>
  [
    q.on.length ? `On ${names(q.on, "and")}` : "",
    q.off.length ? `Not on ${names(q.off, "or")} yet` : "",
  ]
    .filter(Boolean)
    .join(", ");
const fromLabel = (k: string) => sourceLabel(k as never);

/** Every way to narrow and order the list, in one panel. */
function panel(a: BoardArgs, now: Date): string {
  const q = a.query;
  const b = a.board;
  const pick = (name: string, label: string, at: string, options: Array<[string, string]>) =>
    `<label><span>${label}</span><select name="${name}">${options.map(([v, t]) => `<option value="${esc(v)}"${v === at ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  // What is chosen is always among the choices, though nothing fits it now.
  const keep = (l: Array<[string, string]>, v: string, words: string) =>
    v && !l.some(([k]) => k === v) ? [[v, words] as [string, string], ...l] : l;
  const ten: Array<[string, string]> = Array.from({ length: 11 }, (_, i) => [`${i}`, `${i}`]);
  const stories = keep(
    b.stories.slice(0, 150).map((s) => [s.name, `${s.name} (${s.n})`]),
    q.story,
    `${q.story} (0)`,
  );
  const kindName = (k: string) => KIND_WORDS[k] ?? k.charAt(0).toUpperCase() + k.slice(1);
  const kinds = keep(
    [
      ["made", "Made in the Studio"],
      ...b.kinds.map((k) => [k.key, `${kindName(k.key)} (${k.n})`]),
    ] as Array<[string, string]>,
    q.kind,
    `${kindName(q.kind)} (0)`,
  );
  const from = keep(
    b.from.map((x) => [x.key, `${sourceLabel(x.key)} (${x.n})`]),
    q.from,
    `${fromLabel(q.from)} (0)`,
  );
  const at = keep(
    b.places.flatMap(
      (p): Array<[string, string]> => [
        [p.id, `On ${PLACE_NAMES[p.id]} (${p.out})`],
        [`-${p.id}`, `Not on ${PLACE_NAMES[p.id]} yet (${p.of - p.out})`],
      ],
    ),
    atOf(q),
    atWords(q),
  );
  const tick = (k: "talk" | "read", label: string) =>
    b.chips[k] || q[k]
      ? `<label class="cb-tk"><input type="checkbox" name="${k}" value="1"${q[k] ? " checked" : ""}><span>${label} (${b.chips[k]})</span></label>`
      : "";
  const look = (v: "list" | "wall", label: string) =>
    `<a href="${esc(boardHref(q, { view: v, n: q.n }))}"${q.view === v ? ' aria-current="true"' : ""}>${label}</a>`;
  const n = [
    q.sort,
    q.from,
    q.when,
    q.stage,
    q.story,
    q.kind,
    q.tall,
    q.min,
    q.max,
    q.since,
    q.until,
    q.day,
    atOf(q),
    q.talk,
    q.read,
    q.len === "medium" || q.len === "long" ? q.len : "",
  ].filter((v) => v !== "" && v !== null && v !== false).length;
  const w = b.waiting?.n ?? 0;
  const rare = !!(
    q.tall ||
    q.min !== null ||
    q.max !== null ||
    q.since ||
    q.until ||
    q.day ||
    q.talk ||
    q.read
  );
  return `<details class="cb-m cb-more-f" data-cb-m><summary class="${n ? "set" : ""}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>Filters${n ? ` <b>${n}</b>` : ""}</summary><div class="cb-pop"><strong>Filters</strong><div class="cb-pf">${pick(
    "sort",
    "In order of",
    q.sort,
    Object.entries(SORTS),
  )}${pick("from", "Where it is from", q.from, [["", "Every source"], ...from])}${on("social") ? pick("at", "Where it went", atOf(q), [["", "Anywhere"], ...at]) : ""}${pick(
    "when",
    "Made in",
    q.when,
    Object.entries(WHENS).sort((x, y) => Number(x[0]) - Number(y[0])),
  )}${pick("len", "Length", q.len, Object.entries(LENGTHS))}${pick("kind", "Kind", q.kind, [["", "Every kind"], ...kinds])}${pick("story", "Story", q.story, [["", "Every story"], ...stories])}${pick(
    "stage",
    "Where it stands",
    q.stage,
    Object.entries(STAGES).map(([k, v]): [string, string] => [
      k,
      k === "wait" && w ? `${v} (${w})` : k ? v : "Finished",
    ]),
  )}</div><details class="cb-mf"${rare ? " open" : ""}><summary>More filters</summary><div class="cb-pf">${pick("tall", "Its vertical", q.tall, Object.entries(TALLS))}${pick("min", "Score from", q.min === null ? "" : String(q.min), [["", "Any"], ...ten])}${pick("max", "Score up to", q.max === null ? "" : String(q.max), [["", "Any"], ...ten])}<label><span>Made from</span><input type="date" name="since" value="${esc(q.since)}"></label><label><span>Made up to</span><input type="date" name="until" value="${esc(q.until)}"></label>${tick("talk", "Worth a commentary")}${tick("read", "Looked up, for you to read")}</div>${q.stage === "wait" ? "" : `<h3>By day</h3>${strip(a, now)}<p class="cb-as">Show as <span>${look("list", "a list")}${look("wall", "pictures")}</span></p>`}</details><button type="submit" class="btn primary">Show them</button></div></details>`;
}

/** What is narrowing the list, each with a way off. */
function held(q: BoardQuery): string {
  const off = (label: string, change: Partial<BoardQuery>) =>
    `<a href="${esc(boardHref(q, change))}" class="cb-chip on" title="Take this off">${esc(label)} <span aria-hidden="true">×</span></a>`;
  return [
    q.stage ? off(STAGES[q.stage], { stage: "" }) : "",
    q.on.length || q.off.length ? off(atWords(q), { on: [], off: [] }) : "",
    q.day ? off(`Made ${brief(q.day)}`, { day: "" }) : "",
    q.when ? off(WHENS[q.when], { when: "" }) : "",
    q.from ? off(fromLabel(q.from), { from: "" }) : "",
    q.len === "medium" || q.len === "long" ? off(LENGTHS[q.len], { len: "" }) : "",
    q.story ? off(q.story, { story: "" }) : "",
    q.kind
      ? off(q.kind === "made" ? "Made in the Studio" : (KIND_WORDS[q.kind] ?? q.kind), { kind: "" })
      : "",
    q.tall ? off(TALLS[q.tall], { tall: "" }) : "",
    q.good ? off(`Scored ${GOOD} and up`, { good: false }) : "",
    q.talk ? off("Worth a commentary", { talk: false }) : "",
    q.read ? off("Looked up, for you to read", { read: false }) : "",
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
            ? `Made ${brief(q.since)} to ${brief(q.until)}`
            : q.since
              ? `Made since ${brief(q.since)}`
              : `Made up to ${brief(q.until)}`,
          { since: "", until: "" },
        )
      : "",
    q.sort ? off(SORTS[q.sort], { sort: "" }) : "",
  ].join("");
}

/** This many videos on one story in a day are one row, with the rest folded. */
export const FOLD = 3;
/** A day's videos with each busy story told once (2026-12-29, the author, on a
 *  day of twenty-three on Cuba: "maybe group the clips or something … the feed
 *  gets full of these clips"): its best one stands where its newest was, the one
 *  made in the Studio before any cut, and the others go under it. Pure. */
export function byStory(
  rows: ClipRow[],
  shorts: { has(id: string): boolean } = new Set<string>(),
): Array<{ row: ClipRow; story: string; rest: ClipRow[] }> {
  const of = new Map<string, ClipRow[]>();
  for (const r of rows) if (r.story) of.set(r.story, [...(of.get(r.story) ?? []), r]);
  const worth = (r: ClipRow) =>
    (MADE.includes(r.kind ?? "") && !shorts.has(r.id) ? 100 : 0) + (scoreOf(r) ?? 0);
  const told = new Set<string>();
  return rows.flatMap((r) => {
    const all = r.story ? (of.get(r.story) ?? []) : [];
    if (all.length < FOLD || !r.story) return [{ row: r, story: "", rest: [] }];
    if (told.has(r.story)) return [];
    told.add(r.story);
    const row = all.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    return [{ row, story: r.story, rest: all.filter((x) => x !== row) }];
  });
}

/** The others on a story, folded under its best one. */
function folded(story: string, rest: ClipRow[], a: BoardArgs, now: Date): string {
  const seen = rest.filter((r) => r.clip_key).slice(0, 3);
  const thumbs = seen
    .map(
      (r) =>
        `<img src="/clips/${r.id}.jpg?v=${encodeURIComponent(r.updated_at ?? "")}" alt="" loading="lazy">`,
    )
    .join("");
  const waiting = on("social") ? rest.filter((r) => !goneTo(r).size).length : 0;
  return `<li class="cb-st"><details><summary><span class="cb-sp" aria-hidden="true">${thumbs}</span><span class="cb-sw"><b>${rest.length} more on ${esc(story)}</b>${waiting ? `<small>${waiting === rest.length ? "None posted yet" : `${waiting} not posted yet`}</small>` : ""}</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><ol class="cb-l">${rest.map((r) => listRow(r, a, now)).join("")}</ol></details></li>`;
}

export function renderClipsBoard(a: BoardArgs, now = new Date()): string {
  const q = a.query;
  const b = a.board;
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const hide = (k: string, v: string) =>
    v ? `<input type="hidden" name="${k}" value="${esc(v)}">` : "";
  const keep = `${hide("day", q.day)}${hide("to", q.to)}${hide("fresh", q.fresh ? "1" : "")}${hide("nowhere", q.nowhere ? "1" : "")}${hide("good", q.good ? "1" : "")}`;
  const bar = `<form method="get" action="/admin/clips" class="cb-f" role="search" data-cb-f>${keep}<label class="cb-q"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><span class="vh">Search your videos</span><input type="search" name="q" value="${esc(q.q)}" placeholder="Search videos" enterkeyhint="search" autocomplete="off"></label>${panel(a, now)}</form>`;
  const any = narrowed(q);
  const wait = q.stage === "wait";
  const chip = (label: string, at: boolean, change: Partial<BoardQuery>) =>
    `<a href="${esc(boardHref(q, change))}" class="cb-chip${at ? " on" : ""}"${at ? ' aria-current="true"' : ""}>${label}</a>`;
  const count = any
    ? `<p class="cb-n"><b>${b.total.toLocaleString("en-CA")}</b> ${b.total === 1 ? "video" : "videos"} <a href="${esc(boardHref({ ...q, ...EVERYTHING }))}" class="btn sm">Clear</a></p>`
    : "";
  const chips = `<div class="cb-chips">${
    wait
      ? ""
      : `${chip("New footage", q.fresh, { fresh: !q.fresh })}${chip("Clips", q.len === "short", { len: q.len === "short" ? "" : "short" })}${chip("Long videos", q.len === "over", { len: q.len === "over" ? "" : "over" })}${on("social") ? chip("Not posted", q.nowhere, { nowhere: !q.nowhere }) : ""}`
  }${held(q)}</div>${count}`;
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
  // Folded only where he is looking through everything by the day.
  const fold = byDay && !wait && !q.story && !q.q && q.view !== "wall";
  const drawn = (rows: ClipRow[]) =>
    fold
      ? byStory(rows, a.shorts)
          .map((x) => one(x.row, a, now) + (x.rest.length ? folded(x.story, x.rest, a, now) : ""))
          .join("")
      : rows.map((r) => one(r, a, now)).join("");
  const list = groups
    .map(
      (g) =>
        `${g.name ? `<h2 class="cb-g">${esc(g.name)}</h2>` : ""}<ol class="${q.view === "wall" && !wait ? "cb-wall" : "cb-l"}">${drawn(g.rows)}</ol>`,
    )
    .join("");
  const none = `<div class="cb-none"><h2>No videos here</h2><p>${q.q ? `Nothing with “${esc(q.q)}” in its title, its people or what was said${any && (q.on.length || q.off.length || q.day || q.from || q.len || q.when) ? ", with these filters" : ""}.` : any ? "No video fits every filter you have on." : "Nothing has been cut or made yet."}</p>${any ? '<a href="/admin/clips" class="btn">Show every video</a>' : ""}</div>`;
  const more =
    b.total > b.rows.length
      ? `<p class="cb-more"><a href="${esc(boardHref(q, { n: q.n + STEP }))}#c-${b.rows.at(-1)?.id ?? ""}" class="btn">Show ${Math.min(STEP, b.total - b.rows.length)} more</a><span>${b.rows.length} of ${b.total.toLocaleString("en-CA")}</span></p>`
      : "";
  const cols = on("social") && !wait ? b.places.length : 0;
  const body = `<header class="cb-h"><h1>Videos</h1><a href="/admin/clips/library#find" class="btn">Cut a new clip</a></header>${clipping(a.paused ?? null, now)}${note}
${bar}${chips}${wait ? '<p class="cb-tell">Every half hour the next three are cut: newest recordings first, then the best.</p>' : ""}
<div class="cb ${wait ? "list" : q.view}" style="--cols:${cols}">${b.rows.length ? list : none}</div>${more}<script>${SCRIPT}</script>`;
  return shell({
    title: "Videos",
    description: "Every video, and everywhere it can go.",
    path: "/admin/clips",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page cb-page",
    body: adminFrame("clips", body),
  });
}

/** Empty choices stay out of the address, one menu is open at a time, and the
 *  strip opens on its last day. All of it works without this. */
const SCRIPT = `(function(){var d=document,f=d.querySelector("[data-cb-f]");
if(f){f.addEventListener("submit",function(){f.querySelectorAll("input,select").forEach(function(x){if(!x.value)x.disabled=true;});});
addEventListener("pageshow",function(){f.querySelectorAll("input,select").forEach(function(x){x.disabled=false;});});}
var m=d.querySelector(".cb-more-f"),s=d.querySelector("[data-cb-days]");if(m&&s)m.addEventListener("toggle",function(){var on=s.querySelector(".on");s.scrollLeft=on?on.offsetLeft-s.clientWidth/2:s.scrollWidth;});
function show(){var x=location.hash.length>1&&d.getElementById(location.hash.slice(1)),p=x&&x.closest(".cb-st details");if(p&&!p.open){p.open=true;x.scrollIntoView();}}show();addEventListener("hashchange",show);
function shut(but){d.querySelectorAll("[data-cb-m][open]").forEach(function(m){if(m!==but)m.open=false;});}
d.addEventListener("click",function(e){shut(e.target.closest&&e.target.closest("[data-cb-m]"));});
d.addEventListener("keydown",function(e){if(e.key==="Escape"){var m=d.querySelector("[data-cb-m][open]");shut(null);if(m)m.querySelector("summary").focus();}});
})();`;
