// How a line he reads is written so that it can be said (2026-12-31, the author,
// of lines written for him: "compressing things into this weird speak"). The
// fault: a line kept the result of the thinking and left the thinking out, so it
// came in short hard pieces, numbers with nothing said about what they count, and
// an ending with a turn in it. Someone reading can go back over that. Someone
// listening cannot. docs/commentary-voice.md has the before and after.

import type { Env } from "../env";
import { all } from "../lib/d1";
import type { StackPart } from "./stack";

/** What every writer of his spoken lines is told. */
export const TALK = `HOW HE TALKS
He is explaining something to one person who has just watched the clip with him. They hear it once and cannot go back. So a line says the whole thought, in the order a person thinks it, with the steps left in:
- first what the speaker did or said that he is stopping on, in plain words ("So he's comparing this year to 2020");
- then why that caught him ("and he skips the five years in between");
- then the fact, with what it counts, where and when, all in the sentence ("In 2024 there were 98 home invasions in Peel");
- then what that means, said outright, even when it seems obvious ("so it's lower than it was two years ago, and he doesn't mention that").
Join the steps with the words people use when they talk: so, because, but, and, which means, even though. Sentences run different lengths, and most are ordinary talking length, 10 to 30 words. "I think", "I don't know why", "to me" are fine where the view is his.

WEIRD SPEAK
This is the fault that ruins these lines. It is writing that has been squeezed until only the clever part is left. A person would never say it, and a listener has to work it out. It looks like this:
- The conclusion without the steps. "Count from 2020 and you'd think it had been climbing." Say it: "If you only hear 2020 and this year, it sounds like it's been going up the whole time, and it hasn't."
- A number on its own. "In 2024 it was 98." 98 what, and where?
- Words that point at something the listener has to go and find: "it", "that", "either one", "the example", "they don't say what he says they say". Say the thing again. Repeating a word is what people do when they talk.
- An ending with a turn in it, made to be admired: "So what he's asking for is a new name for the charge." Say what it means: "So I don't know what the new law would change, because the maximum is already life."
- One short sentence after another, a fact in each. That is a list, and nobody talks in lists.
- Neat pairs and echoes: "a real problem, and a real number for it".
- Leaving out who: "Nothing was given", "No answer". Say "He didn't tell us where he got that".
Before you keep a line, say it to a friend in your head. If they would answer "wait, what do you mean?", it is not finished: add the missing step. Longer and clear beats short and clever every time.

Do not put in "um", "like" or "you know" to make it sound spoken. The way it is explained does that.`;

/** The second reader: only what a viewer hears, in order. */
export const LISTEN_HOW = `You are an ordinary person hearing a video once, with no pictures and no way to go back. You have never heard of the story. You are given what is heard, in order: clips of people talking, and Chris, who answers each clip. You are not given any notes, because a listener has none.

For each of Chris's lines:
- heard: say back in your own words what he told you. If you had to guess at any of it, say where.
- clear: false if any sentence made you stop and work it out. That means a number that does not say what it counts, an "it" or "that" you had to look for, a step left out, a sentence that sounds clever and does not say what it means, a string of short facts, or anything a person would not say out loud to a friend.
- say: when it is not clear, the same line as he would really say it. Keep his meaning, his side and every fact exactly as it was: add no fact, figure, name or claim that is not in his line or in the clips, and drop none. Put back the missing steps, say what each number counts, repeat the word where "it" was hard to follow, join the short pieces with so, because and but. It may be longer. When it is clear, leave say empty.
- comment: the best comment somebody who likes the person in the clip could leave under this line, in one sentence.
- beaten: true if that comment really does end his argument, so that he would look foolish for not having thought of it. A comment that only disagrees, or calls him names, does not beat it.

Be strict. Most first drafts have at least one such sentence.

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
