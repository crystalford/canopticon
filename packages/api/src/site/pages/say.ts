// Read it out (2026-12-31, the author: "it should be, as easy as loading up the
// thing. Okay, I see that the script is written for me"): one screen from a
// script to a finished video. The clip plays, his line stands beside it, one
// button records it, and the next clip plays. clips/spoken.ts makes it.

import type { CommentaryRow } from "../../clips/commentary";
import type { Job } from "../../clips/jobs";
import { MUSIC } from "../../clips/montage-make";
import { type Rest, planOf, stackTakes, youParts } from "../../clips/stack";
import { LINE_CENTS, SAY_CENTS } from "../../clips/writer";
import { esc, shell } from "../layout";
import { mmss } from "./video-make";

const MUSIC_NAMES: Record<(typeof MUSIC)[number], string> = {
  dark: "Dark and slow",
  calm: "Calm",
  steady: "Steady pulse",
  urgent: "Fast",
  none: "None",
};

/** How long he takes to say it, in seconds. */
export const speaking = (say: string) => say.split(/\s+/).filter(Boolean).length / 2.5;

export type Panel = "write" | "read" | "make" | "done";

/** Which part of the screen is up. Pure. */
export function panelOf(r: CommentaryRow, job: Job | null): Panel {
  const plan = planOf(r);
  const live = job && (job.status === "queued" || job.status === "running") ? job.kind : "";
  const mine = youParts(plan);
  if (live === "script" || !mine.length) return "write";
  if (live === "montage" || live === "commentary") return "make";
  if (r.status === "failed") return "make";
  return r.status === "done" && r.out_id ? "done" : "read";
}

/** What the screen needs to know as things happen. */
export function stateOf(a: {
  r: CommentaryRow;
  job: Job | null;
  film: Map<string, string>;
  sound?: { url: string; at: number } | null;
}) {
  const { r, job } = a;
  const live = job && (job.status === "queued" || job.status === "running");
  const v = encodeURIComponent(r.updated_at ?? "");
  // The sound of the film being made now, not of the one before it.
  const began = Date.parse(`${(job?.created_at ?? "").replace(" ", "T")}Z`) || 0;
  return {
    panel: panelOf(r, job),
    ...(live ? { stage: job.stage ?? "Starting", pct: Math.round(job.pct ?? 0) } : {}),
    film: Object.fromEntries(a.film),
    ...(a.sound && (!live || a.sound.at >= began) ? { sound: a.sound.url } : {}),
    ...(r.out_id && r.status === "done"
      ? {
          tall: `/clips/rec/${r.token}/out-v.mp4?v=${v}`,
          wide: `/clips/rec/${r.token}/out.mp4?v=${v}`,
        }
      : {}),
    ...(r.status === "failed" && r.error ? { error: r.error } : {}),
  };
}

const rest = (x: Rest) =>
  /^https:/.test(x.url)
    ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>`
    : esc(x.title);

export function renderSay(a: {
  r: CommentaryRow;
  job: Job | null;
  film: Map<string, string>;
  sound?: { url: string; at: number } | null;
  /** What to look at in a line before he says it (writer.ts, checksOn). */
  checks?: Map<string, string[]>;
}): string {
  const { r } = a;
  const plan = planOf(r);
  const takes = stackTakes(r);
  const state = stateOf(a);
  let clips: Array<{ id: string; who: string; said: string; at: string }> = [];
  const lines = plan.parts.flatMap((p) => {
    if (p.kind === "turn") {
      const who = p.shot.who[0];
      clips.push({
        id: p.shot.id,
        who: who?.name ?? "",
        said: p.shot.caps.map((c) => c.text).join(" "),
        at: "",
      });
      return [];
    }
    if (p.kind !== "you") return [];
    const t = takes.find((x) => x.part === p.id);
    const show = p.look === "show" ? p.show : undefined;
    const line = {
      id: p.id,
      say: p.say,
      clips,
      rests: (p.rests ?? []).slice(0, 3).map(rest).join(", "),
      check: (a.checks?.get(p.id) ?? []).join(" "),
      show:
        show?.kind === "chart"
          ? `Chart: ${show.title || show.items[0]?.label || ""}`
          : show?.kind === "quote"
            ? `On screen: “${show.quote}”`
            : "",
      took: t ? Math.max(1, Math.round(t.to - t.from)) : 0,
      take: t
        ? `/clips/rec/${r.token}/rec/${t.rec}.${/webm/.test(plan.recs[t.rec]?.mime ?? "") ? "webm" : "mp4"}`
        : "",
    };
    clips = [];
    return [line];
  });
  const data = JSON.stringify({ id: r.id, title: plan.title, lines, state }).replace(
    /</g,
    "\\u003c",
  );
  const failed = !lines.length && plan.note?.error;
  const music = plan.mt?.music ?? "dark";
  const btn = (attr: string, label: string, cls = "") =>
    `<button type="button" class="sy-b${cls}" ${attr}>${label}</button>`;
  const body = `<div class="sy" data-say-it="${esc(data)}">
<header class="sy-top"><a class="sy-x" href="/admin/studio" aria-label="Back to the Studio"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><h1>${esc(plan.title)}</h1><a class="sy-e" href="/admin/videos/${r.id}">Change the script</a></header>

<section class="sy-p sy-wait" data-panel="write" hidden><div><h2 data-w-h>${failed ? "The script was not written" : "Writing your script"}</h2><p data-w-s>${failed ? esc(plan.note?.error ?? "") : "The clips are read, what they claim is looked up, then your lines are written. About three minutes, and you can leave this page."}</p>${failed ? `<form method="post" action="/op/admin/say/${r.id}/write"><button class="sy-b go" type="submit">Try again, about ${SAY_CENTS} cents</button></form>` : '<div class="sy-bar"><i data-fill></i></div><p class="sy-k" data-stage></p>'}</div></section>

<section class="sy-p sy-read" data-panel="read" hidden>
<nav class="sy-seg" data-seg aria-label="Your lines"></nav>
<div class="sy-two">
<div class="sy-clip"><div class="sy-v"><video data-clip playsinline preload="auto"></video><div class="sy-nov" data-nov><p data-nov-t></p></div><button type="button" class="sy-big" data-play aria-label="Play the clip"><svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor" aria-hidden="true"><path d="M8 5.200v13.600L19 12z"/></svg></button></div><p class="sy-who"><b data-who></b><span data-said></span></p></div>
<div class="sy-line"><label class="sy-k" for="sy-say" data-n></label><textarea id="sy-say" class="sy-say" data-words rows="3" spellcheck="true"></textarea><p class="sy-warn" data-check hidden></p><p class="sy-k" data-show hidden></p><p class="sy-k sy-rests" data-rests hidden></p><p class="sy-alt"><button type="button" class="sy-a" data-other>Write this line another way</button><span class="sy-k">about ${LINE_CENTS} cents</span></p></div>
</div>
<div class="sy-ctl"><p class="sy-msg" data-msg role="status"></p><div class="sy-keys">${btn("data-hear hidden", "Listen")}<button type="button" class="sy-rec" data-rec><svg viewBox="0 0 88 88" aria-hidden="true"><circle class="sy-ring" cx="44" cy="44" r="40"/><circle class="sy-lvl" cx="44" cy="44" r="40" data-lvl/></svg><i></i><span class="vh" data-rec-t>Record</span></button>${btn("data-next hidden", "Next", " go")}</div><p class="sy-k sy-rl" data-rl>Record</p><p class="sy-k sy-kbd">Space records and stops. Enter goes on. P plays the clip. The arrows move between lines.</p></div>
<div class="sy-mic"><label class="vh" for="sy-mic">Microphone</label><select id="sy-mic" data-mic hidden></select></div>
</section>

<section class="sy-p sy-make" data-panel="make" hidden><div><h2 data-m-h>Making your video</h2><p data-m-s>The sound is ready first, so you can listen while the pictures are drawn. A two-minute video takes about six minutes, and you can leave this page.</p><div class="sy-bar" data-m-bar><i data-fill></i></div><p class="sy-k" data-stage></p><div class="sy-snd" data-snd hidden><p>Your sound is ready.</p><audio controls preload="metadata" data-audio></audio></div><div class="sy-row" data-m-again hidden>${btn("data-make", "Make it again", " go")}${btn("data-back", "Back to your lines")}</div></div></section>

<section class="sy-p sy-done" data-panel="done" hidden><div class="sy-out"><video controls playsinline preload="metadata" data-out></video></div><div class="sy-act"><h2>Your video is ready</h2>
<div class="sy-row"><a class="sy-b go" data-dl="tall" download>Download for TikTok</a><a class="sy-b" data-dl="wide" download>Download wide</a></div>
<div class="sy-row sy-shape" role="group" aria-label="Which shape to watch">${btn('data-see="tall" aria-pressed="true"', "Watch tall")}${btn('data-see="wide" aria-pressed="false"', "Watch wide")}</div>
${plan.note?.point ? `<div class="sy-post"><p class="sy-k">Words to post with it</p><p data-post>${esc(plan.note.point)}</p>${btn("data-copy", "Copy")}</div>` : ""}
<div class="sy-fix"><h3>Change something</h3><ol data-fix></ol><div class="sy-mus"><label for="sy-mus">Music</label><select id="sy-mus" data-music>${MUSIC.map((m) => `<option value="${m}"${m === music ? " selected" : ""}>${MUSIC_NAMES[m]}</option>`).join("")}</select></div><div class="sy-row">${btn("data-make", "Make it again")}</div></div>
<p class="sy-k">${r.out_id ? `Nothing is posted. <a href="/admin/clips/${r.out_id}">Put it on the site or share it</a>` : ""}</p></div></section>
<noscript><p class="sy-p">Recording needs JavaScript.</p></noscript></div><script defer src="/say.js"></script>`;
  return shell({
    title: plan.title,
    description: plan.title,
    path: `/admin/say/${r.id}`,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "sy-page",
    body,
  });
}

/** The top of the Studio: what is written and waiting to be read, or a story to
 *  have written. */
export function todayCard(a: {
  waiting: Array<{ r: CommentaryRow; pic: string; writing: boolean }>;
  stories: Array<{ story: string; clip: string; headline: string; n: number }>;
}): string {
  const w = a.waiting
    .map(({ r, pic, writing }, i) => {
      const plan = planOf(r);
      const mine = youParts(plan);
      const got = new Set(stackTakes(r).map((t) => t.part));
      const left = mine.filter((p) => !got.has(p.id)).length;
      const s = plan.parts.reduce(
        (n, p) =>
          n +
          (p.kind === "turn"
            ? p.shot.to - p.shot.from
            : p.kind === "clip"
              ? p.to - p.from
              : speaking(p.say)),
        0,
      );
      const where = writing
        ? "Being written now"
        : !mine.length
          ? "Not written yet"
          : left
            ? `${left === mine.length ? `${mine.length} ${mine.length === 1 ? "line" : "lines"} to read` : `${left} of ${mine.length} lines left to read`}, about ${mmss(s)}`
            : "Every line read";
      return `<article class="td${i ? " small" : ""}">${pic ? `<img src="${pic}" alt="">` : ""}<div><h3>${esc(plan.title)}</h3>${plan.note?.point ? `<p>${esc(plan.note.point)}</p>` : ""}<p class="adm-k">${where}</p><a class="btn${i ? "" : " primary big"}" href="/admin/say/${r.id}">${writing ? "See how far it is" : left === mine.length ? "Start reading" : left ? "Carry on" : "Open it"}</a></div></article>`;
    })
    .join("");
  const pick = a.stories
    .map(
      (s, i) =>
        `<label class="td-s"><input type="radio" name="pick" value="${esc(s.story ? `story:${s.story}` : `clip:${s.clip}`)}"${i ? "" : " checked"}><img src="/clips/${s.clip}.jpg" alt="" loading="lazy"><span><b>${esc(s.story || s.headline)}</b><span>${s.story && s.headline !== s.story ? esc(s.headline) : ""}${s.n > 1 ? `${s.story && s.headline !== s.story ? ". " : ""}${s.n} clips` : ""}</span></span></label>`,
    )
    .join("");
  const form = `<form method="post" action="/op/admin/say/new" class="td-f">${pick ? `<fieldset><legend>In the news</legend><div class="td-ss">${pick}<label class="td-s own"><input type="radio" name="pick" value=""><span><b>Something else</b><span>Say what it is about below</span></span></label></div></fieldset>` : ""}<div class="td-t"><label for="td-take">What you think, or what it is about</label><textarea id="td-take" name="take" class="st-text" rows="2" maxlength="1200" placeholder="${pick ? "Leave it empty and the point is found in the clips" : "It looks for clips that say these words"}"></textarea></div><div class="td-go"><fieldset class="td-l"><legend class="vh">How long</legend>${[
    [1, "1 minute"],
    [2, "2 minutes"],
    [5, "5 minutes"],
    [10, "10 minutes"],
  ]
    .map(
      ([v, l]) =>
        `<label class="vn-o"><input type="radio" name="minutes" value="${v}"${v === 2 ? " checked" : ""}><span>${l}</span></label>`,
    )
    .join(
      "",
    )}</fieldset><button type="submit" class="btn${w ? "" : " primary big"}">Write my script</button></div><p class="adm-k">About three minutes and ${SAY_CENTS} cents of your Claude credit. What they claim is looked up first.</p></form>`;
  return `<section class="td-w">${w}${w ? `<details class="td-more"><summary>Write another one</summary>${form}</details>` : `<h2 class="sec-h">Today's video</h2><p class="td-in">Pick a story. You get the clips and your lines, and you read them into your microphone.</p>${form}`}</section>`;
}
