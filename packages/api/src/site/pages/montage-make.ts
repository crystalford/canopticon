// The Montage maker's page (2026-12-27; clips/montage-make.ts): the shots down
// the page in order, each with its picture, who is talking and the words on
// screen, to change where they stand; the question it follows, the dates and
// the music beside them; and a search of everything the site has heard, to add
// the next one. The form that starts one sits on Make a video.

import { type Job, barShare, jobView } from "../../clips/jobs";
import type { FootageHit } from "../../clips/library";
import {
  MUSIC,
  type MontagePlan,
  type MontageRow,
  type Music,
  type Shot,
  checksOn,
  dateOf,
  framesOf,
  outletOf,
  planOf,
  secondsOf,
} from "../../clips/montage-make";
import { esc, shell } from "../layout";
import { adminFrame } from "./admin-frame";
import { studioFlash } from "./studio";

const mmss = (s: number) =>
  `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const MUSIC_NAMES: Record<Music, string> = {
  steady: "Steady pulse",
  urgent: "Faster, more urgent",
  calm: "Slow and calm",
  none: "No music",
};

const STANDS: Record<string, string> = {
  rendering: "Being made now",
  done: "Made",
  failed: "Stopped, open it to see why",
};

/** The montages, and the form that starts one, on Make a video. */
export function montageList(rows: MontageRow[]): string {
  const list = rows
    .map((r) => {
      const p = planOf(r);
      return `<li><a href="/admin/montages/${r.id}"><b>${esc(p.title)}</b><span>${p.shots.length ? `${some(p.shots.length, "shot")}, ${mmss(secondsOf(p))}` : "Nothing in it yet"}${STANDS[r.status] ? `. ${STANDS[r.status]}` : ""}</span></a></li>`;
    })
    .join("");
  return `<section class="adm-card up" id="montage"><h2 class="sec-h">Make a montage</h2><p class="adm-k">Short turns from many people on one question, back to back, with music. Cut straight from any recording the site has.</p>
<form method="post" action="/op/admin/montages/new" class="vm-find mt-new"><label class="vh" for="mt-ask">The question it follows</label><input id="mt-ask" name="ask" class="st-input" maxlength="60" placeholder="How many jobs?"><button type="submit" class="btn primary">Start</button></form>
${list ? `<ul class="mt-list">${list}</ul>` : ""}</section>`;
}

const menu = (r: MontageRow, s: Shot, i: number, n: number) => {
  const act = (to: string, label: string) =>
    `<button type="submit" name="act" value="${to}">${label}</button>`;
  return `<details class="vs-m"><summary aria-label="More for this shot" title="More"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></summary><form method="post" action="/op/admin/montages/${r.id}/shot"><input type="hidden" name="shot" value="${s.id}">${i ? act("up", "Move up") : ""}${i < n - 1 ? act("down", "Move down") : ""}<a href="?after=${s.id}#more">Add a shot after</a>${s.kind === "said" ? act("card", "Date card before it") : ""}${act("remove", "Remove")}</form></details>`;
};

function picture(r: MontageRow, s: Shot, film: Map<string, string>, pics: Set<string>): string {
  const pic = pics.has(s.id) ? `/admin/montages/${r.id}/${s.id}.jpg` : "";
  const src = film.get(s.id);
  if (src)
    return `<video class="mt-v" controls playsinline preload="none" src="${src}"${pic ? ` poster="${pic}"` : ""}></video>`;
  return pic
    ? `<img class="mt-v" src="${pic}" alt="" loading="lazy">`
    : `<span class="mt-v mt-no">${s.kind === "card" ? "Date card" : "Not looked at yet"}</span>`;
}

function shotRow(a: {
  r: MontageRow;
  s: Shot;
  i: number;
  n: number;
  start: number;
  title: string;
  ask: string;
  notes: string[];
  film: Map<string, string>;
  pics: Set<string>;
}): string {
  const { r, s } = a;
  const f = (k: string) => `${k}-${s.id}`;
  const field = (k: string, label: string, value: string, more = "") =>
    `<div><label for="${f(k)}">${label}</label><input id="${f(k)}" name="${k}" class="st-input" value="${esc(value)}"${more}></div>`;
  const whos = s.who.length ? s.who : [{ t: 0, name: "", role: "" }];
  const main =
    s.kind === "card"
      ? `<div class="mt-two">${field("big", "Date or title", s.card?.big ?? "", ' maxlength="60"')}${field("small", "What happened", s.card?.small ?? "", ' maxlength="200"')}</div>`
      : `<div class="mt-two">${whos.map((w, k) => field(`name${k}`, k ? "Then" : "Who", w.name, ' maxlength="80"') + field(`role${k}`, "Who they are, and the source", w.role, ' maxlength="120"')).join("")}</div>
<label class="mt-l" for="${f("words")}">On screen, one line at a time</label><textarea id="${f("words")}" name="words" class="vs-say" data-grow rows="${Math.max(1, s.caps.length)}">${esc(s.caps.map((c) => c.text).join("\n"))}</textarea>`;
  const fig = s.figure?.[0];
  const cx = Math.round((s.frame?.cx ?? 0.5) * 100);
  const said = s.kind === "card" ? (s.card?.small ?? "") : s.caps.map((c) => c.text).join(" ");
  const names = s.kind === "card" ? (s.card?.big ?? "") : s.who.map((w) => w.name).join(", then ");
  return `<li class="mt-r" id="p-${s.id}"><div class="mt-p">${picture(r, s, a.film, a.pics)}</div><div class="mt-b"><p class="mt-n"><b data-names>${esc(names || "No name yet")}</b><span>${mmss(a.start)}, ${(framesOf(s) / 30).toFixed(1)} s</span></p><p class="mt-q" data-said>${esc(said)}</p>${fig ? `<p class="mt-fig">${esc(a.ask)} <b>${esc(fig.value)}</b> ${esc(fig.label)}</p>` : ""}${a.notes.map((x) => `<p class="vs-ck">${esc(x)}</p>`).join("")}</div>
<div class="mt-do"><details class="vs-c"><summary>Change</summary><form method="post" action="/op/admin/montages/${r.id}/shot" data-auto class="mt-f"><input type="hidden" name="shot" value="${s.id}"><input type="hidden" name="act" value="save">${main}
<div class="mt-two">
${field("from", "Starts at, seconds", s.from.toFixed(2), ' type="number" step="0.05" min="0" inputmode="decimal"')}${field("to", "Ends at, seconds", s.to.toFixed(2), ' type="number" step="0.05" min="0" inputmode="decimal"')}
${field("when", "Date on screen", dateOf(s), ' maxlength="40"')}
${a.ask ? field("value", "The answer changes to", fig?.value ?? "", ' maxlength="24" placeholder="2,000"') + field("label", "Said under it", fig?.label ?? "", ' maxlength="80" placeholder="at least. Roshel’s plan"') : ""}
<div><label for="${f("shape")}">On a tall screen</label><select id="${f("shape")}" name="shape" class="st-input"><option value="one"${s.frame?.whole ? "" : " selected"}>One person, close</option><option value="whole"${s.frame?.whole ? " selected" : ""}>The whole picture</option></select></div>
<div><label for="${f("cx")}">Where they stand, left to right</label><input id="${f("cx")}" type="range" name="cx" min="0" max="100" value="${cx}"></div>
<div class="mt-ck"><input type="hidden" name="has_join" value="1"><label><input type="checkbox" name="join" value="1"${s.join ? " checked" : ""}> Carries on from the shot before</label></div>
</div><p class="adm-k mt-src">${esc(a.title)}</p><p class="adm-k" data-saved role="status"></p><noscript><button class="btn sm">Save</button></noscript></form></details>${menu(r, s, a.i, a.n)}</div></li>`;
}

export function renderMontage(a: {
  r: MontageRow;
  plan: MontagePlan;
  film: Map<string, string>;
  pics: Set<string>;
  known: Map<string, { source: string; title: string; day: string }>;
  q: string;
  after?: string | undefined;
  hits: FootageHit[];
  job: Job | null;
  flash: { error?: string | undefined; done?: string | undefined };
}): string {
  const { r, plan } = a;
  const here = `/admin/montages/${r.id}`;
  const n = plan.shots.length;
  const checks = checksOn(plan);
  const people = new Set(plan.shots.flatMap((s) => s.who.map((w) => w.name.toLowerCase())));
  let at = 0;
  const rows = plan.shots
    .map((s, i) => {
      const start = at;
      at += framesOf(s) / 30;
      const k = a.known.get(s.src);
      return shotRow({
        r,
        s,
        i,
        n,
        start,
        title: k ? `${outletOf(k.source)}: ${k.title}` : "",
        ask: plan.ask,
        notes: checks.filter((c) => c.shot === s.id).map((c) => c.line),
        film: a.film,
        pics: a.pics,
      });
    })
    .join("");
  const busy = !!a.job;
  const view = a.job ? jobView(a.job) : null;
  const doing = view
    ? `<section class="adm-card up vs-w" role="status"><h2 class="sec-h">${esc(view.label)}</h2><div class="jrow" data-job-for="${r.id}"><div class="jbar"><span style="width:${barShare(view)}%"></span></div><span class="job-n">${esc(view.stage ?? "Starting")}</span></div><p class="adm-k">The first time takes longest. After that only the shots you change are drawn again. You can leave this page.</p></section>`
    : "";
  const failed =
    r.status === "failed" && !busy
      ? `<section class="adm-card up vs-w"><h2 class="sec-h">It stopped</h2><p>${esc(r.error ?? "")}</p></section>`
      : "";
  const made =
    r.out_id && !busy
      ? `<section class="adm-card up vm-res" id="video"><h2 class="sec-h">The montage</h2><div class="st-result"><div class="st-shapes"><figure><video class="st-video" controls playsinline preload="metadata" src="/clips/rec/${r.token}/out.mp4" poster="/clips/${r.out_id}.jpg"></video><figcaption>Horizontal</figcaption></figure><figure class="tall"><video class="st-video tall" controls playsinline preload="metadata" src="/clips/rec/${r.token}/out-v.mp4"></video><figcaption>Vertical</figcaption></figure></div><div class="st-result-a"><p>Open it in Clips to put it on the site and send it out.</p><div class="st-row"><a class="btn" href="/admin/clips/${r.out_id}">Open in Clips</a></div></div></div></section>`
      : "";
  const undrawn = n - plan.shots.filter((s) => a.film.has(s.id)).length;
  const make = `<section class="vs-card vs-do1"><h2>${r.out_id ? "Make it again" : "Make it"}</h2><p class="adm-k">${n ? (undrawn ? `${some(undrawn, "shot")} to draw` : "Every shot is drawn") : "Add a shot first"}${checks.length ? `. ${some(checks.length, "thing")} to look at` : ""}.</p><form method="post" action="/op${here}/make"><button type="submit" class="btn primary"${busy || !n ? " disabled" : ""}>${busy ? "Being made" : "Make the montage"}</button></form>${checks.length ? `<p class="adm-k"><a href="#p-${checks[0]?.shot}">Show me the first</a></p>` : ""}</section>`;
  const settings = `<section class="vs-card"><h2>All the way through</h2><form method="post" action="/op${here}/set" data-auto class="mt-set">
<div><label for="mt-q">The question in the corner</label><input id="mt-q" name="ask" class="st-input" maxlength="60" value="${esc(plan.ask)}" placeholder="How many jobs?"></div>
<div><label for="mt-m">Music</label><select id="mt-m" name="music" class="st-input">${MUSIC.map((m) => `<option value="${m}"${plan.music === m ? " selected" : ""}>${MUSIC_NAMES[m]}</option>`).join("")}</select></div>
<div class="mt-ck"><input type="hidden" name="has_line" value="1"><label><input type="checkbox" name="line" value="1"${plan.line ? " checked" : ""}> A line that moves through the dates</label></div>
<div><label for="mt-s">Story</label><input id="mt-s" name="story" class="st-input" maxlength="80" value="${esc(plan.story)}"></div>
<div><label for="mt-d">What it shows, in a sentence</label><textarea id="mt-d" name="dek" class="st-text" rows="3" maxlength="400">${esc(plan.dek)}</textarea></div>
<p class="adm-k" data-saved role="status"></p></form></section>`;
  const after = a.after && plan.shots.some((s) => s.id === a.after) ? a.after : "";
  const more = `<section class="vm-more" id="more" aria-label="Add a shot"><h2>${after ? "Add a shot here" : "Add a shot"}</h2><p class="adm-k">Words someone said, in any recording the site has heard.</p><form method="get" action="${here}#more" class="vm-find">${after ? `<input type="hidden" name="after" value="${after}">` : ""}<label class="vh" for="mt-find">Words that were said</label><input id="mt-find" name="q" class="st-input" value="${esc(a.q)}" placeholder="350 jobs"><button type="submit" class="btn">Search</button></form>${
    a.hits.length
      ? `<ul class="mt-hits">${a.hits
          .map(
            (h) =>
              `<li><p>${esc(h.text)}</p><span>${esc([h.speaker, outletOf(h.source), h.day].filter(Boolean).join(", "))}</span><form method="post" action="/op${here}/add">${Object.entries(
                {
                  src: h.source_id,
                  t: String(h.t),
                  t_end: String(h.t_end),
                  text: h.text,
                  speaker: h.speaker,
                  day: h.day,
                  source: h.source,
                  after,
                  q: a.q,
                },
              )
                .map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`)
                .join("")}<button type="submit" class="btn sm">Add</button></form></li>`,
          )
          .join("")}</ul>`
      : a.q
        ? '<p class="adm-k">Nobody was heard saying those words. Try fewer of them.</p>'
        : ""
  }</section>`;
  const head = `<header class="vm-h"><div class="vm-ht"><p class="up-back"><a href="/admin/videos">Make a video</a></p>
<form method="post" action="/op${here}/set" class="vm-title" data-auto><label class="vh" for="vm-t">Title</label><input id="vm-t" name="title" value="${esc(plan.title)}" maxlength="140"><noscript><button class="btn sm">Save</button></noscript></form>
<p class="adm-k">${n ? `${mmss(secondsOf(plan))}. ${some(n, "shot")}, ${some(people.size, "person", "people")}.` : "Nothing in it yet."}</p></div>
<div class="vm-ha">${plan.was?.length ? `<form method="post" action="/op${here}/undo"><button type="submit" class="btn ghost">Undo</button></form>` : ""}</div></header>`;
  const body = `${head}${studioFlash(a.flash)}${doing}${failed}${made}<div class="vs mt"><section class="vs-main" aria-label="The shots, in order">${n ? `<ol class="mt-rows">${rows}</ol>` : ""}${more}<details class="vm-del"><summary>Delete this montage</summary><form method="post" action="/op${here}/delete"><button type="submit" class="btn sm">Delete it</button></form></details></section><aside class="vs-side">${make}${settings}</aside></div><script defer src="/video-make.js"></script>`;
  return shell({
    title: plan.title,
    description: plan.title,
    path: here,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("clips", body),
  });
}
