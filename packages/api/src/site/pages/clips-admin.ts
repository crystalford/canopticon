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
import {
  HELD,
  POST_FROM,
  POST_UNTIL,
  SHORTS_PER_DAY,
  X_GAP_MIN,
  X_MAX_S,
  X_PER_DAY,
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
  /** Autopilot queues the best clips for posting by itself. */
  autopilot?: boolean;
  flash: { error?: string | undefined; done?: string | undefined };
  /** The commentaries recorded on this clip (a clip's own page). */
  commentary?: CommentaryRow[];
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
  const len = length(r);
  if (r.x_id)
    tags.push(
      `<span class="adm-tag ok">On X${r.x_views !== null ? `, ${r.x_views} views` : ""}</span>`,
    );
  else if (r.x_queue_at === HELD) tags.push('<span class="adm-tag">Held from X</span>');
  else if (r.x_queue_at)
    tags.push(`<span class="adm-tag q">X ${esc(slotWords(r.x_queue_at))}</span>`);
  else if (r.clip_key && len !== null && len > X_MAX_S)
    tags.push('<span class="adm-k">Too long for X</span>');
  const sent = bufferOf(r);
  if (sent.some((b) => b.service === "failed"))
    tags.push('<span class="adm-tag bad">Buffer failed</span>');
  else if (sent.length)
    tags.push(
      `<span class="adm-tag ${sent.some((b) => b.queued) ? "q" : "ok"}">${sent.some((b) => b.queued) ? "In Buffer's schedule" : "Sent to Buffer"}</span>`,
    );
  return tags.join("");
}

const thumb = (r: ClipRow) =>
  r.clip_key
    ? `<img src="/clips/${r.id}.jpg?v=${encodeURIComponent(r.updated_at ?? "")}" alt="" loading="lazy">`
    : `<span>${r.status === "planned" ? "Not cut yet" : "No video"}</span>`;

/** One cut on the desk: a short row that opens its own page. */
function row(r: ClipRow, rank: number): string {
  const len = length(r);
  const n = stretches(r);
  const facts = [
    r.status === "planned" ? `about ${span(plannedLength(r))}` : len !== null ? span(len) : "",
    n > 1 ? `${n} stretches` : "",
  ].filter(Boolean);
  const href = `/admin/clips/${r.id}`;
  const side =
    r.status === "planned"
      ? `<form method="post"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/cut-planned">Cut it now</button><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form>`
      : r.status === "failed"
        ? `<form method="post"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/retry">Try again</button></form><a href="${href}" class="btn sm ghost">Open</a>`
        : `<a href="${href}" class="btn sm">Open</a>`;
  return `<li class="cq" id="c-${r.id}"><span class="cq-n">${rank}</span><a href="${href}" class="cq-t" tabindex="-1" aria-hidden="true">${thumb(r)}</a><div class="cq-m"><div class="cq-tags">${kindTag(r)}<span class="adm-k">${esc(facts.join(", "))}</span>${standing(r)}</div><h3 class="cq-h"><a href="${href}">${esc(clipHeadline(r))}</a></h3>${r.post ? `<p class="cq-p">${esc(r.post)}</p>` : r.dek ? `<p class="cq-p">${esc(r.dek)}</p>` : ""}${r.error && r.status === "failed" ? `<p class="cq-p bad">${esc(r.error)}</p>` : ""}</div><div class="cq-s">${side}</div></li>`;
}

/** The desk's top: whether autopilot is on and what goes out next. */
function autopilotCard(a: ClipsAdminArgs): string {
  const on = !!a.autopilot;
  const toggle = `<form method="post" action="/op/admin/clips/autopilot"><input type="hidden" name="on" value="${on ? "0" : "1"}"><button type="submit" class="btn sm${on ? " ghost" : " primary"}">${on ? "Turn autopilot off" : "Turn autopilot on"}</button></form>`;
  const queue = a.m.queue;
  const next = queue.length
    ? `<ol class="ap-q">${queue
        .map(
          (r) =>
            `<li><time>${esc(slotWords(r.x_queue_at ?? ""))}</time><a href="/admin/clips/${r.id}">${esc(clipHeadline(r))}</a><form method="post" action="/op/admin/clips/hold"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm ghost">Hold</button></form></li>`,
        )
        .join("")}</ol>`
    : `<p class="adm-q">Nothing waiting to go out on X.</p>`;
  const conn = [
    a.x
      ? `X posts as <strong>@${esc(a.x)}</strong>`
      : 'X is not connected, so queued clips wait (<a href="/admin/settings" class="ulink">Settings</a>)',
    a.buffer
      ? "Buffer is connected for TikTok, YouTube and Instagram"
      : 'Buffer is not connected (<a href="/admin/settings" class="ulink">Settings</a>)',
  ];
  return `<section class="adm-card ap${on ? " on" : ""}"><div class="ap-h"><div><h2>Autopilot is ${on ? "on" : "off"}</h2><p class="adm-q">${
    on
      ? `Clips go out the day they happen, as soon as they are cut: each check gives today's best the next free times on X and sends today's best ${SHORTS_PER_DAY} shorts to Buffer. Anything left at midnight comes off the queue. Hold anything you don't want out.`
      : "Nothing is queued unless you queue it. Turned on, it picks the best clips of each day and spaces them out."
  }</p></div>${toggle}</div>
<div class="ap-b"><div><h3>Next on X</h3>${next}</div><div class="ap-r"><h3>How it posts</h3><ul class="ap-l"><li>X: the wide video, the same day, ${X_PER_DAY} a day at most, ${X_GAP_MIN} minutes apart, between ${clock(POST_FROM)} and ${clock(POST_UNTIL)}.</li><li>TikTok, YouTube Shorts and Instagram: the vertical video, the same day, ${SHORTS_PER_DAY} a day, sent to Buffer to post at once.</li><li>The site: every cut, wide.</li>${conn.map((c) => `<li>${c}</li>`).join("")}</ul></div></div></section>`;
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
  const stat = (k: string, v: string, sub = "") =>
    `<div class="adm-stat"><div class="adm-stat-k">${esc(k)}</div><div class="adm-stat-v">${esc(v)}</div>${sub ? `<div class="adm-stat-s">${esc(sub)}</div>` : ""}</div>`;
  const stats = `<div class="adm-stats">${stat("Spent today", money(spent), m.spentToday.map((s) => `${s.what} ${money(s.cents)}`).join(", "))}${stat("This month", money(m.spentMonth))}${stat("Cut this week", String(cut))}${stat("Waiting to post", String(m.queue.length), "on X")}</div>`;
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
      const body = `<ol class="cq-list">${inDay.map((r, k) => row(r, k + 1)).join("")}</ol>`;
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
  const actions = `<a href="/videos" class="btn sm ghost">The public page</a><form method="post" action="/op/admin/clips/check"><button type="submit" class="btn sm">Check for recordings</button></form><form method="post" action="/op/admin/clips/plan"><button type="submit" class="btn sm">Plan the latest Question Period again</button></form>`;
  const body = `${adminHead("Clips", "Claude reads each Question Period, each Senate sitting and the committees a rule picks out, and cuts what is worth watching: clips of about a minute, whole exchanges, and threads that follow one subject.", actions)}${note}
${autopilotCard(a)}
${stats}
${groups || '<section class="adm-card"><p class="adm-q">Nothing cut yet.</p></section>'}
<details class="adm-card cq-fold"><summary><h2>Moments found by rule <span class="adm-k">${m.candidates.length}</span></h2></summary>${m.candidates.length ? `<ol class="cd-list">${m.candidates.map(candidateRow).join("")}</ol>` : '<p class="adm-q">None since yesterday.</p>'}</details>
<details class="adm-card cq-fold"><summary><h2>Recordings since yesterday <span class="adm-k">${m.sources.length}</span></h2></summary>${sources}</details>`;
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
  const videos = r.clip_key
    ? `<div class="cqd-v"><figure><video controls playsinline preload="metadata" poster="/clips/${r.id}.jpg?v=${v}" src="/clips/${r.id}.mp4?v=${v}"></video><figcaption>Wide: the site and X. <a href="/clips/${r.id}.mp4" download="canopticon-clip-${r.id}.mp4" class="ulink">Download</a></figcaption></figure>${
        r.vertical_key
          ? `<figure class="vert"><video controls playsinline preload="metadata" src="/clips/${r.id}-v.mp4?v=${v}"></video><figcaption>Vertical: TikTok, YouTube Shorts, Instagram. <a href="/clips/${r.id}-v.mp4" download="canopticon-clip-${r.id}-vertical.mp4" class="ulink">Download</a></figcaption></figure>`
          : `<figure class="vert none"><div>${len !== null && len > 180 ? "No vertical: longer than three minutes" : "No vertical version yet"}</div>${len !== null && len <= 180 ? `<form method="post" action="/op/admin/clips/vertical">${hid}<button type="submit" class="btn sm">Make it</button></form>` : ""}</figure>`
      }</div>`
    : `<div class="cc-novid">${r.status === "planned" ? `Not cut yet <form method="post" action="/op/admin/clips/cut-planned">${hid}<button type="submit" class="btn sm">Cut it now</button></form>` : "No video"}</div>`;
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
  const nudge = (label: string, from: number, to: number) =>
    `<button type="submit" class="btn sm" name="nudge" value="${from},${to}">${label}</button>`;
  const trim = r.clip_key
    ? `<section class="adm-card"><h2>Where it starts and ends</h2><p class="adm-q">It runs ${len !== null ? span(len) : "?"}${n > 1 ? ` in ${n} stretches; these move the first start and the last end` : ""}. Each button cuts it again, a minute or two.</p>
<form method="post" action="/op/admin/clips/recut" class="cqd-trim">${hid}<div><span class="adm-k">Start</span>${nudge("2 s earlier", -2, 0)}${nudge("1 s earlier", -1, 0)}${nudge("1 s later", 1, 0)}${nudge("2 s later", 2, 0)}</div><div><span class="adm-k">End</span>${nudge("2 s earlier", 0, -2)}${nudge("1 s earlier", 0, -1)}${nudge("1 s later", 0, 1)}${nudge("3 s later", 0, 3)}</div><div>${nudge("Cut it again as it is", 0, 0)}</div></form></section>`
    : "";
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
${trim}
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
