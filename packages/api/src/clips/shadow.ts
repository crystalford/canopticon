// The new ranking, run beside the old (2026-12-18, the author: "maybe i got a
// bit too ambitious with coming up with a brand new algorithm on something
// that was working quite well … should have built a parallel news capture
// system rather than totally replace it"). On 18 December what people are
// watching on YouTube (demand.ts) and searching on Google (trends.ts) ordered
// every posting line and were given to the editor; that evening the rules
// went back to 16 December's (the editor's score plus the timing points,
// timing.ts) and the new points run here instead, changing nothing.
//
// Each cut gets the points the new ranking would have given it when it was
// cut (shadow_pts, recorded at the next full check after the cut), and the
// two orders are compared on what the posted clips then drew: among two clips
// the orders rank differently, which one did the new order put first, and
// how often was that the one with more views. If the new order wins clearly,
// it is switched on piece by piece; if not, nothing was lost.

import type { Env } from "../env";
import { all, run } from "../lib/d1";

/** Cuts recorded in one check, at most. */
export const SHADOW_PER_RUN = 80;
/** A post is counted once it is this many hours old (views settle). */
export const SETTLE_H = 20;
/** A YouTube upload with fewer views than this was shown to almost no one
 *  (caught-on.ts' fair start), so it says nothing about either order. */
export const FAIR_VIEWS = 25;

/** Record the new ranking's points for cuts that have none yet. */
export async function recordShadow(env: Env, now = new Date()): Promise<string[]> {
  const since = new Date(now.getTime() - 2 * 86400_000).toISOString().slice(0, 10);
  const rows = await all<{ id: string; headline: string | null; story: string | null }>(
    env.DB,
    `SELECT id, headline, story FROM clip_moments
     WHERE status = 'cut' AND shadow_pts IS NULL AND post_score IS NOT NULL AND day >= ?
       AND COALESCE(kind, 'clip') NOT IN ('week', 'commentary', 'package', 'essay', 'practice', 'montage')
     LIMIT ${SHADOW_PER_RUN}`,
    [since],
  ).catch(() => []);
  if (!rows.length) return [];
  const d = await import("./demand");
  const t = await import("./trends");
  const [stories, trends] = await Promise.all([
    d.currentDemand(env).catch(() => []),
    t.currentTrends(env).catch(() => []),
  ]);
  let some = 0;
  for (const r of rows) {
    const text = `${r.headline ?? ""}\n${r.story ?? ""}`;
    const pts = d.clipPoints(text, stories, trends, t.clipSearch);
    const on = d.clipDemand(text, stories);
    const s = t.clipSearch(text, trends);
    const why =
      pts === 0
        ? null
        : on.points >= s.points && on.story
          ? `watched: ${on.story.title}`
          : s.trend
            ? `searched: ${s.trend.term}`
            : null;
    if (pts) some++;
    await run(
      env.DB,
      "UPDATE clip_moments SET shadow_pts = ?, shadow_why = ?, shadow_at = ? WHERE id = ?",
      [pts, why, now.toISOString(), r.id],
    ).catch(() => null);
  }
  return [
    `Comparison: the new ranking's points recorded for ${rows.length} cuts (${some} would have ranked higher).`,
  ];
}

export interface ShadowClip {
  id: string;
  headline: string | null;
  /** The editor's score. */
  quality: number;
  /** The old order: the editor's score plus the timing points. */
  old: number;
  /** The new order: the editor's score plus watching or searching points. */
  next: number;
  views: number;
}

export interface Duel {
  network: string;
  clips: number;
  /** Pairs the two orders rank differently. */
  disagree: number;
  /** Of those, how often the clip the new order put first drew more views. */
  newWins: number;
  oldWins: number;
}

/** Compare the two orders on one network's clips. Pure. */
export function duel(network: string, clips: ShadowClip[]): Duel {
  let disagree = 0;
  let newWins = 0;
  let oldWins = 0;
  for (let i = 0; i < clips.length; i++)
    for (let j = i + 1; j < clips.length; j++) {
      const a = clips[i] as ShadowClip;
      const b = clips[j] as ShadowClip;
      const o = Math.sign(a.old - b.old);
      const n = Math.sign(a.next - b.next);
      // Only pairs where the orders really part: one prefers a, the other b,
      // or one ties them and the other does not.
      if (o === n) continue;
      if (a.views === b.views) continue;
      disagree++;
      const better = Math.sign(a.views - b.views);
      if (n === better) newWins++;
      else if (o === better) oldWins++;
    }
  return { network, clips: clips.length, disagree, newWins, oldWins };
}

/** The comparison in a sentence. Pure. */
export function duelWords(d: Duel): string {
  if (d.clips < 4 || d.disagree < 5)
    return `${d.network}: ${d.clips} posted clip${d.clips === 1 ? "" : "s"} counted so far; too few where the two orders differ to say yet.`;
  const lead =
    d.newWins > d.oldWins * 1.25
      ? "the new ranking is ahead"
      : d.oldWins > d.newWins * 1.25
        ? "the old rules are ahead"
        : "no clear difference yet";
  return `${d.network}: ${d.clips} posted clips; in ${d.disagree} pairs the two orders disagreed, and the clip the new ranking put first drew more views ${d.newWins} times against ${d.oldWins} for the old rules: ${lead}.`;
}

/** The comparison over the last `days` days, by network. */
export async function shadowReport(
  env: Env,
  days = 14,
): Promise<{ duels: Duel[]; recorded: number }> {
  const since = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
  const rows = await all<{
    id: string;
    headline: string | null;
    post_score: number;
    post_timing: number | null;
    shadow_pts: number;
    yt_views: number | null;
    net_stats: string | null;
    buffer_sent: string | null;
  }>(
    env.DB,
    `SELECT id, headline, post_score, post_timing, shadow_pts, yt_views, net_stats, buffer_sent
     FROM clip_moments
     WHERE shadow_pts IS NOT NULL AND post_score IS NOT NULL AND day >= ?
       AND COALESCE(cut_at, created_at) < datetime('now', '-${SETTLE_H} hour')`,
    [since],
  ).catch(() => []);
  const base = (r: (typeof rows)[number]) => ({
    id: r.id,
    headline: r.headline,
    quality: r.post_score,
    old: r.post_score + (r.post_timing ?? 0),
    next: r.post_score + r.shadow_pts,
  });
  const tiktok: ShadowClip[] = [];
  const youtube: ShadowClip[] = [];
  for (const r of rows) {
    let stats: Record<string, { views?: number }> = {};
    try {
      stats = r.net_stats ? JSON.parse(r.net_stats) : {};
    } catch {}
    const tv = stats.tiktok?.views;
    if (typeof tv === "number") tiktok.push({ ...base(r), views: tv });
    if ((r.buffer_sent ?? "").includes('"youtube') && (r.yt_views ?? 0) >= FAIR_VIEWS)
      youtube.push({ ...base(r), views: r.yt_views ?? 0 });
  }
  return {
    duels: [duel("TikTok", tiktok), duel("YouTube", youtube)],
    recorded: rows.length,
  };
}
