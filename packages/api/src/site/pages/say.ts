// Read it out (2026-12-31, the author: "it should be, as easy as loading up the
// thing. Okay, I see that the script is written for me"): one screen from a
// script to a finished video. The clip plays, his line stands beside it, one
// button records it, and the next clip plays. clips/spoken.ts makes it.

import type { CommentaryRow } from "../../clips/commentary";
import type { Job } from "../../clips/jobs";
import { FILM_STYLES, type FilmStyle, MUSIC } from "../../clips/montage-make";
import { showWords } from "../../clips/shows";
import type { Waiting } from "../../clips/spoken";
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

/** The looks, as he picks between them: a name, its ground, its mark, its type. */
const STYLE_NAMES: Record<FilmStyle, [string, string]> = {
  night: ["Night", "Colour, with red"],
  ink: ["Ink", "Black and white, with green"],
  paper: ["Paper", "Grey, with book type"],
  deep: ["Deep", "Dark blue, with cyan"],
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
  /** When the finished video was made. */
  madeAt?: number;
  /** When each line of his is heard in the finished video, in seconds. */
  when?: Map<string, { at: number; to: number }>;
}): string {
  const { r } = a;
  const plan = planOf(r);
  const takes = stackTakes(r);
  const state = stateOf(a);
  let clips: Array<{ id: string; who: string; said: string; s: number }> = [];
  const lines = plan.parts.flatMap((p) => {
    if (p.kind === "turn") {
      const who = p.shot.who[0];
      clips.push({
        id: p.shot.id,
        who: who?.name ?? "",
        said: p.shot.caps.map((c) => c.text).join(" "),
        s: Math.round((p.shot.to - p.shot.from) * 10) / 10,
      });
      return [];
    }
    if (p.kind !== "you") return [];
    const t = takes.find((x) => x.part === p.id);
    const file = (n: number) =>
      `/clips/rec/${r.token}/rec/${n}.${/webm/.test(plan.recs[n]?.mime ?? "") ? "webm" : "mp4"}`;
    // Every take of it, oldest first; the one kept before takes were kept has
    // only its place in the video.
    const all = plan.recs.flatMap((x, n) =>
      x.part === p.id || n === t?.rec
        ? [
            {
              rec: n,
              s: Math.max(1, Math.round(n === t?.rec ? t.to - t.from : (x.seconds ?? 1))),
              wave: x.wave ?? "",
              flaw: x.flaw ?? "",
              url: file(n),
              cam: /^video\//.test(x.mime),
              on: n === t?.rec,
            },
          ]
        : [],
    );
    const show = p.look === "show" ? p.show : undefined;
    const line = {
      id: p.id,
      say: p.say,
      ways: [...new Set([p.wrote ?? p.say, ...(p.alts ?? [])])].filter(Boolean),
      at: a.when?.get(p.id)?.at ?? 0,
      to: a.when?.get(p.id)?.to ?? 0,
      clips,
      back: p.back?.say ?? "",
      beaten: !!p.back?.beaten,
      rests: (p.rests ?? []).slice(0, 3).map(rest).join("<br>"),
      check: (a.checks?.get(p.id) ?? []).join(" "),
      show: show ? showWords(show) : p.over?.length ? "Other footage, over your voice" : "",
      took: t ? Math.max(1, Math.round(t.to - t.from)) : 0,
      takes: all,
    };
    clips = [];
    return [line];
  });
  // Something he has read since the finished video was made.
  const newer = takes.some((t) => Date.parse(plan.recs[t.rec]?.at ?? "") > (a.madeAt ?? 9e15));
  const data = JSON.stringify({ id: r.id, title: plan.title, lines, state, newer }).replace(
    /</g,
    "\\u003c",
  );
  const failed = !lines.length && plan.note?.error;
  const music = plan.mt?.music ?? "dark";
  const style = plan.mt?.style;
  const btn = (attr: string, label: string, cls = "") =>
    `<button type="button" class="sy-b${cls}" ${attr}>${label}</button>`;
  const body = `<div class="sy" data-say-it="${esc(data)}">
<header class="sy-top"><a class="sy-x" href="/admin/studio" aria-label="Back to the Studio"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><h1>${esc(plan.title)}</h1><button type="button" class="sy-a sy-thru" data-all hidden>Play it through</button><a class="sy-a sy-e" href="/admin/videos/${r.id}">Change the script</a><button type="button" class="sy-a" data-del>Delete</button><button type="button" class="sy-b sy-mk" data-make-top hidden>Make the video</button></header>

<section class="sy-p sy-wait" data-panel="write" hidden><div><h2 data-w-h>${failed ? "The script was not written" : "Writing your script"}</h2><p data-w-s>${failed ? esc(plan.note?.error ?? "") : "The clips are read, what they claim is looked up, then your lines are written and read back by someone hearing them for the first time. About four minutes, and you can leave this page."}</p>${failed ? `<form method="post" action="/op/admin/say/${r.id}/write"><button class="sy-b go" type="submit">Try again, about ${SAY_CENTS} cents</button></form>` : '<div class="sy-bar"><i data-fill></i></div><p class="sy-k" data-stage></p>'}</div></section>

<section class="sy-p sy-read" data-panel="read" hidden>
<nav class="sy-seg" data-seg aria-label="Your lines"></nav>
<div class="sy-two">
<div class="sy-left"><div class="sy-clip sy-card"><div class="sy-v"><video data-clip playsinline preload="auto"></video><div class="sy-nov" data-nov><p data-nov-t></p></div><button type="button" class="sy-big" data-play aria-label="Play the clip"><svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor" aria-hidden="true"><path d="M8 5.200v13.600L19 12z"/></svg></button><div class="sy-me" data-me-w hidden><video data-me muted playsinline aria-label="Your camera"></video><video data-take playsinline hidden></video></div></div><p class="sy-who"><b data-who></b><span data-said></span></p></div>
<div class="sy-card sy-info" data-info><div data-show-w><h3>On screen while you say this</h3><p data-show></p></div><div data-rests-w><h3>Where it comes from</h3><p data-rests></p></div></div></div>
<div class="sy-right"><div class="sy-card sy-line"><div class="sy-lh"><p data-n></p><p class="sy-k" data-took></p></div><div class="sy-say sy-br" data-read></div><textarea aria-label="Your line" class="sy-say" data-words rows="3" spellcheck="true" hidden></textarea><p class="sy-warn" data-back-w hidden></p><div class="sy-acts"><button type="button" class="sy-a" data-edit>Change the words</button><button type="button" class="sy-a" data-ways-b aria-expanded="false" hidden>Other ways to say it</button><button type="button" class="sy-a" data-other title="About ${LINE_CENTS} cents of your Claude credit">Write me another, ${LINE_CENTS}¢</button><button type="button" class="sy-a" data-open data-open-go hidden>Add an opening</button><button type="button" class="sy-a" data-drop hidden>Delete this line</button></div><div class="sy-ways" data-ways role="group" aria-label="Other ways to say it" hidden></div></div>
<div class="sy-card sy-script"><div class="sy-lh"><p>The whole script</p><p class="sy-k" data-long></p><button type="button" class="sy-a" data-again hidden>Read it all again</button></div><div class="sy-list" data-page></div></div></div>
</div>
<div class="sy-ctl"><div class="sy-takes" data-takes role="group" aria-label="Your takes of this line" hidden></div><p class="sy-msg" data-msg role="status"></p><div class="sy-deck"><div class="sy-cam" role="group" aria-label="How you appear"><button type="button" data-cam="0" aria-pressed="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM6 11.500a6 6 0 0 0 12 0M12 17.500V20"/></svg>Voice</button><button type="button" data-cam="1" aria-pressed="false"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.500 7h9A1.500 1.500 0 0 1 15 8.500v7a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 3 15.500v-7A1.500 1.500 0 0 1 4.500 7zM15 11l6-3v8l-6-3"/></svg>Camera</button></div><div class="sy-keys">${btn("data-hear hidden", "Listen")}${btn("data-redo hidden", "Last line again")}<button type="button" class="sy-rec" data-rec><svg viewBox="0 0 88 88" aria-hidden="true"><circle class="sy-ring" cx="44" cy="44" r="40"/><circle class="sy-lvl" cx="44" cy="44" r="40" data-lvl/></svg><i></i><span class="vh" data-rec-t>Record</span></button>${btn("data-next hidden", "Next", " go")}</div><details class="sy-gear"><summary>Microphone<span>&nbsp;and keys</span></summary><div><div class="sy-gh">Microphone<button type="button" class="sy-a sy-gx" data-gear-x>Close</button></div><label class="vh" for="sy-mic" data-mic-l hidden>Microphone</label><select id="sy-mic" data-mic hidden></select><label class="sy-k" for="sy-lens" data-lens-l hidden>Camera</label><select id="sy-lens" data-lens hidden></select><button type="button" class="sy-a" data-try-open>Check your sound</button><dl class="sy-kbd"><dt>Space</dt><dd>record and stop</dd><dt>Enter</dt><dd>next line</dd><dt>P</dt><dd>play the clip</dd><dt>L</dt><dd>listen</dd><dt>E</dt><dd>change the words</dd><dt>C</dt><dd>camera on or off</dd><dt>← →</dt><dd>move between lines</dd></dl></div></details></div><p class="sy-k sy-rl" data-rl>Record</p></div>
</section>

<div class="sy-try" data-try hidden role="dialog" aria-modal="true" aria-labelledby="sy-try-h"><div><h2 id="sy-try-h">Check your sound</h2><p data-try-s>Press start, wait a second, then read this the way you mean to talk:</p><p class="sy-say">Okay, I’m just talking the way I normally talk, so I can hear whether the microphone is picking me up properly.</p><div class="sy-vu" aria-hidden="true"><i data-vu></i></div><ul class="sy-find" data-try-f hidden></ul><audio controls data-try-a hidden></audio><div class="sy-row">${btn("data-try-go", "Start", " go")}${btn("data-try-ok", "Skip")}</div></div></div>

<dialog class="sy-dlg" data-dlg aria-labelledby="sy-dlg-h"><h2 id="sy-dlg-h">Delete this video?</h2><p>The script, everything you recorded for it and the finished video go for good. If it is being made, that stops. The clips stay in your library.</p><p class="sy-msg" data-del-m role="status"></p><div class="sy-row">${btn("data-del-yes", "Delete it for good", " sy-bad")}${btn("data-del-no", "Keep it")}</div></dialog>

<section class="sy-p sy-make" data-panel="make" hidden><div><h2 data-m-h>Making your video</h2><p data-m-s>The sound is ready first, so you can listen while the pictures are drawn. What you read was being drawn while you read the rest, so this is usually a few minutes. You can leave this page.</p><ol class="sy-steps" data-steps><li data-step="sound">The sound</li><li data-step="pictures">The pictures</li><li data-step="join">Put together</li></ol><div class="sy-bar" data-m-bar><i data-fill></i></div><p class="sy-k sy-eta"><span data-stage></span><span data-eta></span></p><div class="sy-row" data-m-live>${btn("data-stop", "Stop, and go back to my lines")}<span data-tell-w hidden>${btn("data-tell", "Tell me when it’s ready")}</span></div><div class="sy-snd" data-snd hidden><p>Your sound is ready.</p><audio controls preload="metadata" data-audio></audio></div><div class="sy-row" data-m-again hidden>${btn("data-make", "Make it again", " go")}${btn("data-back", "Back to your lines")}</div></div></section>

<section class="sy-p sy-done" data-panel="done" hidden><div class="sy-out"><video controls playsinline preload="metadata" data-out></video><div class="sy-strip" data-strip role="group" aria-label="Your lines in the video"></div><div class="sy-at"><p class="sy-k" data-at-n aria-live="polite"></p><p class="sy-at-say" data-at-say></p><div class="sy-row"><button type="button" class="sy-a" data-at-read>Read it again</button><button type="button" class="sy-a" data-at-own hidden>Make this part its own video</button></div><p class="sy-k" data-at-own-k hidden>That makes a second, shorter video: the clip before this line, then your line. This one stays as it is.</p></div></div><div class="sy-act"><h2>Your video is ready</h2>
<div class="sy-row"><a class="sy-b go" data-dl="tall" download>Download for TikTok</a><a class="sy-b" data-dl="wide" download>Download wide</a></div>
<div class="sy-row">${btn("data-reread", "Record my lines again")}</div>
<div class="sy-row sy-shape" role="group" aria-label="Which shape to watch">${btn('data-see="tall" aria-pressed="true"', "Watch tall")}${btn('data-see="wide" aria-pressed="false"', "Watch wide")}</div>
${plan.note?.point ? `<div class="sy-post"><p class="sy-k">Words to post with it</p><p data-post>${esc(plan.note.point)}</p>${btn("data-copy", "Copy")}</div>` : ""}
<div class="sy-open" data-open2 hidden><p>It starts on a clip. Add a line of yours before it, and make it again.</p><button type="button" class="sy-a" data-open-go2>Add an opening</button></div>
<details class="sy-fix"><summary>Change the look or the music</summary><div><fieldset class="sy-looks"><legend>Look</legend>${FILM_STYLES.map((s) => `<label class="sy-lk ${s}"><input type="radio" name="style" value="${s}" data-style${s === style ? " checked" : ""}><span aria-hidden="true"><i>Aa</i></span><b>${STYLE_NAMES[s][0]}</b><small>${STYLE_NAMES[s][1]}</small></label>`).join("")}</fieldset><div class="sy-mus"><label for="sy-mus">Music</label><select id="sy-mus" data-music>${MUSIC.map((m) => `<option value="${m}"${m === music ? " selected" : ""}>${MUSIC_NAMES[m]}</option>`).join("")}</select></div><div class="sy-row">${btn("data-make", "Make it again")}</div></div></details>
<p class="sy-k">${r.out_id ? `Nothing is posted.</p><p><a class="sy-b" href="/admin/clips/${r.out_id}">Put it on the site or share it</a>` : ""}</p></div></section>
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
  waiting: Waiting[];
  stories: Array<{ story: string; clip: string; headline: string; n: number }>;
}): string {
  const w = a.waiting
    .map(({ r, pic, at, pct }, i) => {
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
      const far = pct ? `, ${pct}%` : "";
      const [where, go] =
        at === "ready"
          ? ["Finished. Watch it and download it", "Watch it"]
          : at === "making"
            ? [`Being made${far}`, "See how far it is"]
            : at === "writing"
              ? [`Being written${far}`, "See how far it is"]
              : at === "failed"
                ? ["It was not made", "See what happened"]
                : !mine.length
                  ? ["Not written yet", "Open it"]
                  : left === mine.length
                    ? [
                        `${mine.length} ${left === 1 ? "line" : "lines"} to read, about ${mmss(s)}`,
                        "Start reading",
                      ]
                    : left
                      ? [`${left} of ${mine.length} lines left to read`, "Carry on reading"]
                      : ["Every line read", "Make the video"];
      return `<article class="td${i ? " small" : ""}">${pic ? `<img src="${pic}" alt="">` : ""}<div><h3>${esc(plan.title)}</h3>${plan.note?.point ? `<p>${esc(plan.note.point)}</p>` : ""}<p class="adm-k">${where}</p><a class="btn${i ? "" : " primary big"}" href="/admin/say/${r.id}">${go}</a>${at === "ready" ? ` <a class="btn${i ? "" : " big"}" href="/admin/say/${r.id}#l1">Record my lines again</a>` : ""}<details class="td-del"><summary>Delete</summary><form method="post" action="/op/admin/videos/${r.id}/delete"><p class="adm-k">The script, what you recorded and the finished video go for good.</p><button type="submit" class="btn">Delete it for good</button></form></details></div></article>`;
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
    .join("")}</fieldset><fieldset class="td-l"><legend class="vh">How it sounds</legend>${[
    ["explain", "Explain it"],
    ["straight", "Straight"],
    ["edge", "Sharp"],
    ["roast", "Make fun of it"],
  ]
    .map(
      ([v, l]) =>
        `<label class="vn-o"><input type="radio" name="tone" value="${v}"${v === "edge" ? " checked" : ""}><span>${l}</span></label>`,
    )
    .join(
      "",
    )}</fieldset><button type="submit" class="btn${w ? "" : " primary big"}">Write my script</button></div><p class="adm-k">About four minutes and ${SAY_CENTS} cents of your Claude credit. What they claim is looked up first.</p></form>`;
  return `<section class="td-w">${w}${w ? `<details class="td-more"${a.waiting.some((x) => x.at === "read") ? "" : " open"}><summary>Write another one</summary>${form}</details>` : `<h2 class="sec-h">Today's video</h2><p class="td-in">Pick a story. You get the clips and your lines, and you read them into your microphone.</p>${form}`}</section>`;
}
