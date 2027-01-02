// The script of Read it out (say.ts), served at /say.js.

import { PLAIN_JS } from "../../clips/plain-speech";

export const SAY_JS = `(()=>{
${PLAIN_JS}const root=document.querySelector("[data-say-it]");if(!root)return;
const d=JSON.parse(root.getAttribute("data-say-it")),$=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
let st=d.state,panel="",i=0,timer=0,cur=-1;
const base="/op/admin/say/"+d.id,json={headers:{accept:"application/json"}};
const post=(u,b)=>fetch(u,{method:"POST",headers:{accept:"application/json"},body:b||new URLSearchParams()}).then(r=>r.json());
const mmss=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
const msg=t=>{$("[data-msg]").textContent=t||""};

/* ---- which part of the screen is up */
const show=p=>{if(panel!==p){stopAll();panel=p}$$("[data-panel]").forEach(x=>{x.hidden=x.getAttribute("data-panel")!==p});allB.hidden=true;$("[data-make-top]").hidden=true;if(p==="read")line();if(p==="done")done();if(p==="make")making()};
/* How far: it never goes back. The time left is measured from how fast the pictures are being drawn and from nothing before that: the sound holds the bar still for a minute, and read as its speed that said 50 minutes for a minute and a half (2027-01-01). */
let far=3,seen=[],left=0;const bar=()=>{const p=st.pct||0,now=Date.now();far=Math.max(far,p);$$("[data-fill]").forEach(x=>{x.style.width=far+"%"});$$("[data-stage]").forEach(x=>{x.textContent=(st.stage||"")+(st.stage?".":"")});
  if(p&&/^Drawing/.test(st.stage||"")&&(!seen.length||p>seen[seen.length-1].p))seen.push({p,t:now});seen=seen.filter(x=>now-x.t<150000||x===seen[seen.length-1]);const a=seen[0],b=seen[seen.length-1];
  if(b&&b.p>a.p&&b.t-a.t>18000){const s=(100-b.p)/((b.p-a.p)/(b.t-a.t))/1000-(now-b.t)/1000,m=Math.max(0,Math.ceil(s/60));left=left?Math.min(left+1,m):m;const e=$("[data-eta]");e.textContent=left>1?"About "+left+" minutes left":"About a minute left"}
  document.title=panel==="make"&&st.stage?far+"%, "+d.title:d.title};
const step=(k,v)=>{const x=$('[data-step="'+k+'"]');x.className=v;v==="now"?x.setAttribute("aria-current","step"):x.removeAttribute("aria-current")};
const tellW=$("[data-tell-w]");$("[data-tell]").onclick=()=>Notification.requestPermission().then(p=>{tellW.hidden=true;$("[data-eta]").textContent=p==="granted"?"You'll be told when it's ready, as long as this page stays open.":"Your browser said no. The tab will say when it's ready."}).catch(()=>{tellW.hidden=true});
const tell=(t,b)=>{document.title=t;if("Notification" in window&&Notification.permission==="granted"&&document.hidden){try{const n=new Notification(t,{body:b});n.onclick=()=>{window.focus();n.close()}}catch(e){}}};
const making=()=>{bar();const join=/^(Joining|Listening to the finished)/.test(st.stage||"");step("sound",st.sound?"ok":"now");step("pictures",join?"ok":st.sound?"now":"");step("join",join?"now":"");$("[data-steps]").hidden=!!st.error&&!st.stage;tellW.hidden=!("Notification" in window)||Notification.permission!=="default"||!!st.error;const bad=!!st.error&&!st.stage;$("[data-m-h]").textContent=bad?"It was not made":"Making your video";$("[data-m-s]").textContent=bad?st.error:"The sound is ready first, so you can listen while the pictures are drawn. What you read was being drawn while you read the rest, so this is usually a few minutes. You can leave this page.";$("[data-m-bar]").hidden=bad;$("[data-m-again]").hidden=!bad;$("[data-m-live]").hidden=bad;
  const a=$("[data-audio]");$("[data-snd]").hidden=!st.sound;if(st.sound&&a.getAttribute("src")!==st.sound)a.src=st.sound};
const poll=async()=>{clearTimeout(timer);const s=await fetch("/admin/say/"+d.id+"/state",json).then(r=>r.ok?r.json():null).catch(()=>null);
  if(s){const was=st;st=s;if(panel==="write"&&s.panel!=="write"){location.reload();return}
    if(panel==="write")bar();
    if(panel==="make"){if(s.panel==="make"){making();if(s.error&&!s.stage)tell("It was not made",d.title)}else{show(s.panel);if(s.panel==="done")tell("Your video is ready",d.title)}}
    if(panel==="read"&&Object.keys(s.film).length!==Object.keys(was.film).length&&!rolling&&clip.paused)film()}
  const more=panel==="write"||panel==="make"&&!st.error||panel==="read"&&d.lines.some(l=>l.clips.some(c=>!st.film[c.id]));if(more)timer=setTimeout(poll,3000)};

/* ---- the clip */
const clip=$("[data-clip]"),play=$("[data-play]"),nov=$("[data-nov]");let q=[],qi=0,playing=false;
/* A line with no clip of its own keeps the last one beside it, stopped. */
let fresh=false;const film=()=>{let k=i;while(k>0&&!d.lines[k].clips.length)k--;const l=d.lines[k];fresh=k===i&&!!l.clips.length;q=l.clips.map(c=>st.film[c.id]).filter(Boolean);qi=0;const all=q.length&&q.length===l.clips.length;
  nov.hidden=!!all;clip.hidden=!all;play.hidden=!all;$("[data-nov-t]").textContent=l.clips.length?"Getting this clip ready. You can read your line now.":"No clip before this one. You go first.";
  if(all&&clip.getAttribute("src")!==q[0]){clip.src=q[0]+"#t=0.4"}};
const run=()=>{if(!q.length||rolling)return;stopTake();playing=true;play.hidden=true;if(!clip.getAttribute("src").startsWith(q[qi]))clip.src=q[qi];clip.currentTime=0;clip.play().catch(()=>{playing=false;play.hidden=false})};
const halt=()=>{playing=false;if(thru&&!moving)thruOff();clip.pause();play.hidden=!q.length||rolling};
play.onclick=()=>{qi=0;run()};clip.onclick=()=>{playing||thru?halt():(qi=0,run())};
clip.onended=()=>{if(qi<q.length-1){qi++;run();return}qi=0;if(thru){playing=false;thruSay();return}halt();if(!d.lines[i].took)msg("Your turn.")};
/* All of it in order, as far as it has been read: the clip, his line, the next clip. */
let thru=false,moving=false;const allB=$("[data-all]");
const thruOff=()=>{thru=false;root.classList.remove("thru","his");allB.textContent="Play it through";stopTake();play.hidden=!q.length||rolling;keys()};
const thruSay=()=>{const l=d.lines[i],t=mine(l);root.classList.add("his");play.hidden=true;if(!t){msg("You haven't read this one yet.");setTimeout(()=>thru&&thruOn(i+1),900);return}hear(l,t)};
const thruOn=n=>{if(n>=d.lines.length){moving=false;thruOff();msg("That's all of it.");return}moving=true;stopTake();i=n;line();root.classList.remove("his");moving=false;if(fresh&&q.length&&nov.hidden)run();else thruSay()};
allB.onclick=()=>{if(thru){halt();return}save();stopAll();thru=true;root.classList.add("thru");allB.textContent="Stop";keys();thruOn(0)};

/* ---- the line */
const mine=l=>l.takes.find(t=>t.on);const words=$("[data-words]"),reading=$("[data-read]"),grow=()=>{words.style.height="auto";words.style.height=words.scrollHeight+4+"px"};
const seg=$("[data-seg]");d.lines.forEach((l,n)=>{const b=document.createElement("button");b.type="button";b.onclick=()=>go(n);seg.append(b)});
const marks=()=>[...seg.children].forEach((b,n)=>{const l=d.lines[n];b.className=(n===i?"on ":"")+(need(l)||!l.took?"":"got");b.setAttribute("aria-label","Line "+(n+1)+(l.took?", recorded":""));n===i?b.setAttribute("aria-current","step"):b.removeAttribute("aria-current")});
/* His words as he reads them, broken where a breath goes. Pressing them opens them to change. */
const lay=()=>{const v=d.lines[i].say;reading.replaceChildren(...breaths(v).map(b=>{const x=document.createElement("span");x.textContent=b.t;if(b.end)x.className="end";return x}));if(!v.trim())reading.textContent="Nothing written here. Just talk.";};
const edit=on=>{words.hidden=!on;reading.hidden=on;$("[data-edit]").textContent=on?"Done":"Change the words";if(on){words.value=d.lines[i].say;grow();words.focus();words.setSelectionRange(words.value.length,words.value.length)}else{save();lay()}};
reading.onclick=()=>{if(!rolling&&!thru&&!String(getSelection()))edit(true)};$("[data-edit]").onmousedown=e=>e.preventDefault();$("[data-edit]").onclick=()=>edit(words.hidden);
const long=()=>d.lines.reduce((n,l)=>n+l.clips.reduce((a,c)=>a+(c.s||0),0)+(l.took||l.say.split(/\\s+/).filter(Boolean).length/2.5),0);
const wave=t=>{const h=t.wave||"4444444444444444";return '<svg viewBox="0 0 '+h.length*3+' 20" preserveAspectRatio="none" aria-hidden="true">'+[...h].map((c,k)=>{const y=Math.max(1,+c*2.1);return '<rect x="'+k*3+'" y="'+(10-y/2)+'" width="2" height="'+y+'"/>'}).join("")+"</svg>"};
const takesW=$("[data-takes]");const chips=()=>{const l=d.lines[i];takesW.hidden=l.takes.length<2;takesW.replaceChildren(...l.takes.map((t,n)=>{const b=document.createElement("button");b.type="button";b.className="sy-t";b.setAttribute("aria-pressed",!!t.on);b.innerHTML=wave(t);const s=document.createElement("span");s.textContent="Take "+(n+1)+", "+mmss(t.s)+(t.cam?", on camera":"")+(t.flaw?", "+t.flaw:"");b.append(s);b.onclick=()=>{if(rolling)return;use(l,t);halt();hear(l,t)};return b}))};
const use=(l,t)=>{if(t.on)return;setNew(true);l.takes.forEach(x=>{x.on=x===t});l.took=t.s;chips();keys();$("[data-n]").textContent=where();msg("Take "+(l.takes.indexOf(t)+1)+" is in the video now.");waiting++;going=going.then(async()=>{const r=t.rec===undefined||!t.on?null:await post(base+"/take/"+l.id+"/"+t.rec).catch(()=>({ok:false,line:"That was not saved. Check your connection."}));waiting--;if(r&&!r.ok)msg(r.line)})};
const where=()=>{const l=d.lines[i];$("[data-took]").textContent=l.took?"Recorded, "+mmss(l.took):"";const left=d.lines.filter(need).length;$("[data-long]").textContent=(left?left+" left to read. ":"")+"About "+mmss(long())+" in all";return "Line "+(i+1)+" of "+d.lines.length};
const put=(sel,t,html)=>{const x=$(sel);x.hidden=!t;if(html)x.innerHTML=t;else x.textContent=t};
/* The whole of it, so he can see where a line comes from and where it goes. */
const whole=()=>{$("[data-page]").replaceChildren(...d.lines.flatMap((l,n)=>{const out=l.clips.map(c=>{const p=document.createElement("p");p.className="sy-c";const w=document.createElement("b");w.textContent=c.who||"Clip";p.append(w," "+c.said);return p});const b=document.createElement("button");b.type="button";b.className=(n===i?"on ":"")+(need(l)||!l.took?"":"got");const k=document.createElement("i");k.textContent=!need(l)&&l.took?"\u2713":n+1;const t=document.createElement("span");t.textContent=l.say||"Nothing written yet";b.append(k,t);if(n===i)b.setAttribute("aria-current","step");b.onclick=()=>go(n);out.push(b);return out}))};
const centre=()=>{const p=$("[data-page]"),on=p.querySelector(".on");if(on&&p.scrollHeight>p.clientHeight+4)p.scrollTop=on.offsetTop-p.offsetTop-Math.max(20,(p.clientHeight-on.offsetHeight)/2)};
/* A video that starts on a few seconds of somebody, with him straight after, is opened already. */
const bare=!!d.lines[0]&&d.lines[0].clips.reduce((n,c)=>n+(c.s||0),0)>8;
const line=()=>{const l=d.lines[i];$("[data-n]").textContent=where();words.value=l.say;words.hidden=true;reading.hidden=false;$("[data-edit]").textContent="Change the words";lay();chips();
  ways();$("[data-open]").hidden=!(i===0&&bare);$("[data-drop]").hidden=d.lines.length<2;put("[data-back-w]",l.back&&l.beaten?"This one is weak. Someone will say: \u201c"+l.back+"\u201d":"");
  const see=(w,t,html)=>{$("[data-"+w+"-w]").hidden=!t;const x=$("[data-"+w+"]");if(html)x.innerHTML=t;else x.textContent=t};see("show",l.show);see("rests",l.rests,true);$("[data-info]").hidden=!l.show&&!l.rests;
  const c=l.clips[l.clips.length-1];$("[data-who]").textContent=c?c.who:"";$("[data-said]").textContent=l.clips.map(x=>x.said).join(" ");
  film();marks();keys();whole();centre();msg("")};
/* The same line said other ways: pressing one puts it up to be read. */
const waysB=$("[data-ways-b]");waysB.onclick=()=>{const b=$("[data-ways]");b.hidden=!b.hidden;waysB.setAttribute("aria-expanded",!b.hidden)};
const ways=()=>{const l=d.lines[i],now=l.say.trim(),w=l.ways.filter(x=>x.trim()!==now),box=$("[data-ways]");box.hidden=true;waysB.hidden=!w.length;waysB.setAttribute("aria-expanded","false");if(!w.length)return;box.replaceChildren(...w.map(t=>{const b=document.createElement("button");b.type="button";b.textContent=t;b.onclick=()=>{if(rolling)return;if(now&&!l.ways.includes(l.say))l.ways.push(l.say);words.value=t;save();edit(false);lay();ways();reading.focus&&reading.focus()};return b}))};
const openOn=async b=>{b.disabled=true;const r=await post(base+"/open").catch(()=>({ok:false,line:"That did not work. Try again."}));if(!r.ok){b.disabled=false;b.textContent=r.line;return}location.hash="l1";location.reload()};
/* Any line can go, and come back. What played before it plays before the next one. */
const partAct=(path,b)=>fetch("/op/admin/videos/"+d.id+path,{method:"POST",headers:{accept:"application/json"},body:new URLSearchParams(b)}).then(r=>r.ok).catch(()=>false);
const dot=n=>{const b=document.createElement("button");b.type="button";b.onclick=()=>go(n);seg.append(b)};
$("[data-drop]").onclick=async e=>{const b=e.currentTarget,n=i,l=d.lines[n],nx=d.lines[n+1];if(rolling||thru||b.disabled||d.lines.length<2)return;b.disabled=true;halt();await going;const ok=await partAct("/part",{act:"remove",part:l.id});b.disabled=false;if(!ok){msg("It was not deleted. Check your connection.");return}
  d.lines.splice(n,1);if(nx)nx.clips=[...l.clips,...nx.clips];seg.lastElementChild.remove();setNew(true);i=Math.min(n,d.lines.length-1);line();
  const u=document.createElement("button");u.type="button";u.className="sy-a";u.textContent="Undo";$("[data-msg]").replaceChildren("Line deleted. ",u);
  u.onclick=async()=>{u.disabled=true;if(!await partAct("/undo",{})){msg("It was not put back. Check your connection.");return}d.lines.splice(n,0,l);if(nx)nx.clips=nx.clips.slice(l.clips.length);dot(d.lines.length-1);i=n;line();msg("It is back.")}};
$("[data-open-go]").onclick=e=>openOn(e.currentTarget);$("[data-open-go2]").onclick=e=>openOn(e.currentTarget);
const go=n=>{if(rolling||n<0||n>=d.lines.length)return;save();stopAll();i=n;line();root.scrollTop=0};
$("[data-redo]").onclick=()=>go(i-1);
/* All of it read again from the top, the takes he has kept until a new one is made. */
let again=new Set();const AG="sy-again-"+d.id;try{again=new Set((localStorage.getItem(AG)||"").split(",").filter(Boolean))}catch(e){}
const keepAg=()=>{try{again.size?localStorage.setItem(AG,[...again].join(",")):localStorage.removeItem(AG)}catch(e){}};
/* A line with nothing written in it is his to fill or not: it never holds the video up. */
const need=l=>!l.took&&!!l.say.trim()||again.has(l.id);
const againB=$("[data-again]");const setAgain=on=>{again=new Set(on?d.lines.filter(l=>l.took||l.say.trim()).map(l=>l.id):[]);keepAg();go(on?Math.max(0,d.lines.findIndex(need)):i);msg(again.size?"Read it from the top. What you recorded before stays until you read a line again.":"Keeping what you recorded.")};againB.onclick=()=>{if(!rolling)setAgain(!again.size)};
/* Whether anything of his is not in the finished video yet. With nothing new, the
   button beside the red one is to record again and never to make the same video. */
const NW="sy-new-"+d.id;let isNew=!!d.newer;try{isNew=isNew||!!localStorage.getItem(NW)}catch(e){}
const setNew=on=>{isNew=on;try{on?localStorage.setItem(NW,"1"):localStorage.removeItem(NW)}catch(e){}};const canMake=()=>!st.tall||isNew;
const forward=()=>{const left=d.lines.findIndex((l,n)=>n>i&&need(l)),first=d.lines.findIndex(need);const n=left>=0?left:first;if(n<0){make();return}go(n);if(fresh&&q.length)run()};
const keys=()=>{const l=d.lines[i],all=!d.lines.some(need);againB.hidden=!d.lines.every(x=>x.took||!x.say.trim())||rolling||thru;againB.textContent=again.size?"Keep what I recorded":"Read it all again";allB.hidden=!d.lines.some(x=>x.took)||rolling;$("[data-hear]").hidden=!l.took||rolling||thru;$("[data-redo]").hidden=!!l.took||!i||!!d.lines[i-1]&&!d.lines[i-1].took||rolling||thru||l.took;const n=$("[data-next]");n.hidden=need(l)||rolling||thru||!d.lines.some(x=>x.took);n.textContent=all?"Make the video":"Next";if(all&&!canMake())n.hidden=true;
  /* Everything has been read at least once: the video can be made from any line, whatever he is reading again. */
  const top=$("[data-make-top]");top.hidden=!d.lines.every(x=>x.took||!x.say.trim())||!d.lines.some(x=>x.took)||rolling||thru;top.textContent=canMake()?"Make the video":"Make it again";top.classList.toggle("go",canMake());$("[data-rl]").textContent=rolling?"Recording. Press again to stop":l.took?"Read it again":"Record"};
const save=()=>{const l=d.lines[i],v=words.value.trim();if(v===l.say.trim())return;setTimeout(()=>{$("[data-n]").textContent=where()});l.say=v;post("/op/admin/videos/"+d.id+"/part",new URLSearchParams({act:"save",part:l.id,say:v})).catch(()=>msg("Your change to the words was not saved. Check your connection."))};
words.oninput=grow;words.onblur=()=>{if(!words.hidden)edit(false)};addEventListener("resize",()=>{if(!words.hidden)grow()});
$("[data-other]").onclick=async e=>{const b=e.currentTarget,l=d.lines[i];if(b.disabled)return;save();b.disabled=true;msg("Writing it another way.");const r=await post("/op/admin/videos/"+d.id+"/line",new URLSearchParams({part:l.id,change:""})).catch(()=>({ok:false,line:"That did not work. Try again."}));b.disabled=false;if(!r.ok){msg(r.line);return}location.hash="l"+(i+1);location.reload()};

/* ---- the microphone */
let stream=null,ctx=null,an=null,rec=null,rolling=false,starting=false,t0=0,peak=0,hot=0,loud=[],trying=null,bits=[],wake=null;const take=$("[data-take]"),me=$("[data-me]"),meW=$("[data-me-w]"),lens=$("[data-lens]");let camOn=false;const mic=$("[data-mic]"),lvl=$("[data-lvl]"),recB=$("[data-rec]");
const LOUD=252;
const open=async()=>{const want=(()=>{try{return localStorage.getItem("sy-mic")||""}catch(e){return""}})();
  if(stream&&stream.getAudioTracks()[0].readyState==="live"&&stream.getTracks().every(t=>t.readyState==="live"))return true;
  /* The microphone as it is: a browser's own cleaning pumps the sound of a good one. */
  const a={echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1};
  const eye=(()=>{try{return localStorage.getItem("sy-lens")||""}catch(e){return""}})(),v={width:{ideal:960},height:{ideal:540},frameRate:{ideal:30},...(eye?{deviceId:{exact:eye}}:{facingMode:"user"})};
  try{stream=await navigator.mediaDevices.getUserMedia({audio:want?{...a,deviceId:{exact:want}}:a,...(camOn?{video:v}:{})})}
  catch(e){if(camOn){if(eye){try{localStorage.removeItem("sy-lens")}catch(x){}return open()}
      /* No camera is no reason to stop him recording: his voice still works. */
      setCam(false);const ok=await open();if(ok)msg(e.name==="NotAllowedError"?"Your browser is blocking the camera. Allow it from the icon by the address. Your voice still records.":"No camera could be used. Your voice still records.");return ok&&!rolling?"voice":ok}
    if(want&&e.name!=="NotAllowedError"){try{localStorage.removeItem("sy-mic")}catch(x){}return open()}
    msg(e.name==="NotAllowedError"?"Your browser is blocking the microphone. Allow it from the icon by the address, then press again.":"No microphone was found. Plug it in and press again.");return false}
  ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume();an=ctx.createAnalyser();an.fftSize=1024;ctx.createMediaStreamSource(stream).connect(an);
  const all=(await navigator.mediaDevices.enumerateDevices()).filter(x=>x.kind==="audioinput"&&x.deviceId!=="communications");const now=stream.getAudioTracks()[0].getSettings().deviceId;
  mic.replaceChildren(...all.map(x=>{const o=document.createElement("option");o.value=x.deviceId;o.textContent=x.label||"Microphone";o.selected=x.deviceId===now;return o}));mic.hidden=$("[data-mic-l]").hidden=all.length<2;
  const eyes=(await navigator.mediaDevices.enumerateDevices()).filter(x=>x.kind==="videoinput"),seeing=stream.getVideoTracks()[0];lens.replaceChildren(...eyes.map(x=>{const o=document.createElement("option");o.value=x.deviceId;o.textContent=x.label||"Camera";o.selected=!!seeing&&x.deviceId===seeing.getSettings().deviceId;return o}));lens.hidden=$("[data-lens-l]").hidden=!seeing||eyes.length<2;
  meW.hidden=!seeing;me.srcObject=seeing?stream:null;if(seeing)me.play().catch(()=>{});meter();return true};
const drop=()=>{stream&&stream.getTracks().forEach(t=>t.stop());stream=null;me.srcObject=null;meW.hidden=true};
/* On camera or not: kept for the next video, and it can change from line to line. */
const setCam=on=>{camOn=on;$$("[data-cam]").forEach(b=>b.setAttribute("aria-pressed",(b.getAttribute("data-cam")==="1")===on));try{localStorage.setItem("sy-cam",on?"1":"")}catch(e){}drop()};
const camera=async on=>{if(rolling||starting||on===camOn)return;stopTake();setCam(on);if(!on){msg("Voice only.");return}msg("Starting your camera.");const ok=await open();if(ok===true&&camOn)msg("You\u2019re on camera. This is where you\u2019ll be in the video.")};
$$("[data-cam]").forEach(b=>{b.onclick=()=>camera(b.getAttribute("data-cam")==="1")});
lens.onchange=()=>{try{localStorage.setItem("sy-lens",lens.value)}catch(e){}drop();open()};
mic.onchange=()=>{try{localStorage.setItem("sy-mic",mic.value)}catch(e){}drop();open().then(ok=>ok&&msg("Using "+mic.selectedOptions[0].textContent+"."))};
const meter=()=>{if(!stream||!an)return;const x=new Float32Array(an.fftSize);const mine=an;const tick=()=>{if(an!==mine||!stream)return;an.getFloatTimeDomainData(x);let m=0;for(const v of x)m=Math.max(m,Math.abs(v));if(trying)trying(m);if(rolling){peak=Math.max(peak,m);loud.push(m);if(m>.985)hot++;const s=(performance.now()-t0)/1000;msg(mmss(s));if(s>235)stop()}
  const db=Math.max(0,Math.min(1,(20*Math.log10(m||1e-5)+50)/50));lvl.style.strokeDasharray=(rolling?db*LOUD:0)+" "+LOUD;requestAnimationFrame(tick)};tick()};
const start=async()=>{if(rolling||starting)return;starting=true;save();stopAll();words.blur();const ok=await open();if(ok!==true){starting=false;return}
  const seen=!!stream.getVideoTracks().length,kind=(seen?["video/webm;codecs=vp8,opus","video/webm","video/mp4"]:["audio/webm;codecs=opus","audio/mp4","audio/ogg;codecs=opus"]).find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m));
  try{rec=new MediaRecorder(stream,{...(kind?{mimeType:kind}:{}),audioBitsPerSecond:160000,...(seen?{videoBitsPerSecond:1800000}:{})})}catch(e){msg("This browser cannot record. Try Chrome.");starting=false;return}
  bits=[];peak=0;hot=0;loud=[];rec.ondataavailable=e=>{if(e.data.size)bits.push(e.data)};rec.onstop=kept;
  rec.onstart=()=>{t0=performance.now();rolling=true;starting=false;recB.classList.add("on");root.classList.add("rolling");$("[data-rec-t]").textContent="Stop";keys()};rec.start();
  navigator.wakeLock&&navigator.wakeLock.request("screen").then(l=>{wake=l}).catch(()=>{})};
let secs=0;const stop=()=>{if(!rolling)return;secs=(performance.now()-t0)/1000;rolling=false;recB.classList.remove("on");root.classList.remove("rolling");$("[data-rec-t]").textContent="Record";lvl.style.strokeDasharray="0 "+LOUD;rec.stop();wake&&wake.release().catch(()=>{});wake=null};
const kept=()=>{const l=d.lines[i],b=new Blob(bits,{type:rec.mimeType||"audio/webm"});
  if(secs<.8){msg("That was too short to keep. Press once to start and once to stop.");keys();return}
  if(peak<.012){msg("Nothing was heard. Check that the right microphone is picked.");$(".sy-gear").open=true;keys();return}
  const flaw=hot>6?"too loud":peak<.05?"too quiet":"",had=mine(l),keep=!!flaw&&!!had&&!had.flaw;
  const N=36,top=Math.max(.02,peak);const shape=Array.from({length:N},(_,k)=>{const x=loud.slice(Math.floor(k*loud.length/N),Math.max(Math.floor(k*loud.length/N)+1,Math.floor((k+1)*loud.length/N)));return Math.min(9,Math.round(Math.max(0,...x)/top*9))}).join("");
  const t={cam:/^video/.test(rec.mimeType||""),blob:URL.createObjectURL(b),s:Math.max(1,Math.round(secs)),wave:shape,flaw,on:!keep};if(!keep)l.takes.forEach(x=>{x.on=false});l.takes.push(t);if(!keep)setNew(true);l.took=mine(l).s;send(l,t,b,secs,!keep);
  /* A first good take brings the next line up by itself; the last one is a press away. */
  const fresh1=l.takes.length===1||again.has(l.id);if(!flaw||!keep){again.delete(l.id);keepAg()}
  if(!flaw&&fresh1&&d.lines[i+1]&&need(d.lines[i+1])){go(i+1);if(fresh&&q.length)run();msg("Kept. Next line.");return}
  line();
  msg(keep?"That one was "+flaw+", so take "+(l.takes.indexOf(had)+1)+" stays in the video. Pick this one below if you like it more.":hot>6?"Kept, but it was too loud in places. Move back a little if you read it again.":peak<.05?"Kept, but it is quiet. Move closer if you read it again.":l.takes.length>1?"Kept. This take is in the video now.":"Kept.")};
/* Each line goes up by itself while he reads the next one. */
let going=Promise.resolve(),waiting=0,lost=0;
const gone=(l,t)=>{const was=t.on;l.takes=l.takes.filter(x=>x!==t);if(was&&l.takes.length)l.takes[l.takes.length-1].on=true;const m=mine(l);l.took=m?m.s:0;marks();keys();if(d.lines[i]===l)chips()};
const send=(l,t,b,s,on)=>{waiting++;going=going.then(async()=>{
  for(let k=0;k<6;k++){const r=await fetch(base+"/line/"+l.id+"?"+new URLSearchParams({s:s.toFixed(2),w:t.wave,n:t.flaw,use:on?"1":"0"}),{method:"POST",headers:{"content-type":b.type||"audio/webm",accept:"application/json"},body:b}).then(x=>x.json()).catch(()=>null);
    if(r&&r.ok){t.rec=r.rec;waiting--;return}if(r&&!r.ok&&r.line){waiting--;gone(l,t);msg("Line "+(d.lines.indexOf(l)+1)+": "+r.line);return}
    await new Promise(z=>setTimeout(z,1200*(k+1)))}
  waiting--;lost++;gone(l,t);msg("Line "+(d.lines.indexOf(l)+1)+" did not upload. Check your connection and read it again.")})};
addEventListener("beforeunload",e=>{if(waiting||rolling){e.preventDefault();e.returnValue=""}});
recB.onclick=()=>rolling?stop():start();
/* A take he was on camera for plays in the corner it will be in. */
const corner=on=>{take.hidden=!on;me.hidden=on;meW.hidden=!on&&!(stream&&stream.getVideoTracks().length)};
const stopTake=()=>{take.pause();corner(false);$("[data-hear]").textContent="Listen"};
const hear=(l,t)=>{take.src=t.blob||t.url;corner(!!t.cam);take.play().then(()=>{$("[data-hear]").textContent="Stop"}).catch(()=>{msg("It could not be played here.");if(thru)halt()})};
const listen=()=>{if(!take.paused){stopTake();return}const l=d.lines[i],t=mine(l);if(!t)return;halt();hear(l,t)};$("[data-hear]").onclick=listen;
take.onended=()=>{stopTake();if(thru)thruOn(i+1)};$("[data-next]").onclick=()=>forward();
/* ---- is the sound any good: once a day before the first line, and whenever he asks */
const tryW=$("[data-try]"),tryGo=$("[data-try-go]"),tryOk=$("[data-try-ok]"),tryA=$("[data-try-a]"),find=$("[data-try-f]"),vu=$("[data-vu]");let tryRec=null,back=null;const today=new Date().toDateString();
const tryOpen=()=>{stopAll();back=document.activeElement;find.hidden=true;tryA.hidden=true;tryGo.textContent="Start";tryOk.textContent="Skip";tryOk.classList.remove("go");tryGo.classList.add("go");tryW.hidden=false;tryGo.focus()};
const tryShut=()=>{if(tryRec&&tryRec.state==="recording")tryRec.stop();trying=null;tryA.pause();tryW.hidden=true;try{localStorage.setItem("sy-day",today)}catch(e){}back&&back.focus&&back.focus()};
const judge=x=>{const db=v=>20*Math.log10(v||1e-5),s=x.slice().sort((a,b)=>a-b),at=p=>db(s[Math.floor(p*(s.length-1))]);const voice=at(.92),room=at(.08),clip=x.filter(v=>v>.985).length;
  if(voice<-50)return[["bad","Nothing was heard. Pick another microphone at the bottom of the page."]];const out=[];
  if(clip>4)out.push(["bad","Too loud. Move back a little, or turn the microphone down."]);else if(voice<-30)out.push(["bad","Quiet. Move closer to the microphone."]);else out.push(["ok","Good level."]);
  out.push(voice-room<20?["bad","There is noise around you. Turn off a fan, or move away from the window."]:["ok","The room is quiet."]);return out};
tryGo.onclick=async()=>{if(tryRec&&tryRec.state==="recording"){tryRec.stop();return}tryA.pause();find.hidden=true;tryA.hidden=true;const ok=await open();if(!ok){find.hidden=false;find.replaceChildren(Object.assign(document.createElement("li"),{className:"bad",textContent:$("[data-msg]").textContent}));return}
  const x=[],b=[];try{tryRec=new MediaRecorder(stream)}catch(e){tryShut();msg("This browser cannot record. Try Chrome.");return}const from=performance.now();tryRec.ondataavailable=e=>{if(e.data.size)b.push(e.data)};
  tryRec.onstop=()=>{trying=null;vu.style.width="0";if(tryW.hidden)return;const got=judge(x);find.hidden=false;find.replaceChildren(...got.map(([c,t])=>Object.assign(document.createElement("li"),{className:c,textContent:t})));tryA.src=URL.createObjectURL(new Blob(b,{type:tryRec.mimeType||"audio/webm"}));tryA.hidden=false;const good=got.every(g=>g[0]==="ok");tryGo.textContent="Try again";tryOk.textContent=good?"Start reading":"Use it anyway";tryOk.classList.toggle("go",good);tryGo.classList.toggle("go",!good)};
  trying=m=>{x.push(m);vu.style.width=Math.max(0,Math.min(100,(20*Math.log10(m||1e-5)+50)*2))+"%";const left=Math.ceil(8-(performance.now()-from)/1000);tryGo.textContent="Stop, "+Math.max(0,left);if(left<=0&&tryRec.state==="recording")tryRec.stop()};tryRec.start();tryGo.classList.remove("go")};
tryOk.onclick=tryShut;$("[data-try-open]").onclick=tryOpen;
const stopAll=()=>{if(rolling)stop();if(thru)thruOff();halt();stopTake();$$("[data-audio],[data-out]").forEach(x=>x.pause())};

/* ---- making it, and after */
let unsent=false;const make=async()=>{stopAll();save();msg("Finishing the upload.");await going;if(lost&&d.lines.some(l=>!l.took)){lost=0;return}
  const r=await post(base+"/make").catch(()=>({ok:false,line:"It did not start. Check your connection."}));if(!r.ok){msg(r.line);return}unsent=isNew;setNew(false);st={panel:"make",stage:"Starting",pct:2,film:st.film};far=3;seen=[];left=0;$("[data-eta]").textContent="";show("make");drop();poll()};
$$("[data-make]").forEach(b=>{b.onclick=async()=>{const m=$("[data-music]");await post("/op/admin/videos/"+d.id+"/voices",new URLSearchParams({music:m.value,...(($("[data-style]:checked")||{}).value?{style:$("[data-style]:checked").value}:{})})).catch(()=>0);make()}});
$("[data-back]").onclick=()=>show("read");$("[data-make-top]").onclick=()=>make();
$("[data-stop]").onclick=async e=>{const b=e.currentTarget;b.disabled=true;const r=await post(base+"/stop").catch(()=>({ok:false}));b.disabled=false;if(!r.ok){$("[data-eta]").textContent="It did not stop. Check your connection and press again.";return}clearTimeout(timer);st=await fetch("/admin/say/"+d.id+"/state",json).then(x=>x.json()).catch(()=>({panel:"read",film:st.film}));delete st.stage;if(unsent)setNew(true);show("read");msg("Stopped. Everything you recorded is here.")};
const dlg=$("[data-dlg]");$("[data-del]").onclick=()=>{stopAll();$("[data-del-m]").textContent="";dlg.showModal();$("[data-del-no]").focus()};$("[data-del-no]").onclick=()=>dlg.close();
$("[data-del-yes]").onclick=async e=>{const b=e.currentTarget;b.disabled=true;const r=await post(base+"/delete").catch(()=>({ok:false}));if(r.ok){clearTimeout(timer);waiting=0;location.href="/admin/studio";return}b.disabled=false;$("[data-del-m]").textContent=r.line||"It was not deleted. Check your connection and press again."};
$("[data-reread]").onclick=()=>{show("read");setAgain(true)};
const file=k=>d.title.replace(/[^\\p{L}\\p{N} ._-]/gu,"").trim().slice(0,80)+(k==="tall"?" tall":" wide")+".mp4";
const see=k=>{const o=$("[data-out]"),t=o.currentTime||0;o.src=st[k];if(t)o.currentTime=t;$$("[data-see]").forEach(b=>b.setAttribute("aria-pressed",b.getAttribute("data-see")===k))};
const done=()=>{see("tall");$$("[data-dl]").forEach(a=>{const k=a.getAttribute("data-dl");a.href=st[k];a.download=file(k);a.onclick=()=>{post(base+"/got").catch(()=>0)}});
  $("[data-open2]").hidden=!bare;strip()};
/* The video as one bar: his lines stand out in it, and the one being heard is the one under it. */
const out=$("[data-out]"),stripW=$("[data-strip]");
const strip=()=>{const set=d.lines.filter(l=>l.to>l.at),end=(out.duration||Math.max(1,...set.map(l=>l.to)))||1;stripW.hidden=!set.length;
  stripW.replaceChildren(...set.map(l=>{const n=d.lines.indexOf(l),b=document.createElement("button");b.type="button";b.style.left=l.at/end*100+"%";b.style.width=Math.max(1.2,(l.to-l.at)/end*100)+"%";b.setAttribute("aria-label","Line "+(n+1)+", "+mmss(l.at));b.onclick=()=>{out.currentTime=l.at+.05;pick(n);out.play().catch(()=>{})};return b}),Object.assign(document.createElement("i"),{className:"sy-now"}));cur=-1;pick(Math.max(0,d.lines.findIndex(l=>!l.took)))};
const pick=n=>{if(n===cur||!d.lines[n])return;cur=n;const l=d.lines[n],own=$("[data-at-own]");const set=d.lines.filter(x=>x.to>x.at);[...stripW.querySelectorAll("button")].forEach((b,k)=>b.setAttribute("aria-pressed",set[k]===l));
  $("[data-at-n]").textContent="Your line "+(n+1)+" of "+d.lines.length+(l.took?", "+mmss(l.at):", not read yet");$("[data-at-say]").textContent=l.say||"Nothing written";$("[data-at-read]").textContent=l.took?"Read it again":"Read it";own.hidden=$("[data-at-own-k]").hidden=!(l.took&&l.clips.length&&d.lines.length>3);own.disabled=false;own.textContent="Make this part its own video"};
out.ontimeupdate=()=>{const t=out.currentTime,dot=stripW.querySelector(".sy-now");if(dot&&out.duration)dot.style.left=t/out.duration*100+"%";if(out.paused)return;const n=d.lines.findIndex(l=>l.to>l.at&&t>=l.at-.1&&t<l.to);if(n>=0)pick(n)};
out.onloadedmetadata=()=>{if(panel==="done"){const k=cur;strip();cur=-1;pick(k)}};
$("[data-at-read]").onclick=()=>{i=Math.max(0,cur);show("read")};
$("[data-at-own]").onclick=async e=>{const s=e.currentTarget;s.disabled=true;const r=await post(base+"/short/"+d.lines[cur].id).catch(()=>({ok:false}));if(r.ok)location.href="/admin/say/"+r.id;else{s.disabled=false;s.textContent=r.line||"Try again"}};
$$("[data-see]").forEach(b=>{b.onclick=()=>see(b.getAttribute("data-see"))});
const copy=$("[data-copy]");if(copy)copy.onclick=()=>navigator.clipboard.writeText($("[data-post]").textContent).then(()=>{copy.textContent="Copied";setTimeout(()=>{copy.textContent="Copy"},1600)});

/* The microphone box closes on a press anywhere else, on Escape, and by its own button. */
const gear=$(".sy-gear");let shutAt=0;addEventListener("pointerdown",e=>{if(gear.open&&!gear.contains(e.target)){gear.open=false;shutAt=Date.now()}});$("[data-gear-x]").onclick=()=>{gear.open=false};
addEventListener("click",e=>{if(shutAt&&Date.now()-shutAt<400){e.stopPropagation();e.preventDefault()}shutAt=0},true);
addEventListener("keydown",e=>{if(gear.open&&e.key==="Escape"){gear.open=false;return}if(!tryW.hidden){if(e.key==="Escape"){tryShut()}else if(e.key==="Tab"){const f=[...tryW.querySelectorAll("button,audio:not([hidden])")],a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}return}if(panel!=="read"||e.metaKey||e.ctrlKey||e.altKey)return;const t=e.target;if(t===words){if(e.key==="Escape")words.blur();return}if(/^(SELECT|INPUT|AUDIO)$/.test(t.tagName))return;
  if(e.code==="Space"){e.preventDefault();if(e.repeat)return;t.blur&&t.blur();thru?halt():rolling?stop():start()}
  else if(rolling)return;
  else if(e.key==="Enter"&&!/^(BUTTON|A)$/.test(t.tagName)&&d.lines[i].took&&!rolling){e.preventDefault();forward()}
  else if(e.key==="ArrowRight")go(i+1);else if(e.key==="ArrowLeft")go(i-1);else if(e.key==="p"||e.key==="P"){playing||thru?halt():(qi=0,run())}
  else if(e.key==="l"||e.key==="L")listen();else if(e.key==="c"||e.key==="C")camera(!camOn);else if((e.key==="e"||e.key==="E")&&!thru){e.preventDefault();edit(true)}});
/* A Space held on a button would press it as well. */
addEventListener("keyup",e=>{if(panel==="read"&&tryW.hidden&&e.code==="Space"&&e.target!==words&&e.target.tagName!=="SELECT")e.preventDefault()});

const at=/^#l(\\d+)$/.exec(location.hash);if(at)history.replaceState(null,"",location.pathname);i=at?Math.min(d.lines.length-1,at[1]-1):Math.max(0,d.lines.findIndex(need));
show(at&&st.panel==="done"?"read":st.panel);poll();
/* On camera last time: on again, without asking, only where the browser already allows it. */
if(panel==="read"){let was="";try{was=localStorage.getItem("sy-cam")||""}catch(e){}if(was&&navigator.permissions)navigator.permissions.query({name:"camera"}).then(p=>{if(p.state==="granted")camera(true);else msg("Your camera is off. Press Camera to be seen.")}).catch(()=>{})}
if(panel==="read"&&window.MediaRecorder&&navigator.mediaDevices&&d.lines.some(l=>!l.took)){let day="";try{day=localStorage.getItem("sy-day")||""}catch(e){}if(day!==today)tryOpen()}
})();`;
