// The daily editor (2026-12-08, the author's ask: no cap of one clip a day;
// work through each day "to find, sort, amend, combine", string together
// everything said on one subject, and cut longer pieces "documentary
// assembly style"). After a Question Period is read, one Claude call reads
// the whole session as numbered sentences and plans every cut worth making:
//
//  - a clip: one stretch, about a minute (20 to 120 seconds), for shorts;
//  - an exchange: a whole back-and-forth, the question, the answer and the
//    supplementaries, up to about four minutes;
//  - a thread: every stretch on one subject across the session (Stellantis,
//    say), in the order that tells it, up to ten minutes, for a longer video
//    or to sit under an essay.
//
// This file is the plain part: the transcript the model reads, its
// instructions and tool, and the checks on what it hands back. Nothing here
// calls a model or the network; watch.ts does (planSession, cutPlanned).
// Every cut is the captions' own words, starts on a sentence, and ends only
// after a sentence the speaker finished.

import { RUBRIC } from "./judge";
import { GOVERNMENT_ROLE, type Turn, stripMarks } from "./moments";
import { type Span, frenchShare } from "./parlvu";

export type CutKind = "clip" | "exchange" | "thread";

export const KIND_LIMITS: Record<CutKind, { min: number; max: number; segments: number }> = {
  clip: { min: 12, max: 150, segments: 1 },
  exchange: { min: 20, max: 300, segments: 6 },
  thread: { min: 30, max: 720, segments: 14 },
};

/** At most this many cuts a session: the plan is the day's work, not a list
 *  of everything said. */
export const MAX_ITEMS = 14;

export interface ScriptLine {
  n: number;
  /** Caption times, in seconds into the recording. */
  t0: number;
  t1: number;
  speaker: string | null;
  party: string | null;
  text: string;
  /** Mostly heard through the interpreter. */
  french: boolean;
  /** Index of its turn, so a cut can be extended within one speaker. */
  turn: number;
}

/** The session as the editor reads it: every sentence spoken outside the
 *  Chair's own lines, numbered in order. `nameOf` turns a role the captions
 *  give ("Minister of Industry") into a name. */
export function sessionScript(
  turns: Turn[],
  interpreted: Span[],
  window: { from: number; to: number } | null = null,
  nameOf: (speaker: string) => string | null = () => null,
): ScriptLine[] {
  const out: ScriptLine[] = [];
  turns.forEach((t, ti) => {
    if (t.chair) return;
    if (window && (t.t1 < window.from || t.t0 > window.to)) return;
    const who = t.speaker ? (nameOf(t.speaker) ?? t.speaker) : null;
    const party =
      t.party ?? (t.speaker && GOVERNMENT_ROLE.test(t.speaker) ? "Liberal" : null) ?? null;
    for (const s of t.sentences) {
      const text = stripMarks(s.text)
        .replace(/^[:;,.\s]+/, "")
        .trim();
      if (!text) continue;
      out.push({
        n: out.length + 1,
        t0: s.t0,
        t1: s.t1,
        speaker: who,
        party,
        text,
        french: frenchShare(interpreted, s.t0, s.t1) > 0.5,
        turn: ti,
      });
    }
  });
  return out;
}

const clock = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The transcript as text: a line for each turn (time from the start, who),
 *  then its sentences by number; a sentence heard through the interpreter
 *  carries [FR]. */
export function scriptText(lines: ScriptLine[]): string {
  const base = lines[0]?.t0 ?? 0;
  const out: string[] = [];
  let turn = -1;
  for (const l of lines) {
    if (l.turn !== turn) {
      turn = l.turn;
      out.push(
        `\n— ${clock(l.t0 - base)} ${l.speaker ?? "Speaker not named"}${l.party ? ` (${l.party})` : ""}`,
      );
    }
    out.push(`${l.n}${l.french ? " [FR]" : ""}. ${l.text}`);
  }
  return out.join("\n").trim();
}

/** The editor's instructions for one setting ("Question Period in Canada's
 *  House of Commons", a Senate sitting, a committee meeting). */
export const editorSystem = (
  setting: string,
) => `You are the video editor for Canopticon, an independent research publication. You have the transcript of ${setting}, sentence by sentence, from the official closed captions (a long sitting is given only around its likeliest moments, so numbers may jump in time). Plan every cut worth making from it today. There is no fixed number: a dull day may give two, a heated one ten or more. Make none that is not worth watching.

Three kinds of cut:
- "clip": one stretch, for X and for vertical shorts. Aim for about a minute; anything from 20 to 120 seconds is fine when the moment needs it. A sharp question with the answer it got, a pointed answer, a dodge, a figure people have not heard.
- "exchange": a whole back-and-forth, so nothing is taken out of context: the question, the answer, the supplementary questions and their answers. One or more stretches in the order spoken, up to about four minutes.
- "thread": everything said on one subject across the session, from different members (every exchange about Stellantis, say, or about a bill), 2 to 12 stretches, up to about ten minutes. Order them to tell it clearly, usually as spoken. A thread is for a longer video, or to sit under an essay on the subject; make one only when three or more exchanges in the session share a subject.
A clip may also sit inside an exchange or a thread; cut both when both are worth it. Never make the same cut twice.

Where each stretch starts and ends (give sentence numbers):
- Start on the first sentence of a turn, or on a sentence that works on its own in the first three seconds. Leave out "Mr. Speaker," openings only if the next sentence starts cleanly.
- End only where the speaker has finished the thought: after the point lands, at the end of an answer or a question. Never end in the middle of an answer, a list, or a sentence that sets up the next one. If in doubt, end later.
- Never include a sentence marked [FR]: it was spoken in French and the English video carries only the interpreter's voice. Leave such an exchange out rather than cut its French half.
- The Speaker's own lines are not in the transcript; a stretch from one turn to the next will carry them, and that is fine.

How to choose, for the clips:
${RUBRIC}

For every cut, write:
- "headline": under 70 characters, naming who and the subject, the way a person would say it ("Poilievre presses Carney on Stellantis", "Every question on the Stellantis plant, 8 December"). It names the subject and never carries a verdict or a finding; no colon, no quotation.
- "story": the running subject it belongs to, one to four words, the way a newsroom would file it ("Stellantis", "Bail and repeat offenders", "Bill C-39", "Alto high-speed rail"). Cuts on the same subject take the same words; reuse a name from the stories already running when it fits.
- "dek": one or two plain sentences: who asked whom about what, and what the answer said, from the transcript.
- "post": the words posted with it on X, plain, the way a person would say it: who, where, the point. Quote only exact words from the transcript. No hashtags, emoji, judging adjectives, "watch" or questions asked to draw replies. Under 240 characters.
- "background": two or three sentences a viewer needs to follow it (the bill, the deal, the event being argued about), drawn only from the transcript, today's headlines and the titles of this site's pieces given below. Empty when that gives nothing solid. Never state a fact that is not in the material given.
- "why": one line, why this cut.
- "risk": what could make it unfair or misleading as cut, or "none".
- "related": numbers of this site's pieces that are about what the cut says (it will show on their pages); none rather than one that only shares a word.

In a committee, an "exchange" is a member's round of questions to a witness with the answers; a sharp answer from an official, a figure or an admission is what counts. List the cuts best first. Never prefer or avoid a moment because of the speaker's party. Use the plan_cuts tool.`;

export const EDITOR_SYSTEM = editorSystem("Question Period in Canada's House of Commons");

export const PLAN_TOOL = {
  name: "plan_cuts",
  description: "Record every cut planned from this session, best first.",
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["clip", "exchange", "thread"] },
            segments: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  first: {
                    type: "integer",
                    description: "Number of the stretch's first sentence.",
                  },
                  last: { type: "integer", description: "Number of its last sentence." },
                },
                required: ["first", "last"],
              },
            },
            headline: { type: "string" },
            story: { type: "string" },
            dek: { type: "string" },
            post: { type: "string" },
            background: { type: "string" },
            why: { type: "string" },
            risk: { type: "string" },
            related: { type: "array", items: { type: "integer" } },
          },
          required: ["kind", "segments", "headline", "dek", "post", "why", "risk"],
        },
      },
    },
    required: ["items"],
  },
} as const;

export function editorPrompt(
  title: string,
  day: string,
  lines: ScriptLine[],
  headlines: string[],
  pieces: Array<{ route: string; title: string }>,
  stories: string[] = [],
): string {
  return `Today's headlines in Canadian news:
${
  headlines
    .slice(0, 25)
    .map((h) => `- ${h}`)
    .join("\n") || "- none found"
}

This site's pieces that share words with the session (number, title):
${pieces.map((p, i) => `[${i + 1}] ${p.title}`).join("\n") || "none"}

Stories already running (reuse a name when a cut is on the same subject):
${stories.join("; ") || "none yet"}

The session: ${title}, ${day}. Times are minutes and seconds from the first sentence.

${scriptText(lines)}

Plan the cuts with the plan_cuts tool.`;
}

export interface PlannedSegment {
  /** Caption times of its first and last sentence. */
  from: number;
  to: number;
  first: number;
  last: number;
  /** The first and last sentence, for finding them in the speech. */
  firstText: string;
  lastText: string;
  speaker: string | null;
  party: string | null;
}

export interface PlannedCut {
  kind: CutKind;
  segments: PlannedSegment[];
  headline: string;
  /** The running subject, for grouping on the Videos page. */
  story: string;
  dek: string;
  post: string;
  background: string;
  why: string;
  risk: string;
  related: Array<{ route: string; title: string }>;
  /** The words of every stretch, in order. */
  text: string;
  seconds: number;
}

const ENDS = /[.?!…]["”’)]?$/;

/** A story's name as given: trimmed, one line, at most 40 characters. */
export function storyName(v: unknown): string {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .replace(/[.:;]+$/, "")
    .trim()
    .slice(0, 40);
}

/** Checks the plan against the transcript: sentence numbers that exist, in
 *  order, no French, each kind within its length, a stretch that ends on a
 *  finished sentence (extended within its turn when the captions cut one
 *  short), and no cut made twice. What is dropped is said, a line each. */
export function parsePlan(
  input: unknown,
  lines: ScriptLine[],
  pieces: Array<{ route: string; title: string }>,
): { items: PlannedCut[]; dropped: string[] } {
  const raw = (input as { items?: unknown } | null)?.items;
  const items: PlannedCut[] = [];
  const dropped: string[] = [];
  const byN = new Map(lines.map((l) => [l.n, l]));
  const seen = new Set<string>();
  for (const r0 of Array.isArray(raw) ? raw : []) {
    if (items.length >= MAX_ITEMS) break;
    const r = r0 as Record<string, unknown>;
    const kind = (["clip", "exchange", "thread"] as const).find((k) => k === r.kind);
    const headline = String(r.headline ?? "")
      .trim()
      .slice(0, 120);
    const name = headline || "a cut";
    if (!kind) {
      dropped.push(`${name}: no kind`);
      continue;
    }
    const lim = KIND_LIMITS[kind];
    const segs: PlannedSegment[] = [];
    let bad = "";
    for (const s0 of Array.isArray(r.segments) ? r.segments : []) {
      const s = s0 as { first?: unknown; last?: unknown };
      const first = Number(s.first);
      let last = Number(s.last);
      const a = byN.get(first);
      let b = byN.get(last);
      if (!a || !b || last < first) {
        bad = "sentence numbers out of range";
        break;
      }
      // A stretch ends on a finished sentence: when the captions cut the
      // last one short, carry on to the end of it within the same turn.
      for (let k = 0; k < 3 && b && !ENDS.test(b.text); k++) {
        const nx = byN.get(last + 1);
        if (!nx || nx.turn !== b.turn) break;
        last += 1;
        b = nx;
      }
      if (!b) break;
      const span = lines.slice(first - 1, last);
      // A long sitting is read in windows; a stretch may not run across the
      // time the editor did not read.
      if (span.some((l, k) => k > 0 && l.t0 - (span[k - 1] as ScriptLine).t1 > 25)) {
        bad = "it runs across a part of the sitting that was not read";
        break;
      }
      if (span.some((l) => l.french)) {
        bad = "it includes French heard through the interpreter";
        break;
      }
      segs.push({
        from: a.t0,
        to: b.t1,
        first,
        last,
        firstText: a.text,
        lastText: b.text,
        speaker: a.speaker,
        party: a.party,
      });
    }
    if (bad || !segs.length) {
      dropped.push(`${name}: ${bad || "no stretches"}`);
      continue;
    }
    if (segs.length > lim.segments) {
      dropped.push(`${name}: ${segs.length} stretches, more than a ${kind} holds`);
      continue;
    }
    for (let i = 1; i < segs.length; i++) {
      const p = segs[i - 1] as PlannedSegment;
      const q = segs[i] as PlannedSegment;
      if (q.first <= p.last && q.last >= p.first) bad = "stretches overlap";
    }
    if (bad) {
      dropped.push(`${name}: ${bad}`);
      continue;
    }
    const seconds = segs.reduce((n, s) => n + (s.to - s.from), 0);
    if (seconds < lim.min || seconds > lim.max) {
      dropped.push(
        `${name}: ${Math.round(seconds)} s, outside ${lim.min} to ${lim.max} s for a ${kind}`,
      );
      continue;
    }
    const key = segs.map((s) => `${s.first}-${s.last}`).join(",");
    if (seen.has(key)) {
      dropped.push(`${name}: the same cut as another`);
      continue;
    }
    seen.add(key);
    const text = segs
      .map((s) =>
        lines
          .slice(s.first - 1, s.last)
          .map((l) => l.text)
          .join(" "),
      )
      .join(" … ");
    const related = (Array.isArray(r.related) ? r.related : [])
      .map((n) => pieces[Number(n) - 1])
      .filter((p): p is { route: string; title: string } => Boolean(p));
    items.push({
      kind,
      segments: segs,
      headline,
      story: storyName(r.story),
      dek: String(r.dek ?? "").trim(),
      post: String(r.post ?? "").trim(),
      background: String(r.background ?? "").trim(),
      why: String(r.why ?? "").trim(),
      risk: String(r.risk ?? "").trim(),
      related: [...new Map(related.map((p) => [p.route, p])).values()],
      text,
      seconds,
    });
  }
  return { items, dropped };
}

/** A cut kind in words, for Admin and the page. */
export const KIND_WORDS: Record<string, string> = {
  clip: "Clip",
  exchange: "Exchange",
  thread: "Thread",
  supercut: "Supercut",
};
