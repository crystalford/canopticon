// The script of a video, written whole (2026-12-26, the author: "it will
// actually make the entire script, so it will make a video that makes sense
// (transcribe the part of the clip to use, then write the script for me to
// narrate or commentate)"). Claude reads every clip of a story, chooses the
// stretch of each to play, puts them in order and writes what he says between
// them. It is asked again to change the whole of it, one line of it, or to use
// facts looked up on the web.
//
// What code holds, whatever the model says:
//  - a stretch is named by the numbers of its first and last sentence, and the
//    times come from the captions, so no time is ever a model's;
//  - what a line rests on is kept only when its words are in the source named;
//  - a figure in a line that no source or clip gives is marked for him to look
//    at (checksOn), and so are words in quotation marks nobody in it said;
//  - a line he has recorded keeps its recording unless the line was changed,
//    and the parts as they were are one Undo away.
// The instructions never name a kind of video: told to write an "essay" or a
// "reaction", a model puts on its voice (learnt in Aldershot, src/register.ts).

import type { Env } from "../env";
import { all } from "../lib/d1";
import { article } from "../site/content/store";
import { type StreamFn, anthropicStream } from "../write/agent";
import { OPUS_PRICE, readPage, webSearch } from "../write/engines";
import { OPUS } from "../write/models";
import { type Backing, ask, listAt, looseFigures } from "../write/points";
import { loadStoredKey } from "../write/stored-key";
import type { Word } from "./align";
import { SITE, clipCues, clipLength, hearRecording } from "./commentary";
import { type ClipRow, clipById, clipHeadline, clipsSaying } from "./data";
import { saidBy } from "./montage-make";
import {
  type Look as Lookup,
  choose,
  claudeFind,
  nearest,
  plain,
  recordOf,
  titleOf,
} from "./record";
import { type Show, cleanShow } from "./shows";
import {
  type ClipPart,
  LOOKS,
  type Look,
  MAX_STACK_PARTS,
  type Rest,
  type ScriptNote,
  type StackPart,
  type StackPlan,
  type TurnPart,
  type YouPart,
  partId,
  planOf,
  stackById,
  stackTakes,
  turnParts,
  writeParts,
} from "./stack";
import { LISTEN_HOW, LISTEN_TOOL, TALK, heardText, hisChanges } from "./talk";
import { ottawaDay, spend } from "./watch";

// ---- a clip as sentences --------------------------------------------------------

export interface Sentence {
  t0: number;
  t1: number;
  text: string;
}

/** Every word heard in a clip, by the clip's id (hearClips). */
export type Heard = Map<string, Word[]>;
const bare = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** The captions joined into sentences. The words are the captions' own, which
 *  have been put right; the times are those of the words as heard in the clip,
 *  so a sentence that ends in the middle of a caption ends there. With nothing
 *  heard, one ends only where a caption does, so a cut never lands inside a
 *  word. A transcript that runs on is broken at a pause. Pure. */
export function sentencesOf(
  cues: Array<{ t0: number; t1: number; text: string }>,
  heard: Word[] = [],
): Sentence[] {
  // Each caption word with its time: as heard, else by its place in the line.
  const words: Array<{ text: string; t0: number; t1: number; sure: boolean; last: boolean }> = [];
  let at = 0;
  for (const q of cues) {
    const list = q.text.trim().split(/\s+/).filter(Boolean);
    const size = list.join(" ").length || 1;
    let done = 0;
    list.forEach((text, i) => {
      const t0 = q.t0 + ((q.t1 - q.t0) * done) / size;
      done += text.length + 1;
      const t1 = Math.min(q.t1, q.t0 + ((q.t1 - q.t0) * done) / size);
      let got: Word | undefined;
      const want = bare(text);
      for (let k = at; want && k < Math.min(heard.length, at + 12); k++) {
        const w = heard[k] as Word;
        if (w.start > t0 + 2.5) break;
        if (bare(w.word) === want && w.start > t0 - 2.5) {
          got = w;
          at = k + 1;
          break;
        }
      }
      words.push({
        text,
        t0: got?.start ?? t0,
        t1: got?.end ?? t1,
        sure: !!got,
        last: i === list.length - 1,
      });
    });
  }
  const out: Sentence[] = [];
  let first = 0;
  words.forEach((w, i) => {
    const next = words[i + 1];
    const n = i - first + 1;
    const gap = next ? next.t0 - w.t1 : 0;
    // Where a break may go: a caption's end, or beside a word whose time is known.
    const may = w.last || w.sure || !!next?.sure;
    const ends = /[.?!…]["”’']?$/.test(w.text) && n >= 3;
    if (next && !(may && (ends || gap > 1.2 || (n >= 45 && gap > 0.3) || (n >= 80 && w.last))))
      return;
    const a = words[first];
    if (a)
      out.push({
        t0: a.t0,
        t1: Math.max(a.t0, next ? Math.min(w.t1, Math.max(next.t0, a.t0)) : w.t1),
        text: words
          .slice(first, i + 1)
          .map((x) => x.text)
          .join(" "),
      });
    first = i + 1;
  });
  return out;
}

const heardAt = (c: ClipRow) =>
  `clips/heard/${c.id}-${Math.round((c.clip_start ?? 0) * 10)}-${Math.round((c.clip_end ?? 0) * 10)}.json`;

/** The words heard in each clip, as kept. */
export async function heardClips(env: Env, clips: Iterable<ClipRow>): Promise<Heard> {
  const out: Heard = new Map();
  await Promise.all(
    [...clips].map(async (c) => {
      const o = await env.FILES.get(heardAt(c)).catch(() => null);
      if (o) out.set(c.id, parse<Word[]>(await o.text(), []));
    }),
  );
  return out;
}

/** The same, and those not heard yet heard now: a second or two each, on our
 *  own machines, once. One that cannot be heard is cut by its captions. */
export async function hearClips(
  env: Env,
  clips: ClipRow[],
  token: string,
  f: typeof fetch = fetch,
): Promise<Heard> {
  const out = await heardClips(env, clips);
  const left = clips.filter((c) => !out.has(c.id));
  const enough = Date.now() + 90_000;
  const hear = async () => {
    for (let c = left.shift(); c && Date.now() < enough; c = left.shift()) {
      const words = await hearRecording(
        env,
        `${SITE}/clips/rec/${token}/clip/${c.id}.mp4`,
        clipLength(c),
        f,
      ).catch(() => [] as Word[]);
      if (!words.length) continue;
      out.set(c.id, words);
      await env.FILES.put(heardAt(c), JSON.stringify(words), {
        httpMetadata: { contentType: "application/json" },
      });
    }
  };
  await Promise.all([hear(), hear(), hear()]);
  return out;
}

/** A clip's sentences. */
export const saidIn = (c: ClipRow, heard?: Heard): Sentence[] =>
  sentencesOf(clipCues(c), heard?.get(c.id));

/** Where a clip plays from and to for a run of its sentences, with a breath
 *  either side that never reaches the sentence next to it. Pure. */
export function stretchOf(
  s: Sentence[],
  first: number,
  last: number,
  length: number,
): { from: number; to: number } | null {
  const a = s[first - 1];
  const z = s[last - 1];
  if (!a || !z || last < first) return null;
  const before = s[first - 2];
  const after = s[last];
  const two = (n: number) => Math.round(n * 100) / 100;
  const from = first === 1 && a.t0 < 1.5 ? 0 : Math.max(0, before?.t1 ?? 0, a.t0 - 0.2);
  const to = Math.min(length, z.t1 + 0.35, after ? Math.max(z.t1, after.t0 - 0.03) : length);
  return { from: two(Math.min(from, a.t0)), to: two(Math.max(to, Math.min(length, z.t0 + 0.6))) };
}

/** The sentences a stretch plays: those more than half inside it. Pure. */
export function playing(s: Sentence[], from: number, to: number): [number, number] | null {
  const inside = s.flatMap((x, i) => {
    const got = Math.min(x.t1, to) - Math.max(x.t0, from);
    return got > (x.t1 - x.t0) / 2 ? [i + 1] : [];
  });
  const [a, z] = [inside[0], inside.at(-1)];
  return a && z ? [a, z] : null;
}

// ---- what it is given ---------------------------------------------------------------

/** A page, a looked-up fact or a piece of his, that a line may rest on. */
export interface Source {
  title: string;
  url: string;
  text: string;
}

export const MOST_CLIPS = 14;
export const TONES = ["straight", "explain", "edge", "roast"] as const;
export type Tone = (typeof TONES)[number];
export const LENGTHS = [0, 2, 5, 10] as const;

/** The clips to write from: those already in it, then the story's best, or
 *  those that say what was typed. One stretch of a recording comes once. */
export async function clipsFor(env: Env, plan: StackPlan, about = ""): Promise<ClipRow[]> {
  const ids = [...new Set(plan.parts.flatMap((p) => (p.kind === "clip" ? [p.clip] : [])))];
  if (plan.story)
    for (const x of await all<{ id: string }>(
      env.DB,
      `SELECT id FROM clip_moments WHERE story = ? AND status = 'cut' AND clip_key IS NOT NULL
       AND COALESCE(kind, 'clip') IN ('clip', 'exchange') ORDER BY post_score DESC, day DESC LIMIT 30`,
      [plan.story],
    ).catch(() => []))
      if (!ids.includes(x.id)) ids.push(x.id);
  if (!plan.story && about)
    for (const id of await clipsSaying(env, about, 24)) if (!ids.includes(id)) ids.push(id);
  const out: ClipRow[] = [];
  for (const id of ids) {
    if (out.length >= MOST_CLIPS) break;
    const c = await clipById(env, id);
    if (!c?.clip_key || !clipCues(c).length) continue;
    const [a, z] = [c.clip_start ?? c.start_s, c.clip_end ?? c.end_s];
    const twice = out.some((x) => {
      const [b, y] = [x.clip_start ?? x.start_s, x.clip_end ?? x.end_s];
      return x.source_id === c.source_id && Math.min(z, y) - Math.max(a, b) > (z - a) * 0.5;
    });
    if (!twice || plan.parts.some((p) => p.kind === "clip" && p.clip === id)) out.push(c);
  }
  return out;
}

const parse = <T>(s: string | null | undefined, d: T): T => {
  try {
    return s ? ((JSON.parse(s) as T) ?? d) : d;
  } catch {
    return d;
  }
};

/** What has been looked up behind the clips, and what he has published on it. */
async function sourcesFor(env: Env, clips: ClipRow[]): Promise<Source[]> {
  const out: Source[] = [];
  for (const c of clips) {
    const k = (await recordOf(env, c.id).catch(() => null))?.record;
    if (!k) continue;
    for (const x of k.claims)
      if (x.passages[0])
        out.push({
          title: x.passages[0].title,
          url: x.passages[0].url,
          text: `${x.says} ${x.passages.map((p) => `"${p.quote}"`).join(" ")}`,
        });
    for (const b of k.background)
      out.push({
        title: b.passage.title,
        url: b.passage.url,
        text: `${b.text} "${b.passage.quote}"`,
      });
    for (const b of k.before)
      out.push({
        title: b.title,
        url: b.url,
        text: `${b.who}, ${b.day ?? ""}: "${b.quote}" ${b.note}`,
      });
  }
  const slugs = new Set(
    clips.flatMap((c) =>
      parse<string[]>(c.related, []).flatMap(
        (r) => /^\/articles\/([a-z0-9-]+)$/.exec(r)?.[1] ?? [],
      ),
    ),
  );
  for (const slug of [...slugs].slice(0, 3)) {
    const a = article(slug);
    if (a)
      out.push({
        title: `His own piece: ${a.headline ?? a.title}`,
        url: `/articles/${slug}`,
        text: a.body.replace(/\s+/g, " ").slice(0, 1800),
      });
  }
  const seen = new Set<string>();
  return out.filter((s) => !seen.has(s.text) && seen.add(s.text)).slice(0, 40);
}

/** The pages that answer what the script said it was missing. */
export async function lookUp(
  env: Env,
  needs: ScriptNote["needs"],
  look: Lookup,
  most = 3,
): Promise<{ sources: Source[]; cents: number }> {
  let cents = 0;
  const lists = await Promise.all(
    needs.slice(0, most).map(async (n) => {
      let urls: string[] = [];
      if (look.find) {
        const f = await look.find(n.search).catch(() => ({ urls: [] as string[], cents: 0 }));
        cents += f.cents;
        urls = f.urls;
      }
      if (!urls.length) urls = (await look.search(env, n.search).catch(() => [])).map((x) => x.url);
      const pages = await Promise.all(
        choose(urls, 3).map(async (url): Promise<Source[]> => {
          const p = await look.read(env, url).catch(() => null);
          return p
            ? [{ title: titleOf(p.title ?? url), url: p.url, text: nearest(p.text, n.fact, 2600) }]
            : [];
        }),
      );
      return pages.flat();
    }),
  );
  return { sources: lists.flat(), cents };
}

// ---- what is asked ------------------------------------------------------------------

const HIM = `WHO SPEAKS
Chris Telford, an independent Canadian commentator who does his own investigating. He puts his cards on the table: he says which side the evidence puts him on, and why. He is not a party man: he holds every party, government and person to the same test, and says so when someone he disagrees with was treated unfairly. He watches how a thing is said as well as what is said: who controls the frame, how a question was built, what the coverage leaves out. What gets him going is a public figure being let off, a number hidden in plain sight, an anchor steering a guest, a promise quietly shrunk.`;

const LINES = `HIS LINES
- He reads them aloud word for word, so a line is him talking: contractions, everyday words.
- The viewer has just watched the clip, so a line answers the words just heard. Point at the part he is answering in a few plain words and go on from there; never retell the clip, never describe the setting ("At a press conference in Ottawa, the minister said..."), never announce what comes next ("Let's look at...", "Here's...", "Now listen to..."). When the next speaker needs a name, work it into the thought.
- A line says something the clip did not: what it leaves out, what it would mean for someone, how it fits with what another person in this said, what the record shows, what was not answered. If it only agrees with the clip or sums it up, cut it.
- Never have him say he did something you cannot know he did: read a report, asked an office, looked for a number, watched a whole interview. Say what the source or the clip says or leaves out.
- Judgement is his and is put as his. Say it with conviction where the facts carry it, and say exactly what is not known where they do not.
- No hooks, no questions put to the viewer to keep them watching, no asking anyone to follow or comment, no slogans, no rhyming pairs, no "it's not X, it's Y" and no "X, not Y", no "that's the thing", no "and that matters". A question he would really put to the speaker is fine.
- Few numbers, each with what it counts, rounded as a person would say it. Say in words whose number it is. When three years make the point, he does not need five.
- Aim at what people said and did, never at looks, family, health or identity. Never give someone a motive or accuse them of a crime unless a source does.
- The transcripts are by machine: names and words can be misheard. Use the spelling in the headlines and notes, and do not build a point on a word that looks misheard.

${TALK}`;

const FACTS = `FACTS
- A fact, figure, date or quotation in a line comes from the clips or the numbered sources, and nowhere else. For each source a line uses, give its number and the words in it that carry the fact, copied exactly.
- Put in quotation marks only words somebody says in the clips or a source.`;

export const WRITE_HOW = `You are given clips that are already cut, as numbered sentences, and you make one video out of them: which stretch of which clip plays, in what order, and what Chris says between them. It should make sense from start to finish to someone who has never heard of the story, and leave them knowing something the clips alone would not have told them.

${HIM}

FIND THE POINT FIRST
Read every clip before you choose any. Work out the one thing this video says, as a plain sentence a stranger understands. If HIS TAKE is given, that is the point: sharpen it, and tell it straight if the material does not carry it. Every clip and every line serves the point. A list of what different people said about a subject is not a video.

CHOOSING WHAT PLAYS
- A stretch is a clip's number and the numbers of its first and last sentence. Play the part that matters and stop where the point lands: usually 5 to 40 seconds, longer when an exchange earns it. The same clip may come back later for another part.
- Leave out clips that repeat what another already showed. Using four well beats using nine.
- Keep what the speaker meant. If they qualify a claim in the next breath, either play the qualification or have Chris say it. A question is played with enough of its answer to be fair.
- Start with the stretch that puts the subject in front of someone who knows nothing, in the strongest words there are. Then each clip answers, deepens or contradicts what came just before it, and his line between them is what joins the two.
- No more than two clips in a row without him, and never him twice in a row.

${LINES}
- Most lines are one to four sentences, 15 to 70 words. Vary them: a one-sentence reaction here, a longer explanation there. The line that carries the point can be longer, never past about 110 words: he says it in one go. A new fact replaces a weaker one, or goes where the clip it answers is.
- The last line says where this leaves things: his verdict, or what is still unanswered and who could answer it. It does not sum up and does not say goodbye.

WHAT IS SEEN WHILE HE TALKS
- pause: the clip stops and he is beside it. For answering what was just said. The usual one.
- over: his voice over other footage of the story. For background, dates and numbers.
- full: he fills the frame. For his own view. Once or twice in a video.

${FACTS}

LENGTH
The LENGTH line says about how long; he speaks about 150 words a minute, and each sentence has the second it starts at. When it leaves it to you, aim for three to five minutes in all: a longer one has to earn every extra clip.

Also give:
- title: a few plain words naming the subject, the way a person would search for it. No play on words, no second meaning, no comma with a twist after it.
- point: the one thing it says, in a sentence.
- why, for each part: a few words on why this part is here, for him to read while he checks it.
- needs: up to three facts that would make it stronger and are not in the material, each with the web search most likely to find the original source. Empty when it has what it needs.

When there is a CURRENT SCRIPT, change what he asks for and leave the rest as it is: give a part you keep as {"kind":"same","id":...}. Parts marked recorded he has already said on camera, so keep those unless his request is about them.

Call write_video once, with every part in order.`;

export const LINE_HOW = `You rewrite one line of a video: what Chris Telford says at one place between clips. You are given the whole script so the line fits what plays before and after it.

${HIM}

${LINES}

${FACTS}

Do what he asks for. If he asks for nothing in particular, say it another way: a different angle on the same clip, no longer than it was. Call write_line once.`;

// ---- a video he reads into a microphone ---------------------------------------------

const WRONG = `FIND WHAT IS WRONG WITH IT, OR WHAT IS MISSING FROM IT
Go through what is said and test it the way a skeptical investigator would:
- A number: compared with which year, which place, out of how many? Is there another year that tells a different story?
- A promise or a demand: does the law or the budget already have it? What would actually change?
- A claim with no source: find out whether it is true. That nobody gave a source is not a point on its own.
- What the speaker said a few minutes earlier, or last year, that does not fit with this.
- The way it is argued: a false choice, an answer to a question nobody asked, blame moved to someone else, one case standing for all of them. Say in plain words what was done; use the name of the fallacy only when it makes it clearer.
- What a reporter asked and how it was dodged, or what no reporter asked.
Where the claim holds up, he says so, and says what is real about it. He is not hunting for one side.
The video is about one thing, and every clip and line serves it.

ONE POINT, AND IT IS A JUDGEMENT
The video makes one point, and a person cares about it without having it explained: "he only told them because somebody complained". That is a judgement about what somebody did. A gap between two dates, a figure a little off, a word used loosely: those are details, and a video about a detail is dull to watch and dull to read out. A detail can prove the point. It is never the point.
Every line of his comes back to that one point from a different side.`;

/** A video that explains something, where he tells it and the clips prove it
 *  (2027-01-01, the author, of two versions he turned down: "whats the point of
 *  the video ? ... be clear about everything so someone tuning in can immediately
 *  understand"). It stands where WRONG does. */
const EXPLAIN = `EXPLAIN ONE THING TO SOMEONE WHO HAS NEVER HEARD OF IT
This video explains. Chris tells one story from start to finish, and the clips are people in it saying their part. Before you write, answer these in plain sentences, and the script is those answers in order:
1. Who wants what?
2. What did they do to get it?
3. What does that do to people, in one real case with a real name (this company, this car, this town)?
4. What did the other side do about it?
5. Where does that leave things now?
- His first two or three lines answer 1 and 2, so that somebody who has just tuned in knows what the video is about.
- Each line is the next thing a listener would ask about the one before. If a line could be moved somewhere else and nobody would notice, the story is not in order yet.
- A fact that is true and interesting but belongs to another story stays out.
- He is on camera. Two of his lines one after another show him, then a jump, then him again. So never put two in a row: what he says between two clips is one line, 15 to 50 words in two to four short sentences. When there is more to say than that, put a short clip in the middle, where somebody says part of it themselves.
- The rule about a judgement does not hold here: the point is the thing explained, said so that a friend would understand it.`;

/** What he asked for on 31 December 2026: "plain facts, claims, arguments,
 *  fallacies ... just, skeptical, investigative", and "no fake AI wrapping it
 *  up, social media style shit". */
const sayHow = (
  find: string,
) => `You are given clips that are already cut, as numbered sentences, and pages looked up about what is claimed in them. You make one short video: Chris opens it, a clip plays, he answers it, the next clip plays, he answers that. He reads his lines into a microphone; people hear him over the speaker's picture.

${HIM}

${find}

A POINT THAT HOLDS UP, OR NO LINE
Before you write any line, write the best comment somebody who likes the speaker could leave under it, in one sentence. If that sentence ends the argument, the point is dead: find a stronger one or leave that clip out. A video with one point nobody can knock over beats one with four that anybody can.
- Weak: "there is already a law like that", "he gave no source", "he left out some years", when the obvious answer is "so what", "he asked for more than that" or "it is still going up". Not knowing what a proposal would change is not a point; find out.
- Strong: the claim is false and a public count shows it. The place they hold up as the example has the opposite result. They are demanding something they control themselves, or that they voted against. The thing they say will fix it is already in force where they say it worked, and the number there is no better. What they said before is the opposite of this.
- Be fair to everything they asked for or said in the same breath, or the first comment will be that he left it out.
- Use the speaker's own number where there are two, and say it is theirs.
- Where a claim is ridiculous he can laugh at it, and at how sure they were. The joke is on what was said, and the fact that makes it funny is in the line.

CHOOSING WHAT PLAYS
- A stretch is a clip's number and the numbers of its first and last sentence. Play only the words he answers: usually 5 to 15 seconds, 20 at most.
- His opening is two or three short sentences, 20 to 45 words: who this is, what happened, as much as somebody who has heard nothing about it needs, and where he stands. It leads into the first clip without announcing it. Then a clip, then him, and so on. End on him.
- Before his opening, play two to six seconds of somebody saying the strongest thing there is on the subject, when one short sentence of theirs makes sense to a person who knows nothing. Without one, start with him.
- Never two of his lines in a row. One line, then a clip.
- He is never heard for more than about four seconds over a picture with nothing on it. Give his opening something to see.
- Cut a clip where he would stop it. One interview can come back four or five times, a few seconds at a time, with him in between. Two minutes has about six to nine lines of his, one minute about four.
- Keep what the speaker meant. If they qualify it in the next breath, play that too or have him say it.

${LINES}
- Say whose claim or number it is before you give it, so nobody hears it as his.
- Before you have him say somebody has not explained something, read everything that person says in the clips. When they did explain it, he says what the explanation was and answers it.
- other: for each line, two other ways to say it that he can pick from, as different from each other as they can be: one might be a dry joke, one a plain fact, one a question to the speaker. The same rules hold for each, and each works in the same place.
- The last line finishes its own point, or says what is still not answered and who could answer it, and then he stops talking. No summing up, no lesson, no goodbye.

THE MANNER, from an invented story (never use its words):
Him: "The mayor said no one at city hall knew the bridge was unsafe. An engineer told them in writing two years ago. I think he knew."
Clip: Reporter: "Were you told about the bridge before it closed?" Mayor: "We get a great many reports, and staff go through them."
Him: "So yes."
Clip: Mayor: "The moment it was brought to my attention, we acted."
Him: "The letter was sent in March of 2023. They closed it last week."
Clip: Mayor: "I don't think anybody could have seen this coming."
Him: "The engineer saw it coming. He wrote it down and mailed it to you."

WHAT IS SEEN WHILE HE TALKS
As he starts, the speaker's picture goes dark, and then something comes up over it. The dark never stands by itself for more than about four seconds.
- pause: the picture goes dark and nothing comes up. Only for a line of ten words or fewer.
- show: something put on screen. Every line longer than that has one, and so does the opening: a different kind from the one before, or the same one, word for word, when the line goes on about the same thing:
  - chart: 1 to 4 figures, each from a source or a clip, named and written as it should appear.
  - quote: a document's words, copied exactly from a source, 25 words at most, with whose they are. They are marked on the page they come from.
  - said: a sentence or two somebody says in a clip, copied exactly, with the few words his line is about given as mark. For a line that takes apart how something was put.
  - versus: what somebody says in a clip (left) beside what a source says (right), both copied exactly, 25 words at most each, with whose they are. For a line where the two do not fit.
  - timeline: 2 to 5 dates in order, each with a few words on what happened, all from the sources or the clips. For a line about what came first or what changed.
  - split: a car or a sum of money cut in two, the part that is charged or counted and the part that is not, each with its figure, then up to two results. For a line that explains how a charge is worked out.
  - cross: an auto part or a parcel going over a border, first as it was and then charged. For a line about what a tariff or a rule changes.
  - fork: somebody in the middle and two sides pulling at them, each with what it offers or threatens in a few words. For a line about a choice.
  Each item can carry on: two to five words copied exactly from his line, in order, so that it arrives as he says them.

${FACTS}

LENGTH
The LENGTH line says how long the whole video is. He speaks about 150 words a minute.

Also give:
- title: a few plain words naming the subject, the way a person would search for it.
- point: the one thing it says, in a sentence he could say to a friend.
- why, for each part: a few words on why it is here.
- needs: up to three facts that are still missing, each with a web search. Empty when it has what it needs.

When there is a CURRENT SCRIPT, change what he asks for and leave the rest: give a part you keep as {"kind":"same","id":...}. Keep parts marked recorded unless his request is about them.

Call write_video once, with every part in order.`;

export const SAY_HOW = sayHow(WRONG);
export const EXPLAIN_HOW = sayHow(EXPLAIN);

/** What has to be looked up before anything is written. */
export const CHECK_HOW = `You read what was said in some clips and pick what to look up before a skeptical commentator answers it. Look first for the claim that could turn out to be flatly false: "more than any", "nobody else", "the worst ever", or a place, a year or a country held up as the example. For that one, look for that place's own published count, and for what its law already says. Give the four or five claims most worth checking: numbers and the year or place they are compared with, what the law already says about what is being demanded, a comparison with somewhere else, a claim given with no source, what the same person said before. For each, the fact to find and the web search most likely to reach the original source: an official page, the law itself, the police or statistics agency's own figures, the full transcript. Name the place, the body and the year in the search. Call to_check once.`;
const CHECK_TOOL = {
  name: "to_check",
  description: "What to look up.",
  input_schema: {
    type: "object",
    properties: {
      checks: {
        type: "array",
        items: {
          type: "object",
          properties: {
            fact: { type: "string", description: "The fact to find." },
            search: { type: "string", description: "The web search for it." },
          },
          required: ["fact", "search"],
        },
      },
    },
    required: ["checks"],
  },
};

const str = (description = "") => ({ type: "string", ...(description ? { description } : {}) });
const RESTS = {
  type: "array",
  description: "The sources a line uses. Empty when it rests only on the clips.",
  items: {
    type: "object",
    properties: {
      source: { type: "integer" },
      quote: str("The words in it that carry the fact, copied exactly."),
    },
    required: ["source", "quote"],
  },
};
const SIDE = {
  type: "object",
  description: "For versus: whose words, and the words, copied exactly.",
  properties: { who: str(), text: str() },
  required: ["who", "text"],
};
const ON = str("The words of his line it arrives on, copied exactly.");
const PIECE = {
  type: "object",
  properties: { label: str(), text: str(), on: ON },
  required: ["label", "text"],
};
type Tool = Parameters<typeof ask>[3];
export const WRITE_TOOL = {
  name: "write_video",
  description: "The whole video: every clip stretch and every line of his, in order.",
  input_schema: {
    type: "object",
    properties: {
      point: str("The one thing the video says."),
      title: str(),
      parts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["clip", "you", "same"] },
            id: str("For same: the id of the part kept."),
            clip: { type: "integer", description: "For clip: its number." },
            first: { type: "integer", description: "For clip: the first sentence that plays." },
            last: { type: "integer", description: "For clip: the last sentence that plays." },
            who: str(
              "For clip: the name of the person who says most of what plays, as the material gives it. Empty when the material does not say.",
            ),
            mean: str(
              "For you, before say: what he is getting at, explained in full to someone who knows nothing about it: what the speaker did, why it caught him, the fact, and what it means.",
            ),
            back: str(
              "For you, before say: the best one-sentence comment someone on the speaker's side could leave under this. If it ends the argument, choose another point.",
            ),
            say: str("For you: what he says out loud, short and plain."),
            other: {
              type: "array",
              items: { type: "string" },
              description: "For you: two other ways to say it, different from each other.",
            },
            look: { type: "string", enum: [...LOOKS] },
            rests: RESTS,
            show: {
              type: "object",
              description: "For you, with look show: what is put on screen.",
              properties: {
                kind: {
                  type: "string",
                  enum: ["chart", "quote", "said", "versus", "timeline", "split", "cross", "fork"],
                },
                title: str("For all but words: what it shows, and where."),
                thing: str("For split: car or sum. For cross: part or goods."),
                share: {
                  type: "number",
                  description: "For split: the first part's share, 0 to 1.",
                },
                parts: {
                  type: "array",
                  description: "For split: the part left alone, then the part charged or counted.",
                  items: PIECE,
                },
                sides: {
                  type: "array",
                  description:
                    "For cross: as it was, then charged, text being the charge (No tariff, 35%). For fork: the two sides, text being what each offers.",
                  items: PIECE,
                },
                from: str("For cross: the country it leaves."),
                to: str("For cross: the country it enters."),
                middle: str("For fork: who is being pulled, 28 letters at most."),
                source: str("For a chart or a timeline: whose figures or record, and when."),
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      label: str("The year, place or thing, 40 letters at most."),
                      value: { type: "number" },
                      text: str("The figure as it is shown: 98, 45%, $4.1 billion."),
                      on: ON,
                    },
                    required: ["label", "value", "text"],
                  },
                },
                dates: {
                  type: "array",
                  description: "For a timeline, oldest first.",
                  items: {
                    type: "object",
                    properties: {
                      when: str("The date as it is shown: 2024, March 2025."),
                      text: str("What happened, in a few words."),
                      on: ON,
                    },
                    required: ["when", "text"],
                  },
                },
                quote: str("For a quote or said: the words, copied exactly."),
                mark: str("For said: the part of them his line is about, copied exactly."),
                who: str("For a quote or said: whose words, and where."),
                left: SIDE,
                right: SIDE,
              },
              required: ["kind"],
            },
            why: str(),
          },
          required: ["kind"],
        },
      },
      needs: {
        type: "array",
        items: {
          type: "object",
          properties: { fact: str("What is missing."), search: str("The web search for it.") },
          required: ["fact", "search"],
        },
      },
    },
    required: ["point", "title", "parts", "needs"],
  },
} as unknown as Tool;
export const LINE_TOOL = {
  name: "write_line",
  description: "The line, rewritten.",
  input_schema: {
    type: "object",
    properties: {
      mean: str(
        "First, what he is getting at, explained in full to someone who knows nothing about it.",
      ),
      say: str("What he says out loud, short and plain."),
      rests: RESTS,
    },
    required: ["mean", "say", "rests"],
  },
} as unknown as Tool;

const lengthWords = (m: number) =>
  m ? `about ${m} minutes, clips and lines together` : "your choice";

const TONE_WORDS: Record<Tone, string> = {
  straight: "measured and direct, no jokes, no sarcasm",
  explain:
    "plain and calm, telling somebody what is going on; he says what he makes of it where the facts carry it",
  edge: "sharp and dry, with a cutting line where it is earned, said plainly so nobody takes it for agreement; no name-calling",
  roast:
    "comedy: mock the dodge, the slip-up, the absurd answer; petty is allowed, every joke is plainly a joke, and the facts stay facts",
};

/** Who speaks in a clip, in order, by the first words of each turn. */
function speakers(c: ClipRow): string {
  const turns = parse<Array<{ name?: string; speaker?: string; role?: string; text?: string }>>(
    c.turns,
    [],
  );
  return turns
    .slice(0, 14)
    .map((t) => {
      const who = [t.name || t.speaker, t.role].filter(Boolean).join(", ");
      const first = (t.text ?? "").split(/\s+/).slice(0, 7).join(" ");
      return who && first ? `${who} ("${first}...")` : "";
    })
    .filter(Boolean)
    .join("; ");
}

export function materialText(
  clips: ClipRow[],
  sources: Source[],
  o: { story: string; take?: string; minutes?: number; tone?: Tone },
  heard?: Heard,
): string {
  return [
    o.story ? `THE STORY: ${o.story}` : "",
    o.take ? `HIS TAKE: ${o.take}` : "",
    `LENGTH: ${lengthWords(o.minutes ?? 0)}`,
    `TONE: ${TONE_WORDS[o.tone ?? "edge"]}`,
    `THE CLIPS\n${clips
      .map((c, i) => {
        const who = speakers(c);
        return `CLIP ${i + 1}: ${clipHeadline(c)}\n${c.day}, ${c.source_title}, ${Math.round(clipLength(c))} seconds${c.dek ? `\n${c.dek}` : ""}${who ? `\nWho speaks: ${who}` : ""}\n${saidIn(
          c,
          heard,
        )
          .map((s, k) => `${k + 1}. (${s.t0.toFixed(0)} s) ${s.text}`)
          .join("\n")}`;
      })
      .join("\n\n")}`,
    `THE SOURCES\n${sources.map((s, i) => `[${i + 1}] ${s.title}\n${s.text}`).join("\n\n") || "None. Use only what is said in the clips."}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Who says what in a turn (stack.ts), or the date it puts up. */
export const turnWords = (p: TurnPart): string =>
  p.shot.kind === "card"
    ? `a date on screen: ${[p.shot.card?.big, p.shot.card?.small].filter(Boolean).join(". ")}`
    : saidBy(p.shot)
        .map((x) => `${x.speaker || "someone"}: ${x.text}`)
        .join(" / ");

/** The script as it stands, for it to change. */
export function scriptText(
  plan: StackPlan,
  clips: ClipRow[],
  recorded: Set<string>,
  heard?: Heard,
): string {
  return plan.parts
    .map((p) => {
      if (p.kind === "you")
        return `[${p.id}] CHRIS${recorded.has(p.id) ? " (recorded)" : ""}, ${p.look}: ${p.say || "(nothing written yet)"}`;
      if (p.kind === "turn") return `[${p.id}] A SHORT TURN, ${turnWords(p) || "nothing said"}`;
      const n = clips.findIndex((c) => c.id === p.clip);
      const c = clips[n];
      if (!c) return `[${p.id}] a clip that is gone`;
      const all = saidIn(c, heard);
      const at = playing(all, p.from, p.to);
      return `[${p.id}] CLIP ${n + 1}, sentences ${at ? `${at[0]} to ${at[1]}` : "all"}: ${
        at
          ? all
              .slice(at[0] - 1, at[1])
              .map((s) => s.text)
              .join(" ")
          : ""
      }`;
    })
    .join("\n");
}

// ---- what comes back ------------------------------------------------------------------

const tidy = (s: unknown, most: number) =>
  String(s ?? "")
    .replace(/\s+/g, " ")
    .replace(/\s+[—–]\s+/g, ", ")
    .trim()
    .slice(0, most);

/** What a line rests on, kept when the words are in the source it names. */
export function restsOf(raw: unknown, sources: Source[]): Rest[] {
  const out: Rest[] = [];
  for (const x of Array.isArray(raw) ? raw.slice(0, 5) : []) {
    const o = (x ?? {}) as { source?: unknown; quote?: unknown };
    const s = sources[Number(o.source) - 1];
    const quote = tidy(String(o.quote ?? "").replace(/^["“]|["”]$/g, ""), 500);
    if (!s || quote.length < 8 || !plain(s.text).includes(plain(quote))) continue;
    if (!out.some((r) => r.url === s.url && r.quote === quote))
      out.push({ quote, title: s.title.slice(0, 160), url: s.url });
  }
  return out;
}

/** What stands before and after words on the page they come from, back to where
 *  a sentence starts and on to where one ends. Nothing when the page is not plain
 *  writing there. Pure. */
export function contextOf(page: string, quote: string): { before?: string; after?: string } {
  const ws = quote.match(/[\p{L}\p{N}]+/gu) ?? [];
  if (!ws.length) return {};
  const at = new RegExp(ws.join("[^\\p{L}\\p{N}]+"), "iu").exec(page);
  if (!at) return {};
  const one = (t: string) => t.replace(/\s+/g, " ").trim();
  const read = (t: string) => t.length > 12 && !/https?:|[|#*_[\]{}<>]|\.\.\./.test(t);
  const back = page.slice(Math.max(0, at.index - 240), at.index);
  const start = [...back.matchAll(/[.!?]["”’)]?\s+(?=[\p{Lu}(“"])|\n{2,}/gu)].at(-1);
  const before = one(
    start
      ? back.slice(start.index + start[0].length)
      : at.index <= 240
        ? back
        : back.replace(/^\S*\s/, ""),
  );
  const next = page.slice(at.index + at[0].length, at.index + at[0].length + 240);
  const stop = /[.!?]["”’)]?(?=\s|$)|\n{2,}/u.exec(next);
  const after = one(stop ? next.slice(0, stop.index + stop[0].length) : next.replace(/\s\S*$/, ""));
  return {
    ...(read(before) ? { before: start || at.index <= 240 ? before : `… ${before}` } : {}),
    ...(read(after) || /^[.!?]["”’)]?$/.test(after)
      ? { after: stop || next.length < 240 ? after : `${after} …` }
      : {}),
  };
}

/** What a line puts on screen, kept only when every figure in it, or every word
 *  of it, is in a source or was said in a clip. Pure. */
export function shownBy(raw: unknown, sources: Source[], said: string): Show | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const s = cleanShow(
    o.kind === "timeline" && o.dates
      ? { ...o, items: o.dates }
      : (o.kind === "cross" || o.kind === "fork") && o.sides
        ? { ...o, items: o.sides }
        : raw,
  );
  const from = (text: string) => sources.find((x) => plain(x.text).includes(plain(text)));
  const spoken = (text: string) => plain(said).includes(plain(text));
  if (s?.kind === "quote") {
    const page = from(s.quote);
    return page ? { ...s, ...contextOf(page.text, s.quote) } : null;
  }
  if (s?.kind === "said") return spoken(s.quote) ? s : null;
  if (s?.kind === "versus") return spoken(s.left.text) && from(s.right.text) ? s : null;
  const have = sources.map((x) => ({ claim: x.title, quote: x.text, url: x.url }));
  if (s?.kind === "timeline") {
    const all = s.items.map((i) => `${i.when} ${i.text}`).join(" . ");
    if (looseFigures(all, [...have, { claim: "", quote: said, url: "" }]).length) return null;
    // Each year has to be in what was read: a figure check lets years by.
    const known = `${said} ${have.map((x) => `${x.claim} ${x.quote}`).join(" ")}`;
    if (
      s.items.some((i) =>
        (i.when.match(/\b(?:1[6-9]|20)\d\d\b/g) ?? []).some((y) => !known.includes(y)),
      )
    )
      return null;
    if (!s.items.some((i) => i.hot))
      s.items = s.items.map((i, k) => (k === s.items.length - 1 ? { ...i, hot: true } : i));
    return s;
  }
  if (s?.kind === "split" || s?.kind === "cross" || s?.kind === "fork") {
    const rows = [...(s.kind === "split" ? s.parts : []), ...s.items];
    const all = [s.title, ...rows.flatMap((i) => [i.label, i.text])].join(" . ");
    if (looseFigures(all, [...have, { claim: "", quote: said, url: "" }]).length) return null;
    if (s.kind === "split") {
      // The cut has to fall where its two figures say it does.
      const [a, b] = s.parts.map((p) =>
        Number(/[\d,]+(?:\.\d+)?/.exec(p.text)?.[0]?.replace(/,/g, "") ?? Number.NaN),
      ) as [number, number];
      if (!(a > 0 && b > 0)) return null;
      s.share = a / (a + b);
    }
    if (s.items.length > 1 && !s.items.some((i) => i.hot))
      Object.assign(s.items.at(-1) as object, { hot: true });
    return s;
  }
  if (s?.kind !== "chart") return null;
  if (
    looseFigures(s.items.map((i) => i.text).join(" . "), [
      ...have,
      { claim: "", quote: said, url: "" },
    ]).length
  )
    return null;
  // The bar has to be as long as the number beside it says.
  const n = s.items.map((i) => Number(/-?[\d,]+(?:\.\d+)?/.exec(i.text)?.[0]?.replace(/,/g, "")));
  if (n.some((v) => !Number.isFinite(v))) return null;
  const by = s.items.map((i, k) => i.value / (n[k] || 1));
  if (s.items.length > 1 && by.some((b) => Math.abs(b / (by[0] || 1) - 1) > 0.02)) {
    const units = s.items.map(
      (i) => /trillion|billion|million|%/i.exec(i.text)?.[0]?.toLowerCase() ?? "",
    );
    if (new Set(units).size < 2) s.items = s.items.map((i, k) => ({ ...i, value: n[k] as number }));
  }
  const most = Math.max(...s.items.map((i) => i.value));
  if (!s.items.some((i) => i.hot) && s.items.length > 1)
    s.items = s.items.map((i, k) =>
      i.value === most && k === 0 ? i : k === s.items.length - 1 ? { ...i, hot: true } : i,
    );
  return s;
}

/** Turns that were in the video and are not in the new parts, put back after the
 *  part they followed. Pure. */
export function withTurns(had: StackPart[], now: StackPart[]): StackPart[] {
  const out = [...now];
  had.forEach((p, i) => {
    if (p.kind !== "turn" || out.some((x) => x.id === p.id)) return;
    const before = had
      .slice(0, i)
      .filter((x) => out.some((y) => y.id === x.id))
      .pop();
    out.splice(before ? out.findIndex((x) => x.id === before.id) + 1 : 0, 0, p);
  });
  return out;
}

/** The parts as the model gave them, checked against the clips it was shown.
 *  Pure. */
/** Whether what he says next can be read as one line with what came before it. */
const oneLine = (last: YouPart, say: string, show: YouPart["show"] | null) =>
  `${last.say} ${say}`.split(/\s+/).length <= 60 &&
  (!show || !last.show || JSON.stringify(show) === JSON.stringify(last.show));

export function readScript(
  raw: Array<Record<string, unknown>>,
  clips: ClipRow[],
  sources: Source[],
  had: StackPart[] = [],
  heard?: Heard,
  /** He reads it on camera: two lines of his in a row are one, so he is not seen to
   *  jump, unless each has something of its own on screen or it would be too long
   *  to say in one go. */
  spoken = false,
): StackPart[] {
  const out: StackPart[] = [];
  const used = new Set<string>();
  const add = (p: StackPart) => {
    used.add(p.id);
    out.push(p);
  };
  for (const x of raw.slice(0, MAX_STACK_PARTS)) {
    const why = tidy(x.why, 200);
    if (x.kind === "same") {
      const p = had.find((q) => q.id === x.id && !used.has(q.id));
      if (p) add(p);
      continue;
    }
    if (x.kind === "clip") {
      const c = clips[Number(x.clip) - 1];
      if (!c) continue;
      const s = saidIn(c, heard);
      const [first, last] = [Number(x.first) || 1, Number(x.last) || s.length];
      const at = stretchOf(s, Math.max(1, first), Math.min(s.length, last), clipLength(c));
      if (!at || at.to - at.from < 0.8) continue;
      const twin = (p: StackPart): p is ClipPart =>
        p.kind === "clip" &&
        p.clip === c.id &&
        Math.abs(p.from - at.from) < 0.3 &&
        Math.abs(p.to - at.to) < 0.3;
      if (out.some(twin)) continue;
      const kept = had.find((p) => twin(p) && !used.has(p.id));
      const who = tidy(x.who, 60);
      add(
        kept ?? {
          id: partId(),
          kind: "clip",
          clip: c.id,
          ...at,
          ...(who ? { who } : {}),
          ...(why ? { why } : {}),
        },
      );
      continue;
    }
    const say = tidy(x.say, 1500);
    if (!say) continue;
    const look: Look = LOOKS.includes(x.look as Look) ? (x.look as Look) : "pause";
    const rests = restsOf(x.rests, sources);
    const show = look === "show" ? shownBy(x.show, sources, heardIn(clips)) : null;
    const alts = (Array.isArray(x.other) ? x.other : [])
      .map((v) => tidy(v, 600))
      .filter((v) => v && v !== say)
      .slice(0, 3);
    const kept = had.find((p) => p.kind === "you" && p.say === say && !used.has(p.id));
    const last = out.at(-1);
    // Said straight after another line of his: one line, one recording.
    if (
      !kept &&
      last?.kind === "you" &&
      !had.some((p) => p.id === last.id) &&
      (!spoken || oneLine(last, say, show))
    ) {
      last.say = `${last.say} ${say}`;
      last.wrote = last.say;
      if (spoken) {
        // The other ways to say it were for half of what it is now.
        last.alts = [];
        if (show && !last.show) Object.assign(last, { look: "show", show });
      }
      if (rests.length) last.rests = [...(last.rests ?? []), ...rests];
      continue;
    }
    add(
      kept ?? {
        id: partId(),
        kind: "you",
        say,
        wrote: say,
        ...(alts.length ? { alts } : {}),
        look: look === "show" && !show ? "pause" : look,
        ...(show ? { show } : {}),
        ...(rests.length ? { rests } : {}),
        ...(why ? { why } : {}),
      },
    );
  }
  return out;
}

/** Every line heard once by someone given only what a viewer hears. One that had
 *  to be worked out is said more plainly, unless that brought in a figure the
 *  line and its sources do not have. */
async function hearCold(
  env: Env,
  stream: StreamFn,
  id: string,
  parts: StackPart[],
  clips: ClipRow[],
  sources: Source[],
  recorded: Set<string>,
  heard?: Heard,
): Promise<{ cents: number }> {
  const got = await ask(
    { env, stream, draftId: id },
    { ...WRITER, effort: "medium" },
    LISTEN_HOW,
    LISTEN_TOOL as unknown as Tool,
    heardText(parts, (p) => {
      if (p.kind === "turn") return turnWords(p);
      const c = p.kind === "clip" ? clips.find((x) => x.id === p.clip) : undefined;
      if (!c || p.kind !== "clip") return "";
      const all = saidIn(c, heard);
      const at = playing(all, p.from, p.to);
      return (at ? all.slice(at[0] - 1, at[1]) : all).map((x) => x.text).join(" ");
    }),
  );
  const mine = parts.filter((p): p is YouPart => p.kind === "you");
  const said = heardIn(clips);
  for (const x of listAt(got.input, "lines")) {
    const p = mine[Number(x.line) - 1];
    const back = tidy(x.comment, 300);
    if (p && back) p.back = { say: back, ...(x.beaten === true ? { beaten: true } : {}) };
    const say = tidy(x.say, 1500);
    if (!p || x.clear === true || say.length < 4 || recorded.has(p.id)) continue;
    const from: Backing[] = [
      { claim: "", quote: `${p.say} ${said}`, url: "" },
      ...sources.map((s) => ({ claim: s.title, quote: s.text, url: s.url })),
    ];
    if (looseFigures(say, from).length) continue;
    p.say = say;
    p.wrote = say;
  }
  return { cents: got.cents };
}

/** What he should look at in a line before he says it: a figure nothing gives,
 *  and words in quotation marks nobody said. Pure. */
export function checksOn(p: YouPart, heard: string): string[] {
  const rests: Backing[] = (p.rests ?? []).map((r) => ({
    claim: r.title,
    quote: r.quote,
    url: r.url,
  }));
  // "Section 107" and "Bill C-39" are names, not figures.
  const say = p.say.replace(
    /\b(sections?|clauses?|bills?|articles?|parts?|chapters?|schedules?|subsections?)\s+(?:[A-Z]-?)?\d[\d.]*/gi,
    "$1",
  );
  const out = looseFigures(say, [...rests, { claim: "", quote: heard, url: "" }]).map(
    (n) => `Nothing here gives the figure ${n}.`,
  );
  const all = plain(`${heard} ${rests.map((r) => r.quote).join(" ")}`).replace(
    /[^\p{L}\p{N} ]/gu,
    "",
  );
  // Paired in order, so what stands between two quotations is not one.
  for (const m of p.say.matchAll(/“([^”]*)”|"([^"]*)"/g)) {
    const said = (m[1] ?? m[2] ?? "").trim();
    const q = plain(said)
      .replace(/[^\p{L}\p{N} ]/gu, "")
      .trim();
    if (q.length >= 12 && !all.includes(q)) out.push(`Nobody in it says “${said}” word for word.`);
  }
  return out;
}

/** Everything said in the clips of a video, for checking a line against. */
export const heardIn = (clips: Iterable<ClipRow>): string =>
  [...clips]
    .map(
      (c) =>
        `${c.day} ${clipHeadline(c)} ${clipCues(c)
          .map((q) => q.text)
          .join(" ")}`,
    )
    .join(" ");

// ---- writing it -------------------------------------------------------------------------

export interface WriteArgs {
  take?: string;
  minutes?: number;
  tone?: Tone;
  /** What he wants changed. */
  change?: string;
  /** Look up what the last one said was missing, and use it. */
  web?: boolean;
}

/** About what one costs, for the buttons. */
export const WRITE_CENTS = 25;
export const LINE_CENTS = 5;
/** One to read into a microphone: what it says is checked before it is written. */
export const SAY_CENTS = 55;

const WRITER = { model: OPUS, price: OPUS_PRICE };

export async function writeScript(
  env: Env,
  id: string,
  a: WriteArgs,
  stage: (s: string, pct: number) => unknown = () => {},
  o: { stream?: StreamFn; look?: Lookup } = {},
): Promise<{ ok: boolean; line: string }> {
  const r = await stackById(env, id);
  if (!r) return { ok: false, line: "That video is gone." };
  const plan = planOf(r);
  // Somebody else's video is gone through line by line instead (answer.ts).
  if (plan.on) {
    const { checkLines } = await import("./answer");
    return checkLines(env, id, a, stage, o);
  }
  const before = plan.note;
  const take = a.take ?? before?.take ?? "";
  const minutes = a.minutes ?? before?.minutes ?? 0;
  const tone = a.tone ?? (TONES.find((t) => t === before?.tone) as Tone | undefined) ?? "edge";
  const keep = { take, minutes, tone };
  const fail = async (line: string) => {
    await writeParts(env, id, null, {
      ...(before ?? { point: "", needs: [], cents: 0 }),
      ...keep,
      error: line,
    });
    return { ok: false, line };
  };
  try {
    await loadStoredKey(env);
    const stream = o.stream ?? (await anthropicStream(env));
    if (!stream) return fail("Claude is not connected. Add a key in Settings.");
    await stage("Reading the clips", 8);
    const clips = await clipsFor(env, plan, take || plan.title);
    const turns = turnParts(plan);
    if (!clips.length && !turns.length)
      return fail("No clip on this has its words yet. Pick another story, or add a clip first.");
    await stage(`Listening to ${clips.length} ${clips.length === 1 ? "clip" : "clips"}`, 10);
    const heard = await hearClips(env, clips, r.token);
    const sources = await sourcesFor(env, clips);
    let cents = 0;
    if (plan.spoken && !a.change && !a.web && clips.length) {
      await stage("Working out what to check", 14);
      const said = clips
        .slice(0, 6)
        .map(
          (c, i) =>
            `CLIP ${i + 1}: ${clipHeadline(c)}, ${c.day}\n${saidIn(c, heard)
              .map((s) => s.text)
              .join(" ")}`,
        )
        .join("\n\n");
      const q = await ask(
        { env, stream, draftId: id },
        { ...WRITER, effort: "medium" },
        CHECK_HOW,
        CHECK_TOOL as unknown as Tool,
        `${take ? `WHAT HE THINKS: ${take}\n\n` : ""}${said}`,
      );
      cents += q.cents;
      await stage("Looking it up", 20);
      const w = await lookUp(
        env,
        listAt(q.input, "checks")
          .map((n) => ({ fact: tidy(n.fact, 240), search: tidy(n.search, 160) }))
          .filter((n) => n.fact && n.search),
        o.look ?? { search: webSearch, read: readPage, find: claudeFind(stream) },
        5,
      );
      sources.push(...w.sources);
      cents += w.cents;
    }
    if (a.web && before?.needs.length) {
      await stage("Looking up what was missing", 22);
      const w = await lookUp(
        env,
        before.needs,
        o.look ?? { search: webSearch, read: readPage, find: claudeFind(stream) },
      );
      sources.push(...w.sources);
      cents += w.cents;
    }
    // Facts a line of his already rests on stay there to be used.
    for (const p of plan.parts)
      if (p.kind === "you")
        for (const x of p.rests ?? [])
          if (!sources.some((s) => plain(s.text).includes(plain(x.quote))))
            sources.push({ title: x.title, url: x.url, text: `"${x.quote}"` });
    const written = plan.parts.some((p) => p.kind === "you" && p.say);
    const recorded = new Set(stackTakes(r).map((t) => t.part));
    const change = a.change?.trim()
      ? a.change.trim().slice(0, 1200)
      : a.web
        ? "Use the new sources where they make a line stronger or more exact. Change only the lines they change."
        : "";
    const now =
      change && written
        ? `CURRENT SCRIPT\nTitle: ${plan.title}\n${scriptText(plan, clips, recorded, heard)}\n\nWHAT HE WANTS CHANGED: ${change}`
        : recorded.size || turns.length
          ? `CURRENT SCRIPT\n${scriptText(plan, clips, recorded, heard)}\n\nWHAT HE WANTS CHANGED: Write it afresh, keeping the parts marked recorded and every short turn, by its id.`
          : change
            ? `HE ALSO ASKS: ${change}`
            : "";
    const his = await hisChanges(env);
    await stage(`Writing it from ${clips.length} ${clips.length === 1 ? "clip" : "clips"}`, 28);
    const got = await ask(
      { env, stream, draftId: id },
      { ...WRITER, effort: "high" },
      !plan.spoken ? WRITE_HOW : tone === "explain" ? EXPLAIN_HOW : SAY_HOW,
      WRITE_TOOL,
      `${materialText(clips, sources, { story: plan.story, ...keep }, heard)}${his ? `\n\n${his}` : ""}${now ? `\n\n${now}` : ""}`,
    );
    cents += got.cents;
    await spend(env, "claude-video-script", cents).catch(() => {});
    const back = readScript(
      listAt(got.input, "parts"),
      clips,
      sources,
      plan.parts,
      heard,
      !!plan.spoken,
    );
    // Turns are his to take out: any left out unasked go back where they were.
    const parts = change ? back : withTurns(plan.parts, back);
    if (plan.spoken) {
      await stage("Hearing it the way a viewer would", 86);
      const h = await hearCold(env, stream, id, parts, clips, sources, recorded, heard).catch(
        () => ({ cents: 0 }),
      );
      cents += h.cents;
      await spend(env, "claude-video-script", h.cents).catch(() => {});
    }
    // A video of his opens on him (2026-12-31, "there should be always me at
    // the beginning"), or on a few seconds of somebody with him straight after
    // (2027-01-01, "maybe start at least with a short clip"). With nothing
    // written for it, the point itself opens.
    const cold =
      parts[0]?.kind === "clip" && parts[0].to - parts[0].from <= 8 && parts[1]?.kind === "you";
    if (plan.spoken && parts.length && parts[0]?.kind !== "you" && !cold) {
      const say = tidy(got.input.point, 400);
      parts.unshift({ id: partId(), kind: "you", say, wrote: say, look: "pause" });
    }
    const mine = parts.filter((p) => p.kind === "you").length;
    if (!mine || mine === parts.length)
      return fail("What came back had no clips or no lines in it. Try again.");
    const title = tidy(got.input.title, 120);
    await writeParts(
      env,
      id,
      parts,
      {
        ...keep,
        point: tidy(got.input.point, 400),
        needs: listAt(got.input, "needs")
          .map((n) => ({ fact: tidy(n.fact, 240), search: tidy(n.search, 160) }))
          .filter((n) => n.fact && n.search)
          .slice(0, 3),
        cents: Math.round(((before?.cents ?? 0) + cents) * 10) / 10,
        on: ottawaDay(),
      },
      // A title he has typed himself stays.
      !written && title && ["", plan.story, "A new video", take.slice(0, 80)].includes(plan.title)
        ? title
        : undefined,
    );
    if (plan.spoken) {
      const { enqueue } = await import("./jobs");
      await enqueue(env, "ready", id, "Getting the clips ready", { page: `/admin/say/${id}` });
    }
    return {
      ok: true,
      line: `Written: ${parts.length - mine} clips and ${mine} lines for you (${Math.round(cents)} cents).`,
    };
  } catch (e) {
    return fail(`The script was not written: ${(e as Error).message.slice(0, 200)}`);
  }
}

/** One line said another way, or as he asks. */
export async function writeLine(
  env: Env,
  id: string,
  part: string,
  change: string,
  o: { stream?: StreamFn } = {},
): Promise<{ ok: boolean; line: string; part?: string }> {
  const r = await stackById(env, id);
  if (!r) return { ok: false, line: "That video is gone." };
  const plan = planOf(r);
  const p = plan.parts.find((x): x is YouPart => x.id === part && x.kind === "you");
  if (!p) return { ok: false, line: "That line is gone." };
  await loadStoredKey(env);
  const stream = o.stream ?? (await anthropicStream(env));
  if (!stream) return { ok: false, line: "Claude is not connected. Add a key in Settings." };
  const clips: ClipRow[] = [];
  for (const x of plan.parts)
    if (x.kind === "clip" && !clips.some((c) => c.id === x.clip)) {
      const c = await clipById(env, x.clip);
      if (c) clips.push(c);
    }
  const sources = await sourcesFor(env, clips);
  for (const x of p.rests ?? [])
    if (!sources.some((s) => plain(s.text).includes(plain(x.quote))))
      sources.push({ title: x.title, url: x.url, text: `"${x.quote}"` });
  const his = await hisChanges(env);
  const got = await ask(
    { env, stream, draftId: id },
    { ...WRITER, effort: "medium" },
    LINE_HOW,
    LINE_TOOL,
    `${p.mark ? `HE IS ANSWERING: “${p.mark.quote}”\nWHAT IS WRONG WITH IT: ${p.mark.name || p.mark.kind}\n` : ""}THE POINT: ${plan.note?.point ?? plan.title}\nTONE: ${TONE_WORDS[(plan.note?.tone as Tone) ?? "edge"] ?? TONE_WORDS.edge}\n\nTHE SCRIPT\n${scriptText(plan, clips, new Set(), await heardClips(env, clips))}\n\nTHE SOURCES\n${sources.map((s, i) => `[${i + 1}] ${s.title}\n${s.text}`).join("\n\n") || "None."}${his ? `\n\n${his}` : ""}\n\nTHE LINE TO REWRITE: [${p.id}] ${p.say || "(nothing written yet)"}\n\nWHAT HE ASKS FOR: ${change.trim().slice(0, 600) || "Say it another way."}`,
  );
  await spend(env, "claude-video-script", got.cents).catch(() => {});
  const say = tidy(got.input.say, 1500);
  if (!say) return { ok: false, line: "Nothing came back. Try again." };
  // A new id, so what he recorded for the old words is not taken for these.
  const { rests: _old, ...rest } = p;
  const rests = restsOf(got.input.rests, sources);
  const made: YouPart = {
    ...rest,
    id: partId(),
    say,
    wrote: say,
    ...(rests.length ? { rests } : {}),
  };
  const now = await stackById(env, id);
  if (!now) return { ok: false, line: "That video is gone." };
  const parts = planOf(now).parts.map((x) => (x.id === part ? made : x));
  await writeParts(env, id, parts, {
    ...(plan.note ?? { point: "", needs: [], cents: 0 }),
    cents: Math.round(((plan.note?.cents ?? 0) + got.cents) * 10) / 10,
  });
  return { ok: true, line: "Rewritten.", part: made.id };
}

/** A video begun from a story, a subject or one clip, and handed to the
 *  writer. */
export async function begin(
  env: Env,
  o: { story?: string; clip?: string } & WriteArgs,
): Promise<{ ok: boolean; line: string; id?: string }> {
  const { newStack } = await import("./stack");
  const story = (o.story ?? "").trim();
  const about = (o.take ?? "").trim();
  if (!story && !o.clip && !about)
    return { ok: false, line: "Pick a story, or say what it is about." };
  const c = o.clip ? await clipById(env, o.clip) : null;
  const { id } = await newStack(env, {
    title: story || (c ? clipHeadline(c) : about.slice(0, 80)),
    story,
    parts: c ? [{ kind: "clip", clip: c.id }] : [],
  });
  await queueWrite(env, id, o);
  return { ok: true, line: "Being written.", id };
}

export async function queueWrite(env: Env, id: string, a: WriteArgs): Promise<void> {
  const { enqueue } = await import("./jobs");
  const row = await stackById(env, id);
  const r = row ? planOf(row) : null;
  await enqueue(
    env,
    "script",
    id,
    a.change || a.web ? "Changing the script" : "Writing what you say",
    {
      page: r?.spoken ? `/admin/say/${id}` : `/admin/videos/${id}`,
      args: a as Record<string, unknown>,
    },
  );
}
