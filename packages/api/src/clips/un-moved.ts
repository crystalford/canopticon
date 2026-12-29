// The UN puts a meeting up twice (2026-12-29). First it is the live recording,
// with the empty room before the start; hours later that is trimmed off, and
// every second in it means a different moment. The meeting on Cuba moved by 19
// minutes and 17 seconds in an afternoon: a film made again that evening had the
// wrong people under the right words. The UN's transcript is timed again along
// with it, so the two transcripts say how far it moved, and everything kept from
// that recording moves with it: its lines, its clips, and the turns in films.

import type { Env } from "../env";
import { all, one } from "../lib/d1";
import { unlearnt } from "./montage-make";
import type { Cue } from "./parlvu";
import { planOf } from "./stack";
import { fetchMeeting } from "./un";
import { type SourceRow, storeCues } from "./watch";

type Fetch = typeof fetch;
interface ClipSegment {
  from: number;
  to: number;
  source?: string;
}
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

/** How many seconds later a line is in the fresh transcript than in the one
 *  kept, from the lines only said once in each; null when they do not agree. Pure. */
export function movedBy(kept: Cue[], fresh: Cue[]): number | null {
  const once = (cues: Cue[]) => {
    const at = new Map<string, number | null>();
    for (const c of cues) {
      const k = plain(c.text);
      if (k.split(" ").length >= 5) at.set(k, at.has(k) ? null : c.t);
    }
    return at;
  };
  const a = once(kept);
  const by: number[] = [];
  for (const [k, t] of once(fresh)) {
    const was = a.get(k);
    if (t !== null && was !== null && was !== undefined) by.push(t - was);
  }
  if (by.length < 8) return null;
  by.sort((x, y) => x - y);
  const mid = by[Math.floor(by.length / 2)] as number;
  return by.filter((x) => Math.abs(x - mid) < 0.5).length >= by.length * 0.8 ? r3(mid) : null;
}

const parts = (raw: string | null): ClipSegment[] => {
  try {
    const v = JSON.parse(raw || "[]") as unknown;
    return Array.isArray(v) ? (v as ClipSegment[]) : [];
  } catch {
    return [];
  }
};

/** Look at a meeting again, and move what is kept from it if the UN has moved
 *  it. Says what it did; null when nothing had changed. */
export async function followMeeting(
  env: Env,
  id: string,
  f: Fetch = fetch,
): Promise<{ by: number; line: string } | null> {
  const s = await one<SourceRow>(
    env.DB,
    "SELECT * FROM clip_sources WHERE id = ? AND source = 'un' AND status = 'read'",
    [id],
  );
  if (!s?.cues_key || !s.media_url) return null;
  const now = await fetchMeeting({ entry: id.slice(3), title: s.title, day: s.day }, f);
  if ("wait" in now) return null;
  const kept = JSON.parse((await (await env.FILES.get(s.cues_key))?.text()) ?? "[]") as Cue[];
  const by = movedBy(kept, now.cues);
  if (by === null) return null;
  const still = Math.abs(by) < 0.4;
  if (still && now.media === s.media_url) return null;
  const todo: D1PreparedStatement[] = [
    env.DB.prepare("UPDATE clip_sources SET media_url = ? WHERE id = ?").bind(now.media, id),
  ];
  if (!still) {
    todo.push(
      env.DB.prepare(
        `UPDATE clip_moments SET start_s = start_s + ?1, end_s = end_s + ?1,
           clip_start = clip_start + ?1, clip_end = clip_end + ?1 WHERE source_id = ?2`,
      ).bind(by, id),
    );
    for (const m of await all<{ id: string; source_id: string; segments: string }>(
      env.DB,
      "SELECT id, source_id, segments FROM clip_moments WHERE segments IS NOT NULL AND (source_id = ? OR instr(segments, ?) > 0)",
      [id, id],
    )) {
      const segs = parts(m.segments);
      const moved = segs.map((g) =>
        (g.source ?? m.source_id) === id && Number.isFinite(g.from) && Number.isFinite(g.to)
          ? { ...g, from: r3(g.from + by), to: r3(g.to + by) }
          : g,
      );
      if (JSON.stringify(moved) !== JSON.stringify(segs))
        todo.push(
          env.DB.prepare("UPDATE clip_moments SET segments = ? WHERE id = ?").bind(
            JSON.stringify(moved),
            m.id,
          ),
        );
    }
  }
  for (const r of await all<{ id: string; plan: string }>(
    env.DB,
    "SELECT id, plan FROM clip_commentaries WHERE kind = 'stack' AND instr(plan, ?) > 0",
    [`"${id}"`],
  )) {
    const plan = planOf(r);
    let some = false;
    for (const p of plan.parts) {
      if (p.kind !== "turn") continue;
      const t = p.shot;
      if (t.src === id) {
        t.from = r3(Math.max(0, t.from + by));
        t.to = r3(Math.max(0, t.to + by));
        unlearnt(t);
        some = true;
      }
      for (const o of t.over ?? [])
        if (o.src === id) {
          o.from = r3(Math.max(0, o.from + by));
          some = true;
        }
    }
    if (some)
      todo.push(
        env.DB.prepare("UPDATE clip_commentaries SET plan = ? WHERE id = ?").bind(
          JSON.stringify(plan),
          r.id,
        ),
      );
  }
  await env.DB.batch(todo);
  // Its lines last: how far it moved is worked out from them.
  if (!still)
    await storeCues(
      env,
      id,
      kept.flatMap((c) =>
        c.end + by > 0 ? [{ ...c, t: r3(Math.max(0, c.t + by)), end: r3(c.end + by) }] : [],
      ),
    );
  const m = Math.abs(by);
  return {
    by: still ? 0 : by,
    line: still
      ? `UN ${s.title}: read from its new address.`
      : `UN ${s.title}: the UN moved it by ${Math.floor(m / 60)} min ${Math.round(m % 60)} s, and its lines, clips and turns moved with it.`,
  };
}
