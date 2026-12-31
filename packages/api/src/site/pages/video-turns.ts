// Short turns on the editor's page (2026-12-28; clips/turns.ts, video-make.ts):
// one row a turn, with who is talking and the words on screen to change where
// they stand; what runs through all of them; and what a search of every
// recording found, to add.

import type { FootageHit } from "../../clips/library";
import {
  MUSIC,
  type Music,
  type Shot,
  dateOf,
  framesOf,
  outletOf,
  saidBy,
} from "../../clips/montage-make";
import type { StackPlan, TurnPart } from "../../clips/stack";
import { PLAIN } from "../../clips/turns";
import { esc } from "../layout";

const MUSIC_NAMES: Record<Music, string> = {
  steady: "Steady pulse",
  urgent: "Faster, more urgent",
  calm: "Slow and calm",
  dark: "Dark, builds to one moment",
  none: "No music",
};

/** What is known of a video's turns: what is drawn, what has a picture, and
 *  the recording behind each. */
export interface Turns {
  film: Map<string, string>;
  pics: Set<string>;
  known: Map<string, { source: string; title: string; day: string }>;
  /** Its sound by itself, once made. */
  sound?: string;
  notes: Map<string, string[]>;
}
export const NO_TURNS: Turns = {
  film: new Map(),
  pics: new Set(),
  known: new Map(),
  notes: new Map(),
};

export const turnPic = (video: string, id: string, t: Turns): string =>
  t.pics.has(id) ? `/admin/videos/${video}/turn/${id}.jpg` : "";
export const turnSeconds = (s: Shot): number => framesOf(s) / 30;
export const turnNames = (s: Shot): string =>
  s.kind === "card" ? (s.card?.big ?? "") : s.who.map((w) => w.name).join(", then ");
export const turnSaid = (s: Shot): string =>
  s.kind === "card" ? (s.card?.small ?? "") : s.caps.map((c) => c.text).join(" ");

/** The small picture of a turn, on the row and in the player's place. */
export const turnShot = (video: string, p: TurnPart, t: Turns): string => {
  const pic = turnPic(video, p.id, t);
  if (pic) return `<img src="${pic}" alt="" loading="lazy">`;
  return `<span class="vs-no">${esc(p.shot.kind === "card" ? p.shot.card?.big || "Date card" : turnNames(p.shot) || "Someone")}</span>`;
};

export function turnRow(a: {
  video: string;
  p: TurnPart;
  ask: string;
  t: Turns;
  more: string;
}): string {
  const s = a.p.shot;
  const id = (k: string) => `${k}-${s.id}`;
  const field = (k: string, label: string, value: string, more = "") =>
    `<div><label for="${id(k)}">${label}</label><input id="${id(k)}" name="${k}" class="st-input" value="${esc(value)}"${more}></div>`;
  const whos = s.who.length ? s.who : [{ t: 0, name: "", role: "" }];
  const fig = s.figure?.[0];
  const cx = Math.round((s.frame?.cx ?? 0.5) * 100);
  const k = a.t.known.get(s.src);
  const main =
    s.kind === "card"
      ? `<div class="mt-two">${field("big", "Date or title", s.card?.big ?? "", ' maxlength="60"')}${field("small", "What happened", s.card?.small ?? "", ' maxlength="200"')}</div>`
      : `<div class="mt-two">${whos.map((w, n) => field(`name${n}`, n ? "Then" : "Who", w.name, ' maxlength="80"') + field(`role${n}`, "Who they are, and the source", w.role, ' maxlength="120"')).join("")}</div>
<label class="mt-l" for="${id("words")}">On screen, one line at a time</label><textarea id="${id("words")}" name="words" class="vs-say" data-grow rows="${Math.max(1, s.caps.length)}">${esc(s.caps.map((c) => c.text).join("\n"))}</textarea>`;
  const when = s.kind === "card" ? "" : dateOf(s);
  const outlet = k ? outletOf(k.source) : "";
  const overs = s.over?.length
    ? `<ul class="mt-over">${s.over
        .map((o, n) => {
          const from = a.t.known.get(o.src);
          return `<li><span>Picture from ${esc(from ? `${outletOf(from.source)}: ${from.title}` : "another recording")}, ${o.s.toFixed(1)} seconds</span><form method="post" action="/op/admin/videos/${a.video}/part"><input type="hidden" name="part" value="${s.id}"><input type="hidden" name="off" value="${n}"><button name="act" value="over" class="btn sm">Take off</button></form></li>`;
        })
        .join("")}</ul>`
    : "";
  return `<div class="vs-b vs-turn"><p class="vs-n"><b data-names>${esc(turnNames(s) || "No name yet")}</b>${when || outlet ? `<span>${esc([outlet, when].filter(Boolean).join(", "))}</span>` : ""}</p>
<blockquote class="vs-q" data-said>${esc(turnSaid(s))}</blockquote>${fig ? `<p class="mt-fig">${esc(a.ask)} <b>${esc(fig.value)}</b> ${esc(fig.label)}</p>` : ""}${overs}${(a.t.notes.get(s.id) ?? []).map((x) => `<p class="vs-ck">${esc(x)}</p>`).join("")}
<div class="vs-do"><details class="vs-c"><summary>Change</summary><form method="post" action="/op/admin/videos/${a.video}/part" data-auto class="mt-f"><input type="hidden" name="part" value="${s.id}"><input type="hidden" name="act" value="save">${main}
<div class="mt-two">
${field("from", "Starts at, seconds", s.from.toFixed(2), ' type="number" step="0.05" min="0" inputmode="decimal"')}${field("to", "Ends at, seconds", s.to.toFixed(2), ' type="number" step="0.05" min="0" inputmode="decimal"')}
${s.kind === "card" ? "" : field("when", "Date on screen", dateOf(s), ' maxlength="40"')}
${a.ask ? field("value", "The answer changes to", fig?.value ?? "", ' maxlength="24" placeholder="2,000"') + field("label", "Said under it", fig?.label ?? "", ' maxlength="80" placeholder="at least. Roshel’s plan"') : ""}
<div><label for="${id("shape")}">On a tall screen</label><select id="${id("shape")}" name="shape" class="st-input"><option value="one"${s.frame?.whole ? "" : " selected"}>One person, close</option><option value="whole"${s.frame?.whole ? " selected" : ""}>The whole picture</option></select></div>
<div><label for="${id("cx")}">Where they stand, left to right</label><input id="${id("cx")}" type="range" name="cx" min="0" max="100" value="${cx}"></div>
<div class="mt-ck"><input type="hidden" name="has_join" value="1"><label><input type="checkbox" name="join" value="1"${s.join ? " checked" : ""}> Carries on from the turn before</label></div>
<div class="mt-ck"><input type="hidden" name="has_peak" value="1"><label><input type="checkbox" name="peak" value="1"${s.peak ? " checked" : ""}> The moment it all builds to</label></div>
${s.kind === "card" ? `<div class="mt-ck"><input type="hidden" name="has_black" value="1"><label><input type="checkbox" name="black" value="1"${s.card?.black ? " checked" : ""}> On black, with no footage</label></div>` : ""}
</div>${k ? `<p class="adm-k mt-src">${esc(`${outlet}: ${k.title}`)}</p>` : ""}<p class="adm-k" data-saved role="status"></p><noscript><button class="btn sm">Save</button></noscript></form></details>${a.more}</div></div>`;
}

/** The question, the dates and the music, for a video with turns in it. */
export function through(video: string, plan: StackPlan): string {
  const mt = plan.mt ?? PLAIN;
  return `<section class="vs-card"><h2>Through all the turns</h2><form method="post" action="/op/admin/videos/${video}/voices" data-auto class="mt-set">
<div><label for="mt-q">The question in the corner</label><input id="mt-q" name="ask" class="st-input" maxlength="60" value="${esc(mt.ask)}" placeholder="How many jobs?"></div>
<div><label for="mt-m">Music</label><select id="mt-m" name="music" class="st-input">${MUSIC.map((m) => `<option value="${m}"${mt.music === m ? " selected" : ""}>${MUSIC_NAMES[m]}</option>`).join("")}</select></div>
<div class="mt-ck"><input type="hidden" name="has_line" value="1"><label><input type="checkbox" name="line" value="1"${mt.line ? " checked" : ""}> A line that moves through the dates</label></div>
<div class="mt-ck"><input type="hidden" name="has_film" value="1"><label><input type="checkbox" name="film" value="1"${mt.film ? " checked" : ""}> Film look: wide bars, film colour, each voice heard before it is seen</label></div>
<div><label for="mt-z">Count down to</label><input id="mt-z" name="zero_day" type="date" class="st-input" value="${esc(mt.zero?.day ?? "")}"></div>
<div><label for="mt-w">What happened that day</label><input id="mt-w" name="zero_what" class="st-input" maxlength="24" value="${esc(mt.zero?.what ?? "")}" placeholder="the strike"></div>
<div><label for="mt-s">Story</label><input id="mt-s" name="story" class="st-input" maxlength="80" value="${esc(plan.story)}"></div>
<div><label for="mt-d">What it shows, in a sentence</label><textarea id="mt-d" name="dek" class="st-text" rows="3" maxlength="400">${esc(mt.dek ?? "")}</textarea></div>
<p class="adm-k" data-saved role="status"></p></form></section>`;
}

/** What people were heard saying, in any recording, to add as turns. */
export function heardList(a: {
  video: string;
  hits: FootageHit[];
  after: string;
  /** The part these go after is a turn, so one can be shown over it. */
  over?: boolean;
  q: string;
}): string {
  const hidden = (o: Record<string, string>) =>
    Object.entries(o)
      .map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`)
      .join("");
  return `<ul class="mt-hits">${a.hits
    .map(
      (h) =>
        `<li><p>${esc(h.text)}</p><span>${esc([h.speaker, outletOf(h.source), h.day].filter(Boolean).join(", "))}</span><form method="post" action="/op/admin/videos/${a.video}/part">${hidden(
          {
            part: a.after,
            src: h.source_id,
            t: String(h.t),
            t_end: String(h.t_end),
            text: h.text,
            speaker: h.speaker,
            day: h.day,
            source: h.source,
            q: a.q,
          },
        )}<button type="submit" name="act" value="add-turn" class="btn sm">Add</button>${a.over ? `<button type="submit" name="act" value="over" class="btn sm">Picture only</button>` : ""}</form></li>`,
    )
    .join("")}</ul>`;
}

export const spokenIn = (parts: TurnPart[]): string =>
  parts.flatMap((p) => saidBy(p.shot).map((x) => x.text)).join(" ");
