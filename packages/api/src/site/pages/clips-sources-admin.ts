// Admin's Sources page (2026-12-11, the author: the sources "in the backend
// so you can turn on and off which are currently being monitored, and it
// should tell all about how its doing it (frequency, whatever we have set
// up) .. average cost per day maybe.. like analytics and stuff. and like
// manual 'check'"). One row per source in clips/source-registry.ts: its logo,
// on or off, Check now, the last week in numbers (found, read, set aside,
// cuts and their scores, posted, views on X, cost a day, cuts a day as small
// bars), how it is read, the bar its cuts must clear, its last failure, and
// for the YouTube channels the home downloader's queue. Above them, when the
// clipper looks (the watch hours) and the home downloader's health.

import { CLIP_SOURCES, type ClipSource } from "../../clips/source-registry";
import type { SourceSetting } from "../../clips/source-state";
import type { RadarStory, RankRow, SourceStat, SourcesReport } from "../../clips/source-stats";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { GROUPS, sourceMark } from "./clip-sources";
import { clipsTabs } from "./clips-tabs";
import { OPEN_AT_HASH, rowFold, rowGroup, rowOf } from "./rows";

export interface SourcesPage {
  report: SourcesReport;
  off: Set<string>;
  hours: "afternoons" | "daytime";
  agent: { seenAt: string | null; online: boolean; seen: string; version: string | null };
  bars: { house: string; outside: string; commentary: string };
  checking: Set<string>;
  /** Each source's own limits, where set. */
  settings: Record<string, SourceSetting>;
  /** The bar each source's cuts are held to by default, out of 10. */
  defaultBar: (key: string) => number;
  radar: RadarStory[];
  ranking: RankRow[];
  flash: { error?: string | undefined; done?: string | undefined };
}

const money = (cents: number) =>
  cents <= 0
    ? "$0"
    : cents < 1
      ? "under 1¢"
      : cents < 100
        ? `${Math.round(cents)}¢`
        : `$${(cents / 100).toFixed(2)}`;

/** "8:41 pm" today, "Thu 8:41 pm" this week, from a D1 timestamp (UTC). */
export function whenWords(at: string | null, now = new Date()): string {
  if (!at) return "not yet";
  const d = new Date(`${at.replace(" ", "T")}${/Z$|[+-]\d\d:?\d\d$/.test(at) ? "" : "Z"}`);
  if (Number.isNaN(d.getTime())) return "not yet";
  const day = (x: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(x);
  const clock = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(d)
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
  if (day(d) === day(now)) return clock;
  const wd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    weekday: "short",
  }).format(d);
  return `${wd} ${clock}`;
}

function spark(daily: number[], days: string[]): string {
  const max = Math.max(1, ...daily);
  return `<span class="sx-spark" role="img" aria-label="Cuts a day, the last ${daily.length} days: ${daily.join(", ")}">${daily
    .map(
      (n, i) =>
        `<i style="height:${n ? Math.max(12, Math.round((n / max) * 100)) : 4}%" class="${n ? "" : "z"}" title="${esc(days[i] ?? "")}: ${n} cut${n === 1 ? "" : "s"}"></i>`,
    )
    .join("")}</span>`;
}

function metric(label: string, value: string, sub = ""): string {
  return `<div class="sx-m"><span class="sx-mv">${value}</span><span class="sx-mk">${esc(label)}</span>${sub ? `<span class="sx-ms">${esc(sub)}</span>` : ""}</div>`;
}

function barLine(s: ClipSource, bars: SourcesPage["bars"]): string {
  if (s.key === "hansard") return "Makes no clips of its own.";
  if (s.group === "commentary") return bars.commentary;
  return s.key === "house" ? bars.house : bars.outside;
}

/** A source's own limits: its daily reads (where it has a limit) and the
 *  posting score its cuts need, editable in place. */
function limits(s: ClipSource, a: SourcesPage): string {
  if (s.key === "hansard") return "";
  const own = a.settings[s.key] ?? {};
  const perDay = own.perDay ?? s.perDay;
  const bar = own.bar ?? a.defaultBar(s.key);
  const changed = own.perDay !== undefined || own.bar !== undefined;
  const words = `${s.perDay !== undefined ? `Reads up to ${perDay} a day` : "Reads every one"}; posts at ${bar} out of 10 and up${changed ? " (set here)" : ""}.`;
  return `<details class="sx-lim"><summary>${esc(words)} <span class="sx-edit">Change</span></summary><form method="post" action="/op/admin/clips/sources/limits" class="sx-lf"><input type="hidden" name="key" value="${esc(s.key)}">${
    s.perDay !== undefined
      ? `<label>${s.key === "committees" ? "Hearings planned a day" : "Read a day"}<input type="number" name="perDay" min="0" max="50" value="${perDay}" class="st-input"></label>`
      : ""
  }<label>Posting score, out of 10<input type="number" name="bar" min="1" max="10" value="${bar}" class="st-input"></label><button class="btn sm primary">Save</button>${changed ? '<button class="btn sm ghost" name="reset" value="1">Back to the defaults</button>' : ""}</form></details>`;
}

const many = (n: number, one: string) => `${n.toLocaleString("en-CA")} ${one}${n === 1 ? "" : "s"}`;

/** What a source gave this week, in a line. */
function weekLine(s: ClipSource, a: SourcesPage): string {
  if (s.key === "hansard")
    return a.report.hansard.items
      ? `${many(a.report.hansard.items, "answer")} added this week`
      : "Nothing new this week";
  const st = a.report.stats[s.key];
  if (st?.cuts) return `${many(st.cuts, "clip")} this week`;
  return st?.read ? `No clips from ${many(st.read, "recording")} this week` : "Nothing this week";
}

/** On, and the newest thing that happened to it was a failure. */
function failing(s: ClipSource, a: SourcesPage): boolean {
  const st = a.report.stats[s.key];
  return (
    !a.off.has(s.key) &&
    !!st?.lastFailure &&
    (!st.lastRead || st.lastFailure.at.replace("T", " ") > st.lastRead.replace("T", " "))
  );
}

function row(s: ClipSource, a: SourcesPage): string {
  const st: SourceStat | undefined = a.report.stats[s.key];
  const on = !a.off.has(s.key);
  const checking = a.checking.has(s.key);
  const r = a.report;
  const perDay = r.costDays && st ? st.cents / r.costDays : 0;
  const costCell = r.costDays
    ? metric(
        "a day",
        money(perDay),
        r.costDays < 7 ? `over ${r.costDays} day${r.costDays === 1 ? "" : "s"}` : "",
      )
    : metric("a day", "—", "counting from today");
  const hansard = s.key === "hansard";
  const nums = hansard
    ? `${metric("records read", String(r.hansard.sittings))}${metric("answers added", String(r.hansard.items))}${costCell}`
    : `${metric("found", String(st?.found ?? 0))}${metric("read", String(st?.read ?? 0))}${metric("set aside", String(st?.aside ?? 0))}${metric("cuts", String(st?.cuts ?? 0), st?.avgScore ? `average ${st.avgScore}, best ${st.best}` : "")}${metric("posted", String(st?.posted ?? 0), st?.xViews ? `${st.xViews.toLocaleString("en-CA")} views on X` : "")}${costCell}`;
  const last = hansard ? r.hansard.last : (st?.lastRead ?? null);
  const lastSeen = st?.lastSeen ?? null;
  const seen = [
    last ? `Last read ${esc(whenWords(last))}` : "Nothing read yet",
    !hansard && lastSeen ? `newest recording found ${esc(whenWords(lastSeen))}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  const fail = st?.lastFailure
    ? `<p class="sx-fail">Last failure, ${esc(whenWords(st.lastFailure.at))}: ${esc(st.lastFailure.title)}${st.lastFailure.note ? `: ${esc(st.lastFailure.note.slice(0, 160))}` : ""}</p>`
    : "";
  const dl = s.downloader
    ? `<div class="sx-dl"><p class="sx-dlh">Home downloader: ${st?.downloads.queued ?? 0} waiting, ${st?.downloads.done ?? 0} downloaded, ${st?.downloads.failed ?? 0} failed this week</p>${
        st?.recentDownloads.length
          ? `<ul>${st.recentDownloads
              .map(
                (d) =>
                  `<li><span class="sx-ds ${esc(d.status)}">${esc(d.status === "done" ? "downloaded" : d.status === "claimed" ? "downloading" : d.status === "queued" ? "waiting" : d.status)}</span> ${esc(d.title.slice(0, 90))} <span class="sx-dt">${esc(whenWords(d.at))}</span>${d.status === "failed" && d.error ? `<span class="sx-de">${esc(d.error.slice(0, 140))}</span>` : ""}</li>`,
              )
              .join("")}</ul>`
          : ""
      }</div>`
    : "";
  const key = `<input type="hidden" name="key" value="${esc(s.key)}">`;
  const check = `<form method="post" action="/op/admin/clips/sources/check">${key}<button class="btn sm"${checking ? " disabled" : ""}>${checking ? "Checking…" : "Check now"}</button></form>`;
  const toggle = `<form method="post" action="/op/admin/clips/sources/toggle" class="rw-sw">${key}<input type="hidden" name="on" value="${on ? "0" : "1"}"><button class="sx-sw${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="${esc(`${s.name}: ${on ? "on, switch off" : "off, switch on"}`)}"><i></i></button></form>`;
  const inside = `<div class="sx-in"><p class="sx-seen">${seen}</p>${on ? check : ""}</div>${fail}<div class="sx-nums">${nums}${hansard ? "" : `<div class="sx-m sx-sp">${spark(st?.daily ?? Array(r.days.length).fill(0), r.days)}<span class="sx-mk">cuts a day</span></div>`}</div>${limits(s, a)}<details class="sx-how"><summary>How it works</summary><p>${esc(s.how)}</p><p><b>Its bar:</b> ${esc(barLine(s, a.bars))}</p><p><b>Terms:</b> ${esc(s.terms)} <a href="${esc(s.href)}" rel="noopener">${esc(new URL(s.href).hostname.replace(/^www\./, ""))}</a></p></details>${dl}`;
  const bad = failing(s, a);
  return `<div class="rw-x${on ? "" : " is-off"}">${rowFold(
    {
      id: `src-${s.key}`,
      title: s.name,
      mark: sourceMark(s, 36),
      about: esc(
        !on
          ? "Off"
          : bad
            ? `The last one could not be read, ${whenWords(st?.lastFailure?.at ?? null)}`
            : weekLine(s, a),
      ),
      ...(bad ? { tone: "bad" as const } : {}),
    },
    inside,
  )}${toggle}</div>`;
}

export function renderSourcesAdmin(a: SourcesPage): string {
  const r = a.report;
  const on = CLIP_SOURCES.filter((s) => !a.off.has(s.key)).length;
  const sum = (f: (s: SourceStat) => number) =>
    Object.values(r.stats).reduce((t, s) => t + f(s), 0);
  const cuts = sum((s) => s.cuts);
  const hoursForm = `<div class="sx-hours"><div><p class="adm-k">Each check reads every source switched on. A source's own daily caps, not the number of checks, set what it can cost. The four weekday checks at 12:30, 4, 7:30 and 11:45 pm run either way.</p></div><form method="post" action="/op/admin/clips/sources/hours" class="sx-seg">${(
    [
      ["daytime", "Every half hour, every day", "7 am to 11 pm, weekends too"],
      ["afternoons", "Weekday afternoons", "every half hour, 1:30 to 8 pm"],
    ] as const
  )
    .map(
      ([v, t, d]) =>
        `<button name="hours" value="${v}" class="sx-opt${a.hours === v ? " on" : ""}" aria-pressed="${a.hours === v}"><b>${esc(t)}</b><span>${esc(d)}</span></button>`,
    )
    .join("")}</form></div>`;
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const costNote = r.costsSince
    ? `Costs are booked to each source from ${r.costsSince}; the work of no one source (the evening's joins, the week, posting) is in the total only.`
    : "Costs are booked to each source from now on; until a day has passed, only the total is known.";
  const name = (k: string) => CLIP_SOURCES.find((x) => x.key === k)?.name ?? k;
  const spec = (k: string) => CLIP_SOURCES.find((x) => x.key === k);
  const radar = `<div class="sx-radar"><p class="adm-k">The stories several sources are on, from the cuts made or planned in the last two days.</p>${
    a.radar.length
      ? `<ol class="sx-rl">${a.radar
          .map(
            (r) =>
              `<li><div class="sx-rs"><b>${esc(r.story)}</b><span class="adm-k">${r.sources.length} source${r.sources.length === 1 ? "" : "s"} · ${r.cuts} cut${r.cuts === 1 ? "" : "s"}${r.planned ? `, ${r.planned} planned` : ""}${r.best?.score ? ` · best ${r.best.score}` : ""}</span></div><div class="sx-rlogos">${r.sources
                .map((k) => {
                  const sp = spec(k);
                  return sp ? `<span title="${esc(sp.name)}">${sourceMark(sp, 26)}</span>` : "";
                })
                .join(
                  "",
                )}</div>${r.best ? `<a class="btn sm" href="/admin/clips/${esc(r.best.id)}">Best cut</a>` : ""}</li>`,
          )
          .join("")}</ol>`
      : '<p class="adm-q">No stories yet in the last two days.</p>'
  }</div>`;
  const ranking = a.ranking.length
    ? `<div class="sx-rank"><p class="adm-k">The last 30 days, best first by what got posted.</p><div class="sx-tw"><table class="sx-t"><thead><tr><th>Source</th><th>Read</th><th>Cuts</th><th>Posted</th><th>Average score</th><th>Views on X</th><th>Cost</th><th></th></tr></thead><tbody>${a.ranking
        .map(
          (x) =>
            `<tr><td><a href="#src-${esc(x.key)}" class="ulink">${esc(name(x.key))}</a></td><td>${x.read}</td><td>${x.cuts}</td><td>${x.posted}</td><td>${x.avgScore ?? "—"}</td><td>${x.xViews.toLocaleString("en-CA")}</td><td>${x.cents ? money(x.cents) : "—"}</td><td class="sx-adv">${esc(x.advice)}</td></tr>`,
        )
        .join("")}</tbody></table></div></div>`
    : "";
  // What is wrong comes first, and is listed there alone.
  const queued = sum((s) => s.downloads.queued);
  const pc =
    a.agent.seenAt && !a.agent.online && queued
      ? rowOf({
          href: "/admin/settings#set-fetcher",
          title: "Home downloader",
          mark: "Pc",
          tone: "bad",
          about: esc(`Last heard from ${a.agent.seen}. ${many(queued, "video")} waiting`),
        })
      : "";
  const broken = CLIP_SOURCES.filter((s) => failing(s, a));
  const look = rowGroup("Needs a look", [pc, ...broken.map((s) => row(s, a))].filter(Boolean));
  const groups = GROUPS.map((g) =>
    rowGroup(
      g.name,
      CLIP_SOURCES.filter((s) => s.group === g.id && !broken.includes(s)).map((s) => row(s, a)),
    ),
  ).join("");
  const more = rowGroup(
    "More",
    [
      rowFold(
        {
          id: "hours",
          title: "When it looks",
          about: a.hours === "daytime" ? "Every half hour, 7 am to 11 pm" : "Weekday afternoons",
        },
        hoursForm,
      ),
      rowFold(
        {
          id: "radar",
          title: "Stories several sources are on",
          about: a.radar.length
            ? `${many(a.radar.length, "story").replace("storys", "stories")} in two days`
            : "None in the last two days",
        },
        radar,
      ),
      ranking
        ? rowFold(
            {
              id: "ranking",
              title: "Which sources earn their place",
              about: "The last 30 days, by what got posted",
            },
            ranking,
          )
        : "",
    ].filter(Boolean),
    `${esc(costNote)} The numbers cover the last 7 days.`,
  );
  const week = `${on} of ${CLIP_SOURCES.length} on. This week: ${many(cuts, "clip")} from ${many(
    sum((s) => s.read),
    "recording",
  )}, ${sum((s) => s.posted)} posted, ${money(r.totalCents / 7)} a day. Tap a source for its numbers, its limits and what it costs.`;
  const body = `${adminHead("Clip sources", esc(week))}${clipsTabs("sources")}${note}${look}${groups}${more}<script>${OPEN_AT_HASH}</script>`;
  return shell({
    title: "Clip sources",
    description: "The sources the clipper watches.",
    path: "/admin/clips/sources",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("settings", body),
  });
}
