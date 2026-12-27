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
      ? youPanel(r, plan, picked, a.facts, got.has(picked.id))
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
<div class="vm-ha">${recordable ? `<a class="btn" href="${here}/record">Record</a>` : ""}<form method="post" action="/op/admin/videos/${r.id}/make"><button type="submit" class="btn primary"${busy || !plan.parts.length ? " disabled" : ""}>${busy ? "Being made" : r.out_id ? "Make it again" : "Make the video"}</button></form></div></header>`;
  const body = `${head}${studioFlash(a.flash)}${result}<div class="vm${a.part && picked ? " one" : ""}">${list}${middle ? `<section class="vm-mid" aria-label="The part you picked"><p class="vm-back"><a href="${here}#p-${picked?.id}">The whole video</a></p>${middle}</section>` : ""}${more}</div><details class="vm-del"><summary>Delete this video</summary><p class="adm-k">Its order, your lines and your recordings go for good. The clips themselves stay.</p><form method="post" action="/op/admin/videos/${r.id}/delete"><button type="submit" class="btn">Delete it for good</button></form></details>${SCRIPT}`;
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
  recorded: boolean,
): string {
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
<div class="st-row"><a class="btn" href="/admin/videos/${r.id}/record?part=${p.id}">${recorded ? "Record it again" : "Record this part"}</a>${removeBtn(r, p.id)}</div>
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
<div class="rc-ways">${way("file", "Your own camera", "Record it all in one video, then upload it here.")}${way("camera", "This phone", "The words are on the screen while it films you.")}${way("voice", "Voice only", "Footage plays under your voice.")}</div>
<div data-pane="file"><ol class="vm-steps"><li>Start your camera and keep this page in your hand.</li><li>Say each part below, in order. Leave a second or two between them. It doesn't have to be word for word.</li><li>Made a mistake? Say that part again. The last time counts.</li><li>Stop your camera and upload the video here. It is cut into its parts and put between the clips.</li></ol></div>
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

/** Served at /video-make.js. */
export const VIDEO_MAKE_JS = `(()=>{
document.querySelectorAll("form[data-auto]").forEach(f=>{let t=0;const note=f.parentElement.querySelector("[data-saved]");const save=()=>{fetch(f.action,{method:"POST",body:new URLSearchParams(new FormData(f)),headers:{accept:"application/json"}}).then(r=>{if(note)note.textContent=r.ok?"Saved.":"That did not save."}).catch(()=>{if(note)note.textContent="That did not save."})};f.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(save,600)});f.addEventListener("submit",e=>{e.preventDefault();clearTimeout(t);save()});window.addEventListener("pagehide",()=>{if(t)navigator.sendBeacon(f.action,new URLSearchParams(new FormData(f)))})});
const trim=document.querySelector("[data-trim]");if(trim){const v=trim.querySelector("[data-player]"),a=trim.querySelector("[name=from]"),z=trim.querySelector("[name=to]");let stop=null;trim.querySelectorAll("[data-set]").forEach(b=>{b.hidden=false;b.onclick=()=>{const i=b.getAttribute("data-set")==="from"?a:z;i.value=v.currentTime.toFixed(1);i.dispatchEvent(new Event("input",{bubbles:true}))}});const p=trim.querySelector("[data-playcut]");p.hidden=false;p.onclick=()=>{v.currentTime=parseFloat(a.value)||0;stop=parseFloat(z.value);v.play()};v.addEventListener("timeupdate",()=>{if(stop!==null&&v.currentTime>=stop){v.pause();stop=null}})}
const root=document.querySelector("[data-video]");if(!root)return;
const cfg=JSON.parse(root.getAttribute("data-video"));const $=s=>root.querySelector(s);
const msg=$("[data-msg]"),bar=$("[data-bar]"),prog=$("[data-prog]"),live=$("[data-live]"),cam=$("[data-cam]"),state=$("[data-state]"),up=$("[data-up]");
const base="/op/admin/clips/commentary/"+cfg.cid;
const post=(u,b)=>fetch(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}).then(r=>r.json());
const put=async(n,blob)=>{for(let k=0;k<5;k++){try{const r=await fetch(base+"/part/"+n,{method:"PUT",body:blob});const j=await r.json();if(j.ok)return true;if(/Expected part/.test(j.line||"")&&k>0)return true}catch(e){msg.textContent="The connection dropped. Trying again."}await new Promise(r=>setTimeout(r,1500*(k+1)))}return false};
const done=async s=>{const f=await post("/op/admin/videos/"+cfg.cid+"/finish",{seconds:s}).catch(()=>({ok:false,line:"The connection dropped after the upload. Open the video and press Make the video."}));msg.textContent=f.line||"";if(f.ok)location.href="/admin/videos/"+cfg.cid+"#video"};
let way="file";
const pick=w=>{way=w;root.querySelectorAll("[data-way]").forEach(b=>{const on=b.getAttribute("data-way")===w;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)});root.querySelectorAll("[data-for]").forEach(d=>{d.hidden=d.getAttribute("data-for")!==w});$("[data-pane]").hidden=w!=="file";try{localStorage.setItem("vm-way",w)}catch(e){}};
root.querySelectorAll("[data-way]").forEach(b=>b.onclick=()=>pick(b.getAttribute("data-way")));
let kept="file";try{kept=localStorage.getItem("vm-way")||"file"}catch(e){}pick(kept);
const lengthOf=file=>new Promise(r=>{const v=document.createElement(/^audio/.test(file.type)?"audio":"video");const u=URL.createObjectURL(file);const end=x=>{URL.revokeObjectURL(u);r(x)};v.preload="metadata";v.onloadedmetadata=()=>end(isFinite(v.duration)?v.duration:0);v.onerror=()=>end(0);setTimeout(()=>end(0),8000);v.src=u});
let busy=false;window.addEventListener("beforeunload",e=>{if(busy){e.preventDefault();e.returnValue=""}});
$("[data-file]").addEventListener("change",async e=>{const file=e.target.files[0];if(!file||busy)return;busy=true;prog.hidden=false;const secs=await lengthOf(file);msg.textContent="Uploading. Keep this page open.";const mime=file.type||(/\\.(m4a|mp3|wav|aac)$/i.test(file.name)?"audio/mp4":"video/mp4");const b=await post(base+"/begin",{mime}).catch(()=>({ok:false,line:"The upload could not start."}));if(!b.ok){msg.textContent=b.line;busy=false;return}
const size=cfg.filePart,n=Math.max(1,Math.ceil(file.size/size));for(let i=0;i<n;i++){const ok=await put(i+1,file.slice(i*size,Math.min(file.size,(i+1)*size)));if(!ok){msg.textContent="The upload stopped. Choose the file again to start over.";busy=false;return}bar.value=Math.round((i+1)/n*100);msg.textContent="Uploaded "+bar.value+"%"}
busy=false;await done(secs)});
let rec=null,stream=null,t0=0,i=0,pending=new Blob(),no=0,queue=Promise.resolve(),failed=false,sent=0,mime="",lock=null;
const say=()=>{const l=cfg.lines[i];$("[data-k]").textContent=l?"Part "+l.n+(l.after?". They just said: "+l.after:""):"";$("[data-say]").textContent=l?(l.say||"Just talk."):"That is everything. Press Finish.";$("[data-next]").hidden=i>=cfg.lines.length};
const send=blob=>{no+=1;const n=no;queue=queue.then(async()=>{if(failed)return;if(await put(n,blob)){sent+=blob.size;up.textContent="Uploaded "+(sent/1048576).toFixed(0)+" MB"}else failed=true})};
const drain=end=>{while(pending.size>=cfg.part){send(pending.slice(0,cfg.part,mime));pending=pending.slice(cfg.part,pending.size,mime)}if(end&&(pending.size||!no)){send(pending);pending=new Blob()}};
const kinds=v=>(v?["audio/mp4","audio/webm;codecs=opus","audio/webm"]:["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm"]).find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))||"";
root.querySelectorAll("[data-start]").forEach(b=>b.onclick=async()=>{const voice=b.getAttribute("data-start")==="voice";msg.textContent="";const sound={echoCancellation:true,noiseSuppression:true};
try{stream=await navigator.mediaDevices.getUserMedia(voice?{audio:sound}:{audio:sound,video:{facingMode:"user",width:{ideal:1920},height:{ideal:1080}}})}catch(e){msg.textContent=(voice?"The microphone":"The camera")+" could not start. Allow it in your browser and try again.";return}
mime=kinds(voice);try{rec=new MediaRecorder(stream,Object.assign(mime?{mimeType:mime}:{},voice?{}:{videoBitsPerSecond:6000000}))}catch(e){msg.textContent="This browser cannot record.";return}
mime=(rec.mimeType||mime||(voice?"audio/mp4":"video/mp4"));const g=await post(base+"/begin",{mime}).catch(()=>({ok:false,line:"It could not start."}));if(!g.ok){msg.textContent=g.line;return}
pending=new Blob();no=0;sent=0;failed=false;i=0;busy=true;rec.ondataavailable=e=>{if(e.data&&e.data.size){pending=new Blob([pending,e.data],{type:mime});drain(false)}};rec.start(2000);t0=performance.now();live.hidden=false;document.body.classList.add("vm-on");cam.hidden=voice;if(!voice)cam.srcObject=stream;state.classList.add("on");state.textContent="Recording";say();try{lock=await navigator.wakeLock.request("screen")}catch(e){}});
$("[data-next]").onclick=()=>{i+=1;say()};
$("[data-stop]").onclick=async()=>{if(!rec||rec.state!=="recording")return;const secs=(performance.now()-t0)/1000;state.textContent="Finishing the upload";state.classList.remove("on");await new Promise(r=>{rec.onstop=r;rec.stop()});drain(true);await queue;stream.getTracks().forEach(t=>t.stop());if(lock)lock.release().catch(()=>{});busy=false;live.hidden=true;document.body.classList.remove("vm-on");if(failed){msg.textContent="Some of it did not upload, so it was not kept. Record it again.";return}msg.textContent="Uploaded.";await done(secs)};
})();`;
