// Background jobs for long Admin actions (2026-12-09, the author: pressing
// Cut sat on a loading page; "I should be able to leave the page").
//
// A button files a job and returns at once. The every-minute check
// (src/index.ts) runs what is queued, one at a time, and writes how far each
// has got (a stage and a share done) so any Admin page can show a moving bar
// while it runs, and the result when it ends. Nothing here calls a model
// that the action itself did not already call.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { renderCommentary } from "./commentary";
import { claim, release } from "./queue";
import {
  cutMoment,
  cutNextPlanned,
  cutPlanned,
  cutStretch,
  cutVertical,
  newId,
  pickAndCut,
  planSession,
  runClipWatch,
} from "./watch";

import type { SourceKey } from "./source-registry";

type Fetch = typeof fetch;

export type JobKind =
  | "cut"
  | "choose"
  | "vertical"
  | "cut-next"
  | "check"
  | "plan"
  | "pick"
  | "commentary"
  | "stretch"
  | "hansard"
  | "thennow"
  | "week"
  | "practice"
  | "youtube"
  | "social"
  | "ideas"
  | "insights"
  | "review"
  | "closeup"
  | "find"
  | "kino"
  | "picture"
  | "record"
  | "script"
  | "montage"
  | "sound"
  | "ready"
  | "answer";

export interface Job {
  id: string;
  kind: JobKind;
  target: string | null;
  label: string;
  args: string | null;
  status: "queued" | "running" | "done" | "failed";
  stage: string | null;
  pct: number;
  expect_s: number;
  line: string | null;
  page: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

/** How long each kind usually takes, for the bar while it runs. */
export const EXPECT_S: Record<JobKind, number> = {
  cut: 150,
  choose: 120,
  vertical: 90,
  "cut-next": 420,
  check: 300,
  plan: 120,
  pick: 240,
  commentary: 200,
  stretch: 150,
  hansard: 240,
  thennow: 180,
  week: 90,
  practice: 60,
  youtube: 60,
  social: 90,
  ideas: 90,
  insights: 60,
  review: 90,
  closeup: 240,
  find: 180,
  kino: 240,
  picture: 40,
  record: 150,
  script: 150,
  montage: 420,
  sound: 120,
  ready: 150,
  answer: 240,
};

/** The first stage each kind shows once it starts. */
const FIRST_STAGE: Record<JobKind, string> = {
  cut: "Finding where it starts and ends",
  choose: "Finding where it starts and ends",
  vertical: "Making the vertical version",
  "cut-next": "Cutting the next planned clips",
  check: "Reading the new recordings",
  plan: "Claude is reading the session",
  pick: "Choosing the day's clip",
  commentary: "Making the commentary video",
  stretch: "Finding where it starts and ends",
  hansard: "Finding the recording on ParlVU",
  thennow: "Looking for what they said before",
  week: "Claude is arranging the week",
  practice: "Listening to the take",
  youtube: "Uploading to YouTube",
  social: "Posting the clip",
  ideas: "Claude is reading the site",
  insights: "Reading YouTube",
  review: "Claude is reading the week's numbers",
  closeup: "Finding the speaker",
  find: "Finding the words",
  kino: "Hearing the stream",
  picture: "Making the pictures",
  record: "Reading the clip",
  script: "Listening to the clips",
  montage: "Listening to the shots",
  sound: "Finding the words",
  ready: "Finding the clips",
  answer: "Making their video ready",
};

/** Work that carries on from where it was when it is begun again. */
const AGAIN = new Set<JobKind>(["montage", "ready", "sound"]);
/** About a minute apart: a deploy swaps the machines over in three or four. */
const MOST_TRIES = 6;
const MACHINE =
  /container|not drawn in \d+ minutes|\((?:502|503|504):|\(500: (?:<|The operation|fetch|Internal)|disconnected|network connection lost|Service Unavailable/i;
/** What to do when a machine was not there: `args` to begin it again with, or
 *  nothing once it has been tried three times. Null for any other failure. Pure. */
export function machineGone(
  j: Pick<Job, "kind" | "args">,
  line: string,
): { args?: string; line: string } | null {
  if (!AGAIN.has(j.kind) || !MACHINE.test(line)) return null;
  const args = JSON.parse(j.args ?? "{}") as { tries?: number };
  const tries = Number(args.tries) || 0;
  return tries < MOST_TRIES
    ? { args: JSON.stringify({ ...args, tries: tries + 1 }), line }
    : {
        line: "The machine that draws it did not answer, after several tries. What was drawn is kept: make it again in a few minutes.",
      };
}

/** A job the minute check has not finished after this long was stopped. */
const STALE_MIN = 20;

/** File a job. The same action on the same thing, still waiting or running,
 *  is not filed twice. */
export async function enqueue(
  env: Env,
  kind: JobKind,
  target: string | null,
  label: string,
  opts: { args?: Record<string, unknown>; page?: string | undefined; expect?: number } = {},
): Promise<{ id: string; already: boolean }> {
  const open = await one<{ id: string }>(
    env.DB,
    "SELECT id FROM admin_jobs WHERE kind = ? AND COALESCE(target, '') = ? AND status IN ('queued', 'running') LIMIT 1",
    [kind, target ?? ""],
  ).catch(() => null);
  if (open) return { id: open.id, already: true };
  const id = newId();
  await run(
    env.DB,
    "INSERT INTO admin_jobs (id, kind, target, label, args, expect_s, page) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      id,
      kind,
      target,
      label.slice(0, 200),
      opts.args ? JSON.stringify(opts.args) : null,
      Math.round(opts.expect ?? EXPECT_S[kind]),
      opts.page ?? null,
    ],
  );
  return { id, already: false };
}

const STOPPED = "You stopped it.";
/** Stop making a video (2027-01-01, the author: "I pressed make the video by
 *  accident. There's no way to cancel it"). What is drawn is kept, the video made
 *  before this one stays, and a piece being drawn is let finish. */
export async function stopMaking(env: Env, target: string): Promise<void> {
  await run(
    env.DB,
    `UPDATE admin_jobs SET status = 'failed', line = ?, finished_at = CURRENT_TIMESTAMP
     WHERE target = ? AND kind IN ('montage', 'commentary') AND status IN ('queued', 'running')`,
    [STOPPED, target],
  );
  await run(
    env.DB,
    `UPDATE clip_commentaries SET status = CASE WHEN out_id IS NULL THEN 'draft' ELSE 'done' END, error = NULL
     WHERE id = ? AND status = 'rendering'`,
    [target],
  );
}
/** Whether the last thing he did with it was to stop it. */
export async function stopped(env: Env, target: string): Promise<boolean> {
  const j = await one<{ line: string | null }>(
    env.DB,
    "SELECT line FROM admin_jobs WHERE target = ? AND kind IN ('montage', 'commentary') ORDER BY created_at DESC, rowid DESC LIMIT 1",
    [target],
  ).catch(() => null);
  return j?.line === STOPPED;
}

/** What Admin shows: everything waiting or running, and what ended in the
 *  last quarter of an hour. */
export async function jobsNow(env: Env): Promise<Job[]> {
  return all<Job>(
    env.DB,
    `SELECT * FROM admin_jobs WHERE status IN ('queued', 'running')
       OR finished_at > datetime('now', '-15 minutes')
     ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'queued' THEN 1 ELSE 2 END, created_at DESC LIMIT 12`,
  ).catch(() => []);
}

/** Which video or clip a job is about, by its name, with a picture of it
 *  (2027-01-01, the author, of the box of finished jobs: "it doesnt tell me what
 *  clip or what time this occured at"). Of several that ended on one thing, the
 *  newest is kept. */
export async function jobsNamed(
  env: Env,
  jobs: Job[],
): Promise<Array<Job & { name: string; pic: string }>> {
  const ended = new Set<string>();
  const left = jobs.filter((j) => {
    if (!j.target || j.status === "queued" || j.status === "running") return true;
    if (ended.has(j.target) || jobFor(jobs, j.target)) return false;
    return ended.add(j.target);
  });
  const { clipById, clipHeadline } = await import("./data");
  const { planOf, stackById } = await import("./stack");
  return Promise.all(
    left.map(async (j) => {
      // A post's target is "<clip>:<network>".
      const id = (j.target ?? "").split(":")[0] ?? "";
      const r = await stackById(env, id).catch(() => null);
      if (r) {
        const plan = planOf(r);
        const t = plan.parts.find((p) => p.kind === "turn");
        const c = plan.parts.find((p) => p.kind === "clip");
        return {
          ...j,
          name: plan.title,
          pic: t
            ? `/admin/videos/${r.id}/turn/${t.id}.jpg`
            : c?.kind === "clip"
              ? `/clips/${c.clip}.jpg`
              : "",
        };
      }
      const c = await clipById(env, id).catch(() => null);
      return {
        ...j,
        name: c ? clipHeadline(c) : "",
        pic: c?.clip_key ? `/clips/${c.id}.jpg` : "",
      };
    }),
  );
}

/** The open job on one thing (a clip being cut), for its row and page. */
export function jobFor(jobs: Job[], target: string): Job | undefined {
  const open = jobs.filter(
    (j) => j.target === target && (j.status === "queued" || j.status === "running"),
  );
  // What he asked for comes before what is being got ready for it.
  return open.find((j) => j.kind !== "ready") ?? open[0];
}

/** The job, as the page's script reads it. */
export function jobView(j: Job, now = Date.now()) {
  const t = (s: string | null) => (s ? Date.parse(`${s.replace(" ", "T")}Z`) : null);
  const started = t(j.started_at);
  const ended = t(j.finished_at);
  return {
    id: j.id,
    kind: j.kind,
    target: j.target,
    label: j.label,
    status: j.status,
    stage: j.stage,
    pct: j.pct,
    expect: j.expect_s,
    line: j.line,
    page: j.page,
    at: ended,
    elapsed: started ? Math.max(0, Math.round(((ended ?? now) - started) / 1000)) : 0,
  };
}

/** The share of the bar to fill: the stage reached, or the time so far
 *  against the usual time, whichever is further, never full until done. */
export function barShare(j: { status: string; pct: number; elapsed: number; expect: number }) {
  if (j.status === "done" || j.status === "failed") return 100;
  if (j.status === "queued") return 2;
  const byTime = (j.elapsed / Math.max(1, j.expect)) * 100;
  return Math.round(Math.min(95, Math.max(j.pct, byTime, 4)));
}

/** Say how far a job has got. */
export type Stage = (stage: string, pct: number) => Promise<void>;

const stageFor =
  (env: Env, id: string): Stage =>
  async (stage, pct) => {
    await run(env.DB, "UPDATE admin_jobs SET stage = ?, pct = ? WHERE id = ?", [
      stage.slice(0, 120),
      Math.max(0, Math.min(99, Math.round(pct))),
      id,
    ]).catch(() => null);
  };

/** Run what is queued. A video he has asked for has a line of its own, so it is
 *  never behind something being got ready (2027-01-01: one waited 83 seconds to
 *  start behind the clips of three others). */
export async function runJobs(
  env: Env,
  budgetMs = 12 * 60_000,
  f: Fetch = fetch,
): Promise<string[]> {
  await run(
    env.DB,
    `UPDATE admin_jobs SET status = 'failed', finished_at = CURRENT_TIMESTAMP,
       line = 'It stopped before it finished. Press the button again.'
     WHERE status = 'running' AND started_at < datetime('now', '-${STALE_MIN} minutes')`,
  ).catch(() => null);
  const [films, rest] = await Promise.all([
    runLine(env, "film", "kind = 'montage'", budgetMs, f),
    runLine(env, "jobs", "kind <> 'montage'", budgetMs, f),
  ]);
  return [...films, ...rest];
}

/** One line of jobs, oldest first, until nothing is left or the time is spent.
 *  One runner at a time in each. */
async function runLine(
  env: Env,
  lock: string,
  which: string,
  budgetMs: number,
  f: Fetch,
): Promise<string[]> {
  const waiting = await one(
    env.DB,
    `SELECT id FROM admin_jobs WHERE status = 'queued' AND ${which} LIMIT 1`,
  ).catch(() => null);
  if (!waiting) return [];
  if (!(await claim(env, lock, 14))) return [];
  const t0 = Date.now();
  const lines: string[] = [];
  try {
    // What he is waiting for goes ahead of a batch of lookups (record.ts).
    while (Date.now() - t0 < budgetMs) {
      const j = await one<Job>(
        env.DB,
        `SELECT * FROM admin_jobs WHERE status = 'queued' AND ${which} ORDER BY kind = 'record', created_at LIMIT 1`,
      );
      if (!j) break;
      // Its clips are still being got ready: that stops as soon as it sees this
      // one waiting, and two at once would draw the same things.
      if (
        j.kind === "montage" &&
        (await one(
          env.DB,
          "SELECT id FROM admin_jobs WHERE kind = 'ready' AND target = ? AND status = 'running' LIMIT 1",
          [j.target ?? ""],
        ))
      ) {
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      const got = await run(
        env.DB,
        "UPDATE admin_jobs SET status = 'running', started_at = CURRENT_TIMESTAMP, stage = ?, pct = MAX(pct, 3) WHERE id = ? AND status = 'queued'",
        [j.stage ?? FIRST_STAGE[j.kind] ?? "Working", j.id],
      );
      if (!((got as { meta?: { changes?: number } }).meta?.changes ?? 0)) continue;
      const r = await runOne(env, j, stageFor(env, j.id), f).catch(
        (e: Error): Awaited<ReturnType<typeof runOne>> => ({
          ok: false,
          line: e.message,
        }),
      );
      // The machine it is drawn on was not there, or went away: that is not his
      // to do anything about, and what was drawn is kept (2027-01-01, a video
      // ended on "Maximum number of running container instances exceeded").
      const again = r.ok ? null : machineGone(j, r.line);
      if (again?.args) {
        await run(
          env.DB,
          "UPDATE admin_jobs SET status = 'queued', stage = 'Trying again in a minute', args = ? WHERE id = ? AND status = 'running'",
          [again.args, j.id],
        );
        lines.push(`${j.label}: trying again. ${r.line}`);
        break;
      }
      if (again) {
        r.line = again.line;
        await run(
          env.DB,
          "UPDATE clip_commentaries SET error = ? WHERE id = ? AND status = 'failed'",
          [r.line, j.target ?? ""],
        ).catch(() => null);
      }
      if (r.more) {
        // Long work goes back in the line and carries on in the next run.
        await run(
          env.DB,
          "UPDATE admin_jobs SET status = 'queued' WHERE id = ? AND status = 'running'",
          [j.id],
        );
        lines.push(`${j.label}: ${r.line}`);
        break;
      }
      if (r.ok && r.id) await forStory(env, j, r.id).catch(() => null);
      await run(
        env.DB,
        "UPDATE admin_jobs SET status = ?, line = ?, pct = 100, finished_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'running'",
        [r.ok ? "done" : "failed", r.line.slice(0, 600), j.id],
      );
      lines.push(`${j.label}: ${r.line}`);
    }
  } finally {
    await release(env, lock);
  }
  return lines;
}

/** A clip cut from a story's lists belongs to that story (2026-12-25). */
async function forStory(env: Env, j: Job, clip: string): Promise<void> {
  const a = JSON.parse(j.args ?? "{}") as { story?: { slug?: string; user?: string } };
  if (!a.story?.slug || !a.story.user) return;
  const { madeFor } = await import("../story/store");
  await madeFor(env, a.story.user, a.story.slug, "clip", clip);
}

/** What is being cut for a story now, and what failed in the last day. */
export async function cutsFor(env: Env, slug: string): Promise<Job[]> {
  return all<Job>(
    env.DB,
    `SELECT * FROM admin_jobs WHERE kind IN ('stretch', 'hansard', 'find')
       AND json_extract(args, '$.story.slug') = ?
       AND (status IN ('queued', 'running') OR (status = 'failed' AND finished_at > datetime('now', '-1 day')))
     ORDER BY created_at DESC LIMIT 12`,
    [slug],
  );
}

/** Mark a clip as being cut while its job runs, and put it back if the cut
 *  ended without a status of its own. */
async function asCutting<T>(env: Env, id: string, work: () => Promise<T>): Promise<T> {
  const before = await one<{ status: string }>(
    env.DB,
    "SELECT status FROM clip_moments WHERE id = ?",
    [id],
  );
  await run(
    env.DB,
    "UPDATE clip_moments SET status = 'cutting', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [id],
  );
  try {
    return await work();
  } finally {
    await run(env.DB, "UPDATE clip_moments SET status = ? WHERE id = ? AND status = 'cutting'", [
      before?.status === "cutting" ? "planned" : (before?.status ?? "planned"),
      id,
    ]).catch(() => null);
  }
}

async function runOne(
  env: Env,
  j: Job,
  stage: Stage,
  f: Fetch,
): Promise<{ ok: boolean; line: string; id?: string | undefined; more?: boolean }> {
  const id = j.target ?? "";
  switch (j.kind) {
    case "cut": {
      const m = await one<{ segments: string | null }>(
        env.DB,
        "SELECT segments FROM clip_moments WHERE id = ?",
        [id],
      );
      if (!m) return { ok: false, line: "That clip is gone." };
      return asCutting(env, id, () =>
        m.segments ? cutPlanned(env, id, f, {}, stage) : cutMoment(env, id, f),
      );
    }
    case "choose": {
      await run(
        env.DB,
        "UPDATE clip_moments SET status = 'chosen', post = COALESCE(post, quote), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [id],
      );
      return asCutting(env, id, () => cutMoment(env, id, f));
    }
    case "vertical":
      return cutVertical(env, id, f);
    case "record": {
      const { makeRecord } = await import("./record");
      const { writer } = JSON.parse(j.args ?? "{}") as { writer?: "sonnet" | "opus" };
      return makeRecord(env, id, stage, { writer });
    }
    case "answer": {
      const { prepare } = await import("./answer");
      return prepare(env, id, stage, f);
    }
    case "script": {
      const { writeScript } = await import("./writer");
      return writeScript(env, id, JSON.parse(j.args ?? "{}"), stage);
    }
    case "closeup": {
      // A close-up test (2026-12-16): the 9:16 crop, with and without the
      // long pauses.
      const { makeCloseup } = await import("./closeup");
      return makeCloseup(env, id, f, stage);
    }
    case "social": {
      // The target is "<clip>:<network>" so one clip can go to several at once.
      const [clip, net] = id.split(":");
      const { isNetwork, postClipTo } = await import("./social");
      if (!clip || !net || !isNetwork(net)) return { ok: false, line: "No such network." };
      return postClipTo(env, clip, net, f);
    }
    case "youtube": {
      const { sendYouTube } = await import("./youtube");
      let form: "short" | "video" | undefined;
      let channel: 1 | 2 | 3 = 1;
      try {
        const a = JSON.parse(j.args ?? "{}") as { form?: string; channel?: number };
        if (a.form === "short" || a.form === "video") form = a.form;
        if (a.channel === 2 || a.channel === 3) channel = a.channel;
      } catch {}
      return sendYouTube(env, id, { f, channel, ...(form ? { form } : {}) });
    }
    case "cut-next": {
      const r = await cutNextPlanned(env, 3, f);
      return { ok: true, line: r.lines.join(" ") || "Nothing planned to cut." };
    }
    case "check": {
      if (!(await claim(env, "watch", 25)))
        return { ok: false, line: "A check was already running; its results show when it ends." };
      try {
        // A target names one source (Admin's Sources page, Check now).
        const { SOURCE_KEYS } = await import("./source-registry");
        // `web:<channel>` is a video asked for by its link (outside.ts).
        const only =
          id && (SOURCE_KEYS.has(id) || id.startsWith("web:")) ? (id as SourceKey) : undefined;
        // Recordings asked for by id (`POST /v1/admin/clips/read?ids=`): a
        // long one is transcribed for minutes, longer than a request lasts.
        const a = JSON.parse(j.args || "{}") as { ids?: unknown };
        const ids = Array.isArray(a.ids) ? a.ids.map(String).slice(0, 5) : [];
        // While finding clips is paused, a check asked for by id reads what he
        // asked for by link and nothing else: on 30 December one also looked for
        // the day's news and asked for 13 videos of it.
        const { clippingPaused } = await import("./queue");
        if (!only && (await clippingPaused(env)) !== null) {
          const own = ids.length
            ? await all<{ source: string }>(
                env.DB,
                `SELECT DISTINCT source FROM clip_sources WHERE source LIKE 'web:%' AND id IN (${ids.map(() => "?").join(",")})`,
                ids,
              )
            : [];
          if (!own.length) return { ok: false, line: "Finding clips is paused." };
          const lines: string[] = [];
          for (const s of own)
            lines.push(...(await runClipWatch(env, { f, only: s.source as SourceKey, ids })).lines);
          return { ok: true, line: lines.join(" ") || "Nothing new." };
        }
        const r = await runClipWatch(env, {
          f,
          ...(only ? { only } : {}),
          ...(ids.length ? { ids } : {}),
        });
        return { ok: true, line: r.lines.join(" ") || "Nothing new." };
      } finally {
        await release(env, "watch");
      }
    }
    case "plan": {
      const r = await planSession(env, id, f, { force: true });
      return { ok: r.ok, line: r.lines.join(" ") };
    }
    case "pick": {
      const r = await pickAndCut(env, id, f);
      return { ok: r.ok, line: r.lines.join(" ") };
    }
    case "picture": {
      const a = JSON.parse(j.args ?? "{}") as { part?: string; what?: string };
      // A picture for a line of a video (shows.ts).
      if (!a.part || !a.what) return { ok: false, line: "No line was given for the picture." };
      const { drawPicture } = await import("./shows");
      return drawPicture(env, id, a.part, a.what);
    }
    // "montage" is a video with turns in it: drawn over as many runs as it
    // takes, so it waits behind shorter work.
    case "montage":
    case "commentary":
    case "practice": {
      const r = await renderCommentary(env, id, f, stage);
      return { ok: r.ok, line: r.line, ...(r.more ? { more: true } : {}) };
    }
    case "ready": {
      // The clips of a video to read, drawn before he starts (spoken.ts).
      const { getReady } = await import("./spoken");
      return getReady(env, id, stage, f);
    }
    case "sound": {
      // A film's sound by itself, before it is drawn (turns.ts).
      const { makeSound } = await import("./turns");
      return makeSound(env, id, stage, f);
    }
    case "kino": {
      // Kino Casino (kino.ts): one part of a stream heard; the last part
      // plans the cuts. The target is "<recording>#<part>".
      const { hearKinoPart } = await import("./kino");
      return hearKinoPart(env, String(j.target ?? ""), f, stage);
    }
    case "find": {
      // Find this moment (2026-12-17): read the linked recording if need
      // be, find the words, cut the stretch around them.
      const a = JSON.parse(j.args || "{}") as { quote?: string; link?: string };
      const { findMoment } = await import("./find");
      const r = await findMoment(env, { quote: a.quote ?? "", link: a.link }, f);
      return { ok: r.ok, line: r.line, id: r.id };
    }
    case "stretch": {
      // A stretch found in the footage library, cut as a clip of its own.
      const a = JSON.parse(j.args || "{}") as {
        source?: string;
        from?: number;
        to?: number;
        post?: string;
        related?: string[];
      };
      const r = await cutStretch(
        env,
        String(a.source ?? ""),
        Number(a.from),
        Number(a.to),
        a.post || null,
        f,
        a.related ?? [],
      );
      return { ok: r.ok, line: r.line, id: r.id };
    }
    case "week": {
      // This week in Parliament, arranged now (its cut is filed as a job).
      const { planWeek } = await import("./watch");
      const r = await planWeek(env, f, { force: true });
      return { ok: r.ok, line: r.lines.join(" ") };
    }
    case "thennow": {
      // Said then, said now (2026-12-10): an earlier answer found and paired.
      const { makeThenNow } = await import("./then-now");
      const r = await makeThenNow(env, String(j.target ?? ""), f);
      return { ok: r.ok, line: r.line };
    }
    case "ideas": {
      // Video essay ideas from across the site (2026-12-13).
      const { proposeIdeas } = await import("./essay-ideas");
      return proposeIdeas(env, f);
    }
    case "insights": {
      // Watch time, the breakout radar and comments (2026-12-15).
      const { readInsights } = await import("./yt-insights");
      const lines = await readInsights(env, f, true);
      return { ok: true, line: lines.join(" ") };
    }
    case "review": {
      // The weekly review, run now (2026-12-16).
      const { runReview } = await import("./review");
      const r = await runReview(env, f);
      return { ok: r.ok, line: r.line };
    }
    case "hansard": {
      // A Hansard answer found in its video and cut (2026-12-10).
      const { videoForHansard } = await import("./hansard-video");
      const a = JSON.parse(j.args || "{}") as { item?: string };
      const r = await videoForHansard(env, String(a.item ?? ""), f);
      return { ok: r.ok, line: r.line, id: r.id };
    }
  }
  return { ok: false, line: "Unknown job." };
}
