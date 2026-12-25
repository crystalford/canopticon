// Admin's chat (2026-12-24, the author's chatbot CMS; docs/areas/admin.md).
// One box: say what should change on the site. The answer shows each old and
// new value and the page as it would look, and nothing is live until Publish.

import type { Change, Chat, ChatMessage } from "../../chat/store";
import { catalog } from "../catalog";
import { shown, withEdits } from "../edits";
import { esc, shell } from "../layout";
import { adminFrame } from "./admin-frame";
import { entryRow } from "./entry";
import { photoCard, renderFront } from "./front";

const cost = (cents: number) =>
  cents < 0.5 ? "under 1¢" : cents < 100 ? `${Math.round(cents)}¢` : `$${(cents / 100).toFixed(2)}`;
const DAY = new Intl.DateTimeFormat("en-CA", {
  day: "numeric",
  month: "short",
  timeZone: "America/Toronto",
});
const day = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : DAY.format(d);
};

const UP =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
const TICK =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-11"/></svg>';

const box = (action: string, words: string, first = false) =>
  `<form method="post" action="${esc(action)}" class="ac-box" data-ac-form><label class="vh" for="ac-text">Your message</label><textarea id="ac-text" name="text" rows="${first ? 3 : 2}" maxlength="4000" required placeholder="${esc(words)}"></textarea><button type="submit" class="ac-send" aria-label="Send">${UP}</button></form>`;

const page = (title: string, path: string, body: string) =>
  shell({
    title,
    description: "Change the site by asking.",
    path,
    signedIn: true,
    noindex: true,
    mainClass: "adm-page",
    body: adminFrame("chat", `${body}<script>${SCRIPT}</script>`, { flush: true }),
  });

const STARTS: Array<[string, string]> = [
  ["Change what leads the front page", "Lead the front page with "],
  ["Change a title", "Change the title of "],
  ["Change the line under a title", "Change the line under "],
  ["Change a photo", "Find a better photo for "],
];

const FIELD_WORDS = {
  lead: "Top of the front page",
  title: "Title",
  line: "Line under the title",
  photo: "Photo",
} as const;

const titleAt = (route: string) => {
  const e = catalog().find((i) => i.route === route)?.entry;
  return e ? shown(e).title : route;
};

export function renderChatHome(a: {
  chats: Chat[];
  waiting: Change[];
  monthCents: number;
  /** How Claude is reached, or null when it is not connected. */
  route: "gateway" | "anthropic" | null;
  error?: string | undefined;
}): string {
  const waiting = a.waiting
    .map((c) => {
      const e = c.edits[0];
      if (!e) return "";
      return `<a href="/admin/chat/${esc(c.chatId)}" class="ac-row"><span><b>${esc(e.says)}</b><span>${esc(FIELD_WORDS[e.field])}${e.field === "lead" ? "" : `, ${esc(titleAt(e.route))}`}${c.edits.length > 1 ? `, and ${c.edits.length - 1} more` : ""}</span></span><span class="btn sm">Look</span></a>`;
    })
    .join("");
  const chats = a.chats
    .map(
      (c) =>
        `<a href="/admin/chat/${esc(c.id)}" class="ac-row"><span><b>${esc(c.title)}</b><span>${esc(day(c.updatedAt))}, ${cost(c.cents)}</span></span></a>`,
    )
    .join("");
  const billed =
    a.route === "gateway"
      ? "Billed to your Cloudflare account."
      : a.route === "anthropic"
        ? "Billed to your own Anthropic key."
        : "";
  return page(
    "Chat",
    "/admin/chat",
    `<div class="ac-home"><h1>What do you want to change?</h1>${a.error ? `<p class="adm-flash bad" role="alert">${esc(a.error)}</p>` : ""}${
      a.route
        ? `${box("/op/chat/start", "Say it in your own words", true)}<div class="ac-starts" data-ac-starts hidden>${STARTS.map(([name, text]) => `<button type="button" data-ac-start="${esc(text)}">${esc(name)}</button>`).join("")}</div>`
        : '<p class="adm-flash bad">Claude is not connected. Paste your key in <a href="/admin/settings">Settings</a>.</p>'
    }${waiting ? `<section class="ac-list"><h2>Waiting for you to publish</h2>${waiting}</section>` : ""}${chats ? `<section class="ac-list"><h2>Your chats</h2>${chats}</section>` : ""}<p class="ac-note">It can change what leads the front page, and a piece's title, line or photo. To write a piece, go to <a href="/admin/write">Writing</a>. ${a.route ? `${billed} ${cost(a.monthCents)} this month.` : ""}</p></div>`,
  );
}

/** The change as cards: the piece on the front page and in a list. */
function cardsOf(c: Change): string {
  const routes = [...new Set(c.edits.map((e) => (e.field === "lead" ? e.now : e.route)))].filter(
    (r): r is string => !!r && r !== "/",
  );
  const lead = c.edits.some((e) => e.field === "lead");
  return withEdits(c.edits, () =>
    routes
      .slice(0, 3)
      .map((r) => {
        const e = catalog().find((i) => i.route === r)?.entry;
        return e ? photoCard(e, lead && c.edits.find((x) => x.field === "lead")?.now === r) : "";
      })
      .join(""),
  );
}

const STATUS = {
  waiting: "",
  live: "Live on the site",
  undone: "Undone. The site is as it was before.",
  dropped: "Set aside. Nothing changed.",
  replaced: "Replaced by the newer version below.",
} as const;

function changeCard(c: Change, cents: number): string {
  const many = new Set(c.edits.filter((e) => e.field !== "lead").map((e) => e.route)).size > 1;
  const rows = c.edits
    .map(
      (e) =>
        `<div class="ac-ed"><h3>${esc(FIELD_WORDS[e.field])}${many && e.field !== "lead" ? `<span>${esc(titleAt(e.route))}</span>` : ""}</h3><p class="was"><span class="vh">Was: </span>${esc(e.was)}</p><p class="now"><span class="vh">Would be: </span>${esc(e.says)}</p></div>`,
    )
    .join("");
  const act = (name: string, words: string, primary = false) =>
    `<button type="submit" class="btn${primary ? " primary" : ""}" formaction="/op/chat/change/${esc(c.id)}/${name}">${words}</button>`;
  const foot =
    c.status === "waiting"
      ? `${act("publish", "Publish", true)}${act("drop", "Leave it as it is")}`
      : c.status === "live"
        ? `<span class="ac-live">${TICK}${STATUS.live}</span>${act("undo", "Undo")}<a class="btn" href="/?fresh=1">See the site</a>`
        : c.status === "undone"
          ? `<span>${STATUS.undone}</span>${act("publish", "Publish it again")}`
          : `<span>${STATUS[c.status]}</span>`;
  const over = c.status === "replaced" || c.status === "dropped";
  const cards = over ? "" : cardsOf(c);
  return `<form method="post" class="ac-ch${over ? " over" : ""}" id="c-${esc(c.id)}">${cards ? `<div class="ac-pic" inert>${cards}</div>` : ""}${rows}<div class="ac-act">${foot}${c.status === "waiting" ? `<a class="ac-full" href="/admin/chat/change/${esc(c.id)}/preview" target="_blank" rel="noopener">See the whole page</a>` : ""}${cents ? `<span class="ac-c">${cost(cents)}</span>` : ""}</div></form>`;
}

export function renderChat(a: {
  chat: Chat;
  messages: ChatMessage[];
  changes: Change[];
  /** Send the open question as soon as the page is up. */
  start: boolean;
}): string {
  const log = a.messages
    .map((m) => {
      if (m.role === "user") return `<div class="ac-me">${esc(m.text)}</div>`;
      const c = m.changeId ? a.changes.find((x) => x.id === m.changeId) : undefined;
      return `${m.did.length ? `<ul class="ac-did">${m.did.map((d) => `<li>${TICK}${esc(d)}</li>`).join("")}</ul>` : ""}<div class="ac-it">${m.text
        .split(/\n{2,}/)
        .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`)
        .join("")}</div>${c ? changeCard(c, m.cents) : ""}`;
    })
    .join("");
  const open = a.messages[a.messages.length - 1]?.role === "user";
  const send = `/op/chat/${esc(a.chat.id)}/send`;
  const again = `<form method="post" action="${send}" class="ac-again" data-ac-again${a.start ? " hidden" : ""}><p data-ac-error>This one was not answered.</p><button type="submit" class="btn">Try again</button></form>`;
  const last = [...a.changes].reverse().find((c) => c.status === "waiting");
  const side = last
    ? `<aside class="ac-side" aria-label="The page as it would look"><div class="ac-side-h"><b>As it would look</b><span>Not live</span></div><div class="ac-frame"><iframe src="/admin/chat/change/${esc(last.id)}/preview#fp-new" title="The page as it would look" loading="lazy" data-ac-frame></iframe></div></aside>`
    : "";
  return page(
    a.chat.title,
    `/admin/chat/${a.chat.id}`,
    `<div class="ac${side ? " two" : ""}" data-ac="${send}"${a.start && open ? " data-ac-go" : ""}><section class="ac-talk"><div class="ac-top"><h1>${esc(a.chat.title)}</h1><a href="/admin/chat" class="btn sm">New chat</a></div><div class="ac-log" data-ac-log aria-live="polite">${log}${open ? again : ""}</div>${box(send, "Reply")}</section>${side}</div>`,
  );
}

/** The whole page with a change on it: the front page when the change shows
 *  there, else the piece as it is listed. */
export function renderChangePreview(c: Change): string {
  const routes = c.edits.map((e) => e.route);
  return withEdits(c.edits, () => {
    const front = renderFront({});
    // Only the top of the page is in view, so a piece further down is shown
    // on its own instead.
    const top = front.slice(front.indexOf('class="fp-top"')).split("</section>")[0] ?? "";
    if (c.edits.some((e) => e.field === "lead") || routes.some((r) => top.includes(`href="${r}"`)))
      return front;
    const entries = [...new Set(routes)].flatMap(
      (r) => catalog().find((i) => i.route === r)?.entry ?? [],
    );
    return shell({
      title: "As it would look",
      description: "A change that is not live yet.",
      path: "/admin/chat",
      noindex: true,
      body: `<section class="fp-top"><div class="sec-h fp-sh"><h2 id="fp-new">As a card</h2></div>${entries.map((e) => photoCard(e, true)).join("")}</section><section class="sec"><div class="sec-h"><h2>In a list</h2></div><div class="entr-list">${entries.map(entryRow).join("")}</div></section>`,
    });
  });
}

const SCRIPT = `(function(){
var d=document,root=d.querySelector("[data-ac]"),form=d.querySelector("[data-ac-form]"),box=form&&form.querySelector("textarea");
var starts=d.querySelector("[data-ac-starts]");
if(starts){starts.hidden=false;starts.addEventListener("click",function(e){var b=e.target.closest("[data-ac-start]");if(!b)return;box.value=b.getAttribute("data-ac-start");box.focus();box.setSelectionRange(box.value.length,box.value.length);});}
if(box)box.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&matchMedia("(pointer:fine)").matches){e.preventDefault();form.requestSubmit();}});
if(!root){if(form)form.addEventListener("submit",function(){form.classList.add("busy");});return;}
var log=root.querySelector("[data-ac-log]"),url=root.getAttribute("data-ac"),busy=false;
function add(cls,text){var n=d.createElement("div");n.className=cls;n.textContent=text;log.appendChild(n);return n;}
function down(){var l=log.lastElementChild;if(l)l.scrollIntoView({block:"nearest"});}
function run(text){
if(busy)return;busy=true;form.classList.add("busy");
var again=log.querySelector("[data-ac-again]");if(again)again.hidden=true;
if(text)add("ac-me",text);
var w=add("ac-wait","Looking…");down();
var problem="";
function fail(m,kept){busy=false;form.classList.remove("busy");w.className="ac-bad";w.textContent=m;if(kept||!text){var b=d.createElement("button");b.type="button";b.className="btn";b.textContent="Try again";b.onclick=function(){w.remove();run("");};w.appendChild(b);}else{box.value=text;}down();}
fetch(url,{method:"POST",headers:{"content-type":"application/json",accept:"application/x-ndjson"},body:JSON.stringify({text:text||""})}).then(function(r){
if(!r.ok||!r.body)throw new Error("The site did not answer ("+r.status+").");
var rd=r.body.getReader(),dec=new TextDecoder(),buf="";
function step(){return rd.read().then(function(x){
if(x.done)return;buf+=dec.decode(x.value,{stream:true});var ls=buf.split("\\n");buf=ls.pop();
ls.forEach(function(l){if(!l.trim())return;var e=JSON.parse(l);if(e.type==="did"){w.textContent=e.text+"…";down();}if(e.type==="error")problem=e.message;});
return step();});}
return step();
}).then(function(){if(problem){fail(problem,true);return;}location.replace(location.pathname);}).catch(function(e){fail(e.message||"The connection dropped. Try again.");});
}
form.addEventListener("submit",function(e){e.preventDefault();var t=box.value.trim();if(!t||busy)return;box.value="";run(t);});
var ag=log.querySelector("[data-ac-again]");
if(ag)ag.addEventListener("submit",function(e){e.preventDefault();run("");});
var fr=root.querySelector("[data-ac-frame]");
if(fr){var fit=function(){var p=fr.parentElement,s=p.clientWidth/1180;if(!s)return;fr.style.width="1180px";fr.style.height=p.clientHeight/s+"px";fr.style.transform="scale("+s+")";};fit();if(window.ResizeObserver)new ResizeObserver(fit).observe(fr.parentElement);}
if(root.hasAttribute("data-ac-go")){history.replaceState(null,"",location.pathname);run("");}
else if(log.children.length>3&&!location.hash)form.scrollIntoView({block:"end"});
})();`;
