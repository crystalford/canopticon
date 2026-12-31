// The script of Read it out (say.ts), served at /say.js.

export const SAY_JS = `(()=>{
const root=document.querySelector("[data-say-it]");if(!root)return;
const d=JSON.parse(root.getAttribute("data-say-it")),$=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
let st=d.state,panel="",i=0,timer=0;
const base="/op/admin/say/"+d.id,json={headers:{accept:"application/json"}};
const post=(u,b)=>fetch(u,{method:"POST",headers:{accept:"application/json"},body:b||new URLSearchParams()}).then(r=>r.json());
const mmss=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
const msg=t=>{$("[data-msg]").textContent=t||""};

/* ---- which part of the screen is up */
const show=p=>{if(panel!==p){stopAll();panel=p}$$("[data-panel]").forEach(x=>{x.hidden=x.getAttribute("data-panel")!==p});if(p==="read")line();if(p==="done")done();if(p==="make")making()};
const bar=()=>{$$("[data-fill]").forEach(x=>{x.style.width=Math.max(3,st.pct||0)+"%"});$$("[data-stage]").forEach(x=>{x.textContent=st.stage||""})};
const making=()=>{bar();const bad=!!st.error&&!st.stage;$("[data-m-h]").textContent=bad?"It was not made":"Making your video";$("[data-m-s]").textContent=bad?st.error:"The sound is ready first, so you can listen while the pictures are drawn. A two-minute video takes about six minutes, and you can leave this page.";$("[data-m-bar]").hidden=bad;$("[data-m-again]").hidden=!bad;
  const a=$("[data-audio]");$("[data-snd]").hidden=!st.sound;if(st.sound&&a.getAttribute("src")!==st.sound)a.src=st.sound};
const poll=async()=>{clearTimeout(timer);const s=await fetch("/admin/say/"+d.id+"/state",json).then(r=>r.ok?r.json():null).catch(()=>null);
  if(s){const was=st;st=s;if(panel==="write"&&s.panel!=="write"){location.reload();return}
    if(panel==="write")bar();
    if(panel==="make"){if(s.panel==="make")making();else show(s.panel)}
    if(panel==="read"&&Object.keys(s.film).length!==Object.keys(was.film).length&&!rolling&&clip.paused)film()}
  const more=panel==="write"||panel==="make"&&!st.error||panel==="read"&&d.lines.some(l=>l.clips.some(c=>!st.film[c.id]));if(more)timer=setTimeout(poll,3000)};

/* ---- the clip */
const clip=$("[data-clip]"),play=$("[data-play]"),nov=$("[data-nov]");let q=[],qi=0,playing=false;
const film=()=>{const l=d.lines[i];q=l.clips.map(c=>st.film[c.id]).filter(Boolean);qi=0;const all=q.length&&q.length===l.clips.length;
  nov.hidden=!!all;clip.hidden=!all;play.hidden=!all;$("[data-nov-t]").textContent=l.clips.length?"Getting this clip ready. You can read your line now.":"No clip before this one. You go first.";
  if(all&&clip.getAttribute("src")!==q[0]){clip.src=q[0]+"#t=0.4"}};
const run=()=>{if(!q.length||rolling)return;stopTake();playing=true;play.hidden=true;if(!clip.getAttribute("src").startsWith(q[qi]))clip.src=q[qi];clip.currentTime=0;clip.play().catch(()=>{playing=false;play.hidden=false})};
const halt=()=>{playing=false;clip.pause();play.hidden=!q.length||rolling};
play.onclick=()=>{qi=0;run()};clip.onclick=()=>{playing?halt():(qi=0,run())};
clip.onended=()=>{if(qi<q.length-1){qi++;run();return}qi=0;halt();if(!d.lines[i].took)msg("Your turn.")};

/* ---- the line */
const words=$("[data-words]"),grow=()=>{words.style.height="auto";words.style.height=words.scrollHeight+4+"px"};
const seg=$("[data-seg]");d.lines.forEach((l,n)=>{const b=document.createElement("button");b.type="button";b.onclick=()=>go(n);seg.append(b)});
const marks=()=>[...seg.children].forEach((b,n)=>{const l=d.lines[n];b.className=(n===i?"on ":"")+(l.took?"got":"");b.setAttribute("aria-label","Line "+(n+1)+(l.took?", recorded":""));n===i?b.setAttribute("aria-current","step"):b.removeAttribute("aria-current")});
const put=(sel,t,html)=>{const x=$(sel);x.hidden=!t;if(html)x.innerHTML=t;else x.textContent=t};
const line=()=>{const l=d.lines[i];$("[data-n]").textContent="Line "+(i+1)+" of "+d.lines.length+(l.took?", recorded, "+mmss(l.took):"");words.value=l.say;words.placeholder="Nothing written here. Just talk.";
  put("[data-check]",l.check?l.check+" Check it before you say it.":"");put("[data-show]",l.show);put("[data-rests]",l.rests?"From "+l.rests:"",true);
  const c=l.clips[l.clips.length-1];$("[data-who]").textContent=c?c.who:"";$("[data-said]").textContent=l.clips.map(x=>x.said).join(" ");
  film();marks();keys();msg("");requestAnimationFrame(grow)};
const go=n=>{if(rolling||n<0||n>=d.lines.length)return;save();stopAll();i=n;line();root.scrollTop=0};
const forward=()=>{const left=d.lines.findIndex((l,n)=>n>i&&!l.took),first=d.lines.findIndex(l=>!l.took);const n=left>=0?left:first;if(n<0){make();return}go(n);if(q.length)run()};
const keys=()=>{const l=d.lines[i],all=d.lines.every(x=>x.took);$("[data-hear]").hidden=!l.took||rolling;const n=$("[data-next]");n.hidden=!l.took||rolling;n.textContent=all?"Make the video":"Next";$("[data-rl]").textContent=rolling?"Recording. Press again to stop":l.took?"Read it again":"Record"};
const save=()=>{const l=d.lines[i],v=words.value.trim();if(v===l.say.trim())return;l.say=v;l.check="";put("[data-check]","");post("/op/admin/videos/"+d.id+"/part",new URLSearchParams({act:"save",part:l.id,say:v})).catch(()=>msg("Your change to the words was not saved. Check your connection."))};
words.oninput=grow;words.onblur=save;addEventListener("resize",()=>{if(panel==="read")grow()});
$("[data-other]").onclick=async e=>{const b=e.currentTarget,l=d.lines[i];if(b.disabled)return;save();b.disabled=true;msg("Writing it another way.");const r=await post("/op/admin/videos/"+d.id+"/line",new URLSearchParams({part:l.id,change:""})).catch(()=>({ok:false,line:"That did not work. Try again."}));b.disabled=false;if(!r.ok){msg(r.line);return}location.hash="l"+(i+1);location.reload()};

/* ---- the microphone */
let stream=null,ctx=null,an=null,rec=null,rolling=false,starting=false,t0=0,peak=0,hot=0,bits=[],take=new Audio(),wake=null;const mic=$("[data-mic]"),lvl=$("[data-lvl]"),recB=$("[data-rec]");
const LOUD=252;
const open=async()=>{const want=(()=>{try{return localStorage.getItem("sy-mic")||""}catch(e){return""}})();
  if(stream&&stream.getAudioTracks()[0].readyState==="live")return true;
  /* The microphone as it is: a browser's own cleaning pumps the sound of a good one. */
  const a={echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1};
  try{stream=await navigator.mediaDevices.getUserMedia({audio:want?{...a,deviceId:{exact:want}}:a})}
  catch(e){if(want&&e.name!=="NotAllowedError"){try{localStorage.removeItem("sy-mic")}catch(x){}return open()}
    msg(e.name==="NotAllowedError"?"Your browser is blocking the microphone. Allow it from the icon by the address, then press again.":"No microphone was found. Plug it in and press again.");return false}
  ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume();an=ctx.createAnalyser();an.fftSize=1024;ctx.createMediaStreamSource(stream).connect(an);
  const all=(await navigator.mediaDevices.enumerateDevices()).filter(x=>x.kind==="audioinput"&&x.deviceId!=="communications");const now=stream.getAudioTracks()[0].getSettings().deviceId;
  mic.replaceChildren(...all.map(x=>{const o=document.createElement("option");o.value=x.deviceId;o.textContent=x.label||"Microphone";o.selected=x.deviceId===now;return o}));mic.hidden=all.length<2;meter();return true};
mic.onchange=()=>{try{localStorage.setItem("sy-mic",mic.value)}catch(e){}stream&&stream.getTracks().forEach(t=>t.stop());stream=null;open().then(ok=>ok&&msg("Using "+mic.selectedOptions[0].textContent+"."))};
const meter=()=>{if(!stream||!an)return;const x=new Float32Array(an.fftSize);const mine=an;const tick=()=>{if(an!==mine||!stream)return;an.getFloatTimeDomainData(x);let m=0;for(const v of x)m=Math.max(m,Math.abs(v));if(rolling){peak=Math.max(peak,m);if(m>.985)hot++;const s=(performance.now()-t0)/1000;msg(mmss(s));if(s>235)stop()}
  const db=Math.max(0,Math.min(1,(20*Math.log10(m||1e-5)+50)/50));lvl.style.strokeDasharray=(rolling?db*LOUD:0)+" "+LOUD;requestAnimationFrame(tick)};tick()};
const start=async()=>{if(rolling||starting)return;starting=true;save();stopAll();words.blur();const ok=await open();if(!ok){starting=false;return}
  const kind=["audio/webm;codecs=opus","audio/mp4","audio/ogg;codecs=opus"].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m));
  try{rec=new MediaRecorder(stream,{...(kind?{mimeType:kind}:{}),audioBitsPerSecond:160000})}catch(e){msg("This browser cannot record. Try Chrome.");starting=false;return}
  bits=[];peak=0;hot=0;rec.ondataavailable=e=>{if(e.data.size)bits.push(e.data)};rec.onstop=kept;
  rec.onstart=()=>{t0=performance.now();rolling=true;starting=false;recB.classList.add("on");root.classList.add("rolling");$("[data-rec-t]").textContent="Stop";keys()};rec.start();
  navigator.wakeLock&&navigator.wakeLock.request("screen").then(l=>{wake=l}).catch(()=>{})};
let secs=0;const stop=()=>{if(!rolling)return;secs=(performance.now()-t0)/1000;rolling=false;recB.classList.remove("on");root.classList.remove("rolling");$("[data-rec-t]").textContent="Record";lvl.style.strokeDasharray="0 "+LOUD;rec.stop();wake&&wake.release().catch(()=>{});wake=null};
const kept=()=>{const l=d.lines[i],b=new Blob(bits,{type:rec.mimeType||"audio/webm"});
  if(secs<.8){msg("That was too short to keep. Press once to start and once to stop.");keys();return}
  if(peak<.012){msg("Nothing was heard. Check that the right microphone is picked.");mic.hidden=false;keys();return}
  if(l.blob)URL.revokeObjectURL(l.blob);l.blob=URL.createObjectURL(b);l.took=Math.max(1,Math.round(secs));send(l,b,secs);line();
  msg(hot>6?"Kept, but it was too loud in places. Move back a little if you read it again.":peak<.05?"Kept, but it is quiet. Move closer if you read it again.":"Kept.")};
/* Each line goes up by itself while he reads the next one. */
let going=Promise.resolve(),waiting=0,lost=0;
const send=(l,b,s)=>{l.v=(l.v||0)+1;const v=l.v;waiting++;going=going.then(async()=>{if(l.v!==v){waiting--;return}
  for(let k=0;k<6;k++){const r=await fetch(base+"/line/"+l.id+"?s="+s.toFixed(2),{method:"POST",headers:{"content-type":b.type||"audio/webm",accept:"application/json"},body:b}).then(x=>x.json()).catch(()=>null);
    if(r&&r.ok){waiting--;return}if(r&&!r.ok&&r.line){l.took=0;waiting--;msg("Line "+(d.lines.indexOf(l)+1)+": "+r.line);marks();keys();return}
    await new Promise(z=>setTimeout(z,1200*(k+1)))}
  waiting--;lost++;l.took=0;marks();keys();msg("Line "+(d.lines.indexOf(l)+1)+" did not upload. Check your connection and read it again.")})};
addEventListener("beforeunload",e=>{if(waiting||rolling){e.preventDefault();e.returnValue=""}});
recB.onclick=()=>rolling?stop():start();
const stopTake=()=>{take.pause();$("[data-hear]").textContent="Listen"};
$("[data-hear]").onclick=()=>{if(!take.paused){stopTake();return}halt();const l=d.lines[i];take.src=l.blob||l.take;take.play().then(()=>{$("[data-hear]").textContent="Stop"}).catch(()=>msg("It could not be played here."))};
take.onended=stopTake;$("[data-next]").onclick=()=>forward();
const stopAll=()=>{if(rolling)stop();halt();stopTake();$$("[data-audio],[data-out]").forEach(x=>x.pause())};

/* ---- making it, and after */
const make=async()=>{stopAll();save();msg("Finishing the upload.");await going;if(lost&&d.lines.some(l=>!l.took)){lost=0;return}
  const r=await post(base+"/make").catch(()=>({ok:false,line:"It did not start. Check your connection."}));if(!r.ok){msg(r.line);return}st={panel:"make",stage:"Starting",pct:2,film:st.film};show("make");stream&&stream.getTracks().forEach(t=>t.stop());stream=null;poll()};
$$("[data-make]").forEach(b=>{b.onclick=async()=>{const m=$("[data-music]");await post("/op/admin/videos/"+d.id+"/voices",new URLSearchParams({music:m.value})).catch(()=>0);make()}});
$("[data-back]").onclick=()=>show("read");
const file=k=>d.title.replace(/[^\\p{L}\\p{N} ._-]/gu,"").trim().slice(0,80)+(k==="tall"?" tall":" wide")+".mp4";
const see=k=>{$("[data-out]").src=st[k];$$("[data-see]").forEach(b=>b.setAttribute("aria-pressed",b.getAttribute("data-see")===k))};
const done=()=>{see("tall");$$("[data-dl]").forEach(a=>{const k=a.getAttribute("data-dl");a.href=st[k];a.download=file(k)});
  $("[data-fix]").replaceChildren(...d.lines.map((l,n)=>{const li=document.createElement("li"),p=document.createElement("p"),row=document.createElement("div"),b=document.createElement("button");p.textContent=l.say.length>110?l.say.slice(0,108).replace(/[\\s.,;:?!]+\\S*$/,"")+"…":l.say||"Line "+(n+1);b.type="button";b.className="sy-a";b.textContent=l.took?"Read it again":"Read it";b.onclick=()=>{i=n;show("read")};row.append(b);
    if(l.took&&l.clips.length&&d.lines.length>3){const s=document.createElement("button");s.type="button";s.className="sy-a";s.textContent="Make a short of it";s.onclick=async()=>{s.disabled=true;const r=await post(base+"/short/"+l.id).catch(()=>({ok:false}));if(r.ok)location.href="/admin/say/"+r.id;else{s.disabled=false;s.textContent=r.line||"Try again"}};row.append(s)}
    li.append(p,row);return li}))};
$$("[data-see]").forEach(b=>{b.onclick=()=>see(b.getAttribute("data-see"))});
const copy=$("[data-copy]");if(copy)copy.onclick=()=>navigator.clipboard.writeText($("[data-post]").textContent).then(()=>{copy.textContent="Copied";setTimeout(()=>{copy.textContent="Copy"},1600)});

addEventListener("keydown",e=>{if(panel!=="read"||e.metaKey||e.ctrlKey||e.altKey)return;const t=e.target;if(t===words){if(e.key==="Escape")words.blur();return}if(/^(SELECT|INPUT|AUDIO)$/.test(t.tagName))return;
  if(e.code==="Space"){e.preventDefault();if(e.repeat)return;t.blur&&t.blur();rolling?stop():start()}
  else if(e.key==="Enter"&&!/^(BUTTON|A)$/.test(t.tagName)&&d.lines[i].took&&!rolling){e.preventDefault();forward()}
  else if(e.key==="ArrowRight")go(i+1);else if(e.key==="ArrowLeft")go(i-1);else if(e.key==="p"||e.key==="P"){playing?halt():(qi=0,run())}});
/* A Space held on a button would press it as well. */
addEventListener("keyup",e=>{if(panel==="read"&&e.code==="Space"&&e.target!==words&&e.target.tagName!=="SELECT")e.preventDefault()});

const at=/^#l(\\d+)$/.exec(location.hash);i=at?Math.min(d.lines.length-1,at[1]-1):Math.max(0,d.lines.findIndex(l=>!l.took));
show(st.panel);poll();
})();`;
