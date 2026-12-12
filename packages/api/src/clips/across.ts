// Cuts across recordings (2026-12-08, the author's ask: "string together
// everything on one subject"). The editor plans each recording on its own;
// this pass reads what it already planned or cut over the last few days, in
// the House, the Senate and the committees, and joins stretches from
// different recordings into one cut: the same subject argued in two rooms,
// or a question asked one day and followed up another. It reads no new
// transcript, so it costs one small call a day. Pure parts here; the call and
// the rows are in watch.ts (planAcross).

import { type PlannedSegment, storyName } from "./editor.ts";

/** A cut already planned or made, offered to the pass. */
export interface AcrossItem {
  id: string;
  kind: string;
  day: string;
  source: string;
  setting: string;
  headline: string;
  dek: string;
  story?: string;
  related: string[];
  stretches: PlannedSegment[];
}

/** A stretch of a joined cut: the planned stretch and its recording. */
export type AcrossSegment = PlannedSegment & { source: string };

export interface AcrossThread {
  headline: string;
  story: string;
  dek: string;
  post: string;
  background: string;
  why: string;
  risk: string;
  related: string[];
  segments: AcrossSegment[];
}

export const MAX_THREADS = 3;
export const MAX_STRETCHES = 14;
export const MIN_S = 30;
export const MAX_S = 600;
/** Air around each stretch at the cut (see alignStretch). */
const AIR_S = 2.3;

export const ACROSS_SYSTEM = `You are the video editor for Canopticon, an independent research publication. Below are cuts already planned or made over the last few days from Canada's House of Commons, its Senate and their committees, each with its stretches (who speaks, the first and last words). Each was planned from one recording. Your job is to find stories that run across recordings and join their stretches into a new cut: the same subject argued in the House and in the Senate, a committee hearing that bears on a question asked in Question Period, or a question asked one day and pressed or answered another day.

Make a joined cut only when the parts are truly about the same subject and together show something no single cut does. None at all is a good answer on a day with nothing to join. At most ${MAX_THREADS}.

Rules:
- Every joined cut takes stretches from two or more different recordings, and at least one from the newest day listed.
- Pick stretches by item number and stretch number. Leave a stretch out when it adds nothing.
- Order the stretches so the story is clear: usually as it happened in time, or a question, then what was said about it elsewhere.
- Never arrange it so an answer seems to reply to a question it did not answer. The headline and dek say plainly that the parts come from different rooms or days.
- From ${MIN_S} seconds to ten minutes; aim for two to five minutes. At most ${MAX_STRETCHES} stretches.

For every joined cut, write:
- "headline": under 70 characters, naming the subject the way a person would say it ("Bail reform in the House and the Senate, 8 December", "Stellantis in Question Period, 4 and 8 December"). It names the subject and never carries a verdict or a finding; no colon, no quotation.
- "story": the running subject, one to four words, the same words the cuts it joins were filed under where they have one.
- "dek": one or two plain sentences: which rooms and days, who, and what is shown.
- "post": the words posted with it, plain, the way a person would say it. Quote only exact words given below. No hashtags, emoji, judging adjectives, "watch" or questions asked to draw replies. Under 240 characters.
- "background": two or three sentences a viewer needs, drawn only from what is given below. Empty when that gives nothing solid.
- "why": one line, why this joined cut.
- "risk": what could make it unfair or misleading as joined, or "none".
Never prefer or avoid a subject because of a party. Use the plan_threads tool.`;

export const ACROSS_TOOL = {
  name: "plan_threads",
  description: "Record each cut joined across recordings, best first.",
  input_schema: {
    type: "object",
    properties: {
      threads: {
        type: "array",
        items: {
          type: "object",
          properties: {
            parts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  item: { type: "integer", description: "The item's number." },
                  stretch: { type: "integer", description: "The stretch's number in it." },
                },
                required: ["item", "stretch"],
              },
            },
            headline: { type: "string" },
            story: { type: "string" },
            dek: { type: "string" },
            post: { type: "string" },
            background: { type: "string" },
            why: { type: "string" },
            risk: { type: "string" },
          },
          required: ["parts", "headline", "dek", "post", "why", "risk"],
        },
      },
    },
    required: ["threads"],
  },
} as const;

const secs = (g: PlannedSegment) => Math.max(0, g.to - g.from) + AIR_S;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const cut = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export function acrossPrompt(items: AcrossItem[], headlines: string[]): string {
  const list = items
    .map((it, i) => {
      const parts = it.stretches
        .map(
          (g, j) =>
            `   stretch ${j + 1} (${mmss(secs(g))}) ${g.speaker ?? "Speaker not named"}${g.party ? ` (${g.party})` : ""}: "${cut(g.firstText, 160)}" … "${cut(g.lastText, 160)}"`,
        )
        .join("\n");
      return `[${i + 1}] ${it.day}, ${it.setting}, ${it.kind}${it.story ? ` (story: ${it.story})` : ""}: ${it.headline}\n   ${it.dek}\n${parts}`;
    })
    .join("\n\n");
  return `Today's headlines in Canadian news:
${
  headlines
    .slice(0, 25)
    .map((h) => `- ${h}`)
    .join("\n") || "- none found"
}

The cuts (item number, day, where, kind, headline; then each stretch):

${list}`;
}

/** Check the pass's answer: real items and stretches, two recordings or
 *  more, one from the newest day, no stretch twice, lengths in range. */
export function parseAcross(
  input: unknown,
  items: AcrossItem[],
): { threads: AcrossThread[]; dropped: string[] } {
  const raw = (input as { threads?: unknown })?.threads;
  const list = Array.isArray(raw) ? raw : [];
  const newest = items.reduce((d, it) => (it.day > d ? it.day : d), "");
  const threads: AcrossThread[] = [];
  const dropped: string[] = [];
  const used = new Set<string>();
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  for (const t of list as Array<Record<string, unknown>>) {
    const headline = str(t?.headline).slice(0, 120);
    const name = headline || "A joined cut";
    if (threads.length >= MAX_THREADS) {
      dropped.push(`${name}: more than ${MAX_THREADS}`);
      continue;
    }
    const parts = Array.isArray(t?.parts) ? (t.parts as Array<Record<string, unknown>>) : [];
    const segments: AcrossSegment[] = [];
    const items_: AcrossItem[] = [];
    let bad = "";
    const seen = new Set<string>();
    for (const p of parts) {
      const it = items[Number(p?.item) - 1];
      const g = it?.stretches[Number(p?.stretch) - 1];
      if (!it || !g) {
        bad = "names a stretch that is not listed";
        break;
      }
      const key = `${it.source}:${g.from}`;
      if (seen.has(key)) continue;
      seen.add(key);
      segments.push({ ...g, source: it.source });
      items_.push(it);
    }
    if (!bad && segments.length < 2) bad = "fewer than two stretches";
    if (!bad && segments.length > MAX_STRETCHES) bad = `more than ${MAX_STRETCHES} stretches`;
    if (!bad && new Set(segments.map((g) => g.source)).size < 2) bad = "all from one recording";
    if (!bad && !items_.some((it) => it.day === newest)) bad = "nothing from the newest day";
    const total = segments.reduce((n, g) => n + secs(g), 0);
    if (!bad && (total < MIN_S || total > MAX_S))
      bad = `${Math.round(total)} seconds, outside ${MIN_S} to ${MAX_S}`;
    const sig = [...seen].sort().join("|");
    if (!bad && used.has(sig)) bad = "the same as another";
    if (bad) {
      dropped.push(`${name}: ${bad}`);
      continue;
    }
    used.add(sig);
    const related = [...new Set(items_.flatMap((it) => it.related))].slice(0, 4);
    threads.push({
      headline,
      story: storyName(t.story),
      dek: str(t.dek).slice(0, 600),
      post: str(t.post).slice(0, 280),
      background: str(t.background).slice(0, 1200),
      why: str(t.why).slice(0, 400),
      risk: str(t.risk).slice(0, 600) || "none",
      related,
      segments,
    });
  }
  return { threads, dropped };
}

/** The burned source line for a cut drawn from one or more rooms. */
export function sourcesLine(names: string[]): string {
  const u = [...new Set(names.filter(Boolean))];
  if (u.length <= 1) return u[0] ?? "";
  return `${u.slice(0, -1).join(", ")} and ${u[u.length - 1]}`;
}

/** A stretch of one recording, for comparing joined cuts. */
export interface Span {
  source: string;
  from: number;
  to: number;
}

/** Whether two joined cuts are the same footage (2026-12-11: the evening's
 *  join across recordings and its "who said what" round-up both chose Joly,
 *  Payne and Chambers, the same three stretches, and the Videos page showed
 *  two five-minute videos alike): every stretch of each overlaps a stretch
 *  of the other, of the same recording, for at least `share` of its length. */
export function sameStretches(a: Span[], b: Span[], share = 0.8): boolean {
  if (!a.length || !b.length) return false;
  const covered = (x: Span, ys: Span[]) =>
    ys.some(
      (y) =>
        y.source === x.source &&
        Math.min(x.to, y.to) - Math.max(x.from, y.from) >= share * Math.max(0.1, x.to - x.from),
    );
  return a.every((x) => covered(x, b)) && b.every((y) => covered(y, a));
}

/** A cut's stretches as spans: each stretch's own recording, else the row's. */
export function spansOfRow(row: { source_id: string; segments: string | null }): Span[] {
  try {
    return (
      JSON.parse(row.segments || "[]") as Array<{ source?: string; from: number; to: number }>
    ).map((g) => ({ source: g.source ?? row.source_id, from: g.from, to: g.to }));
  } catch {
    return [];
  }
}
