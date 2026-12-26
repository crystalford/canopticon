// Admin's recording page for a commentary (2026-12-09): the notes to edit,
// then the clip with the camera, stopping at each note with its words large
// at the top of the screen, near the camera. /admin/clips/<clip>/record/<id>.
// The recording itself runs in /record.js (RECORD_JS below).

import type { CommentaryRow } from "../../clips/commentary";
import {
  FILE_PART_BYTES,
  PART_BYTES,
  beatsOf,
  clipLength,
  isVoiceOnly,
  missingWords,
  notesMetaOfRow,
  recordingPlan,
  styleOf,
} from "../../clips/commentary";
import { type ClipRow, clipHeadline, dayWords } from "../../clips/data";
import { esc, shell } from "../layout";
import { adminFrame } from "./admin-frame";
import { rowFold } from "./rows";
import { statusOf, stepsOf, studioFlash, studioHead, studioPanel, studioResult } from "./studio";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const STATUS: Record<string, string> = {
  draft: "Notes ready, not recorded",
  recording: "Recording was not finished",
  recorded: "Recorded, video being made",
  rendering: "Video being made",
  done: "Made",
  failed: "The video could not be made",
};

export function renderRecord(
  c: ClipRow,
  r: CommentaryRow,
  flash: { error?: string | undefined; done?: string | undefined },
): string {
  const beats = beatsOf(r);
  const len = clipLength(c);
  const where = (at: number) =>
    at <= 0.05 ? "Before the clip" : at >= len - 0.2 ? "After the clip" : `At ${mmss(at)}`;
  const beat = (at: number | null, say: string, i: number) =>
    `<li class="st-beat" data-beat><div class="st-beat-h"><span class="st-when" data-when>${at === null ? "New pause" : esc(where(at))}</span><label class="st-sec">at <input name="at" type="number" min="0" max="${len.toFixed(1)}" step="0.1" value="${at === null ? "" : at.toFixed(1)}" inputmode="decimal" aria-label="Seconds into the clip" data-at${at === null ? ' placeholder="s"' : ""}> s</label><span class="st-beat-a"><button type="button" class="btn sm" data-use hidden title="Move this pause to where the player is">Move here</button><button type="button" class="btn sm" data-seek hidden title="Play from just before this pause">Play</button><button type="button" class="btn sm ghost" data-remove hidden>Remove</button></span></div><textarea name="say" class="st-text" rows="3" spellcheck="true" aria-label="What to say${at === null ? "" : ` ${esc(where(at).toLowerCase())}`}" placeholder="${i < 0 ? "What to say there" : ""}">${esc(say)}</textarea></li>`;
  const rows = beats.map((b, i) => beat(b.at, b.say, i)).join("");
  const meta = notesMetaOfRow(r);
  const angleOpt = (value: string, label: string, hint: string) =>
    `<label class="st-ang"><input type="radio" name="angle" value="${value}"${value === "" ? " checked" : ""}><span><b>${label}</b> ${hint}</span></label>`;
  const tone = meta?.tone ?? "edge";
  const toneOpt = (value: string, label: string, hint: string) =>
    `<label class="st-ang"><input type="radio" name="tone" value="${value}"${value === tone ? " checked" : ""}><span><b>${label}</b> ${hint}</span></label>`;
  const ANGLE_WORDS: Record<string, string> = {
    issue: "The issue",
    coverage: "The coverage",
    conversation: "The conversation",
  };
  const others = meta?.others?.length
    ? `<div class="st-others"><p><b>Other ways in</b></p><ul>${meta.others
        .map(
          (o) =>
            `<li><span><span class="st-count">${ANGLE_WORDS[o.angle] ?? ""}:</span> ${esc(o.point)}</span><button type="submit" class="btn sm" formaction="/op/admin/clips/commentary/rewrite" name="pick" value="${esc(`${o.angle}|${o.point}`)}">Write it this way</button></li>`,
        )
        .join("")}</ul></div>`
    : "";
  const research = meta?.research
    ? meta.research.draftId
      ? `<div class="st-research"><p><b>Research report:</b> ${esc(meta.research.question)}</p><p class="st-count">Once it is written, "Have Claude write them again" reads it.</p><a href="/admin/write/${esc(meta.research.draftId)}" class="btn sm">Open the research</a></div>`
      : `<div class="st-research"><p><b>A research report would give this more to stand on.</b> ${esc(meta.research.question)}</p>${meta.research.why ? `<p class="st-count">${esc(meta.research.why)}</p>` : ""}<button type="submit" class="btn sm primary" formaction="/op/admin/clips/commentary/research">Start the research report</button> <span class="st-count">About 20 minutes and 50 cents on the research team.</span></div>`
    : "";
  const notesAbout = meta?.point
    ? `<div class="st-about"><p><b>The point:</b> ${esc(meta.point)} <span class="st-count">Goes after ${(ANGLE_WORDS[meta.angle] ?? "The issue").toLowerCase()}${meta.tone ? `, tone ${meta.tone}` : ""}.</span></p>${meta.sources.length ? `<details><summary>Looked up on the web: ${meta.sources.length} ${meta.sources.length === 1 ? "page" : "pages"}</summary><ul>${meta.sources.map((x) => `<li><a href="${esc(x.url)}" class="ulink" target="_blank" rel="noopener">${esc(x.title)}</a>: ${esc(x.used)}</li>`).join("")}</ul></details>` : meta.searches ? `<p class="st-count">Searched the web ${meta.searches} ${meta.searches === 1 ? "time" : "times"}; no page from it was used.</p>` : ""}${others}${research}</div>`
    : "";
  const marks = beats
    .map(
      (b, i) =>
        `<button type="button" class="st-mk" style="left:${len ? Math.min(100, (b.at / len) * 100).toFixed(2) : 0}%" data-mk="${i}" title="${esc(where(b.at))}" aria-label="Pause ${i + 1}, ${esc(where(b.at).toLowerCase())}"></button>`,
    )
    .join("");
  const recorded = ["recorded", "rendering", "done", "failed"].includes(r.status);
  const steps = stepsOf([
    ["say", "What to say", beats.length > 0],
    ["look", "How it looks", beats.length > 0],
    ["rec", "Record", recorded],
    ["video", "The video", r.status === "done"],
  ]);
  const style = styleOf(r.style);
  const sketch = (inner: string, tall = "") =>
    `<span class="st-sks"><svg viewBox="0 0 64 40" aria-hidden="true"><rect class="st-sk-frame" x="1" y="1" width="62" height="38" rx="5"/>${inner}</svg>${tall ? `<svg class="tall" viewBox="0 0 24 40" aria-hidden="true"><rect class="st-sk-frame" x="1" y="1" width="22" height="38" rx="4"/>${tall}</svg>` : ""}</span>`;
  const opt = (
    name: string,
    value: string,
    on: boolean,
    label: string,
    hint: string,
    art: string,
    tall = "",
  ) =>
    `<label class="st-opt"><input type="radio" name="${name}" value="${value}"${on ? " checked" : ""}>${sketch(art, tall)}<span><b>${label}</b><span>${hint}</span></span></label>`;
  const CLIP = '<rect class="st-sk-clip" x="5" y="5" width="54" height="30" rx="3"/>';
  const TCLIP = '<rect class="st-sk-clip" x="3" y="12" width="18" height="16" rx="2"/>';
  const again = r.status === "done" || r.status === "failed";
  const findAgain = recordingPlan(r)
    ? `<form method="post" action="/op/admin/clips/commentary/find-again"><input type="hidden" name="cid" value="${r.id}"><button type="submit" class="btn">Find the lines again</button></form>`
    : "";
  const look = `<form method="post" action="/op/admin/clips/commentary/style" data-style><input type="hidden" name="cid" value="${r.id}"><div class="st-opts">
<fieldset><legend>While the clip plays</legend>${opt("play", "clip", style.play === "clip", "The clip alone", "Full screen.", CLIP, TCLIP)}${opt("play", "corner", style.play === "corner", "You in a corner", "Your camera in a small box over the clip.", `${CLIP}<rect class="st-sk-me" x="8" y="8" width="13" height="15" rx="2"/>`, `${TCLIP}<rect class="st-sk-me" x="13" y="14" width="6" height="7" rx="1"/>`)}</fieldset>
<fieldset><legend>While you talk</legend>${opt("talk", "full", style.talk === "full", "You, full screen", "The clip waits.", '<rect class="st-sk-me" x="5" y="5" width="54" height="30" rx="3"/>', '<rect class="st-sk-me" x="3" y="3" width="18" height="34" rx="2"/>')}${opt("talk", "split", style.talk === "split", "Split screen", "You beside the clip, stopped where you paused it. On the tall version, the clip above you.", '<rect class="st-sk-clip" x="5" y="5" width="26" height="30" rx="3"/><rect class="st-sk-me" x="33" y="5" width="26" height="30" rx="3"/>', '<rect class="st-sk-clip" x="3" y="3" width="18" height="16" rx="2"/><rect class="st-sk-me" x="3" y="21" width="18" height="16" rx="2"/>')}</fieldset>
</div><div class="st-row" style="margin-top:14px"><button type="submit" class="btn">Keep this layout</button>${again ? '<button type="submit" name="again" value="1" class="btn primary">Make it again this way</button>' : ""}<span class="st-count">${again ? "Uses the same recording; nothing is recorded twice." : "You can change it after recording, too."}</span></div></form>`;
  const data = JSON.stringify({
    cid: r.id,
    clip: c.id,
    length: len,
    part: PART_BYTES,
    beats,
  }).replace(/</g, "\\u003c");
  const say = `<div class="st-edit" data-beats="${len.toFixed(2)}">
<div class="st-player"><video src="/clips/${c.id}.mp4" controls playsinline muted preload="metadata" poster="/clips/${c.id}.jpg" data-player></video><div class="st-tl" data-tl>${marks}<span class="st-head-pos" data-pos hidden></span></div><div class="st-tl-ends"><span>0:00</span><span>${mmss(len)}</span></div></div>
<form method="post" action="/op/admin/clips/commentary/notes" data-notes><input type="hidden" name="cid" value="${r.id}">
<ol class="st-beats" data-list>${rows || '<li class="st-empty" data-none><p>No pauses yet. Play the clip, stop where you want to talk, and add a pause there.</p></li>'}</ol>
<template data-tpl>${beat(null, "", -1)}</template>
<noscript><ol class="st-beats">${beat(null, "", -1)}</ol></noscript>
${notesAbout}<fieldset class="st-angle"><legend>What to go after</legend>${angleOpt("", "Decide for me", "The coverage when it is a news broadcast, else the issue.")}${angleOpt("issue", "The issue", "Argue with what was said.")}${angleOpt("coverage", "The coverage", "How the broadcast frames it: the anchor's questions, what it leaves out.")}${angleOpt("conversation", "The conversation", "The tactics between the people: dodges, pivots, talking over, slip-ups.")}</fieldset>
<fieldset class="st-angle"><legend>Tone</legend>${toneOpt("straight", "Straight", "Measured. No jokes.")}${toneOpt("edge", "Edge", "Sharp and dry, a cutting line where it is earned.")}${toneOpt("roast", "Roast", "Comedy. Petty allowed, still facts only.")}</fieldset>
<label class="st-field st-take"><span>Your take <small>Optional. A sentence or two on what you think. "Have Claude write them again" builds the argument on it, and searches the web where the site has little.</small></span><textarea name="take" class="st-text" rows="2" placeholder="What you think this clip shows, or who is wrong and why"></textarea></label>
<div class="st-save"><button type="submit" class="btn primary">Save the notes</button><button type="button" class="btn" data-add hidden>Add a pause at the player's time</button><button type="submit" class="btn ghost" formaction="/op/admin/clips/commentary/rewrite">Have Claude write them again</button></div></form></div>`;
  const here = `<div class="rc-stage" data-rec="${esc(data)}">
<div class="rc-prompt" data-prompt hidden></div>
<video class="rc-clip" data-clip src="/clips/${c.id}.mp4" playsinline muted preload="auto"></video>
<video class="rc-cam" data-cam playsinline muted autoplay hidden></video>
<div class="rc-bar"><span class="rc-state" data-state>Not started</span><span class="rc-up" data-up></span></div>
<div class="rc-ctl">
<button type="button" class="btn primary" data-act="camera">Get the camera ready</button>
<button type="button" class="btn primary" data-act="start" hidden>Start recording</button>
<button type="button" class="btn primary big" data-act="pause" hidden>Stop and talk</button>
<button type="button" class="btn primary big" data-act="resume" hidden>Carry on</button>
<button type="button" class="btn" data-act="finish" hidden>Finish and make the video</button>
<button type="button" class="btn ghost" data-act="exit" hidden>Leave full screen</button>
</div>
<p class="rc-msg" data-msg></p>
</div>`;
  const file = recordingPlan(r);
  const fileData = JSON.stringify({ cid: r.id, clip: c.id, part: FILE_PART_BYTES }).replace(
    /</g,
    "\\u003c",
  );
  const readHref = `/admin/clips/${c.id}/record/${r.id}/read`;
  const camera = `<div class="rc-file" data-file="${esc(fileData)}">
<ol class="rc-how">
<li><b>Open the lines on your phone.</b> <a href="${readHref}" class="ulink" target="_blank" rel="noopener">The lines to read</a>, large, one after another. Open this page on your phone and follow the link, or send the link to yourself.</li>
<li><b>Record yourself reading them, straight through.</b> Leave a breath between lines. If you stumble, start the line again: the last time you start it is the one used. 1080p is plenty and uploads faster than 4K.</li>
<li><b>Upload the file here.</b> Each line is found in what you said and placed at its pause; the rest is cut away.</li>
</ol>
<div class="rc-pick"><label class="btn primary">Choose the recording<input type="file" accept="video/*,audio/*" data-pick hidden></label><span class="rc-name" data-name>MP4 or MOV from the camera, or a voice memo</span></div>
<div class="rc-go" data-go hidden><progress max="100" value="0" data-bar></progress><div class="st-row"><button type="button" class="btn primary" data-send>Upload and make the video</button><span class="st-count" data-up></span></div></div>
<p class="rc-msg" data-msg></p>
</div>`;
  const voice = `<div class="rc-voice" data-voice="${esc(data)}">
<p class="rc-note">Record each line on its own, in order. Your voice plays over the clip, frozen where it stops, with your words as captions. Say a line again as many times as you like: the last one is used.</p>
<ol class="rc-lines" data-vlines>${beats.map((b, i) => `<li data-vline="${i}"><span class="rc-vw">${esc(where(b.at))}</span><span class="rc-vt">${esc(b.say)}</span><span class="rc-vs" data-vs>Not recorded</span></li>`).join("")}</ol>
<div class="rc-ctl"><button type="button" class="btn primary" data-vact="mic">Turn on the microphone</button><button type="button" class="btn primary big" data-vact="rec" hidden>Record line 1</button><button type="button" class="btn primary big rc-stop" data-vact="stop" hidden>Done with this line</button><button type="button" class="btn" data-vact="again" hidden>Say it again</button><button type="button" class="btn" data-vact="finish" hidden>Finish and make the video</button></div>
<p class="rc-msg" data-msg></p>
</div>`;
  const way = (id: string, label: string, hint: string, on: boolean) =>
    `<button type="button" class="rc-way${on ? " on" : ""}" data-way="${id}" aria-pressed="${on}"><b>${label}</b><span>${hint}</span></button>`;
  const found =
    file?.found !== undefined
      ? `<p class="rc-found">From your upload: ${file.found} of ${beats.length} ${beats.length === 1 ? "line" : "lines"} found.${file.missing?.length ? ` ${esc(missingWords(file.missing))}` : ""}</p>`
      : "";
  const rec = beats.length
    ? `${found}<div class="rc-ways" data-ways hidden>${way("file", "On your camera", "Read all the lines in one go, then upload the file.", true)}${way("voice", "Voice only", "Record each line here, one by one.", false)}${way("here", "Here, with the clip", "The clip plays and stops for you to talk.", false)}</div>
<section data-wayp="file">${camera}</section><section data-wayp="voice">${voice}</section><section data-wayp="here">${here}</section><noscript><p>Recording needs JavaScript.</p></noscript>`
    : '<div class="st-empty"><p>Write what to say first: the lines are what you record.</p></div>';
  const st = statusOf(r.status);
  const action =
    r.status === "done" && r.out_id
      ? `<a href="/admin/clips/${r.out_id}" class="btn primary">Open the video</a>`
      : r.status === "recorded" || r.status === "rendering"
        ? ""
        : `<a href="#rec" class="btn primary">Record</a>`;
  const body = `${studioHead({
    kind: "Commentary",
    clipId: c.id,
    clipTitle: clipHeadline(c),
    title: `Commentary on ${clipHeadline(c)}`,
    status: st,
    steps,
    action,
  })}${studioFlash(flash)}
${studioPanel(1, "say", "What to say", `Each pause is a line you say, in order. ${mmss(len)} of clip. Use the player to find a moment, then add a pause there or move one to it.`, say)}
${studioPanel(2, "look", "How it looks", `How you and the clip share the frame. Every layout is made in both shapes: wide for the site, YouTube and X, and tall for TikTok, Shorts and Instagram${c.vertical_key ? "" : " (the clip's tall version is made first)"}. Change it any time, even after recording.`, look)}
${studioPanel(3, "rec", "Record", `Three ways to record the same lines. ${isVoiceOnly(r) && recorded ? "This one was recorded as voice only." : ""}`.trim(), rec)}
${studioPanel(4, "video", "The video", "", studioResult({ status: r.status, error: r.error, token: r.token, outId: r.out_id, cid: r.id, noun: "video", tall: !!c.vertical_key, ...(again ? { again: `<a href="#look" class="btn">Change the layout</a>${findAgain}` } : {}) }))}
<script defer src="/record.js"></script>`;
  return shell({
    title: "Commentary",
    description: "Record commentary on a clip.",
    path: `/admin/clips/${c.id}/record/${r.id}`,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", body),
  });
}

/** The lines to read to his own camera, one after another, large, for the
 *  phone held beside the lens. A plain page: no frame, no buttons. */
export function renderReadLines(c: ClipRow, r: CommentaryRow): string {
  const beats = beatsOf(r);
  const len = clipLength(c);
  const where = (at: number) =>
    at <= 0.05
      ? "Before the clip"
      : at >= len - 0.2
        ? "After the clip"
        : `At ${mmss(at)} in the clip`;
  const lines = beats
    .map((b) => `<li><span class="rd-w">${esc(where(b.at))}</span><p>${esc(b.say)}</p></li>`)
    .join("");
  const body = `<div class="rd">
<p class="rd-h"><a href="/admin/clips/${c.id}/record/${r.id}">${esc(clipHeadline(c))}</a></p>
<p class="rd-how">Start recording, then read each line in turn with a breath between. Stumbled? Start the line again: the last start is the one used.</p>
${lines ? `<ol class="rd-lines">${lines}</ol>` : "<p>No lines yet.</p>"}
<p class="rd-end">That is all. Stop recording and upload the file on the commentary page.</p>
</div>`;
  return shell({
    title: "Lines to read",
    description: "The commentary's lines, to read to camera.",
    path: `/admin/clips/${c.id}/record/${r.id}/read`,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "rd-page",
    body,
  });
}

/** The commentary list on a clip's Admin page. */
export function commentaryRows(c: ClipRow, list: CommentaryRow[]): string[] {
  if (!c.clip_key || c.kind === "commentary" || c.kind === "package" || c.kind === "essay")
    return [];
  const begun = (pkg: boolean) => {
    const mine = list.filter((r) => (r.kind === "package") === pkg);
    const rows = mine
      .map(
        (r) =>
          `<li><a href="/admin/clips/${c.id}/${pkg ? "package" : "record"}/${r.id}" class="ulink">${esc(STATUS[r.status] ?? r.status)}</a>${r.out_id ? ` · <a href="/admin/clips/${r.out_id}" class="ulink">the video</a>` : ""} <span class="adm-k">${esc(dayWords((r.updated_at ?? r.created_at).slice(0, 10)))}</span></li>`,
      )
      .join("");
    return { n: mine.length, html: rows ? `<ul class="cm-begun">${rows}</ul>` : "" };
  };
  const talk = begun(false);
  const pkg = begun(true);
  const about = (what: string, n: number) => (n ? `${what}. ${n} begun` : what);
  const go = (to: string, label: string) =>
    `<form method="post" action="/op/admin/clips/${to}/new"><input type="hidden" name="id" value="${c.id}"><button type="submit" class="btn primary">${label}</button></form>`;
  return [
    rowFold(
      {
        id: "talk",
        title: "Record commentary",
        about: about("Your voice between parts of the clip", talk.n),
      },
      `${talk.html}<p class="cl-p">Claude writes your lines first. Then read them all to your own camera and upload the file, record them as voice only, or talk as the clip plays and stops.</p>${go("commentary", "Record commentary")}`,
    ),
    rowFold(
      {
        id: "package",
        title: "Make a news package",
        about: about("You on camera, with footage of the story", pkg.n),
      },
      `${pkg.html}<p class="cl-p">You read a short script to camera. Your face opens and closes it, and in between your voice runs over footage of the story, receipt cards from the story file and a soundbite or two. Claude writes the script first; you can change it.</p>${go("package", "Make a news package")}`,
    ),
  ];
}

/** The recorder (served at /record.js). It records the camera for the whole
 *  session, stops the clip at each note and wherever he taps, notes where the
 *  clip stood and when each take began and ended, and uploads the recording
 *  in equal parts as it goes. */
export const RECORD_JS = `(()=>{const ed=document.querySelector("[data-beats]");if(!ed)return;
const len=parseFloat(ed.getAttribute("data-beats"))||1;const v=ed.querySelector("[data-player]"),list=ed.querySelector("[data-list]"),tpl=ed.querySelector("[data-tpl]"),tl=ed.querySelector("[data-tl]"),pos=ed.querySelector("[data-pos]");
const mm=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
const where=a=>a<=0.05?"Before the clip":a>=len-0.2?"After the clip":"At "+mm(a);
const atOf=li=>parseFloat(li.querySelector("[data-at]").value);
function marks(){tl.querySelectorAll(".st-mk").forEach(m=>m.remove());[...list.querySelectorAll("[data-beat]")].forEach((li,i)=>{const x=atOf(li);if(!isFinite(x))return;const b=document.createElement("button");b.type="button";b.className="st-mk";b.style.left=Math.min(100,x/len*100)+"%";b.title=where(x);b.setAttribute("aria-label","Pause "+(i+1)+", "+where(x).toLowerCase());b.onclick=()=>{v.currentTime=Math.max(0,x-0.5);li.querySelector("textarea").focus()};tl.insertBefore(b,pos)})}
function wire(li){li.querySelectorAll("[data-use],[data-seek],[data-remove]").forEach(b=>{b.hidden=false});const at=li.querySelector("[data-at]"),w=li.querySelector("[data-when]");const upd=()=>{const x=parseFloat(at.value);w.textContent=isFinite(x)?where(x):"New pause";marks()};at.addEventListener("input",upd);
li.querySelector("[data-use]").onclick=()=>{at.value=v.currentTime.toFixed(1);upd()};
li.querySelector("[data-seek]").onclick=()=>{const x=parseFloat(at.value);if(isFinite(x)){v.currentTime=Math.max(0,x-3);v.play().catch(()=>{})}};
li.querySelector("[data-remove]").onclick=()=>{li.remove();marks()};
li.addEventListener("focusin",()=>{list.querySelectorAll(".st-beat.on").forEach(x=>x.classList.remove("on"));li.classList.add("on")})}
list.querySelectorAll("[data-beat]").forEach(wire);marks();
const add=ed.querySelector("[data-add]");if(add&&tpl){add.hidden=false;add.onclick=()=>{const n=tpl.content.firstElementChild.cloneNode(true);const none=list.querySelector("[data-none]");if(none)none.remove();n.querySelector("[data-at]").value=v.currentTime.toFixed(1);list.append(n);wire(n);n.querySelector("[data-when]").textContent=where(v.currentTime);[...list.querySelectorAll("[data-beat]")].sort((a,b)=>(atOf(a)||0)-(atOf(b)||0)).forEach(x=>list.append(x));marks();n.querySelector("textarea").focus()}}
v.addEventListener("timeupdate",()=>{pos.hidden=false;pos.style.left=Math.min(100,v.currentTime/len*100)+"%"});
tl.addEventListener("click",e=>{if(e.target.classList.contains("st-mk"))return;const r=tl.getBoundingClientRect();v.currentTime=Math.max(0,Math.min(len,(e.clientX-r.left)/r.width*len))})})();
(()=>{
const stage=document.querySelector("[data-rec]");if(!stage)return;
const cfg=JSON.parse(stage.getAttribute("data-rec"));
const $=s=>stage.querySelector(s);
const clip=$("[data-clip]"),cam=$("[data-cam]"),prompt=$("[data-prompt]"),state=$("[data-state]"),up=$("[data-up]"),msg=$("[data-msg]");
const btn=a=>$('[data-act="'+a+'"]');
const show=(...as)=>{["camera","start","pause","resume","finish","exit"].forEach(a=>{btn(a).hidden=!as.includes(a)})};
let stream=null,rec=null,t0=0,takes=[],plays=[],take=null,beats=(cfg.beats||[]).slice().sort((a,b)=>a.at-b.at),next=0,raf=0,lock=null;
let pending=new Blob(),partNo=0,queue=Promise.resolve(),sent=0,failed=false,mime="";
const now=()=>(performance.now()-t0)/1000;
const say=(text,label)=>{if(!text){prompt.hidden=true;prompt.textContent="";return}prompt.hidden=false;prompt.innerHTML="";const k=document.createElement("span");k.className="rc-p-k";k.textContent=label||"Say";prompt.append(k,document.createTextNode(text))};
const styleNow=()=>{const f=document.querySelector("[data-style]");const v=n=>{const i=f&&f.querySelector('input[name="'+n+'"]:checked');return i?i.value:""};return{play:v("play"),talk:v("talk")}};
const mb=n=>(n/1048576).toFixed(1)+" MB";
const post=(path,body)=>fetch("/op/admin/clips/commentary/"+cfg.cid+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}).then(r=>r.json());
function sendPart(blob){partNo+=1;const n=partNo;queue=queue.then(async()=>{for(let i=0;i<4;i++){try{const r=await fetch("/op/admin/clips/commentary/"+cfg.cid+"/part/"+n,{method:"PUT",body:blob});const j=await r.json();if(j.ok){sent+=blob.size;up.textContent="Uploaded "+mb(sent);return}msg.textContent=j.line||"A part was refused."}catch(e){msg.textContent="Upload trouble, trying again."}await new Promise(r=>setTimeout(r,1500*(i+1)))}failed=true;msg.textContent="A part of the recording could not be uploaded. Keep this page open and try again."})}
function drain(final){while(pending.size>=cfg.part){sendPart(pending.slice(0,cfg.part,mime));pending=pending.slice(cfg.part,pending.size,mime)}if(final&&(pending.size>0||partNo===0)){sendPart(pending);pending=new Blob()}}
async function camera(){try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:1280},height:{ideal:720}},audio:{echoCancellation:true,noiseSuppression:true}});cam.srcObject=stream;cam.hidden=false;show("start");state.textContent="Camera ready";msg.textContent="";if(beats[0]&&beats[0].at<=0.05)say(beats[0].say,"First, before the clip")}catch(e){msg.textContent="The camera could not start: "+e.message}}
function pickMime(){const c=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm"];for(const m of c)if(window.MediaRecorder&&MediaRecorder.isTypeSupported(m))return m;return""}
function startTake(text,label){if(take)return;clip.pause();take={clip_at:clip.currentTime,from:now()};say(text||"",label||(text?"Say":"Talk freely"));state.textContent="Recording you";show("resume","finish");cancelAnimationFrame(raf)}
function endTake(){if(!take)return;take.to=now();takes.push(take);take=null}
function watch(){const b=beats[next];if(b&&clip.currentTime>=b.at-0.05){next+=1;startTake(b.say,"Say");return}raf=requestAnimationFrame(watch)}
async function start(){mime=pickMime();try{rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:2500000}:{})}catch(e){msg.textContent="Recording is not supported here: "+e.message;return}mime=rec.mimeType||mime||"video/mp4";const b=await post("/begin",{mime});if(!b.ok){msg.textContent=b.line;return}
rec.ondataavailable=e=>{if(e.data&&e.data.size){pending=new Blob([pending,e.data],{type:mime});drain(false)}};
rec.start(2000);t0=performance.now();takes=[];plays=[];next=0;stage.classList.add("live");btn("exit").hidden=false;state.classList.add("on");
try{lock=await navigator.wakeLock.request("screen")}catch(e){}
clip.currentTime=0;
if(beats[0]&&beats[0].at<=0.05){next=1;startTake(beats[0].say,"First, before the clip")}else play()}
function play(){endTake();say("");clip.play().catch(()=>{});state.textContent="Clip playing";show("pause","finish");raf=requestAnimationFrame(watch)}
clip.addEventListener("playing",()=>{if(rec&&rec.state==="recording")plays.push({clip_at:clip.currentTime,from:now()})});
clip.addEventListener("ended",()=>{cancelAnimationFrame(raf);const b=beats[next];if(b){next=beats.length;startTake(b.say,"After the clip")}else{say("The clip has ended. Add a last word, or finish.","");show("pause","finish");btn("pause").textContent="Add a last word"}});
async function finish(){cancelAnimationFrame(raf);clip.pause();endTake();show();state.textContent="Finishing";state.classList.remove("on");
await new Promise(r=>{rec.onstop=r;rec.stop()});drain(true);await queue;stream.getTracks().forEach(t=>t.stop());if(lock)lock.release().catch(()=>{});
if(failed){msg.textContent="Some of the recording did not upload. It was not kept.";return}
say("");msg.textContent="Uploaded. Making the video, which takes a few minutes. You can leave this page; it carries on.";state.textContent="Making the video";
const f=await post("/finish",{takes,plays,style:styleNow()}).catch(()=>({ok:false,line:"The connection dropped. The video will be made at the next check."}));
msg.textContent=f.line||"";if(f.out){const a=document.createElement("a");a.href="/admin/clips/"+f.out;a.className="btn primary";a.textContent="Watch it";btn("exit").before(a)}btn("exit").hidden=false}
btn("camera").onclick=camera;btn("start").onclick=start;btn("pause").onclick=()=>{if(clip.ended){startTake("","Last word")}else startTake("","Talk freely")};btn("resume").onclick=()=>{if(clip.ended){endTake();say("");show("pause","finish")}else play()};btn("finish").onclick=finish;btn("exit").onclick=()=>stage.classList.remove("live");
clip.addEventListener("click",()=>{if(rec&&rec.state==="recording"&&!take&&!clip.paused)startTake("","Talk freely")});
document.addEventListener("keydown",e=>{if(e.code!=="Space"||!rec||rec.state!=="recording")return;e.preventDefault();if(take)btn("resume").click();else btn("pause").click()});
})();
(()=>{const w=document.querySelector("[data-ways]");if(!w)return;w.hidden=false;const ps=[...document.querySelectorAll("[data-wayp]")];let k="file";try{k=localStorage.getItem("rc-way")||k}catch(e){}
const set=x=>{w.querySelectorAll("[data-way]").forEach(b=>{const on=b.getAttribute("data-way")===x;b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on))});ps.forEach(p=>{p.hidden=p.getAttribute("data-wayp")!==x});try{localStorage.setItem("rc-way",x)}catch(e){}};
w.querySelectorAll("[data-way]").forEach(b=>{b.onclick=()=>set(b.getAttribute("data-way"))});set(ps.some(p=>p.getAttribute("data-wayp")===k)?k:"file")})();
const rcStyle=()=>{const f=document.querySelector("[data-style]");const v=n=>{const i=f&&f.querySelector('input[name="'+n+'"]:checked');return i?i.value:""};return{play:v("play"),talk:v("talk")}};
const rcMb=n=>(n/1048576).toFixed(n<10485760?1:0)+" MB";
(()=>{const st=document.querySelector("[data-file]");if(!st)return;const cfg=JSON.parse(st.getAttribute("data-file"));const $=s=>st.querySelector(s);
const pick=$("[data-pick]"),name=$("[data-name]"),go=$("[data-go]"),bar=$("[data-bar]"),send=$("[data-send]"),up=$("[data-up]"),msg=$("[data-msg]");
let file=null,secs=null;
const post=(p,b)=>fetch("/op/admin/clips/commentary/"+cfg.cid+p,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}).then(r=>r.json());
pick.onchange=()=>{file=pick.files&&pick.files[0];if(!file)return;name.textContent=file.name+", "+rcMb(file.size);go.hidden=false;msg.textContent="";secs=null;bar.value=0;up.textContent="";
const el=document.createElement(/^audio/.test(file.type)?"audio":"video");el.preload="metadata";const u=URL.createObjectURL(file);el.onloadedmetadata=()=>{if(isFinite(el.duration)&&el.duration>0){secs=el.duration;name.textContent+=", "+Math.floor(secs/60)+":"+String(Math.round(secs%60)).padStart(2,"0")}URL.revokeObjectURL(u)};el.onerror=()=>URL.revokeObjectURL(u);el.src=u};
send.onclick=async()=>{if(!file)return;send.disabled=true;pick.disabled=true;let lock=null;try{lock=await navigator.wakeLock.request("screen")}catch(e){}
try{const b=await post("/begin",{mime:file.type||"video/mp4"});if(!b.ok)throw new Error(b.line);
const n=Math.max(1,Math.ceil(file.size/cfg.part));
for(let i=0;i<n;i++){const blob=file.slice(i*cfg.part,Math.min(file.size,(i+1)*cfg.part));let ok=false;
for(let t=0;t<5&&!ok;t++){try{const r=await fetch("/op/admin/clips/commentary/"+cfg.cid+"/part/"+(i+1),{method:"PUT",body:blob});const j=await r.json();const m=String(j.line||"").match(/Expected part (\\d+)/);if(j.ok||(m&&Number(m[1])>i+1))ok=true;else msg.textContent=j.line||"A part was refused."}catch(e){msg.textContent="Upload trouble, trying again."}if(!ok)await new Promise(r=>setTimeout(r,2000*(t+1)))}
if(!ok)throw new Error("A part could not be uploaded. Choose the file and try again.");
bar.value=Math.round((i+1)/n*100);up.textContent=rcMb(Math.min(file.size,(i+1)*cfg.part))+" of "+rcMb(file.size);msg.textContent=""}
up.textContent="Uploaded. Finding your lines.";
const f=await post("/uploaded",{seconds:secs,style:rcStyle()});if(!f.ok)throw new Error(f.line);msg.textContent=f.line}
catch(e){msg.textContent=e.message;send.disabled=false;pick.disabled=false}
if(lock)lock.release().catch(()=>{})}})();
(()=>{const st=document.querySelector("[data-voice]");if(!st)return;const cfg=JSON.parse(st.getAttribute("data-voice"));const $=s=>st.querySelector(s);
const beats=(cfg.beats||[]).slice().sort((a,b)=>a.at-b.at);const lis=[...st.querySelectorAll("[data-vline]")];const msg=$("[data-msg]");const b=a=>$('[data-vact="'+a+'"]');
let stream=null,rec=null,t0=0,cur=0,take=null,mime="",pending=new Blob(),partNo=0,queue=Promise.resolve(),failed=false,lock=null,done=false;const takes=beats.map(()=>null);
const now=()=>(performance.now()-t0)/1000;
const show=(...as)=>{["mic","rec","stop","again","finish"].forEach(a=>{b(a).hidden=!as.includes(a)})};
function paint(){lis.forEach((li,i)=>{li.classList.toggle("now",i===cur&&!done);li.classList.toggle("done",!!takes[i]);li.querySelector("[data-vs]").textContent=take&&i===cur?"Recording":takes[i]?"Recorded, "+(takes[i].to-takes[i].from).toFixed(1)+" s":"Not recorded"});
if(done)return show();if(take)return show("stop");const any=takes.some(Boolean);const list=[];if(cur<beats.length){b("rec").textContent=takes[cur]?"Record line "+(cur+1)+" again":"Record line "+(cur+1);list.push("rec")}if(any)list.push("finish");show(...list)}
function sendPart(blob){partNo+=1;const n=partNo;queue=queue.then(async()=>{for(let i=0;i<4;i++){try{const r=await fetch("/op/admin/clips/commentary/"+cfg.cid+"/part/"+n,{method:"PUT",body:blob});const j=await r.json();if(j.ok)return;msg.textContent=j.line||"A part was refused."}catch(e){msg.textContent="Upload trouble, trying again."}await new Promise(r=>setTimeout(r,1500*(i+1)))}failed=true;msg.textContent="Part of the recording could not be uploaded."})}
function drain(final){while(pending.size>=cfg.part){sendPart(pending.slice(0,cfg.part,mime));pending=pending.slice(cfg.part,pending.size,mime)}if(final&&(pending.size>0||partNo===0)){sendPart(pending);pending=new Blob()}}
function pickMime(){for(const m of["audio/webm;codecs=opus","audio/mp4","audio/webm","audio/ogg;codecs=opus"])if(window.MediaRecorder&&MediaRecorder.isTypeSupported(m))return m;return""}
b("mic").onclick=async()=>{try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});msg.textContent="";paint()}catch(e){msg.textContent="The microphone could not start: "+e.message}};
async function startRec(){mime=pickMime();try{rec=new MediaRecorder(stream,mime?{mimeType:mime}:{})}catch(e){msg.textContent="Recording is not supported here: "+e.message;return false}mime=rec.mimeType||mime||"audio/webm";
const r=await fetch("/op/admin/clips/commentary/"+cfg.cid+"/begin",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({mime})}).then(x=>x.json());if(!r.ok){msg.textContent=r.line;return false}
rec.ondataavailable=e=>{if(e.data&&e.data.size){pending=new Blob([pending,e.data],{type:mime});drain(false)}};rec.start(1000);t0=performance.now();try{lock=await navigator.wakeLock.request("screen")}catch(e){}return true}
b("rec").onclick=async()=>{if(!stream||take)return;if(!rec&&!(await startRec()))return;take={from:Math.max(0,now()-0.1)};paint()};
b("stop").onclick=()=>{if(!take)return;takes[cur]={clip_at:beats[cur].at,from:take.from,to:now()+0.15};take=null;let n=cur+1;while(n<beats.length&&takes[n])n++;cur=n;paint()};
lis.forEach((li,i)=>{li.addEventListener("click",()=>{if(take||done)return;cur=i;paint()})});
b("finish").onclick=async()=>{if(take||!rec)return;done=true;paint();msg.textContent="Finishing the upload.";await new Promise(r=>{rec.onstop=r;rec.stop()});drain(true);await queue;stream.getTracks().forEach(t=>t.stop());if(lock)lock.release().catch(()=>{});
if(failed){msg.textContent="Some of the recording did not upload. It was not kept.";return}
const f=await fetch("/op/admin/clips/commentary/"+cfg.cid+"/finish",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({takes:takes.filter(Boolean),plays:[],style:rcStyle()})}).then(r=>r.json()).catch(()=>({line:"The connection dropped. The video will be made at the next check."}));msg.textContent=f.line||""};
paint();show("mic")})();`;
