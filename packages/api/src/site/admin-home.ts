// What Admin's home screen shows (2026-12-10, the author: "bring it together,
// polish… I'm gonna be using it"): the state of the automation, what waits on
// a decision, what goes out next and the day's best clips, read in one go so
// the Overview needs no other page to be useful. Every part is best effort: a
// failed read leaves its panel empty rather than the page.

import { toRead, toUpload } from "../clips/board";
import { type ClipRow, type TodayWork, todayWork, uploadClips } from "../clips/data";
import { type LanePlace, autopilotOn, lineUp, nextUp, xHandle } from "../clips/queue";
import { ottawaDay } from "../clips/watch";
import type { Env } from "../env";
import { getSecret } from "../write/stored-key";
import { type ActivityItem, activity } from "./admin-activity";
import { type StaleMark, staleMarks } from "./content/store";

export interface Home {
  today: string;
  autopilot: boolean;
  x: string | null;
  buffer: boolean;
  next: Awaited<ReturnType<typeof nextUp>> | null;
  line: { x: Map<string, LanePlace>; shorts: Map<string, LanePlace> } | null;
  spentCents: number;
  monthCents: number;
  work: TodayWork | null;
  /** The best cuts on the site from the last two days, best first. */
  best: ClipRow[];
  /** Stories with clips scored high enough and no piece behind them. */
  stories: Array<{ story: string; clips: number; best: number }>;
  /** Cuts scored 7 or more not on YouTube yet, by Buffer or by hand. */
  toUpload: number;
  /** Clips looked up and not read by him yet (clips/record.ts). */
  toRead: number;
  stale: StaleMark[];
  activity: ActivityItem[];
  /** The day's biggest news stories, with the clips and pieces on each. */
  big?: import("../clips/bigtoday").BigCard[];
  /** Sources failing, the downloader offline, checks stopped (source-stats). */
  alerts?: Array<{ key: string; text: string; detail: string }>;
}

const sinceDays = (today: string, n: number) =>
  new Date(Date.parse(`${today}T12:00:00Z`) - n * 86400_000).toISOString().slice(0, 10);

export async function homeData(env: Env, now = new Date()): Promise<Home> {
  const today = ottawaDay(now);
  const safe = <T>(p: Promise<T>, d: T) => p.catch(() => d);
  const { deskStories } = await import("../clips/desk");
  const [auto, x, buffer, next, line, spend, month, work, week, desk, log] = await Promise.all([
    safe(autopilotOn(env), false),
    safe(xHandle(env), null),
    safe(
      getSecret(env, "buffer_token").then((s) => Boolean(s.hint)),
      false,
    ),
    safe(nextUp(env, now), null),
    safe(lineUp(env, now), null),
    safe(
      env.DB.prepare("SELECT COALESCE(SUM(cents),0) AS c FROM clip_spend WHERE day = ?")
        .bind(today)
        .first<{ c: number }>(),
      null,
    ),
    safe(
      env.DB.prepare("SELECT COALESCE(SUM(cents),0) AS c FROM clip_spend WHERE day >= ?")
        .bind(`${today.slice(0, 7)}-01`)
        .first<{ c: number }>(),
      null,
    ),
    safe(todayWork(env, today), null),
    safe(uploadClips(env, sinceDays(today, 7)), [] as ClipRow[]),
    safe(deskStories(env, now), []),
    safe(activity(env, 14, now), [] as ActivityItem[]),
  ]);
  const alerts = await safe(
    (async () => {
      const { sourceAlerts } = await import("../clips/source-stats");
      const { sourcesOff } = await import("../clips/source-state");
      const { sourceSpec } = await import("../clips/source-registry");
      const { clippingPaused, inWatchWindow, watchHours } = await import("../clips/queue");
      return sourceAlerts(env, now, {
        off: await sourcesOff(env),
        // Clipping switched off on the Videos page is no fault to report.
        watching: (await clippingPaused(env)) === null && inWatchWindow(now, await watchHours(env)),
        names: (k) => sourceSpec(k)?.name ?? k,
      });
    })(),
    [] as NonNullable<Home["alerts"]>,
  );
  const big = await safe(
    import("../clips/bigtoday").then((m) => m.bigCards(env, now)),
    [] as NonNullable<Home["big"]>,
  );
  const recent = sinceDays(today, 1);
  return {
    today,
    autopilot: auto,
    x,
    buffer,
    next,
    line,
    spentCents: spend?.c ?? 0,
    monthCents: month?.c ?? 0,
    work,
    best: week.filter((r) => r.day >= recent && r.kind !== "week").slice(0, 4),
    stories: desk
      .filter((s) => s.status !== "aside" && s.unwritten.length)
      .map((s) => ({ story: s.story, clips: s.unwritten.length, best: s.best })),
    toUpload: await safe(toUpload(env, now), 0),
    toRead: await safe(toRead(env), 0),
    stale: staleMarks(),
    activity: log,
    alerts,
    big,
  };
}
