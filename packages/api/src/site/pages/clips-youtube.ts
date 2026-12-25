// Admin's YouTube page (2026-12-15): what YouTube tells the clipper. How long
// people watched each upload (YouTube Analytics), what is breaking out on
// the Canadian politics and news channels it watches, and what viewers ask
// under the videos. The editor, the story desk and the commentary notes are
// given all three; this page is where the author sees them and edits the
// list of channels.

import { type NetSummary, netName } from "../../clips/buffer-stats";
import { DEMAND_MAX_PTS, type StoryDemand, demandPoints } from "../../clips/demand";
import type { Rule } from "../../clips/review";
import { type Trend, trendPoints } from "../../clips/trends";
import type {
  BreakoutRow,
  RadarChannel,
  RetentionRow,
  ViewerComment,
} from "../../clips/yt-insights";
import { keptAt } from "../../clips/yt-insights";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";

export interface YouTubePage {
  connected: boolean;
  analytics: boolean | null;
  retention: Array<RetentionRow & { id: string }>;
  breakouts: Array<BreakoutRow & { video_id: string }>;
  channels: RadarChannel[];
  comments: Array<ViewerComment & { story: string | null; clip_id: string | null }>;
  lastRead: string | null;
  reading: boolean;
  /** The week through Buffer, by network (2026-12-16, buffer-stats.ts). */
  networks?: NetSummary[];
  /** What people are watching, by story (2026-12-18, demand.ts). */
  demand?: StoryDemand[];
  /** What Canadians are searching on Google (2026-12-18, trends.ts): the
   *  newest read, when it ran and whether it is approved. */
  searches?:
    | { trends: Trend[]; at: string | null; error: string | null; granted: boolean }
    | undefined;
  /** The new ranking against the old rules (2026-12-18, shadow.ts). */
  shadow?: { lines: string[]; recorded: number } | undefined;
  /** Quote titles against summary titles (2026-12-17, title-test.ts). */
  titles?: string | undefined;
  /** The weekly review (2026-12-16, review.ts): its rules and last summary. */
  review?: {
    rules: Array<Rule & { retire_suggested?: number }>;
    last: { week: string; summary: string; clips: number; cents: number } | null;
    running: boolean;
  };
  flash: { error?: string | undefined; done?: string | undefined };
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/** The drop-off curve as a small line, the share still watching across the
 *  clip. A Short watched again can go above 100%; the line is scaled to
 *  whichever is higher. Pure. */
export function curveSvg(curve: number[], w = 120, h = 32): string {
  if (curve.length < 2) return "";
  const top = Math.max(1, ...curve);
  const pts = [1, ...curve].map((v, i, a) => {
    const x = (i / (a.length - 1)) * (w - 2) + 1;
    const y = h - 1 - (Math.min(v, top) / top) * (h - 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return `<svg class="yt-curve" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts.join(" ")}" fill="none" stroke="var(--cobalt)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function retentionItem(r: RetentionRow & { id: string }): string {
  let curve: number[] = [];
  try {
    curve = r.yt_curve ? (JSON.parse(r.yt_curve) as number[]) : [];
  } catch {}
  const len =
    r.clip_end !== null && r.clip_start !== null ? Math.max(0, r.clip_end - r.clip_start) : 0;
  const k = keptAt(curve, 3, len);
  return `<li class="yt-ri"><a href="/admin/clips/${esc(r.id)}" class="yt-rh">${esc(r.headline ?? "Untitled clip")}</a><span class="yt-rm"><b>${Math.round(r.yt_avg_pct)}%</b> watched${k !== null ? ` · ${Math.round(k * 100)}% still there at 3 s` : ""} · ${len ? mmss(len) : "?"} · ${(r.yt_views ?? 0).toLocaleString("en-CA")} views</span>${r.opening ? `<span class="yt-ro">Opens: “${esc(r.opening.slice(0, 110))}”</span>` : ""}${curveSvg(curve)}</li>`;
}

const age = (iso: string, now: Date) => {
  const h = Math.max(0, (now.getTime() - Date.parse(iso)) / 3600_000);
  return h < 24 ? `${Math.round(h)} h old` : `${Math.round(h / 24)} d old`;
};

/** The stories the outlets are on, with the views an hour their videos draw
 *  on YouTube in Canada: what orders every line. Pure. */
export function demandSection(stories: StoryDemand[]): string {
  const top = stories[0]?.vph ?? 0;
  const rows = stories
    .map((s) => {
      const lead = s.top[0];
      return `<tr><td><b>${esc(s.title)}</b>${lead ? `<br><span class="adm-k">Fastest: ${esc(lead.title)}, ${esc(lead.channel)}, ${lead.vph.toLocaleString("en-CA")} an hour</span>` : ""}</td><td>${s.vph.toLocaleString("en-CA")}</td><td>${s.videos}</td><td>+${demandPoints(s.vph, top)}</td></tr>`;
    })
    .join("");
  return `<section class="adm-card yt-card" id="demand"><h2>What people are watching now, by story</h2><p class="adm-k">For each story the outlets are on, the views an hour that videos about it are drawing on YouTube in Canada over the last two days, measured every few hours. The new ranking being tested would add these points to a clip on the story (the most watched story ${DEMAND_MAX_PTS}, a point less each time the views halve). For now they change nothing: the lines go by the editor's score and the timing points, and the comparison above shows which order does better.</p>${
    stories.length
      ? `<div class="sx-tw"><table class="sx-t yt-t"><thead><tr><th>Story</th><th>Views an hour</th><th>Videos</th><th>Points</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : '<p class="adm-q">Nothing measured in the last twelve hours. It measures at the next full check.</p>'
  }</section>`;
}

/** The new ranking against the old rules (shadow.ts). Pure. */
export function shadowSection(s: YouTubePage["shadow"]): string {
  if (!s) return "";
  return `<section class="adm-card yt-card" id="shadow"><h2>Old rules against the new ranking</h2><p class="adm-k">Clips are chosen and posted by the rules of 16 December: the editor's score plus the timing points. The new ranking (what people are watching on YouTube and searching on Google) runs beside them and changes nothing. Each cut records the points the new ranking would have given it, and once a post is a day old the two orders are compared: when they would have put two clips in a different order, which one drew more views. If the new ranking wins clearly over a week or two, it can be switched on piece by piece.</p>${s.lines.map((l) => `<p>${esc(l)}</p>`).join("")}<p class="adm-k">${s.recorded} cuts recorded so far.</p></section>`;
}

/** Google Trends' top and rising searches for Canada. Pure. */
export function searchSection(s: YouTubePage["searches"]): string {
  if (!s) return "";
  const head =
    '<section class="adm-card yt-card" id="searches"><h2>What Canadians are searching on Google</h2><p class="adm-k">Google Trends\' top 25 and rising 25 searches in Canada for the newest day Google has published, read twice a day. The new ranking being tested would give a clip whose headline or story carries every telling word of one points by its rank (top five 3, to twelfth 2, else 1), the larger of these and its story\'s YouTube points. For now they change nothing. Most are sport, shows and weather.</p>';
  if (!s.granted)
    return `${head}<p class="adm-q">Not connected yet: Settings → Site traffic → Google Trends has the two steps.</p></section>`;
  if (!s.trends.length)
    return `${head}<p class="adm-q">${s.error ? `The last read failed: ${esc(s.error)}` : "Nothing read yet. It reads at the next full check."}</p><form method="post" action="/op/admin/trends/read?back=youtube"><button type="submit" class="btn sm primary">Read now</button></form></section>`;
  const list = (kind: Trend["kind"]) =>
    s.trends
      .filter((t) => t.kind === kind)
      .map(
        (t) =>
          `<li><span class="yt-tr">${t.rank}</span> ${esc(t.term)}${t.gain ? ` <span class="adm-k">+${t.gain.toLocaleString("en-CA")}%</span>` : ""} <span class="adm-k">+${trendPoints(t.rank)}</span></li>`,
      )
      .join("");
  const day = s.trends[0]?.day;
  return `${head}<p class="adm-k">${day ? `Google's day: ${esc(day)}.` : ""}${s.at ? ` Read ${esc(s.at)}.` : ""}${s.error ? ` The last try failed: ${esc(s.error)}` : ""}</p><div class="yt-two"><div><h3>Top</h3><ol class="yt-tl">${list("top")}</ol></div><div><h3>Rising</h3><ol class="yt-tl">${list("rising")}</ol></div></div><form method="post" action="/op/admin/trends/read?back=youtube"><button type="submit" class="btn sm">Read now</button></form></section>`;
}

export function renderYouTubePage(a: YouTubePage, now = new Date()): string {
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const found = a.channels.filter((c) => !c.missing);
  const tile = (k: string, v: string, sub: string, warn = false) =>
    `<div class="hm-t${warn ? " warn" : ""}"><span class="hm-tk">${esc(k)}</span><span class="hm-tv">${esc(v)}</span><span class="hm-ts">${esc(sub)}</span></div>`;
  const strip = `<div class="hm-strip">${[
    tile(
      "Watch time",
      a.analytics === true ? "On" : "Off",
      a.analytics === true ? `${a.retention.length} clips read` : "Settings → Reconnect YouTube",
      a.analytics !== true,
    ),
    tile("Channels watched", String(found.length), `${a.channels.length - found.length} not found`),
    tile("Breaking out", String(a.breakouts.length), "3× their usual, last 7 days"),
    tile("Viewer comments", String(a.comments.length), "kept, last 7 days"),
  ].join("")}</div>`;
  const readBtn = a.connected
    ? `<form method="post" action="/op/admin/clips/youtube/insights"><button type="submit" class="btn sm"${a.reading ? " disabled" : ""}>${a.reading ? "Reading…" : "Read now"}</button></form>`
    : "";
  const last = `<p class="adm-k yt-last">${a.lastRead ? `Last read ${esc(a.lastRead)} (Ottawa time). ` : ""}It reads again with the full check, at most every six hours.</p>`;

  const sorted = [...a.retention].sort((x, y) => y.yt_avg_pct - x.yt_avg_pct);
  const best = sorted.slice(0, 6);
  const worst = sorted.length > 6 ? sorted.slice(-Math.min(6, sorted.length - 6)).reverse() : [];
  const retention = `<section class="adm-card yt-card"><h2>How your clips held viewers</h2><p class="adm-k">The average share of each clip watched, from YouTube Analytics, and how many were still there three seconds in. The editor is shown both ends of this list with each clip's first words, so it opens cuts the way the clips that held people did.</p>${
    a.analytics !== true
      ? `<p class="adm-q">The site can't read watch time yet. On <a href="/admin/settings#shorts" class="ulink">Settings</a>, open Watch time under YouTube: switch on the YouTube Analytics API in your Google project, then Reconnect YouTube.</p>`
      : sorted.length
        ? `<div class="yt-cols"><div><h3>Held best</h3><ol class="yt-rl">${best.map(retentionItem).join("")}</ol></div>${worst.length ? `<div><h3>Lost fastest</h3><ol class="yt-rl">${worst.map(retentionItem).join("")}</ol></div>` : ""}</div>`
        : '<p class="adm-q">No watch time yet. YouTube reports it a day or two after upload.</p>'
  }</section>`;

  // The week on the other networks, read back through Buffer (2026-12-16).
  const nets = a.networks ?? [];
  const networks = `<section class="adm-card yt-card"><h2>The week on TikTok, Threads and the rest</h2><p class="adm-k">Views, likes and watch time for every clip Buffer posted in the last seven days, read back from Buffer each check (Buffer collects them once a day, so a new post shows 0 at first). The editor is shown TikTok's most and least watched beside YouTube's.</p>${
    nets.length
      ? `<div class="sx-tw"><table class="sx-t yt-t"><thead><tr><th>Network</th><th>Posts</th><th>Views</th><th>Typical post</th><th>Watched</th><th>Typical by score</th><th>Best</th></tr></thead><tbody>${nets
          .map(
            (n) =>
              `<tr><td><b>${esc(netName(n.net))}</b></td><td>${n.posts}</td><td>${n.views.toLocaleString("en-CA")}</td><td>${n.median.toLocaleString("en-CA")}</td><td>${n.avg_s != null ? `${n.avg_s} s` : ""}</td><td>${n.byScore.map((b) => `${esc(b.score)}: ${b.median.toLocaleString("en-CA")}`).join(", ")}</td><td>${n.best ? `<a href="/admin/clips/${esc(n.best.id)}" class="ulink">${esc((n.best.headline ?? "Untitled").slice(0, 70))}</a> (${n.best.views.toLocaleString("en-CA")})` : ""}</td></tr>`,
          )
          .join("")}</tbody></table></div>`
      : '<p class="adm-q">No numbers from Buffer yet. They are read with the next full check.</p>'
  }</section>`;

  // The weekly review (2026-12-16): proposed rules wait for the author.
  const rv = a.review;
  const ruleForm = (id: string, act: string, label: string, primary = false) =>
    `<form method="post" action="/op/admin/clips/rules" class="yt-rf"><input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="act" value="${act}"><button type="submit" class="btn sm${primary ? " primary" : " ghost"}">${label}</button></form>`;
  const ruleItem = (r: Rule & { retire_suggested?: number }) =>
    `<li class="yt-rule"><p class="yt-rule-t"><b>${esc(r.rule)}</b></p>${r.why ? `<p class="adm-k">${esc(r.why)}</p>` : ""}${r.evidence ? `<p class="adm-k">The numbers: ${esc(r.evidence)}</p>` : ""}${r.status === "on" && r.retire_suggested ? '<p class="adm-q">The latest review found this week\'s numbers go against it.</p>' : ""}<div class="yt-rb">${
      r.status === "proposed"
        ? ruleForm(r.id, "on", "Approve", true) + ruleForm(r.id, "dismiss", "Dismiss")
        : r.status === "on"
          ? ruleForm(r.id, "off", "Turn off")
          : ruleForm(r.id, "on", "Turn on again")
    }</div></li>`;
  const proposed = (rv?.rules ?? []).filter((r) => r.status === "proposed");
  const onRules = (rv?.rules ?? []).filter((r) => r.status === "on");
  const offRules = (rv?.rules ?? []).filter((r) => r.status === "off");
  const review = rv
    ? `<section class="adm-card yt-card" id="review"><h2>Weekly review</h2><p class="adm-k">Every Monday from 9 am, Claude reads how the last week's clips did on YouTube and TikTok (views, how long people stayed, the first words, length, headline, post and score) and proposes changes to how the editor cuts, titles and scores. Nothing changes until you approve a rule; approved rules go to the editor with every plan.</p>${
        rv.last
          ? `<p><b>Week of ${esc(rv.last.week)}</b>, ${rv.last.clips} clips read: ${esc(rv.last.summary)}</p>`
          : '<p class="adm-q">No review yet. The first runs on Monday, or press Run the review now.</p>'
      }${proposed.length ? `<h3>Waiting for you</h3><ul class="yt-rules">${proposed.map(ruleItem).join("")}</ul>` : ""}${onRules.length ? `<h3>In effect</h3><ul class="yt-rules">${onRules.map(ruleItem).join("")}</ul>` : ""}${offRules.length ? `<details><summary>Turned off (${offRules.length})</summary><ul class="yt-rules">${offRules.map(ruleItem).join("")}</ul></details>` : ""}<form method="post" action="/op/admin/clips/review"><button type="submit" class="btn sm"${rv.running ? " disabled" : ""}>${rv.running ? "Reviewing…" : "Run the review now"}</button></form></section>`
    : "";

  const boRows = a.breakouts
    .map(
      (b) =>
        `<tr><td><span class="yt-x">${esc(String(b.ratio ?? "?"))}×</span></td><td><a href="https://www.youtube.com/watch?v=${esc(b.video_id)}" class="ulink" rel="noopener" target="_blank">${esc(b.title)}</a></td><td>${esc(b.channel_title ?? "")}</td><td>${b.form === "short" ? "Short" : "Video"}${b.seconds ? ` ${mmss(b.seconds)}` : ""}</td><td>${b.views.toLocaleString("en-CA")}</td><td>${esc(age(b.published_at, now))}</td></tr>`,
    )
    .join("");
  const chanList = a.channels
    .map(
      (c) =>
        `<li class="yt-ch${c.missing ? " miss" : ""}"><span><b>${esc(c.title ?? c.q)}</b>${c.handle ? ` <span class="adm-k">${esc(c.handle)}</span>` : ""}${c.missing ? ' <span class="adm-k">YouTube found no such channel</span>' : c.id ? "" : ' <span class="adm-k">looked up at the next read</span>'}</span><form method="post" action="/op/admin/clips/youtube/radar"><input type="hidden" name="remove" value="${esc(c.q)}"><button type="submit" class="btn sm ghost">Remove</button></form></li>`,
    )
    .join("");
  const radar = `<section class="adm-card yt-card"><h2>Breaking out on other channels</h2><p class="adm-k">Videos from the last week getting three times or more their channel's usual views for a Short or a video. The editor is shown the top ten, as what people are watching now.</p>${
    a.breakouts.length
      ? `<div class="sx-tw"><table class="sx-t yt-t"><thead><tr><th>Usual</th><th>Video</th><th>Channel</th><th>Form</th><th>Views</th><th>Age</th></tr></thead><tbody>${boRows}</tbody></table></div>`
      : `<p class="adm-q">${a.connected ? "Nothing breaking out yet, or not read yet. Press Read now." : "Connect YouTube on Settings first."}</p>`
  }<details class="yt-chs"><summary>Channels watched (${a.channels.length})</summary><ul class="yt-chl">${chanList}</ul><form method="post" action="/op/admin/clips/youtube/radar" class="yt-add"><label for="yt-add">Add channels: a @handle, a channel address, or a name (a name costs a search, so a handle is better). One a line.</label><textarea id="yt-add" name="add" rows="3" placeholder="@CBCNews"></textarea><button type="submit" class="btn sm primary">Add</button></form></details></section>`;

  const groups = new Map<string, typeof a.comments>();
  for (const c of a.comments) {
    const k = c.own ? (c.story ?? "Your clips") : `Under “${(c.video_title ?? "").slice(0, 90)}”`;
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  const comments = `<section class="adm-card yt-card"><h2>What viewers ask and say</h2><p class="adm-k">The top comments under your uploads and under breakout videos on the day's big stories, questions first. Names are not kept. Stories to write and the commentary notes get the ones on their story, as what people ask, never as facts.</p>${
    groups.size
      ? `<div class="yt-cg">${[...groups]
          .slice(0, 10)
          .map(
            ([k, cs]) =>
              `<div class="yt-cgi"><h3>${esc(k)}</h3><ul class="yt-cl">${cs
                .slice(0, 5)
                .map(
                  (c) =>
                    `<li${c.question ? ' class="q"' : ""}><p>${esc(c.text.length > 320 ? `${c.text.slice(0, 320).trimEnd()} …` : c.text)}</p><span class="adm-k">${c.question ? "Question · " : ""}${c.likes} like${c.likes === 1 ? "" : "s"}${c.own && c.clip_id ? ` · <a href="/admin/clips/${esc(c.clip_id)}" class="ulink">the clip</a>` : ""}</span></li>`,
                )
                .join("")}</ul></div>`,
          )
          .join("")}</div>`
      : '<p class="adm-q">No comments kept yet.</p>'
  }</section>`;

  const body = `${adminHead(
    "YouTube",
    "What YouTube tells the clipper: how long people watch your clips, what is breaking out on other channels, and what viewers ask.",
    readBtn,
  )}${clipsTabs("youtube")}${note}${strip}${last}${review}${shadowSection(a.shadow)}${demandSection(a.demand ?? [])}${searchSection(a.searches)}${a.titles ? `<section class="adm-card yt-card"><h2>Quote titles against summary titles</h2><p class="adm-k">Half the new cuts that have a quote title (the speaker's own line, word for word) go to YouTube under it, half under the headline, picked by the clip's id. Counted once an upload is a day old.</p><p>${esc(a.titles)}</p></section>` : ""}${retention}${networks}${radar}${comments}`;
  return shell({
    title: "YouTube",
    description: "What YouTube tells the clipper.",
    path: "/admin/clips/youtube",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("published", body),
  });
}
