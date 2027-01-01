// How a line he reads is written so that it can be said (2026-12-31, the author,
// of lines written for him: "compressing things into this weird speak"). The
// fault: a line kept the result of the thinking and left the thinking out, so it
// came in short hard pieces, numbers with nothing said about what they count, and
// an ending with a turn in it. Someone reading can go back over that. Someone
// listening cannot. docs/commentary-voice.md has the before and after.

import type { Env } from "../env";
import { all } from "../lib/d1";
import type { StackPart } from "./stack";

/** What every writer of his spoken lines is told. Short since the evening of
 *  31 December 2026: he found the whole thought explained "too much", chose
 *  "That's a no." from a set of choices, and called the video made of such
 *  lines great. */
export const TALK = `HOW HE TALKS
He is watching the clip with the viewer. He stops it, says the one thing he thinks about what was just said, and lets it go on. The clip does the explaining, so he never has to.
- Short. Usually 3 to 20 words, and 35 at the very most. One thought.
- Everyday words, the way a person answers somebody in a kitchen. "That's a no." "Yeah, the timing is somebody complained."
- A line does one of these: says plainly what the person really just said; says the question was not answered; gives the one fact that answers them, with what it counts and when; asks the speaker the obvious question; or says what he makes of it.
- He has an opinion and says it. "I think" is fine where the view is his.

EASY TO SAY
He reads these aloud, once, on camera. A line he trips over sounds read.
- Say who did what, in that order: "Ottawa is giving Honda $469 million." Most sentences are 6 to 14 words. None is over 18.
- One fact in a sentence. Nothing tucked into the middle between two commas, and nothing hung on the end with "which".
- The words on everybody's tongue: "pays", "gets", "stops", "costs". Never a word from a press release or a law when a plain one is as true.
- It is exactly right. Plain is never a reason to be loose with a number, a name or who said it. "May" stays "may".
- Say it aloud. If two words fight each other in the mouth, change one.

CLEAR THE FIRST TIME
- Whole sentences that stand on their own. "He raised the tariff on Canadian cars from 25% to 35%" is one sentence. "It was 25%. Now it's 35%." is two, and harder to follow.
- Real names: the company, the car, the town, the minister. "Honda pays the tariff on those cars", never "the company bringing the car in".
- People do things to people: "raise the price for Americans", never "the price goes up for the buyer".
- He never does a sum out loud and never makes anyone follow one. Say the answer; the graphic shows the working.
- No line needs the one before it to be understood. "Cut that in half" and "bring the work back" mean nothing to somebody who looked away.
- Nobody talks about his own points: no "I think the second one matters more".

WEIRD SPEAK
This is the fault that ruins these lines: something clever that the listener has to work out. Short is good. Short and puzzling is the worst there is.
- If it needs explaining it is dead. After "There are no guarantees in the economy", the line "Go ask your bank for a few hundred million and tell them that" makes people stop and ask what the bank has to do with it. Cut a line like that; do not repair it.
- A number says what it counts, where and when.
- Words that point at something the listener has to go and find: "it", "that", "either one". Say the thing again.
- No ending with a turn in it, made to be admired. No neat pairs or echoes. No list of short facts, one after another.
Before you keep a line, say it to a friend in your head. If they would answer "wait, what do you mean?", throw it out and say the plain thing.

Do not put in "um", "like" or "you know" to make it sound spoken.`;

/** The second reader: only what a viewer hears, in order. */
export const LISTEN_HOW = `You are an ordinary person hearing a video once, with no pictures and no way to go back. You have never heard of the story. You are given what is heard, in order: clips of people talking, and Chris, who answers each clip. You are not given any notes, because a listener has none.

For each of Chris's lines:
- heard: say back in your own words what he told you. If you had to guess at any of it, say where.
- clear: false if any sentence made you stop and work it out. That means a number that does not say what it counts, an "it" or "that" you had to look for, a sentence that sounds clever and does not say what it means, anything a person would not say out loud to a friend, or a sentence too long to say in one breath.
- say: when it is not clear, the same line as he would really say it. Keep his meaning, his side and every fact exactly as it was: add no fact, figure, name or claim that is not in his line or in the clips, and drop none. Say what each number counts, and repeat the word where "it" was hard to follow. Keep it as short as it was, or a few words longer. When it is clear, leave say empty. A short line that is plain, like "That is a no", is clear.
- comment: the best comment somebody who likes the person in the clip could leave under this line, in one sentence.
- beaten: true if that comment really does end his argument, so that he would look foolish for not having thought of it. A comment that only disagrees, or calls him names, does not beat it.

Be strict about puzzles, and leave plain lines alone.

${TALK}

Call what_i_heard once, with every one of his lines.`;

export const LISTEN_TOOL = {
  name: "what_i_heard",
  description: "What a listener took from each of his lines, and the ones to say more plainly.",
  input_schema: {
    type: "object",
    properties: {
      lines: {
        type: "array",
        items: {
          type: "object",
          properties: {
            line: { type: "integer", description: "The number of his line." },
            heard: { type: "string" },
            clear: { type: "boolean" },
            say: { type: "string", description: "Empty when it is clear." },
            comment: { type: "string" },
            beaten: { type: "boolean" },
          },
          required: ["line", "heard", "clear", "say", "comment", "beaten"],
        },
      },
    },
    required: ["lines"],
  },
};

/** What a viewer hears, in order, his lines numbered. Pure. */
export function heardText(parts: StackPart[], clip: (p: StackPart) => string): string {
  let n = 0;
  return parts
    .map((p) => (p.kind === "you" ? `CHRIS, LINE ${++n}: ${p.say}` : `A CLIP PLAYS: ${clip(p)}`))
    .join("\n\n");
}

const bare = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** How much of one line is not in the other, 0 to 1. Pure. */
export function changed(a: string, b: string): number {
  const [x, y] = [bare(a), bare(b)];
  const had = new Map<string, number>();
  for (const w of x) had.set(w, (had.get(w) ?? 0) + 1);
  let same = 0;
  for (const w of y) {
    const n = had.get(w) ?? 0;
    if (n) same++;
    had.set(w, n - 1);
  }
  return 1 - same / Math.max(1, x.length, y.length);
}

/** Lines he changed before he read them, newest first: the best there is on how
 *  he talks. They stay in the database; this repository is public. */
export async function hisChanges(env: Env, most = 6): Promise<string> {
  const rows = await all<{ plan: string }>(
    env.DB,
    "SELECT plan FROM clip_commentaries WHERE kind = 'stack' AND plan LIKE '%\"wrote\"%' ORDER BY COALESCE(updated_at, created_at) DESC LIMIT 30",
  ).catch(() => []);
  const out: string[] = [];
  for (const r of rows) {
    let parts: StackPart[] = [];
    try {
      parts = JSON.parse(r.plan).parts ?? [];
    } catch {}
    for (const p of parts)
      if (p.kind === "you" && p.wrote && p.say.length > 30 && changed(p.wrote, p.say) > 0.12)
        out.push(`WRITTEN FOR HIM: ${p.wrote}\nWHAT HE MADE IT: ${p.say}`);
    if (out.length >= most) break;
  }
  return out.length
    ? `LINES HE CHANGED BEFORE READING THEM. This is how he talks; write the way he made them, and do not reuse what they say:\n\n${out.slice(0, most).join("\n\n")}`
    : "";
}
