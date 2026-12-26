// Admin's Practice (2026-12-10): a ladder of four speaking steps on any
// published piece, the takes kept with what each measured. /admin/practice
// lists pieces and every take; /admin/practice/<slug>?step=N is one step on
// one piece: what shows while he speaks, the recorder, and that step's takes.
// The recorder runs in /practice.js (PRACTICE_JS below).

import { PART_BYTES } from "../../clips/commentary";
import { dayWords } from "../../clips/data";
import { type Feedback, compared, longest } from "../../practice/feedback";
import { type Material, STEPS, type Take, firstSentenceOf } from "../../practice/practice";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";

type Flash = { error?: string | undefined; done?: string | undefined };

const flashHtml = (f: Flash) =>
  f.error
    ? `<p class="flash err">${esc(f.error)}</p>`
    : f.done
      ? `<p class="flash">${esc(f.done)}</p>`
      : "";

const STATUS: Record<string, string> = {
  recording: "Not finished",
  recorded: "Waiting to be heard",
  rendering: "Being heard",
  failed: "Could not be heard",
};

const day = (s: string) => s.slice(0, 16).replace("T", " ");
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** The numbers for one take, as one line of short facts. */
export function numbers(f: Feedback): string[] {
  const out = [
    clock(f.seconds),
    `${f.wpm} words a minute`,
    `${f.fillers.total} filler${f.fillers.total === 1 ? "" : "s"} (${f.fillers.perMin} a minute)`,
    f.pauses.length
      ? `${f.pauses.length} pause${f.pauses.length === 1 ? "" : "s"}, longest ${longest(f)} s`
      : "no long pauses",
  ];
  if (f.coverage != null) out.push(`${pct(f.coverage)} of the text`);
  if (f.points)
    out.push(`${f.points.filter((p) => p.said).length} of ${f.points.length} points reached`);
  return out;
}

/** One take, with what it measured and what changed since the one before. */
export function takeHtml(t: Take, before: Feedback | null): string {
  const ext = /webm/.test(t.rec_mime ?? "") ? "webm" : "mp4";
  const f = t.plan.feedback;
  const head = `<div class="pr-th"><b>${esc(day(t.created_at))}</b><span>Step ${t.plan.step}</span></div>`;
  if (!f) {
    const busy = t.status === "recorded" || t.status === "rendering";
    return `<li class="pr-take">${head}<p class="pr-st">${esc(STATUS[t.status] ?? t.status)}${t.error ? `: ${esc(t.error)}` : ""}</p>${busy ? `<div class="jrow" data-job-for="${esc(t.id)}"><div class="jbar"><span style="width:5%"></span></div><span class="job-n">Listening, about a minute</span></div>` : ""}</li>`;
  }
  const change = compared(f, before);
  const kinds = Object.entries(f.fillers.kinds)
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `“${esc(k)}” ${n}`)
    .join(", ");
  const list = (title: string, xs: string[] | undefined) =>
    xs?.length
      ? `<div class="pr-l"><h4>${title}</h4><ul>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`
      : "";
  const points = f.points
    ? `<div class="pr-l"><h4>The points</h4><ul class="pr-pts">${f.points
        .map(
          (p) =>
            `<li class="${p.said ? "y" : "n"}"><span>${p.said ? "Reached" : "Missed"}</span><span class="pr-pt">${esc(firstSentenceOf(p.text))}${p.share != null ? ` <small>${pct(p.share)} of its words</small>` : ""}</span></li>`,
        )
        .join("")}</ul></div>`
    : "";
  const pauses = f.pauses.length
    ? `<p class="pr-p">Pauses at ${f.pauses
        .slice(0, 12)
        .map((p) => `${clock(p.at)} (${p.s} s)`)
        .join(", ")}</p>`
    : "";
  return `<li class="pr-take">${head}
<p class="pr-n">${numbers(f).map(esc).join(' <span aria-hidden="true">/</span> ')}</p>
${change.length ? `<p class="pr-c">Since the last take: ${esc(change.join("; "))}.</p>` : ""}
${kinds ? `<p class="pr-p">Fillers: ${kinds}</p>` : ""}${pauses}
${list("Left out", f.skipped)}${list("Said, not in the text", f.added)}${points}
<details class="pr-d"><summary>Watch it and read what was heard</summary><video controls preload="none" playsinline src="/clips/rec/${esc(t.token)}.${ext}"></video><p>${esc(f.heard)}</p></details>
</li>`;
}

/** The step bar: four steps, in order. */
function stepBar(slug: string, step: number, have: Set<number>): string {
  return `<nav class="pr-steps" aria-label="Steps">${STEPS.map(
    (s) =>
      `<a href="/admin/practice/${esc(slug)}?step=${s.n}" class="pr-step${s.n === step ? " on" : ""}${have.has(s.n) ? "" : " none"}"${s.n === step ? ' aria-current="page"' : ""}><b>${s.n}</b><span>${esc(s.name)}</span></a>`,
  ).join("")}</nav>`;
}

export interface PracticeClip {
  id: string;
  headline: string;
  src: string;
}

/** One step on one piece. */
export function renderPracticePiece(a: {
  slug: string;
  title: string;
  step: number;
  material: Material | null;
  have: Set<number>;
  takes: Take[];
  clips: PracticeClip[];
  clip?: string | undefined;
  flash: Flash;
}): string {
  const s = STEPS.find((x) => x.n === a.step) ?? STEPS[0];
  const clip = a.clips.find((c) => c.id === a.clip) ?? a.clips[0];
  const m = a.material;
  let body = "";
  if (!m)
    body = `<p class="pr-none">${a.step === 3 ? "This piece has no skeleton to speak from. Choose another step or another piece." : "This piece has nothing to read for this step."}</p>`;
  else if (a.step === 4 && !clip)
    body = `<p class="pr-none">No clips are filed with this piece yet. Choose another piece for this step.</p>`;
  else {
    const cfg = JSON.stringify({
      slug: a.slug,
      step: a.step,
      clip: clip?.id ?? null,
      part: PART_BYTES,
    });
    const shown =
      a.step === 4 && clip
        ? `<div class="pr-clip"><video controls preload="metadata" playsinline src="${esc(clip.src)}"></video><p>${esc(clip.headline)}</p>${
            a.clips.length > 1
              ? `<p class="pr-more">Other clips: ${a.clips
                  .filter((c) => c.id !== clip.id)
                  .map(
                    (c) =>
                      `<a href="/admin/practice/${esc(a.slug)}?step=4&amp;clip=${esc(c.id)}">${esc(c.headline)}</a>`,
                  )
                  .join(" · ")}</p>`
              : ""
          }</div>`
        : `<div class="pr-prompt" data-shown>${m.prompt.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`;
    body = `${shown}
<div class="rc-stage pr-stage" data-practice="${esc(cfg)}">
<video class="pk-cam" data-cam playsinline muted autoplay hidden></video>
<div class="rc-bar"><span class="rc-state" data-state>Not started</span><span class="rc-up" data-up></span></div>
<div class="rc-ctl">
<button type="button" class="btn primary" data-act="camera">Get the camera ready</button>
<button type="button" class="btn primary" data-act="start" hidden>Start the take</button>
<button type="button" class="btn primary" data-act="finish" hidden>Finish the take</button>
</div>
<p class="rc-msg" data-msg></p>
</div><noscript><p>The recorder needs JavaScript.</p></noscript>`;
  }
  const here = a.takes.filter((t) => t.plan.step === a.step);
  const items = here
    .map((t, i) => {
      const before = here.slice(i + 1).find((x) => x.plan.feedback)?.plan.feedback ?? null;
      return takeHtml(t, before);
    })
    .join("");
  const page = `<p class="up-back"><a href="/admin/practice">Practice</a></p>${adminHead(
    a.title,
    esc(s?.name ?? ""),
    `<a class="btn sm ghost" href="/articles/${esc(a.slug)}">Read the piece</a>`,
  )}${flashHtml(a.flash)}
${stepBar(a.slug, a.step, a.have)}
<section class="pr-sec"><p class="pr-note">${esc(s?.note ?? "")}</p>${body}</section>
<section class="pr-sec"><h2>Your takes at this step</h2>${items ? `<ul class="pr-takes">${items}</ul>` : `<p class="pr-none">No takes yet. The first one is the one to beat.</p>`}</section>
<script defer src="/practice.js"></script>`;
  return shell({
    title: `Practice: ${a.title}`,
    description: "Practise speaking a piece.",
    path: `/admin/practice/${a.slug}`,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", page),
  });
}

export interface PracticePiece {
  slug: string;
  title: string;
  date: string;
  takes: number;
}

const SHOWN = 8;
/** Every piece, and every take, newest first. */
export function renderPractice(a: {
  pieces: PracticePiece[];
  takes: Array<Take & { title: string }>;
  flash: Flash;
}): string {
  const rows = a.takes
    .slice(0, 30)
    .map((t) => {
      const f = t.plan.feedback;
      return `<tr><td>${esc(day(t.created_at))}</td><td><a href="/admin/practice/${esc(t.plan.piece)}?step=${t.plan.step}">${esc(t.title)}</a></td><td>${t.plan.step}</td>${
        f
          ? `<td>${clock(f.seconds)}</td><td>${f.wpm}</td><td>${f.fillers.perMin}</td><td>${longest(f) || "–"}</td><td>${f.coverage != null ? pct(f.coverage) : f.points ? `${f.points.filter((p) => p.said).length} of ${f.points.length}` : "–"}</td>`
          : `<td colspan="5">${esc(STATUS[t.status] ?? t.status)}</td>`
      }</tr>`;
    })
    .join("");
  const table = rows
    ? `<div class="pr-wrap"><table class="pr-t"><thead><tr><th>When</th><th>Piece</th><th>Step</th><th>Length</th><th>Words a minute</th><th>Fillers a minute</th><th>Longest pause (s)</th><th>Text or points</th></tr></thead><tbody>${rows}</tbody></table></div>`
    : `<p class="pr-none">No takes yet. Start with step 1 on any piece below.</p>`;
  const each = a.pieces.map(
    (p) =>
      `<li><a href="/admin/practice/${esc(p.slug)}?step=1"><b>${esc(p.title)}</b><span>${esc(dayWords(p.date))}${p.takes ? `, ${p.takes} take${p.takes === 1 ? "" : "s"}` : ""}</span></a></li>`,
  );
  const list = each.slice(0, SHOWN).join("");
  const rest = each.slice(SHOWN).join("");
  const steps = `<ol class="pr-ladder">${STEPS.map((s) => `<li><b>${esc(s.name)}.</b> ${esc(s.note)}</li>`).join("")}</ol>`;
  const page = `${adminHead(
    "Practice",
    "Four steps from reading a piece aloud to talking without notes. Every take is recorded, transcribed and measured, and kept, so you can see the change over time.",
  )}${clipsTabs("practice")}${flashHtml(a.flash)}
<section class="pr-sec">${steps}</section>
<section class="pr-sec"><h2>Your takes</h2>${table}</section>
<section class="pr-sec"><h2>Choose a piece</h2><ul class="pr-pieces">${list}</ul>${rest ? `<details class="rw-old"><summary>${each.length - SHOWN} older</summary><ul class="pr-pieces">${rest}</ul></details>` : ""}</section>`;
  return shell({
    title: "Practice",
    description: "Speaking practice.",
    path: "/admin/practice",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", page),
  });
}

/** The recorder (served at /practice.js): one take, recorded whole and
 *  uploaded in parts as it goes, through the commentary's upload addresses. */
export const PRACTICE_JS = `(()=>{
const stage=document.querySelector("[data-practice]");if(!stage)return;
const cfg=JSON.parse(stage.getAttribute("data-practice"));
const $=s=>stage.querySelector(s);
const cam=$("[data-cam]"),state=$("[data-state]"),up=$("[data-up]"),msg=$("[data-msg]");
const btn=a=>$('[data-act="'+a+'"]');
const show=(...as)=>{["camera","start","finish"].forEach(a=>{btn(a).hidden=!as.includes(a)})};
let stream=null,rec=null,t0=0,lock=null,cid="",pending=new Blob(),partNo=0,queue=Promise.resolve(),sent=0,failed=false,mime="",tick=null;
const mb=n=>(n/1048576).toFixed(1)+" MB";
const post=(path,body)=>fetch("/op/admin/"+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}).then(r=>r.json());
function sendPart(blob){partNo+=1;const n=partNo;queue=queue.then(async()=>{for(let k=0;k<4;k++){try{const r=await fetch("/op/admin/clips/commentary/"+cid+"/part/"+n,{method:"PUT",body:blob});const j=await r.json();if(j.ok){sent+=blob.size;up.textContent="Uploaded "+mb(sent);return}msg.textContent=j.line||"A part was refused."}catch(e){msg.textContent="Upload trouble, trying again."}await new Promise(r=>setTimeout(r,1500*(k+1)))}failed=true;msg.textContent="A part of the take could not be uploaded."})}
function drain(final){while(pending.size>=cfg.part){sendPart(pending.slice(0,cfg.part,mime));pending=pending.slice(cfg.part,pending.size,mime)}if(final&&(pending.size>0||partNo===0)){sendPart(pending);pending=new Blob()}}
async function camera(){try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:1280},height:{ideal:720}},audio:{echoCancellation:true,noiseSuppression:true}});cam.srcObject=stream;cam.hidden=false;show("start");state.textContent="Camera ready"}catch(e){msg.textContent="The camera could not start: "+e.message}}
function pickMime(){const c=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm"];for(const m of c)if(window.MediaRecorder&&MediaRecorder.isTypeSupported(m))return m;return""}
async function start(){mime=pickMime();try{rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:1500000}:{})}catch(e){msg.textContent="Recording is not supported here: "+e.message;return}mime=rec.mimeType||mime||"video/mp4";
const n=await post("practice/new",{slug:cfg.slug,step:cfg.step,clip:cfg.clip}).catch(()=>({ok:false,line:"The connection dropped."}));if(!n.ok){msg.textContent=n.line;return}cid=n.id;
const b=await post("clips/commentary/"+cid+"/begin",{mime});if(!b.ok){msg.textContent=b.line;return}
rec.ondataavailable=e=>{if(e.data&&e.data.size){pending=new Blob([pending,e.data],{type:mime});drain(false)}};
rec.start(2000);t0=performance.now();stage.classList.add("on");state.classList.add("on");show("finish");msg.textContent="";
tick=setInterval(()=>{const s=Math.round((performance.now()-t0)/1000);state.textContent="Recording "+Math.floor(s/60)+":"+String(s%60).padStart(2,"0")},500);
try{lock=await navigator.wakeLock.request("screen")}catch(e){}}
async function finish(){show();clearInterval(tick);state.textContent="Finishing";state.classList.remove("on");const seconds=(performance.now()-t0)/1000;
await new Promise(r=>{rec.onstop=r;rec.stop()});drain(true);await queue;stream.getTracks().forEach(t=>t.stop());cam.hidden=true;if(lock)lock.release().catch(()=>{});stage.classList.remove("on");
if(failed){msg.textContent="Some of the take did not upload. It was not kept.";return}
const f=await post("practice/"+cid+"/finish",{seconds}).catch(()=>({ok:false,line:"The connection dropped. The take will be heard at the next check."}));
msg.textContent=f.line||"";state.textContent=f.ok?"Listening":"Stopped";if(f.ok)setTimeout(()=>location.reload(),1500)}
btn("camera").onclick=camera;btn("start").onclick=start;btn("finish").onclick=finish;
})();`;
