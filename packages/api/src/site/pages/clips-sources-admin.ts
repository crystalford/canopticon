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
  const status = on
    ? `<span class="sx-on"><i></i>On</span>`
    : `<span class="sx-on off"><i></i>Off</span>`;
  const seen = hansard
    ? `Last read ${esc(whenWords(last))}`
    : `Last read ${esc(whenWords(last))} · last new recording ${esc(whenWords(st?.lastSeen ?? null))}`;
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
  const actions = `<form method="post" action="/op/admin/clips/sources/check">${key}<button class="btn sm"${checking ? " disabled" : ""}>${checking ? "Checking…" : "Check now"}</button></form><form method="post" action="/op/admin/clips/sources/toggle">${key}<input type="hidden" name="on" value="${on ? "0" : "1"}"><button class="sx-sw${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="${esc(`${s.name}: ${on ? "on, switch off" : "off, switch on"}`)}"><i></i></button></form>`;
  return `<li class="sx-row${on ? "" : " is-off"}" id="src-${esc(s.key)}"><div class="sx-top">${sourceMark(s, 44)}<div class="sx-name"><h3>${esc(s.name)} ${status}</h3><p class="sx-seen">${seen}</p></div><div class="sx-act">${actions}</div></div><div class="sx-nums">${nums}${hansard ? "" : `<div class="sx-m sx-sp">${spark(st?.daily ?? Array(r.days.length).fill(0), r.days)}<span class="sx-mk">cuts a day</span></div>`}</div>${fail}${limits(s, a)}<details class="sx-how"><summary>How it works</summary><p>${esc(s.how)}</p><p><b>Its bar:</b> ${esc(barLine(s, a.bars))}</p><p><b>Terms:</b> ${esc(s.terms)} <a href="${esc(s.href)}" rel="noopener">${esc(new URL(s.href).hostname.replace(/^www\./, ""))}</a></p></details>${dl}</li>`;
}

export function renderSourcesAdmin(a: SourcesPage): string {
  const r = a.report;
  const on = CLIP_SOURCES.filter((s) => !a.off.has(s.key)).length;
  const sum = (f: (s: SourceStat) => number) =>
    Object.values(r.stats).reduce((t, s) => t + f(s), 0);
  const cuts = sum((s) => s.cuts);
  const scored = Object.values(r.stats).filter((s) => s.avgScore !== null);
  const avg = scored.length
    ? Math.round(
        (scored.reduce((t, s) => t + (s.avgScore ?? 0) * s.cuts, 0) /
          Math.max(
            1,
            sum((s) => (s.avgScore !== null ? s.cuts : 0)),
          )) *
          10,
      ) / 10
    : null;
  const tile = (k: string, v: string, sub: string) =>
    `<div class="hm-t"><span class="hm-tk">${esc(k)}</span><span class="hm-tv">${v}</span><span class="hm-ts">${esc(sub)}</span></div>`;
  const strip = `<div class="hm-strip">${[
    tile(
      "Sources on",
      `${on} of ${CLIP_SOURCES.length}`,
      a.hours === "daytime" ? "every half hour, 7 am to 11 pm" : "weekday afternoons",
    ),
    tile(
      "Recordings read",
      String(sum((s) => s.read)),
      `of ${sum((s) => s.found)} found, last 7 days`,
    ),
    tile("Cuts made", String(cuts), avg ? `average score ${avg}` : "last 7 days"),
    tile(
      "Posted",
      String(sum((s) => s.posted)),
      `${sum((s) => s.xViews).toLocaleString("en-CA")} views on X`,
    ),
    tile("Spent a day", money(r.totalCents / 7), "all clip work, last 7 days"),
    tile(
      "Home downloader",
      a.agent.online ? "Online" : a.agent.seenAt ? "Offline" : "Not set up",
      a.agent.seenAt ? `asked for work ${a.agent.seen}` : "Settings → Home downloader",
    ),
  ].join("")}</div>`;
  const hoursForm = `<section class="adm-card sx-hours"><div><h2>When it looks</h2><p class="adm-k">Each check reads every source switched on. A source's own daily caps, not the number of checks, set what it can cost. The four weekday checks at 12:30, 4, 7:30 and 11:45 pm run either way.</p></div><form method="post" action="/op/admin/clips/sources/hours" class="sx-seg">${(
    [
      ["daytime", "Every half hour, every day", "7 am to 11 pm, weekends too"],
      ["afternoons", "Weekday afternoons", "every half hour, 1:30 to 8 pm"],
    ] as const
  )
    .map(
      ([v, t, d]) =>
        `<button name="hours" value="${v}" class="sx-opt${a.hours === v ? " on" : ""}" aria-pressed="${a.hours === v}"><b>${esc(t)}</b><span>${esc(d)}</span></button>`,
    )
    .join("")}</form></section>`;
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
  const radar = `<section class="adm-card sx-radar"><h2>Story radar</h2><p class="adm-k">The stories several sources are on, from the cuts made or planned in the last two days.</p>${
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
  }</section>`;
  const ranking = a.ranking.length
    ? `<section class="adm-card sx-rank"><h2>Which sources earn their place</h2><p class="adm-k">The last 30 days, best first by what got posted.</p><div class="sx-tw"><table class="sx-t"><thead><tr><th>Source</th><th>Read</th><th>Cuts</th><th>Posted</th><th>Average score</th><th>Views on X</th><th>Cost</th><th></th></tr></thead><tbody>${a.ranking
        .map(
          (x) =>
            `<tr><td><a href="#src-${esc(x.key)}" class="ulink">${esc(name(x.key))}</a></td><td>${x.read}</td><td>${x.cuts}</td><td>${x.posted}</td><td>${x.avgScore ?? "—"}</td><td>${x.xViews.toLocaleString("en-CA")}</td><td>${x.cents ? money(x.cents) : "—"}</td><td class="sx-adv">${esc(x.advice)}</td></tr>`,
        )
        .join("")}</tbody></table></div></section>`
    : "";
  const groups = GROUPS.map(
    (g) =>
      `<section class="sx-group"><h2 class="sec-h">${esc(g.name)}</h2><ul class="sx-list">${CLIP_SOURCES.filter(
        (s) => s.group === g.id,
      )
        .map((s) => row(s, a))
        .join("")}</ul></section>`,
  ).join("");
  const body = `${adminHead(
    "Clip sources",
    "Every source the clipper watches: switch one off and it is no longer looked at (what it already found stays); Check now looks at one straight away, in the background.",
  )}${clipsTabs("sources")}${note}${strip}${radar}${hoursForm}<p class="adm-k sx-cost">${esc(costNote)} The numbers cover the last 7 days.</p>${groups}${ranking}`;
  return shell({
    title: "Sources",
    description: "The sources the clipper watches.",
    path: "/admin/clips/sources",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("settings", body),
  });
}
