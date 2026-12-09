// /admin/clips (2026-12-08): the clipper's desk. The editor's planned cuts
// not made yet; every cut with its video, the post (editable), why it was cut
// and what could make it unfair; the moments found by rule, any of which can
// be cut by hand; the recordings read; what was spent. Nothing posts until a
// button.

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
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";

export interface ClipsAdminArgs {
  m: AdminClips;
  claude: boolean;
  apify: string | null;
  x: string | null;
  /** Buffer is connected (Settings). */
  buffer?: boolean;
  flash: { error?: string | undefined; done?: string | undefined };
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

const STATUS: Record<string, string> = {
  failed: "Cutting failed",
  chosen: "Chosen, not cut yet",
  interpreted: "Set aside: spoken in French",
};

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

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

function chosenCard(r: ClipRow, xHandle: string | null, buffer = false): string {
  const id = `c-${r.id}`;
  const post = r.post ?? r.quote ?? "";
  const status = STATUS[r.status] ?? (r.public ? "On the site" : "Off the site");
  const video = r.clip_key
    ? `<video controls playsinline preload="metadata" poster="/clips/${r.id}.jpg" src="/clips/${r.id}.mp4" class="ca-v"></video>`
    : '<div class="cc-novid">Not cut yet</div>';
  let sentTo: Array<{ service: string }> = [];
  try {
    sentTo = JSON.parse(r.buffer_sent || "[]") as typeof sentTo;
  } catch {}
  // Who speaks, each name once, in the order they first speak.
  const who = [
    ...new Set(
      turnsOf(r)
        .map((t) => speakerParts(t).name)
        .filter((n) => !/^Speaker not named/.test(n)),
    ),
  ].join(", ");
  const long = r.clip_start !== null && r.clip_end !== null && r.clip_end - r.clip_start > 140;
  const xAct = long
    ? '<span class="adm-k">Longer than 2:20, the most X takes from an ordinary account</span>'
    : r.x_url
      ? `<a href="${esc(r.x_url)}" class="btn sm" rel="noopener">See it on X</a>`
      : xHandle && r.clip_key
        ? `<button type="submit" class="btn sm primary" formaction="/op/admin/clips/post">Post to X</button>`
        : r.clip_key
          ? `<a href="https://x.com/intent/post?text=${encodeURIComponent(post)}" class="btn sm" target="_blank" rel="noopener" data-intent="https://x.com/intent/post?text=">Open X with the post</a>`
          : "";
  const shortsAct = !r.vertical_key
    ? ""
    : sentTo.length
      ? `<span class="adm-tag ok">Sent to ${esc(sentTo.map((s) => s.service).join(", "))}</span>`
      : buffer && r.public
        ? `<form method="post" action="/op/admin/clips/shorts"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm primary">Send to TikTok, YouTube, Instagram</button></form>`
        : buffer
          ? ""
          : '<a href="/admin/settings" class="btn sm ghost">Connect Buffer for TikTok and YouTube</a>';
  const stats =
    r.x_id && (r.x_views !== null || r.x_reposts !== null)
      ? `<div class="cc-stats"><span><b>${r.x_views ?? "?"}</b> views</span><span><b>${r.x_reposts ?? 0}</b> reposts</span><span><b>${r.x_replies ?? 0}</b> replies</span><span><b>${r.x_likes ?? 0}</b> likes</span></div>`
      : "";
  const note = (label: string, text: string | null | undefined) =>
    text && !/^none\.?$/i.test(text)
      ? `<div class="cc-note"><div class="cc-note-k">${esc(label)}</div><p>${esc(text)}</p></div>`
      : "";
  const notes = [
    note(r.segments ? "Why the editor cut it" : "Why Claude chose it", r.why),
    note("Could mislead if", r.risk),
    note("What the record shows", r.context),
  ].join("");
  const files = r.clip_key
    ? `<div class="cc-files"><a href="/clips/${r.id}" class="ulink">The page</a><a href="/clips/${r.id}.mp4" download="canopticon-clip-${r.id}.mp4" class="ulink">Wide video</a>${r.vertical_key ? `<a href="/clips/${r.id}-v.mp4" download="canopticon-clip-${r.id}-vertical.mp4" class="ulink">Vertical video</a>` : ""}</div>`
    : "";
  return `<article class="adm-card cc" id="${id}">
<div class="cc-top"><div class="cc-media">${video}</div><div class="cc-info"><div class="cc-tags"><span class="adm-tag${r.public && r.clip_key ? " ok" : r.status === "failed" ? " bad" : ""}">${esc(status)}</span><span class="adm-tag">${esc(KIND_WORDS[r.kind ?? "clip"] ?? "Clip")}</span><span class="adm-k">${esc(dayWords(r.day))}${r.clip_start !== null && r.clip_end !== null ? `, ${span(r.clip_end - r.clip_start)}` : ""}${stretches(r) > 1 ? `, ${stretches(r)} stretches` : ""}</span></div>
<h3 class="cc-h">${r.clip_key ? `<a href="/clips/${r.id}">${esc(clipHeadline(r))}</a>` : esc(clipHeadline(r))}</h3>
${r.dek ? `<p class="cc-dek">${esc(r.dek)}</p>` : ""}
${who ? `<p class="adm-k">${esc(who)}</p>` : ""}
${files}${stats}</div></div>
${r.error ? `<div class="adm-flash bad">${esc(r.error)}</div>` : ""}
<form method="post" action="/op/admin/clips/save" class="cc-post" data-share><input type="hidden" name="id" value="${r.id}">
<div class="sh-l"><label for="${id}-t">The post</label><span class="sh-c" data-count-out>${post.length} of 280</span></div>
<textarea id="${id}-t" name="text" rows="3" spellcheck="true" data-count>${esc(post)}</textarea>
<div class="cc-acts"><button type="submit" class="btn sm">Save</button><button type="button" class="btn sm" data-copy-target="${id}-t">Copy</button><span class="cc-gap"></span>${xAct}</div></form>
${shortsAct ? `<div class="cc-acts cc-shorts"><span class="adm-k">Shorts</span><span class="cc-gap"></span>${shortsAct}</div>` : ""}
${notes ? `<div class="cc-notes">${notes}</div>` : ""}
<div class="cc-more">${pageForm(r)}
<details class="sh-long"><summary>Trim</summary><form method="post" action="/op/admin/clips/recut" class="ca-trim"><input type="hidden" name="id" value="${r.id}"><label>Start <input type="number" name="from" value="0" step="0.5" size="4"> s</label><label>End <input type="number" name="to" value="0" step="0.5" size="4"> s</label><button type="submit" class="btn sm">Cut again</button><span class="ca-hint">Seconds to move each end; minus is earlier.</span></form></details>
<details class="sh-long"><summary>The words, and how it was found</summary><p class="ca-p">${esc(r.text)}</p><p class="ca-p">${esc(list(r.reasons).join("; "))}</p><p class="ca-p">${esc(r.source_title)}, ${mmss(r.start_s)} to ${mmss(r.end_s)} by the captions${r.lag_s !== null ? `; captions trailed the speech by ${r.lag_s.toFixed(1)} s` : ""}.</p></details>
<details class="sh-long"><summary>More</summary><div class="cc-acts"><form method="post"><input type="hidden" name="id" value="${r.id}">${r.public ? `<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/hide">Take it off the site</button>` : r.clip_key ? `<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/show">Put it on the site</button>` : ""}<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form><form method="post" action="/op/admin/start"><input type="hidden" name="kind" value="article"><input type="hidden" name="text" value="${esc(storySeed(r))}"><button type="submit" class="btn sm ghost">Start a story from it</button></form></div></details></div>
</article>`;
}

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

/** A cut the editor planned and has not made yet. */
function plannedRow(r: ClipRow): string {
  const n = stretches(r);
  let secs = 0;
  try {
    secs = (JSON.parse(r.segments || "[]") as Array<{ from: number; to: number }>).reduce(
      (t, g) => t + (g.to - g.from),
      0,
    );
  } catch {}
  return `<li class="cd"><div class="cd-main"><div class="cd-h"><span class="adm-tag">${esc(KIND_WORDS[r.kind ?? "clip"] ?? "Clip")}</span><strong>${esc(clipHeadline(r))}</strong><span class="adm-k">about ${span(secs)}${n > 1 ? `, ${n} stretches` : ""}</span></div>${r.dek ? `<p class="cd-q">${esc(r.dek)}</p>` : ""}${r.why ? `<p class="cd-why">${esc(r.why)}</p>` : ""}${r.risk && !/^none\.?$/i.test(r.risk) ? `<p class="cd-why">Could mislead if: ${esc(r.risk)}</p>` : ""}</div><div class="cd-side"><form method="post"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/cut-planned">Cut it now</button><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form></div></li>`;
}

/** The clipper's connections (Claude, Apify, X), shown on Settings. */
export function clipConnections(a: Pick<ClipsAdminArgs, "claude" | "apify" | "x">): string {
  const apify = a.apify
    ? `<li class="sh-acc"><span class="cl-mark on" aria-hidden="true">✓</span><span class="sh-acc-n"><strong>Apify</strong> token ending ${esc(a.apify)}</span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="apify_token"><button type="submit" class="btn sm ghost">Remove</button></form></li>`
    : `<li class="sh-acc"><span class="cl-mark" aria-hidden="true">–</span><details class="sh-con"><summary><strong>Apify</strong> is not connected, so CPAC is skipped. <span class="ulink">Connect it</span></summary><p class="cl-p">In Apify, open <strong>Settings → API &amp; Integrations</strong> and copy your personal API token. CPAC transcripts cost about half a cent to two and a half cents a video, and video about $0.008 a minute; the clipper stops for the day at $1.</p><form method="post" action="/op/admin/clips/keys/apify" class="cl-keyform" autocomplete="off"><input name="token" type="password" placeholder="apify_api_…" required spellcheck="false" autocomplete="off"><button type="submit" class="btn primary">Connect and test</button></form></details></li>`;
  const x = a.x
    ? `<li class="sh-acc"><span class="cl-mark on" aria-hidden="true">✓</span><span class="sh-acc-n"><strong>X</strong> posts as <code>@${esc(a.x)}</code></span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="x_keys"><button type="submit" class="btn sm ghost">Disconnect</button></form></li>`
    : `<li class="sh-acc"><span class="cl-mark" aria-hidden="true">–</span><details class="sh-con"><summary><strong>X</strong> is not connected, so clips are downloaded and posted by hand. <span class="ulink">Connect it</span></summary><p class="cl-p">At <strong>developer.x.com</strong>, create a project and an app, set the app's permissions to <strong>Read and write</strong>, buy a few dollars of API credit, then under <strong>Keys and tokens</strong> copy the API key and secret, and generate the access token and secret. A post costs about 1.5 cents.</p><form method="post" action="/op/admin/clips/keys/x" class="cl-keyform" autocomplete="off"><input name="apiKey" type="text" placeholder="API key" required spellcheck="false" autocomplete="off"><input name="apiSecret" type="password" placeholder="API key secret" required autocomplete="off"><input name="token" type="text" placeholder="Access token" required spellcheck="false" autocomplete="off"><input name="tokenSecret" type="password" placeholder="Access token secret" required autocomplete="off"><button type="submit" class="btn primary">Connect and test</button></form></details></li>`;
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
  const stats = `<div class="adm-stats">${stat("Spent today", money(spent), m.spentToday.map((s) => `${s.what} ${money(s.cents)}`).join(", "))}${stat("This month", money(m.spentMonth))}${stat("Cut this week", String(cut), m.week.map((w) => `${w.party ?? "not named"} ${w.n}`).join(", "))}${stat("Recordings read", String(m.sources.filter((s) => s.status === "read").length), "since yesterday")}</div>`;
  const sources = m.sources.length
    ? `<section class="adm-card"><h2>Recordings since yesterday</h2><ul class="cd-src">${m.sources
        .map(
          (s) =>
            `<li><span>${esc(s.title)}</span><span class="adm-k">${esc(s.source === "parlvu" ? "ParlVU" : "CPAC")}, ${esc(s.day)}</span><span class="adm-tag${s.status === "read" ? " ok" : s.status === "failed" ? " bad" : ""}">${esc(s.status)}</span></li>`,
        )
        .join("")}</ul></section>`
    : "";
  const actions = `<a href="/videos" class="btn sm ghost">The public page</a><form method="post" action="/op/admin/clips/check"><button type="submit" class="btn sm">Check for recordings</button></form><form method="post" action="/op/admin/clips/plan"><button type="submit" class="btn sm primary">Plan the latest Question Period</button></form>`;
  const planned = m.planned.length
    ? `<h2 class="adm-sec">Planned, not cut yet <span class="adm-k">${m.planned.length}</span></h2>
<section class="adm-card cd-card"><ol class="cd-list">${m.planned.map(plannedRow).join("")}</ol><form method="post" action="/op/admin/clips/cut-planned" class="cc-acts"><span class="cc-gap"></span><button type="submit" class="btn sm">Cut the next three</button></form></section>`
    : "";
  const body = `${adminHead("Clips", "After each Question Period, Claude reads the whole session and plans every cut worth making: clips of about a minute, whole exchanges, and threads that follow one subject through the session. Each check cuts a few and puts them on the site. Nothing posts until you press a button.", actions)}${note}
${stats}
${m.day?.note ? `<p class="adm-q cc-last">Last single pick: ${esc(m.day.note)}</p>` : ""}
${planned}
<h2 class="adm-sec">Cut</h2>
${m.chosen.length ? m.chosen.map((r) => chosenCard(r, a.x, a.buffer)).join("") : '<section class="adm-card"><p class="adm-q">Nothing cut yet.</p></section>'}
<h2 class="adm-sec">Moments found by rule <span class="adm-k">${m.candidates.length}</span></h2>
${m.candidates.length ? `<section class="adm-card cd-card"><ol class="cd-list">${m.candidates.map(candidateRow).join("")}</ol></section>` : '<section class="adm-card"><p class="adm-q">None since yesterday.</p></section>'}
${sources}`;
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
