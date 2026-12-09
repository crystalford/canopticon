// /admin/clips (2026-12-08, second pass: the author found one long page of
// cards with a trim box reading "start 0, end 0" hard to use). Two pages:
//
//  - the desk: autopilot (on or off, what goes out next and when), the day's
//    cuts ranked as short rows with where each stands (on the site, queued for
//    X, in Buffer), the planned cuts not made yet, then, folded, the moments
//    found by rule and the recordings read;
//  - a clip's own page, /admin/clips/<id>: both videos playing side by side,
//    the caption that goes with it everywhere, posting, trimming by buttons
//    ("start 2 s earlier"), the page a reader sees, and the words.

import type { CommentaryRow } from "../../clips/commentary";
import type { AdminClips, ClipRow } from "../../clips/data";
import {
  clipHeadline,
  clipTitle,
  dayWords,
  setting,
  speakerParts,
  turnsOf,
} from "../../clips/data";
import { KIND_WORDS } from "../../clips/editor";
import { type Job, barShare, jobFor, jobView } from "../../clips/jobs";
import {
  HELD,
  KEEP_DAYS,
  LEAD_GAP_MIN,
  LEAD_SHORT_GAP_MIN,
  LIMITS,
  type LanePlace,
  MIN_POST_SCORE,
  POST_FROM,
  POST_UNTIL,
  X_GAP_MIN,
  X_MAX_S,
  type lineUp,
  type nextUp,
  shortsGapMin,
  slotWords,
} from "../../clips/queue";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { commentaryCard } from "./commentary";

export interface ClipsAdminArgs {
  m: AdminClips;
  claude: boolean;
  apify: string | null;
  x: string | null;
  /** Buffer is connected (Settings). */
  buffer?: boolean;
  /** Autopilot posts the best clips by itself. */
  autopilot?: boolean;
  /** What goes out next in each lane, and today's counts against the limits. */
  next?: Awaited<ReturnType<typeof nextUp>> | undefined;
  flash: { error?: string | undefined; done?: string | undefined };
  /** The commentaries recorded on this clip (a clip's own page). */
  commentary?: CommentaryRow[];
  /** What is running in the background (cutting, checks, planning). */
  jobs?: Job[];
  /** Each lane's line, in autopilot's order, with when each should go. */
  line?: Awaited<ReturnType<typeof lineUp>> | undefined;
}

/** When a clip in a lane goes, in words: "next, about 7:00 pm". */
function placeWords(p: LanePlace | undefined): string | null {
  if (!p) return null;
  const n =
    p.pos === 1 ? "next" : `${p.pos}${p.pos === 2 ? "nd" : p.pos === 3 ? "rd" : "th"} in line`;
  return p.at ? `${n}, about ${slotWords(p.at).replace(/^\S+ /, "")}` : `${n}, tomorrow or later`;
}

/** The posting score and what it rests on. */
function scoreLine(r: ClipRow): string {
  if (r.post_score == null) return "";
  return `<p class="cq-plan"><span class="cq-score${r.post_score < MIN_POST_SCORE ? " low" : ""}">${r.post_score} of 10</span>${r.post_why ? ` ${esc(r.post_why)}` : ""}</p>`;
}

/** Where a cut is headed on X and on TikTok and Shorts, in one plain line,
 *  so it is clear what autopilot will do with it and when. */
function headed(r: ClipRow, a: ClipsAdminArgs): string {
  if (!r.clip_key || r.status !== "cut") return "";
  const len = length(r);
  const off = !a.autopilot;
  const low = (r.post_score ?? MIN_POST_SCORE) < MIN_POST_SCORE;
  let x = "";
  if (r.x_id || r.x_queue_at) x = "";
  else if (low) x = "not posted automatically (a low score; post it by hand if you want it)";
  else if (len !== null && len > X_MAX_S) x = "too long (X takes up to 2:20)";
  else if (!r.public) x = "not posted while it is off the site";
  else if (!a.x) x = "X is not connected";
  else if (off) x = "waiting for autopilot to be turned on";
  else x = placeWords(a.line?.x.get(r.id)) ?? "not going out (older than three days)";
  const sent = bufferOf(r);
  let sh = "";
  if (sent.length) sh = "";
  else if (low) sh = "not posted automatically (a low score)";
  else if (!r.vertical_key)
    sh = len !== null && len > 180 ? "too long for a vertical video" : "no vertical version yet";
  else if (!a.buffer) sh = "Buffer is not connected";
  else if (off) sh = "waiting for autopilot to be turned on";
  else sh = placeWords(a.line?.shorts.get(r.id)) ?? "not going out (older than three days)";
  const parts = [x ? `X: ${x}.` : "", sh ? `TikTok and Shorts: ${sh}.` : ""].filter(Boolean);
  return `${scoreLine(r)}${parts.length ? `<p class="cq-plan">${esc(parts.join(" "))}</p>` : ""}`;
}

const clockOf = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

/** A bar for a job on one clip; the page's script keeps it moving. */
function jobBar(j: Job): string {
  const v = jobView(j);
  const said =
    j.status === "queued"
      ? "Waiting to start, within a minute"
      : `${j.stage ?? "Working"}. ${clockOf(v.elapsed)} of about ${clockOf(v.expect)}`;
  return `<div class="jrow" data-job-for="${esc(j.target ?? "")}"><div class="jbar"><span style="width:${barShare(v)}%"></span></div><span class="job-n">${esc(said)}</span></div>`;
}

const list = (s: string | null | undefined): string[] => {
  try {
    return JSON.parse(s || "[]") as string[];
  } catch {
    return [];
  }
};

const mmss = (s: number) =>
  `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A length as a reader says it: "52 s", "4:50". */
const span = (sec: number) => {
  const n = Math.round(sec);
  return n < 90 ? `${n} s` : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
};

/** How many stretches a cut joins. */
const stretches = (r: ClipRow): number => {
  try {
    const a = JSON.parse(r.segments || "[]") as unknown[];
    return Array.isArray(a) ? a.length : 0;
  } catch {
    return 0;
  }
};

const length = (r: ClipRow): number | null =>
  r.clip_start !== null && r.clip_end !== null ? r.clip_end - r.clip_start : null;

const plannedLength = (r: ClipRow): number => {
  try {
    const n = (JSON.parse(r.segments || "[]") as Array<{ from: number; to: number }>).reduce(
      (t, g) => t + (Number(g.to) - Number(g.from)),
      0,
    );
    return Number.isFinite(n) && n > 0 ? n : r.end_s - r.start_s;
  } catch {
    return r.end_s - r.start_s;
  }
};

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

const kindTag = (r: ClipRow) =>
  `<span class="adm-tag">${esc(KIND_WORDS[r.kind ?? "clip"] ?? "Clip")}</span>`;

/** Where the shorts went through Buffer. */
const bufferOf = (r: ClipRow): Array<{ service: string; name?: string; queued?: boolean }> => {
  try {
    return JSON.parse(r.buffer_sent || "[]") as Array<{ service: string; queued?: boolean }>;
  } catch {
    return [];
  }
};

const SERVICE: Record<string, string> = {
  tiktok: "TikTok",
  youtube: "YouTube",
  instagram: "Instagram",
};

/** Where a cut stands, as short tags: the site, X, the shorts. */
function standing(r: ClipRow): string {
  const tags: string[] = [];
  if (r.status === "failed") tags.push('<span class="adm-tag bad">Cutting failed</span>');
  else if (r.status === "interpreted")
    tags.push('<span class="adm-tag bad">Set aside: spoken in French</span>');
  else if (r.clip_key)
    tags.push(
      r.public
        ? '<span class="adm-tag ok">On the site</span>'
        : '<span class="adm-tag">Off the site</span>',
    );
  if (r.x_id)
    tags.push(
      `<span class="adm-tag ok">On X${r.x_views !== null ? `, ${r.x_views} views` : ""}</span>`,
    );
  else if (r.x_queue_at === HELD) tags.push('<span class="adm-tag">Held from X</span>');
  else if (r.x_queue_at)
    tags.push(`<span class="adm-tag q">X at ${esc(slotWords(r.x_queue_at))}</span>`);
  const sent = bufferOf(r);
  if (sent.some((b) => b.service === "failed"))
    tags.push('<span class="adm-tag bad">Buffer failed</span>');
  else if (sent.length) {
    const names = [...new Set(sent.map((b) => SERVICE[b.service] ?? b.service))].join(", ");
    tags.push(
      `<span class="adm-tag ${sent.some((b) => b.queued) ? "q" : "ok"}">${sent.some((b) => b.queued) ? `In Buffer's schedule for ${esc(names)}` : `Sent to ${esc(names)}`}</span>`,
    );
  }
  return tags.join("");
}

const thumb = (r: ClipRow, cutting = false) =>
  r.clip_key
    ? `<img src="/clips/${r.id}.jpg?v=${encodeURIComponent(r.updated_at ?? "")}" alt="" loading="lazy">`
    : `<span>${cutting || r.status === "cutting" ? "Being cut" : r.status === "planned" ? "Not cut yet" : "No video"}</span>`;

/** One cut on the desk: a short row that opens its own page. */
function row(r: ClipRow, rank: number, a: ClipsAdminArgs): string {
  const jobs = a.jobs ?? [];
  const job = jobFor(jobs, r.id);
  const len = length(r);
  const n = stretches(r);
  const facts = [
    r.status === "planned" || r.status === "cutting"
      ? `about ${span(plannedLength(r))}`
      : len !== null
        ? span(len)
        : "",
    n > 1 ? `${n} stretches` : "",
    r.lead ? "lead: goes out first" : "",
    r.shorts_fit ? "fit for TikTok" : "",
  ].filter(Boolean);
  const href = `/admin/clips/${r.id}`;
  const side = job
    ? jobBar(job)
    : r.status === "cutting"
      ? `<span class="adm-k">Being cut now</span>`
      : r.status === "planned"
        ? `<form method="post"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/cut-planned">Cut it now</button><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form>`
        : r.status === "failed"
          ? `<form method="post"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/retry">Try again</button></form><a href="${href}" class="btn sm ghost">Open</a>`
          : `<a href="${href}" class="btn sm">Open</a>`;
  return `<li class="cq" id="c-${r.id}"><span class="cq-n">${rank}</span><a href="${href}" class="cq-t" tabindex="-1" aria-hidden="true">${thumb(r, !!job)}</a><div class="cq-m"><div class="cq-tags">${kindTag(r)}<span class="adm-k">${esc(facts.join(", "))}</span>${standing(r)}</div><h3 class="cq-h"><a href="${href}">${esc(clipHeadline(r))}</a></h3>${r.post ? `<p class="cq-p">${esc(r.post)}</p>` : r.dek ? `<p class="cq-p">${esc(r.dek)}</p>` : ""}${headed(r, a)}${r.status === "planned" && !job ? '<p class="cq-plan">Waiting to be cut. Each half-hourly check cuts the next three, best first.</p>' : ""}${r.error && r.status === "failed" ? `<p class="cq-p bad">${esc(r.error)}</p>` : ""}</div><div class="cq-s">${side}</div></li>`;
}

/** The desk's top: whether autopilot is on, what goes out next in each
 *  lane, the day's limits, and how the whole thing works, in plain words. */
function autopilotCard(a: ClipsAdminArgs): string {
  const on = !!a.autopilot;
  const toggle = `<form method="post" action="/op/admin/clips/autopilot"><input type="hidden" name="on" value="${on ? "0" : "1"}"><button type="submit" class="btn sm${on ? " ghost" : " primary"}">${on ? "Turn autopilot off" : "Turn autopilot on"}</button></form>`;
  const n = a.next;
  const caps = n?.caps ?? { x: 6, shorts: 8 };
  const lane = (
    label: string,
    l:
      | {
          clip: { id: string; headline: string | null; lead: number } | null;
          at: string | null;
          today: number;
        }
      | undefined,
    cap: number,
  ) => {
    const clip = l?.clip;
    const when = !on
      ? "when autopilot is on"
      : !clip
        ? ""
        : l?.at
          ? new Date(l.at).getTime() <= Date.now() + 60_000
            ? "at the next check (within half an hour)"
            : `at the first check after ${slotWords(l.at)}`
          : (l?.today ?? 0) >= cap
            ? "tomorrow (today's limit is reached)"
            : "tomorrow morning";
    return `<div class="ap-lane"><h3>${label}</h3><p class="adm-k">${l?.today ?? 0} of ${cap} today</p>${
      clip
        ? `<p><a href="/admin/clips/${clip.id}">${esc(clip.headline ?? clip.id)}</a>${clip.lead ? ' <span class="adm-k">(lead)</span>' : ""}</p><p class="adm-k">Goes out ${esc(when)}.</p>`
        : `<p class="adm-k">Nothing waiting.</p>`
    }</div>`;
  };
  const queue = a.m.queue;
  const byHand = queue.length
    ? `<h3>Queued by hand</h3><ol class="ap-q">${queue
        .map(
          (r) =>
            `<li><time>${esc(slotWords(r.x_queue_at ?? ""))}</time><a href="/admin/clips/${r.id}">${esc(clipHeadline(r))}</a><form method="post" action="/op/admin/clips/hold"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm ghost">Hold</button></form></li>`,
        )
        .join("")}</ol>`
    : "";
  const limits = `<form method="post" action="/op/admin/clips/limits" class="ap-lim"><label>X a day <input type="number" name="x" min="${LIMITS.x.min}" max="${LIMITS.x.max}" value="${caps.x}" inputmode="numeric"></label><label>TikTok, Shorts and Instagram a day <input type="number" name="shorts" min="${LIMITS.shorts.min}" max="${LIMITS.shorts.max}" value="${caps.shorts}" inputmode="numeric"></label><button type="submit" class="btn sm">Save limits</button></form>`;
  const conn = [
    a.x
      ? `X posts as <strong>@${esc(a.x)}</strong>.`
      : 'X is not connected, so nothing goes to X (<a href="/admin/settings" class="ulink">Settings</a>).',
    a.buffer
      ? "Buffer is connected for TikTok, YouTube and Instagram."
      : 'Buffer is not connected (<a href="/admin/settings" class="ulink">Settings</a>).',
  ];
  const how = `<ol class="ap-steps">
<li><strong>Finding.</strong> On weekdays the clipper looks for new recordings at 12:30, every half hour from 1:30 to 8:00 pm, and at 11:45 pm: House Question Period, the Senate, committees, the Federal Reserve and the UN.</li>
<li><strong>Planning.</strong> For each Question Period and Senate sitting (and up to three committees a day that touch this site's subjects or the day's news), Claude reads the whole transcript and plans every cut worth making: clips of about a minute, whole question-and-answer exchanges, and threads on one subject. It gives each cut a posting score from 1 to 10 (what is at stake, who is speaking, whether there is a real clash, whether it stands alone; Members' statements, jokes and poems score low) and marks the one or two lead clips (the biggest moments). It reads the words only; it does not watch the video.</li>
<li><strong>Cutting.</strong> Each run cuts three planned clips, today's leads first, then the rest, best first, until the list is done. "Cut it now" cuts one at once.</li>
<li><strong>Posting.</strong> A lead clip goes out ${LEAD_GAP_MIN} minutes after the last post on X (${LEAD_SHORT_GAP_MIN} for shorts), so within half an hour of being cut. Everything else goes out at a steady pace, highest score first, and a cut scored under 5 is left for you to post by hand: X every ${X_GAP_MIN} minutes, shorts about every ${Math.round(shortsGapMin(caps.shorts) / 6) / 10} hours, between ${clock(POST_FROM)} and ${clock(POST_UNTIL)}, up to the limits above. Today's clips go before yesterday's; a clip waits up to ${KEEP_DAYS} days.</li>
<li><strong>The site</strong> gets every cut, wide, as soon as it is cut. Hold a clip to keep it off X and the shorts.</li>
</ol>`;
  return `<section class="adm-card ap${on ? " on" : ""}"><div class="ap-h"><div><h2>Autopilot is ${on ? "on" : "off"}</h2><p class="adm-q">${
    on
      ? "The biggest clips go out within half an hour of being cut; the rest go out at a steady pace through the day, best and newest first."
      : "Nothing goes out unless you post it. Turned on, it posts the biggest clips at once and the rest at a steady pace."
  }</p></div>${toggle}</div>
<div class="ap-lanes">${lane("Next on X", n?.x, caps.x)}${lane("Next on TikTok, Shorts and Instagram", n?.shorts, caps.shorts)}</div>
${byHand}<details class="ap-how"><summary>Limits and how it works</summary>${limits}<p class="adm-k">${conn.join(" ")}</p>${how}</details></section>`;
}

const clock = (hhmm: string) => {
  const h = Number(hhmm.slice(0, 2));
  return `${h % 12 || 12}:${hhmm.slice(3)}${h < 12 ? " am" : " pm"}`;
};

/** The clip's page, editable: what a reader sees around the video. */
function pageForm(r: ClipRow): string {
  const id = `p-${r.id}`;
  const roles = [
    ...new Set(
      turnsOf(r)
        .map((t) => t.speaker ?? "")
        .filter((s) => s && !s.includes("(")),
    ),
  ];
  const names = roles
    .map((role) => {
      const t = turnsOf(r).find((x) => x.speaker === role);
      return `${role} = ${t?.name ?? ""}`;
    })
    .join("\n");
  const who = turnsOf(r)
    .map((t) => speakerParts(t).name)
    .join(", ");
  return `<details class="sh-long"><summary>Edit the page</summary>
<form method="post" action="/op/admin/clips/page" class="sh-f"><input type="hidden" name="id" value="${r.id}">
<label for="${id}-h">Headline (names the subject, never a finding)</label><input id="${id}-h" name="headline" value="${esc(r.headline ?? "")}" maxlength="120" placeholder="${esc(clipTitle(r))}">
<label for="${id}-d">Under the headline</label><textarea id="${id}-d" name="dek" rows="2">${esc(r.dek ?? "")}</textarea>
<label for="${id}-b">Background (a blank line between paragraphs)</label><textarea id="${id}-b" name="background" rows="4">${esc(r.background ?? "")}</textarea>
<label for="${id}-n">What happens next</label><textarea id="${id}-n" name="next" rows="2">${esc(r.next ?? "")}</textarea>
${roles.length ? `<label for="${id}-s">Names for roles (role = name, one a line)</label><textarea id="${id}-s" name="names" rows="${roles.length}">${esc(names)}</textarea>` : ""}
<p class="ca-hint">Speakers on the page: ${esc(who || "none stored yet")}.</p>
<div class="sh-row"><button type="submit" class="btn sm">Save the page</button></div></form></details>`;
}

/** The first message of a workspace article about the clip. */
export function storySeed(r: ClipRow): string {
  return `A clip from ${clipTitle(r)} (${r.source_title}). The words, as captioned: "${r.text}"${r.context ? ` What the record shows: ${r.context}` : ""} Find what this moment is about, check its claims against the record, and show me the points before drafting.`.slice(
    0,
    3000,
  );
}

function candidateRow(r: ClipRow): string {
  return `<li class="cd"><div class="cd-main"><div class="cd-h"><strong>${esc(r.speaker?.replace(/\s*\([^)]*\)\s*$/, "") ?? "Speaker not named")}</strong>${r.party ? `<span class="adm-k">${esc(r.party)}</span>` : ""}<span class="adm-k">${esc(setting(r).replace(/^the /, "The "))}, ${mmss(r.start_s)}, about ${Math.round(r.end_s - r.start_s)} s</span></div><p class="cd-q">“${esc(r.quote ?? r.text.slice(0, 200))}”</p><p class="cd-why">${esc(list(r.reasons).join("; "))}</p></div><div class="cd-side"><span class="cd-score" title="Score by rule">${r.score.toFixed(1)}</span><form method="post"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/choose">Cut this one</button><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form></div></li>`;
}

/** The clipper's connections (Claude, Apify, X), shown on Settings. */
export function clipConnections(a: Pick<ClipsAdminArgs, "claude" | "apify" | "x">): string {
  const apify = a.apify
    ? `<li class="sh-acc"><span class="cl-mark on" aria-hidden="true">✓</span><span class="sh-acc-n"><strong>Apify</strong> token ending ${esc(a.apify)}</span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="apify_token"><button type="submit" class="btn sm ghost">Remove</button></form></li>`
    : `<li class="sh-acc"><span class="cl-mark" aria-hidden="true">–</span><details class="sh-con"><summary><strong>Apify</strong> is not connected, so CPAC is skipped. <span class="ulink">Connect it</span></summary><p class="cl-p">In Apify, open <strong>Settings → API &amp; Integrations</strong> and copy your personal API token. CPAC transcripts cost about half a cent to two and a half cents a video, and video about $0.008 a minute; the clipper stops for the day at $1.</p><form method="post" action="/op/admin/clips/keys/apify" class="cl-keyform" autocomplete="off"><input name="token" type="text" placeholder="apify_api_…" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true"><button type="submit" class="btn primary">Connect and test</button></form></details></li>`;
  const x = a.x
    ? `<li class="sh-acc"><span class="cl-mark on" aria-hidden="true">✓</span><span class="sh-acc-n"><strong>X</strong> posts as <code>@${esc(a.x)}</code></span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="x_keys"><button type="submit" class="btn sm ghost">Disconnect</button></form></li>`
    : `<li class="sh-acc"><span class="cl-mark" aria-hidden="true">–</span><details class="sh-con"><summary><strong>X</strong> is not connected. <span class="ulink">Connect it</span></summary>
<ol class="cl-steps">
<li>At <strong>console.x.com</strong>, open your app. If it asks which environment, choose <strong>Production</strong>. The Consumer Key, Consumer Secret and Bearer Token it showed when you made the app are not used here.</li>
<li>In the app's settings, find <strong>User authentication settings</strong> and press <strong>Set up</strong> (or Edit). Choose app permissions <strong>Read and write</strong> and type of app <strong>Web App, Automated App or Bot</strong>. For the callback address enter <code>https://canopticon.com/op/admin/clips/x/callback</code>, and for the website <code>https://canopticon.com</code>. Save.</li>
<li>X then shows an <strong>OAuth 2.0 Client ID and Client Secret</strong> (later under <strong>Keys and tokens</strong>). Paste both below and press <strong>Connect X</strong>. X asks you to approve, then sends you back here.</li>
<li>Add a few dollars of credit in the console's billing. A post costs about 1.5 cents.</li>
</ol>
<form method="post" action="/op/admin/clips/x/start" class="cl-keyform" autocomplete="off"><input name="clientId" type="text" placeholder="OAuth 2.0 Client ID" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true"><input name="clientSecret" type="text" placeholder="OAuth 2.0 Client Secret" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true"><button type="submit" class="btn primary">Connect X</button></form></details></li>`;
  return `<ul class="sh-accs"><li class="sh-acc"><span class="cl-mark${a.claude ? " on" : ""}" aria-hidden="true">${a.claude ? "✓" : "–"}</span><span class="sh-acc-n"><strong>Claude</strong> ${a.claude ? "reads each Question Period and plans the cuts" : 'is not connected; connect it on <a href="/admin/claude" class="ulink">the Claude page</a>'}</span></li>${apify}${x}</ul>`;
}

export function renderClipsAdmin(a: ClipsAdminArgs): string {
  const { m } = a;
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const spent = m.spentToday.reduce((s, x) => s + x.cents, 0);
  const cut = m.week.reduce((n, w) => n + w.n, 0);
  const stats = `<p class="cq-sum" title="${esc(m.spentToday.map((s) => `${s.what} ${money(s.cents)}`).join(", "))}">${cut} cut this week. Spent ${money(spent)} today, ${money(m.spentMonth)} this month.</p>`;
  // The day's cuts and planned cuts, best first, a group a day.
  const rows = [...m.planned, ...m.chosen];
  const days = [...new Set(rows.map((r) => r.day))].sort().reverse();
  const groups = days
    .map((d, i) => {
      const inDay = rows
        .filter((r) => r.day === d)
        .sort(
          (x, y) =>
            (x.status === "planned" ? 1 : 0) - (y.status === "planned" ? 1 : 0) ||
            y.score - x.score,
        );
      const cutN = inDay.filter((r) => r.clip_key).length;
      const body = `<ol class="cq-list">${inDay.map((r, k) => row(r, k + 1, a)).join("")}</ol>`;
      const label = `${esc(dayWords(d))} <span class="adm-k">${cutN} cut${inDay.length > cutN ? `, ${inDay.length - cutN} not yet` : ""}</span>`;
      return i < 2
        ? `<section class="cq-day"><h2 class="adm-sec">${label}</h2>${body}</section>`
        : `<details class="cq-day"><summary class="adm-sec">${label}</summary>${body}</details>`;
    })
    .join("");
  const sources = m.sources.length
    ? `<ul class="cd-src">${m.sources
        .map(
          (s) =>
            `<li><span>${esc(s.title)}</span><span class="adm-k">${esc(s.source === "parlvu" ? "ParlVU" : s.source === "senvu" ? "Senate ParlVU" : "CPAC")}, ${esc(s.day)}</span><span class="adm-tag${s.status === "read" ? " ok" : s.status === "failed" ? " bad" : ""}">${esc(s.status)}</span></li>`,
        )
        .join("")}</ul>`
    : '<p class="adm-q">None since yesterday.</p>';
  const actions = `<a href="/videos" class="btn sm ghost">The public page</a><form method="post" action="/op/admin/clips/check"><button type="submit" class="btn sm">Check for recordings</button></form>`;
  const body = `${adminHead("Clips", "Claude reads each Question Period, each Senate sitting and the committees a rule picks out, and cuts what is worth watching: clips of about a minute, whole exchanges, and threads that follow one subject.", actions)}${note}
${autopilotCard(a)}
${stats}
${groups || '<section class="adm-card"><p class="adm-q">Nothing cut yet.</p></section>'}
<details class="adm-card cq-fold"><summary><h2>Behind the scenes</h2></summary>
<h3 class="cq-sub">Recordings read since yesterday <span class="adm-k">${m.sources.length}</span></h3>${sources}
<form method="post" action="/op/admin/clips/plan" class="cq-replan"><button type="submit" class="btn sm">Plan the latest Question Period again</button><span class="adm-k">Claude reads it again and replans the cuts not made yet.</span></form>
<h3 class="cq-sub">Moments found by rule <span class="adm-k">${m.candidates.length}</span></h3><p class="adm-k">The older way of finding clips, by rules alone. Cut one if Claude's plan missed it.</p>${m.candidates.length ? `<ol class="cd-list">${m.candidates.map(candidateRow).join("")}</ol>` : '<p class="adm-q">None since yesterday.</p>'}</details>`;
  return shell({
    title: "Clips",
    description: "The clipper's desk.",
    path: "/admin/clips",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("clips", body),
  });
}

/** One clip's own page in Admin. */
export function renderClipAdmin(r: ClipRow, a: Omit<ClipsAdminArgs, "m">): string {
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const v = encodeURIComponent(r.updated_at ?? "");
  const len = length(r);
  const n = stretches(r);
  const back = `<input type="hidden" name="back" value="/admin/clips/${r.id}">`;
  const hid = `<input type="hidden" name="id" value="${r.id}">${back}`;
  const job = jobFor(a.jobs ?? [], r.id);
  const working = job
    ? `<div class="cc-novid cc-job"><strong>${job.kind === "vertical" ? "Making the vertical version" : r.clip_key ? "Cutting it again" : "Being cut"}</strong>${jobBar(job)}<p class="adm-k">You can leave this page. It shows here when it is done.</p></div>`
    : "";
  const videos =
    working && (!r.clip_key || job?.kind !== "vertical")
      ? working
      : r.clip_key
        ? `<div class="cqd-v"><figure><video controls playsinline preload="metadata" poster="/clips/${r.id}.jpg?v=${v}" src="/clips/${r.id}.mp4?v=${v}"></video><figcaption>Wide: the site and X. <a href="/clips/${r.id}.mp4" download="canopticon-clip-${r.id}.mp4" class="ulink">Download</a></figcaption></figure>${
            r.vertical_key
              ? `<figure class="vert"><video controls playsinline preload="metadata" src="/clips/${r.id}-v.mp4?v=${v}"></video><figcaption>Vertical: TikTok, YouTube Shorts, Instagram. <a href="/clips/${r.id}-v.mp4" download="canopticon-clip-${r.id}-vertical.mp4" class="ulink">Download</a></figcaption></figure>`
              : `<figure class="vert none"><div>${len !== null && len > 180 ? "No vertical: longer than three minutes" : job?.kind === "vertical" ? "Making the vertical version" : "No vertical version yet"}</div>${job?.kind === "vertical" ? jobBar(job) : len !== null && len <= 180 ? `<form method="post" action="/op/admin/clips/vertical">${hid}<button type="submit" class="btn sm">Make it</button></form>` : ""}</figure>`
          }</div>`
        : `<div class="cc-novid">${r.status === "planned" ? `Not cut yet <form method="post" action="/op/admin/clips/cut-planned">${hid}<button type="submit" class="btn sm">Cut it now</button></form>` : r.status === "failed" ? `Cutting failed${r.error ? `: ${esc(r.error)}` : ""} <form method="post" action="/op/admin/clips/retry">${hid}<button type="submit" class="btn sm">Try again</button></form>` : "No video"}</div>`;
  const caption = r.post ?? r.quote ?? "";
  const xLine = r.x_id
    ? `<a href="${esc(r.x_url ?? "#")}" class="btn sm" rel="noopener">See it on X</a>${r.x_views !== null ? `<span class="adm-k">${r.x_views} views, ${r.x_reposts ?? 0} reposts, ${r.x_replies ?? 0} replies, ${r.x_likes ?? 0} likes</span>` : ""}`
    : len !== null && len > X_MAX_S
      ? '<span class="adm-k">Longer than 2:20, the most X takes from an ordinary account.</span>'
      : !r.clip_key || !r.public
        ? '<span class="adm-k">Put it on the site first.</span>'
        : `${r.x_queue_at && r.x_queue_at !== HELD ? `<span class="adm-tag q">Goes out ${esc(slotWords(r.x_queue_at))}</span><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/hold">Hold</button>` : `<button type="submit" class="btn sm" formaction="/op/admin/clips/queue">Queue for the next free time</button>`}${a.x ? `<button type="submit" class="btn sm primary" formaction="/op/admin/clips/post">Post now</button>` : `<a href="https://x.com/intent/post?text=${encodeURIComponent(caption)}" class="btn sm" target="_blank" rel="noopener">Open X with it</a>`}`;
  const sent = bufferOf(r);
  const shortsLine = !r.vertical_key
    ? '<span class="adm-k">No vertical version.</span>'
    : sent.length && !sent.some((b) => b.service === "failed")
      ? `<span class="adm-tag ok">${sent.some((b) => b.queued) ? "In Buffer's schedule" : "Sent"}: ${esc(sent.map((b) => b.service).join(", "))}</span>`
      : !a.buffer
        ? '<a href="/admin/settings" class="ulink">Connect Buffer</a>'
        : `${sent.some((b) => b.service === "failed") ? `<span class="adm-tag bad">${esc(sent[0]?.name ?? "Buffer failed")}</span>` : ""}<button type="submit" class="btn sm" formaction="/op/admin/clips/shorts">Add to Buffer's schedule</button><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/shorts-now">Post now</button>`;
  const notes = [
    [
      "Posting score",
      r.post_score != null
        ? `${r.post_score} of 10.${r.post_why ? ` ${r.post_why}` : ""}${r.post_score < MIN_POST_SCORE ? " Under 5, so autopilot leaves it; post it by hand if you want it out." : ""}`
        : null,
    ],
    ["Why it was cut", r.why],
    ["Could mislead if", r.risk],
    ["What the record shows", r.context],
  ]
    .filter(([, t]) => t && !/^none\.?$/i.test(t))
    .map(
      ([k, t]) =>
        `<div class="cc-note"><div class="cc-note-k">${esc(k ?? "")}</div><p>${esc(t ?? "")}</p></div>`,
    )
    .join("");
  const words = turnsOf(r).length
    ? `<ol class="cqd-ex">${turnsOf(r)
        .map((t) => {
          const p = speakerParts(t);
          return `<li><div class="cqd-who"><strong>${esc(p.name)}</strong>${p.about ? ` <span class="adm-k">${esc(p.about)}</span>` : ""}</div><p>${esc(t.text)}</p></li>`;
        })
        .join("")}</ol>`
    : `<p class="ca-p">${esc(r.text)}</p>`;
  const facts = [
    KIND_WORDS[r.kind ?? "clip"] ?? "Clip",
    dayWords(r.day),
    len !== null ? span(len) : r.status === "planned" ? `about ${span(plannedLength(r))}` : "",
    n > 1 ? `${n} stretches` : "",
    setting(r).replace(/^the /, "The "),
  ].filter(Boolean);
  const body = `<p class="cqd-back"><a href="/admin/clips" class="ulink">‹ Clips</a></p>
<div class="cqd-h"><div class="cq-tags">${standing(r)}<span class="adm-k">${esc(facts.join(", "))}</span></div><h1>${esc(clipHeadline(r))}</h1>${r.dek ? `<p class="cc-dek">${esc(r.dek)}</p>` : ""}${r.clip_key ? `<p class="cqd-links"><a href="/clips/${r.id}" class="ulink">The clip's page on the site</a></p>` : ""}</div>${note}
${r.kind === "commentary" && !r.public && r.clip_key ? `<section class="adm-card"><h2>Your commentary</h2><p class="adm-q">Off the site until you put it there. Watch both versions first.</p><form method="post">${hid}<button type="submit" class="btn sm primary" formaction="/op/admin/clips/show">Put it on the site</button></form></section>` : ""}
${videos}
${commentaryCard(r, a.commentary ?? [])}
<section class="adm-card cqd-post"><h2>The caption</h2><p class="adm-q">Goes with the video on X, TikTok, YouTube and Instagram. Say what happened, plainly.</p>
<form method="post" action="/op/admin/clips/save" data-share>${hid}<div class="sh-l"><label for="cap-${r.id}" class="adm-k">Caption</label><span class="sh-c" data-count-out>${caption.length} of 280</span></div><textarea id="cap-${r.id}" name="text" rows="3" spellcheck="true" data-count>${esc(caption)}</textarea>
<div class="cc-acts"><button type="submit" class="btn sm">Save</button><button type="button" class="btn sm ghost" data-copy-target="cap-${r.id}">Copy</button></div>
<div class="cqd-dest"><span class="cqd-k">X</span><div class="cc-acts">${xLine}</div></div>
<div class="cqd-dest"><span class="cqd-k">Shorts</span><div class="cc-acts">${shortsLine}</div></div></form></section>
${notes ? `<div class="cc-notes">${notes}</div>` : ""}
<section class="adm-card"><h2>The words</h2>${words}<p class="adm-k">${esc(r.source_title)}, ${mmss(r.start_s)} to ${mmss(r.end_s)} by the captions.</p></section>
<div class="cc-more">${pageForm(r)}
<details class="sh-long"><summary>More</summary><div class="cc-acts"><form method="post">${hid}${r.public ? `<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/hide">Take it off the site</button>` : r.clip_key ? `<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/show">Put it on the site</button>` : ""}<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form><form method="post" action="/op/admin/start"><input type="hidden" name="kind" value="article"><input type="hidden" name="text" value="${esc(storySeed(r))}"><button type="submit" class="btn sm ghost">Start a story from it</button></form></div></details></div>`;
  return shell({
    title: clipHeadline(r),
    description: "A clip in Admin.",
    path: `/admin/clips/${r.id}`,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("clips", body),
  });
}
