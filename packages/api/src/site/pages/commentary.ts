// Admin's recording page for a commentary (2026-12-09): the notes to edit,
// then the clip with the camera, stopping at each note with its words large
// at the top of the screen, near the camera. /admin/clips/<clip>/record/<id>.
// The recording itself runs in /record.js (RECORD_JS below).

import type { CommentaryRow } from "../../clips/commentary";
import { PART_BYTES, beatsOf, clipLength, styleOf } from "../../clips/commentary";
import { type ClipRow, clipHeadline } from "../../clips/data";
import { esc, shell } from "../layout";
import { adminFrame } from "./admin-frame";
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
  const sketch = (inner: string) =>
    `<svg viewBox="0 0 64 40" aria-hidden="true"><rect class="st-sk-frame" x="1" y="1" width="62" height="38" rx="5"/>${inner}</svg>`;
  const opt = (
    name: string,
    value: string,
    on: boolean,
    label: string,
    hint: string,
    art: string,
  ) =>
    `<label class="st-opt"><input type="radio" name="${name}" value="${value}"${on ? " checked" : ""}>${sketch(art)}<span><b>${label}</b><span>${hint}</span></span></label>`;
  const CLIP = '<rect class="st-sk-clip" x="5" y="5" width="54" height="30" rx="3"/>';
  const again = r.status === "done" || r.status === "failed";
  const look = `<form method="post" action="/op/admin/clips/commentary/style" data-style><input type="hidden" name="cid" value="${r.id}"><div class="st-opts">
<fieldset><legend>While the clip plays</legend>${opt("play", "clip", style.play === "clip", "The clip alone", "Full screen.", CLIP)}${opt("play", "corner", style.play === "corner", "You in a corner", "Your camera in a small box over the clip.", `${CLIP}<rect class="st-sk-me" x="8" y="8" width="13" height="15" rx="2"/>`)}</fieldset>
<fieldset><legend>While you talk</legend>${opt("talk", "full", style.talk === "full", "You, full screen", "The clip waits.", '<rect class="st-sk-me" x="5" y="5" width="54" height="30" rx="3"/>')}${opt("talk", "split", style.talk === "split", "Split screen", "You beside the clip, stopped where you paused it.", '<rect class="st-sk-clip" x="5" y="5" width="26" height="30" rx="3"/><rect class="st-sk-me" x="33" y="5" width="26" height="30" rx="3"/>')}</fieldset>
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
<div class="st-save"><button type="submit" class="btn primary">Save the notes</button><button type="button" class="btn" data-add hidden>Add a pause at the player's time</button><button type="submit" class="btn ghost" formaction="/op/admin/clips/commentary/rewrite">Have Claude write them again</button></div></form></div>`;
  const rec = `<div class="rc-stage" data-rec="${esc(data)}">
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
</div><noscript><p>The recorder needs JavaScript.</p></noscript>`;
  const st = statusOf(r.status);
  const action =
    r.status === "done" && r.out_id
      ? `<a href="/admin/clips/${r.out_id}" class="btn primary">Open the video</a>`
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
${studioPanel(1, "say", "What to say", `The clip stops at each pause and shows your words large at the top of the screen. ${mmss(len)} of clip. Use the player to find a moment, then add a pause there or move one to it. You can also stop anywhere while recording and talk freely.`, say)}
${studioPanel(2, "look", "How it looks", "How you and the clip share the frame. Change it any time, even after recording.", look)}
${studioPanel(3, "rec", "Record", "Use earbuds or keep the clip muted: once the microphone is on, a phone plays sound very quietly. Hold the phone upright at eye level.", rec)}
${studioPanel(4, "video", "The video", "", studioResult({ status: r.status, error: r.error, token: r.token, outId: r.out_id, cid: r.id, noun: "video", ...(again ? { again: '<a href="#look" class="btn">Change the layout</a>' } : {}) }))}
<script defer src="/record.js"></script>`;
  return shell({
    title: "Commentary",
    description: "Record commentary on a clip.",
    path: `/admin/clips/${c.id}/record/${r.id}`,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("studio", body),
  });
}

/** The commentary list on a clip's Admin page. */
export function commentaryCard(c: ClipRow, list: CommentaryRow[]): string {
  if (!c.clip_key || c.kind === "commentary" || c.kind === "package" || c.kind === "essay")
    return "";
  const row = (r: CommentaryRow) => {
    const pkg = r.kind === "package";
    return `<li><a href="/admin/clips/${c.id}/${pkg ? "package" : "record"}/${r.id}" class="ulink">${pkg ? "News package: " : ""}${esc(STATUS[r.status] ?? r.status)}</a>${r.out_id ? ` · <a href="/admin/clips/${r.out_id}" class="ulink">the video</a>` : ""} <span class="adm-k">${esc((r.updated_at ?? r.created_at).slice(0, 16))}</span></li>`;
  };
  const rows = list.map(row).join("");
  return `<section class="adm-card"><h2>Your voice and face</h2><p class="adm-q"><b>Commentary</b>: pause the clip and talk to camera; Claude writes what to say at each pause first. <b>News package</b>: you read a short script to camera; your face opens and closes it, and in between your voice runs over footage of the story, receipt cards from the story file and a soundbite or two. Claude writes the script first; you can change it.</p>${rows ? `<ul class="rc-list">${rows}</ul>` : ""}<div class="cc-acts"><form method="post" action="/op/admin/clips/commentary/new"><input type="hidden" name="id" value="${c.id}"><button type="submit" class="btn sm primary">Record commentary</button></form><form method="post" action="/op/admin/clips/package/new"><input type="hidden" name="id" value="${c.id}"><button type="submit" class="btn sm primary">Make a news package</button></form></div></section>`;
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
})();`;
