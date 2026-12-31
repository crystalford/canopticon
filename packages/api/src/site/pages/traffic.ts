// Admin's Traffic page (2026-12-17): who reads canopticon.com, from Google
// Analytics (site/traffic.ts). Visitors and page views against the period
// before, visitors a day, where they came from, the pages they read and
// their countries.

import { esc, shell } from "../layout";
import { OUR_SITEMAPS, type ScReport, type ScRow, type ScTotals } from "../search-console";
import { type TrafficReport, change } from "../traffic";
import { adminFrame, adminHead } from "./admin-frame";
import { publishedBack } from "./clips-tabs";

export interface TrafficPage {
  /** Connected and a property chosen: the report, or why it failed. */
  report: TrafficReport | { ok: false; reason: string } | null;
  connected: boolean;
  days: number;
  /** Search Console (2026-12-17): the report, why it failed, or null when
   *  Google is not connected. */
  search?: ScReport | { ok: false; reason: string; needs?: "reconnect" | "site" } | null;
  flash: { error?: string | undefined; done?: string | undefined };
}

export const PERIODS = [7, 28, 90] as const;

const n = (v: number) => Math.round(v).toLocaleString("en-CA");
const mmss = (s: number) =>
  s >= 60
    ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, "0")} s`
    : `${Math.round(s)} s`;

function delta(now: number, before: number): string {
  const c = change(now, before);
  if (c === null) return "nothing to compare yet";
  const word = c > 0 ? `up ${c}%` : c < 0 ? `down ${-c}%` : "no change";
  return `${word} on the period before`;
}

/** Visitors a day as bars, with each day's numbers on hover. Pure. */
export function dailyBars(daily: TrafficReport["daily"], h = 140): string {
  if (!daily.length) return "";
  const w = 720;
  const top = Math.max(1, ...daily.map((d) => d.users));
  const gap = daily.length > 40 ? 1 : 2;
  const bw = (w - gap * (daily.length - 1)) / daily.length;
  const label = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  const bars = daily
    .map((d, i) => {
      const bh = d.users ? Math.max(2, (d.users / top) * (h - 6)) : 0;
      const x = i * (bw + gap);
      const r = Math.min(4, bw / 2);
      return `<g class="tr-bar"><rect x="${x.toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${h}" fill="transparent"/>${bh ? `<path d="M${x.toFixed(1)},${h} V${(h - bh + r).toFixed(1)} q0,-${r} ${r},-${r} H${(x + bw - r).toFixed(1)} q${r},0 ${r},${r} V${h} Z" fill="var(--cobalt)"/>` : ""}<title>${esc(label(d.date))}: ${n(d.users)} visitors, ${n(d.views)} page views</title></g>`;
    })
    .join("");
  const first = daily[0];
  const last = daily[daily.length - 1];
  return `<figure class="tr-chart"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Visitors a day, ${esc(first ? label(first.date) : "")} to ${esc(last ? label(last.date) : "")}; most in a day ${n(top)}">${bars}</svg><figcaption><span>${esc(first ? label(first.date) : "")}</span><span>Most in a day: ${n(top)}</span><span>${esc(last ? label(last.date) : "")}</span></figcaption></figure>`;
}

/** A list with a bar behind each count, for channels, sources and countries. */
function barList(rows: Array<{ name: string; value: number; sub?: string }>): string {
  if (!rows.length) return '<p class="adm-q">Nothing yet.</p>';
  const top = Math.max(1, ...rows.map((r) => r.value));
  return `<ol class="tr-bl">${rows
    .map(
      (r) =>
        `<li><span class="tr-bn">${esc(r.name)}</span><span class="tr-bv">${n(r.value)}${r.sub ? ` <small>${esc(r.sub)}</small>` : ""}</span><span class="tr-bt" aria-hidden="true"><span style="width:${((r.value / top) * 100).toFixed(1)}%"></span></span></li>`,
    )
    .join("")}</ol>`;
}

const pct = (v: number) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;
const pos = (v: number) => (v ? v.toFixed(1) : "–");
const day = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-CA", {
        timeZone: "America/Toronto",
        month: "short",
        day: "numeric",
      })
    : "never";

function scTable(rows: ScRow[], first: string, link: boolean): string {
  if (!rows.length) return '<p class="adm-q">Nothing yet.</p>';
  return `<div class="sx-tw"><table class="sx-t tr-t"><thead><tr><th>${esc(first)}</th><th>Clicks</th><th>Shown</th><th>Click rate</th><th>Position</th></tr></thead><tbody>${rows
    .map(
      (r) =>
        `<tr><td class="tr-pg">${link ? `<a href="${esc(r.key)}" class="ulink">${esc(r.key)}</a>` : esc(r.key)}</td><td>${n(r.clicks)}</td><td>${n(r.impressions)}</td><td>${pct(r.ctr)}</td><td>${pos(r.position)}</td></tr>`,
    )
    .join("")}</tbody></table></div>`;
}

const surface = (name: string, t: ScTotals, note: string) =>
  `<li><strong>${esc(name)}</strong><span>${n(t.clicks)} clicks, shown ${n(t.impressions)} times</span><small>${esc(note)}</small></li>`;

/** The Search Console part of the page. Pure. */
export function searchSection(s: TrafficPage["search"]): string {
  const head =
    '<h2>From Google Search</h2><p class="adm-k">What people searched on Google before they came, from Search Console. Google takes two or three days to settle the latest numbers.</p>';
  if (!s)
    return `<section class="adm-card" id="search">${head}<p class="adm-q">Connect Google on Settings first.</p></section>`;
  if (!s.ok) {
    const act =
      s.needs === "reconnect"
        ? '<p><a href="/admin/settings#traffic" class="btn primary">Add Search Console on Settings</a></p>'
        : s.needs === "site"
          ? '<div class="sh-btns"><form method="post" action="/op/admin/sc/look"><button type="submit" class="btn sm primary">Look again</button></form><a href="/admin/settings#traffic" class="btn sm ghost">Settings</a></div>'
          : "";
    return `<section class="adm-card" id="search">${head}<p class="adm-q">${esc(s.reason)}</p>${act}</section>`;
  }
  const t = s.totals;
  const b = s.before;
  const tile = (k: string, v: string, sub: string) =>
    `<div class="hm-t"><span class="hm-tk">${esc(k)}</span><span class="hm-tv">${esc(v)}</span><span class="hm-ts">${esc(sub)}</span></div>`;
  const posSub = b.position
    ? t.position && t.position < b.position
      ? `higher than ${pos(b.position)} the period before`
      : t.position > b.position
        ? `lower than ${pos(b.position)} the period before`
        : "the same as the period before"
    : "average place in the results";
  const strip = `<div class="hm-strip">${[
    tile("Clicks from Google", n(t.clicks), delta(t.clicks, b.clicks)),
    tile("Shown in results", n(t.impressions), delta(t.impressions, b.impressions)),
    tile("Click rate", pct(t.ctr), "of the times it was shown"),
    tile("Average position", pos(t.position), posSub),
  ].join("")}</div>`;
  const elsewhere = `<ul class="tr-sf">${surface("Videos tab", s.video, "clips found in Google's video search")}${surface("Discover", s.discover, "the feed on Google's app and Android home screen")}${surface("Google News", s.news, "the News tab and news.google.com")}</ul>`;
  const known = new Map(s.sitemaps.map((m) => [m.path.replace(/^https?:\/\/[^/]+\//, ""), m]));
  const maps = `<ol class="tr-sm">${OUR_SITEMAPS.map((name) => {
    const m = known.get(name);
    const state = m
      ? `${m.pending ? "waiting for Google to read it" : `read ${day(m.lastDownloaded)}`}; ${n(m.submitted)} addresses${m.indexed !== null ? `, ${n(m.indexed)} indexed` : ""}${m.errors ? `; ${n(m.errors)} errors` : ""}${m.warnings ? `; ${n(m.warnings)} warnings` : ""}`
      : "not sent to Google yet";
    return `<li><span class="tr-smn"><strong>${esc(name)}</strong><small>${esc(state)}</small></span><form method="post" action="/op/admin/sc/sitemap"><input type="hidden" name="name" value="${esc(name)}"><button type="submit" class="btn sm${m ? " ghost" : " primary"}">${m ? "Send again" : "Send to Google"}</button></form></li>`;
  }).join("")}</ol>`;
  const inspect = `<form method="post" action="/op/admin/sc/inspect" class="cl-keyform tr-in"><input type="text" name="url" placeholder="/articles/… or a full canopticon.com address" aria-label="Page to check" autocomplete="off"><button type="submit" class="btn">Check on Google</button></form>`;
  return `<section class="adm-card" id="search">${head}${strip}${elsewhere}</section>
<div class="tr-two"><section class="adm-card"><h2>What they searched</h2>${scTable(s.queries, "Search", false)}</section><section class="adm-card"><h2>Pages Google sent them to</h2>${scTable(s.pages, "Page", true)}</section></div>
<section class="adm-card"><h2>Clips in Google's video search</h2><p class="adm-k">Pages shown in the Videos tab. The video sitemap is how Google finds the clips.</p>${scTable(s.videoPages, "Page", true)}</section>
<div class="tr-two"><section class="adm-card"><h2>Sitemaps</h2><p class="adm-k">The lists of pages the site gives Google.</p>${maps}</section><section class="adm-card"><h2>Is a page on Google?</h2><p class="adm-k">Asks Google what it knows about one page: whether it is indexed, when it was last crawled, and which address it treats as the main one.</p>${inspect}</section></div>
<p class="adm-k">Search Console: ${esc(s.site)}, ${esc(s.start)} to ${esc(s.end)}.</p>`;
}

export function renderTraffic(a: TrafficPage): string {
  const flash = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const periods = `<nav class="tr-per" aria-label="Period">${PERIODS.map(
    (d) =>
      `<a href="/admin/traffic?days=${d}" class="btn sm${d === a.days ? " primary" : " ghost"}"${d === a.days ? ' aria-current="page"' : ""}>${d} days</a>`,
  ).join("")}</nav>`;
  const head = `${publishedBack()}${adminHead(
    "Visitors",
    "Who reads canopticon.com, from Google Analytics. Your own visits while signed in are not counted.",
    a.report?.ok ? periods : "",
  )}`;
  let body: string;
  if (!a.connected || !a.report) {
    body = `<section class="adm-card"><h2>Connect Google Analytics</h2><p class="adm-k">The site already sends visits to Google Analytics. To read them here, connect it once on Settings with the Google account that owns the Analytics property.</p><p><a href="/admin/settings#traffic" class="btn primary">Open Settings</a></p></section>`;
  } else if (!a.report.ok) {
    body = `<section class="adm-card"><h2>Google Analytics did not answer</h2><p class="adm-q">${esc(a.report.reason)}</p><p><a href="/admin/settings#traffic" class="btn sm">Open Settings</a></p></section>`;
  } else {
    const r = a.report;
    const t = r.totals;
    const b = r.before;
    const tile = (k: string, v: string, sub: string) =>
      `<div class="hm-t"><span class="hm-tk">${esc(k)}</span><span class="hm-tv">${esc(v)}</span><span class="hm-ts">${esc(sub)}</span></div>`;
    const strip = `<div class="hm-strip">${[
      tile("Right now", r.now === null ? "?" : n(r.now), "visitors in the last 30 minutes"),
      tile("Visitors", n(t.users), delta(t.users, b.users)),
      tile("Page views", n(t.views), delta(t.views, b.views)),
      tile(
        "New visitors",
        n(t.newUsers),
        `${t.users ? Math.round((t.newUsers / t.users) * 100) : 0}% of visitors`,
      ),
      tile("Time on the site", mmss(t.engagedPerUser), "engaged, per visitor"),
    ].join("")}</div>`;
    const chart = `<section class="adm-card"><h2>Visitors a day</h2>${dailyBars(r.daily)}</section>`;
    const channels = `<section class="adm-card"><h2>Where they came from</h2><p class="adm-k">Visits by the kind of place they came from.</p>${barList(
      r.channels.map((c) => ({ name: c.name, value: c.sessions, sub: "visits" })),
    )}</section>`;
    const sources = `<section class="adm-card"><h2>Sites that sent them</h2><p class="adm-k">Visits by the site or app they came from.</p>${barList(
      r.sources.map((s) => ({ name: s.name, value: s.sessions, sub: "visits" })),
    )}</section>`;
    const pages = `<section class="adm-card"><h2>What they read</h2><div class="sx-tw"><table class="sx-t tr-t"><thead><tr><th>Page</th><th>Views</th><th>Visitors</th></tr></thead><tbody>${
      r.pages.length
        ? r.pages
            .map(
              (p) =>
                `<tr><td class="tr-pg"><a href="${esc(p.path)}" class="ulink">${esc(p.title || p.path)}</a><small>${esc(p.path)}</small></td><td>${n(p.views)}</td><td>${n(p.users)}</td></tr>`,
            )
            .join("")
        : '<tr><td colspan="3">No page views yet.</td></tr>'
    }</tbody></table></div></section>`;
    const countries = `<section class="adm-card"><h2>Countries</h2>${barList(
      r.countries.map((c) => ({ name: c.name, value: c.users, sub: "visitors" })),
    )}</section>`;
    const when = new Date(r.at).toLocaleString("en-CA", {
      timeZone: "America/Toronto",
      hour: "numeric",
      minute: "2-digit",
    });
    body = `${strip}${chart}<div class="tr-two">${channels}${sources}</div>${pages}${countries}${a.search !== undefined ? searchSection(a.search) : ""}<p class="adm-k">Read from ${esc(r.propertyName)} at ${esc(when)} (Ottawa time); kept five minutes. Google Analytics can take a day to settle the latest numbers.</p>`;
  }
  return shell({
    title: "Traffic",
    description: "Admin: site traffic from Google Analytics.",
    path: "/admin/traffic",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("published", `${head}${flash}${body}`),
  });
}
