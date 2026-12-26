// Admin's page for a news package (2026-12-09): the script to edit, then a
// teleprompter that shows it a paragraph at a time, large, near the camera,
// while the camera records him reading it in one go. The recording itself
// runs in /package.js (PACKAGE_JS below), uploading in parts as the
// commentary recorder does. /admin/clips/<clip>/package/<id>.

import type { CommentaryRow } from "../../clips/commentary";
import { PART_BYTES } from "../../clips/commentary";
import { type ClipRow, clipHeadline } from "../../clips/data";
import { esc, shell } from "../layout";
import { adminFrame } from "./admin-frame";
import { statusOf, stepsOf, studioFlash, studioHead, studioPanel, studioResult } from "./studio";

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

/** What a package page is about: a clip (a news package) or a piece (a
 *  video essay, 2026-12-10). */
export type StudioSubject =
  | { kind: "clip"; clip: ClipRow }
  | {
      kind: "piece";
      slug: string;
      title: string;
      clips: number;
      chart: boolean;
      cards: number;
      /** Made from an idea (essay-ideas.ts), not one piece's top. */
      fromIdea?: boolean;
    };

export function renderPackage(
  subject: ClipRow | StudioSubject,
  r: CommentaryRow,
  flash: { error?: string | undefined; done?: string | undefined },
): string {
  const s: StudioSubject =
    "kind" in subject && (subject.kind === "clip" || subject.kind === "piece") && !("id" in subject)
      ? subject
      : { kind: "clip", clip: subject as ClipRow };
  const essay = s.kind === "piece";
  const noun = essay ? "video essay" : "package";
  const meta = parse<{ title?: string }>(r.plan, {});
  const script = r.script ?? "";
  const words = script.split(/\s+/).filter(Boolean).length;
  const recorded = ["recorded", "rendering", "done", "failed"].includes(r.status);
  const steps = stepsOf([
    ["script", "Script", words > 0],
    ["rec", "Record", recorded],
    ["video", essay ? "The video essay" : "The package", r.status === "done"],
  ]);
  const data = JSON.stringify({ cid: r.id, part: PART_BYTES, paras: paragraphsOf(script) }).replace(
    /</g,
    "\\u003c",
  );
  const form = `<form method="post" action="/op/admin/clips/package/script" data-script><input type="hidden" name="cid" value="${r.id}">
<label class="st-field"><span>Headline <small>under 70 characters, naming the subject</small></span><input class="st-input" name="title" value="${esc(meta.title ?? "")}" maxlength="120"></label>
<label class="st-field"><span>Script <small>a blank line between paragraphs; each paragraph shows on its own while you read</small></span><textarea class="st-text" name="script" rows="8" spellcheck="true" data-words>${esc(script)}</textarea></label>
<div class="st-save"><button type="submit" class="btn primary">Save the script</button><span class="st-count" data-count>${words} words, about ${Math.round(words / 2.6)} seconds read aloud</span></div></form>`;
  const rec = `<ul class="st-tips"><li>Hold the phone upright at eye level, the camera near the words.</li><li>Read at your own pace; pauses are fine and are where the pictures change.</li><li>Tap the words or press space for the next paragraph.</li></ul>
<div class="rc-stage" data-pkg="${esc(data)}">
<div class="rc-prompt" data-prompt hidden></div>
<video class="pk-cam" data-cam playsinline muted autoplay hidden></video>
<div class="rc-bar"><span class="rc-state" data-state>Not started</span><span class="rc-up" data-up></span></div>
<div class="rc-ctl">
<button type="button" class="btn primary" data-act="camera">Get the camera ready</button>
<button type="button" class="btn primary" data-act="start" hidden>Start recording</button>
<button type="button" class="btn primary big" data-act="next" hidden>Next paragraph</button>
<button type="button" class="btn" data-act="finish" hidden>Finish and make the ${noun}</button>
<button type="button" class="btn ghost" data-act="exit" hidden>Leave full screen</button>
</div>
<p class="rc-msg" data-msg></p>
</div><noscript><p>The recorder needs JavaScript.</p></noscript>`;
  const action =
    r.status === "done" && r.out_id
      ? `<a href="/admin/clips/${r.out_id}" class="btn primary">Open the ${noun}</a>`
      : r.status === "recorded" || r.status === "rendering"
        ? ""
        : `<a href="#rec" class="btn primary">Record</a>`;
  const crumb =
    s.kind === "clip"
      ? { clipId: s.clip.id, clipTitle: clipHeadline(s.clip) }
      : { clipId: "", clipTitle: "Video essays", crumbHref: "/admin/clips/essays" };
  const subjectTitle = s.kind === "clip" ? clipHeadline(s.clip) : s.title;
  const scriptLead =
    s.kind === "clip"
      ? "What you read to camera. Your face opens and closes the package; in between, your voice runs over footage of the story, receipt cards from the story file and a soundbite or two, chosen after you record from what you actually said."
      : `${s.fromIdea ? `Written by Claude from everything <a href="/admin/clips/essays" class="ulink">the idea</a> draws on; read it through and change anything that is not how you would say it.` : `The top of <a href="/articles/${esc(s.slug)}" class="ulink">the piece</a>, as written to be read aloud; change it here if you want.`} Your face opens and closes the essay; in between, what is seen under each sentence is chosen after you record, from what you actually said: ${[s.clips ? `footage from ${s.clips} clip${s.clips === 1 ? "" : "s"}${s.fromIdea ? "" : " of the story"}` : "", s.chart ? `${s.chart && s.fromIdea ? "the pieces' charts" : "the piece's chart"}, drawn large` : "", s.cards ? `${s.cards} statements from the story file${s.fromIdea ? "s" : ""} as cards` : ""].filter(Boolean).join(", ") || "your face throughout, since there are no clips, chart or story file to show yet"}.`;
  const path = essay
    ? `/admin/clips/essays/${r.id}`
    : `/admin/clips/${crumb.clipId}/package/${r.id}`;
  const body = `${studioHead({
    kind: essay ? "Video essay" : "News package",
    ...crumb,
    title: meta.title || `${essay ? "Video essay" : "News package"} on ${subjectTitle}`,
    status: statusOf(r.status),
    steps,
    action,
  })}${studioFlash(flash)}
${studioPanel(1, "script", "Script", scriptLead, form)}
${studioPanel(2, "rec", "Record", "One take, start to finish. The script shows a paragraph at a time near the top of the screen.", rec)}
${studioPanel(3, "video", essay ? "The video essay" : "The package", "", studioResult({ status: r.status, error: r.error, token: r.token, outId: r.out_id, cid: r.id, noun }))}
<script defer src="/package.js"></script>`;
  return shell({
    title: essay ? "Video essay" : "News package",
    description: essay ? "Record a video essay." : "Record a news package.",
    path,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", body),
  });
}

/** The recorder (served at /package.js): the camera records the whole read;
 *  the script shows a paragraph at a time; the recording uploads in equal
 *  parts as it goes, through the commentary's own upload addresses. */
export const PACKAGE_JS = `(()=>{const t=document.querySelector("[data-words]"),n=document.querySelector("[data-count]");if(t&&n)t.addEventListener("input",()=>{const w=t.value.split(/\\s+/).filter(Boolean).length;n.textContent=w+" words, about "+Math.round(w/2.6)+" seconds read aloud"})})();
(()=>{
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
