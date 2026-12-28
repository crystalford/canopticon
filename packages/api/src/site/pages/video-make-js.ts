// The script behind Make a video (video-make.ts), served at /video-make.js:
// saving as he types, trimming, playing the video through before it is made,
// uploading a recording, and the two recorders (reading his parts, and
// watching the clips and stopping them to talk). No backtick or dollar-brace
// inside: it is one template literal.

export const VIDEO_MAKE_JS = `(()=>{
const post=(u,b)=>fetch(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}).then(r=>r.json());

/* The video as it stands, one entry a part; kept in step with what he changes. */
const all=document.querySelector("[data-player-all]"),seq=all?JSON.parse(all.getAttribute("data-player-all")):[];
const rowOf=el=>{const r=el.closest("[data-row]");return r?seq[+r.getAttribute("data-row")]:null};
const clock=s=>{s=Math.round(s);return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")};

/* Saved as he types. */
document.querySelectorAll("form[data-auto]").forEach(f=>{
  let t=0;const note=f.querySelector("[data-saved]")||f.parentElement.querySelector("[data-saved]");
  const body=()=>new URLSearchParams(new FormData(f));
  const save=()=>{t=0;fetch(f.action,{method:"POST",body:body(),headers:{accept:"application/json"}}).then(r=>{if(note)note.textContent=r.ok?"Saved":"That did not save."}).catch(()=>{if(note)note.textContent="That did not save."})};
  f.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(save,600)});
  f.addEventListener("submit",e=>{e.preventDefault();clearTimeout(t);save()});
  window.addEventListener("pagehide",()=>{if(t)navigator.sendBeacon(f.action,body())});
});
const lineBoxes=[...document.querySelectorAll("textarea[data-grow]")];
const grow=x=>{x.style.height="auto";x.style.height=x.scrollHeight+2+"px"};
lineBoxes.forEach(x=>{x.addEventListener("input",()=>{grow(x);const p=rowOf(x);if(p)p.say=x.value})});
const growAll=()=>lineBoxes.forEach(grow);growAll();if(document.fonts)document.fonts.ready.then(growAll);window.addEventListener("resize",growAll);
/* A turn's line keeps up with what is typed under it. */
document.querySelectorAll(".mt-f").forEach(f=>{const row=f.closest("[data-row]"),q=n=>f.querySelector("[name="+n+"]");
  f.closest("details").addEventListener("toggle",growAll);
  f.addEventListener("input",()=>{const big=q("big"),names=[...f.querySelectorAll("[name^=name]")].map(x=>x.value.trim()).filter(Boolean);
    row.querySelector("[data-names]").textContent=big?big.value:names.join(", then ")||"No name yet";
    row.querySelector("[data-said]").textContent=big?q("small").value:q("words").value.split("\\n").join(" ")})});
/* What they said: press a line, and another to take in all between. */
document.querySelectorAll("[data-lines]").forEach(box=>{
  const b=[...box.querySelectorAll("[data-l]")],bar=document.querySelector("[data-pick]"),q=n=>bar.querySelector(n);let a=-1,z=-1;
  const show=()=>{b.forEach((x,i)=>x.setAttribute("aria-pressed",a>=0&&i>=a&&i<=z));bar.hidden=a<0;if(a<0)return;
    q("[data-fixing]").hidden=true;q("[data-fix]").hidden=a!==z;q("[name=first]").value=a+1;q("[name=last]").value=z+1;const t=b.slice(a,z+1).map(x=>x.textContent).join(" ");q("[data-picked]").textContent=t.length>120?t.slice(0,70).replace(/\\S*$/,"")+"\\u2026 "+t.slice(-40).replace(/^\\S*\\s/,""):t};
  b.forEach((x,i)=>{x.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();x.click()}};x.onclick=()=>{if(a<0||a!==z){a=z=i}else if(i===a){a=z=-1}else{z=Math.max(a,i);a=Math.min(a,i)}show()}});
  q("[data-fix]").onclick=()=>{q("[data-fixing]").hidden=false;q("[name=words]").value=b[a].textContent;q("[name=words]").focus()};
  q("[data-drop]").onclick=()=>{a=z=-1;show()};
});
/* Their video on its way: the page looks again. */
if(document.querySelector("[data-wait]"))setInterval(()=>{if(!document.hidden)location.reload()},12000);
/* One menu open at a time. */
const menus=[...document.querySelectorAll(".vs-m")];
document.addEventListener("click",e=>menus.forEach(m=>{if(m.open&&!m.contains(e.target))m.open=false}));

/* What plays of a clip, chosen by pressing its sentences. */
document.querySelectorAll("[data-cut]").forEach(cut=>{
  const s=[...cut.querySelectorAll("[data-s]")],tip=cut.querySelector("[data-tip]"),from=cut.querySelector("[name=from]"),to=cut.querySelector("[name=to]");
  const row=cut.closest("[data-row]"),said=row.querySelector("[data-said]"),len=row.querySelector("[data-len]");let first=-1;
  const show=()=>{const a=parseFloat(from.value),z=parseFloat(to.value),p=rowOf(cut);const on=s.filter(b=>{const x=+b.dataset.from,y=+b.dataset.to,yes=Math.min(y,z)-Math.max(x,a)>(y-x)/2;b.setAttribute("aria-pressed",yes);return yes});if(s.length)said.textContent=on.map(b=>b.textContent).join(" ");len.textContent=clock(z-a);if(p){p.from=a;p.to=z}};
  s.forEach((b,i)=>{b.onclick=()=>{
    if(first<0){first=i;from.value=b.dataset.from;to.value=b.dataset.to;tip.textContent="Now press the last sentence to play."}
    else{const a=Math.min(first,i),z=Math.max(first,i);first=-1;from.value=s[a].dataset.from;to.value=s[z].dataset.to;tip.textContent="Press the first sentence to play, then the last."}
    from.dispatchEvent(new Event("input",{bubbles:true}))}});
  cut.querySelector("form").addEventListener("input",show);
});

/* A chart, words or a picture is chosen on a page of its own. */
document.querySelectorAll("[data-look]").forEach(s=>s.addEventListener("change",()=>{if(s.value==="show")location.href=s.dataset.look}));

/* A line written again: a few seconds. */
document.querySelectorAll("[data-rewrite]").forEach(f=>{f.addEventListener("submit",async e=>{e.preventDefault();const b=f.querySelector("button"),n=f.querySelector("[data-note]");b.disabled=true;n.textContent="Writing it. A few seconds.";
  const r=await fetch(f.action,{method:"POST",body:new URLSearchParams(new FormData(f)),headers:{accept:"application/json"}}).then(x=>x.json()).catch(()=>({ok:false,line:"That did not work. Try again."}));
  if(!r.ok){n.textContent=r.line;b.disabled=false;return}
  history.replaceState(null,"",location.pathname+"#p-"+r.part);location.reload()})});

/* Where his own take starts and stops. */
document.querySelectorAll("[data-trim]").forEach(trim=>{
  const v=trim.querySelector("[data-player]"),a=trim.querySelector("[name=from]"),z=trim.querySelector("[name=to]");let stop=null;
  trim.querySelectorAll("[data-set]").forEach(b=>{b.hidden=false;b.onclick=()=>{const i=b.getAttribute("data-set")==="from"?a:z;i.value=v.currentTime.toFixed(1);i.dispatchEvent(new Event("input",{bubbles:true}))}});
  const p=trim.querySelector("[data-playcut]");p.hidden=false;
  p.onclick=()=>{v.currentTime=parseFloat(a.value)||0;stop=parseFloat(z.value);v.play()};
  v.addEventListener("timeupdate",()=>{if(stop!==null&&v.currentTime>=stop){v.pause();stop=null}});
});

/* The video played through in the page, before it is made: beside the script,
   or over the whole screen. */
if(all){
  const q=s=>all.querySelector(s),see=document.querySelector("[data-see]"),home=document.createComment("");all.before(home);
  const clip=q("[data-clip]"),me=q("[data-me]"),card=q("[data-card]"),shown=q("[data-show]"),where=q("[data-where]"),line=q("[data-line]"),hold=q("[data-hold]"),aloud=q("[data-aloud]"),big=q("[data-big]");
  const rows=[...document.querySelectorAll("[data-row]")],voice=window.speechSynthesis;
  let i=-1,on=null,end=0,going=false,left=0,since=0,timer=0,said=null;
  if(!voice)aloud.parentElement.hidden=true;
  const load=(v,src,at)=>{if(v.getAttribute("src")!==src)v.setAttribute("src",src);const go=()=>{v.currentTime=at;if(going)v.play().catch(()=>{state(false)})};if(v.readyState>0)go();else{v.addEventListener("loadedmetadata",go,{once:true});v.load()}};
  const state=on=>{going=on;hold.textContent=on?"Pause":i>=seq.length?"Play again":"Play"};
  const quiet=()=>{clearTimeout(timer);clip.pause();me.pause();on=null;said=null;if(voice)voice.cancel()};
  const wait=ms=>{left=ms;since=Date.now();timer=setTimeout(()=>show(i+1),ms)};
  const show=n=>{quiet();i=n;const p=seq[i];rows.forEach((r,k)=>r.classList.toggle("on",k===i));
    if(!p){where.textContent="That is the end.";line.hidden=true;i=seq.length;state(false);return}
    state(true);
    if(rows[i]&&!all.classList.contains("full")&&matchMedia("(min-width:1000px)").matches)rows[i].scrollIntoView({block:"nearest"});
    where.textContent=(i+1)+" of "+seq.length+(p.name?". "+p.name:p.kind==="clip"?"":p.src?". You":". You, not recorded yet");
    line.hidden=p.kind==="clip"||!p.say;line.textContent=p.say||"";
    all.classList.toggle("talk",p.kind==="you");all.classList.toggle("alone",p.kind==="you"&&!!p.full);
    if(p.kind==="clip"){on=clip;end=p.to;load(clip,p.src,p.from);return}
    const face=p.src&&!p.sound&&!p.card;shown.hidden=!p.card;if(p.card)shown.innerHTML=p.card;me.hidden=!face;card.hidden=!!face||!!p.card;
    card.textContent=p.say||(p.src?"Your voice":"You will just talk here.");
    if(p.src){on=me;end=p.to;load(me,p.src,p.from);return}
    if(voice&&aloud.checked&&p.say&&!p.name){const u=new SpeechSynthesisUtterance(p.say);u.lang="en-CA";u.onend=u.onerror=()=>{if(said===u)show(i+1)};said=u;voice.speak(u);return}
    wait(p.wait?p.wait*1000:Math.max(2500,p.say.split(/\\s+/).length*400));
  };
  const tick=()=>{if(on&&going&&on.readyState>1&&!on.seeking&&on.currentTime>=end-0.03&&on.currentTime<end+1.5)show(i+1);requestAnimationFrame(tick)};
  tick();
  const start=n=>{[clip,me].forEach(v=>{if(!v.src)return;v.play().catch(()=>{});v.pause()});show(n)};
  const full=yes=>{if(yes===all.classList.contains("full"))return;const was=going;if(on)on.pause();if(yes)document.body.append(all);else home.after(all);all.classList.toggle("full",yes);document.body.classList.toggle("vm-on",yes);big.textContent=yes?"Close":"Full screen";if(yes){all.setAttribute("role","dialog");hold.focus()}else all.removeAttribute("role");if(on&&was&&yes)on.play().catch(()=>state(false));else if(!yes){quiet();state(false)}};
  big.onclick=()=>full(!all.classList.contains("full"));
  if(see){see.hidden=false;see.onclick=()=>{full(true);start(0)}}
  q("[data-skip]").onclick=()=>{if(i<seq.length)start(i+1)};q("[data-prev]").onclick=()=>start(Math.max(0,i-1));
  hold.onclick=()=>{if(i<0||i>=seq.length){start(0);return}
    if(!on&&!said&&!timer){start(i);return}
    const go=!going;state(go);
    if(on)go?on.play():on.pause();else if(said)go?voice.resume():voice.pause();else if(go)wait(Math.max(300,left));else{clearTimeout(timer);left-=Date.now()-since}};
  document.querySelectorAll("[data-play]").forEach(b=>{b.onclick=()=>{if(matchMedia("(max-width:999px)").matches)full(true);start(+b.getAttribute("data-play"))}});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&all.classList.contains("full"))full(false)});
  window.addEventListener("pagehide",()=>{if(voice)voice.cancel()});
  try{aloud.checked=localStorage.getItem("vm-aloud")==="1"}catch(e){}
  aloud.onchange=()=>{try{localStorage.setItem("vm-aloud",aloud.checked?"1":"0")}catch(e){}};
}

/* What a recorder shares: the camera or microphone, and an upload that goes up
   in equal parts while he records. */
const uploads=cid=>"/op/admin/clips/commentary/"+cid;
const putPart=async(cid,n,blob,say)=>{for(let k=0;k<5;k++){try{const r=await fetch(uploads(cid)+"/part/"+n,{method:"PUT",body:blob});const j=await r.json();if(j.ok)return true;if(/Expected part/.test(j.line||"")&&k>0)return true}catch(e){say("The connection dropped. Trying again.")}await new Promise(r=>setTimeout(r,1500*(k+1)))}return false};
const finish=async(cid,b,say)=>{const f=await post("/op/admin/videos/"+cid+"/finish",b).catch(()=>({ok:false,line:"The connection dropped after the upload. Open the video and press Make the video."}));say(f.line||"");if(f.ok)location.href="/admin/videos/"+cid+"#video"};
let busy=false;window.addEventListener("beforeunload",e=>{if(busy){e.preventDefault();e.returnValue=""}});
const recorder=async(cfg,voice,say,up)=>{
  const sound={echoCancellation:true,noiseSuppression:true};let stream,rec,mime;
  try{stream=await navigator.mediaDevices.getUserMedia(voice?{audio:sound}:{audio:sound,video:{facingMode:"user",width:{ideal:1920},height:{ideal:1080}}})}
  catch(e){say((voice?"The microphone":"The camera")+" could not start. Allow it in your browser and try again.");return null}
  const kinds=voice?["audio/mp4","audio/webm;codecs=opus","audio/webm"]:["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm"];
  mime=kinds.find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))||"";
  const off=()=>stream.getTracks().forEach(t=>t.stop());
  try{rec=new MediaRecorder(stream,Object.assign(mime?{mimeType:mime}:{},voice?{}:{videoBitsPerSecond:6000000}))}
  catch(e){off();say("This browser cannot record.");return null}
  mime=rec.mimeType||mime||(voice?"audio/mp4":"video/mp4");
  const g=await post(uploads(cfg.cid)+"/begin",{mime}).catch(()=>({ok:false,line:"It could not start."}));
  if(!g.ok){off();say(g.line);return null}
  let pending=new Blob(),no=0,queue=Promise.resolve(),failed=false,sent=0,lock=null;
  const send=blob=>{no+=1;const n=no;queue=queue.then(async()=>{if(failed)return;if(await putPart(cfg.cid,n,blob,up)){sent+=blob.size;up("Uploaded "+(sent/1048576).toFixed(0)+" MB")}else failed=true})};
  const drain=end=>{while(pending.size>=cfg.part){send(pending.slice(0,cfg.part,mime));pending=pending.slice(cfg.part,pending.size,mime)}if(end&&(pending.size||!no)){send(pending);pending=new Blob()}};
  rec.ondataavailable=e=>{if(e.data&&e.data.size){pending=new Blob([pending,e.data],{type:mime});drain(false)}};
  await new Promise(r=>{rec.onstart=r;rec.start(2000)});
  const t0=performance.now();busy=true;document.body.classList.add("vm-on");
  navigator.wakeLock&&navigator.wakeLock.request("screen").then(l=>{lock=l}).catch(()=>{});
  return{stream,now:()=>(performance.now()-t0)/1000,going:()=>rec.state==="recording",
    stop:async()=>{const s=(performance.now()-t0)/1000;await new Promise(r=>{rec.onstop=r;rec.stop()});drain(true);await queue;off();if(lock)lock.release().catch(()=>{});busy=false;document.body.classList.remove("vm-on");return failed?0:s}};
};

/* His parts read out: from a file, on this phone, or by voice. */
const root=document.querySelector("[data-video]");
if(root){
  const cfg=JSON.parse(root.getAttribute("data-video")),$=s=>root.querySelector(s);
  const msg=$("[data-msg]"),bar=$("[data-bar]"),live=$("[data-live]"),cam=$("[data-cam]"),state=$("[data-state]"),up=$("[data-up]");
  const say=t=>{msg.textContent=t};
  const pick=w=>{root.querySelectorAll("[data-way]").forEach(b=>{const on=b.getAttribute("data-way")===w;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)});root.querySelectorAll("[data-for]").forEach(d=>{d.hidden=d.getAttribute("data-for")!==w});$("[data-pane]").hidden=w!=="file";try{localStorage.setItem("vm-way",w)}catch(e){}};
  root.querySelectorAll("[data-way]").forEach(b=>{b.onclick=()=>pick(b.getAttribute("data-way"))});
  let kept="file";try{kept=localStorage.getItem("vm-way")||"file"}catch(e){}pick(kept);
  const lengthOf=file=>new Promise(r=>{const v=document.createElement(/^audio/.test(file.type)?"audio":"video"),u=URL.createObjectURL(file);const end=x=>{URL.revokeObjectURL(u);r(x)};v.preload="metadata";v.onloadedmetadata=()=>end(isFinite(v.duration)?v.duration:0);v.onerror=()=>end(0);setTimeout(()=>end(0),8000);v.src=u});
  $("[data-file]").addEventListener("change",async e=>{const file=e.target.files[0];if(!file||busy)return;busy=true;$("[data-prog]").hidden=false;bar.value=0;const secs=await lengthOf(file);say("Uploading. Keep this page open.");
    const mime=file.type||(/\\.(m4a|mp3|wav|aac)$/i.test(file.name)?"audio/mp4":"video/mp4");
    const b=await post(uploads(cfg.cid)+"/begin",{mime}).catch(()=>({ok:false,line:"The upload could not start."}));
    if(!b.ok){say(b.line);busy=false;return}
    const size=cfg.filePart,n=Math.max(1,Math.ceil(file.size/size));
    for(let i=0;i<n;i++){if(!(await putPart(cfg.cid,i+1,file.slice(i*size,Math.min(file.size,(i+1)*size)),say))){say("The upload stopped. Choose the file again to start over.");busy=false;e.target.value="";return}bar.value=Math.round((i+1)/n*100);say("Uploaded "+bar.value+"% of "+(file.size/1048576).toFixed(0)+" MB. Keep this page open.")}
    busy=false;await finish(cfg.cid,{seconds:secs},say)});
  let r=null,i=0;
  const line=()=>{const l=cfg.lines[i];$("[data-k]").textContent=l?"Part "+l.n+(l.after?". They just said: "+l.after:""):"";$("[data-say]").textContent=l?(l.say||"Just talk."):"That is everything. Press Finish.";$("[data-next]").hidden=i>=cfg.lines.length};
  root.querySelectorAll("[data-start]").forEach(b=>{b.onclick=async()=>{const voice=b.getAttribute("data-start")==="voice";say("");b.disabled=true;r=await recorder(cfg,voice,say,t=>{up.textContent=t});b.disabled=false;if(!r)return;i=0;live.hidden=false;cam.hidden=voice;if(!voice)cam.srcObject=r.stream;state.classList.add("on");state.textContent="Recording";line()}});
  $("[data-next]").onclick=()=>{i+=1;line()};
  $("[data-stop]").onclick=async()=>{if(!r||!r.going())return;state.textContent="Finishing the upload";state.classList.remove("on");const s=await r.stop();live.hidden=true;if(!s){say("Some of it did not upload, so it was not kept. Record it again.");return}say("Uploaded.");await finish(cfg.cid,{seconds:s},say)};
}

/* The clips play, and he stops them to talk. */
const w=document.querySelector("[data-watch]");
if(w){
  const cfg=JSON.parse(w.getAttribute("data-watch")),$=s=>w.querySelector(s),seq=cfg.seq;
  const say=t=>{$("[data-msg]").textContent=t},live=$("[data-live]"),clip=$("[data-clip]"),cam=$("[data-cam]"),tap=$("[data-tap]"),head=$("[data-head]"),notes=$("[data-notes]"),fill=$("[data-fill]");
  const total=seq.reduce((n,p)=>n+(p.kind==="clip"?p.to-p.from:0),0);
  let r=null,i=0,mode="",open=null,out=[],done=false;
  const shut=()=>{if(!open)return;const p=open;open=null;p.to=p.kind==="clip"?clip.currentTime:r.now();if(p.to>p.from)out.push(p)};
  const upTo=()=>seq.slice(0,i).reduce((n,p)=>n+(p.kind==="clip"?p.to-p.from:0),0)+(seq[i]&&seq[i].kind==="clip"&&mode!=="next"?Math.max(0,clip.currentTime-seq[i].from):0);
  const talk=p=>{mode="talk";clip.pause();open={kind:"you",part:p?p.id:null,from:r.now()};head.textContent="Paused. Your turn.";notes.hidden=!(p&&p.say);notes.textContent=p&&p.say||"";live.classList.add("talk");
    const more=seq.slice(p?i+1:i).some(x=>x.kind==="clip")&&!(p==null&&clip.currentTime>=seq[i].to-0.1&&i>=seq.length-1);tap.textContent=more?"Play the clip":"I'm done"};
  const play=n=>{i=n;const p=seq[i];if(!p){end();return}
    if(p.kind==="you"){talk(p);return}
    mode="clip";live.classList.remove("talk");notes.hidden=true;head.textContent="The clip is playing";tap.textContent="Pause and talk";
    const go=()=>{clip.currentTime=p.from;clip.play().catch(()=>{tap.textContent="Play the clip";mode="stuck"})};
    if(clip.getAttribute("src")!==p.src){clip.setAttribute("src",p.src);clip.addEventListener("loadedmetadata",go,{once:true})}else go()};
  clip.addEventListener("playing",()=>{if(mode==="clip"&&!open)open={kind:"clip",part:seq[i].id,from:clip.currentTime,t:r.now()}});
  clip.addEventListener("waiting",()=>{if(mode==="clip"&&open)shut()});
  const tick=()=>{if(!r||done)return;const p=seq[i];if(total)fill.style.width=Math.min(100,upTo()/total*100)+"%";
    if(mode==="clip"&&p&&p.kind==="clip"&&open&&clip.currentTime>=p.to-0.04){shut();clip.pause();mode="next";play(i+1)}
    requestAnimationFrame(tick)};
  tap.onclick=()=>{if(mode==="stuck"){mode="clip";clip.play();tap.textContent="Pause and talk";return}
    if(mode==="clip"){clip.pause();shut();talk(null);return}
    if(mode!=="talk")return;const planned=seq[i]&&seq[i].kind==="you";shut();
    if(planned){play(i+1);return}
    if(clip.currentTime<seq[i].to-0.1){mode="clip";live.classList.remove("talk");head.textContent="The clip is playing";tap.textContent="Pause and talk";clip.play()}else play(i+1)};
  const end=async()=>{if(done)return;done=true;clip.pause();shut();head.textContent="Finishing the upload";tap.disabled=true;const s=await r.stop();live.hidden=true;
    if(!s){say("Some of it did not upload, so it was not kept. Record it again.");return}
    if(!out.some(p=>p.kind==="you")){say("You did not stop to talk, so there is nothing to add.");return}
    say("Uploaded.");await finish(cfg.cid,{seconds:s,watched:out},say)};
  $("[data-stop]").onclick=end;
  $("[data-begin]").onclick=async e=>{const b=e.currentTarget;b.disabled=true;say("");clip.play().catch(()=>{});clip.pause();r=await recorder(cfg,false,say,t=>{$("[data-up]").textContent=t});b.disabled=false;if(!r)return;done=false;out=[];tap.disabled=false;cam.srcObject=r.stream;live.hidden=false;play(0);tick()};
}
})();`;
