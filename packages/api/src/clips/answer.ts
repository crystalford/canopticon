// Answering somebody else's video in the Studio (2026-12-27, the author:
// "whatever video we apply it to, it will break up what they're saying, and
// then it will give me the slot for me to basically respond"). It is a way to
// begin a video in the one editor (stack.ts), not a tool of its own: a link is
// pasted, his computer fetches the video, and the whole of it becomes a clip he
// alone can see. Its words are laid out as numbered sentences, and each one he
// answers becomes a stretch of it with him after. He picks the lines himself,
// Claude goes through it line by line on a button, or Claude does the same in a
// chat through the private address (stack-mcp.ts).
//
// Learnt from the first one, made by hand that day, and held by code where it
// can be:
//  - only the lines worth answering play; the rest is there to read;
//  - a line is answered whole. What plays is always whole sentences, so nobody
//    can say theirs was cut short;
//  - whose words they are: a person quoting someone else is not answered as if
//    they said it;
//  - the strongest reply they could make is kept beside his line, for him;
//  - his line is held to the test he puts to theirs. A figure nothing gives, a
//    quotation nobody said, and "every", "never" or "nobody" are pointed out
//    before he records them.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { type StreamFn, anthropicStream } from "../write/agent";
import { OPUS_PRICE, readPage, webSearch } from "../write/engines";
import { OPUS } from "../write/models";
import { ask, listAt } from "../write/points";
import { loadStoredKey } from "../write/stored-key";
import { SITE, clipCues, clipLength, wordCues } from "./commentary";
import { type ClipRow, clipById } from "./data";
import { type Look as Lookup, claudeFind, plain } from "./record";
import {
  type Answering,
  type ClipPart,
  MARK_KINDS,
  type Mark,
  type MarkKind,
  type Rest,
  type StackPart,
  type StackPlan,
  type YouPart,
  newStack,
  partId,
  planOf,
  setAnswering,
  stackById,
  stackTakes,
  writeParts,
} from "./stack";
import { TALK } from "./talk";
import { newId, ottawaDay, spend, video } from "./watch";
import {
  type Sentence,
  type Source,
  hearClips,
  lookUp,
  playing,
  restsOf,
  saidIn,
  stretchOf,
} from "./writer";

type Fetch = typeof fetch;

/** The longest stretch taken whole. */
export const MAX_ANSWER_S = 1200;
/** About what going through one costs, for the button. */
export const ANSWER_CENTS = 45;
const MOST_ANSWERS = 16;

// ---- what plays --------------------------------------------------------------------

export type Play = "answered" | "all";

/** The parts for a set of answers: their lines in the order they were said,
 *  each followed by him. "answered" plays only those lines; "all" plays the
 *  whole video and stops at each. What was added by hand (another clip, a line
 *  that answers nothing in particular) keeps its place after the answer it
 *  followed. Pure. */
export function partsFor(
  parts: StackPart[],
  clip: string,
  length: number,
  play: Play,
): StackPart[] {
  const isAnswer = (p: StackPart): p is YouPart & { mark: Mark } =>
    p.kind === "you" && !!p.mark && p.mark.to > p.mark.from;
  const head: StackPart[] = [];
  const tail = parts.filter((p) => p.kind === "you" && p.last);
  const groups: Array<{ you: YouPart & { mark: Mark }; after: StackPart[] }> = [];
  for (const p of parts) {
    if (tail.includes(p)) continue;
    if (isAnswer(p)) groups.push({ you: p, after: [] });
    else if (p.kind === "clip" && p.clip === clip) continue;
    else (groups.at(-1)?.after ?? head).push(p);
  }
  groups.sort((a, b) => a.you.mark.to - b.you.mark.to || a.you.mark.from - b.you.mark.from);
  // A clip part that already plays the same stretch keeps its id, and with it
  // his camera if he recorded while it played.
  const had = parts.filter((p): p is ClipPart => p.kind === "clip" && p.clip === clip);
  const used = new Set<string>();
  const stretch = (from: number, to: number): ClipPart => {
    const kept = had.find(
      (p) => !used.has(p.id) && Math.abs(p.from - from) < 0.005 && Math.abs(p.to - to) < 0.005,
    );
    if (kept) used.add(kept.id);
    return kept ?? { id: partId(), kind: "clip", clip, from, to };
  };
  const out: StackPart[] = [...head];
  let at = 0;
  for (const g of groups) {
    const from = play === "all" ? at : g.you.mark.from;
    // Two answers to the same line: it plays once.
    if (g.you.mark.to - from > 0.3) out.push(stretch(from, g.you.mark.to));
    out.push(g.you, ...g.after);
    at = Math.max(at, g.you.mark.to);
  }
  if ((play === "all" || !groups.length) && length - at > 0.5) out.push(stretch(at, length));
  return [...out, ...tail];
}

export interface AnswerIn {
  first: number;
  last: number;
  kind?: unknown;
  /** What is wrong with it, in a word or two ("Slippery slope"). */
  name?: unknown;
  say?: unknown;
  /** The strongest reply they could make. */
  back?: unknown;
  why?: unknown;
  rests?: Rest[];
}

const tidy = (s: unknown, most: number) =>
  String(s ?? "")
    .replace(/\s+/g, " ")
    .replace(/\s+[—–]\s+/g, ", ")
    .trim()
    .slice(0, most);
const kindOf = (v: unknown): MarkKind =>
  MARK_KINDS.includes(v as MarkKind) ? (v as MarkKind) : "claim";

/** The answers as given, put on the sentences they name: the words and the
 *  times are the transcript's, whatever was sent. What names no real sentence
 *  is left out and said. Pure. */
export function readAnswers(
  raw: AnswerIn[],
  said: Sentence[],
  length: number,
): { answers: YouPart[]; wrong: string[] } {
  const answers: YouPart[] = [];
  const wrong: string[] = [];
  for (const [i, x] of raw.slice(0, MOST_ANSWERS).entries()) {
    const first = Math.round(Number(x.first));
    const last = Math.round(Number(x.last) || first);
    const at = first >= 1 && last <= said.length ? stretchOf(said, first, last, length) : null;
    if (!at) {
      wrong.push(
        `Answer ${i + 1}: there is no line ${first}${last === first ? "" : ` to ${last}`}.`,
      );
      continue;
    }
    const back = tidy(x.back, 400);
    const why = tidy(x.why, 200);
    answers.push({
      id: partId(),
      kind: "you",
      say: tidy(x.say, 1500),
      look: "pause",
      mark: {
        kind: kindOf(x.kind),
        name: tidy(x.name, 40),
        quote: said
          .slice(first - 1, last)
          .map((s) => s.text)
          .join(" "),
        ...at,
        ...(back ? { back } : {}),
      },
      ...(x.rests?.length ? { rests: x.rests } : {}),
      ...(why ? { why } : {}),
    });
  }
  return { answers, wrong };
}

/** The parts with new answers in them. One he has recorded stays, and so does
 *  one he wrote himself on a line the new ones leave alone. Pure. */
export function withAnswers(
  parts: StackPart[],
  made: YouPart[],
  recorded: ReadonlySet<string>,
  afresh: boolean,
): StackPart[] {
  const over = (a?: Mark, b?: Mark) =>
    !!a && !!b && Math.min(a.to, b.to) - Math.max(a.from, b.from) > 0.3;
  const stays = (p: StackPart) =>
    p.kind !== "you" ||
    !p.mark ||
    recorded.has(p.id) ||
    (!afresh && !made.some((m) => over(m.mark, p.mark)));
  const kept = parts.filter(stays);
  const add = made.filter(
    (m) => !kept.some((p) => p.kind === "you" && recorded.has(p.id) && over(p.mark, m.mark)),
  );
  return [...kept, ...add];
}

/** Words in a line of his that claim more than one video can show. They are
 *  the first thing the other person would answer. Pure. */
export function overreach(say: string): string[] {
  const his = say.replace(/“[^”]*”|"[^"]*"/g, " ");
  const found = his.match(
    /\b(every(?:one|body|(?: single)(?: one)?)|always|never|nobody|no one|proves?|obviously|completely|totally)\b/gi,
  );
  const words = [...new Set((found ?? []).map((w) => w.toLowerCase()))].slice(0, 3);
  return words.length
    ? [
        `You say ${words.map((w) => `“${w}”`).join(" and ")}. If there is one exception, they will use it.`,
      ]
    : [];
}

// ---- getting it ready ----------------------------------------------------------------

/** Whose it is and where, as it is written on the picture. */
export const creditOf = (source: string, id: string) =>
  `${source.replace(/^web:/, "").replace(/^@/, "")}, ${id.startsWith("tt:") ? "TikTok" : "YouTube"}`;

/** Begin from a link. */
export async function startAnswer(
  env: Env,
  link: string,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string; id?: string }> {
  const { linkSource } = await import("./find");
  const source = linkSource(link.trim());
  if (!source || !/^(yt|tt):/.test(source))
    return {
      ok: false,
      line: "Paste the full link to a YouTube or TikTok video. A short TikTok link has to be opened first, then copied from the address bar.",
    };
  const had = await one<{ id: string }>(
    env.DB,
    "SELECT id FROM clip_commentaries WHERE kind = 'stack' AND out_id IS NULL AND json_extract(plan, '$.on.source') = ? ORDER BY created_at DESC LIMIT 1",
    [source],
  ).catch(() => null);
  if (had) return { ok: true, line: "You have begun this one already.", id: had.id };
  const { askOutside } = await import("./outside");
  const asked = await askOutside(env, source, { link }, f);
  if (!asked.ok) return { ok: false, line: asked.line };
  const { id } = await newStack(env, { title: "Answering a video" });
  await setAnswering(env, id, {
    source,
    link: link.trim().slice(0, 300),
    who: "",
    state: "waiting",
    play: "answered",
  });
  await settle(env, id);
  return { ok: true, line: "Your computer is fetching it.", id };
}

interface SourceLine {
  id: string;
  source: string;
  title: string;
  day: string;
  status: string;
  note: string | null;
  media_url: string | null;
  cues_key: string | null;
}
const sourceRow = (env: Env, id: string) =>
  one<SourceLine>(
    env.DB,
    "SELECT id, source, title, day, status, note, media_url, cues_key FROM clip_sources WHERE id = ?",
    [id],
  );

/** Move a waiting one on: once its video is here and read, have it made ready;
 *  if it could not be fetched, say so. Called when the page opens and when a
 *  recording has just been read. */
export async function settle(env: Env, id: string): Promise<void> {
  const r = await stackById(env, id);
  const on = r ? planOf(r).on : undefined;
  if (!r || !on || on.state === "ready") return;
  const s = await sourceRow(env, on.source);
  if (!s) return;
  if (s.status === "skipped" && !s.cues_key) {
    if (on.state !== "failed")
      await setAnswering(env, id, {
        ...on,
        state: "failed",
        line: s.note ?? "It could not be read.",
      });
    return;
  }
  if (!s.cues_key || !s.media_url || on.state === "failed" || on.state === "long") return;
  const { enqueue } = await import("./jobs");
  await enqueue(env, "answer", id, "Getting their video ready", { page: `/admin/videos/${id}` });
}

/** A recording has just been read: whoever waits for it moves on. */
export async function settleFor(env: Env, source: string): Promise<void> {
  const rows = await all<{ id: string }>(
    env.DB,
    "SELECT id FROM clip_commentaries WHERE kind = 'stack' AND json_extract(plan, '$.on.source') = ? AND json_extract(plan, '$.on.state') = 'waiting'",
    [source],
  ).catch(() => []);
  for (const r of rows) await settle(env, r.id);
}

/** Their video, whole, in both frames, heard word by word: a clip row that no
 *  list shows (its status is 'whole') and that only he can open. */
export async function prepare(
  env: Env,
  id: string,
  stage: (s: string, pct: number) => unknown = () => {},
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string }> {
  const r = await stackById(env, id);
  const on = r ? planOf(r).on : undefined;
  if (!r || !on) return { ok: false, line: "That video is gone." };
  if (on.clip && (await clipById(env, on.clip))?.clip_key) {
    await setAnswering(env, id, { ...on, state: "ready" });
    return { ok: true, line: "It is ready." };
  }
  const fail = async (line: string) => {
    await setAnswering(env, id, { ...on, state: "failed", line });
    return { ok: false, line };
  };
  try {
    const s = await sourceRow(env, on.source);
    if (!s?.cues_key || !s.media_url) return { ok: false, line: "It has not been read yet." };
    const cues = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Array<{
      t: number;
      end?: number;
      text: string;
    }>;
    const kept = await one<{ seconds: number | null }>(
      env.DB,
      "SELECT seconds FROM fetch_jobs WHERE source_id = ? AND status = 'done'",
      [on.source],
    ).catch(() => null);
    const last = cues.at(-1);
    const whole = kept?.seconds || (last ? (last.end ?? last.t) + 1 : 0);
    if (!(whole > 0)) return fail("Nothing was heard in it.");
    const from = Math.max(0, Math.min(on.from ?? 0, whole - 1));
    const to = Math.min(whole, on.to && on.to > from ? on.to : whole);
    if (to - from > MAX_ANSWER_S) {
      await setAnswering(env, id, { ...on, state: "long", seconds: whole });
      return { ok: true, line: "It is over 20 minutes long. Choose the part to answer." };
    }
    await stage("Making their video ready, wide", 12);
    const { playable } = await import("./fed");
    const { streamToR2 } = await import("./montage-make");
    const url = await playable(s.media_url, f);
    const clip = newId();
    // TikToks carry their own captions; others get them.
    const burned = on.source.startsWith("tt:")
      ? []
      : cues
          .filter((c) => (c.end ?? c.t + 3) > from && c.t < to)
          .map((c) => ({ t0: c.t - from, t1: (c.end ?? c.t + 3) - from, text: c.text }));
    let tallSource = false;
    let bytes = 0;
    for (const layout of ["wide", "vertical"] as const) {
      if (layout === "vertical") await stage("Making their video ready, tall", 45);
      const res = await video(
        env,
        "/clip/fit",
        { url, from, to, layout, cues: burned, credit: creditOf(s.source, s.id) },
        f,
      );
      if (!res.ok) {
        const why = (await res.text()).slice(0, 200);
        return fail(
          res.status === 503
            ? "The video maker is busy or restarting. Try again in a few minutes."
            : `Their video could not be made ready (${res.status}: ${why}).`,
        );
      }
      tallSource = res.headers.get("x-shape") === "tall";
      const n = await streamToR2(env, `clips/${clip}${layout === "vertical" ? "-v" : ""}.mp4`, res);
      if (layout === "wide") bytes = n;
    }
    const pic = await video(
      env,
      "/clip/frame",
      { url: `${SITE}/clips/rec/${r.token}/clip/${clip}.mp4`, at_s: Math.min(2, (to - from) / 2) },
      f,
    ).catch(() => null);
    await env.DB.prepare(
      `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
         status, public, kind, clip_key, clip_bytes, clip_start, clip_end, vertical_key, headline, burn_cues, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?, NULL, 0, '[]', '[]', '[]', 'whole', 0, 'whole', ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    )
      .bind(
        clip,
        s.id,
        s.day,
        from,
        to,
        s.source.replace(/^web:/, ""),
        cues
          .map((c) => c.text)
          .join(" ")
          .slice(0, 60_000),
        `clips/${clip}.mp4`,
        bytes,
        from,
        to,
        `clips/${clip}-v.mp4`,
        s.title,
        "[]",
      )
      .run();
    if (pic?.ok)
      await env.FILES.put(`clips/${clip}.jpg`, await pic.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg" },
      });
    await stage("Listening to every word", 75);
    const row = (await clipById(env, clip)) as ClipRow;
    const heard = (await hearClips(env, [row], r.token, f)).get(clip) ?? [];
    const lines = heard.length
      ? wordCues(heard)
      : cues
          .filter((c) => (c.end ?? c.t + 3) > from && c.t < to)
          .map((c) => ({
            t0: Math.max(0, c.t - from),
            t1: (c.end ?? c.t + 3) - from,
            text: c.text,
          }));
    await run(env.DB, "UPDATE clip_moments SET burn_cues = ? WHERE id = ?", [
      JSON.stringify(lines),
      clip,
    ]);
    const now = await stackById(env, id);
    if (!now) return { ok: false, line: "That video is gone." };
    const plan = planOf(now);
    const who = s.source.replace(/^web:/, "");
    await setAnswering(
      env,
      id,
      {
        ...on,
        who,
        state: "ready",
        clip,
        ...(tallSource ? { tall: true } : {}),
      },
      {
        parts: partsFor(plan.parts, clip, to - from, "all"),
        ...(plan.title === "Answering a video" ? { title: `Answering ${who}: ${s.title}` } : {}),
      },
    );
    return { ok: true, line: "Ready. Pick a line to answer, or have it checked line by line." };
  } catch (e) {
    return fail(`Their video could not be made ready: ${(e as Error).message.slice(0, 200)}`);
  }
}

/** The part of a long video to answer. */
export async function chooseStretch(env: Env, id: string, from: number, to: number) {
  const r = await stackById(env, id);
  const on = r ? planOf(r).on : undefined;
  if (!on || !(to > from) || to - from > MAX_ANSWER_S) return false;
  await setAnswering(env, id, { ...on, from, to, state: "waiting" });
  await settle(env, id);
  return true;
}
/** Another go after something failed. */
export async function tryAgain(env: Env, id: string): Promise<{ ok: boolean; line: string }> {
  const r = await stackById(env, id);
  const on = r ? planOf(r).on : undefined;
  if (!on) return { ok: false, line: "No such video." };
  const { line: _was, ...rest } = on;
  const s = await sourceRow(env, on.source);
  if (!s?.cues_key) {
    await run(env.DB, "DELETE FROM fetch_jobs WHERE source_id = ? AND status = 'failed'", [
      on.source,
    ]);
    const { askOutside } = await import("./outside");
    const a = await askOutside(env, on.source, { link: on.link });
    if (!a.ok) return a;
  }
  await setAnswering(env, id, { ...rest, state: "waiting" });
  await settle(env, id);
  return { ok: true, line: "Trying it again." };
}

// ---- answering ------------------------------------------------------------------------

export interface Theirs {
  clip: ClipRow;
  length: number;
  said: Sentence[];
}
/** Their video as numbered sentences. */
export async function theirs(env: Env, plan: StackPlan): Promise<Theirs | null> {
  const clip = plan.on?.clip ? await clipById(env, plan.on.clip) : null;
  if (!clip?.clip_key) return null;
  const { heardClips } = await import("./writer");
  const said = saidIn(clip, await heardClips(env, [clip]));
  // The times stay as heard; only the words are his to put right.
  const right = plan.on?.words ?? {};
  return {
    clip,
    length: clipLength(clip),
    said: said.map((s, i) => (right[i + 1] ? { ...s, text: right[i + 1] as string } : s)),
  };
}

/** A line of theirs that was misheard, put right. An answer already given to it
 *  takes the new words. Empty puts back what was heard. */
export async function fixWords(env: Env, id: string, n: number, text: string): Promise<boolean> {
  const r = await stackById(env, id);
  const plan = r ? planOf(r) : null;
  const t = plan ? await theirs(env, plan) : null;
  if (!plan?.on || !t || !t.said[n - 1]) return false;
  const words = { ...plan.on.words };
  const now = tidy(text, 1500);
  if (now) words[n] = now;
  else delete words[n];
  const on = { ...plan.on, words };
  const said = (await theirs(env, { ...plan, on }))?.said ?? t.said;
  const parts = plan.parts.map((p) => {
    if (p.kind !== "you" || !p.mark) return p;
    const at = playing(said, p.mark.from, p.mark.to);
    if (!at || n < at[0] || n > at[1]) return p;
    const quote = said
      .slice(at[0] - 1, at[1])
      .map((s) => s.text)
      .join(" ");
    return { ...p, mark: { ...p.mark, quote } };
  });
  await setAnswering(env, id, on, { parts });
  return true;
}

const linesOf = (t: Theirs) =>
  t.said.map((s, i) => `${i + 1}. (${s.t0.toFixed(0)} s) ${s.text}`).join("\n");

/** Put answers in the video. `afresh` takes out the ones Claude gave before
 *  that he has not recorded. */
export async function putAnswers(
  env: Env,
  id: string,
  raw: AnswerIn[],
  o: { play?: Play; afresh?: boolean; close?: string; point?: string; cents?: number } = {},
): Promise<{ ok: boolean; line: string; wrong: string[]; made: string[] }> {
  const r = await stackById(env, id);
  const plan = r ? planOf(r) : null;
  const t = plan ? await theirs(env, plan) : null;
  if (!r || !plan?.on || !t)
    return { ok: false, line: "Their video is not ready yet.", wrong: [], made: [] };
  const { answers, wrong } = readAnswers(raw, t.said, t.length);
  const recorded = new Set(stackTakes(r).map((x) => x.part));
  const play = o.play ?? plan.on.play;
  let parts = withAnswers(plan.parts, answers, recorded, !!o.afresh);
  if (o.close) {
    // His last word, after everything.
    parts = parts.filter((p) => !(p.kind === "you" && p.last && !recorded.has(p.id)));
    parts.push({ id: partId(), kind: "you", say: tidy(o.close, 1500), look: "full", last: true });
  }
  parts = partsFor(parts, t.clip.id, t.length, play);
  const { error: _was, ...note } = plan.note ?? { point: "", needs: [], cents: 0 };
  await writeParts(env, id, parts, {
    ...note,
    ...(o.point ? { point: tidy(o.point, 400) } : {}),
    cents: Math.round(((plan.note?.cents ?? 0) + (o.cents ?? 0)) * 10) / 10,
    on: ottawaDay(),
  });
  if (play !== plan.on.play) await setAnswering(env, id, { ...plan.on, play });
  return {
    ok: true,
    wrong,
    made: answers.map((a) => a.id),
    line: `${answers.length} ${answers.length === 1 ? "line" : "lines"} answered.`,
  };
}

/** Play only what he answers, or the whole of it. */
export async function setPlay(env: Env, id: string, play: Play): Promise<boolean> {
  const r = await stackById(env, id);
  const plan = r ? planOf(r) : null;
  const clip = plan?.on?.clip ? await clipById(env, plan.on.clip) : null;
  if (!r || !plan?.on || !clip) return false;
  await setAnswering(
    env,
    id,
    { ...plan.on, play },
    { parts: partsFor(plan.parts, clip.id, clipLength(clip), play) },
  );
  return true;
}

// ---- Claude goes through it -------------------------------------------------------------

export const FAIR = `WHAT COUNTS
Go through every sentence. Pick out each place where the speaker does one of these:
- claim: states something that can be checked and is wrong, or that the record does not show. Say what the record shows.
- leap: gets from one thing to another with the steps between missing. Say what would have to happen first, in order, and which of those steps they gave.
- fallacy: a known error in reasoning. Give its ordinary name.
- loaded: exaggeration, a guess stated as a certainty, a verdict given before any evidence, an insult in place of an argument, a frame that leaves only one decent side to be on.
Look at pairs of lines too: two that cannot both be true are worth more than either alone. And look for the claim that is never made outright, where the worst outcome is described beside the thing being discussed and the viewer is left to join them.

WHAT DOES NOT
- A line that is right, or a fair opinion put as an opinion. Leave it out and do not mention it.
- How they feel, what they ask people to come to, their looks, health, family, faith or identity.
- Words they are quoting or playing from someone else. If you use the line, say whose words they are.
- The same fault twice. Take its clearest case.
Between five and twelve in a video of a few minutes, fewer in a short one. If there are only two, give two.`;

export const READ_HOW = `You go through somebody's video line by line for Chris Telford, an independent Canadian commentator who is going to answer it on camera. You are given what they say as numbered sentences. Find the lines worth stopping on.

${FAIR}

For each: the numbers of the first and last sentence that must play for it to be fair to them. If they give a reason or a limit in the same breath, include it. Say in one plain sentence what is wrong. Then, where the answer turns on a fact, give the web search most likely to find the original source: the law's own text, the department, the poll itself, the study, not somebody's column about it. At most six searches in all; two lines can share one.

Do not assume you know: laws, figures and events here may be newer than what you remember. If a line sounds wrong to you and you are not sure, ask for the search.

Call mark_lines once.`;

export const ANSWER_HOW = `You write what Chris Telford says back to somebody's video, line by line. You are given the video as numbered sentences, the lines that were picked out, and pages that were looked up.

Read the pages first and think again about each line. If the pages show the speaker was right, or that there is more behind it than was thought, drop the line or change the answer to fit. Never tell him something was made up when a source shows there is something behind it: then the fault is the distance between what the source says and what they said, and that is what he answers.

${FAIR}

HOW HE ANSWERS
- He speaks it aloud. Matter of fact and analytical, and he does not pull punches. He takes the reasoning apart and shows how it was put together.
- Start on the fault itself. The viewer has just heard the line, so do not repeat it, set the scene or announce what comes next.
- Do not hand out credit, soften, or say what is fair about the rest. If he has nothing against a line it is not in the video.
- Say what the move is, how it works on the person watching, and what an honest version would have needed: the clause, the number, the source, the missing step. Name a fallacy in passing, once, after showing it.
- Hold him to the same standard. No word that claims more than the video shows ("every", "never", "nobody", "proves"). No motive he cannot know. Criticise what was said and how, never who they are, and no names or insults.
- No slogans, no rhyming pairs, no "it's not X, it's Y" and no "X, not Y", no questions put to the viewer to keep them watching. A question he would really put to the speaker is good.
- 60 to 150 words each. The strongest get the most. Fewer lines, each explained all the way, beat many short ones.

${TALK}

ALSO, FOR EACH
- name: what is wrong with it in one to four ordinary words, as it will stand on the screen while he talks: "Slippery slope", "Contradicts herself", "No evidence given". It must make sense to someone with the sound off.
- back: the strongest thing the speaker could say in reply to his answer, in one or two sentences. This is for him alone. Be honest: if it is strong, say so.
- rests: for each fact from a page, the page's number and the words in it that carry the fact, copied exactly.

THEN
- point: the one thing his video shows about theirs, in a plain sentence.
- close: what he says at the end, 60 to 130 words. It says what the lines add up to as a way of working, using only what the video has shown, and what that means for whether to rely on them. If they present themselves as a journalist or an expert, hold them to what that asks. It does not guess about their other work.

Call answer_lines once, with the lines in the order they were said.`;

const str = (description = "") => ({ type: "string", ...(description ? { description } : {}) });
const LINE_NOS = {
  first: { type: "integer", description: "The first sentence that plays." },
  last: { type: "integer", description: "The last sentence that plays." },
  kind: { type: "string", enum: [...MARK_KINDS] },
};
type Tool = Parameters<typeof ask>[3];
const READ_TOOL = {
  name: "mark_lines",
  description: "The lines worth answering, and what to look up.",
  input_schema: {
    type: "object",
    properties: {
      lines: {
        type: "array",
        items: {
          type: "object",
          properties: { ...LINE_NOS, wrong: str("What is wrong, in one plain sentence.") },
          required: ["first", "last", "kind", "wrong"],
        },
      },
      searches: {
        type: "array",
        items: {
          type: "object",
          properties: { fact: str("What has to be known."), search: str("The web search.") },
          required: ["fact", "search"],
        },
      },
    },
    required: ["lines", "searches"],
  },
} as unknown as Tool;
const ANSWER_TOOL = {
  name: "answer_lines",
  description: "What he says to each line, and at the end.",
  input_schema: {
    type: "object",
    properties: {
      point: str(),
      lines: {
        type: "array",
        items: {
          type: "object",
          properties: {
            ...LINE_NOS,
            name: str(),
            say: str("What he says."),
            back: str("The strongest reply to it."),
            rests: {
              type: "array",
              items: {
                type: "object",
                properties: { source: { type: "integer" }, quote: str("Copied exactly.") },
                required: ["source", "quote"],
              },
            },
          },
          required: ["first", "last", "kind", "name", "say", "back", "rests"],
        },
      },
      close: str("What he says at the end."),
    },
    required: ["point", "lines", "close"],
  },
} as unknown as Tool;

/** Claude reads it, looks up what the answers turn on, and writes them. */
export async function checkLines(
  env: Env,
  id: string,
  a: { change?: string; take?: string },
  stage: (s: string, pct: number) => unknown = () => {},
  o: { stream?: StreamFn; look?: Lookup } = {},
): Promise<{ ok: boolean; line: string }> {
  const r = await stackById(env, id);
  const plan = r ? planOf(r) : null;
  if (!r || !plan?.on) return { ok: false, line: "That video is gone." };
  const fail = async (line: string) => {
    await writeParts(env, id, null, {
      ...(plan.note ?? { point: "", needs: [], cents: 0 }),
      error: line,
    });
    return { ok: false, line };
  };
  try {
    const t = await theirs(env, plan);
    if (!t?.said.length) return fail("Their video is not ready yet.");
    await loadStoredKey(env);
    const stream = o.stream ?? (await anthropicStream(env));
    if (!stream) return fail("Claude is not connected. Add a key in Settings.");
    const take = a.take ?? plan.note?.take ?? "";
    const about = `THE VIDEO: “${t.clip.headline ?? ""}” by ${plan.on.who}, ${t.clip.day}\nTODAY: ${ottawaDay()}\n${take ? `WHAT CHRIS THINKS OF IT: ${take}\n` : ""}\nWHAT THEY SAY\n${linesOf(t)}`;
    const model = { model: OPUS, price: OPUS_PRICE };
    let cents = 0;
    await stage("Reading it line by line", 10);
    const read = await ask(
      { env, stream, draftId: id },
      { ...model, effort: "high" },
      READ_HOW,
      READ_TOOL,
      `${about}${a.change ? `\n\nHE ASKS: ${a.change}` : ""}`,
    );
    cents += read.cents;
    const lines = listAt(read.input, "lines");
    if (!lines.length)
      return fail("Nothing in it was worth answering. Pick a line yourself if you disagree.");
    const needs = listAt(read.input, "searches")
      .map((n) => ({ fact: tidy(n.fact, 240), search: tidy(n.search, 160) }))
      .filter((n) => n.fact && n.search);
    await stage(
      `Looking up ${needs.length || "nothing"}${needs.length ? (needs.length === 1 ? " fact" : " facts") : " new"}`,
      38,
    );
    const found = needs.length
      ? await lookUp(
          env,
          needs,
          o.look ?? { search: webSearch, read: readPage, find: claudeFind(stream) },
          6,
        )
      : { sources: [] as Source[], cents: 0 };
    cents += found.cents;
    const sources = found.sources;
    // What a line of his rests on already stays there to be used.
    for (const p of plan.parts)
      if (p.kind === "you")
        for (const x of p.rests ?? [])
          if (!sources.some((s) => plain(s.text).includes(plain(x.quote))))
            sources.push({ title: x.title, url: x.url, text: `"${x.quote}"` });
    const recorded = new Set(stackTakes(r).map((x) => x.part));
    const now = plan.parts
      .flatMap((p) =>
        p.kind === "you" && (p.mark || p.last)
          ? [
              `${p.mark ? `[${p.mark.name || p.mark.kind}] on “${p.mark.quote}”` : "[the close]"}${recorded.has(p.id) ? " (recorded, leave it)" : ""}: ${p.say || "(nothing written)"}`,
            ]
          : [],
      )
      .join("\n");
    await stage("Writing what you say back", 62);
    const got = await ask(
      { env, stream, draftId: id },
      { ...model, effort: "high" },
      ANSWER_HOW,
      ANSWER_TOOL,
      `${about}\n\nTHE LINES PICKED OUT\n${lines.map((l) => `- ${l.first} to ${l.last}, ${l.kind}: ${tidy(l.wrong, 400)}`).join("\n")}\n\nTHE PAGES\n${sources.map((s, i) => `[${i + 1}] ${s.title}\n${s.text}`).join("\n\n") || "None. Use no fact that is not in the video."}${now ? `\n\nWHAT HE HAS NOW\n${now}` : ""}${a.change ? `\n\nWHAT HE WANTS CHANGED: ${a.change}\nLeave the rest as it is.` : ""}`,
    );
    cents += got.cents;
    await spend(env, "claude-video-answer", cents).catch(() => {});
    const raw = listAt(got.input, "lines").map((x) => ({
      ...x,
      rests: restsOf(x.rests, sources),
    })) as unknown as AnswerIn[];
    const put = await putAnswers(env, id, raw, {
      afresh: true,
      close: tidy(got.input.close, 1500),
      point: tidy(got.input.point, 400),
      cents,
    });
    if (!put.ok || !put.made.length)
      return fail("What came back answered no line in it. Try again.");
    return { ok: true, line: `${put.line} It used ${Math.round(cents)} cents.` };
  } catch (e) {
    return fail(`It was not checked: ${(e as Error).message.slice(0, 200)}`);
  }
}

/** Sources Claude gives from a chat: each quotation is looked for, word for
 *  word, on the page it names, and one that is not there says so. */
export async function checkRests(
  env: Env,
  raw: unknown,
  read: typeof readPage = readPage,
): Promise<Rest[]> {
  const out: Rest[] = [];
  for (const x of (Array.isArray(raw) ? raw : []).slice(0, 5)) {
    const o = (x ?? {}) as Record<string, unknown>;
    const quote = tidy(String(o.quote ?? "").replace(/^["“]|["”]$/g, ""), 500);
    const url = String(o.url ?? "");
    if (!/^https:\/\/[^\s"<>]+$/.test(url) || quote.length < (/\d/.test(quote) ? 2 : 4)) continue;
    const page = await read(env, url).catch(() => null);
    const there = !!page && plain(page.text).includes(plain(quote));
    out.push({
      quote,
      title: tidy(o.title, 160) || new URL(url).hostname,
      url,
      ...(there ? {} : { unread: true }),
    });
  }
  return out;
}

export type { Answering };
/** Everything said in it, for checking a line of his against. */
export const theirWords = (c: ClipRow) =>
  clipCues(c)
    .map((q) => q.text)
    .join(" ");

/** When his computer last asked for work: in words, and whether that is recent
 *  enough to say it is on. It asks every minute. */
export async function downloader(env: Env): Promise<{ ago: string; here: boolean } | null> {
  const { agentOnline, agentStatus, agoWords } = await import("./homefetch");
  const s = await agentStatus(env);
  return s.seenAt ? { ago: agoWords(s.seenAt), here: agentOnline(s) } : null;
}
