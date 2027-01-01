// The Short of a longer video (2026-12-29, the author: "let's say you made a
// 4-minute 30 second compilation clip … let's make a 2-minute 30 second version
// of that compilation clip as well, so we can put it on YouTube as a short as
// well as YouTube as a long form"). A video of its own in the editor, made of
// some of the longer one's turns, so it is seen, changed and made like any
// other. It has no page on the site: the longer one is there. On YouTube it goes
// up after the longer one, on the same channel (yt-plan.ts).

import type { Env } from "../env";
import { one } from "../lib/d1";
import { type Shot, framesOf } from "./montage-make";
import { SHORT_LIMIT_S, SHORT_TARGET_S } from "./short-fit";
import { type StackPlan, newStack, planOf, stackById, turnParts, writePlan } from "./stack";

/** About how long one runs. */
export const SHORT_VERSION_S = 150;

const lasts = (s: Shot) => framesOf(s) / 30;
const speaker = (s: Shot) => (s.who[0]?.name ?? "").trim().toLowerCase();

/** Which turns to keep, about `max` seconds of them, in their order: how it
 *  opens, the moment it builds to and how it ends, then as many different people
 *  as there is room for, the ones nearest that moment first. A date stays with
 *  the turn it introduces, and a turn that carries straight on stays with the
 *  one before it. Pure. */
export function pickTurns(shots: Shot[], max = SHORT_VERSION_S): Shot[] {
  const units: Shot[][] = [];
  let open: Shot[] = [];
  for (const [i, s] of shots.entries()) {
    const last = units.at(-1);
    if (s.join && last && !open.length) last.push(s);
    else open.push(s);
    // A date, or a place with nobody talking, goes with what comes after it.
    if (open.length && (s.kind === "said" || i === shots.length - 1)) {
      units.push(open);
      open = [];
    }
  }
  const long = (u: Shot[]) => u.reduce((n, s) => n + lasts(s), 0);
  if (units.reduce((n, u) => n + long(u), 0) <= max) return shots;
  const keep = new Set<number>();
  let left = max;
  const add = (i: number) => {
    const u = units[i];
    if (!u || keep.has(i) || long(u) > left) return;
    keep.add(i);
    left -= long(u);
  };
  const peak = units.findIndex((u) => u.some((s) => s.peak));
  add(0);
  if (peak >= 0) add(peak);
  add(units.length - 1);
  const who = (i: number) => (units[i] ?? []).filter((s) => s.kind === "said").map(speaker);
  const at = peak >= 0 ? peak : units.length - 1;
  while (true) {
    const said = new Map<string, number>();
    for (const i of keep) for (const w of who(i)) said.set(w, (said.get(w) ?? 0) + 1);
    const next = units
      .map((_, i) => i)
      .filter((i) => !keep.has(i) && long(units[i] as Shot[]) <= left)
      .map((i) => ({
        i,
        heard: Math.max(0, ...who(i).map((w) => said.get(w) ?? 0)),
        far: Math.abs(i - at) / units.length,
        s: long(units[i] as Shot[]),
      }))
      .sort((a, b) => a.heard - b.heard || a.far + a.s / 30 - (b.far + b.s / 30))[0];
    if (!next) break;
    add(next.i);
  }
  return units.flatMap((u, i) => (keep.has(i) ? u : []));
}

/** The Short made of a video, if there is one. */
export async function shortOf(
  env: Env,
  id: string,
): Promise<{ id: string; out: string | null; status: string; plan: StackPlan } | null> {
  const r = await one<{ id: string; out_id: string | null; status: string; plan: string | null }>(
    env.DB,
    "SELECT id, out_id, status, plan FROM clip_commentaries WHERE kind = 'stack' AND plan LIKE ? ORDER BY created_at DESC LIMIT 1",
    [`%"short_of":"${id}"%`],
  ).catch(() => null);
  return r ? { id: r.id, out: r.out_id, status: r.status, plan: planOf(r) } : null;
}

/** Make the Short of a video, or make it again: from the turns given, or the
 *  ones `pickTurns` keeps. */
export async function makeShort(
  env: Env,
  id: string,
  keep?: string[],
): Promise<{ ok: boolean; line: string; id?: string }> {
  const r = /^[a-f0-9]{16}$/.test(id) ? await stackById(env, id) : null;
  if (!r) return { ok: false, line: "No such video." };
  const plan = planOf(r);
  if (plan.short_of) return { ok: false, line: "This is a Short already." };
  if (plan.spoken && keep) return (await import("./spoken")).shorterOf(env, id, keep);
  const turns = turnParts(plan);
  if (!turns.length || turns.length !== plan.parts.length)
    return { ok: false, line: "Only a video made of short turns can be cut down like this." };
  const shots = keep
    ? turns.map((t) => t.shot).filter((s) => keep.includes(s.id))
    : pickTurns(turns.map((t) => t.shot));
  const s = shots.reduce((n, x) => n + lasts(x), 0);
  if (!shots.length) return { ok: false, line: "None of those turns are in the video." };
  if (s > SHORT_TARGET_S)
    return {
      ok: false,
      line: `Those turns run ${Math.round(s - SHORT_LIMIT_S) + 1} seconds past the three minutes a Short may be. Leave some out.`,
    };
  const had = await shortOf(env, id);
  const sid = had?.id ?? (await newStack(env, { title: plan.title, story: plan.story })).id;
  const { was: _w, parts: _p, ...rest } = plan;
  await writePlan(env, sid, {
    ...rest,
    recs: [],
    parts: shots.map((shot) => ({ id: shot.id, kind: "turn", shot })),
    ...(had?.plan.parts.length ? { was: [...(had.plan.was ?? []), had.plan.parts].slice(-5) } : {}),
    short_of: id,
  });
  const { makeVideo } = await import("./turns");
  await makeVideo(env, sid, "Making the Short version");
  const t = Math.round(s);
  return {
    ok: true,
    id: sid,
    line: `Making the Short version: ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}, ${shots.length} of its ${turns.length} turns.`,
  };
}

/** A longer video just made gets a Short the first time. */
export async function firstShort(env: Env, id: string, seconds: number): Promise<string> {
  if (seconds <= SHORT_LIMIT_S || (await shortOf(env, id))) return "";
  const m = await makeShort(env, id).catch(() => null);
  return m?.ok ? ` ${m.line}` : "";
}
