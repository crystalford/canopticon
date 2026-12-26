// The Studio's Productions pages (2026-12-21): the videos being made, and one
// video laid out shot by shot (see src/productions/productions.ts).

import {
  HOW,
  type How,
  type Picture,
  type Production,
  type Shot,
  motionCents,
  readyFor,
  secondsOf,
} from "../../productions/productions";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";
import { type StudioStatus, stepsOf, studioFlash, studioHead, studioPanel } from "./studio";

type Flash = { error?: string | undefined; done?: string | undefined };

const src = (id: string) => `/admin/productions/picture/${id}`;
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

const page = (title: string, path: string, body: string) =>
  shell({
    title,
    description: "Lay a video out shot by shot.",
    path,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", body),
  });

export function renderProductions(
  list: Array<{ p: Production; shots: Shot[] }>,
  flash: Flash,
): string {
  const cards = list
    .map(({ p, shots }) => {
      const pics = shots.filter((s) => s.picture_id).slice(0, 5);
      const secs = shots.reduce((n, s) => n + secondsOf(s), 0);
      return `<li><a class="pd-card" href="/admin/productions/${esc(p.slug)}"><span class="pd-film">${pics.map((s) => `<img src="${src(s.picture_id as string)}" alt="" loading="lazy">`).join("")}</span><b>${esc(p.title)}</b><span class="adm-k">${shots.length} shots, ${clock(secs)}. ${pics.length ? shots.filter((s) => s.picture_id).length : 0} with a picture, ${shots.filter((s) => s.voice_s).length} recorded.</span></a></li>`;
    })
    .join("");
  return page(
    "Productions",
    "/admin/productions",
    `${adminHead("Videos", "Videos being made. Each is settled on still pictures and your voice first, so motion is only paid for once the video already works.")}${clipsTabs("productions")}${studioFlash(flash)}${list.length ? `<ul class="pd-list">${cards}</ul>` : '<div class="st-empty"><p>No videos being made. One starts from an idea.</p><p><a href="/admin/clips/essays" class="btn">Open Video ideas</a></p></div>'}`,
  );
}

function shotCard(s: Shot, pics: Picture[], busy: boolean): string {
  const mine = pics.filter((p) => p.shot_id === s.id);
  const todo = readyFor(s);
  const cost = motionCents(s);
  const hows = (Object.keys(HOW) as How[])
    .map((h) => `<option value="${h}"${h === s.how ? " selected" : ""}>${HOW[h]}</option>`)
    .join("");
  const thumbs = mine
    .slice(0, 12)
    .map((p) =>
      p.id === s.picture_id
        ? `<li class="on"><img src="${src(p.id)}" alt="The picture kept" loading="lazy"></li>`
        : `<li><form method="post" action="/op/admin/productions/keep"><input type="hidden" name="id" value="${p.id}"><button type="submit" title="Keep this one"><img src="${src(p.id)}" alt="Keep this one instead" loading="lazy"></button></form></li>`,
    )
    .join("");
  return `<li class="pd-shot" id="s-${s.id}" data-shot="${s.id}">
<div class="pd-pic">${s.picture_id ? `<img src="${src(s.picture_id)}" alt="Shot ${s.n}: ${esc(s.shows)}" loading="lazy" data-kept>` : '<div class="pd-none">No picture yet</div>'}</div>
<div class="pd-main"><p class="pd-top"><b>${s.n}</b><span>${secondsOf(s)} s${s.voice_s ? "" : " (estimate)"}</span><span>${HOW[s.how]}</span>${cost ? `<span>motion about ${dollars(cost)}</span>` : ""}</p>
<p class="pd-line">${esc(s.line)}</p><p class="adm-k">${esc(s.shows)}</p>
${todo.length ? `<ul class="pd-todo">${todo.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : '<p class="pd-ok">Settled. Ready for motion.</p>'}
<div class="st-row">${busy ? '<button class="btn sm" disabled>Making pictures…</button>' : s.picture_prompt ? `<form method="post" action="/op/admin/productions/picture"><input type="hidden" name="id" value="${s.id}"><button type="submit" class="btn sm">${mine.length ? "Two more pictures" : "Make two pictures"}</button></form>` : ""}<label class="btn sm">Use my own<input type="file" accept="image/*" data-own hidden></label></div>
${mine.length > 1 ? `<ul class="pd-thumbs">${thumbs}</ul>` : ""}
${s.picture_id ? `<form class="pd-change" data-change><input class="st-input" name="what" maxlength="300" placeholder="Change something in this picture" aria-label="What to change in the picture"><button type="submit" class="btn sm">Change it</button></form>` : ""}
<details class="pd-more"><summary>Edit this shot</summary><form method="post" action="/op/admin/productions/shot"><input type="hidden" name="id" value="${s.id}">
<label class="st-field"><span>What you say</span><textarea class="st-text" name="line" rows="3">${esc(s.line)}</textarea></label>
<label class="st-field"><span>What is on screen</span><textarea class="st-text" name="shows" rows="2">${esc(s.shows)}</textarea></label>
<label class="st-field"><span>How it is made</span><select class="st-input" name="how">${hows}</select></label>
<label class="st-field"><span>The picture</span><small>What the camera sees. The look of the whole video is added to it.</small><textarea class="st-text" name="picture_prompt" rows="4">${esc(s.picture_prompt)}</textarea></label>
<label class="st-field"><span>What moves</span><small>One thing, and one camera move. Never describe the picture again.</small><textarea class="st-text" name="motion" rows="2">${esc(s.motion)}</textarea></label>
<label class="st-field"><span>What the last frame shows</span><textarea class="st-text" name="ends_on" rows="2">${esc(s.ends_on)}</textarea></label>
<button type="submit" class="btn primary">Save</button></form></details></div></li>`;
}

export function renderProduction(a: {
  p: Production;
  shots: Shot[];
  pictures: Picture[];
  busy: Set<string>;
  flash: Flash;
}): string {
  const { p, shots } = a;
  const secs = shots.reduce((n, s) => n + secondsOf(s), 0);
  const voiced = shots.filter((s) => s.voice_s).length;
  const pictured = shots.filter((s) => s.picture_id).length;
  const settled = shots.filter((s) => !readyFor(s).length).length;
  const motion = shots.reduce((n, s) => n + motionCents(s), 0);
  const spent = a.pictures.reduce((n, x) => n + x.cents, 0);
  const all = (n: number) => shots.length > 0 && n === shots.length;
  const status: StudioStatus = all(settled)
    ? { word: "Settled, ready for motion", tone: "ok" }
    : { word: `${settled} of ${shots.length} shots settled`, tone: "idle" };
  const cut = JSON.stringify(
    shots.map((s) => ({
      id: s.id,
      line: s.line,
      s: secondsOf(s),
      pic: s.picture_id ? src(s.picture_id) : "",
      voice: s.voice_key ? `/admin/productions/voice/${s.id}?v=${s.voice_key.slice(-8)}` : "",
    })),
  );
  const facts = `<dl class="pd-facts"><div><dt>Length</dt><dd>${clock(secs)}</dd></div><div><dt>Pictures</dt><dd>${pictured} of ${shots.length}</dd></div><div><dt>Your voice</dt><dd>${voiced} of ${shots.length}</dd></div><div><dt>Spent on pictures</dt><dd>${dollars(spent)}</dd></div><div><dt>Motion would cost</dt><dd>${dollars(motion)}</dd></div></dl>`;
  const roughCut = `<div class="pd-cut" data-cut="${esc(cut)}"><div class="pd-screen"><img alt="" data-img><p data-say></p></div><div class="pd-side">${facts}<div class="st-row"><button type="button" class="btn primary" data-play>Play the rough cut</button><label class="adm-k"><input type="checkbox" data-words checked> Show the words</label></div><p class="adm-k" data-at></p></div></div>`;
  const record = `<div class="pd-rec" data-rec><p class="pd-count" data-n></p><p class="pd-read" data-read></p><div class="st-row"><button type="button" class="btn primary" data-act="rec">Record this line</button><button type="button" class="btn" data-act="hear" hidden>Hear it</button><button type="button" class="btn" data-act="back">Back</button><button type="button" class="btn" data-act="next">Next line</button></div><p class="adm-k" data-msg role="status"></p></div>`;
  const body = `${studioHead({
    kind: "Production",
    clipId: "",
    clipTitle: "Productions",
    crumbHref: "/admin/productions",
    title: p.title,
    status,
    steps: stepsOf([
      ["cut", "Rough cut", all(pictured)],
      ["voice", "Your voice", all(voiced)],
      ["shots", "Shots settled", all(settled)],
    ]),
  })}${studioFlash(a.flash)}${studioPanel(1, "cut", "Rough cut", esc(p.point ?? ""), roughCut)}${studioPanel(2, "voice", "Your voice", "One line at a time, any line again as often as you like. Each shot then lasts exactly as long as you take to say it.", record)}${studioPanel(3, "shots", "Shots", "Every shot is settled here before any motion is paid for. A picture costs about 2 cents.", `<ol class="pd-shots">${shots.map((s) => shotCard(s, a.pictures, a.busy.has(s.id))).join("")}</ol>`)}${
    p.notes
      ? studioPanel(
          4,
          "notes",
          "What it rests on",
          "",
          `<div class="pd-notes">${p.notes
            .split("\n")
            .filter(Boolean)
            .map((l) => `<p>${esc(l)}</p>`)
            .join("")}</div>`,
        )
      : ""
  }<script src="/productions.js" defer></script>`;
  return page(p.title, `/admin/productions/${p.slug}`, body);
}

/** The page's script: the rough cut, the line recorder, and the two actions
 *  that need the browser (his own picture; shrinking the one to change). */
export const PRODUCTIONS_JS = `(()=>{
const box=document.querySelector("[data-cut]");if(!box)return;
const shots=JSON.parse(box.getAttribute("data-cut"));
const $=(s,r=document)=>r.querySelector(s);
const img=$("[data-img]",box),say=$("[data-say]",box),play=$("[data-play]",box),at=$("[data-at]",box),wordsOn=$("[data-words]",box);
const total=shots.reduce((n,s)=>n+s.s,0);let run=0,sound=null;
const still=i=>{const s=shots[i];if(!s)return;if(s.pic){img.src=s.pic;img.hidden=false}else img.hidden=true;say.textContent=s.line;say.hidden=!wordsOn.checked;at.textContent="Shot "+(i+1)+" of "+shots.length};
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
shots.forEach(s=>{if(s.pic){const p=new Image();p.src=s.pic}});
function stop(){run++;if(sound){sound.pause();sound=null}img.getAnimations().forEach(a=>a.cancel());play.textContent="Play the rough cut"}
async function start(){stop();const me=run;play.textContent="Stop";
for(let i=0;me===run&&shots.length;i=(i+1)%shots.length){const s=shots[i];still(i);
if(!calm&&s.pic)img.animate([{transform:"scale(1)"},{transform:"scale(1.07)"}],{duration:s.s*1000,fill:"forwards",easing:"linear"});
if(s.voice){sound=new Audio(s.voice);await new Promise(r=>{const end=()=>{clearTimeout(t);r()};const t=setTimeout(end,(s.s+4)*1000);sound.onended=end;sound.onerror=()=>setTimeout(end,s.s*1000);sound.onpause=()=>{if(me!==run)end()};sound.play().catch(()=>setTimeout(end,s.s*1000))})}
else await new Promise(r=>setTimeout(r,s.s*1000))}}
play.onclick=()=>play.textContent==="Stop"?stop():start();wordsOn.onchange=()=>{say.hidden=!wordsOn.checked};still(0);
const tell=(c,t)=>{let p=$("[data-tell]",c);if(!p){p=document.createElement("p");p.className="adm-k";p.dataset.tell="";p.setAttribute("role","status");$(".pd-main",c).append(p)}p.textContent=t};
const rec=$("[data-rec]"),b=a=>$('[data-act="'+a+'"]',rec),msg=$("[data-msg]",rec);
let k=Math.max(0,shots.findIndex(s=>!s.voice)),mr=null,stream=null,t0=0;
const show=()=>{const s=shots[k];$("[data-n]",rec).textContent="Line "+(k+1)+" of "+shots.length+(s.voice?", recorded":"");$("[data-read]",rec).textContent=s.line;b("hear").hidden=!s.voice;b("rec").textContent=s.voice?"Record it again":"Record this line";b("back").disabled=k===0;b("next").disabled=k===shots.length-1};
b("back").onclick=()=>{if(!mr&&k>0){k--;show()}};b("next").onclick=()=>{if(!mr&&k<shots.length-1){k++;show()}};
b("hear").onclick=()=>new Audio(shots[k].voice).play();
b("rec").onclick=async()=>{if(mr){mr.stop();return}
try{stream=stream||await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}catch(e){msg.textContent="The microphone could not start: "+e.message;return}
stop();const types=["audio/mp4","audio/webm;codecs=opus","audio/webm"],m=types.find(t=>MediaRecorder.isTypeSupported(t))||"";const parts=[],i=k;
mr=new MediaRecorder(stream,{...(m?{mimeType:m}:{}),audioBitsPerSecond:192000});mr.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
mr.onstop=async()=>{const secs=(performance.now()-t0)/1000,type=mr.mimeType||m||"audio/mp4",blob=new Blob(parts,{type});mr=null;b("rec").disabled=true;msg.textContent="Keeping it…";
let j={ok:false,line:"The connection dropped. Record it again."};try{const r=await fetch("/op/admin/productions/voice/"+shots[i].id+"?s="+secs.toFixed(2),{method:"PUT",headers:{"content-type":type},body:blob});j=await r.json()}catch(e){}
b("rec").disabled=false;msg.textContent=j.line;if(j.ok){shots[i].voice=URL.createObjectURL(blob);shots[i].s=secs;if(k<shots.length-1)k++;else msg.textContent="That was the last line. Play the rough cut to hear it all."}show()};
mr.start();t0=performance.now();b("rec").textContent="Done";msg.textContent="Recording"};
if(shots.length)show();
document.addEventListener("change",async e=>{const f=e.target;if(!f.matches("[data-own]")||!f.files[0])return;const card=f.closest("[data-shot]"),id=card.dataset.shot;tell(card,"Uploading…");const r=await fetch("/op/admin/productions/own/"+id,{method:"PUT",body:f.files[0]}).then(r=>r.json()).catch(()=>({ok:false,line:"The picture did not upload."}));if(r.ok)location.reload();else tell(card,r.line)});
document.addEventListener("submit",async e=>{const f=e.target;if(!f.matches("[data-change]"))return;e.preventDefault();const card=f.closest("[data-shot]"),kept=$("[data-kept]",card),what=f.what.value.trim();if(!what)return;const btn=$("button",f);btn.disabled=true;btn.textContent="Sending…";
await kept.decode().catch(()=>{});const z=500/Math.max(kept.naturalWidth,kept.naturalHeight),c=document.createElement("canvas");c.width=Math.round(kept.naturalWidth*z);c.height=Math.round(kept.naturalHeight*z);c.getContext("2d").drawImage(kept,0,0,c.width,c.height);
const r=await fetch("/op/admin/productions/change/"+card.dataset.shot,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({what,ref:c.toDataURL("image/jpeg",.92)})}).then(r=>r.json()).catch(()=>({ok:false,line:"The connection dropped."}));
btn.textContent=r.ok?"Making it":"Change it";if(!r.ok){btn.disabled=false;tell(card,r.line)}else{f.what.value="";tell(card,"Two versions are being made, about half a minute. They show here when done.")}});
})();`;
