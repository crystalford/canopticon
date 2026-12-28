// Commentary on a clip (2026-12-09, the author: a clip that pauses while he
// talks to camera, "commentating", with "what I should say" shown to him at
// each pause).
//
// 1. Notes: one Claude call reads the clip (its captions, numbered, with who
//    spoke), its background, the story file it belongs to and the pieces it
//    bears on, and writes two to four beats: where the clip pauses, and what
//    he says there, plainly, from that material only. He can edit them.
// 2. Recording: Admin's recording page plays the clip muted and stops it at
//    each beat with the words large on screen; he can stop anywhere too. The
//    camera records the whole session; the page notes where the clip stood
//    and when each take began and ended, and uploads the recording to R2 in
//    5 MiB parts as it goes (R2 multipart wants equal parts but the last).
// 3. The video: his takes go through Whisper for captions, and the cutter
//    joins the clip's own cuts (wide and vertical, captions and graphics
//    already burned in) with his takes, then the logo sign-off. The result is
//    a clip row of kind "commentary", kept off the site until he puts it on.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { article, fileOfStory } from "../site/content/store";
import type { Word } from "./align";
import { type ClipRow, VERTICAL_MAX_S, clipById, clipHeadline } from "./data";
import { type Searched, callClaude } from "./judge";
import { topOf } from "./package";
import { newId, ottawaDay, overlaysFor, spend, video, whisperWords } from "./watch";

type Fetch = typeof fetch;

export const SITE = "https://canopticon.com";

/** Where the clip pauses (seconds into it: 0 before it plays, its length
 *  after it ends) and what he says there. */
export interface Beat {
  at: number;
  say: string;
}

/** One take: where the clip stood, and when the take began and ended in the
 *  camera recording. */
export interface Take {
  clip_at: number;
  from: number;
  to: number;
}

export interface CommentaryRow {
  id: string;
  clip_id: string;
  status: string;
  beats: string | null;
  takes: string | null;
  token: string;
  rec_key: string | null;
  rec_mime: string | null;
  upload_id: string | null;
  parts: string | null;
  rec_bytes: number | null;
  out_id: string | null;
  error: string | null;
  cents: number;
  plays?: string | null;
  style?: string | null;
  notes_meta?: string | null;
  /** "commentary", "package" (a news package, see package.ts), "essay"
   *  (a video essay from a piece, see essay.ts; its clip_id is "piece:<slug>")
   *  or "practice" (a speaking take, see practice/practice.ts). */
  kind?: string | null;
  script?: string | null;
  plan?: string | null;
  created_at: string;
  updated_at: string | null;
}

/** When the clip started playing: where it stood, and when, in the camera
 *  recording. The recording runs the whole session, so this places his face
 *  beside any stretch of the clip. */
export interface Play {
  clip_at: number;
  from: number;
}

/** The layout: while the clip plays, the clip alone or with the camera in a
 *  corner box; while he talks, him full screen or split beside the clip,
 *  frozen where it stopped. */
export interface Style {
  play: "clip" | "corner";
  talk: "full" | "split";
}

export const DEFAULT_STYLE: Style = { play: "clip", talk: "full" };

export function styleOf(raw: unknown): Style {
  let v: unknown = raw;
  if (typeof raw === "string") {
    try {
      v = JSON.parse(raw);
    } catch {
      v = null;
    }
  }
  const o = (v ?? {}) as Partial<Style>;
  return {
    play: o.play === "corner" ? "corner" : "clip",
    talk: o.talk === "split" ? "split" : "full",
  };
}

export const MAX_BEATS = 4;
/** R2's multipart parts: every part but the last this size exactly. */
export const PART_BYTES = 5 * 1024 * 1024;
/** An uploaded file's parts (2026-12-13): larger, so a long recording from
 *  the camera goes up in fewer requests (a Worker takes 100 MB at most). */
export const FILE_PART_BYTES = 20 * 1024 * 1024;
/** A take shorter than this was a tap, not a take. */
export const MIN_TAKE_S = 0.8;
/** The longest take that is transcribed (the cutter's audio limit). */
export const MAX_TAKE_S = 180;

interface Cue {
  t0: number;
  t1: number;
  text: string;
}

const parse = <T>(s: string | null | undefined, fallback: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const beatsOf = (r: Pick<CommentaryRow, "beats">): Beat[] => parse<Beat[]>(r.beats, []);
export const takesOf = (r: Pick<CommentaryRow, "takes">): Take[] => parse<Take[]>(r.takes, []);
export const playsOf = (r: Pick<CommentaryRow, "plays">): Play[] =>
  parse<Play[]>(r.plays ?? null, []);

/** The clip's length, as cut (its sign-off and cards come after this). */
export const clipLength = (c: Pick<ClipRow, "clip_start" | "clip_end">): number =>
  c.clip_start !== null && c.clip_end !== null ? Math.max(0, c.clip_end - c.clip_start) : 0;

export const clipCues = (c: Pick<ClipRow, "burn_cues">): Cue[] =>
  parse<Cue[]>(c.burn_cues, []).filter(
    (x) => x && typeof x.text === "string" && Number.isFinite(x.t0) && Number.isFinite(x.t1),
  );

export async function commentaryById(env: Env, id: string): Promise<CommentaryRow | null> {
  return one<CommentaryRow>(env.DB, "SELECT * FROM clip_commentaries WHERE id = ?", [id]);
}

export async function commentariesOf(env: Env, clipId: string): Promise<CommentaryRow[]> {
  return all<CommentaryRow>(
    env.DB,
    "SELECT * FROM clip_commentaries WHERE clip_id = ? ORDER BY created_at DESC",
    [clipId],
  ).catch(() => []);
}

// --- 1. Notes -----------------------------------------------------------------

export const NOTES_SYSTEM = `You write the notes Chris Telford reads aloud, to camera, when he pauses a clip to comment on it: Parliament, a press conference, or a news broadcast. The notes are what he says, in his own voice, in the first person. He reads them word for word.

WHO HE IS ON CAMERA
An independent Canadian commentator who does his own investigating. He puts his cards on the table: he says which side the evidence puts him on, plainly, and why. He is not a party man: he holds every side to the same test, his own included, and he will say when someone he disagrees with was treated unfairly. His lens is media, in McLuhan's sense: besides what was said, he watches how it was said and staged, who controls the frame, what the format does to the argument, and what the coverage leaves out. What gets him going is a public figure being let off, a number hidden in plain sight, an anchor steering a guest, a promise quietly shrunk. That should come through.

THE COMMENTARY IS AN ARGUMENT, NOT A REPORT
Facts read out with no point "just read as meh". Decide first the one point the whole commentary makes and state it outright: explicit conclusions persuade better than implied ones. If HIS TAKE is given, that is the point; sharpen it. Every beat serves it.

WHAT TO GO AFTER (the ANGLE line says which; if it says "decide", choose the one with the most to say)
- The issue: answer the speaker directly. Take the claim just made and say what is wrong with it, what it leaves out, or what it really means, with the fact that shows it. Name what is at stake and for whom: jobs, money, a deadline, who pays, who is let off.
- The coverage: dissect the broadcast itself. How the anchor's question is built: its preface, what it presupposes, the answer it leans toward; who gets interrupted and who gets the last word; whose case is put in their own words and whose is paraphrased or dismissed; what story the segment leaves out. Name a manipulation technique plainly when you see one (emotional language standing in for evidence, a false choice between two options, scapegoating, an attack on the person instead of the point, claims that contradict each other, a straw man, changing the subject) and show it with the words just heard. Naming the technique teaches the viewer to spot it next time.
- The conversation: the tactics between the people in the clip. The dodge, the pivot to a prepared line, the non-answer that sounds like an answer, talking over someone, a question answered with a question, someone contradicting what they said a minute ago, a slip-up that gives something away. Show the move with the words just heard and say what it is covering. A slip-up is fair game when it shows something real.
- Then give two or three other ways in (other_angles): a different point he could make on this clip, from another angle, one sentence each.

HOW TO MAKE IT LAND
- When you correct a claim: what is true first, then the claim (said once, never repeated), then how it misleads, then the truth again.
- Give the other side's strongest reply once, in its own words where you have them, and answer it. Raising the other side without answering it is worse than leaving it out.
- One strong counter-point beats several weak ones. Do not repeat a point to make it stronger.
- Say it with conviction where the evidence is strong. Admit doubt only where there really is doubt, and say exactly what is not known.
- The TONE line sets how sharp it is:
  - straight: measured and direct. No jokes, no sarcasm.
  - edge (the default): sharp and dry. A cutting line where it is earned, said plainly so nobody mistakes it for agreement (deadpan irony gets read by each side as its own). No name-calling.
  - roast: comedy. Mock the slip-up, the bad faith, the absurd answer; petty is allowed. Make every joke obviously a joke. Still facts only.
- In every tone: aim at what people said and did, never at their looks, identity, family or health, and never accuse anyone of a crime or a motive the material does not show.
- End on his verdict: what this shows, or what should happen.

FACTS
- Facts (names, numbers, dates, quotations) come only from the material given here or from pages you found with web_search. Never invent one. His judgement on those facts is his to make: say it as his ("That is a floor Stellantis set for itself", "That question was built to get a yes"), and keep it to what the facts support.
- Use web_search when the material is thin on what you need: the record behind a claim, the earlier promise, the number the speaker left out, what else the story involves. Search for primary sources first (the government's own page, the document, the official figures), then serious reporting. Up to five searches. List every page you used in sources, with what you took from it.
- Where one of his own pieces (PIECES ON THIS SITE) takes a position, that position is his: use it.
- A RESEARCH REPORT, when given, was written for this commentary: lean on it.
- If the material, even with the web, is too thin to back the strongest argument, say so in research: needed, the one question a research report should answer, and why it would make the commentary stronger.

FORM
- Two to four beats. A beat is a place the clip pauses and what he says there: before it starts ("0"), after a numbered caption line, or after it ends ("end").
- Each beat is two to four sentences, 70 words at most, every sentence under 22 words. One number per sentence. Name a source in words when giving a figure ("The federal Public Accounts show...").
- Plain spoken sentences. No hooks, no questions put to the viewer for engagement, no asking anyone to follow or subscribe, no social-media phrasing. No slogans or catchphrases, and never "it's not X, it's Y" or "X, not Y". A real question he would put to the speaker is fine.
- The viewer has just watched the clip, so the clip is the context. Each beat answers the words just heard, the way a person reacts to them ("Slowed it? His own budget has spending up almost 9 per cent this year."). Never describe the setting or retell what was said ("At the G20 in Miami, Carney told the leaders..."): no scene-setting, no "stood up", no narrating. Talk like a person: contractions, short sentences, everyday words.
- Leave out a beat at "0" unless the clip makes no sense without one line before it.
- Pause right after the line where a point lands, never in the middle of a thought.

Call write_notes with the point, the angle you took, the beats, your sources, the other angles and whether research is needed.`;

export const NOTES_TOOL = {
  name: "write_notes",
  description: "The places the clip pauses and what Chris says at each.",
  input_schema: {
    type: "object",
    properties: {
      point: {
        type: "string",
        description: "The one point the commentary argues, in a plain sentence",
      },
      angle: {
        type: "string",
        enum: ["issue", "coverage", "conversation"],
        description: "What it goes after",
      },
      other_angles: {
        type: "array",
        description: "Two or three other ways in",
        items: {
          type: "object",
          properties: {
            angle: { type: "string", enum: ["issue", "coverage", "conversation"] },
            point: { type: "string", description: "The point from that angle, one sentence" },
          },
          required: ["angle", "point"],
        },
      },
      research: {
        type: "object",
        description: "Whether a research report would make this stronger",
        properties: {
          needed: { type: "boolean" },
          question: { type: "string", description: "The one question a report should answer" },
          why: { type: "string" },
        },
        required: ["needed"],
      },
      sources: {
        type: "array",
        description: "Every web page used, from web_search results only",
        items: {
          type: "object",
          properties: {
            url: { type: "string" },
            title: { type: "string" },
            used: { type: "string", description: "What was taken from it" },
          },
          required: ["url", "used"],
        },
      },
      beats: {
        type: "array",
        items: {
          type: "object",
          properties: {
            after: {
              type: "string",
              description: '"0" before the clip, a caption line number, or "end" after it',
            },
            say: { type: "string", description: "What he says, word for word" },
          },
          required: ["after", "say"],
        },
      },
    },
    required: ["beats"],
  },
};

/** The material the notes may draw on, as one message. */
export function notesPrompt(
  c: ClipRow,
  cues: Cue[],
  take = "",
  angle = "",
  tone = "",
  report = "",
  viewers: string[] = [],
): string {
  const turns = parse<Array<{ name?: string; role?: string; party?: string }>>(c.turns, []);
  const who = [
    ...new Set(
      turns
        .map((t) => [t.name, t.role, t.party].filter(Boolean).join(", "))
        .filter((s) => s.length > 0),
    ),
  ];
  const lines = cues.map((q, i) => `[${i + 1}] (${q.t0.toFixed(1)} s) ${q.text}`);
  const out: string[] = [
    take.trim() ? `HIS TAKE (build the argument on this): ${take.trim().slice(0, 600)}` : "",
    `ANGLE: ${angleWords(angle)}`,
    `TONE: ${toneOf(tone)}`,
    report.trim()
      ? `RESEARCH REPORT (written for this commentary):\n${report.trim().slice(0, 7000)}`
      : "",
    `HEADLINE: ${c.headline ?? ""}`,
    c.dek ? `DEK: ${c.dek}` : "",
    c.background ? `BACKGROUND: ${c.background}` : "",
    who.length ? `WHO SPEAKS: ${who.join("; ")}` : "",
    `THE CLIP'S CAPTIONS (${clipLength(c).toFixed(0)} seconds):\n${lines.join("\n")}`,
    viewers.length
      ? `WHAT VIEWERS ASK AND SAY (YouTube comments on this story; not facts, never quoted, never a commenter named; answer one if it fits the point):\n${viewers.join("\n")}`
      : "",
  ];
  const file = fileOfStory(c.story);
  if (file) {
    out.push(
      `THE STORY FILE "${file.title}":`,
      `Figures:\n${file.figures.map((f) => `- ${f.figure}: ${f.what} (${f.sources[0] ?? f.pieceTitle ?? ""})`).join("\n")}`,
      `Statements:\n${file.statements
        .slice(0, 20)
        .map((s) => `- ${s.who}${s.role ? `, ${s.role}` : ""}, ${s.when}: "${s.said}"`)
        .join("\n")}`,
      `Dates:\n${file.timeline.map((t) => `- ${t.when}: ${t.what}`).join("\n")}`,
    );
    const shown = file.contradictions.filter((x) => x.status === "shown");
    if (shown.length)
      out.push(`Where the record does not fit:\n${shown.map((x) => `- ${x.title}`).join("\n")}`);
  }
  const related = parse<string[]>(c.related, [])
    .map((r) => /^\/articles\/([a-z0-9-]+)$/.exec(r)?.[1])
    .map((slug) => (slug ? article(slug) : null))
    .filter((a): a is NonNullable<typeof a> => !!a);
  if (related.length)
    out.push(
      `PIECES ON THIS SITE (his own; an essay states his position):\n${related
        .slice(0, 3)
        .map(
          (a) =>
            `- ${a.form === "Essay" ? "ESSAY" : "BRIEF"}: ${a.headline ?? a.title}\n${topOf(a.body).slice(0, 1400)}`,
        )
        .join("\n\n")}`,
    );
  return out.filter(Boolean).join("\n\n");
}

/** The beats Claude wrote, placed on the clip: after a caption line means
 *  just after that line ends. Checked: real lines, at most four, at least a
 *  second apart, each said in 400 characters or fewer. */
export function parseBeats(input: unknown, cues: Cue[], length: number): Beat[] {
  const raw = (input as { beats?: Array<{ after?: unknown; say?: unknown }> } | null)?.beats;
  if (!Array.isArray(raw)) return [];
  const out: Beat[] = [];
  for (const b of raw) {
    const say = typeof b?.say === "string" ? b.say.replace(/\s+/g, " ").trim().slice(0, 600) : "";
    if (!say) continue;
    const after = String(b?.after ?? "")
      .trim()
      .toLowerCase();
    let at: number | null = null;
    if (after === "0" || after === "start" || after === "before") at = 0;
    else if (after === "end" || after === "after") at = length;
    else {
      const n = Number.parseInt(after, 10);
      const cue = Number.isFinite(n) ? cues[n - 1] : undefined;
      if (cue) at = Math.min(length, cue.t1 + 0.15);
    }
    if (at === null) continue;
    out.push({ at: Math.round(at * 100) / 100, say });
  }
  out.sort((a, b) => a.at - b.at);
  return out.filter((b, i) => i === 0 || b.at - (out[i - 1]?.at ?? -9) >= 1).slice(0, MAX_BEATS);
}

/** Web searches the notes writer may make (a cent each). */
export const NOTES_SEARCHES = 5;

/** What the notes go after: the issue the speaker raised, or the coverage
 *  itself (how the broadcast frames it), or Claude's choice. */
export function angleWords(angle: string): string {
  if (angle === "issue") return "the issue: argue it";
  if (angle === "coverage") return "the coverage: dissect how the broadcast frames it";
  if (angle === "conversation")
    return "the conversation: the tactics between the people in it, the dodges and slip-ups";
  return "decide: the issue, the coverage or the conversation, whichever has the most to say";
}

export type Tone = "straight" | "edge" | "roast";
/** How sharp the notes are (2026-12-13): edge unless he picks otherwise. */
export const toneOf = (t: string): Tone => (t === "straight" || t === "roast" ? t : "edge");

const ANGLES = ["issue", "coverage", "conversation"] as const;
type Angle = (typeof ANGLES)[number];
const angleOf = (a: unknown): Angle => (ANGLES.includes(a as Angle) ? (a as Angle) : "issue");

export interface NotesMeta {
  point: string;
  angle: string;
  sources: Array<{ url: string; title: string; used: string }>;
  searches: number;
  tone?: Tone;
  others?: Array<{ angle: Angle; point: string }>;
  /** A research report recommended, and the conversation started for it. */
  research?: { needed: boolean; question: string; why: string; draftId?: string };
}

/** The point, the angle and the sources the notes rest on. A source is kept
 *  only when the search really returned its page: a link the model wrote
 *  from memory is dropped. */
export function notesMetaOf(input: unknown, searched: Searched[], searches = 0): NotesMeta {
  const o = (input ?? {}) as {
    point?: unknown;
    angle?: unknown;
    sources?: Array<{ url?: unknown; title?: unknown; used?: unknown }>;
    other_angles?: Array<{ angle?: unknown; point?: unknown }>;
    research?: { needed?: unknown; question?: unknown; why?: unknown };
  };
  const found = new Map(searched.map((x) => [x.url, x.title]));
  const sources = (Array.isArray(o.sources) ? o.sources : [])
    .map((x) => ({
      url: String(x?.url ?? ""),
      used: String(x?.used ?? "")
        .trim()
        .slice(0, 300),
    }))
    .filter((x) => found.has(x.url))
    .map((x) => ({ ...x, title: found.get(x.url) ?? x.url }))
    .filter((x, i, a) => a.findIndex((y) => y.url === x.url) === i)
    .slice(0, 8);
  const others = (Array.isArray(o.other_angles) ? o.other_angles : [])
    .map((x) => ({
      angle: angleOf(x?.angle),
      point: String(x?.point ?? "")
        .trim()
        .slice(0, 300),
    }))
    .filter((x) => x.point)
    .slice(0, 3);
  const r = o.research;
  const question = String(r?.question ?? "")
    .trim()
    .slice(0, 400);
  return {
    point: String(o.point ?? "")
      .trim()
      .slice(0, 400),
    angle: angleOf(o.angle),
    sources,
    searches,
    ...(others.length ? { others } : {}),
    ...(r?.needed === true && question
      ? {
          research: {
            needed: true,
            question,
            why: String(r.why ?? "")
              .trim()
              .slice(0, 400),
          },
        }
      : {}),
  };
}

export const notesMetaOfRow = (r: Pick<CommentaryRow, "notes_meta">): NotesMeta | null =>
  parse<NotesMeta | null>(r.notes_meta, null);

/** The report a research conversation wrote, if it has written one. */
export async function researchReport(env: Env, draftId: string): Promise<string> {
  const row = await one<{ body_md: string | null }>(
    env.DB,
    "SELECT body_md FROM drafts WHERE id = ?",
    [draftId],
  ).catch(() => null);
  return (row?.body_md ?? "").trim();
}

/** The first message of a research conversation started for a commentary:
 *  the question the notes writer asked, and the clip it is for. */
export function notesResearchBrief(c: ClipRow, question: string, why: string): string {
  const cues = clipCues(c);
  return [
    `Research this for a video commentary: ${question}`,
    why ? `Why it matters for the commentary: ${why}` : "",
    `The clip: ${clipHeadline(c)}${c.dek ? `. ${c.dek}` : ""}`,
    c.background ? `Background: ${c.background}` : "",
    cues.length
      ? `What is said in it (live captions, to check, not to quote as record):\n${cues
          .map((q) => q.text)
          .join(" ")
          .slice(0, 3000)}`
      : "",
    "Find the record behind the claims, what the speakers leave out, and the strongest case on each side. Primary sources first.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Remember the research conversation started for a commentary. */
export async function attachResearch(env: Env, id: string, draftId: string): Promise<void> {
  const r = await commentaryById(env, id);
  const meta = r ? notesMetaOfRow(r) : null;
  if (!meta?.research) return;
  meta.research.draftId = draftId;
  await run(
    env.DB,
    "UPDATE clip_commentaries SET notes_meta = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(meta), id],
  );
}

/** A new commentary on a clip, with its notes written. */
export async function startCommentary(
  env: Env,
  clipId: string,
  f: Fetch = fetch,
): Promise<{ ok: true; id: string; line: string } | { ok: false; line: string }> {
  const c = await clipById(env, clipId);
  if (!c?.clip_key) return { ok: false, line: "That clip has no video yet." };
  const cues = clipCues(c);
  if (!cues.length) return { ok: false, line: "That clip has no captions stored to pause on." };
  const id = newId();
  const token = crypto.randomUUID().replace(/-/g, "") + newId();
  await run(
    env.DB,
    "INSERT INTO clip_commentaries (id, clip_id, status, token, beats) VALUES (?, ?, 'draft', ?, '[]')",
    [id, clipId, token],
  );
  const notes = await writeNotes(env, id, f);
  return { ok: true, id, line: notes.line };
}

/** Write (or write again) a commentary's notes. */
export async function writeNotes(
  env: Env,
  id: string,
  f: Fetch = fetch,
  take = "",
  angle = "",
  tone = "",
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r) return { ok: false, line: "No such commentary." };
  const c = await clipById(env, r.clip_id);
  if (!c) return { ok: false, line: "Its clip is gone." };
  const cues = clipCues(c);
  const before = notesMetaOfRow(r);
  const draftId = before?.research?.draftId;
  const report = draftId ? await researchReport(env, draftId) : "";
  const yi = await import("./yt-insights");
  const viewers = c.story
    ? yi.commentLines(await yi.storyComments(env, c.story, 6).catch(() => []))
    : [];
  const res = await callClaude(
    env,
    {
      system: NOTES_SYSTEM,
      tool: NOTES_TOOL,
      user: notesPrompt(c, cues, take, angle, tone, report, viewers),
      maxTokens: 4000,
      webSearch: { maxUses: NOTES_SEARCHES },
    },
    f,
  );
  if ("error" in res) return { ok: false, line: `No notes: ${res.error}` };
  await spend(env, "claude-notes", res.cents);
  const beats = parseBeats(res.input, cues, clipLength(c));
  const meta: NotesMeta = {
    ...notesMetaOf(res.input, res.searched, res.searches),
    tone: toneOf(tone),
  };
  // The report already started stays with the commentary.
  if (draftId && before?.research)
    meta.research = { ...before.research, ...(meta.research ?? {}), needed: true, draftId };
  const point = meta.point;
  await run(
    env.DB,
    "UPDATE clip_commentaries SET beats = ?, notes_meta = ?, cents = cents + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(beats), JSON.stringify(meta), res.cents, id],
  );
  return {
    ok: beats.length > 0,
    line: beats.length
      ? `Notes written: ${beats.length} pauses${meta.searches ? `, ${meta.searches} web ${meta.searches === 1 ? "search" : "searches"}` : ""} (${res.cents.toFixed(1)} cents).${point ? ` The point: ${point}` : ""}`
      : "Claude wrote no usable notes. Write your own, or try again.",
  };
}

/** His own edits to the notes: each beat's time and words. */
export async function saveNotes(env: Env, id: string, beats: Beat[]): Promise<void> {
  const clean = beats
    .filter((b) => Number.isFinite(b.at) && b.at >= 0 && b.say.trim())
    .map((b) => ({ at: Math.round(b.at * 100) / 100, say: b.say.trim().slice(0, 600) }))
    .sort((a, b) => a.at - b.at)
    .slice(0, 8);
  await run(
    env.DB,
    "UPDATE clip_commentaries SET beats = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(clean), id],
  );
}

// --- 2. Recording -------------------------------------------------------------

const extOf = (mime: string) => (/webm/.test(mime) ? "webm" : "mp4");

/** What a recording may be (2026-12-13): the page's own camera or
 *  microphone recording, a file from a camera (a DJI Pocket's MP4, a
 *  phone's MOV) or a voice memo. Anything else is taken as MP4. */
export function recordingType(mime: string): string {
  const t = (mime.split(";")[0] ?? "").trim().toLowerCase();
  if (/^video\/(mp4|webm|quicktime)$/.test(t)) return t;
  if (/^audio\/(webm|mp4|mpeg|ogg|wav|x-wav|x-m4a|m4a|aac)$/.test(t)) return t;
  return "video/mp4";
}

/** A recording of his voice alone: the clip freezes under it. */
export const isVoiceOnly = (r: Pick<CommentaryRow, "rec_mime">): boolean =>
  /^audio\//.test(r.rec_mime ?? "");

/** Begin the upload of a recording (a fresh one each time he records). */
export async function beginUpload(
  env: Env,
  id: string,
  mime: string,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r) return { ok: false, line: "No such commentary." };
  const type = recordingType(mime);
  const key = `commentary/${id}/rec-${Date.now()}.${extOf(type)}`;
  const up = await env.FILES.createMultipartUpload(key, {
    httpMetadata: { contentType: type },
  });
  await run(
    env.DB,
    `UPDATE clip_commentaries SET status = 'recording', rec_key = ?, rec_mime = ?, upload_id = ?, parts = '[]',
     rec_bytes = 0, takes = CASE WHEN kind = 'stack' THEN takes END, plan = CASE WHEN kind = 'stack' THEN plan END, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [key, type, up.uploadId, id],
  );
  return { ok: true, line: "Recording." };
}

/** One part of the recording, in order from 1. */
export async function putPart(
  env: Env,
  id: string,
  n: number,
  body: ArrayBuffer,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r?.rec_key || !r.upload_id || r.status !== "recording")
    return { ok: false, line: "Not recording." };
  const parts = parse<Array<{ partNumber: number; etag: string }>>(r.parts, []);
  if (n !== parts.length + 1) return { ok: false, line: `Expected part ${parts.length + 1}.` };
  const up = env.FILES.resumeMultipartUpload(r.rec_key, r.upload_id);
  const part = await up.uploadPart(n, body);
  parts.push({ partNumber: part.partNumber, etag: part.etag });
  await run(
    env.DB,
    "UPDATE clip_commentaries SET parts = ?, rec_bytes = rec_bytes + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(parts), body.byteLength, id],
  );
  return { ok: true, line: `Part ${n} kept.` };
}

/** The takes, as the page noted them, checked and in order. */
export function cleanTakes(raw: unknown, length: number): Take[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Array<Partial<Take>>)
    .map((t) => ({
      clip_at: Math.max(0, Math.min(length, Number(t?.clip_at))),
      from: Math.max(0, Number(t?.from)),
      to: Number(t?.to),
    }))
    .filter(
      (t) =>
        Number.isFinite(t.clip_at) &&
        Number.isFinite(t.from) &&
        Number.isFinite(t.to) &&
        t.to - t.from >= MIN_TAKE_S,
    )
    .map((t) => ({ ...t, to: Math.min(t.to, t.from + MAX_TAKE_S) }))
    .sort((a, b) => a.from - b.from)
    .slice(0, 12);
}

/** The plays, as the page noted them, checked and in order. */
export function cleanPlays(raw: unknown, length: number): Play[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Array<Partial<Play>>)
    .map((p) => ({
      clip_at: Math.max(0, Math.min(length, Number(p?.clip_at))),
      from: Math.max(0, Number(p?.from)),
    }))
    .filter((p) => Number.isFinite(p.clip_at) && Number.isFinite(p.from))
    .sort((a, b) => a.from - b.from)
    .slice(0, 40);
}

/** Where the camera recording stood at a moment of the clip: from the last
 *  time the clip started playing at or before it. */
export function camAt(plays: Play[], at: number): number | null {
  let best: Play | null = null;
  for (const p of plays) if (p.clip_at <= at + 0.25 && (!best || p.from > best.from)) best = p;
  return best ? Math.max(0, best.from + (at - best.clip_at)) : null;
}

/** Keep a layout for the next time the video is made. */
export async function saveStyle(env: Env, id: string, style: Style): Promise<void> {
  await run(
    env.DB,
    "UPDATE clip_commentaries SET style = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(style), id],
  );
}

/** The recording is whole: close the upload and keep the takes. */
export async function finishUpload(
  env: Env,
  id: string,
  takesRaw: unknown,
  playsRaw: unknown = [],
  styleRaw: unknown = null,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r?.rec_key || !r.upload_id || r.status !== "recording")
    return { ok: false, line: "Not recording." };
  const c = await clipById(env, r.clip_id);
  if (!c) return { ok: false, line: "Its clip is gone." };
  const takes = cleanTakes(takesRaw, clipLength(c));
  if (!takes.length) return { ok: false, line: "No takes: pause the clip and talk, then finish." };
  const parts = parse<Array<{ partNumber: number; etag: string }>>(r.parts, []);
  if (!parts.length) return { ok: false, line: "Nothing was uploaded." };
  await env.FILES.resumeMultipartUpload(r.rec_key, r.upload_id).complete(parts);
  await run(
    env.DB,
    "UPDATE clip_commentaries SET status = 'recorded', takes = ?, plays = ?, style = ?, upload_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [
      JSON.stringify(takes),
      JSON.stringify(cleanPlays(playsRaw, clipLength(c))),
      JSON.stringify(styleOf(styleRaw)),
      id,
    ],
  );
  return { ok: true, line: `Recorded ${takes.length} ${takes.length === 1 ? "take" : "takes"}.` };
}

/** How a recording was made: by the page, take by take, or as one file
 *  read straight through (2026-12-13: on his camera, from the read-aloud
 *  page), whose lines are found in it afterwards. */
export interface RecordingPlan {
  source: "file";
  seconds?: number;
  /** The lines (1-based, in order) not found in the file the last time. */
  missing?: number[];
  /** How many lines were found. */
  found?: number;
}

export function recordingPlan(r: Pick<CommentaryRow, "plan" | "kind">): RecordingPlan | null {
  if (r.kind && r.kind !== "commentary") return null;
  const p = parse<Partial<RecordingPlan> | null>(r.plan, null);
  return p?.source === "file" ? (p as RecordingPlan) : null;
}

/** A file is whole: close the upload. Its lines are found when the video is
 *  made. */
export async function finishFile(
  env: Env,
  id: string,
  seconds: unknown,
  styleRaw: unknown = null,
): Promise<{ ok: boolean; line: string }> {
  const r = await commentaryById(env, id);
  if (!r?.rec_key || !r.upload_id || r.status !== "recording")
    return { ok: false, line: "Not uploading." };
  if (!beatsOf(r).length) return { ok: false, line: "There are no lines to find in it." };
  const parts = parse<Array<{ partNumber: number; etag: string }>>(r.parts, []);
  if (!parts.length) return { ok: false, line: "Nothing was uploaded." };
  await env.FILES.resumeMultipartUpload(r.rec_key, r.upload_id).complete(parts);
  const s = Number(seconds);
  const plan: RecordingPlan = {
    source: "file",
    ...(Number.isFinite(s) && s > 0 ? { seconds: Math.round(s * 10) / 10 } : {}),
  };
  await run(
    env.DB,
    "UPDATE clip_commentaries SET status = 'recorded', takes = NULL, plays = '[]', plan = ?, style = ?, upload_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(plan), JSON.stringify(styleOf(styleRaw)), id],
  );
  const mb = ((r.rec_bytes ?? 0) / 1048576).toFixed(0);
  return { ok: true, line: `Uploaded (${mb} MB).` };
}

/** Find the lines again (after the notes were edited, say): the takes are
 *  dropped and found afresh when the video is made. */
export async function forgetTakes(env: Env, id: string): Promise<void> {
  await run(
    env.DB,
    "UPDATE clip_commentaries SET takes = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [id],
  );
}

// --- Finding the lines in a recording ----------------------------------------

/** Words as compared: lower case, letters and digits, apostrophes dropped. */
export const lineWords = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

export interface SpokenWord {
  tok: string;
  t0: number;
  t1: number;
}

/** Where a line could begin among the spoken words: its first words in
 *  order, three in five (a word heard wrong, or a word added or dropped, is
 *  forgiven), starting on its first or second word. */
export function startsOf(line: string[], S: SpokenWord[]): number[] {
  const k = Math.min(5, line.length);
  if (!k) return [];
  const need = k < 3 ? k : Math.ceil(k * 0.6);
  const out: number[] = [];
  for (let j = 0; j < S.length; j++) {
    const tok = S[j]?.tok;
    // On its second word only when its first was not heard.
    const o = tok === line[0] ? 0 : k > 2 && tok === line[1] && S[j - 1]?.tok !== line[0] ? 1 : -1;
    if (o < 0) continue;
    const base = j - o;
    let hit = 0;
    for (let m = 0; m < k; m++) if (near(line[m], base + m, S)) hit++;
    if (hit >= need && (!out.length || j - (out[out.length - 1] ?? 0) > 3)) out.push(j);
  }
  return out;
}

/** Where a line could end: its last words, the same way from the end. */
function endsOf(line: string[], S: SpokenWord[]): number[] {
  const n = line.length;
  const k = Math.min(5, n);
  if (!k) return [];
  const need = k < 3 ? k : Math.ceil(k * 0.6);
  const out: number[] = [];
  for (let j = 0; j < S.length; j++) {
    const tok = S[j]?.tok;
    // On its second-last word only when its last was not heard.
    const o =
      tok === line[n - 1]
        ? 0
        : k > 2 && tok === line[n - 2] && S[j + 1]?.tok !== line[n - 1]
          ? 1
          : -1;
    if (o < 0) continue;
    const base = j + o;
    let hit = 0;
    for (let m = 0; m < k; m++) if (near(line[n - 1 - m], base - m, S)) hit++;
    if (hit >= need) out.push(j);
  }
  return out;
}

function near(tok: string | undefined, j: number, S: SpokenWord[]): boolean {
  if (!tok) return false;
  return S[j - 1]?.tok === tok || S[j]?.tok === tok || S[j + 1]?.tok === tok;
}

/** Quiet kept after the last word of a video (2026-12-26): the closing card
 *  used to give it that. */
export const CLOSING_AIR_S = 1.2;

/** Each line of the notes found in one recording read straight through, in
 *  order: where he began it and where he finished. A line said twice (he
 *  stumbled and started again) is taken from its last start before the
 *  next line; a line not found is left out and named. A last line spoken over
 *  the clip's end (`length`) ends the video, so it keeps more quiet after it. */
export function placeBeats(
  beats: Beat[],
  words: Word[],
  length = Number.POSITIVE_INFINITY,
): { takes: Take[]; missing: number[] } {
  const S: SpokenWord[] = words.flatMap((w) =>
    lineWords(w.word).map((tok) => ({ tok, t0: w.start, t1: w.end })),
  );
  const lines = beats.map((b) => lineWords(b.say));
  const starts = lines.map((l) => startsOf(l, S));
  const ends = lines.map((l) => endsOf(l, S));
  const takes: Take[] = [];
  const missing: number[] = [];
  let cursor = 0;
  let lastTo = 0;
  for (let i = 0; i < beats.length; i++) {
    const line = lines[i] ?? [];
    const st = (starts[i] ?? []).filter((j) => j >= cursor);
    const first = st[0];
    if (first === undefined || !line.length) {
      missing.push(i + 1);
      continue;
    }
    // The next line's first start after this one's: this line ends before it.
    let limit = S.length;
    for (let n = i + 1; n < beats.length; n++) {
      const c = (starts[n] ?? []).find((j) => j > first);
      if (c !== undefined) {
        limit = c;
        break;
      }
    }
    const s = st.filter((j) => j < limit).pop() ?? first;
    const shortest = s + Math.max(0, Math.floor(line.length * 0.5) - 1);
    let e = (ends[i] ?? []).find((j) => j >= shortest && j < limit);
    if (e === undefined) e = Math.min(limit - 1, s + Math.round(line.length * 1.15));
    e = Math.max(s, Math.min(e, S.length - 1));
    const a = S[s];
    const z = S[e];
    if (!a || !z) {
      missing.push(i + 1);
      continue;
    }
    const after = S.slice(e + 1).find((w) => w.t0 > z.t1 - 0.01);
    const from = Math.max(lastTo, a.t0 - 0.2);
    const closes = i === beats.length - 1 && (beats[i]?.at ?? 0) >= length - 0.3;
    const air = closes ? CLOSING_AIR_S : 0.4;
    const to = Math.min(z.t1 + air, after ? Math.max(z.t1 + 0.05, after.t0 - 0.05) : z.t1 + air);
    if (to - from < MIN_TAKE_S) {
      missing.push(i + 1);
      continue;
    }
    takes.push({ clip_at: beats[i]?.at ?? 0, from, to: Math.min(to, from + MAX_TAKE_S) });
    lastTo = to;
    cursor = e + 1;
  }
  return { takes, missing };
}

/** The whole of an uploaded recording heard, in stretches under three
 *  minutes, until it ends. */
export async function hearRecording(
  env: Env,
  url: string,
  seconds: number | undefined,
  f: Fetch,
): Promise<Word[]> {
  const out: Word[] = [];
  const STEP = 170;
  const until = Math.min(seconds ?? FILE_MAX_S, FILE_MAX_S);
  for (let from = 0; from < until; from += STEP) {
    const dur = Math.min(STEP, until - from);
    if (dur < 1) break;
    const aud = await video(env, "/clip/audio", { url, start_s: from, duration_s: dur }, f).catch(
      () => null,
    );
    if (!aud?.ok) {
      if (seconds === undefined) break;
      continue;
    }
    const buf = await aud.arrayBuffer();
    // Past the end of a file whose length the page could not read.
    if (seconds === undefined && buf.byteLength < 4000) break;
    const ws = await whisperWords(env, buf).catch(() => [] as Word[]);
    for (const w of ws)
      if (w.start < dur) out.push({ ...w, start: w.start + from, end: w.end + from });
  }
  return out;
}

/** Which lines were not found, in words. */
export function missingWords(missing: number[]): string {
  if (!missing.length) return "";
  const list =
    missing.length === 1
      ? `Line ${missing[0]} was`
      : `Lines ${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]} were`;
  return `${list} not found in what you said, so ${missing.length === 1 ? "it is" : "they are"} left out.`;
}

/** The longest recording read through for its lines. */
export const FILE_MAX_S = 1800;

// --- 3. The video -------------------------------------------------------------

/** His words as caption lines: a line ends at a pause, at the end of a
 *  sentence once it has a few words, or at about 42 characters. */
export function wordCues(words: Word[]): Cue[] {
  const out: Cue[] = [];
  let cur: Word[] = [];
  const flush = () => {
    const first = cur[0];
    const last = cur[cur.length - 1];
    if (first && last)
      out.push({
        t0: first.start,
        t1: last.end + 0.25,
        text: cur
          .map((w) => w.word.trim())
          .join(" ")
          .replace(/\s+([,.;:?!])/g, "$1"),
      });
    cur = [];
  };
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (prev && w.start - prev.end > 0.6) flush();
    cur.push(w);
    const text = cur.map((x) => x.word.trim()).join(" ");
    if (text.length >= 42 || (/[.?!]$/.test(w.word.trim()) && cur.length >= 4)) flush();
  }
  flush();
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i];
    const b = out[i + 1];
    if (a && b && a.t1 > b.t0 - 0.04) a.t1 = Math.max(a.t0 + 0.3, b.t0 - 0.04);
  }
  return out;
}

export interface Part {
  kind: "clip" | "me";
  url: string;
  from: number;
  to: number;
  cues?: Cue[];
  cam?: { url: string; from: number };
  hide?: Array<[number, number]>;
  still?: { url: string; at: number };
  audio_only?: boolean;
}

/** How a layout dresses the pieces: the plays (for the camera box), the
 *  stretches of the clip the box keeps clear of, and the clip to freeze. */
export interface Dress {
  style: Style;
  plays: Play[];
  hide: Array<[number, number]>;
  stillUrl: string;
  /** His recording is sound only: every take is heard over the clip frozen
   *  where it stopped. */
  voiceOnly?: boolean;
}

/** The clip cut at each take, his takes between, in clip order. */
export function partsFor(
  takes: Take[],
  length: number,
  clipUrl: string,
  recUrl: string,
  cuesOf: (i: number) => Cue[],
  dress?: Dress,
): Part[] {
  const sorted = takes
    .map((t, i) => ({ ...t, i }))
    .sort((a, b) => a.clip_at - b.clip_at || a.from - b.from);
  const parts: Part[] = [];
  let at = 0;
  for (const t of sorted) {
    const cut = Math.max(at, Math.min(t.clip_at, length));
    if (cut > at + 0.3) parts.push(clipPart(at, cut));
    at = cut;
    const cues = cuesOf(t.i);
    const still =
      dress?.style.talk === "split" || dress?.voiceOnly
        ? { url: dress.stillUrl, at: Math.max(0, Math.min(cut, length) - 0.05) }
        : null;
    parts.push({
      kind: "me",
      url: recUrl,
      from: t.from,
      to: t.to,
      ...(cues.length ? { cues } : {}),
      ...(still ? { still } : {}),
      ...(still && dress?.voiceOnly ? { audio_only: true } : {}),
    });
  }
  if (length > at + 0.3) parts.push(clipPart(at, length));
  return parts;

  function clipPart(from: number, to: number): Part {
    const camFrom =
      dress?.style.play === "corner" && !dress.voiceOnly ? camAt(dress.plays, from) : null;
    if (!dress || camFrom === null) return { kind: "clip", url: clipUrl, from, to };
    const hide = dress.hide.filter(([a, b]) => b > from && a < to);
    return {
      kind: "clip",
      url: clipUrl,
      from,
      to,
      cam: { url: recUrl, from: camFrom },
      ...(hide.length ? { hide } : {}),
    };
  }
}

const partsLength = (parts: Part[]) => parts.reduce((n, p) => n + (p.to - p.from), 0);

/** Make the video from a recorded commentary: transcribe the takes, cut wide
 *  and vertical, keep them as a clip row off the site. */
export async function renderCommentary(
  env: Env,
  id: string,
  f: Fetch = fetch,
  stage?: (s: string, pct: number) => Promise<unknown>,
): Promise<{ ok: boolean; line: string; out?: string; more?: boolean }> {
  const r = await commentaryById(env, id);
  if (r?.kind === "stack") {
    const { renderStack } = await import("./stack");
    return renderStack(env, id, f, stage);
  }
  if (!r?.rec_key) return { ok: false, line: "Nothing recorded." };
  if (r.status === "draft" || r.status === "recording")
    return { ok: false, line: "It has not been recorded yet." };
  if (r.kind === "package" || r.kind === "essay") {
    const { renderPackage } = await import("./package");
    return renderPackage(env, id, f);
  }
  if (r.kind === "practice") {
    const { scoreTake } = await import("../practice/practice");
    return scoreTake(env, id, f);
  }
  let c = await clipById(env, r.clip_id);
  if (!c?.clip_key) return { ok: false, line: "Its clip has no video." };
  // The tall commentary is made from the clip's own tall cut: make it first
  // if the clip has none (2026-12-13).
  if (!c.vertical_key && clipLength(c) <= VERTICAL_MAX_S) {
    const { cutVertical } = await import("./watch");
    await cutVertical(env, c.id, f).catch(() => null);
    c = (await clipById(env, r.clip_id)) ?? c;
  }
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
    let takes = takesOf(r);
    const recUrl = `${SITE}/clips/rec/${r.token}.${extOf(r.rec_mime ?? "")}`;
    const cues: Cue[][] = [];
    let notFound = "";
    const file = recordingPlan(r);
    if (file && !takes.length) {
      // One recording read straight through: hear it all, find each line.
      const words = await hearRecording(env, recUrl, file.seconds, f);
      if (!words.length) return fail("Nothing could be heard in the recording.");
      const beats = beatsOf(r);
      const placed = placeBeats(beats, words, clipLength(c));
      takes = cleanTakes(placed.takes, clipLength(c));
      const plan: RecordingPlan = { ...file, missing: placed.missing, found: takes.length };
      await run(
        env.DB,
        "UPDATE clip_commentaries SET takes = ?, plan = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [JSON.stringify(takes), JSON.stringify(plan), id],
      );
      notFound = missingWords(placed.missing);
      if (!takes.length)
        return fail(
          `None of the ${beats.length} lines was found in what was said. Read each line as written, or change the notes to what you said and find them again.`,
        );
      for (const t of takes)
        cues.push(
          wordCues(
            words
              .filter((w) => w.start >= t.from - 0.05 && w.start < t.to)
              .map((w) => ({ ...w, start: w.start - t.from, end: w.end - t.from })),
          ),
        );
    }
    // His words, take by take.
    for (const t of cues.length ? [] : takes) {
      const aud = await video(
        env,
        "/clip/audio",
        { url: recUrl, start_s: t.from, duration_s: t.to - t.from },
        f,
      );
      const words = aud.ok
        ? await whisperWords(env, await aud.arrayBuffer()).catch(() => [] as Word[])
        : [];
      cues.push(wordCues(words.filter((w) => w.start < t.to - t.from)));
    }
    const length = clipLength(c);
    const wideUrl = `${SITE}/clips/rec/${r.token}/wide.mp4`;
    const style = styleOf(r.style);
    const plays = playsOf(r);
    // The corner box keeps clear of the headline card on the wide frame and
    // of the graphs on the vertical.
    const voiceOnly = isVoiceOnly(r);
    const dress = (hide: Array<[number, number]>, stillUrl = wideUrl): Dress => ({
      style,
      plays,
      hide,
      stillUrl,
      ...(voiceOnly ? { voiceOnly } : {}),
    });
    let graphs: Array<[number, number]> = [];
    try {
      graphs = overlaysFor(JSON.parse(c.segments || "[]"), clipCues(c)).map(
        (o) => [o.t0 - 0.2, o.t1 + 0.3] as [number, number],
      );
    } catch {}
    const wide = partsFor(takes, length, wideUrl, recUrl, (i) => cues[i] ?? [], dress([[0, 3.8]]));
    const res = await video(env, "/clip/commentary", { layout: "wide", parts: wide }, f);
    if (!res.ok)
      return fail(`the cutter answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const out = r.out_id ?? newId();
    const mp4 = await res.arrayBuffer();
    await env.FILES.put(`clips/${out}.mp4`, mp4, { httpMetadata: { contentType: "video/mp4" } });
    let verticalKey: string | null = null;
    if (c.vertical_key) {
      const tallUrl = `${SITE}/clips/rec/${r.token}/tall.mp4`;
      const tall = partsFor(
        takes,
        length,
        tallUrl,
        recUrl,
        (i) => cues[i] ?? [],
        dress(graphs, voiceOnly ? tallUrl : wideUrl),
      );
      const v = await video(env, "/clip/commentary", { layout: "vertical", parts: tall }, f);
      if (v.ok) {
        verticalKey = `clips/${out}-v.mp4`;
        await env.FILES.put(verticalKey, await v.arrayBuffer(), {
          httpMetadata: { contentType: "video/mp4" },
        });
      }
    }
    // The clip's own poster picture.
    const poster = c.clip_key ? await env.FILES.get(c.clip_key.replace(/\.mp4$/, ".jpg")) : null;
    if (poster)
      await env.FILES.put(`clips/${out}.jpg`, await poster.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg" },
      });
    const total = partsLength(wide);
    const start = c.clip_start ?? 0;
    const headline = `Commentary: ${c.headline?.trim() || "a clip from Parliament"}`.slice(0, 200);
    if (r.out_id) {
      await run(
        env.DB,
        `UPDATE clip_moments SET clip_key = ?, clip_bytes = ?, clip_start = ?, clip_end = ?, vertical_key = ?,
         status = 'cut', error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [`clips/${out}.mp4`, mp4.byteLength, start, start + total, verticalKey, out],
      );
    } else {
      await run(
        env.DB,
        `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
         status, public, kind, clip_key, clip_bytes, clip_start, clip_end, vertical_key, headline, dek, background, post, turns, story, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, '[]', 'cut', 0, 'commentary', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          out,
          c.source_id,
          ottawaDay(),
          c.start_s,
          c.end_s,
          c.speaker,
          c.party,
          c.text,
          c.quote,
          c.score,
          c.related,
          `clips/${out}.mp4`,
          mp4.byteLength,
          start,
          start + total,
          verticalKey,
          headline,
          c.dek ?? null,
          c.background ?? null,
          c.post ?? null,
          c.turns ?? null,
          c.story ?? null,
        ],
      );
    }
    await run(
      env.DB,
      "UPDATE clip_commentaries SET status = 'done', out_id = ?, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [out, id],
    );
    return {
      ok: true,
      out,
      line: `Made: ${Math.round(total)} seconds, ${takes.length} ${takes.length === 1 ? "take" : "takes"}${verticalKey ? ", wide and vertical" : ""}.${notFound ? ` ${notFound}` : ""} It is off the site until you put it on.`,
    };
  } catch (err) {
    return fail((err as Error).message);
  }
}

/** The half-hourly check makes any recorded commentary the page left (the
 *  phone may have slept before the video was made, or the connection that
 *  was making it dropped). */
export async function renderWaiting(env: Env): Promise<string | null> {
  const r = await one<{ id: string }>(
    env.DB,
    `SELECT id FROM clip_commentaries WHERE (status = 'recorded' AND updated_at < datetime('now', '-3 minutes'))
     OR (status = 'rendering' AND updated_at < datetime('now', '-25 minutes')) ORDER BY updated_at LIMIT 1`,
  ).catch(() => null);
  if (!r) return null;
  return (await renderCommentary(env, r.id)).line;
}
