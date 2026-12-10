// Admin's recording page for a commentary (2026-12-09): the notes to edit,
// then the clip with the camera, stopping at each note with its words large
// at the top of the screen, near the camera. /admin/clips/<clip>/record/<id>.
// The recording itself runs in /record.js (RECORD_JS below).

import type { CommentaryRow } from "../../clips/commentary";
import { PART_BYTES, beatsOf, clipLength, styleOf } from "../../clips/commentary";
import { type ClipRow, clipHeadline } from "../../clips/data";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";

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
  const note = flash.error
    ? `<div class="adm-flash bad">${esc(flash.error)}</div>`
    : flash.done
      ? `<div class="adm-flash">${esc(flash.done)}</div>`
      : "";
  const where = (at: number) =>
    at <= 0.05
      ? "Before the clip starts"
      : at >= len - 0.2
        ? "After the clip ends"
        : `At ${mmss(at)}`;
  const rows = beats
    .map(
      (b, i) =>
        `<li class="rc-beat"><div class="rc-at"><label class="adm-k" for="at-${i}">${esc(where(b.at))}</label><input id="at-${i}" name="at" type="number" min="0" max="${len.toFixed(1)}" step="0.1" value="${b.at.toFixed(1)}" inputmode="decimal" aria-label="Seconds into the clip"><span class="adm-k">seconds</span></div><textarea name="say" rows="3" spellcheck="true">${esc(b.say)}</textarea></li>`,
    )
    .join("");
  const blank = `<li class="rc-beat"><div class="rc-at"><label class="adm-k" for="at-new">Add a pause</label><input id="at-new" name="at" type="number" min="0" max="${len.toFixed(1)}" step="0.1" placeholder="seconds" inputmode="decimal"></div><textarea name="say" rows="2" placeholder="What to say there"></textarea></li>`;
  const out =
    r.status === "done" && r.out_id
      ? `<p class="rc-made">The video is made. <a href="/admin/clips/${r.out_id}" class="ulink">Open it</a> to watch it, put it on the site and send it out.</p>`
      : r.status === "failed"
        ? `<form method="post" action="/op/admin/clips/commentary/render" class="rc-made"><input type="hidden" name="cid" value="${r.id}"><span>${esc(r.error ?? "It failed.")}</span><button type="submit" class="btn sm">Try making it again</button></form>`
        : r.status === "recorded" || r.status === "rendering"
          ? `<p class="rc-made">The video is being made. It takes a few minutes; this page shows it when it is ready (reload).</p>`
          : "";
  const style = styleOf(r.style);
  const radio = (name: string, value: string, on: boolean, label: string, hint: string) =>
    `<label class="rc-opt"><input type="radio" name="${name}" value="${value}"${on ? " checked" : ""}><span><b>${label}</b><span class="adm-k">${hint}</span></span></label>`;
  const again = r.status === "done" || r.status === "failed";
  const layout = `<form method="post" action="/op/admin/clips/commentary/style" class="rc-layout" data-style><input type="hidden" name="cid" value="${r.id}">
<fieldset><legend>While the clip plays</legend>${radio("play", "clip", style.play === "clip", "The clip alone", "Full screen.")}${radio("play", "corner", style.play === "corner", "You in a corner", "Your camera in a small box over the clip.")}</fieldset>
<fieldset><legend>While you talk</legend>${radio("talk", "full", style.talk === "full", "You, full screen", "The clip waits.")}${radio("talk", "split", style.talk === "split", "Split screen", "You beside the clip, stopped where you paused it.")}</fieldset>
<div class="cc-acts"><button type="submit" class="btn sm">Keep this layout</button>${again ? `<button type="submit" name="again" value="1" class="btn sm primary">Make it again this way</button>` : ""}</div>
<p class="adm-q">${again ? "Making it again uses the same recording; nothing is recorded twice. It takes a few minutes." : "You can change it after recording and make the video again from the same recording."}</p></form>`;
  const data = JSON.stringify({
    cid: r.id,
    clip: c.id,
    length: len,
    part: PART_BYTES,
    beats,
  }).replace(/</g, "\\u003c");
  const body = `${adminHead(
    "Commentary",
    `On <a href="/admin/clips/${c.id}" class="ulink">${esc(clipHeadline(c))}</a>, ${mmss(len)}. ${esc(STATUS[r.status] ?? r.status)}.`,
  )}${note}${out}
<section class="adm-card rc-notes"><h2>What to say</h2><p class="adm-q">The clip stops at each of these and shows the words at the top of the screen. Change anything. You can also stop anywhere and talk freely.</p>
<form method="post" action="/op/admin/clips/commentary/notes"><input type="hidden" name="cid" value="${r.id}"><ol class="rc-beats">${rows}${blank}</ol><div class="cc-acts"><button type="submit" class="btn sm primary">Save the notes</button><button type="submit" class="btn sm ghost" formaction="/op/admin/clips/commentary/rewrite">Write them again</button></div></form></section>
<section class="adm-card rc-look"><h2>How it looks</h2>${layout}</section>
<section class="adm-card rc-rec" id="rec"><h2>Record</h2><p class="adm-q">Use earbuds or keep the clip muted: once the microphone is on, a phone plays sound very quietly. Hold the phone upright at eye level.</p>
<div class="rc-stage" data-rec="${esc(data)}">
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
</div>
<noscript><p>The recorder needs JavaScript.</p></noscript></section>
<style>
.rc-beats{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:12px}
.rc-beat{display:grid;gap:6px}
.rc-at{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.rc-at input{width:90px}
.rc-beat textarea{width:100%;font:inherit;font-size:var(--t-body,16px);line-height:1.45}
.rc-made{margin:0 0 16px}
.rc-layout fieldset{border:0;margin:0 0 14px;padding:0;display:grid;gap:8px}
.rc-layout legend{font-weight:600;margin-bottom:6px}
.rc-opt{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid var(--rule,#e3e6ec);border-radius:10px;cursor:pointer}
.rc-opt:has(input:checked){border-color:var(--cobalt,#2b50d6);background:var(--wash,#f1f5ff)}
.rc-opt span span{display:block}
@media (min-width:640px){.rc-layout fieldset{grid-template-columns:1fr 1fr}.rc-layout legend{grid-column:1/-1}}
.rc-stage{position:relative;display:grid;gap:10px}
.rc-clip{width:100%;border-radius:12px;background:#000;aspect-ratio:16/9}
.rc-cam{position:absolute;right:10px;bottom:118px;width:28%;max-width:180px;border-radius:10px;transform:scaleX(-1);border:2px solid #fff;background:#000}
.rc-prompt{font-size:22px;line-height:1.35;font-weight:600;padding:14px 16px;border-radius:12px;background:var(--panel,#0b0c0f);color:#fff}
.rc-prompt .rc-p-k{display:block;font-size:13px;font-weight:500;opacity:.7;margin-bottom:6px}
.rc-bar{display:flex;justify-content:space-between;gap:8px;font-size:14px}
.rc-state.on::before{content:"";display:inline-block;width:9px;height:9px;border-radius:50%;background:#e0433c;margin-right:6px;vertical-align:middle}
.rc-ctl{display:flex;gap:8px;flex-wrap:wrap}
.rc-ctl .big{flex:1 1 100%;min-height:56px;font-size:18px}
.rc-msg{margin:0;font-size:14px}
.rc-stage.live{position:fixed;inset:0;z-index:1000;background:#0b0c0f;color:#fff;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));grid-template-rows:auto 1fr auto auto auto;overflow:auto}
.rc-stage.live .rc-prompt{font-size:26px;min-height:3em}
.rc-stage.live .rc-clip{align-self:center}
.rc-stage.live .rc-cam{bottom:140px}
</style>
<script defer src="/record.js"></script>`;
  return shell({
    title: "Commentary",
    description: "Record commentary on a clip.",
    path: `/admin/clips/${c.id}/record/${r.id}`,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("clips", body),
  });
}

/** The commentary list on a clip's Admin page. */
export function commentaryCard(c: ClipRow, list: CommentaryRow[]): string {
  if (!c.clip_key || c.kind === "commentary" || c.kind === "package") return "";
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
export const RECORD_JS = `(()=>{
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
