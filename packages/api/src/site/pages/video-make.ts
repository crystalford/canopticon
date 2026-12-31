// The Studio's editor (2026-12-26 as Make a video, the author's rough mock
// agreed: "clip, you, clip, you"; clips/stack.ts). One video, its whole script
// down the page, the words of each clip beside its picture and his lines to
// change where they stand, with a player and what is left to do beside it; and
// the page he holds in his hand while he records, with everything he says in
// order and four ways to record it. A video that answers somebody else's has
// what they said above the script (video-answer.ts). The page that lists them
// and begins one is the Studio (studio-home.ts). The recorder and the upload
// are /video-make.js, through the commentary's own upload addresses.

import { type Theirs, overreach } from "../../clips/answer";
import {
  type CommentaryRow,
  FILE_PART_BYTES,
  PART_BYTES,
  clipCues,
  clipLength,
} from "../../clips/commentary";
import { type ClipRow, clipHeadline } from "../../clips/data";
import { type Job, barShare, jobView } from "../../clips/jobs";
import type { FootageHit } from "../../clips/library";
import { SHORT_LIMIT_S } from "../../clips/short-fit";
import { SHORT_VERSION_S } from "../../clips/short-version";
import { sourceText } from "../../clips/shows";
import {
  type ClipPart,
  type Look,
  type StackPart,
  type StackPlan,
  type StackTake,
  type TurnPart,
  type YouPart,
  planOf,
  stackTakes,
  turnParts,
  youParts,
} from "../../clips/stack";
import {
  type Heard,
  LINE_CENTS,
  WRITE_CENTS,
  checksOn,
  heardIn,
  playing,
  saidIn,
  stretchOf,
} from "../../clips/writer";
import { esc, shell } from "../layout";
import { adminFrame } from "./admin-frame";
import { studioFlash, studioResult } from "./studio";
import { getting, markField, markNames, theirReply, transcript } from "./video-answer";
import { picSrc, showCard } from "./video-show";
import {
  NO_TURNS,
  type Turns,
  heardList,
  spokenIn,
  through,
  turnNames,
  turnPic,
  turnRow,
  turnSaid,
  turnSeconds,
  turnShot,
} from "./video-turns";

type Flash = { error?: string | undefined; done?: string | undefined };

export const mmss = (s: number) =>
  `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const pic = (id: string) => `/clips/${id}.jpg`;

const LOOK_NAMES: Record<Look, { name: string; about: string }> = {
  pause: {
    name: "Clip paused, with you",
    about: "The clip stops. You talk above it, or beside it.",
  },
  full: { name: "Just you", about: "You fill the frame." },
  over: { name: "Other footage", about: "Your voice over other clips from the story." },
  show: { name: "A chart, words or a picture", about: "It fills the frame while you talk." },
};

const page = (title: string, path: string, body: string, mainClass = "adm-page") =>
  shell({
    title,
    description: title,
    path,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass,
    body,
  });

const SCRIPT = '<script defer src="/video-make.js"></script>';

/** "2 clips, 14 short turns, 3 lines for you". */
const counted = (clips: number, turns: number, mine: number, own: string) =>
  [
    clips || !turns ? some(clips, "clip") : "",
    turns ? some(turns, "short turn") : "",
    mine || !turns ? `${some(mine, own)} for you` : "",
  ]
    .filter(Boolean)
    .join(", ");

/** What a video stands at, in a few words. */
export function standing(r: CommentaryRow): string {
  const plan = planOf(r);
  const mine = youParts(plan);
  const got = new Set(stackTakes(r).map((t) => t.part));
  const said = mine.filter((p) => got.has(p.id)).length;
  const turns = turnParts(plan).length;
  const clips = plan.parts.length - mine.length - turns;
  if (!plan.parts.length) return "Nothing in it yet";
  const have = counted(clips, turns, mine.length, "part");
  if (r.status === "recording") return `${have}. An upload did not finish`;
  if (r.status === "recorded" || r.status === "rendering") return `${have}. Being made now`;
  return `${have}${mine.length ? `. ${said === mine.length ? "All recorded" : `${said} recorded`}` : ""}`;
}

const cents = (n: number) => `about ${n} cents`;
/** How far a job on this video has got, kept current by the site's script. */
function working(j: Job | null | undefined, id: string, note: string): string {
  if (!j) return "";
  const v = jobView(j);
  return `<section class="adm-card up vs-w" role="status"><h2 class="sec-h">${esc(j.label)}</h2><div class="jrow" data-job-for="${id}"><div class="jbar"><span style="width:${barShare(v)}%"></span></div><span class="job-n">${esc(j.stage ?? "Starting")}</span></div><p class="adm-k">${note}</p></section>`;
}

/** A clip's words around where a part stops, to answer. */
export function lastWords(c: ClipRow, to: number): string {
  const said = clipCues(c)
    .filter((q) => q.t0 < to - 0.1)
    .slice(-3)
    .map((q) => q.text.trim())
    .join(" ");
  return said.length > 150 ? `…${said.slice(-150).replace(/^\S*\s/, "")}` : said;
}

export interface Fact {
  text: string;
  source: string;
  url: string;
}

/** A small button with a drawing on it, or words. */
const act = (to: string, label: string) =>
  `<button type="submit" name="act" value="${to}">${label}</button>`;

/** What can be done to a part besides changing it. */
function moreOn(r: CommentaryRow, id: string, spoken = false): string {
  return `<details class="vs-m"><summary aria-label="More for this part" title="More"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></summary><form method="post" action="/op/admin/videos/${r.id}/part"><input type="hidden" name="part" value="${id}">${act("up", "Move up")}${act("down", "Move down")}${act("add-you", "Add a line after")}<a href="/admin/videos/${r.id}?after=${id}#more">Add what someone said after</a>${spoken ? act("card", "Date card before it") : ""}${act("remove", "Take it out")}</form></details>`;
}

/** What is on screen while he talks, as a small picture. */
function lookPic(look: Look, src: string, shown = ""): string {
  if (look === "show") return shown || '<span class="vs-me">Not chosen</span>';
  const img = src ? `<img src="${src}" alt="" loading="lazy">` : "<span></span>";
  if (look === "full") return '<span class="vs-me">You</span>';
  if (look === "over") return `${img}<span class="vs-cap">Your voice</span>`;
  return `<span class="vs-half">${img}<span class="vs-me">You</span></span>`;
}

const speaks = (say: string) => say.split(/\s+/).filter(Boolean).length / 2.5;

function clipRow(
  r: CommentaryRow,
  p: ClipPart,
  c: ClipRow | null,
  spoken?: Heard,
  /** Whose video this answers, when the clip is a stretch of it. */
  who = "",
  /** Lines of it put right by hand (answer.ts). */
  right: Record<string, string> = {},
): string {
  if (!c)
    return `<div class="vs-b"><p class="vs-n"><b>This clip is gone</b></p><div class="vs-do">${moreOn(r, p.id)}</div></div>`;
  const len = clipLength(c);
  const all = saidIn(c, spoken).map((s, i) => ({ ...s, text: right[i + 1] ?? s.text }));
  const at = playing(all, p.from, p.to);
  const said = at
    ? all
        .slice(at[0] - 1, at[1])
        .map((s) => s.text)
        .join(" ")
    : "";
  const lines = all
    .map((s, i) => {
      const own = stretchOf(all, i + 1, i + 1, len);
      const on = at && i + 1 >= at[0] && i + 1 <= at[1];
      return `<button type="button" data-s data-from="${own?.from ?? s.t0}" data-to="${own?.to ?? s.t1}" aria-pressed="${on ? "true" : "false"}">${esc(s.text)}</button>`;
    })
    .join(" ");
  return `<div class="vs-b"><p class="vs-n"><b>${who ? `${esc(who)}, at ${mmss(p.from)}` : esc(clipHeadline(c))}</b></p>
<blockquote class="vs-q" data-said>${esc(said)}</blockquote>${p.why ? `<p class="vs-y">${esc(p.why)}</p>` : ""}
<div class="vs-do"><details class="vs-c" data-cut><summary>Change what plays</summary><div class="vs-cut">${lines ? `<p class="adm-k" data-tip>Press the first sentence to play, then the last.</p><div class="vs-ss">${lines}</div>` : ""}<form method="post" action="/op/admin/videos/${r.id}/part" class="vs-sec" data-auto><input type="hidden" name="part" value="${p.id}"><input type="hidden" name="act" value="save"><label>Starts at <input class="st-input" name="from" type="number" step="0.01" min="0" max="${len}" value="${p.from}" inputmode="decimal"> s</label><label>Stops at <input class="st-input" name="to" type="number" step="0.01" min="0" max="${len}" value="${p.to}" inputmode="decimal"> s</label><noscript><button class="btn sm" type="submit">Save</button></noscript><span class="adm-k" data-saved role="status">of ${mmss(len)}</span></form></div></details>${moreOn(r, p.id)}</div></div>`;
}

function youRow(
  r: CommentaryRow,
  plan: StackPlan,
  p: YouPart,
  o: { heard: string; facts: Fact[]; checks: string[] },
): string {
  const take = stackTakes(r).find((t) => t.part === p.id);
  const rests = p.rests ?? [];
  const facts = rests.length
    ? `<details class="vs-c"><summary>${rests.length === 1 ? "The source" : `${rests.length} sources`}</summary><ul class="vm-facts">${rests
        .map(
          (f) =>
            `<li>“${esc(f.quote)}” <a href="${esc(f.url)}" class="ulink" rel="noopener" target="_blank">${esc(f.title)}</a>${f.unread ? '<span class="an-u">These words were not found on that page. Look before you use them.</span>' : ""}</li>`,
        )
        .join("")}</ul></details>`
    : o.facts.length
      ? `<details class="vs-c"><summary>Facts you can use</summary><ul class="vm-facts">${o.facts
          .map(
            (f) =>
              `<li>${esc(f.text)}${f.url ? ` <a href="${esc(f.url)}" class="ulink" rel="noopener" target="_blank">${esc(f.source)}</a>` : ""}</li>`,
          )
          .join("")}</ul></details>`
      : "";
  return `<div class="vs-b vs-you"><form method="post" action="/op/admin/videos/${r.id}/part" data-auto><input type="hidden" name="part" value="${p.id}"><input type="hidden" name="act" value="save">${markField(p)}<label class="vh" for="say-${p.id}">What you say here</label><textarea id="say-${p.id}" class="vs-say" name="say" data-grow rows="${Math.max(2, Math.ceil(p.say.length / 52))}" maxlength="1500" placeholder="Leave it empty and just talk, or have Claude write it.">${esc(p.say)}</textarea>
<div class="vs-l"><label class="vh" for="look-${p.id}">What people see while you talk</label><select id="look-${p.id}" name="look" data-look="/admin/videos/${r.id}/show?part=${p.id}"${p.show ? " data-has" : ""}>${(Object.keys(LOOK_NAMES) as Look[]).map((k) => `<option value="${k}"${p.look === k ? " selected" : ""}>${LOOK_NAMES[k].name}</option>`).join("")}</select>${p.look === "show" ? `<a class="btn sm" href="/admin/videos/${r.id}/show?part=${p.id}">${p.show ? "Change it" : "Choose it"}</a>` : ""}<span class="adm-k" data-saved role="status"></span><noscript><button class="btn sm" type="submit">Save</button></noscript></div></form>
${o.checks.map((x) => `<p class="vs-ck">${esc(x)}</p>`).join("")}${p.why ? `<p class="vs-y">${esc(p.why)}</p>` : ""}
<div class="vs-do"><a class="vs-rec${take ? " got" : ""}" href="/admin/videos/${r.id}/record?part=${p.id}"><i aria-hidden="true"></i>${take ? "Record again" : "Record"}</a><details class="vs-c"><summary>${p.say ? "Rewrite" : "Write it"}</summary><form method="post" action="/op/admin/videos/${r.id}/line" class="vs-rw" data-rewrite><input type="hidden" name="part" value="${p.id}"><label class="vh" for="rw-${p.id}">How should it change?</label><input id="rw-${p.id}" class="st-input" name="change" maxlength="600" placeholder="Shorter, or angrier, or leave this empty"><button type="submit" class="btn sm">${p.say ? "Rewrite this line" : "Write this line"}</button><span class="adm-k" data-note role="status">${cents(LINE_CENTS)}</span></form></details>${theirReply(p)}${facts}${take ? takePanel(r, plan, take, o.heard) : ""}${moreOn(r, p.id)}</div></div>`;
}

export function renderVideo(a: {
  r: CommentaryRow;
  clips: Map<string, ClipRow>;
  /** The part a clip is being added after. */
  after?: string | undefined;
  more: ClipRow[];
  q: string;
  /** Looked-up facts for each of his parts, and what he said there. */
  facts: Map<string, Fact[]>;
  heard: Map<string, string>;
  /** Every word of each clip with its time, where it has been listened to. */
  spoken?: Heard;
  /** The script being written, or the video being made. */
  job?: Job | null;
  /** Its short turns, and what people were heard saying in any recording. */
  turns?: Turns;
  hits?: FootageHit[];
  /** The Short made of it, if there is one. */
  short?: { id: string; status: string; plan: StackPlan } | null;
  /** The video this one answers, laid out, once it is ready. */
  theirs?: Theirs | null;
  /** When his computer last asked for work. */
  seen?: { ago: string; here: boolean } | null;
  /** Claude is connected through the private address. */
  claude?: boolean;
  flash: Flash;
}): string {
  const { r } = a;
  const plan = planOf(r);
  const note = plan.note;
  const mine = youParts(plan);
  const takes = stackTakes(r);
  const got = new Set(takes.map((t) => t.part));
  const here = `/admin/videos/${r.id}`;
  // A piece it was made from is a source for what he says, as a clip is.
  const spoken = turnParts(plan);
  const tn = a.turns ?? NO_TURNS;
  const heard = `${heardIn(a.clips.values())} ${sourceText(plan)} ${spokenIn(spoken)}`;
  const checks = new Map(mine.map((p) => [p.id, checksOn(p, heard)]));
  const on = plan.on;
  const waiting = !!on && on.state !== "ready";
  const lasts = (p: StackPart) => {
    if (p.kind === "clip") return p.to - p.from;
    if (p.kind === "turn") return turnSeconds(p.shot);
    const t = takes.find((x) => x.part === p.id);
    return t ? t.to - t.from : speaks(p.say);
  };
  const seconds = plan.parts.reduce((n, p) => n + lasts(p), 0);
  const busy = r.status === "recorded" || r.status === "rendering";
  const writing = a.job?.kind === "script";
  const only = !!spoken.length && spoken.length === plan.parts.length;
  // Begun to follow a question, with nothing found for it yet.
  const voices = !!spoken.length || !!plan.mt;

  let at = 0;
  const rows = plan.parts
    .map((p, i) => {
      const start = at;
      const len = lasts(p);
      at += len;
      const shot =
        p.kind === "clip"
          ? `<img src="${pic(p.clip)}" alt="" loading="lazy">`
          : p.kind === "turn"
            ? turnShot(r.id, p, tn)
            : lookPic(
                p.look,
                p.look === "over" && p.shots?.[0]
                  ? pic(p.shots[0].clip)
                  : beforePic(r.id, plan, p.id, tn),
                p.show ? showCard(p.show, picSrc(r, p)) : "",
              );
      return `<li class="vs-r" id="p-${p.id}" data-row="${i}"><span class="vs-t">${mmss(start)}</span><button type="button" class="vs-p" data-play="${i}" aria-label="Play from here">${shot}<span class="vs-len" data-len>${mmss(len)}</span></button>${
        p.kind === "clip"
          ? clipRow(
              r,
              p,
              a.clips.get(p.clip) ?? null,
              a.spoken,
              on && p.clip === on.clip ? on.who : "",
              on && p.clip === on.clip ? on.words : undefined,
            )
          : p.kind === "turn"
            ? turnRow({
                video: r.id,
                p,
                ask: plan.mt?.ask ?? "",
                t: tn,
                more: moreOn(r, p.id, p.shot.kind === "said"),
              })
            : youRow(r, plan, p, {
                heard: a.heard.get(p.id) ?? "",
                facts: a.facts.get(p.id) ?? [],
                checks: [
                  ...(checks.get(p.id) ?? []),
                  // Told him beside the line, and not one of the things left to do.
                  ...(p.mark || p.last ? overreach(p.say) : []),
                ],
              })
      }</li>`;
    })
    .join("");

  const empty = mine.filter((p) => !p.say && !got.has(p.id));
  const flagged = [
    ...mine.filter((p) => checks.get(p.id)?.length),
    ...spoken.filter((p) => tn.notes.get(p.id)?.length),
  ];
  const left = mine.filter((p) => !got.has(p.id));
  const post = (to: string, label: string, primary: boolean, off = false, hidden = "") =>
    `<form method="post" action="/op${here}/${to}">${hidden}<button type="submit" class="btn${primary ? " primary" : ""}"${off ? " disabled" : ""}>${label}</button></form>`;
  const wrote = !!plan.parts.length && !!mine.length && !empty.length;
  const lines = (n: number) => some(n, "line");
  const recorded = !!mine.length && !left.length;
  const clipCount = plan.parts.length - mine.length - spoken.length;
  const people = new Set(spoken.flatMap((p) => p.shot.who.map((w) => w.name.toLowerCase())));
  const step = (done: boolean, name: string, about: string, doIt: string) =>
    `<li class="${done ? "done" : ""}"><span class="vs-dot" aria-hidden="true"></span><div><b>${name}${done ? '<span class="vh"> (done)</span>' : ""}</b>${about ? `<span>${about}</span>` : ""}${doIt}</div></li>`;
  const undrawn = spoken.filter((p) => !tn.film.has(p.id)).length;
  const steps = `<section class="vs-card vs-do1"><h2>What's left</h2><ol class="vs-steps">${
    only || (voices && !plan.parts.length)
      ? step(
          only,
          "Find people saying it",
          only
            ? `${some(spoken.length, "short turn")}, ${some(people.size, "person", "people")}`
            : "Search every recording for the words, and add the best.",
          only ? "" : '<a class="btn primary" href="#more">Search</a>',
        )
      : step(
          wrote,
          on ? "Answer their lines" : "Write the script",
          wrote
            ? counted(clipCount, spoken.length, mine.length, "line")
            : on
              ? empty.length
                ? `${lines(empty.length)} with nothing written. Write what you say, or leave it and just talk.`
                : "Pick the lines yourself, or have it checked."
              : empty.length
                ? `${lines(empty.length)} still empty. Claude is able to pick what plays and write them all, ${cents(WRITE_CENTS)}.`
                : "",
          wrote
            ? ""
            : on
              ? `<a class="btn${mine.length ? "" : " primary"}" href="#said">What they said</a>`
              : post("write", "Write it for me", true, writing),
        )
  }${flagged.length ? step(false, `Look at ${some(flagged.length, "part")}`, flagged[0]?.kind === "turn" ? "A turn may be too long, said twice, or missing its name." : "Something in it has no source here.", `<a class="btn" href="#p-${flagged[0]?.id}">Show me</a>`) : ""}${
    only || (!plan.parts.length && voices)
      ? ""
      : step(
          recorded,
          "Record your lines",
          mine.length
            ? `${got.size ? mine.length - left.length : 0} of ${mine.length} recorded`
            : "",
          recorded || !mine.length
            ? ""
            : `<a class="btn${wrote ? " primary" : ""}" href="${here}/record">Record</a>`,
        )
  }${
    only
      ? step(
          !!tn.sound,
          "Hear the sound",
          tn.sound
            ? `The sound as it was last made. <audio controls preload="none" src="${tn.sound}?v=${Date.now()}" aria-label="The sound of this video"></audio>`
            : "Every voice cut on its words, with the music. A minute or two, before any picture is drawn.",
          post(
            "sound",
            tn.sound ? "Make it again" : "Make the sound",
            false,
            a.job?.kind === "sound",
          ),
        )
      : ""
  }${step(
    !!r.out_id && !busy,
    "Make the video",
    busy
      ? "Being made now"
      : undrawn
        ? `Wide and tall. ${some(undrawn, "turn")} to draw, which takes longest the first time.`
        : "Wide and tall, with captions",
    post(
      "make",
      busy ? "Being made" : r.out_id ? "Make it again" : "Make the video",
      (recorded || only) && !r.out_id,
      busy || writing || !plan.parts.length,
    ),
  )}</ol></section>`;
  const change =
    plan.parts.length && !on && !only
      ? `<section class="vs-card"><h2><label for="vs-ch">Change the script</label></h2><form method="post" action="/op${here}/write"><textarea id="vs-ch" class="st-text" name="change" rows="3" maxlength="1200" required placeholder="Shorter. Start with Macklem. Go harder on the cash advice."></textarea><div class="vs-cf"><button type="submit" class="btn"${writing ? " disabled" : ""}>Change it</button><span class="adm-k">${cents(WRITE_CENTS)}</span></div></form></section>`
      : "";
  const needs = note?.needs.length
    ? `<section class="vs-card"><h2>Would make it stronger</h2><ul class="vs-needs">${note.needs.map((n) => `<li>${esc(n.fact)}</li>`).join("")}</ul><form method="post" action="/op${here}/write"><input type="hidden" name="web" value="1"><div class="vs-cf"><button type="submit" class="btn"${writing ? " disabled" : ""}>Look these up and use them</button><span class="adm-k">${cents(WRITE_CENTS)}</span></div></form></section>`
    : "";
  const hits = a.hits ?? [];
  const cutClips = a.more.length
    ? `<ul>${a.more
        .map(
          (c) =>
            `<li><img src="${pic(c.id)}" alt="" loading="lazy"><div><b>${esc(clipHeadline(c))}</b><span>${mmss(clipLength(c))}</span><form method="post" action="/op/admin/videos/${r.id}/part"><input type="hidden" name="part" value="${esc(a.after ?? "")}"><input type="hidden" name="clip" value="${c.id}"><button type="submit" name="act" value="add-clip" class="btn sm">Add</button></form></div></li>`,
        )
        .join("")}</ul>`
    : "";
  // A video of many voices is made of turns first; any other, of clips.
  const found = [
    hits.length
      ? `<h3>Short turns, from any recording</h3>${heardList({ video: r.id, hits, after: a.after ?? "", over: plan.parts.find((p) => p.id === a.after)?.kind === "turn", q: a.q })}`
      : "",
    cutClips ? `${a.q ? "<h3>Clips already cut</h3>" : ""}${cutClips}` : "",
  ];
  if (!voices) found.reverse();
  const more = `<section class="vm-more" id="more" aria-label="Add what someone said"><h2>${a.after ? "Add what someone said here" : "Add what someone said"}</h2><form method="get" action="${here}#more" class="vm-find">${a.after ? `<input type="hidden" name="after" value="${esc(a.after)}">` : ""}<label class="vh" for="vm-q">Words that were said</label><input id="vm-q" class="st-input" type="search" name="q" value="${esc(a.q)}" placeholder="${voices ? "350 jobs" : "Find by what was said"}"><button type="submit" class="btn">Find</button></form>${
    found.join("") ||
    `<p class="adm-k">${a.q ? "Nobody was heard saying those words. Try fewer of them." : plan.story && !voices ? "Every clip of this story is in it. Search for anything else that was said." : "Type a few words. It looks through your clips and every recording the site has heard."}</p>`
  }</section>`;

  const paste =
    plan.parts.length || on || voices
      ? ""
      : `<section class="adm-card up"><h2 class="sec-h"><label for="vs-paste">Paste a script</label></h2><form method="post" action="/op${here}/script"><textarea id="vs-paste" class="st-text" name="script" rows="6" maxlength="20000" required placeholder="It is cut into lines you can record one at a time."></textarea><div class="vs-cf"><button type="submit" class="btn">Make it into lines</button></div></form><form method="post" action="/op${here}/part"><button type="submit" name="act" value="add-you" class="btn ghost">Or start with one empty line</button></form></section>`;
  const failedVideo = `<div class="st-empty bad"><p>${esc(r.error ?? "It could not be made.")}</p>${post("make", "Try making it again", true)}</div>`;
  const result =
    busy && a.job?.kind === "montage"
      ? working(
          a.job,
          r.id,
          "The first time takes longest. After that only the turns you change are drawn again. You can leave this page.",
        )
      : r.status === "failed"
        ? `<section class="adm-card up vm-res" id="video"><h2 class="sec-h">The video</h2>${failedVideo}</section>`
        : r.out_id || busy
          ? `<section class="adm-card up vm-res" id="video"><h2 class="sec-h">The video</h2>${studioResult({ status: r.status === "draft" || r.status === "recording" ? "done" : r.status, error: r.error, token: r.token, outId: r.out_id, cid: r.id, noun: "video", tall: true })}</section>`
          : "";
  const head = `<header class="vm-h"><div class="vm-ht"><p class="up-back"><a href="/admin/studio">Studio</a></p>
<form method="post" action="/op/admin/videos/${r.id}/title" class="vm-title" data-auto><label class="vh" for="vm-t">Title</label><input id="vm-t" name="title" value="${esc(plan.title)}" maxlength="120"><noscript><button class="btn sm" type="submit">Save</button></noscript></form>
${note?.point ? `<p class="vs-pt">${esc(note.point)}</p>` : ""}<p class="adm-k">${plan.parts.length ? `About ${mmss(seconds)}. ${counted(clipCount, spoken.length, mine.length, "line")}.` : "Nothing in it yet."}</p></div>
<div class="vm-ha">${plan.was?.length ? `<form method="post" action="/op/admin/videos/${r.id}/undo"><button type="submit" class="btn ghost">Undo</button></form>` : ""}${plan.parts.length ? '<button type="button" class="btn vs-see" data-see hidden>Watch it so far</button>' : ""}</div></header>`;
  // Over three minutes and made of turns, it has a Short of its own
  // (short-version.ts); that one says what it is of.
  const sum = (p: StackPlan) => turnParts(p).reduce((n, t) => n + turnSeconds(t.shot), 0);
  const shorter = plan.short_of
    ? `<section class="vs-card"><h2>The Short version</h2><p class="adm-k">Of a longer video. Under three minutes it is a YouTube Short, and goes up after the longer one on the same channel.</p><a class="btn" href="/admin/videos/${esc(plan.short_of)}">Open the longer one</a></section>`
    : only && seconds > SHORT_LIMIT_S
      ? `<section class="vs-card"><h2>The Short version</h2>${
          a.short
            ? `<p class="adm-k">${mmss(sum(a.short.plan))}, ${turnParts(a.short.plan).length} of its ${some(spoken.length, "turn")}${a.short.status === "done" ? "" : a.short.status === "failed" ? ". It could not be made" : ". Being made"}. Open it to change which turns are in it.</p><div class="vs-cf"><a class="btn" href="/admin/videos/${a.short.id}">Open it</a>${post("short", "Pick the turns again", false, busy)}</div>`
            : `<p class="adm-k">About ${mmss(SHORT_VERSION_S)}, for YouTube Shorts: how it opens, the moment it builds to, how it ends, and as many people as fit.</p>${post("short", "Make the Short version", false, busy)}`
        }</section>`
      : "";
  const failed =
    note?.error && !writing
      ? `<section class="adm-card up vs-w"><h2 class="sec-h">${on ? "It was not checked" : "The script was not written"}</h2><p>${esc(note.error)}</p>${post("write", "Try again", true)}</section>`
      : "";
  // Nothing to press while the first script is being written.
  const blank = writing && !plan.parts.length;
  if (waiting && on)
    return page(
      plan.title,
      here,
      adminFrame(
        "studio",
        `${head}${studioFlash(a.flash)}${getting(r, on, a.job, a.seen ?? null)}${gone(r)}${SCRIPT}`,
      ),
    );
  const first = plan.parts.find((p) => p.kind !== "you");
  const poster =
    first?.kind === "clip" ? pic(first.clip) : first ? turnPic(r.id, first.id, tn) : "";
  const see = JSON.stringify(seen(r, plan, a.clips, tn)).replace(/</g, "\\u003c");
  const body = `${head}${studioFlash(a.flash)}${writing ? working(a.job, r.id, on ? "Three or four minutes. You can leave this page and come back." : "About two minutes. You can leave this page and come back.") : ""}${failed}${result}${on && a.theirs ? `${transcript(r, plan, a.theirs, { busy: writing, claude: !!a.claude, recorded: got.size })}${markNames()}` : ""}<div class="vs"><section class="vs-main" aria-label="The script, in order">${rows ? `<ol class="vs-list">${rows}</ol>` : voices ? "" : `<p class="adm-k">${writing ? "The script appears here when it is written." : "Add a clip below, paste a script, or have Claude write it."}</p>`}${writing ? "" : paste}</section><aside class="vs-side">${plan.parts.length ? player(see, poster) : ""}${blank ? "" : steps}${shorter}${spoken.length ? through(r.id, plan) : ""}${change}${needs}</aside></div>${blank ? "" : more}${gone(r)}${SCRIPT}`;
  return page(plan.title, here, adminFrame("studio", body));
}

const gone = (r: CommentaryRow) =>
  `<details class="vm-del"><summary>Delete this video</summary><p class="adm-k">Its order, your lines and your recordings go for good. The clips themselves stay.${planOf(r).of ? " The older video it was opened from comes back to your list, as it was." : ""}</p><form method="post" action="/op/admin/videos/${r.id}/delete"><button type="submit" class="btn">Delete it for good</button></form></details>`;

/** What was on screen before a part of his: a clip or a short turn. */
export function lastBefore(plan: StackPlan, id: string): ClipPart | TurnPart | null {
  const at = plan.parts.findIndex((p) => p.id === id);
  return (
    plan.parts
      .slice(0, Math.max(0, at))
      .filter((p): p is ClipPart | TurnPart => p.kind !== "you")
      .pop() ?? null
  );
}
function beforePic(video: string, plan: StackPlan, id: string, t: Turns): string {
  const p = lastBefore(plan, id);
  return p?.kind === "clip" ? pic(p.clip) : p ? turnPic(video, p.id, t) : "";
}

/** The clip a part of his answers: the last one before it. */
export function clipBefore(plan: StackPlan, id: string): ClipPart | null {
  const at = plan.parts.findIndex((p) => p.id === id);
  return (
    plan.parts
      .slice(0, Math.max(0, at))
      .filter((p): p is ClipPart => p.kind === "clip")
      .pop() ?? null
  );
}

const recSrc = (r: CommentaryRow, plan: StackPlan, n: number) =>
  `/clips/rec/${r.token}/rec/${n}.${/webm/.test(plan.recs[n]?.mime ?? "") ? "webm" : "mp4"}`;

/** What he recorded for a part: played, read as heard, its ends moved. */
function takePanel(r: CommentaryRow, plan: StackPlan, t: StackTake, heard: string): string {
  const src = recSrc(r, plan, t.rec);
  const sound = /^audio\//.test(plan.recs[t.rec]?.mime ?? "");
  return `<details class="vs-c vm-take"><summary>What you recorded, ${mmss(t.to - t.from)}</summary><div data-trim>${sound ? `<audio controls preload="metadata" src="${src}#t=${t.from}" data-player></audio>` : `<video class="st-video" controls playsinline preload="metadata" src="${src}#t=${t.from}" data-player></video>`}
${heard ? `<blockquote>${esc(heard)}</blockquote>` : ""}
<form method="post" action="/op/admin/videos/${r.id}/take" class="vm-trim" data-auto><input type="hidden" name="part" value="${t.part}">
<div><label for="tf-${t.part}">Starts at</label><span><input id="tf-${t.part}" class="st-input" name="from" type="number" step="0.1" min="0" value="${t.from.toFixed(1)}" inputmode="decimal"> s</span><button type="button" class="btn sm" data-set="from" hidden>Start here</button></div>
<div><label for="tt-${t.part}">Stops at</label><span><input id="tt-${t.part}" class="st-input" name="to" type="number" step="0.1" min="0" value="${t.to.toFixed(1)}" inputmode="decimal"> s</span><button type="button" class="btn sm" data-set="to" hidden>Stop here</button></div>
<noscript><button class="btn" type="submit">Save</button></noscript></form>
<p class="adm-k" data-saved role="status">Wrong start or end? Play it and press Start here or Stop here, then make the video again.</p>
<button type="button" class="btn sm" data-playcut hidden>Play this part</button></div></details>`;
}

/** The video as it stands, for the page to play through. */
function seen(r: CommentaryRow, plan: StackPlan, clips: Map<string, ClipRow>, turns: Turns) {
  const takes = stackTakes(r);
  return plan.parts.map((p) => {
    const show = p.kind === "you" && p.look === "show" ? p.show : undefined;
    if (p.kind === "clip") {
      const c = clips.get(p.clip);
      return {
        id: p.id,
        kind: "clip",
        src: `/clips/${p.clip}.mp4`,
        from: p.from,
        to: p.to,
        name: c ? clipHeadline(c) : "",
      };
    }
    if (p.kind === "turn") {
      const film = turns.film.get(p.id);
      const len = turnSeconds(p.shot);
      const name = turnNames(p.shot);
      // Until it is drawn, its words stand in for it.
      return film
        ? { id: p.id, kind: "clip", src: film, from: 0, to: len, name }
        : { id: p.id, kind: "you", say: turnSaid(p.shot), full: true, name, wait: len };
    }
    const t = takes.find((x) => x.part === p.id);
    const sound = !!t && /^audio\//.test(plan.recs[t.rec]?.mime ?? "");
    return {
      id: p.id,
      kind: "you",
      say: p.say,
      full: (p.look === "full" && !sound) || !!show,
      sound,
      ...(show ? { card: showCard(show, picSrc(r, p)) } : {}),
      ...(t ? { src: recSrc(r, plan, t.rec), from: t.from, to: t.to } : {}),
    };
  });
}

const player = (data: string, poster: string) => {
  return `<div class="vp" data-player-all="${esc(data)}" aria-label="The video so far"><div class="vm-screen"><div class="vm-top"><video data-me playsinline preload="none"></video><p data-card></p><div data-show hidden></div></div><div class="vm-bot"><video data-clip playsinline preload="none"${poster ? ` poster="${poster}"` : ""}></video></div></div><p class="vp-k" data-where>Press play to see it so far.</p><p class="vp-say" data-line hidden></p><div class="vp-b"><button type="button" class="btn sm" data-prev>Back</button><button type="button" class="btn primary sm" data-hold>Play</button><button type="button" class="btn sm" data-skip>Next</button><button type="button" class="btn sm" data-big>Full screen</button></div><label class="vp-a"><input type="checkbox" data-aloud> Read my lines aloud until I record them</label></div>`;
};

/** The page in his hand while he records: everything he says, in order. */
export function renderRecord(a: {
  r: CommentaryRow;
  clips: Map<string, ClipRow>;
  turns?: Turns;
  /** One part said again, alone. */
  part?: string | undefined;
}): string {
  const plan = planOf(a.r);
  const got = new Set(stackTakes(a.r).map((t) => t.part));
  const all = youParts(plan);
  const one = all.find((p) => p.id === a.part);
  const mine = one ? [one] : all;
  const here = `/admin/videos/${a.r.id}`;
  const lines = mine.map((p) => {
    const before = lastBefore(plan, p.id);
    const c = before?.kind === "clip" ? a.clips.get(before.clip) : null;
    return {
      n: all.indexOf(p) + 1,
      say: p.say,
      after:
        before?.kind === "turn"
          ? turnSaid(before.shot).slice(-150)
          : before && c
            ? lastWords(c, before.to)
            : "",
      pic: beforePic(a.r.id, plan, p.id, a.turns ?? NO_TURNS),
      has: !!before,
      done: got.has(p.id),
    };
  });
  const data = JSON.stringify({
    cid: a.r.id,
    part: PART_BYTES,
    filePart: FILE_PART_BYTES,
    lines: lines.map((l) => ({ n: l.n, say: l.say, after: l.after })),
  }).replace(/</g, "\\u003c");
  const way = (id: string, name: string, about: string) =>
    `<button type="button" class="rc-way" data-way="${id}" aria-pressed="false"><b>${name}</b><span>${about}</span></button>`;
  const body = `<div class="rd vm-rd" data-video="${esc(data)}">
<p class="rd-h"><a href="${here}">${esc(plan.title)}</a></p>
<h1 class="vm-rh">${one ? `Part ${lines[0]?.n ?? 1}, again` : `${some(mine.length, "part")} to record`}</h1>
<div class="rc-ways">${way("file", "Your own camera", "Record it all in one video, then upload it here.")}${way("camera", "This phone", "The words are on the screen while it films you.")}${way("voice", "Voice only", "Footage plays under your voice.")}${one || !plan.parts.some((p) => p.kind === "clip") ? "" : `<a class="rc-way" href="${here}/watch"><b>Watch and pause</b><span>This phone films you as the clips play. Stop them whenever you want to talk.</span></a>`}</div>
<div data-pane="file"><ol class="vm-steps"><li>Start your camera and keep this page in your hand. 1080p is plenty, and uploads much faster than 4K.</li><li>Say each part below, in order. Leave a second or two between them. It doesn't have to be word for word.</li><li>Made a mistake? Say that part again. The last time counts.</li><li>Stop your camera and upload the video here. It is cut into its parts and put between the clips.</li></ol></div>
<div class="vm-live" data-live hidden><video class="pk-cam" data-cam playsinline muted autoplay hidden></video><div class="vm-now"><p class="vm-k" data-k></p><p class="vm-say-now" data-say></p></div><div class="rc-bar"><span class="rc-state" data-state></span><span data-up></span></div><div class="vm-btns"><button type="button" class="btn primary big" data-next>Next part</button><button type="button" class="btn" data-stop>Finish</button></div></div>
<div class="vm-go"><div data-for="file"><label class="btn primary big">Upload your recording<input type="file" accept="video/*,audio/*" data-file class="vh"></label></div><div data-for="camera" hidden><button type="button" class="btn primary big" data-start="camera">Start filming</button></div><div data-for="voice" hidden><button type="button" class="btn primary big" data-start="voice">Start recording your voice</button></div>
<div data-prog hidden><progress max="100" value="0" data-bar></progress></div><p class="rc-msg" data-msg role="status"></p></div>
<ol class="rd-lines vm-lines">${lines
    .map(
      (l) =>
        `<li value="${l.n}">${l.has ? `<div class="vm-after">${l.pic ? `<img src="${l.pic}" alt="" loading="lazy">` : "<i></i>"}<span>${esc(l.after || "After this clip")}</span></div>` : ""}<p>${l.say ? esc(l.say) : "Just talk."}</p>${l.done ? '<span class="vm-s ok">Recorded already</span>' : ""}</li>`,
    )
    .join("")}</ol>
</div><noscript><p>Recording and uploading need JavaScript.</p></noscript>${SCRIPT}`;
  return page("Record your parts", `${here}/record`, body, "rd-page");
}

/** Recorded as he watches: the clips play, he stops them to talk, and his
 *  camera runs the whole time. */
export function renderWatch(a: {
  r: CommentaryRow;
  clips: Map<string, ClipRow>;
  turns?: Turns;
}): string {
  const plan = planOf(a.r);
  const here = `/admin/videos/${a.r.id}`;
  const data = JSON.stringify({
    cid: a.r.id,
    part: PART_BYTES,
    // A turn plays once it is drawn; until then it is passed over here.
    seq: plan.parts.flatMap((p): Array<Record<string, unknown>> => {
      if (p.kind === "you") return [{ id: p.id, kind: "you", say: p.say }];
      if (p.kind === "clip")
        return [{ id: p.id, kind: "clip", src: `/clips/${p.clip}.mp4`, from: p.from, to: p.to }];
      const src = a.turns?.film.get(p.id);
      return src ? [{ id: p.id, kind: "clip", src, from: 0, to: turnSeconds(p.shot) }] : [];
    }),
  }).replace(/</g, "\\u003c");
  const clips = plan.parts.filter((p) => p.kind !== "you").length;
  const body = `<div class="rd vm-rd" data-watch="${esc(data)}">
<p class="rd-h"><a href="${here}/record">${esc(plan.title)}</a></p>
<h1 class="vm-rh">Watch and pause</h1>
<ol class="vm-steps"><li>Your camera films you while the ${clips === 1 ? "clip plays" : `${clips} clips play`}.</li><li>Tap Pause and talk whenever you have something to say. Tap again to carry on.</li><li>Where you planned to talk, the clip stops by itself and shows your notes.</li><li>Use headphones if you can, so the clip's sound stays out of your recording.</li></ol>
<div class="vm-go"><button type="button" class="btn primary big" data-begin>Start</button><p class="rc-msg" data-msg role="status"></p></div>
<div class="vm-live vm-w" data-live hidden><div class="vm-wh"><b data-head></b><span class="rc-state on">Recording</span></div><div class="vm-wc"><video data-cam playsinline muted autoplay></video><p data-notes hidden></p></div><video class="vm-wv" data-clip playsinline preload="auto"></video><div class="vm-wp" aria-hidden="true"><span data-fill></span></div><div class="vm-btns"><button type="button" class="btn primary vm-tap" data-tap>Pause and talk</button><button type="button" class="btn" data-stop>Finish</button></div><p class="vm-k" data-up></p></div>
</div><noscript><p>Recording needs JavaScript.</p></noscript>${SCRIPT}`;
  return page("Watch and pause", `${here}/watch`, body, "rd-page");
}
