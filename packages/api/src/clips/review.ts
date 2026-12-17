// The weekly review (2026-12-16, the author: "is there a way to continuously
// improve … the descriptions, the titles, the video edits themselves"). Once
// a week, on Monday from 9 am Ottawa, one Claude call reads how the last
// seven days' clips did: views on YouTube and TikTok, how long people stayed,
// how many were still there at three seconds, each clip's first words,
// length, headline, post and the posting score it was given. It proposes
// three to five changes to how the editor cuts, titles and scores, each with
// the numbers behind it. Nothing changes until the author approves a rule on
// Clips → YouTube; approved rules are given to the editor with every plan.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { statsOf } from "./buffer-stats";
import { callClaude } from "./judge";
import { FAIR_START } from "./predict";

type Fetch = typeof fetch;
import { keptAt } from "./yt-insights";

export const AREAS = [
  "opening",
  "length",
  "headline",
  "post",
  "scoring",
  "subject",
  "other",
] as const;
export type Area = (typeof AREAS)[number];

export interface Rule {
  id: string;
  created_at: string;
  week: string;
  area: Area;
  rule: string;
  why: string;
  evidence: string;
  status: "proposed" | "on" | "off" | "dismissed";
}

/** A review needs this many clips with numbers, or it says nothing. */
export const MIN_CLIPS = 10;
/** Rules the editor is given at most, newest first. */
export const MAX_ACTIVE = 12;
/** The review runs on Monday from this Ottawa hour. */
export const REVIEW_HOUR = 9;

export interface ReviewClip {
  id: string;
  day: string;
  kind: string | null;
  headline: string | null;
  post: string | null;
  post_score: number | null;
  post_timing: number | null;
  source_title: string | null;
  story: string | null;
  seconds: number | null;
  yt_views: number | null;
  yt_avg_pct: number | null;
  kept3: number | null;
  tiktok_views: number | null;
  tiktok_avg_s: number | null;
  x_views: number | null;
  opening: string | null;
}

/** One clip as the review reads it. Pure. */
export function clipLine(c: ReviewClip, n: number): string {
  const len =
    c.seconds != null
      ? `${Math.floor(c.seconds / 60)}:${String(Math.round(c.seconds % 60)).padStart(2, "0")}`
      : "?";
  const parts = [
    `[${n}] ${c.day}, ${c.kind ?? "clip"}, ${len}, scored ${c.post_score ?? "?"}${c.post_timing ? ` (+${c.post_timing} timing)` : ""}, from ${c.source_title ?? "?"}${c.story ? `, story ${c.story}` : ""}`,
    `  YouTube: ${c.yt_views ?? "not posted"} views${c.yt_avg_pct != null ? `, ${Math.round(c.yt_avg_pct)}% watched on average` : ""}${c.kept3 != null ? `, ${Math.round(c.kept3 * 100)}% still there at 3 s` : ""}`,
    `  TikTok: ${c.tiktok_views ?? "not posted"}${c.tiktok_views != null ? " views" : ""}${c.tiktok_avg_s ? `, ${Math.round(c.tiktok_avg_s)} s watched on average` : ""}`,
    c.x_views != null ? `  X: ${c.x_views} views` : "",
    `  Headline: ${c.headline ?? ""}`,
    c.post ? `  Post: ${c.post.replace(/\s+/g, " ").slice(0, 240)}` : "",
    c.opening ? `  First words: "${c.opening.replace(/\s+/g, " ").slice(0, 140)}"` : "",
  ];
  return parts.filter(Boolean).join("\n");
}

/** The last seven days' posted clips with whatever numbers came back. */
export async function reviewClips(env: Env, days = 7): Promise<ReviewClip[]> {
  const rows = await all<{
    id: string;
    day: string;
    kind: string | null;
    headline: string | null;
    post: string | null;
    post_score: number | null;
    post_timing: number | null;
    source_title: string | null;
    story: string | null;
    clip_start: number | null;
    clip_end: number | null;
    yt_views: number | null;
    yt_avg_pct: number | null;
    yt_curve: string | null;
    net_stats: string | null;
    x_views: number | null;
    burn_cues: string | null;
  }>(
    env.DB,
    `SELECT m.id, m.day, m.kind, m.headline, m.post, m.post_score, m.post_timing, s.title AS source_title, m.story,
            m.clip_start, m.clip_end, m.yt_views, m.yt_avg_pct, m.yt_curve, m.net_stats, m.x_views, m.burn_cues
     FROM clip_moments m LEFT JOIN clip_sources s ON s.id = m.source_id
     WHERE m.day >= date('now', '-${days} day') AND m.day <= date('now', '-1 day')
       AND (m.yt_views IS NOT NULL OR m.net_stats IS NOT NULL OR m.x_views IS NOT NULL)
     ORDER BY m.day DESC LIMIT 120`,
  ).catch(() => []);
  // A count under FAIR_START is an upload nobody was shown: no lesson.
  const fair = (v: number | null | undefined) => (v != null && v >= FAIR_START ? v : null);
  return rows
    .map((r) => {
      const seconds =
        r.clip_end != null && r.clip_start != null ? Math.max(0, r.clip_end - r.clip_start) : null;
      let curve: number[] = [];
      try {
        curve = r.yt_curve ? (JSON.parse(r.yt_curve) as number[]) : [];
      } catch {}
      let opening: string | null = null;
      try {
        const cues = JSON.parse(r.burn_cues ?? "[]") as Array<{ text?: string }>;
        opening =
          cues
            .slice(0, 3)
            .map((c) => c.text ?? "")
            .join(" ")
            .trim() || null;
      } catch {}
      const tt = statsOf(r.net_stats).tiktok;
      return {
        id: r.id,
        day: r.day,
        kind: r.kind,
        headline: r.headline,
        post: r.post,
        post_score: r.post_score,
        post_timing: r.post_timing,
        source_title: r.source_title,
        story: r.story,
        seconds,
        yt_views: fair(r.yt_views),
        yt_avg_pct: r.yt_avg_pct,
        kept3: curve.length && seconds ? keptAt(curve, 3, seconds) : null,
        tiktok_views: fair(tt?.views),
        tiktok_avg_s: tt?.avg_s ?? null,
        x_views: r.x_views,
        opening,
      };
    })
    .filter((r) => r.yt_views != null || r.tiktok_views != null || r.x_views != null);
}

export const REVIEW_SYSTEM = `You review a week of short political video clips for Canopticon, an independent research publication by Chris Telford. The clips are cut by an editor (another model) from Parliament, press conferences and news channels, and posted to YouTube (as Shorts), TikTok and X. You are given every clip of the last seven days that has numbers: views on each network, on YouTube the average share watched and how many were still there three seconds in, on TikTok the average seconds watched, and each clip's first words, length, headline, post and the posting score the editor gave it (1 to 10, plus up to 2 timing points).

Find what separates the clips people watched from the ones they skipped, and propose three to five changes to how the editor works: how a cut opens, how long it runs, how the headline and the post are written, what scores high, which subjects or speakers to favour. Each change must:
- be a rule the editor can follow when planning the next session, in one or two plain sentences, said the way a person would say it;
- rest on the numbers given: name the clips by their [number] and the figures that show it, comparing like with like (the same network, similar lengths);
- be honest about how sure it is: a week is a small sample, so say so where the pattern rests on a few clips, and never invent a figure;
- never ask for anything misleading: no clickbait wording, no cutting someone's words so they mean something else, no party favoured.
TikTok is where most of the audience is. Uploads that drew under 25 views on a network are left out for that network: they were shown to almost nobody, which says nothing about the clip.
If a rule already in effect (listed) is contradicted by this week's numbers, say so and propose retiring it. If the week shows nothing clear, propose fewer rules; never pad.
Answer with the propose_rules tool.`;

export const REVIEW_TOOL = {
  name: "propose_rules",
  description: "Propose changes to how the editor cuts, titles and scores clips.",
  input_schema: {
    type: "object",
    properties: {
      summary: {
        type: "string",
        description: "Two or three plain sentences: what the week showed.",
      },
      rules: {
        type: "array",
        items: {
          type: "object",
          properties: {
            area: { type: "string", enum: [...AREAS] },
            rule: { type: "string", description: "The rule, one or two plain sentences." },
            why: { type: "string", description: "Why, in a sentence." },
            evidence: {
              type: "string",
              description: "The clips by [number] and the figures that show it.",
            },
          },
          required: ["area", "rule", "why", "evidence"],
        },
      },
      retire: {
        type: "array",
        items: { type: "string" },
        description: "Ids of rules in effect this week's numbers contradict.",
      },
    },
    required: ["summary", "rules"],
  },
} as const;

/** The tool's answer, checked: three to five rules at most, each with a known
 *  area and evidence naming a clip; retirements only of rules in effect. Pure. */
export function parseReview(
  input: unknown,
  activeIds: string[],
): {
  summary: string;
  rules: Array<Omit<Rule, "id" | "created_at" | "week" | "status">>;
  retire: string[];
} {
  const o = (input ?? {}) as { summary?: unknown; rules?: unknown; retire?: unknown };
  const rules = (Array.isArray(o.rules) ? o.rules : [])
    .map((r) => r as { area?: unknown; rule?: unknown; why?: unknown; evidence?: unknown })
    .filter(
      (r) =>
        typeof r.rule === "string" &&
        r.rule.trim().length > 10 &&
        typeof r.evidence === "string" &&
        /\[\d+\]/.test(r.evidence),
    )
    .map((r) => ({
      area: (AREAS as readonly string[]).includes(String(r.area))
        ? (String(r.area) as Area)
        : "other",
      rule: String(r.rule).trim().slice(0, 400),
      why: String(r.why ?? "")
        .trim()
        .slice(0, 300),
      evidence: String(r.evidence).trim().slice(0, 600),
    }))
    .slice(0, 5);
  const retire = (Array.isArray(o.retire) ? o.retire : [])
    .map(String)
    .filter((id) => activeIds.includes(id));
  return { summary: typeof o.summary === "string" ? o.summary.slice(0, 800) : "", rules, retire };
}

export async function rules(env: Env): Promise<Rule[]> {
  return all<Rule>(
    env.DB,
    "SELECT * FROM clip_rules WHERE status != 'dismissed' ORDER BY created_at DESC LIMIT 60",
  ).catch(() => []);
}

/** The rules the editor is given: the approved ones, newest first. */
export async function activeRules(env: Env): Promise<string[]> {
  const on = await all<{ rule: string }>(
    env.DB,
    `SELECT rule FROM clip_rules WHERE status = 'on' ORDER BY created_at DESC LIMIT ${MAX_ACTIVE}`,
  ).catch(() => []);
  return on.map((r) => `- ${r.rule}`);
}

export async function setRule(env: Env, id: string, status: Rule["status"]): Promise<void> {
  await run(env.DB, "UPDATE clip_rules SET status = ?, decided_at = datetime('now') WHERE id = ?", [
    status,
    id,
  ]);
}

/** The week's Monday, for marking a review. Pure. */
export function weekOf(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * 86400_000).toISOString().slice(0, 10);
}

const rid = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

/** Runs the review now: reads the week, asks Claude, files the proposals. */
export async function runReview(
  env: Env,
  f: Fetch = fetch,
  today = new Date().toISOString().slice(0, 10),
): Promise<{ ok: boolean; line: string; summary?: string }> {
  const clips = await reviewClips(env);
  if (clips.length < MIN_CLIPS)
    return {
      ok: true,
      line: `The weekly review needs ${MIN_CLIPS} clips with numbers; ${clips.length} so far.`,
    };
  const active = await all<{ id: string; rule: string }>(
    env.DB,
    "SELECT id, rule FROM clip_rules WHERE status = 'on' ORDER BY created_at DESC",
  ).catch(() => []);
  const user = `${
    active.length
      ? `Rules in effect (id: rule):\n${active.map((r) => `${r.id}: ${r.rule}`).join("\n")}\n\n`
      : "No rules in effect yet.\n\n"
  }The week's clips:\n\n${clips.map((c, i) => clipLine(c, i + 1)).join("\n\n")}`;
  const res = await callClaude(
    env,
    { system: REVIEW_SYSTEM, tool: REVIEW_TOOL, user, maxTokens: 4000 },
    f,
  );
  if ("error" in res) return { ok: false, line: `The weekly review failed: ${res.error}` };
  const { spend } = await import("./watch");
  await spend(env, "claude-review", res.cents);
  const parsed = parseReview(
    res.input,
    active.map((r) => r.id),
  );
  const week = weekOf(today);
  for (const r of parsed.rules)
    await run(
      env.DB,
      "INSERT INTO clip_rules (id, week, area, rule, why, evidence, status) VALUES (?, ?, ?, ?, ?, ?, 'proposed')",
      [rid(), week, r.area, r.rule, r.why, r.evidence],
    );
  for (const id of parsed.retire)
    await run(env.DB, "UPDATE clip_rules SET retire_suggested = 1 WHERE id = ?", [id]);
  await run(
    env.DB,
    "INSERT OR REPLACE INTO clip_reviews (week, summary, clips, cents) VALUES (?, ?, ?, ?)",
    [week, parsed.summary, clips.length, res.cents],
  );
  return {
    ok: true,
    line: `The weekly review read ${clips.length} clips and proposed ${parsed.rules.length} rule${parsed.rules.length === 1 ? "" : "s"}${parsed.retire.length ? `, and suggested retiring ${parsed.retire.length}` : ""}.`,
    summary: parsed.summary,
  };
}

/** Each check: on Monday from REVIEW_HOUR Ottawa, once a week. */
export async function maybeReview(env: Env, f: Fetch, now = new Date()): Promise<string | null> {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  if (get("weekday") !== "Mon" || Number(get("hour")) < REVIEW_HOUR) return null;
  const today = `${get("year")}-${get("month")}-${get("day")}`;
  const done = await one<{ week: string }>(env.DB, "SELECT week FROM clip_reviews WHERE week = ?", [
    weekOf(today),
  ]).catch(() => null);
  if (done) return null;
  return (await runReview(env, f, today)).line;
}

export async function lastReview(
  env: Env,
): Promise<{ week: string; summary: string; clips: number; cents: number } | null> {
  return one<{ week: string; summary: string; clips: number; cents: number }>(
    env.DB,
    "SELECT week, summary, clips, cents FROM clip_reviews ORDER BY week DESC LIMIT 1",
  ).catch(() => null);
}
