// Video essay ideas (2026-12-13, the author: the Video essays page was "too
// much like a direct essay -> video essay pipeline … i wanted more like
// totally new ideas for video essays, that could be based on research,
// essays, clips, or any idea that surfaces on the site … rather than just
// like a 1:1").
//
// One Claude call reads the whole site as a short list (theories, recent
// essays and briefs, research reports, story files, the stories the clips are
// running, open questions), each with a reference (P3, T2, R5, F1, S4, Q2),
// and proposes six to eight video essays that join things, zoom out from
// them, run a theory on today's news or follow one thing through time, never
// a single piece read out. Each idea is kept in essay_ideas (migration 0106)
// with the references it draws on. "Make this one" writes a script from all
// of that material (one more call) and opens the studio; the video takes its
// footage, charts and cards from every piece, story file and clip it draws on
// (essaySources in essay.ts).

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import {
  type StoryFile,
  allArticles,
  allFiles,
  allTheories,
  article,
  problems,
  publicResearch,
  researchDoc,
  storyFile,
  theory,
} from "../site/content/store";
import { callClaude } from "./judge";
import { SCRIPT_TOOL, topOf } from "./package";
import { newId, spend } from "./watch";

type Fetch = typeof fetch;

export const IDEA_PREFIX = "idea:";

export type DrawKind = "piece" | "theory" | "report" | "file" | "story" | "question";

/** One thing an idea draws on: a reference the model used, resolved. */
export interface IdeaDraw {
  ref: string;
  kind: DrawKind;
  /** The piece's or theory's slug, the report's id, the file's slug, the
   *  story's name, or the question's id. */
  key: string;
  label: string;
  href: string | null;
  /** For a story: its best cut clips, for footage. */
  clips?: string[];
}

export const SHAPES = [
  "Three cases, one pattern",
  "Follow one thing through time",
  "Where the money went",
  "Said then, said now",
  "The number behind the headline",
  "How it works",
  "An argument",
  "The bigger picture",
] as const;

export interface IdeaDraft {
  title: string;
  question: string;
  point: string;
  why: string;
  shape: string;
  minutes: number;
  draws: IdeaDraw[];
  needs: string;
}

export interface EssayIdea extends IdeaDraft {
  id: string;
  status: "new" | "kept" | "dismissed" | "made";
  commentary_id: string | null;
  created_at: string;
}

const clean = (s: string, n: number) => s.replace(/\s+/g, " ").trim().slice(0, n);

/** The first sentence of a text, whole, up to n characters. */
export function firstSentence(text: string, n = 240): string {
  const t = text
    .replace(/\[(\d+(?:,\s*\d+)*)\]/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/[*_`#>]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;!?])/g, "$1")
    .trim();
  const m = /^(.{12,}?[.!?])(\s|$)/.exec(t);
  return clean(m?.[1] ?? t, n);
}

/** A report's short version: its TL;DR section, else its first paragraph. */
export function reportGist(body: string, n = 260): string {
  const tl = /^#{1,4}\s*(TL;?DR|Summary|In short)[^\n]*\n+([\s\S]*?)(\n#{1,4}\s|$)/im.exec(body);
  const text =
    tl?.[2] ??
    body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .find((p) => p.length > 80 && !/^(#|\||[-*] |>|title:|---)/.test(p)) ??
    "";
  return firstSentence(text, n);
}

export interface StoryRow {
  story: string;
  n: number;
  best: number;
  heads: string;
  ids: string;
}

/** The material, as a numbered list the model cites by reference. */
export function ideaMaterial(
  stories: StoryRow[],
  earlier: string[],
  big: Array<{ title: string; outlets: string[] }> = [],
): { text: string; refs: Map<string, IdeaDraw> } {
  const refs = new Map<string, IdeaDraw>();
  const lines: string[] = [];
  const add = (ref: string, d: Omit<IdeaDraw, "ref">, line: string) => {
    refs.set(ref, { ref, ...d });
    lines.push(`${ref} | ${line}`);
  };

  lines.push("THEORIES (patterns named on the site, each with its claim):");
  allTheories().forEach((t, i) =>
    add(
      `T${i + 1}`,
      { kind: "theory", key: t.slug, label: t.title, href: `/theories/${t.slug}` },
      `${t.title}: ${clean(t.claim, 260)}`,
    ),
  );

  lines.push("", "ESSAYS AND BRIEFS, newest first (title, date, its point):");
  allArticles()
    .filter((a) => !a.withdrawn)
    .sort((x, y) => y.date.localeCompare(x.date))
    .slice(0, 45)
    .forEach((a, i) =>
      add(
        `P${i + 1}`,
        {
          kind: "piece",
          key: a.slug,
          label: a.headline || a.title,
          href: `/articles/${a.slug}`,
        },
        `${a.title} (${a.date}${a.chart?.length ? ", has a chart" : ""}): ${a.glance_sentence ? clean(a.glance_sentence, 240) : firstSentence(topOf(a.body))}`,
      ),
    );

  lines.push("", "RESEARCH REPORTS, newest first (title, date, what it finds):");
  publicResearch()
    .slice()
    .sort((x, y) => y.date.localeCompare(x.date))
    .slice(0, 30)
    .forEach((d, i) =>
      add(
        `R${i + 1}`,
        { kind: "report", key: d.id, label: d.title, href: `/p/${d.id}` },
        `${clean(d.title, 140)} (${d.date}): ${reportGist(d.body)}`,
      ),
    );

  lines.push("", "STORY FILES (running stories kept as a record):");
  allFiles().forEach((f, i) =>
    add(
      `F${i + 1}`,
      { kind: "file", key: f.slug, label: f.title, href: `/files/${f.slug}` },
      `${f.title}: ${clean(f.dek, 200)}${f.open.length ? ` Not known yet: ${f.open.slice(0, 2).join("; ")}` : ""}${
        f.contradictions.some((c) => c.status === "shown")
          ? ` Where statements do not fit: ${f.contradictions
              .filter((c) => c.status === "shown")
              .map((c) => c.title)
              .slice(0, 3)
              .join("; ")}`
          : ""
      }`,
    ),
  );

  lines.push(
    "",
    "WHAT THE CLIPS ARE ON, last two weeks (a story, how many clips, its best posting score of 10, two headlines):",
  );
  stories.forEach((s, i) =>
    add(
      `S${i + 1}`,
      {
        kind: "story",
        key: s.story,
        label: s.story,
        href: null,
        clips: s.ids.split(",").filter(Boolean).slice(0, 4),
      },
      `${s.story}: ${s.n} clip${s.n === 1 ? "" : "s"}, best ${s.best}. ${clean(s.heads, 220)}`,
    ),
  );

  const qs = problems().slice(0, 15);
  if (qs.length) {
    lines.push("", "OPEN QUESTIONS the site has named:");
    qs.forEach((q, i) =>
      add(
        `Q${i + 1}`,
        { kind: "question", key: q.id, label: q.title, href: q.route },
        clean(q.title, 160),
      ),
    );
  }

  if (big.length)
    lines.push(
      "",
      "BIGGEST IN THE NEWS TODAY (by how many outlets carry it; context, not a reference to cite). Where one of these meets something above (a piece that already argues about it, a theory it fits, clips of the people involved), propose that idea first: it is what people are reading about now.",
      ...big.map((b) => `- ${b.title} (${b.outlets.length} outlets)`),
    );

  if (earlier.length)
    lines.push(
      "",
      "ALREADY PROPOSED (do not propose these again, or the same idea under a new title):",
      ...earlier.map((t) => `- ${t}`),
    );
  return { text: lines.join("\n"), refs };
}

export const IDEAS_SYSTEM = `You propose video essays for Chris Telford's channel. He is an independent researcher who runs canopticon.com, a site of essays, research reports and named theories, mostly on Canadian politics, public money, health and media, with clips from Parliament and press conferences. A video essay is him speaking to camera for 3 to 8 minutes, with footage of the people involved, charts and their own quoted statements shown under his voice.

You are given the site as a numbered list. Propose ideas that are NOT a reading of one existing piece. Each idea does at least one of these:
- joins two or more things on the site that nobody has put side by side, and says what the join shows;
- zooms out from several pieces to the bigger story or the pattern they are part of;
- takes a theory and runs it on something in the news now (a clip's story, a recent piece);
- follows one thing (a promise, a sum of money, a person's position, a law) through time;
- answers, from the material, a question the site raises but no piece answers.

A good idea has a question a viewer half-asks already, a specific answer the material supports, and something to show on screen for each part (clips of the people, a chart, a quoted statement).

Rules:
- Cite what each idea draws on by its references (P3, T2, R5, F1, S4, Q2): at least two, from at least two different items. Use only what the list says; where the idea needs more than the list holds, say so in needs.
- Plain words. The title names the subject the way a person would ("Ottawa's grants to car makers"), never a clever line, never a finding squeezed into a phrase. The point says in two or three full sentences exactly what the video shows, with the names and numbers from the list. No hooks, no "you won't believe", no questions to the viewer.
- why says, in one sentence, why someone who does not follow politics closely would watch it: what it explains that they have wondered about or been told only in pieces.
- Never take a party's side. An argument is his only where his pieces already argue it.
- Order the ideas best first: how much the idea would hold a viewer, how well the material carries it, and how much of it is new.
Propose six to eight. Use the propose_ideas tool.`;

export const IDEAS_TOOL = {
  name: "propose_ideas",
  description: "Video essay ideas, best first.",
  input_schema: {
    type: "object",
    properties: {
      ideas: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string", description: "Under 70 characters, naming the subject." },
            question: { type: "string", description: "The question the video answers." },
            point: {
              type: "string",
              description: "Two or three sentences: exactly what the video shows.",
            },
            why: { type: "string", description: "One sentence: why someone would watch it." },
            shape: { type: "string", enum: [...SHAPES] },
            minutes: { type: "integer", description: "3 to 8." },
            refs: { type: "array", items: { type: "string" }, description: "e.g. P3, T2, S4." },
            needs: {
              type: "string",
              description:
                "What is missing: research to do, a figure not in the list. Empty if nothing.",
            },
          },
          required: ["title", "question", "point", "why", "shape", "minutes", "refs"],
        },
      },
    },
    required: ["ideas"],
  },
};

/** The model's ideas, checked: real references (two or more, from two
 *  different items), the fields present, at most eight. */
export function parseIdeas(
  input: unknown,
  refs: Map<string, IdeaDraw>,
): { ideas: IdeaDraft[]; dropped: string[] } {
  const raw = (input as { ideas?: unknown[] })?.ideas;
  const ideas: IdeaDraft[] = [];
  const dropped: string[] = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    const r = x as Record<string, unknown>;
    const title = clean(String(r.title ?? ""), 90);
    const draws = [
      ...new Set(
        (Array.isArray(r.refs) ? r.refs : [])
          .map((v) => String(v).trim().toUpperCase())
          .filter((v) => refs.has(v)),
      ),
    ].map((v) => refs.get(v) as IdeaDraw);
    if (!title || !r.question || !r.point) {
      dropped.push(`${title || "An idea"}: missing its question or point`);
      continue;
    }
    if (new Set(draws.map((d) => `${d.kind}:${d.key}`)).size < 2) {
      dropped.push(`${title}: draws on fewer than two things on the site`);
      continue;
    }
    const shape = SHAPES.includes(String(r.shape) as (typeof SHAPES)[number])
      ? String(r.shape)
      : "The bigger picture";
    ideas.push({
      title,
      question: clean(String(r.question), 300),
      point: clean(String(r.point), 900),
      why: clean(String(r.why ?? ""), 300),
      shape,
      minutes: Math.max(3, Math.min(8, Math.round(Number(r.minutes) || 5))),
      draws: draws.slice(0, 10),
      needs: clean(String(r.needs ?? ""), 400),
    });
    if (ideas.length >= 8) break;
  }
  return { ideas, dropped };
}

/** The stories the clips have run on in the last two weeks. */
async function clipStories(env: Env): Promise<StoryRow[]> {
  return all<StoryRow>(
    env.DB,
    `SELECT story, COUNT(*) AS n, MAX(COALESCE(post_score, 0)) AS best,
            GROUP_CONCAT(headline, ' / ') AS heads, GROUP_CONCAT(id) AS ids
     FROM (SELECT story, post_score, headline, id FROM clip_moments
           WHERE status = 'cut' AND public = 1 AND clip_key IS NOT NULL AND story IS NOT NULL
             AND day >= date('now', '-14 days')
             AND COALESCE(kind, 'clip') NOT IN ('commentary', 'package', 'essay', 'week', 'practice', 'montage')
           ORDER BY COALESCE(post_score, 0) DESC)
     GROUP BY story ORDER BY best DESC, n DESC LIMIT 30`,
  ).catch(() => []);
}

/** Ask Claude for new ideas and keep them. */
export async function proposeIdeas(
  env: Env,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string }> {
  const earlier = await all<{ title: string }>(
    env.DB,
    "SELECT title FROM essay_ideas ORDER BY created_at DESC LIMIT 40",
  ).catch(() => []);
  const { latestBig } = await import("./bigtoday");
  const { text, refs } = ideaMaterial(
    await clipStories(env),
    earlier.map((e) => e.title),
    (await latestBig(env).catch(() => [])).slice(0, 5),
  );
  const res = await callClaude(
    env,
    { system: IDEAS_SYSTEM, tool: IDEAS_TOOL, user: text, maxTokens: 8000 },
    f,
  );
  if ("error" in res) return { ok: false, line: `Claude could not propose ideas: ${res.error}` };
  await spend(env, "claude-essay-ideas", res.cents);
  const { ideas, dropped } = parseIdeas(res.input, refs);
  for (const [i, d] of ideas.entries())
    await run(
      env.DB,
      `INSERT INTO essay_ideas (id, rank, title, question, point, why, shape, minutes, draws, needs, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`,
      [
        newId(),
        i + 1,
        d.title,
        d.question,
        d.point,
        d.why,
        d.shape,
        d.minutes,
        JSON.stringify(d.draws),
        d.needs,
      ],
    );
  return {
    ok: ideas.length > 0,
    line: `${ideas.length} idea${ideas.length === 1 ? "" : "s"} proposed (${res.cents.toFixed(1)} cents)${dropped.length ? `; ${dropped.length} set aside: ${dropped.join("; ")}` : ""}.`,
  };
}

interface IdeaDbRow {
  id: string;
  title: string;
  question: string;
  point: string;
  why: string | null;
  shape: string | null;
  minutes: number | null;
  draws: string | null;
  needs: string | null;
  status: EssayIdea["status"];
  commentary_id: string | null;
  created_at: string;
}

const fromRow = (r: IdeaDbRow): EssayIdea => {
  let draws: IdeaDraw[] = [];
  try {
    draws = JSON.parse(r.draws ?? "[]");
  } catch {}
  return {
    id: r.id,
    title: r.title,
    question: r.question,
    point: r.point,
    why: r.why ?? "",
    shape: r.shape ?? "",
    minutes: r.minutes ?? 5,
    draws,
    needs: r.needs ?? "",
    status: r.status,
    commentary_id: r.commentary_id,
    created_at: r.created_at,
  };
};

export async function essayIdeas(env: Env): Promise<EssayIdea[]> {
  const rows = await all<IdeaDbRow>(
    env.DB,
    `SELECT id, title, question, point, why, shape, minutes, draws, needs, status, commentary_id, created_at
     FROM essay_ideas ORDER BY created_at DESC, rank ASC LIMIT 80`,
  ).catch(() => []);
  return rows.map(fromRow);
}

export async function ideaById(env: Env, id: string): Promise<EssayIdea | null> {
  const r = await one<IdeaDbRow>(
    env.DB,
    "SELECT id, title, question, point, why, shape, minutes, draws, needs, status, commentary_id, created_at FROM essay_ideas WHERE id = ?",
    [id],
  ).catch(() => null);
  return r ? fromRow(r) : null;
}

export async function setIdeaStatus(env: Env, id: string, status: EssayIdea["status"]) {
  await run(env.DB, "UPDATE essay_ideas SET status = ? WHERE id = ?", [status, id]);
}

/** A story file's material, for a script. */
function fileText(f: StoryFile): string {
  return [
    `STORY FILE: ${f.title}. ${f.dek}`,
    ...f.statements
      .slice(-10)
      .map((s) => `- ${s.who}${s.role ? `, ${s.role}` : ""}, ${s.when}: "${s.said}"`),
    ...f.figures.slice(0, 10).map((x) => `- Figure: ${x.figure}, ${x.what}`),
    ...f.timeline.slice(-8).map((t) => `- ${t.when}: ${t.what}`),
    ...f.open.slice(0, 4).map((q) => `- Not known yet: ${q}`),
  ].join("\n");
}

/** Everything the idea draws on, written out for the script. */
export async function ideaSourceText(env: Env, idea: EssayIdea): Promise<string> {
  const parts: string[] = [];
  for (const d of idea.draws) {
    if (d.kind === "piece") {
      const a = article(d.key);
      if (!a) continue;
      parts.push(
        `PIECE: ${a.title} (${a.date})\n${topOf(a.body).slice(0, 2400)}${a.chart?.length ? `\nIts chart, ${a.chart_title ?? ""}: ${a.chart.join("; ")}` : ""}`,
      );
    } else if (d.kind === "theory") {
      const t = theory(d.key);
      if (t)
        parts.push(
          `THEORY: ${t.title}. ${t.claim}${t.glance_aloud ? `\nIn short: ${t.glance_aloud}` : ""}`,
        );
    } else if (d.kind === "report") {
      const r = researchDoc(d.key);
      if (r) parts.push(`RESEARCH REPORT: ${r.title} (${r.date})\n${r.body.slice(0, 3000)}`);
    } else if (d.kind === "file") {
      const f = storyFile(d.key);
      if (f) parts.push(fileText(f));
    } else if (d.kind === "story") {
      for (const id of (d.clips ?? []).slice(0, 3)) {
        const c = await one<{
          headline: string | null;
          dek: string | null;
          day: string;
          turns: string | null;
        }>(env.DB, "SELECT headline, dek, day, turns FROM clip_moments WHERE id = ?", [id]).catch(
          () => null,
        );
        if (!c) continue;
        let said = "";
        try {
          said = (JSON.parse(c.turns ?? "[]") as Array<{ name?: string; text?: string }>)
            .map((t) => `${t.name ?? "Someone"}: ${t.text ?? ""}`)
            .join(" ")
            .slice(0, 1400);
        } catch {}
        parts.push(`CLIP (${c.day}): ${c.headline ?? ""}. ${c.dek ?? ""}\nWhat was said: ${said}`);
      }
    } else if (d.kind === "question") parts.push(`OPEN QUESTION: ${d.label}`);
  }
  return parts.join("\n\n");
}

export const IDEA_SCRIPT_SYSTEM = `You write the script Chris Telford reads to camera for a video essay: he is on camera at the start and the end, and in between his voice runs over footage of the people involved, charts and their quoted statements. He is an independent researcher; it is his own voice, plain and exact, in the first person only where he gives his own view, and only a view his pieces already state.

Rules:
- About as long as the minutes given, at about 150 words a minute. Short sentences, under about 20 words, one fact each, the way a person says it. No hooks, no questions to the viewer, no "watch", no "let's dive in", no sign-off asking anyone to follow or visit anything.
- Open by saying plainly what the video looks at and why now, naming the specific case. Then the parts, each starting with its specific case: a named person, a dated event, a sum of money. End on where it stands now or what is not known yet.
- Use only the material given. Never state a fact that is not in it. Numbers rounded once in a sentence, said as a person would say them ("about 831 million dollars"). Name a source in words when a number depends on it ("Statistics Canada counts…").
- Never give a view on a party.
- Write paragraphs of two or three sentences; a paragraph is what he reads before glancing down again.
Use the write_script tool.`;

/** Start a video essay from an idea: write its script, keep it, and return
 *  the studio's id. */
export async function startIdeaEssay(
  env: Env,
  ideaId: string,
  f: Fetch = fetch,
): Promise<{ ok: true; id: string; line: string } | { ok: false; line: string }> {
  const idea = await ideaById(env, ideaId);
  if (!idea) return { ok: false, line: "That idea is gone." };
  if (idea.commentary_id)
    return {
      ok: true,
      id: idea.commentary_id,
      line: "Opened the essay already started from this idea.",
    };
  const material = await ideaSourceText(env, idea);
  if (!material) return { ok: false, line: "Nothing it draws on is on the site any more." };
  const user = `THE IDEA: ${idea.title}\nThe question: ${idea.question}\nWhat it shows: ${idea.point}\nShape: ${idea.shape}. Length: about ${idea.minutes} minutes.${idea.needs ? `\nNot in the material (leave out, or say it is not known): ${idea.needs}` : ""}\n\nTHE MATERIAL:\n${material}`;
  const res = await callClaude(
    env,
    { system: IDEA_SCRIPT_SYSTEM, tool: SCRIPT_TOOL, user, maxTokens: 4000 },
    f,
  );
  if ("error" in res) return { ok: false, line: `The script was not written: ${res.error}` };
  await spend(env, "claude-essay-ideas", res.cents);
  const input = res.input as { title?: string; script?: string };
  const script = String(input.script ?? "")
    .trim()
    .slice(0, 9000);
  if (!script) return { ok: false, line: "The script came back empty." };
  // Into the editor as lines, with what each could show (older.ts).
  const { essaySources } = await import("./essay");
  const { fromScript } = await import("./older");
  const src = await essaySources(env, `${IDEA_PREFIX}${idea.id}`).catch(() => null);
  const { id } = await fromScript(env, {
    title: clean(String(input.title || idea.title), 120),
    script,
    from: [...(src?.pieces ?? []), ...(src?.files ?? []).map((f) => f.slug)],
    story: src?.files[0]?.story ?? "",
    footage: src?.footage ?? [],
    point: idea.point,
    cents: res.cents,
  });
  await run(env.DB, "UPDATE essay_ideas SET status = 'made', commentary_id = ? WHERE id = ?", [
    id,
    idea.id,
  ]);
  const words = script.split(/\s+/).filter(Boolean).length;
  return {
    ok: true,
    id,
    line: `Script written from ${idea.draws.length} things on the site: ${words} words, about ${Math.round(words / 150)} minutes read aloud (${res.cents.toFixed(1)} cents).`,
  };
}
