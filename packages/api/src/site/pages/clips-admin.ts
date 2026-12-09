// /admin/clips (2026-12-08): the clipper's desk. Today's chosen clip with its
// video, the post Claude wrote (editable), why it was chosen and what could
// make it unfair; the other candidates, any of which can be cut instead; the
// recordings read; what was spent; the keys. Nothing posts until a button.

import type { AdminClips, ClipRow } from "../../clips/data";
import { clipHeadline, clipTitle, speakerParts, turnsOf } from "../../clips/data";
import { esc, shell } from "../layout";
import { adminFrame } from "./admin-frame";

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

function chosenCard(r: ClipRow, xHandle: string | null, buffer = false): string {
  const id = `c-${r.id}`;
  const post = r.post ?? r.quote ?? "";
  const video = r.clip_key
    ? `<video controls playsinline preload="metadata" poster="/clips/${r.id}.jpg" src="/clips/${r.id}.mp4" class="ca-v"></video>`
    : "";
  const xBtn = r.x_url
    ? `<a href="${esc(r.x_url)}" class="btn sm" rel="noopener">See it on X</a>`
    : xHandle && r.clip_key
      ? `<button type="submit" class="btn sm primary" formaction="/op/admin/clips/post">Post to X as @${esc(xHandle)}</button>`
      : r.clip_key
        ? `<a href="/clips/${r.id}.mp4" download="canopticon-clip-${r.id}.mp4" class="btn sm primary">Download</a><a href="https://x.com/intent/post?text=${encodeURIComponent(post)}" class="btn sm" target="_blank" rel="noopener" data-intent="https://x.com/intent/post?text=">Open X with the post</a>`
        : "";
  let sentTo: Array<{ service: string }> = [];
  try {
    sentTo = JSON.parse(r.buffer_sent || "[]") as typeof sentTo;
  } catch {}
  const tall = r.vertical_key
    ? `<div class="sh-row"><a href="/clips/${r.id}-v.mp4" download="canopticon-clip-${r.id}-vertical.mp4" class="btn sm">Download the vertical version</a>${
        sentTo.length
          ? `<span class="cl-note">Sent through Buffer to ${esc(sentTo.map((s) => s.service).join(", "))}.</span>`
          : buffer && r.public
            ? `<form method="post" action="/op/admin/clips/shorts"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm primary">Send to TikTok, YouTube and Instagram</button></form>`
            : buffer
              ? ""
              : '<span class="cl-note">Connect Buffer in <a href="/admin/settings" class="ulink">Settings</a> to send it to TikTok, YouTube and Instagram.</span>'
      }</div>`
    : "";
  const stats =
    r.x_id && (r.x_views !== null || r.x_reposts !== null)
      ? `<p class="ca-stats">On X: ${r.x_views ?? "?"} views, ${r.x_reposts ?? 0} reposts, ${r.x_replies ?? 0} replies, ${r.x_likes ?? 0} likes.</p>`
      : "";
  return `<article class="ca-c" id="${id}">
<div class="sh-k">${esc(r.status === "failed" ? "Cutting failed" : r.status === "chosen" ? "Chosen, not cut yet" : r.public ? "On the site" : "Off the site")}, ${esc(r.day)}</div>
<h3 class="sh-t">${r.clip_key ? `<a href="/clips/${r.id}">${esc(clipTitle(r))}</a>` : esc(clipTitle(r))}</h3>
${video}
${r.error ? `<div class="cl-result bad">${esc(r.error)}</div>` : ""}
<form method="post" action="/op/admin/clips/save" class="sh-f" data-share><input type="hidden" name="id" value="${r.id}">
<div class="sh-l"><label for="${id}-t">The post</label><span class="sh-c" data-count-out>${post.length} of 280</span></div>
<textarea id="${id}-t" name="text" rows="4" spellcheck="true" data-count>${esc(post)}</textarea>
<div class="sh-row"><button type="submit" class="btn sm">Save the post</button>${xBtn}<button type="button" class="btn sm" data-copy-target="${id}-t">Copy</button></div></form>
${tall}${stats}
${r.why ? `<p class="ca-p"><strong>Why this one.</strong> ${esc(r.why)}</p>` : ""}
${r.risk && !/^none\.?$/i.test(r.risk) ? `<p class="ca-p"><strong>Could mislead if.</strong> ${esc(r.risk)}</p>` : ""}
${r.context ? `<p class="ca-p"><strong>What the record shows.</strong> ${esc(r.context)}</p>` : ""}
${pageForm(r)}
<details class="sh-long"><summary>The words, and how it was found</summary><p class="ca-p">${esc(r.text)}</p><p class="ca-p">${esc(list(r.reasons).join("; "))}</p><p class="ca-p">${esc(r.source_title)}, ${mmss(r.start_s)} to ${mmss(r.end_s)} by the captions${r.lag_s !== null ? `; captions trailed the speech by ${r.lag_s.toFixed(1)} s` : ""}.</p></details>
<form method="post" action="/op/admin/clips/recut" class="ca-trim"><input type="hidden" name="id" value="${r.id}"><label>Start <input type="number" name="from" value="0" step="0.5" size="4"> s</label><label>End <input type="number" name="to" value="0" step="0.5" size="4"> s</label><button type="submit" class="btn sm">Cut again</button><span class="ca-hint">Seconds to move each end; minus is earlier.</span></form>
<form method="post" class="sh-done"><input type="hidden" name="id" value="${r.id}">${r.public ? `<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/hide">Take it off the site</button>` : r.clip_key ? `<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/show">Put it on the site</button>` : ""}<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form>
<form method="post" action="/op/admin/start" class="sh-done"><input type="hidden" name="kind" value="article"><input type="hidden" name="text" value="${esc(storySeed(r))}"><button type="submit" class="btn sm ghost">Start a story from it</button></form>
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
  return `<details class="sh-long"><summary>The page: ${esc(clipHeadline(r))}</summary>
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
  return `<li class="ca-cand"><div class="ca-cand-h"><strong>${esc(r.speaker ?? "Speaker not named")}</strong>${r.party ? `, ${esc(r.party)}` : ""}. ${esc(r.source_title)}, ${mmss(r.start_s)}, about ${Math.round(r.end_s - r.start_s)} s. Score ${r.score.toFixed(1)}.</div><p class="ca-p">“${esc(r.quote ?? r.text.slice(0, 200))}”</p><p class="ca-why">${esc(list(r.reasons).join("; "))}</p><form method="post" class="ca-row"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm" formaction="/op/admin/clips/choose">Cut this one</button><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/dismiss">Dismiss</button></form></li>`;
}

/** The clipper's connections (Claude, Apify, X), shown on Settings. */
export function clipConnections(a: Pick<ClipsAdminArgs, "claude" | "apify" | "x">): string {
  const apify = a.apify
    ? `<li class="sh-acc"><span class="cl-mark on" aria-hidden="true">✓</span><span class="sh-acc-n"><strong>Apify</strong> token ending ${esc(a.apify)}</span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="apify_token"><button type="submit" class="btn sm ghost">Remove</button></form></li>`
    : `<li class="sh-acc"><span class="cl-mark" aria-hidden="true">–</span><details class="sh-con"><summary><strong>Apify</strong> is not connected, so CPAC is skipped. <span class="ulink">Connect it</span></summary><p class="cl-p">In Apify, open <strong>Settings → API &amp; Integrations</strong> and copy your personal API token. CPAC transcripts cost about half a cent to two and a half cents a video, and video about $0.008 a minute; the clipper stops for the day at $1.</p><form method="post" action="/op/admin/clips/keys/apify" class="cl-keyform" autocomplete="off"><input name="token" type="password" placeholder="apify_api_…" required spellcheck="false" autocomplete="off"><button type="submit" class="btn primary">Connect and test</button></form></details></li>`;
  const x = a.x
    ? `<li class="sh-acc"><span class="cl-mark on" aria-hidden="true">✓</span><span class="sh-acc-n"><strong>X</strong> posts as <code>@${esc(a.x)}</code></span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="x_keys"><button type="submit" class="btn sm ghost">Disconnect</button></form></li>`
    : `<li class="sh-acc"><span class="cl-mark" aria-hidden="true">–</span><details class="sh-con"><summary><strong>X</strong> is not connected, so clips are downloaded and posted by hand. <span class="ulink">Connect it</span></summary><p class="cl-p">At <strong>developer.x.com</strong>, create a project and an app, set the app's permissions to <strong>Read and write</strong>, buy a few dollars of API credit, then under <strong>Keys and tokens</strong> copy the API key and secret, and generate the access token and secret. A post costs about 1.5 cents.</p><form method="post" action="/op/admin/clips/keys/x" class="cl-keyform" autocomplete="off"><input name="apiKey" type="text" placeholder="API key" required spellcheck="false" autocomplete="off"><input name="apiSecret" type="password" placeholder="API key secret" required autocomplete="off"><input name="token" type="text" placeholder="Access token" required spellcheck="false" autocomplete="off"><input name="tokenSecret" type="password" placeholder="Access token secret" required autocomplete="off"><button type="submit" class="btn primary">Connect and test</button></form></details></li>`;
  return `<ul class="sh-accs"><li class="sh-acc"><span class="cl-mark${a.claude ? " on" : ""}" aria-hidden="true">${a.claude ? "✓" : "–"}</span><span class="sh-acc-n"><strong>Claude</strong> ${a.claude ? "chooses the day's clip" : 'is not connected; connect it on <a href="/admin/claude" class="ulink">the Claude page</a>'}</span></li>${apify}${x}</ul>`;
}

export function renderClipsAdmin(a: ClipsAdminArgs): string {
  const { m } = a;
  const note = a.flash.error
    ? `<div class="cl-result bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="cl-result ok">${esc(a.flash.done)}</div>`
      : "";
  const spent = m.spentToday.reduce((s, x) => s + x.cents, 0);
  const week = m.week.length
    ? `Cut in the last week, by party of the first speaker: ${m.week.map((w) => `${w.party ?? "not named"} ${w.n}`).join(", ")}.`
    : "";
  const sources = m.sources.length
    ? `<details class="sh-sent"><summary>Recordings since yesterday <span class="q-count clear">${m.sources.length}</span></summary><ul class="sh-sent-l">${m.sources
        .map(
          (s) =>
            `<li>${esc(s.title)} (${esc(s.source === "parlvu" ? "ParlVU" : "CPAC")}, ${esc(s.day)}): ${esc(s.status)}${s.note ? `, ${esc(s.note)}` : ""}</li>`,
        )
        .join("")}</ul></details>`
    : "";
  const body = `<div class="cl sh"><div class="d-head"><h1 class="d-h1">Clips</h1><span class="d-links"><a href="/videos" class="ulink">The public page</a></span></div>
<p class="cl-p">One clip a day from ParlVU and CPAC. The schedule reads new recordings at 12:30, 4, 7:30 and 11:45 pm Ottawa time; the first check after 6 pm asks Claude to choose the day's clip, and it is cut and put on the site. Nothing is posted to X until you press a button.</p>
<p class="cl-p">Spent today: ${(spent / 100).toLocaleString("en-CA", { style: "currency", currency: "USD" })}${m.spentToday.length ? ` (${m.spentToday.map((s) => `${s.what} ${(s.cents / 100).toFixed(2)}`).join(", ")})` : ""}. This month: ${(m.spentMonth / 100).toLocaleString("en-CA", { style: "currency", currency: "USD" })}. ${esc(week)}</p>${note}
<div class="sh-row"><form method="post" action="/op/admin/clips/check"><button type="submit" class="btn">Check for new recordings now</button></form><form method="post" action="/op/admin/clips/pick"><button type="submit" class="btn primary">Choose today's clip now</button></form></div>
${m.day ? `<p class="cl-p">${esc(m.day.note ?? "")}</p>` : ""}
<h2 class="cl-h">Chosen clips</h2>
${m.chosen.length ? m.chosen.map((r) => chosenCard(r, a.x, a.buffer)).join("") : '<div class="d-clear">No clip chosen yet.</div>'}
<h2 class="cl-h">Other candidates <span class="q-count${m.candidates.length ? "" : " clear"}">${m.candidates.length}</span></h2>
${m.candidates.length ? `<ol class="ca-cands">${m.candidates.map(candidateRow).join("")}</ol>` : '<div class="d-clear">None since yesterday.</div>'}
${sources}
<p class="cl-p">The keys for Claude, X and Apify are in <a href="/admin/settings" class="ulink">Settings</a>.</p></div>`;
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
