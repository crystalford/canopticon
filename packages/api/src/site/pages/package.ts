// Admin's page for a news package (2026-12-09): the script to edit, then a
// teleprompter that shows it a paragraph at a time, large, near the camera,
// while the camera records him reading it in one go. The recording itself
// runs in /package.js (PACKAGE_JS below), uploading in parts as the
// commentary recorder does. /admin/clips/<clip>/package/<id>.

import type { CommentaryRow } from "../../clips/commentary";
import { PART_BYTES } from "../../clips/commentary";
import { type ClipRow, clipHeadline } from "../../clips/data";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";

const STATUS: Record<string, string> = {
  draft: "Script ready, not recorded",
  recording: "Recording was not finished",
  recorded: "Recorded, video being made",
  rendering: "Video being made",
  done: "Made",
  failed: "The video could not be made",
};

const parse = <T>(s: string | null | undefined, d: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : d;
  } catch {
    return d;
  }
};

/** The script as the paragraphs he reads, one at a time. */
export const paragraphsOf = (script: string) =>
  script
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

export function renderPackage(
  c: ClipRow,
  r: CommentaryRow,
  flash: { error?: string | undefined; done?: string | undefined },
): string {
  const note = flash.error
    ? `<div class="adm-flash bad">${esc(flash.error)}</div>`
    : flash.done
      ? `<div class="adm-flash">${esc(flash.done)}</div>`
      : "";
  const meta = parse<{ title?: string }>(r.plan, {});
  const script = r.script ?? "";
  const words = script.split(/\s+/).filter(Boolean).length;
  const out =
    r.status === "done" && r.out_id
      ? `<p class="rc-made">The package is made. <a href="/admin/clips/${r.out_id}" class="ulink">Open it</a> to watch it, put it on the site and send it out.</p>`
      : r.status === "failed"
        ? `<form method="post" action="/op/admin/clips/commentary/render" class="rc-made"><input type="hidden" name="cid" value="${r.id}"><span>${esc(r.error ?? "It failed.")}</span><button type="submit" class="btn sm">Try making it again</button></form>`
        : r.status === "recorded" || r.status === "rendering"
          ? `<p class="rc-made">The package is being made. It takes a few minutes; this page shows it when it is ready (reload).</p>`
          : "";
  const data = JSON.stringify({ cid: r.id, part: PART_BYTES, paras: paragraphsOf(script) }).replace(
    /</g,
    "\\u003c",
  );
  const body = `${adminHead(
    "News package",
    `Around <a href="/admin/clips/${c.id}" class="ulink">${esc(clipHeadline(c))}</a>. ${esc(STATUS[r.status] ?? r.status)}.`,
  )}${note}${out}
<section class="adm-card"><h2>The script</h2><p class="adm-q">You read this to camera in one go. Your face opens and closes the package; in between, your voice runs over footage of the story, receipt cards from the story file and one to three soundbites, chosen after you record from what you actually said. ${words} words, about ${Math.round(words / 2.6)} seconds.</p>
<form method="post" action="/op/admin/clips/package/script"><input type="hidden" name="cid" value="${r.id}">
<label class="adm-k" for="pk-title">Headline</label><input id="pk-title" name="title" value="${esc(meta.title ?? "")}" maxlength="120" class="pk-title">
<label class="adm-k" for="pk-script">Script (a blank line between paragraphs)</label><textarea id="pk-script" name="script" rows="14" spellcheck="true" class="pk-script">${esc(script)}</textarea>
<div class="cc-acts"><button type="submit" class="btn sm primary">Save the script</button></div></form></section>
<section class="adm-card rc-rec" id="rec"><h2>Record</h2><p class="adm-q">Hold the phone upright at eye level. The script shows a paragraph at a time near the top; tap the text or press space for the next one. Read at your own pace; pauses are fine.</p>
<div class="rc-stage" data-pkg="${esc(data)}">
<div class="rc-prompt pk-prompt" data-prompt hidden></div>
<video class="pk-cam" data-cam playsinline muted autoplay hidden></video>
<div class="rc-bar"><span class="rc-state" data-state>Not started</span><span class="rc-up" data-up></span></div>
<div class="rc-ctl">
<button type="button" class="btn primary" data-act="camera">Get the camera ready</button>
<button type="button" class="btn primary" data-act="start" hidden>Start recording</button>
<button type="button" class="btn primary big" data-act="next" hidden>Next paragraph</button>
<button type="button" class="btn" data-act="finish" hidden>Finish and make the package</button>
<button type="button" class="btn ghost" data-act="exit" hidden>Leave full screen</button>
</div>
<p class="rc-msg" data-msg></p>
</div>
<noscript><p>The recorder needs JavaScript.</p></noscript></section>
<style>
.pk-title{width:100%;font:inherit;margin:4px 0 12px}
.pk-script{width:100%;font:inherit;font-size:var(--t-body,16px);line-height:1.5;margin-top:4px}
.rc-made{margin:0 0 16px}
.rc-stage{position:relative;display:grid;gap:10px}
.pk-cam{width:100%;max-height:60vh;object-fit:cover;border-radius:12px;transform:scaleX(-1);background:#000}
.rc-prompt{font-size:24px;line-height:1.4;font-weight:600;padding:16px 18px;border-radius:12px;background:var(--panel,#0b0c0f);color:#fff;cursor:pointer}
.rc-prompt .rc-p-k{display:block;font-size:13px;font-weight:500;opacity:.7;margin-bottom:6px}
.rc-bar{display:flex;justify-content:space-between;gap:8px;font-size:14px}
.rc-state.on::before{content:"";display:inline-block;width:9px;height:9px;border-radius:50%;background:#e0433c;margin-right:6px;vertical-align:middle}
.rc-ctl{display:flex;gap:8px;flex-wrap:wrap}
.rc-ctl .big{flex:1 1 100%;min-height:56px;font-size:18px}
.rc-msg{margin:0;font-size:14px}
.rc-stage.live{position:fixed;inset:0;z-index:1000;background:#0b0c0f;color:#fff;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));grid-template-rows:auto 1fr auto auto auto;overflow:auto}
.rc-stage.live .rc-prompt{font-size:28px;min-height:4em}
</style>
<script defer src="/package.js"></script>`;
  return shell({
    title: "News package",
    description: "Record a news package.",
    path: `/admin/clips/${c.id}/package/${r.id}`,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("clips", body),
  });
}

/** The recorder (served at /package.js): the camera records the whole read;
 *  the script shows a paragraph at a time; the recording uploads in equal
 *  parts as it goes, through the commentary's own upload addresses. */
export const PACKAGE_JS = `(()=>{
const stage=document.querySelector("[data-pkg]");if(!stage)return;
const cfg=JSON.parse(stage.getAttribute("data-pkg"));
const $=s=>stage.querySelector(s);
const cam=$("[data-cam]"),prompt=$("[data-prompt]"),state=$("[data-state]"),up=$("[data-up]"),msg=$("[data-msg]");
const btn=a=>$('[data-act="'+a+'"]');
const show=(...as)=>{["camera","start","next","finish","exit"].forEach(a=>{btn(a).hidden=!as.includes(a)})};
let stream=null,rec=null,t0=0,lock=null,i=0,pending=new Blob(),partNo=0,queue=Promise.resolve(),sent=0,failed=false,mime="";
const paras=cfg.paras||[];
const mb=n=>(n/1048576).toFixed(1)+" MB";
const say=()=>{prompt.hidden=false;prompt.innerHTML="";const k=document.createElement("span");k.className="rc-p-k";k.textContent=i<paras.length?"Paragraph "+(i+1)+" of "+paras.length:"That is the end";prompt.append(k,document.createTextNode(paras[i]||"Finish when you are ready."))};
const post=(path,body)=>fetch("/op/admin/clips/"+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}).then(r=>r.json());
function sendPart(blob){partNo+=1;const n=partNo;queue=queue.then(async()=>{for(let k=0;k<4;k++){try{const r=await fetch("/op/admin/clips/commentary/"+cfg.cid+"/part/"+n,{method:"PUT",body:blob});const j=await r.json();if(j.ok){sent+=blob.size;up.textContent="Uploaded "+mb(sent);return}msg.textContent=j.line||"A part was refused."}catch(e){msg.textContent="Upload trouble, trying again."}await new Promise(r=>setTimeout(r,1500*(k+1)))}failed=true;msg.textContent="A part of the recording could not be uploaded."})}
function drain(final){while(pending.size>=cfg.part){sendPart(pending.slice(0,cfg.part,mime));pending=pending.slice(cfg.part,pending.size,mime)}if(final&&(pending.size>0||partNo===0)){sendPart(pending);pending=new Blob()}}
async function camera(){try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:1280},height:{ideal:720}},audio:{echoCancellation:true,noiseSuppression:true}});cam.srcObject=stream;cam.hidden=false;show("start");state.textContent="Camera ready";i=0;say()}catch(e){msg.textContent="The camera could not start: "+e.message}}
function pickMime(){const c=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm"];for(const m of c)if(window.MediaRecorder&&MediaRecorder.isTypeSupported(m))return m;return""}
async function start(){mime=pickMime();try{rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:2500000}:{})}catch(e){msg.textContent="Recording is not supported here: "+e.message;return}mime=rec.mimeType||mime||"video/mp4";const b=await post("commentary/"+cfg.cid+"/begin",{mime});if(!b.ok){msg.textContent=b.line;return}
rec.ondataavailable=e=>{if(e.data&&e.data.size){pending=new Blob([pending,e.data],{type:mime});drain(false)}};
rec.start(2000);t0=performance.now();stage.classList.add("live");state.classList.add("on");state.textContent="Recording";show("next","finish","exit");i=0;say();
try{lock=await navigator.wakeLock.request("screen")}catch(e){}}
function next(){if(!rec||rec.state!=="recording")return;if(i<paras.length)i+=1;say()}
async function finish(){show();state.textContent="Finishing";state.classList.remove("on");const seconds=(performance.now()-t0)/1000;
await new Promise(r=>{rec.onstop=r;rec.stop()});drain(true);await queue;stream.getTracks().forEach(t=>t.stop());if(lock)lock.release().catch(()=>{});
if(failed){msg.textContent="Some of the recording did not upload. It was not kept.";return}
prompt.hidden=true;msg.textContent="Uploaded. Making the package, which takes a few minutes. You can leave this page; it carries on.";state.textContent="Making the package";
const f=await post("package/"+cfg.cid+"/finish",{seconds}).catch(()=>({ok:false,line:"The connection dropped. The package will be made at the next check."}));
msg.textContent=f.line||"";btn("exit").hidden=false}
btn("camera").onclick=camera;btn("start").onclick=start;btn("next").onclick=next;btn("finish").onclick=finish;btn("exit").onclick=()=>stage.classList.remove("live");
prompt.addEventListener("click",next);
document.addEventListener("keydown",e=>{if(e.code!=="Space"||!rec||rec.state!=="recording")return;e.preventDefault();next()});
})();`;
