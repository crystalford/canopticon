// The part of the Studio's editor that only a video answering somebody else's
// has (2026-12-27, clips/answer.ts): the wait while it is fetched, and what
// they say, laid out to be read and picked from. The script under it, the
// recording and the making are the editor's own (video-make.ts).

import { ANSWER_CENTS, type Theirs } from "../../clips/answer";
import type { CommentaryRow } from "../../clips/commentary";
import type { Job } from "../../clips/jobs";
import {
  type Answering,
  type Mark,
  type MarkKind,
  type StackPlan,
  type YouPart,
  youParts,
} from "../../clips/stack";
import { esc } from "../layout";

export const MARK_WORDS: Record<MarkKind, string> = {
  claim: "Claim",
  leap: "Leap in logic",
  fallacy: "Fallacy",
  loaded: "Loaded language",
};
/** Offered as he types what is wrong with a line. */
const NAMES = [
  "Appeal to fear",
  "Appeal to numbers",
  "Assumes what it should show",
  "Contradicts itself",
  "Exaggeration",
  "False cause",
  "False choice",
  "Guess stated as fact",
  "Insult, not argument",
  "Leaves out the other side",
  "Moving the goalposts",
  "No evidence given",
  "Not what the law says",
  "One case for all",
  "Poisoning the well",
  "Slippery slope",
  "Straw man",
  "The figure is wrong",
  "Verdict before evidence",
];

const mmss = (s: number) =>
  `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

/** While their video is on its way, or when it did not come. */
export function getting(
  r: CommentaryRow,
  on: Answering,
  job: Job | null | undefined,
  /** When his computer last asked for work, in words; null when it never has. */
  seen: { ago: string; here: boolean } | null,
): string {
  const here = `/op/admin/videos/${r.id}`;
  if (on.state === "failed")
    return `<section class="adm-card up an-w"><h2 class="sec-h">Their video could not be made ready</h2><p>${esc(on.line ?? "It could not be fetched.")}</p><form method="post" action="${here}/again"><button type="submit" class="btn primary">Try again</button></form></section>`;
  if (on.state === "long")
    return `<section class="adm-card up an-w"><h2 class="sec-h">Choose the part to answer</h2><p>It runs ${mmss(on.seconds ?? 0)}. Up to 20 minutes of it can be used.</p><form method="post" action="${here}/stretch" class="an-st"><label>From <input class="st-input" name="from" placeholder="0:00" required></label><label>To <input class="st-input" name="to" placeholder="20:00" required></label><button type="submit" class="btn primary">Use this part</button></form></section>`;
  const step = (now: "done" | "on" | "", name: string, about: string) =>
    `<li class="${now}"><span class="vs-dot" aria-hidden="true"></span><div><b>${name}</b><span>${about}</span></div></li>`;
  const fetched = !!job;
  const away = !fetched && seen && !seen.here;
  return `<section class="adm-card up an-w" data-wait role="status"><h2 class="sec-h">Getting their video</h2><ol class="vs-steps">${step(
    fetched ? "done" : "on",
    "Your computer fetches it",
    fetched
      ? "Done"
      : seen
        ? away
          ? `It was last seen ${esc(seen.ago)}. Turn it on and it starts by itself.`
          : "Usually a minute or two"
        : "The home downloader is not set up. It is under Settings, Accounts.",
  )}${step(fetched ? "done" : "", "Every word is written down", fetched ? "Done" : "A few minutes")}${step(fetched ? "on" : "", "It is made ready for both shapes", job?.stage ? esc(job.stage) : "A few minutes more")}</ol><p class="adm-k">You can leave this page. It carries on by itself.</p></section>`;
}

const markOver = (plan: StackPlan, t0: number, t1: number): (YouPart & { mark: Mark }) | null =>
  youParts(plan).find((p): p is YouPart & { mark: Mark } => {
    if (!p.mark) return false;
    return Math.min(t1, p.mark.to) - Math.max(t0, p.mark.from) > (t1 - t0) / 2;
  }) ?? null;

/** What they say, whole: read it, press a line to answer it, and see which are
 *  answered. */
export function transcript(
  r: CommentaryRow,
  plan: StackPlan,
  t: Theirs,
  o: { busy: boolean; claude: boolean; recorded: number },
): string {
  const here = `/op/admin/videos/${r.id}`;
  const answered = youParts(plan).filter((p) => p.mark).length;
  // A button cannot wrap inside a paragraph, so each sentence is a span that
  // acts as one (video-make-js.ts). Broken into short paragraphs, each with its time, at a pause or by length.
  const paras: string[] = [];
  let open: string[] = [];
  let words = 0;
  let shown = "";
  t.said.forEach((s, i) => {
    const m = markOver(plan, s.t0, s.t1);
    const next = t.said[i + 1];
    const after = m && (!next || markOver(plan, next.t0, next.t1)?.id !== m.id);
    if (!open.length) open.push(`<span class="an-t">${mmss(s.t0)}</span>`);
    open.push(
      `<span role="button" tabindex="0" data-l="${i + 1}"${m ? ` class="m"` : ""} aria-pressed="false">${esc(s.text)}</span>${after && m && shown !== m.id ? `<a class="an-g" href="#p-${m.id}">${esc(m.mark.name || "Answered")}</a>` : ""}`,
    );
    if (after && m) shown = m.id;
    words += s.text.split(/\s+/).length;
    const gap = next ? next.t0 - s.t1 : 0;
    const ends = /[.?!…]["”’']?$/.test(s.text);
    if (!next || words > 130 || (ends && (words > 50 || (words > 25 && gap > 0.8)))) {
      paras.push(`<p>${open.join(" ")}</p>`);
      open = [];
      words = 0;
    }
  });
  const whole = plan.on?.play === "all";
  const play = (to: string, label: string, on: boolean) =>
    `<button type="submit" name="play" value="${to}" aria-pressed="${on}"${on ? ' class="on"' : ""}>${label}</button>`;
  const check = `<form method="post" action="${here}/write" class="an-go"><label for="an-take">${answered ? "Have it gone through again" : "Have it checked line by line"}</label><textarea id="an-take" class="st-text" name="${answered ? "change" : "take"}" rows="2" maxlength="1200" placeholder="${answered ? "Harder on the second half. Drop the poll." : "What do you think of it? You can leave this empty."}"${answered ? " required" : ""}></textarea><div class="vs-cf"><button type="submit" class="btn${answered ? "" : " primary"}"${o.busy ? " disabled" : ""}>${answered ? "Go through it again" : "Check it line by line"}</button><span class="adm-k">Three or four minutes and about ${ANSWER_CENTS} cents of your Claude credit.${o.claude ? "" : ' Or <a class="ulink" href="/admin/studio#claude">connect Claude</a> and ask in a chat, with no credit used.'}</span></div></form>`;
  return `<section class="adm-card up an" id="said"><div class="an-h"><h2 class="sec-h">What ${esc(plan.on?.who ?? "they")} said</h2>${
    answered && !o.recorded
      ? `<form method="post" action="${here}/play" class="an-p" aria-label="What plays in your video">${play("answered", "Play what I answer", !whole)}${play("all", "Play all of it", whole)}</form>`
      : ""
  }</div>
${answered ? "" : check}<p class="adm-k${answered ? "" : " an-or"}" data-tip>${answered ? "" : "Or pick them yourself. "}Press a line to answer it. Press another to take in everything between.</p>
<details class="an-d"${answered ? "" : " open"}><summary>${answered ? `Read all of it, ${mmss(t.length)}` : `All of it, ${mmss(t.length)}`}</summary><div class="an-l" data-lines>${paras.join("")}</div></details>
<form method="post" action="${here}/answer" class="an-bar" data-pick hidden><input type="hidden" name="first"><input type="hidden" name="last"><span data-picked></span><button type="submit" class="btn primary">Answer this</button><button type="button" class="btn ghost" data-fix>Fix the words</button><button type="button" class="btn ghost" data-drop>Clear</button><div class="an-fix" data-fixing hidden><label for="an-words">What they really said</label><textarea id="an-words" class="st-text" name="words" rows="4" maxlength="1500"></textarea><button type="submit" class="btn" formaction="${here}/words">Save the words</button></div></form>
${answered ? check : ""}</section>`;
}

/** Above his line: what is wrong with theirs, which stands on the screen while
 *  he talks. Inside the line's own form, so it saves with it. */
export const markField = (p: YouPart): string =>
  p.mark
    ? `<div class="an-mk"><label for="mk-${p.id}">On screen</label><input id="mk-${p.id}" class="st-input" name="mark" maxlength="40" value="${esc(p.mark.name)}" list="an-names" placeholder="What is wrong with it"></div>`
    : p.last
      ? '<p class="an-mk"><span>Your last word</span></p>'
      : "";
export const markNames = (): string =>
  `<datalist id="an-names">${NAMES.map((n) => `<option value="${n}"></option>`).join("")}</datalist>`;

/** What they could say back, folded, for him to read before he records. */
export const theirReply = (p: YouPart): string =>
  p.mark?.back
    ? `<details class="vs-c"><summary>What they could say back</summary><p class="an-b">${esc(p.mark.back)}</p></details>`
    : "";
