// Speaking practice (2026-12-10, the author: "public speaking, I think that
// that's the key … bringing myself to the forefront … a slow kind of
// trajectory"). A ladder of four steps on any published piece, from reading
// its top word for word to talking about a clip with no notes. Each take is
// recorded on the camera, uploaded as a commentary's recording is, heard by
// Whisper, and measured in code (feedback.ts). Takes are kept, so progress
// shows over weeks.
//
// A take is a clip_commentaries row of kind 'practice' (its clip_id
// "practice:<slug>", its plan {piece, step, clip, feedback}), so it reuses
// the recorder's upload addresses and the unlisted address of its recording.

import { SITE, commentaryById } from "../clips/commentary";
import { finishPackage, topOf } from "../clips/package";
import { newId, transcribeWhole } from "../clips/watch";
import type { Env } from "../env";
import { all, run } from "../lib/d1";
import { article } from "../site/content/store";
import { type Feedback, feedbackOf } from "./feedback";

type Fetch = typeof fetch;

export const PRACTICE_PREFIX = "practice:";

export interface Step {
  n: 1 | 2 | 3 | 4;
  name: string;
  note: string;
}

export const STEPS: readonly Step[] = [
  {
    n: 1,
    name: "Read it word for word",
    note: "The top of the piece, as written. You get your pace, your pauses, your filler words, and how much of the text you said.",
  },
  {
    n: 2,
    name: "Speak from the points",
    note: "Only the first sentence of each paragraph shows. Say the rest in your own words. You get how much of each paragraph you covered.",
  },
  {
    n: 3,
    name: "Speak from the skeleton",
    note: "Only the steps of the argument show, a few words each. You get how much of each step you covered.",
  },
  {
    n: 4,
    name: "Talk about a clip",
    note: "Watch a clip of the story, then say what you make of it with no notes. You get your pace, pauses and filler words.",
  },
];

/** The first sentence of a paragraph. */
export function firstSentenceOf(p: string): string {
  const m = /^(.+?[.!?])(?=\s+["“A-Z0-9]|\s*$)/s.exec(p.trim());
  return (m?.[1] ?? p).replace(/\s+/g, " ").trim();
}

export interface Material {
  /** What shows while he speaks: paragraphs, first sentences or steps. */
  prompt: string[];
  /** Step 1: the text, to measure how much he said. */
  text?: string;
  /** Steps 2 and 3: what he means to get to. */
  points?: string[];
}

/** What a step shows and measures, for a piece; null where the piece has
 *  nothing for that step (no top; no skeleton for step 3). */
export function materialFor(slug: string, step: number): Material | null {
  const a = article(slug) as { body: string; build?: { move: string }[] } | null;
  if (!a) return null;
  const top = topOf(a.body);
  const paras = top
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p && !p.startsWith("|") && !p.startsWith("#"));
  if (!paras.length) return null;
  if (step === 1) return { prompt: paras, text: paras.join("\n\n") };
  if (step === 2) return { prompt: paras.map(firstSentenceOf), points: paras };
  if (step === 3) {
    const moves = (a.build ?? [])
      .map((b) => b.move.split("|"))
      .filter((m) => m[1]?.trim())
      .map((m) => ({ role: (m[0] ?? "").trim(), what: (m[1] ?? "").trim() }));
    if (moves.length < 3) return null;
    return {
      prompt: moves.map((m) => `${m.role}: ${shorten(m.what)}`),
      points: moves.map((m) => m.what),
    };
  }
  if (step === 4) return { prompt: [] };
  return null;
}

/** A step's words cut to its carrying words, about six: enough to remember
 *  the step, not enough to read it out. */
export function shorten(what: string, n = 6): string {
  const words = what.replace(/[.;:]+$/, "").split(/\s+/);
  return words.length <= n + 2 ? words.join(" ") : `${words.slice(0, n).join(" ")}…`;
}

export interface TakePlan {
  piece: string;
  step: number;
  clip?: string | null;
  feedback?: Feedback;
}

export interface Take {
  id: string;
  token: string;
  status: string;
  rec_mime: string | null;
  error: string | null;
  created_at: string;
  plan: TakePlan;
}

const parse = <T>(s: string | null | undefined, d: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : d;
  } catch {
    return d;
  }
};

/** A new take, ready for the recorder. */
export async function startTake(
  env: Env,
  slug: string,
  step: number,
  clip: string | null = null,
): Promise<{ ok: true; id: string } | { ok: false; line: string }> {
  if (!materialFor(slug, step)) return { ok: false, line: "That piece has nothing for this step." };
  const id = newId();
  const token = crypto.randomUUID().replace(/-/g, "") + newId();
  const plan: TakePlan = {
    piece: slug,
    step,
    clip: clip && /^[a-f0-9]{16}$/.test(clip) ? clip : null,
  };
  await run(
    env.DB,
    "INSERT INTO clip_commentaries (id, clip_id, status, token, beats, kind, plan) VALUES (?, ?, 'draft', ?, '[]', 'practice', ?)",
    [id, `${PRACTICE_PREFIX}${slug}`, token, JSON.stringify(plan)],
  );
  return { ok: true, id };
}

/** The recording is whole: close the upload (as a package's). */
export const finishTake = (env: Env, id: string, seconds: number) =>
  finishPackage(env, id, seconds);

/** Hear a take and measure it. */
export async function scoreTake(
  env: Env,
  id: string,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r?.rec_key || r.kind !== "practice") return { ok: false, line: "No such take." };
  const plan = parse<TakePlan>(r.plan, { piece: "", step: 1 });
  const set = (status: string, error: string | null, p: TakePlan = plan) =>
    run(
      env.DB,
      "UPDATE clip_commentaries SET status = ?, error = ?, plan = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [status, error, JSON.stringify(p), id],
    );
  await set("rendering", null);
  try {
    const total = parse<Array<{ to: number }>>(r.takes, [])[0]?.to ?? 0;
    const ext = /webm/.test(r.rec_mime ?? "") ? "webm" : "mp4";
    const words = await transcribeWhole(env, `${SITE}/clips/rec/${r.token}.${ext}`, total, f);
    if (words.length < 3) {
      await set("failed", "Too little was heard in the take.");
      return { ok: false, line: "Too little was heard in the take." };
    }
    const m = materialFor(plan.piece, plan.step);
    const feedback = feedbackOf(words, { text: m?.text, points: m?.points });
    await set("done", null, { ...plan, feedback });
    return { ok: true, line: `Heard ${feedback.words} words at ${feedback.wpm} a minute.` };
  } catch (e) {
    await set("failed", (e as Error).message.slice(0, 300));
    return { ok: false, line: (e as Error).message };
  }
}

/** Takes, newest first: one piece's, or every piece's. A stand-in from the
 *  probe (a clip's video standing in for a take) is never listed. */
export async function takesOf(env: Env, slug?: string, limit = 200): Promise<Take[]> {
  const rows = await all<Omit<Take, "plan"> & { plan: string | null }>(
    env.DB,
    `SELECT id, token, status, rec_mime, error, created_at, plan FROM clip_commentaries
     WHERE kind = 'practice' AND status != 'draft' AND COALESCE(rec_key, '') NOT LIKE '%/stand-in.mp4'${slug ? " AND clip_id = ?" : ""} ORDER BY created_at DESC LIMIT ${Math.min(500, limit)}`,
    slug ? [`${PRACTICE_PREFIX}${slug}`] : [],
  ).catch(() => []);
  return rows.map((t) => ({ ...t, plan: parse<TakePlan>(t.plan, { piece: "", step: 1 }) }));
}
