// Make a video (2026-12-26, the author's rough mock agreed: "clip, you, clip,
// you"; clips/stack.ts). Three pages: the videos being made; one video, its
// parts in order down the side, the part picked in the middle and more clips of
// the story beside it; and the page he holds in his hand while he records, with
// everything he says in order and three ways to record it: any camera, one file;
// this phone; or his voice only. The recorder and the upload are
// /video-make.js, through the commentary's own upload addresses.

import {
  type CommentaryRow,
  FILE_PART_BYTES,
  PART_BYTES,
  clipCues,
  clipLength,
} from "../../clips/commentary";
import { type ClipRow, clipHeadline } from "../../clips/data";
import {
  type ClipPart,
  type Look,
  type StackPart,
  type StackPlan,
  type StackTake,
  type YouPart,
  planOf,
  stackTakes,
  youParts,
} from "../../clips/stack";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";
import { studioFlash, studioResult } from "./studio";

type Flash = { error?: string | undefined; done?: string | undefined };

export const mmss = (s: number) =>
  `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const pic = (id: string) => `/clips/${id}.jpg`;

const LOOK_NAMES: Record<Look, { name: string; about: string }> = {
  pause: {
    name: "Clip paused, with you",
    about: "The clip stops. You talk above it, or beside it.",
  },
  full: { name: "Just you", about: "You fill the frame." },
  over: { name: "Other footage", about: "Your voice over other clips from the story." },
};

const page = (title: string, path: string, body: string, mainClass = "adm-page") =>
  shell({
    title,
    description: title,
    path,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass,
    body,
  });

const SCRIPT = '<script defer src="/video-make.js"></script>';

/** What a video stands at, in a few words. */
export function standing(r: CommentaryRow): string {
  const plan = planOf(r);
  const mine = youParts(plan);
  const got = new Set(stackTakes(r).map((t) => t.part));
  const said = mine.filter((p) => got.has(p.id)).length;
  const clips = plan.parts.length - mine.length;
  if (!plan.parts.length) return "Nothing in it yet";
  const have = `${some(clips, "clip")}, ${some(mine.length, "part")} for you`;
  if (r.status === "recording") return `${have}. An upload did not finish`;
  if (r.status === "recorded" || r.status === "rendering") return `${have}. Being made now`;
  return `${have}${mine.length ? `. ${said === mine.length ? "All recorded" : `${said} recorded`}` : ""}`;
}

export function renderVideos(a: {
  rows: CommentaryRow[];
  stories: Array<{ story: string; n: number }>;
  /** The private address Claude edits through, when it is on. */
  desk?: string | null;
  flash: Flash;
}): string {
  const list = a.rows
    .map((r) => {
      const plan = planOf(r);
      const clip = plan.parts.find((p): p is ClipPart => p.kind === "clip");
      return `<li><a class="vm-card" href="/admin/videos/${r.id}">${clip ? `<img src="${pic(clip.clip)}" alt="" loading="lazy">` : '<span class="vm-you">You</span>'}<span class="vm-ct"><b>${esc(plan.title)}</b><span>${esc(standing(r))}</span></span></a></li>`;
    })
    .join("");
  const stories = a.stories
    .map(
      (s) =>
        `<form method="post" action="/op/admin/videos/new"><input type="hidden" name="story" value="${esc(s.story)}"><button type="submit" class="vm-st"><b>${esc(s.story)}</b><span>${some(s.n, "clip")}</span></button></form>`,
    )
    .join("");
  const body = `${adminHead("Make a video", "Clips with you between them. Record everything you say in one go and the video is put together from it.", '<form method="post" action="/op/admin/videos/new"><button type="submit" class="btn">Start an empty one</button></form>')}${clipsTabs("make")}${studioFlash(a.flash)}
${list ? `<section class="adm-card up"><h2 class="sec-h">Your videos <span class="sec-m">${a.rows.length}</span></h2><ul class="vm-cards">${list}</ul></section>` : ""}
<section class="adm-card up"><h2 class="sec-h">Start from a story</h2><p class="adm-k">It opens with the story's best clips in order and a place for you after each. Change anything.</p>${stories ? `<div class="vm-sts">${stories}</div>` : '<p class="adm-k">No story has two clips from the last month.</p>'}</section>
<section class="adm-card up" id="claude"><h2 class="sec-h">Edit with Claude</h2>${
    a.desk
      ? `<p class="adm-k">Claude is able to find clips, put a video in order and write your lines. It can't post or publish anything. Anyone with this address can do the same, so keep it to yourself.</p><label class="vh" for="vm-desk">Private address</label><input id="vm-desk" class="st-input" readonly value="${esc(a.desk)}" onfocus="this.select()"><ol class="vm-steps"><li>Copy the address above.</li><li>In Claude, open Settings, then Connectors, and choose to add a custom connector.</li><li>Name it Canopticon videos, paste the address, and add it.</li><li>In a chat, switch the connector on and ask, for example, “Start a video from the cyberattack story.”</li></ol><form method="post" action="/op/admin/videos/desk/off"><button type="submit" class="btn">Turn it off</button></form>`
      : `<p class="adm-k">Connect Claude and ask for a video in a chat: it finds the clips, puts them in order and writes your lines, on your own Claude plan. It can't post or publish anything.</p><form method="post" action="/op/admin/videos/desk/on"><button type="submit" class="btn">Make a private address</button></form>`
  }</section>`;
  return page("Make a video", "/admin/videos", adminFrame("clips", body));
}

/** A clip's words around where a part stops, to answer. */
export function lastWords(c: ClipRow, to: number): string {
  const said = clipCues(c)
    .filter((q) => q.t0 < to - 0.1)
    .slice(-3)
    .map((q) => q.text.trim())
    .join(" ");
  return said.length > 150 ? `…${said.slice(-150).replace(/^\S*\s/, "")}` : said;
}

export interface Fact {
  text: string;
  source: string;
  url: string;
}

function lookSketch(look: Look, clip: string | null): string {
  const img = clip ? `<img src="${pic(clip)}" alt="">` : "<span></span>";
  if (look === "full") return '<div class="vm-sk full"><span class="vm-me">You</span></div>';
  if (look === "over")
    return `<div class="vm-sk over">${img}<span class="vm-cap">Your voice</span></div>`;
  return `<div class="vm-sk pause"><span class="vm-me">You</span><span class="vm-stop">${img}</span></div>`;
}

export function renderVideo(a: {
  r: CommentaryRow;
  clips: Map<string, ClipRow>;
  /** The part picked, and whether he picked it (a phone then shows it alone). */
  part?: string | undefined;
  more: ClipRow[];
  q: string;
  facts: Fact[];
  /** What he said in the part picked, as heard. */
  heard?: string;
  flash: Flash;
}): string {
  const { r } = a;
  const plan = planOf(r);
  const mine = youParts(plan);
  const got = new Set(stackTakes(r).map((t) => t.part));
  const picked = pickPart(plan, got, a.part);
  const here = `/admin/videos/${r.id}`;
  const seconds = plan.parts.reduce((n, p) => {
    if (p.kind === "clip") return n + p.to - p.from;
    const t = stackTakes(r).find((x) => x.part === p.id);
    return n + (t ? t.to - t.from : p.say.split(/\s+/).filter(Boolean).length / 2.5);
  }, 0);
  const busy = r.status === "recorded" || r.status === "rendering";

  const row = (p: StackPart) => {
    const c = p.kind === "clip" ? a.clips.get(p.clip) : null;
    const left =
      p.kind === "clip"
        ? `<img src="${pic(p.clip)}" alt="" loading="lazy">`
        : '<span class="vm-you">You</span>';
    const name = p.kind === "clip" ? (c ? clipHeadline(c) : "A clip that is gone") : "You";
    const state =
      p.kind === "clip"
        ? `<span class="vm-s">${mmss(p.to - p.from)}</span>`
        : got.has(p.id)
          ? '<span class="vm-s ok">Recorded</span>'
          : '<span class="vm-s todo">To record</span>';
    const words =
      p.kind === "clip" ? (c ? lastWords(c, p.to) : "") : p.say || "You will just talk.";
    const act = (to: string, label: string, path: string) =>
      `<button type="submit" name="act" value="${to}" class="vm-i" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg></button>`;
    return `<li class="vm-p${p.id === picked?.id ? " on" : ""}" id="p-${p.id}"><a href="${here}?part=${p.id}"${p.id === picked?.id ? ' aria-current="true"' : ""}>${left}<span class="vm-pt"><span class="vm-pn"><b>${esc(name)}</b>${state}</span><span class="vm-w">${esc(words)}</span></span></a><form method="post" action="/op/admin/videos/${r.id}/part"><input type="hidden" name="part" value="${p.id}">${act("up", "Move up", "M6 15l6-6 6 6")}${act("down", "Move down", "M6 9l6 6 6-6")}</form></li>`;
  };
  const addYou = `<form method="post" action="/op/admin/videos/${r.id}/part"><input type="hidden" name="part" value="${picked?.id ?? ""}"><button type="submit" name="act" value="add-you" class="btn">Add a part for you</button></form>`;
  const list = `<section class="vm-list" aria-label="The video, in order"><h2>The video, in order</h2>${plan.parts.length ? `<ol>${plan.parts.map(row).join("")}</ol>` : '<p class="adm-k">Add a clip to begin.</p>'}<div class="vm-add">${addYou}<a href="#more" class="btn">Add a clip</a></div></section>`;

  const middle = picked
    ? picked.kind === "you"
      ? youPanel(r, plan, picked, a.facts, a.heard ?? "")
      : clipPanel(r, picked, a.clips.get(picked.clip) ?? null)
    : "";

  const more = `<section class="vm-more" id="more" aria-label="More clips"><h2>More clips</h2><form method="get" action="${here}" class="vm-find">${picked ? `<input type="hidden" name="part" value="${picked.id}">` : ""}<label class="vh" for="vm-q">Find a clip by what was said</label><input id="vm-q" class="st-input" type="search" name="q" value="${esc(a.q)}" placeholder="Find by what was said"></form>${
    a.more.length
      ? `<ul>${a.more
          .map(
            (c) =>
              `<li><img src="${pic(c.id)}" alt="" loading="lazy"><div><b>${esc(clipHeadline(c))}</b><span>${mmss(clipLength(c))}</span><form method="post" action="/op/admin/videos/${r.id}/part"><input type="hidden" name="part" value="${picked?.id ?? ""}"><input type="hidden" name="clip" value="${c.id}"><button type="submit" name="act" value="add-clip" class="btn sm">Add</button></form></div></li>`,
          )
          .join("")}</ul>`
      : `<p class="adm-k">${a.q ? "No clip has those words." : plan.story ? "Every clip of this story is in it." : "Type a few words to find clips."}</p>`
  }</section>`;

  const recordable = mine.length > 0;
  const result =
    r.out_id || r.status === "failed" || busy
      ? `<section class="adm-card up vm-res" id="video"><h2 class="sec-h">The video</h2>${studioResult({ status: r.status === "draft" || r.status === "recording" ? "done" : r.status, error: r.error, token: r.token, outId: r.out_id, cid: r.id, noun: "video", tall: true })}</section>`
      : "";
  const head = `<header class="vm-h"><div class="vm-ht"><p class="up-back"><a href="/admin/videos">Make a video</a></p>
<form method="post" action="/op/admin/videos/${r.id}/title" class="vm-title" data-auto><label class="vh" for="vm-t">Title</label><input id="vm-t" name="title" value="${esc(plan.title)}" maxlength="120"><noscript><button class="btn sm" type="submit">Save</button></noscript></form>
<p class="adm-k">${esc(standing(r))}${plan.parts.length ? `. About ${mmss(seconds)}` : ""}</p></div>
<div class="vm-ha">${plan.was?.length ? `<form method="post" action="/op/admin/videos/${r.id}/undo"><button type="submit" class="btn ghost">Undo</button></form>` : ""}${plan.parts.length ? '<button type="button" class="btn" data-see hidden>Watch it so far</button>' : ""}${recordable ? `<a class="btn" href="${here}/record">Record</a>` : ""}<form method="post" action="/op/admin/videos/${r.id}/make"><button type="submit" class="btn primary"${busy || !plan.parts.length ? " disabled" : ""}>${busy ? "Being made" : r.out_id ? "Make it again" : "Make the video"}</button></form></div></header>`;
  const see = JSON.stringify(seen(r, plan, a.clips)).replace(/</g, "\\u003c");
  const body = `${head}${studioFlash(a.flash)}${result}${plan.parts.length ? player(see) : ""}<div class="vm${a.part && picked ? " one" : ""}">${list}${middle ? `<section class="vm-mid" aria-label="The part you picked"><p class="vm-back"><a href="${here}#p-${picked?.id}">The whole video</a></p>${middle}</section>` : ""}${more}</div><details class="vm-del"><summary>Delete this video</summary><p class="adm-k">Its order, your lines and your recordings go for good. The clips themselves stay.</p><form method="post" action="/op/admin/videos/${r.id}/delete"><button type="submit" class="btn">Delete it for good</button></form></details>${SCRIPT}`;
  return page(plan.title, here, adminFrame("clips", body));
}

/** The part to show: the one asked for, else his first still to record, else
 *  the first. */
export function pickPart(plan: StackPlan, got: Set<string>, asked?: string): StackPart | null {
  return (
    plan.parts.find((p) => p.id === asked) ??
    youParts(plan).find((p) => !got.has(p.id)) ??
    plan.parts[0] ??
    null
  );
}

/** The clip a part of his answers: the last one before it. */
export function clipBefore(plan: StackPlan, id: string): ClipPart | null {
  const at = plan.parts.findIndex((p) => p.id === id);
  return (
    plan.parts
      .slice(0, Math.max(0, at))
      .filter((p): p is ClipPart => p.kind === "clip")
      .pop() ?? null
  );
}

const removeBtn = (r: CommentaryRow, id: string) =>
  `<form method="post" action="/op/admin/videos/${r.id}/part"><input type="hidden" name="part" value="${id}"><button type="submit" name="act" value="remove" class="btn ghost">Take it out</button></form>`;

function youPanel(
  r: CommentaryRow,
  plan: StackPlan,
  p: YouPart,
  facts: Fact[],
  heard: string,
): string {
  const take = stackTakes(r).find((t) => t.part === p.id);
  const recorded = !!take;
  const before = clipBefore(plan, p.id);
  const looks = (Object.keys(LOOK_NAMES) as Look[])
    .map(
      (k) =>
        `<label class="vm-look"><input type="radio" name="look" value="${k}"${p.look === k ? " checked" : ""}>${lookSketch(k, before?.clip ?? null)}<b>${LOOK_NAMES[k].name}</b><span>${LOOK_NAMES[k].about}</span></label>`,
    )
    .join("");
  return `<form method="post" action="/op/admin/videos/${r.id}/part" data-auto><input type="hidden" name="part" value="${p.id}"><input type="hidden" name="act" value="save">
<h2><label for="vm-say">What you say here</label></h2>
<textarea id="vm-say" class="st-text vm-say" name="say" rows="5" placeholder="Leave it empty and just talk.">${esc(p.say)}</textarea>
<p class="adm-k" data-saved role="status">You don't have to read it word for word. Saved as you type.</p>
<fieldset class="vm-looks"><legend>What people see while you talk</legend>${looks}</fieldset>
<noscript><button class="btn" type="submit">Save</button></noscript></form>
${take ? takePanel(r, plan, take, heard) : ""}<div class="st-row"><a class="btn" href="/admin/videos/${r.id}/record?part=${p.id}">${recorded ? "Record it again" : "Record this part"}</a>${removeBtn(r, p.id)}</div>
${
  facts.length
    ? `<h3>Facts you can use here</h3><ul class="vm-facts">${facts
        .map(
          (f) =>
            `<li>${esc(f.text)}${f.url ? ` <a href="${esc(f.url)}" class="ulink" rel="noopener" target="_blank">${esc(f.source)}</a>` : ""}</li>`,
        )
        .join("")}</ul>`
    : ""
}`;
}

const recSrc = (r: CommentaryRow, plan: StackPlan, n: number) =>
  `/clips/rec/${r.token}/rec/${n}.${/webm/.test(plan.recs[n]?.mime ?? "") ? "webm" : "mp4"}`;

/** What he recorded for a part: played, read as heard, its ends moved. */
function takePanel(r: CommentaryRow, plan: StackPlan, t: StackTake, heard: string): string {
  const src = recSrc(r, plan, t.rec);
  const sound = /^audio\//.test(plan.recs[t.rec]?.mime ?? "");
  return `<details class="vm-take"><summary>What you recorded <span>${mmss(t.to - t.from)}</span></summary><div data-trim>${sound ? `<audio controls preload="metadata" src="${src}#t=${t.from}" data-player></audio>` : `<video class="st-video" controls playsinline preload="metadata" src="${src}#t=${t.from}" data-player></video>`}
${heard ? `<blockquote>${esc(heard)}</blockquote>` : ""}
<form method="post" action="/op/admin/videos/${r.id}/take" class="vm-trim" data-auto><input type="hidden" name="part" value="${t.part}">
<div><label for="vm-tf">Starts at</label><span><input id="vm-tf" class="st-input" name="from" type="number" step="0.1" min="0" value="${t.from.toFixed(1)}" inputmode="decimal"> s</span><button type="button" class="btn sm" data-set="from" hidden>Start here</button></div>
<div><label for="vm-tt">Stops at</label><span><input id="vm-tt" class="st-input" name="to" type="number" step="0.1" min="0" value="${t.to.toFixed(1)}" inputmode="decimal"> s</span><button type="button" class="btn sm" data-set="to" hidden>Stop here</button></div>
<noscript><button class="btn" type="submit">Save</button></noscript></form>
<p class="adm-k" data-saved role="status">Wrong start or end? Play it and press Start here or Stop here, then make the video again.</p>
<button type="button" class="btn sm" data-playcut hidden>Play this part</button></div></details>`;
}

/** The video as it stands, for the page to play through. */
function seen(r: CommentaryRow, plan: StackPlan, clips: Map<string, ClipRow>) {
  const takes = stackTakes(r);
  return plan.parts.map((p) => {
    if (p.kind === "clip") {
      const c = clips.get(p.clip);
      return {
        kind: "clip",
        src: `/clips/${p.clip}.mp4`,
        from: p.from,
        to: p.to,
        name: c ? clipHeadline(c) : "",
      };
    }
    const t = takes.find((x) => x.part === p.id);
    const sound = !!t && /^audio\//.test(plan.recs[t.rec]?.mime ?? "");
    return {
      kind: "you",
      say: p.say,
      full: p.look === "full" && !sound,
      sound,
      ...(t ? { src: recSrc(r, plan, t.rec), from: t.from, to: t.to } : {}),
    };
  });
}

const player = (data: string) =>
  `<div class="vm-live vm-see" data-player-all="${esc(data)}" hidden role="dialog" aria-label="The video so far"><div class="vm-screen"><div class="vm-top"><video data-me playsinline preload="auto"></video><p data-card></p></div><div class="vm-bot"><video data-clip playsinline preload="auto"></video></div></div><p class="vm-k" data-where></p><div class="vm-seeb"><button type="button" class="btn" data-prev>Back</button><button type="button" class="btn primary" data-hold>Pause</button><button type="button" class="btn" data-skip>Next</button><button type="button" class="btn" data-shut>Close</button></div></div>`;

function clipPanel(r: CommentaryRow, p: ClipPart, c: ClipRow | null): string {
  if (!c) return `<h2>This clip is gone</h2>${removeBtn(r, p.id)}`;
  const len = clipLength(c);
  return `<div data-trim="${len}"><video class="st-video" controls playsinline preload="metadata" src="/clips/${c.id}.mp4#t=${p.from}" poster="${pic(c.id)}" data-player></video>
<h2>${esc(clipHeadline(c))}</h2>
<form method="post" action="/op/admin/videos/${r.id}/part" class="vm-trim" data-auto><input type="hidden" name="part" value="${p.id}"><input type="hidden" name="act" value="save">
<div><label for="vm-from">Starts at</label><span><input id="vm-from" class="st-input" name="from" type="number" step="0.1" min="0" max="${len}" value="${p.from}" inputmode="decimal"> s</span><button type="button" class="btn sm" data-set="from" hidden>Start here</button></div>
<div><label for="vm-to">Stops at</label><span><input id="vm-to" class="st-input" name="to" type="number" step="0.1" min="0" max="${len}" value="${p.to}" inputmode="decimal"> s</span><button type="button" class="btn sm" data-set="to" hidden>Stop here</button></div>
<noscript><button class="btn" type="submit">Save</button></noscript></form>
<p class="adm-k" data-saved role="status">Play the clip and press Start here or Stop here. It runs ${mmss(len)}.</p>
<div class="st-row"><button type="button" class="btn" data-playcut hidden>Play this part</button>${removeBtn(r, p.id)}</div></div>`;
}

/** The page in his hand while he records: everything he says, in order. */
export function renderRecord(a: {
  r: CommentaryRow;
  clips: Map<string, ClipRow>;
  /** One part said again, alone. */
  part?: string | undefined;
}): string {
  const plan = planOf(a.r);
  const got = new Set(stackTakes(a.r).map((t) => t.part));
  const all = youParts(plan);
  const one = all.find((p) => p.id === a.part);
  const mine = one ? [one] : all;
  const here = `/admin/videos/${a.r.id}`;
  const lines = mine.map((p) => {
    const before = clipBefore(plan, p.id);
    const c = before ? a.clips.get(before.clip) : null;
    return {
      n: all.indexOf(p) + 1,
      say: p.say,
      after: before && c ? lastWords(c, before.to) : "",
      clip: before && c ? c.id : "",
      done: got.has(p.id),
    };
  });
  const data = JSON.stringify({
    cid: a.r.id,
    part: PART_BYTES,
    filePart: FILE_PART_BYTES,
    lines: lines.map((l) => ({ n: l.n, say: l.say, after: l.after })),
  }).replace(/</g, "\\u003c");
  const way = (id: string, name: string, about: string) =>
    `<button type="button" class="rc-way" data-way="${id}" aria-pressed="false"><b>${name}</b><span>${about}</span></button>`;
  const body = `<div class="rd vm-rd" data-video="${esc(data)}">
<p class="rd-h"><a href="${here}">${esc(plan.title)}</a></p>
<h1 class="vm-rh">${one ? `Part ${lines[0]?.n ?? 1}, again` : `${some(mine.length, "part")} to record`}</h1>
<div class="rc-ways">${way("file", "Your own camera", "Record it all in one video, then upload it here.")}${way("camera", "This phone", "The words are on the screen while it films you.")}${way("voice", "Voice only", "Footage plays under your voice.")}${one || !plan.parts.some((p) => p.kind === "clip") ? "" : `<a class="rc-way" href="${here}/watch"><b>Watch and pause</b><span>This phone films you as the clips play. Stop them whenever you want to talk.</span></a>`}</div>
<div data-pane="file"><ol class="vm-steps"><li>Start your camera and keep this page in your hand. 1080p is plenty, and uploads much faster than 4K.</li><li>Say each part below, in order. Leave a second or two between them. It doesn't have to be word for word.</li><li>Made a mistake? Say that part again. The last time counts.</li><li>Stop your camera and upload the video here. It is cut into its parts and put between the clips.</li></ol></div>
<div class="vm-live" data-live hidden><video class="pk-cam" data-cam playsinline muted autoplay hidden></video><div class="vm-now"><p class="vm-k" data-k></p><p class="vm-say-now" data-say></p></div><div class="rc-bar"><span class="rc-state" data-state></span><span data-up></span></div><div class="vm-btns"><button type="button" class="btn primary big" data-next>Next part</button><button type="button" class="btn" data-stop>Finish</button></div></div>
<div class="vm-go"><div data-for="file"><label class="btn primary big">Upload your recording<input type="file" accept="video/*,audio/*" data-file class="vh"></label></div><div data-for="camera" hidden><button type="button" class="btn primary big" data-start="camera">Start filming</button></div><div data-for="voice" hidden><button type="button" class="btn primary big" data-start="voice">Start recording your voice</button></div>
<div data-prog hidden><progress max="100" value="0" data-bar></progress></div><p class="rc-msg" data-msg role="status"></p></div>
<ol class="rd-lines vm-lines">${lines
    .map(
      (l) =>
        `<li value="${l.n}">${l.clip ? `<div class="vm-after"><img src="${pic(l.clip)}" alt="" loading="lazy"><span>${esc(l.after || "After this clip")}</span></div>` : ""}<p>${l.say ? esc(l.say) : "Just talk."}</p>${l.done ? '<span class="vm-s ok">Recorded already</span>' : ""}</li>`,
    )
    .join("")}</ol>
</div><noscript><p>Recording and uploading need JavaScript.</p></noscript>${SCRIPT}`;
  return page("Record your parts", `${here}/record`, body, "rd-page");
}

/** Recorded as he watches: the clips play, he stops them to talk, and his
 *  camera runs the whole time. */
export function renderWatch(a: { r: CommentaryRow; clips: Map<string, ClipRow> }): string {
  const plan = planOf(a.r);
  const here = `/admin/videos/${a.r.id}`;
  const data = JSON.stringify({
    cid: a.r.id,
    part: PART_BYTES,
    seq: plan.parts.map((p) =>
      p.kind === "clip"
        ? { id: p.id, kind: "clip", src: `/clips/${p.clip}.mp4`, from: p.from, to: p.to }
        : { id: p.id, kind: "you", say: p.say },
    ),
  }).replace(/</g, "\\u003c");
  const clips = plan.parts.filter((p) => p.kind === "clip").length;
  const body = `<div class="rd vm-rd" data-watch="${esc(data)}">
<p class="rd-h"><a href="${here}/record">${esc(plan.title)}</a></p>
<h1 class="vm-rh">Watch and pause</h1>
<ol class="vm-steps"><li>Your camera films you while the ${clips === 1 ? "clip plays" : `${clips} clips play`}.</li><li>Tap Pause and talk whenever you have something to say. Tap again to carry on.</li><li>Where you planned to talk, the clip stops by itself and shows your notes.</li><li>Use headphones if you can, so the clip's sound stays out of your recording.</li></ol>
<div class="vm-go"><button type="button" class="btn primary big" data-begin>Start</button><p class="rc-msg" data-msg role="status"></p></div>
<div class="vm-live vm-w" data-live hidden><div class="vm-wh"><b data-head></b><span class="rc-state on">Recording</span></div><div class="vm-wc"><video data-cam playsinline muted autoplay></video><p data-notes hidden></p></div><video class="vm-wv" data-clip playsinline preload="auto"></video><div class="vm-wp" aria-hidden="true"><span data-fill></span></div><div class="vm-btns"><button type="button" class="btn primary vm-tap" data-tap>Pause and talk</button><button type="button" class="btn" data-stop>Finish</button></div><p class="vm-k" data-up></p></div>
</div><noscript><p>Recording needs JavaScript.</p></noscript>${SCRIPT}`;
  return page("Watch and pause", `${here}/watch`, body, "rd-page");
}
