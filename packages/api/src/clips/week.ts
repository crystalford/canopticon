// This week in Parliament (2026-12-10, the author: "we need to come up with
// more stuff like 'this week in parliament' and … figure out other things we
// can do with assembling and arranging"). Once a week, on Friday after
// Question Period, one call reads the week's cuts (what the editor already
// planned and the cutter made, from the House first) and arranges the week:
// three to six stories, each a few stretches, in order of what mattered,
// each with a plain heading and a short summary from the material given.
// That makes two things: one joined video with a chapter title at each
// story (the renderer's headline card, again at each part), and a written
// post, drafted for Substack, with each story's summary and where to watch
// and read it. No transcript is read again, so it is one small call.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { type AcrossItem, type AcrossSegment, acrossPrompt } from "./across";
import { type PlannedSegment, storyName } from "./editor";

export const WEEK_MIN_STORIES = 3;
export const WEEK_MAX_STORIES = 6;
export const WEEK_MAX_STRETCHES = 14;
export const WEEK_MIN_S = 120;
export const WEEK_MAX_S = 600;
/** The week is arranged at the first check from this hour on Friday,
 *  Ottawa. */
export const WEEK_HOUR = 15;
export const WEEK_STORY = "This week in Parliament";
const AIR_S = 2.3;

export const WEEK_SYSTEM = `You are the video editor for Canopticon, an independent research publication. Below are the cuts made this week from Canada's House of Commons, its Senate and their committees, each with its posting score (1 to 10, how much it matters), its running story, and its stretches (who speaks, the first and last words). Arrange the week into one programme, "This week in Parliament": the stories that mattered most, each told in a few stretches.

Rules:
- ${WEEK_MIN_STORIES} to ${WEEK_MAX_STORIES} stories, most important first. A story is one subject: stretches about something else belong to another story or to none.
- Each story takes one to four stretches, by item and stretch number, in the order that makes it clear: a question and its answer, then a follow-up or the same subject in another room or on another day.
- Never arrange it so an answer seems to reply to a question it did not answer.
- The whole programme runs ${WEEK_MIN_S / 60} to ${WEEK_MAX_S / 60} minutes; aim for five to eight. At most ${WEEK_MAX_STRETCHES} stretches in all, none twice.
- Prefer the House's Question Period; take the Senate or a committee only where it is among the week's best.
- Never prefer or avoid a subject because of a party.

Write, from the material given only:
- "intro": two plain sentences naming the week's main stories, the way a person would say it.
- For each story, "heading": under 60 characters, naming the subject plainly ("Stellantis and the Brampton plant", "Bail reform in both chambers"); no verdict, no colon, no quotation. "story": the running story's name as given, when it has one. "summary": two or three plain sentences: who said what, and where it stands. Only what the material says.
Use the plan_week tool.`;

export const WEEK_TOOL = {
  name: "plan_week",
  description: "The week's programme, its stories in order.",
  input_schema: {
    type: "object",
    properties: {
      intro: { type: "string" },
      stories: {
        type: "array",
        items: {
          type: "object",
          properties: {
            heading: { type: "string" },
            story: { type: "string" },
            summary: { type: "string" },
            parts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  item: { type: "integer" },
                  stretch: { type: "integer" },
                },
                required: ["item", "stretch"],
              },
            },
          },
          required: ["heading", "summary", "parts"],
        },
      },
    },
    required: ["intro", "stories"],
  },
} as const;

export interface WeekItem extends AcrossItem {
  score: number | null;
}

export interface WeekStory {
  heading: string;
  story: string;
  summary: string;
  /** The cuts its stretches come from (for "watch" links). */
  clips: string[];
  related: string[];
  segments: AcrossSegment[];
}

export interface WeekPlan {
  intro: string;
  stories: WeekStory[];
}

const secs = (g: PlannedSegment) => Math.max(0, g.to - g.from) + AIR_S;

/** The prompt: the shared list of cuts, with each one's score. */
export function weekPrompt(items: WeekItem[], headlines: string[]): string {
  const scored = items.map((it) => ({
    ...it,
    headline: `${it.headline}${it.score != null ? ` [score ${it.score}]` : ""}`,
  }));
  return acrossPrompt(scored, headlines);
}

/** Check the arrangement: real stretches, none twice, story and length
 *  limits. Stories that break a rule are dropped; too few left is no week. */
export function parseWeek(
  input: unknown,
  items: WeekItem[],
): { plan: WeekPlan | null; dropped: string[] } {
  const raw = input as { intro?: unknown; stories?: unknown };
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const list = Array.isArray(raw?.stories) ? (raw.stories as Array<Record<string, unknown>>) : [];
  const dropped: string[] = [];
  const used = new Set<string>();
  const stories: WeekStory[] = [];
  let total = 0;
  let count = 0;
  for (const t of list) {
    const heading = str(t.heading).slice(0, 90);
    const name = heading || "A story";
    if (stories.length >= WEEK_MAX_STORIES) {
      dropped.push(`${name}: more than ${WEEK_MAX_STORIES} stories`);
      continue;
    }
    const parts = Array.isArray(t.parts) ? (t.parts as Array<Record<string, unknown>>) : [];
    const segments: AcrossSegment[] = [];
    const clips: string[] = [];
    const related: string[] = [];
    let bad = "";
    for (const p of parts.slice(0, 4)) {
      const it = items[Number(p?.item) - 1];
      const g = it?.stretches[Number(p?.stretch) - 1];
      if (!it || !g) {
        bad = "names a stretch that is not listed";
        break;
      }
      const key = `${it.source}:${g.from}`;
      if (used.has(key)) continue;
      used.add(key);
      segments.push({ ...g, source: it.source });
      if (!clips.includes(it.id)) clips.push(it.id);
      for (const r of it.related) if (!related.includes(r)) related.push(r);
    }
    if (!bad && !segments.length) bad = "no stretches";
    const len = segments.reduce((n, g) => n + secs(g), 0);
    if (!bad && count + segments.length > WEEK_MAX_STRETCHES)
      bad = `past ${WEEK_MAX_STRETCHES} stretches`;
    if (!bad && total + len > WEEK_MAX_S) bad = `past ${WEEK_MAX_S / 60} minutes`;
    if (!bad && !heading) bad = "no heading";
    if (bad) {
      dropped.push(`${name}: ${bad}`);
      continue;
    }
    total += len;
    count += segments.length;
    stories.push({
      heading,
      story: storyName(t.story),
      summary: str(t.summary).slice(0, 700),
      clips,
      related: related.slice(0, 3),
      segments,
    });
  }
  if (stories.length < WEEK_MIN_STORIES) {
    dropped.push(`only ${stories.length} stories`);
    return { plan: null, dropped };
  }
  if (total < WEEK_MIN_S) {
    dropped.push(`${Math.round(total)} seconds in all, under ${WEEK_MIN_S}`);
    return { plan: null, dropped };
  }
  return { plan: { intro: str(raw?.intro).slice(0, 600), stories }, dropped };
}

/** The joined cut's stretches, each story's first marked with its heading
 *  (the renderer's chapter title). */
export function weekSegments(plan: WeekPlan): Array<AcrossSegment & { chapter?: string }> {
  return plan.stories.flatMap((s) =>
    s.segments.map((g, i) => (i === 0 ? { ...g, chapter: s.heading } : g)),
  );
}

const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );

/** "7 to 11 December 2026", "30 November to 4 December 2026". */
export function weekSpan(monday: string, friday: string): string {
  const [y1, m1, d1] = monday.split("-").map(Number);
  const [y2, m2, d2] = friday.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return friday;
  if (y1 !== y2) return `${d1} ${MONTHS[m1 - 1]} ${y1} to ${d2} ${MONTHS[m2 - 1]} ${y2}`;
  if (m1 !== m2) return `${d1} ${MONTHS[m1 - 1]} to ${d2} ${MONTHS[m2 - 1]} ${y2}`;
  return `${d1} to ${d2} ${MONTHS[m2 - 1]} ${y2}`;
}

/** The Monday of a day's week. */
export function mondayOf(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * 86400_000).toISOString().slice(0, 10);
}

/** The written post, for Substack: the title, the intro, each story with
 *  its summary and where to watch and read it, and the whole programme. */
export function weekPost(
  plan: WeekPlan,
  span: string,
  videoId: string | null,
  titles: Map<string, string>,
): string {
  const site = "https://canopticon.com";
  const out = [`# This week in Parliament, ${span}`, "", plan.intro];
  if (videoId) out.push("", `The week in one video: ${site}/clips/${videoId}`);
  for (const s of plan.stories) {
    out.push("", `## ${s.heading}`, "", s.summary);
    const watch = s.clips[0];
    if (watch) out.push("", `Watch: ${site}/clips/${watch}`);
    for (const r of s.related)
      out.push(`Read: ${titles.get(r) ? `${titles.get(r)}, ` : ""}${site}${r}`);
  }
  return out.join("\n");
}

/** The week's cuts, offered to the arrangement: Monday to today, cut and on
 *  the site, scored 5 or more, the House first, best first. */
export async function weekItems(
  env: Env,
  monday: string,
  today: string,
  settingOf: (source: string, title: string) => string,
): Promise<WeekItem[]> {
  const rows = await all<{
    id: string;
    kind: string | null;
    day: string;
    source_id: string;
    title: string;
    source: string;
    headline: string | null;
    dek: string | null;
    story: string | null;
    related: string | null;
    segments: string;
    post_score: number | null;
  }>(
    env.DB,
    `SELECT m.id, m.kind, m.day, m.source_id, s.title, s.source, m.headline, m.dek, m.story, m.related, m.segments, m.post_score
     FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id
     WHERE m.day >= ? AND m.day <= ? AND m.status = 'cut' AND m.public = 1 AND m.segments IS NOT NULL
       AND COALESCE(m.kind, 'clip') IN ('clip', 'exchange', 'thread') AND COALESCE(m.post_score, 0) >= 5 AND m.source_id NOT LIKE 'kick%'
     ORDER BY (s.title LIKE 'Question Period%') DESC, m.post_score DESC, m.score DESC LIMIT 50`,
    [monday, today],
  ).catch(() => []);
  const items: WeekItem[] = [];
  for (const r of rows) {
    let segs: Array<PlannedSegment & { source?: string }> = [];
    try {
      segs = JSON.parse(r.segments);
    } catch {}
    // A cut joined across recordings repeats stretches already listed.
    if (!segs.length || segs.some((g) => g.source && g.source !== r.source_id)) continue;
    let related: string[] = [];
    try {
      related = (JSON.parse(r.related || "[]") as Array<string | { route: string }>).map((x) =>
        typeof x === "string" ? x : x.route,
      );
    } catch {}
    items.push({
      id: r.id,
      kind: r.kind ?? "clip",
      day: r.day,
      source: r.source_id,
      setting: settingOf(r.source, r.title),
      headline: r.headline ?? "",
      dek: r.dek ?? "",
      ...(r.story ? { story: r.story } : {}),
      related,
      score: r.post_score,
      stretches: segs.map((g) => ({
        from: g.from,
        to: g.to,
        first: g.first,
        last: g.last,
        firstText: g.firstText,
        lastText: g.lastText,
        speaker: g.speaker,
        party: g.party,
      })),
    });
  }
  return items;
}

export interface WeekRow {
  week: string;
  span: string;
  clip_id: string | null;
  plan: string;
  post: string;
  created_at: string;
}

export const weekRow = (env: Env, monday: string) =>
  one<WeekRow>(env.DB, "SELECT * FROM clip_weeks WHERE week = ?", [monday]);

export const latestWeeks = (env: Env, n = 6) =>
  all<WeekRow>(env.DB, "SELECT * FROM clip_weeks ORDER BY week DESC LIMIT ?", [n]);

/** Keeps the post's watch line for the whole programme once its video id is
 *  known. */
export async function saveWeek(
  env: Env,
  row: { week: string; span: string; clipId: string | null; plan: WeekPlan; post: string },
): Promise<void> {
  await run(
    env.DB,
    `INSERT INTO clip_weeks (week, span, clip_id, plan, post, created_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(week) DO UPDATE SET span = excluded.span, clip_id = excluded.clip_id, plan = excluded.plan, post = excluded.post, created_at = excluded.created_at`,
    [row.week, row.span, row.clipId, JSON.stringify(row.plan), row.post],
  );
}
