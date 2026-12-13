// The news package (2026-12-09, the author, after a BBC short on a news
// story: "a voiceover and then the pictures of the topic … then it cuts to
// the reporter speaking, so you see her face … then back to some video
// footage with the voiceover"). Built on the commentary's machinery (the
// row, the upload, the unlisted addresses, the renderer):
//
// 1. Script: one Claude call writes what he reads to camera from a clip
//    (its words, who speaks, its background), the top of the piece it bears
//    on (already written to be read aloud, so used nearly word for word) and
//    its story file. He edits it on the recording page.
// 2. Recording: the page shows the script large, a paragraph at a time, and
//    records him reading it in one go; the recording uploads in parts.
// 3. Shots: his recording goes through Whisper into sentences, and one
//    Claude call plans what is seen under each: his face, footage of the
//    story (the clip's own recording, clean, under his voice), a receipt
//    card (a statement from the story file, word for word), or a soundbite
//    (a stretch of a clip with its own sound, his voice paused). It opens
//    and closes on his face.
// 4. The video: the renderer joins the shots, wide and vertical, his words
//    captioned, the logo sign-off; a clip row of kind "package", off the
//    site until he puts it on.

import type { Env } from "../env";
import { all, run } from "../lib/d1";
import { article, fileOfStory } from "../site/content/store";
import type { Word } from "./align";
import { SITE, commentaryById, wordCues } from "./commentary";
import { type ClipRow, clipById } from "./data";
import { playable } from "./fed";
import { callClaude } from "./judge";
import type { Cue } from "./parlvu";
import { newId, ottawaDay, spend, transcribeWhole, video } from "./watch";

type Fetch = typeof fetch;

/** The longest recording a package takes. */
export const MAX_PACKAGE_S = 360;

const parse = <T>(s: string | null | undefined, d: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : d;
  } catch {
    return d;
  }
};

/** The top of a piece: what comes before its first section. */
export function topOf(body: string): string {
  const cut = body.search(/\n##\s/);
  return (cut >= 0 ? body.slice(0, cut) : body)
    .replace(/<q[^>]*>|<\/q>/g, "")
    .replace(/\s*\[(\d+(?:,\s*\d+)*)\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// --- 1. The script ------------------------------------------------------------

export const SCRIPT_SYSTEM = `You write the script Chris Telford reads to camera for a short news package: he appears on camera at the start and the end, and the middle is his voice over footage of the story. He is an independent researcher; it is his own voice, plain and exact, in the first person only where he gives his own view.

Rules:
- 150 to 280 words: about a minute to a minute and a half read aloud. Short sentences, under about 20 words, one fact each, the way a person says it. No hooks, no questions to the viewer, no "watch", no "let's dive in", no sign-off line asking anyone to follow or visit anything.
- Open with what happened, naming who and the specific thing. Then the two or three points that matter, each with its specific case. End on where it stands now or what happens next.
- Use only the material given. Where the top of the piece is given, use it nearly word for word: it is already written to be read aloud. Numbers rounded once in a sentence, said as words a person would say ("about 831 million dollars").
- Never state a fact that is not in the material. Never give a view on a party.
- Write paragraphs of two or three sentences; a paragraph is what he reads before glancing down again.
Use the write_script tool.`;

export const SCRIPT_TOOL = {
  name: "write_script",
  description: "The script he reads to camera.",
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string", description: "Under 70 characters, naming the subject." },
      script: { type: "string", description: "The script, paragraphs separated by a blank line." },
    },
    required: ["title", "script"],
  },
};

/** The material the script is written from. */
export function scriptPrompt(c: ClipRow): string {
  const turns = parse<Array<{ name?: string; role?: string; party?: string; text?: string }>>(
    c.turns,
    [],
  );
  const out: string[] = [
    `THE CLIP: ${c.headline ?? ""}`,
    c.dek ? `What it shows: ${c.dek}` : "",
    c.background ? `Background: ${c.background}` : "",
    turns.length
      ? `What is said in it:\n${turns
          .slice(0, 12)
          .map(
            (t) =>
              `- ${[t.name, t.role].filter(Boolean).join(", ")}: ${(t.text ?? "").slice(0, 400)}`,
          )
          .join("\n")}`
      : "",
  ];
  const pieces = parse<string[]>(c.related, [])
    .map((r) => /^\/articles\/([a-z0-9-]+)$/.exec(r)?.[1])
    .map((slug) => (slug ? article(slug) : null))
    .filter((a): a is NonNullable<typeof a> => !!a);
  for (const a of pieces.slice(0, 2))
    out.push(
      `THE TOP OF THE PIECE "${a.title}" (written to be read aloud):\n${topOf(a.body).slice(0, 3000)}`,
    );
  const file = fileOfStory(c.story);
  if (file)
    out.push(
      `THE STORY FILE "${file.title}":\n${file.dek}`,
      `Figures:\n${file.figures.map((f) => `- ${f.figure}: ${f.what}`).join("\n")}`,
      `Dates:\n${file.timeline.map((t) => `- ${t.when}: ${t.what}`).join("\n")}`,
    );
  return out.filter(Boolean).join("\n\n");
}

/** A new package around a clip, its script written. */
export async function startPackage(
  env: Env,
  clipId: string,
  f: Fetch = fetch,
): Promise<{ ok: true; id: string; line: string } | { ok: false; line: string }> {
  const c = await clipById(env, clipId);
  if (!c?.clip_key) return { ok: false, line: "That clip has no video yet." };
  const id = newId();
  const token = crypto.randomUUID().replace(/-/g, "") + newId();
  await run(
    env.DB,
    "INSERT INTO clip_commentaries (id, clip_id, status, token, beats, kind) VALUES (?, ?, 'draft', ?, '[]', 'package')",
    [id, clipId, token],
  );
  const res = await callClaude(
    env,
    { system: SCRIPT_SYSTEM, tool: SCRIPT_TOOL, user: scriptPrompt(c), maxTokens: 2000 },
    f,
  );
  if ("error" in res)
    return { ok: true, id, line: `No script written (${res.error}); write your own.` };
  await spend(env, "claude-package", res.cents);
  const input = res.input as { title?: string; script?: string };
  const script = String(input.script ?? "")
    .trim()
    .slice(0, 4000);
  await run(
    env.DB,
    "UPDATE clip_commentaries SET script = ?, plan = ?, cents = cents + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [
      script,
      JSON.stringify({ title: String(input.title ?? c.headline ?? "").slice(0, 120) }),
      res.cents,
      id,
    ],
  );
  return {
    ok: true,
    id,
    line: `Script written: about ${Math.round(script.split(/\s+/).length / 2.6)} seconds to read (${res.cents.toFixed(1)} cents).`,
  };
}

export async function saveScript(
  env: Env,
  id: string,
  script: string,
  title: string,
): Promise<void> {
  const r = await commentaryById(env, id);
  const plan = parse<Record<string, unknown>>(r?.plan, {});
  await run(
    env.DB,
    "UPDATE clip_commentaries SET script = ?, plan = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [
      script.trim().slice(0, 4000),
      JSON.stringify({ ...plan, title: title.trim().slice(0, 120) }),
      id,
    ],
  );
}

/** The recording is whole: close the upload, keep its length. */
export async function finishPackage(
  env: Env,
  id: string,
  seconds: number,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r?.rec_key || !r.upload_id || r.status !== "recording")
    return { ok: false, line: "Not recording." };
  if (!(seconds >= 5)) return { ok: false, line: "The recording is too short." };
  const parts = parse<Array<{ partNumber: number; etag: string }>>(r.parts, []);
  if (!parts.length) return { ok: false, line: "Nothing was uploaded." };
  await env.FILES.resumeMultipartUpload(r.rec_key, r.upload_id).complete(parts);
  const secs = Math.min(seconds, MAX_PACKAGE_S);
  await run(
    env.DB,
    "UPDATE clip_commentaries SET status = 'recorded', takes = ?, upload_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify([{ clip_at: 0, from: 0, to: secs }]), id],
  );
  return { ok: true, line: `Recorded ${Math.round(secs)} seconds.` };
}

// --- 3. The shots -------------------------------------------------------------

export interface Spoken {
  n: number;
  t0: number;
  t1: number;
  text: string;
}

/** His words as sentences, numbered from 1. */
export function sentencesOf(words: Word[]): Spoken[] {
  const out: Spoken[] = [];
  let cur: Word[] = [];
  const flush = () => {
    const a = cur[0];
    const z = cur[cur.length - 1];
    if (a && z)
      out.push({
        n: out.length + 1,
        t0: a.start,
        t1: z.end,
        text: cur
          .map((w) => w.word.trim())
          .join(" ")
          .replace(/\s+([,.;:?!])/g, "$1"),
      });
    cur = [];
  };
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (prev && w.start - prev.end > 1.2) flush();
    cur.push(w);
    if (/[.?!]["”]?$/.test(w.word.trim()) && cur.length >= 3) flush();
  }
  flush();
  return out;
}

/** A clip offered to the plan: its words by line, for a soundbite, and where
 *  its footage is, for pictures under his voice. */
export interface Footage {
  n: number;
  id: string;
  headline: string;
  seconds: number;
  /** The clip's caption lines, in its own seconds. */
  cues: Cue[];
  /** The recording it was cut from, playable, and where the clip starts in it. */
  media: string | null;
  start: number;
}

/** A statement offered for a card, word for word from the story file. */
export interface CardOffer {
  n: number;
  quote: string;
  who: string;
}

/** One of the piece's charts, offered for a full-frame graph (the video
 *  essay, 2026-12-10). */
export interface GraphOffer {
  n: number;
  kind: "bars" | "number";
  title: string;
  items: Array<{ label: string; value: number; text: string; hot?: boolean }>;
  source: string;
}

export type Shot =
  | { sentences: [number, number]; show: "me" }
  | { sentences: [number, number]; show: "footage"; clip: number; at: number }
  | { sentences: [number, number]; show: "card"; card: number }
  | { sentences: [number, number]; show: "graph"; graph: number };

export interface Soundbite {
  /** After this sentence. */
  after: number;
  clip: number;
  first: number;
  last: number;
}

export const SHOTS_SYSTEM = `You are the editor of a short news package. Chris Telford read a script to camera; his voice runs through the whole package. You decide what the viewer sees under each of his sentences, and where a short soundbite from the footage plays with its own sound.

What can be seen:
- "me": his face, as he read it. The package opens on him (the first one or two sentences) and closes on him (the last sentence).
- "footage": pictures of the story under his voice: a clip's recording, from a moment you name in the clip's own seconds ("at"). Use it where his sentence is about what the footage shows (the people in it, the place, the exchange). Its sound is not heard.
- "card": a receipt card, a statement from the story file shown word for word with who said it. Use it only where his sentence states what the card says or turns on it.
- "graph": one of the piece's own charts, drawn large while his voice carries on. Use it where his sentence gives the figures the chart shows, once per chart.
Soundbites: one to three, each a stretch of a clip's caption lines (first to last, 5 to 25 seconds), played with its own sound after the sentence that sets it up. Choose the line that lands the point: an answer, an admission, a figure.

Rules: every sentence is covered once, in order, by shots of whole sentences. No more than three footage, card or graph shots in a row without returning to his face. Never the same footage moment twice. Use the plan_shots tool.`;

export const SHOTS_TOOL = {
  name: "plan_shots",
  description: "What is seen under each of his sentences, and the soundbites.",
  input_schema: {
    type: "object",
    properties: {
      shots: {
        type: "array",
        items: {
          type: "object",
          properties: {
            first: { type: "integer", description: "First sentence number." },
            last: { type: "integer", description: "Last sentence number." },
            show: { type: "string", enum: ["me", "footage", "card", "graph"] },
            clip: { type: "integer", description: "For footage: the clip's number." },
            at: { type: "number", description: "For footage: seconds into the clip." },
            card: { type: "integer", description: "For a card: the statement's number." },
            graph: { type: "integer", description: "For a graph: the chart's number." },
          },
          required: ["first", "last", "show"],
        },
      },
      soundbites: {
        type: "array",
        items: {
          type: "object",
          properties: {
            after: { type: "integer" },
            clip: { type: "integer" },
            first: { type: "integer", description: "First caption line number." },
            last: { type: "integer", description: "Last caption line number." },
          },
          required: ["after", "clip", "first", "last"],
        },
      },
    },
    required: ["shots"],
  },
};

export function shotsPrompt(
  spoken: Spoken[],
  footage: Footage[],
  cards: CardOffer[],
  graphs: GraphOffer[] = [],
): string {
  const out = [
    `HIS SENTENCES:\n${spoken.map((s) => `${s.n}. (${(s.t1 - s.t0).toFixed(1)} s) ${s.text}`).join("\n")}`,
    `THE CLIPS:\n${footage
      .map(
        (c) =>
          `Clip ${c.n}: ${c.headline} (${Math.round(c.seconds)} s)\n${c.cues
            .map((q, i) => `  [${i + 1}] ${q.t.toFixed(1)} s: ${q.text}`)
            .join("\n")}`,
      )
      .join("\n\n")}`,
  ];
  if (cards.length)
    out.push(
      `STATEMENTS FOR CARDS:\n${cards.map((c) => `${c.n}. "${c.quote}" (${c.who})`).join("\n")}`,
    );
  if (graphs.length)
    out.push(
      `CHARTS FOR GRAPHS:\n${graphs
        .map((g) => `${g.n}. ${g.title}: ${g.items.map((i) => `${i.label} ${i.text}`).join("; ")}`)
        .join("\n")}`,
    );
  return out.join("\n\n");
}

/** The plan as Claude gave it, checked: whole sentences in order, every one
 *  covered once, real clips, lines and cards; his face first and last. */
export function parseShots(
  input: unknown,
  spoken: Spoken[],
  footage: Footage[],
  cards: CardOffer[],
  graphs: GraphOffer[] = [],
): { shots: Shot[]; soundbites: Soundbite[] } {
  const raw = (input as { shots?: unknown[]; soundbites?: unknown[] } | null) ?? {};
  const last = spoken.length;
  const shots: Shot[] = [];
  let next = 1;
  for (const r0 of Array.isArray(raw.shots) ? raw.shots : []) {
    const r = r0 as Record<string, unknown>;
    const a = Number(r.first);
    const b = Math.min(Number(r.last), last);
    if (a !== next || !(b >= a)) continue;
    const range: [number, number] = [a, b];
    const clip = footage.find((c) => c.n === Number(r.clip));
    const card = cards.find((c) => c.n === Number(r.card));
    const graph = graphs.find((g) => g.n === Number(r.graph));
    if (
      r.show === "graph" &&
      graph &&
      !shots.some((x) => x.show === "graph" && x.graph === graph.n)
    )
      shots.push({ sentences: range, show: "graph", graph: graph.n });
    else if (r.show === "footage" && clip?.media)
      shots.push({
        sentences: range,
        show: "footage",
        clip: clip.n,
        at: Math.max(0, Math.min(clip.seconds - 1, Number(r.at) || 0)),
      });
    else if (r.show === "card" && card)
      shots.push({ sentences: range, show: "card", card: card.n });
    else shots.push({ sentences: range, show: "me" });
    next = b + 1;
  }
  if (next <= last) shots.push({ sentences: [next, last], show: "me" });
  // His face first and last.
  const first = shots[0];
  if (first && first.show !== "me") shots[0] = { sentences: first.sentences, show: "me" };
  const end = shots[shots.length - 1];
  if (end && end.show !== "me" && shots.length > 1)
    shots[shots.length - 1] = { sentences: end.sentences, show: "me" };
  const soundbites: Soundbite[] = [];
  for (const r0 of Array.isArray(raw.soundbites) ? raw.soundbites : []) {
    const r = r0 as Record<string, unknown>;
    const clip = footage.find((c) => c.n === Number(r.clip));
    const a = Number(r.first);
    const b = Number(r.last);
    const after = Number(r.after);
    if (!clip || !(a >= 1) || !(b >= a) || b > clip.cues.length || !(after >= 1 && after < last))
      continue;
    const t0 = clip.cues[a - 1]?.t ?? 0;
    const t1 = clip.cues[b - 1]?.end ?? 0;
    if (t1 - t0 < 4 || t1 - t0 > 30) continue;
    if (soundbites.some((s) => s.after === after) || soundbites.length >= 3) continue;
    soundbites.push({ after, clip: clip.n, first: a, last: b });
  }
  return { shots, soundbites };
}

/** A part as the renderer takes it (see clip/commentary.ts in the renderer). */
export interface PackagePart {
  kind: "me" | "over" | "clip";
  url: string;
  from: number;
  to: number;
  cues?: Array<{ t0: number; t1: number; text: string }>;
  voice?: { url: string; from: number };
  card?: { kicker?: string; quote: string; who: string };
  graph?: Omit<GraphOffer, "n">;
}

/** Where his recording is cut between sentences: halfway through the pause. */
export function bounds(spoken: Spoken[], total: number): number[] {
  const out: number[] = [Math.max(0, (spoken[0]?.t0 ?? 0) - 0.3)];
  for (let i = 0; i < spoken.length - 1; i++) {
    const a = spoken[i];
    const b = spoken[i + 1];
    if (a && b) out.push((a.t1 + b.t0) / 2);
  }
  out.push(Math.min(total, (spoken[spoken.length - 1]?.t1 ?? total) + 0.5));
  return out;
}

/** The parts, in order: his voice cut at the sentence bounds, each stretch
 *  shown as planned, a soundbite after the sentence it follows. */
export function packageParts(
  spoken: Spoken[],
  plan: { shots: Shot[]; soundbites: Soundbite[] },
  footage: Footage[],
  cards: CardOffer[],
  recUrl: string,
  clipUrl: (id: string) => string,
  words: Word[],
  total: number,
  graphs: GraphOffer[] = [],
): PackagePart[] {
  const b = bounds(spoken, total);
  const parts: PackagePart[] = [];
  const cuesIn = (from: number, to: number) =>
    wordCues(words.filter((w) => w.start >= from && w.end <= to + 0.05))
      .map((c) => ({ t0: c.t0 - from, t1: c.t1 - from, text: c.text }))
      .filter((c) => c.t1 > 0);
  const push = (shot: Shot, from: number, to: number) => {
    if (to - from < 0.4) return;
    const cues = cuesIn(from, to);
    if (shot.show === "footage") {
      const clip = footage.find((c) => c.n === shot.clip);
      if (clip?.media) {
        const at = clip.start + shot.at;
        parts.push({
          kind: "over",
          url: clip.media,
          from: at,
          to: at + (to - from),
          voice: { url: recUrl, from },
          cues,
        });
        return;
      }
    }
    if (shot.show === "graph") {
      const g = graphs.find((x) => x.n === shot.graph);
      if (g) {
        const { n: _n, ...graph } = g;
        parts.push({ kind: "me", url: recUrl, from, to, graph });
        return;
      }
    }
    if (shot.show === "card") {
      const card = cards.find((c) => c.n === shot.card);
      if (card) {
        parts.push({
          kind: "me",
          url: recUrl,
          from,
          to,
          card: { kicker: "The record", quote: card.quote, who: card.who },
        });
        return;
      }
    }
    parts.push({ kind: "me", url: recUrl, from, to, cues });
  };
  for (const shot of plan.shots) {
    const [s0, s1] = shot.sentences;
    // Split the shot where a soundbite falls inside it.
    let from = b[s0 - 1] ?? 0;
    for (let n = s0; n <= s1; n++) {
      const sb = plan.soundbites.find((x) => x.after === n);
      if (!sb && n < s1) continue;
      const to = b[n] ?? total;
      push(shot, from, to);
      from = to;
      if (sb) {
        const clip = footage.find((c) => c.n === sb.clip);
        const t0 = clip?.cues[sb.first - 1]?.t;
        const t1 = clip?.cues[sb.last - 1]?.end;
        if (clip && t0 !== undefined && t1 !== undefined)
          parts.push({
            kind: "clip",
            url: clipUrl(clip.id),
            from: Math.max(0, t0 - 0.2),
            to: Math.min(clip.seconds, t1 + 0.4),
          });
      }
    }
  }
  return parts;
}

const extOf = (mime: string) => (/webm/.test(mime) ? "webm" : "mp4");

/** Make the package: transcribe, plan, cut wide and vertical, keep it as a
 *  clip row off the site. */
export async function renderPackage(
  env: Env,
  id: string,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string; out?: string }> {
  const r = await commentaryById(env, id);
  if (!r?.rec_key) return { ok: false, line: "Nothing recorded." };
  // A video essay starts from a piece (essay.ts); a news package from a clip.
  const E = r.kind === "essay" ? await import("./essay") : null;
  const src = E ? await E.essaySources(env, r.clip_id) : null;
  if (E && !src) return { ok: false, line: "What it was made from is gone." };
  const anchor = E ? null : await clipById(env, r.clip_id);
  if (!E && !anchor) return { ok: false, line: "Its clip is gone." };
  const fail = async (line: string) => {
    await run(
      env.DB,
      "UPDATE clip_commentaries SET status = 'failed', error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [line, id],
    );
    return { ok: false, line };
  };
  await run(
    env.DB,
    "UPDATE clip_commentaries SET status = 'rendering', error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [id],
  );
  try {
    const total = parse<Array<{ to: number }>>(r.takes, [])[0]?.to ?? 0;
    const recUrl = `${SITE}/clips/rec/${r.token}.${extOf(r.rec_mime ?? "")}`;
    const words = await transcribeWhole(env, recUrl, total, f);
    const spoken = sentencesOf(words);
    if (spoken.length < 2) return fail("Too little was heard in the recording.");

    // The footage: the clip, and the other cut clips of its story; for an
    // essay, the clips related to the piece and its story file's story.
    const rows: ClipRow[] = anchor ? [anchor] : [];
    if (src)
      for (const cid of src.footage) {
        const c = await clipById(env, cid);
        if (c) rows.push(c);
      }
    if (anchor?.story) {
      const ids = await all<{ id: string }>(
        env.DB,
        "SELECT id FROM clip_moments WHERE story = ? AND status = 'cut' AND clip_key IS NOT NULL AND id != ? AND COALESCE(kind, 'clip') NOT IN ('commentary', 'package') ORDER BY day DESC LIMIT 5",
        [anchor.story, anchor.id],
      );
      for (const x of ids) {
        const c = await clipById(env, x.id);
        if (c) rows.push(c);
      }
    }
    const footage: Footage[] = [];
    for (const c of rows) {
      footage.push({
        n: footage.length + 1,
        id: c.id,
        headline: c.headline ?? "a clip",
        seconds: (c.clip_end ?? 0) - (c.clip_start ?? 0),
        cues: parse<Array<{ t0: number; t1: number; text: string }>>(c.burn_cues, []).map((q) => ({
          t: q.t0,
          end: q.t1,
          text: q.text,
        })),
        media: c.media_url ? await playable(c.media_url, f).catch(() => null) : null,
        start: c.clip_start ?? 0,
      });
    }
    const statements = src
      ? src.files.flatMap((x) => x.statements)
      : (fileOfStory(anchor?.story)?.statements ?? []);
    const graphs = src ? src.graphs : [];
    const cards: CardOffer[] = statements.slice(0, 20).map((s, i) => ({
      n: i + 1,
      quote: s.said,
      who: [s.who, s.role, s.when].filter(Boolean).join(", "),
    }));

    const res = await callClaude(
      env,
      {
        system: SHOTS_SYSTEM,
        tool: SHOTS_TOOL,
        user: shotsPrompt(spoken, footage, cards, graphs),
        maxTokens: 4000,
      },
      f,
    );
    if ("error" in res) return fail(`The shot plan failed: ${res.error}`);
    await spend(env, "claude-package", res.cents);
    const plan = parseShots(res.input, spoken, footage, cards, graphs);
    const clipUrl = (cid: string) => `${SITE}/clips/rec/${r.token}/clip/${cid}.mp4`;
    const wide = packageParts(spoken, plan, footage, cards, recUrl, clipUrl, words, total, graphs);
    const res2 = await video(
      env,
      "/clip/commentary",
      { layout: "wide", parts: wide, end_card: true },
      f,
    );
    if (!res2.ok)
      return fail(`the cutter answered ${res2.status}: ${(await res2.text()).slice(0, 200)}`);
    const out = r.out_id ?? newId();
    const mp4 = await res2.arrayBuffer();
    await env.FILES.put(`clips/${out}.mp4`, mp4, { httpMetadata: { contentType: "video/mp4" } });
    // The vertical: soundbites from the clips' own vertical cuts.
    const hasTall = new Set(rows.filter((c) => c.vertical_key).map((c) => c.id));
    const tallClip = (cid: string) =>
      `${SITE}/clips/rec/${r.token}/clip/${cid}${hasTall.has(cid) ? "-v" : ""}.mp4`;
    const tall = packageParts(spoken, plan, footage, cards, recUrl, tallClip, words, total, graphs);
    let verticalKey: string | null = null;
    const v = await video(
      env,
      "/clip/commentary",
      { layout: "vertical", parts: tall, end_card: true },
      f,
    );
    if (v.ok) {
      verticalKey = `clips/${out}-v.mp4`;
      await env.FILES.put(verticalKey, await v.arrayBuffer(), {
        httpMetadata: { contentType: "video/mp4" },
      });
    }
    const lead = anchor ?? rows[0] ?? null;
    const poster = lead ? await env.FILES.get(`clips/${lead.id}.jpg`) : null;
    if (poster)
      await env.FILES.put(`clips/${out}.jpg`, await poster.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg" },
      });
    const length = wide.reduce((n, p) => n + (p.to - p.from), 0);
    const meta = parse<{ title?: string }>(r.plan, {});
    const piece = src?.pieces[0] ?? null;
    const a = src?.pieces.length === 1 && piece ? article(piece) : null;
    const headline = (
      meta.title ||
      lead?.headline ||
      (E ? "A video essay" : "A news package")
    ).slice(0, 200);
    const kind = E ? "essay" : "package";
    const turns = JSON.stringify(spoken.map((s) => ({ name: "Chris Telford", text: s.text })));
    if (r.out_id) {
      await run(
        env.DB,
        `UPDATE clip_moments SET clip_key = ?, clip_bytes = ?, clip_start = 0, clip_end = ?, vertical_key = ?, turns = ?,
         status = 'cut', error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [`clips/${out}.mp4`, mp4.byteLength, length, verticalKey, turns, out],
      );
    } else {
      await run(
        env.DB,
        `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
         status, public, kind, clip_key, clip_bytes, clip_start, clip_end, vertical_key, headline, dek, background, post, turns, story, updated_at)
         VALUES (?, ?, ?, ?, ?, 'Chris Telford', NULL, ?, NULL, ?, '[]', ?, '[]', 'cut', 0, ?, ?, ?, 0, ?, ?, ?, ?, ?, NULL, ?, ?, CURRENT_TIMESTAMP)`,
        [
          out,
          lead?.source_id ?? `essay:${piece ?? r.clip_id}`,
          ottawaDay(),
          lead?.start_s ?? 0,
          lead?.end_s ?? 0,
          spoken.map((s) => s.text).join(" "),
          lead?.score ?? 0,
          src ? JSON.stringify(src.pieces.map((p) => `/articles/${p}`)) : (anchor?.related ?? "[]"),
          kind,
          `clips/${out}.mp4`,
          mp4.byteLength,
          length,
          verticalKey,
          headline,
          a?.dek ?? anchor?.dek ?? null,
          a ? null : (anchor?.background ?? null),
          turns,
          (src ? src.files[0]?.story : fileOfStory(anchor?.story)?.story) ?? lead?.story ?? null,
        ],
      );
    }
    await run(
      env.DB,
      "UPDATE clip_commentaries SET status = 'done', out_id = ?, plan = ?, error = NULL, cents = cents + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [out, JSON.stringify({ ...meta, ...plan }), res.cents, id],
    );
    const counts = {
      footage: plan.shots.filter((s) => s.show === "footage").length,
      cards: plan.shots.filter((s) => s.show === "card").length,
    };
    const graphsUsed = plan.shots.filter((s) => s.show === "graph").length;
    return {
      ok: true,
      out,
      line: `Made: ${Math.round(length)} seconds, ${counts.footage} footage shots, ${counts.cards} cards, ${graphsUsed ? `${graphsUsed} chart, ` : ""}${plan.soundbites.length} soundbites${verticalKey ? ", wide and vertical" : ""}. It is off the site until you put it on.`,
    };
  } catch (err) {
    return fail((err as Error).message);
  }
}
