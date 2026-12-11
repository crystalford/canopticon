// Who said what today (2026-12-10, the author: "what Doug Ford, Mark Carney,
// Pierre Poilievre, Andrew Lawton said about this today", back to back). Once
// a day, after the pass across recordings, the cuts already planned or made
// today, from every source (the House, the Senate, CPAC's press conferences
// and the rest), are read as a list, and one call picks the day's subject
// that two or more people spoke to on camera and puts each person's stretch
// back to back, each opening on a card with the speaker's name. It reads no
// transcript again. Pure parts here; the call and the row are in watch.ts
// (planRoundup).

import { type AcrossItem, type AcrossSegment, acrossPrompt } from "./across.ts";
import { type PlannedSegment, storyName } from "./editor.ts";

export interface Roundup {
  headline: string;
  story: string;
  dek: string;
  post: string;
  background: string;
  why: string;
  risk: string;
  related: string[];
  /** Each stretch with the name card it opens on (the renderer's chapter). */
  segments: Array<AcrossSegment & { chapter: string }>;
}

export const MIN_PEOPLE = 2;
export const MAX_PARTS = 8;
export const MIN_S = 45;
export const MAX_S = 480;
const AIR_S = 2.3;
const NAME_MAX = 60;

export const ROUNDUP_SYSTEM = `You are the video editor for Canopticon, an independent research publication. Below are today's cuts, already planned or made, from Canada's House of Commons, its Senate and committees, and press conferences carried by CPAC and others, each with its stretches (who speaks, the first and last words). Your job is one video: who said what today about one subject. Pick the day's subject that two or more different people spoke to, and put each person's words back to back, one stretch per person, so a viewer hears every side in their own voice.

Make it only when at least ${MIN_PEOPLE} different people speak to the same subject. When nothing qualifies, return no roundup: that is a good answer.

Rules:
- One stretch for each person, at most ${MAX_PARTS} people. Pick each by item number and stretch number.
- Use a stretch only when the person you name is the one speaking in it: the stretch's speaker, or, where the speaker is not named, the person the item's title says holds the press conference. Never guess a name; leave a stretch out rather than guess. A reporter's question is not the person.
- For each part write "who": the name the viewer sees on a card at the start of the part, the person's name and their role or riding in a few words ("Doug Ford, Premier of Ontario", "Pierre Poilievre, Conservative leader"). Under ${NAME_MAX} characters.
- Order the parts so the subject is clear: usually the person who raised it first, then the replies, the government's answer near the start or the end.
- Never arrange it so one person seems to answer another they were not answering. The headline and dek say plainly that the parts come from different rooms.
- From ${MIN_S} seconds to eight minutes; aim for two to four.
- Weigh the parties fairly: never prefer or avoid a person or subject because of a party.

Also write:
- "headline": under 70 characters, naming the subject and the day the way a person would say it ("Who said what on bail reform, 10 December"). No verdict, no finding, no colon, no quotation.
- "story": the subject, one to four words, the same words the cuts were filed under where they have one.
- "dek": one or two plain sentences: who speaks, in which rooms.
- "post": the words posted with it, plain. Quote only exact words given below. No hashtags, emoji, judging adjectives, "watch" or questions asked to draw replies. Under 240 characters.
- "background": two or three sentences a viewer needs, drawn only from what is given below. Empty when that gives nothing solid.
- "why": one line, why this subject today.
- "risk": what could make it unfair or misleading, or "none".
When nothing qualifies, leave "roundup" empty and say why in "none_why", in one plain line (for example "Only one person spoke to each subject today").
Use the plan_roundup tool.`;

export const ROUNDUP_TOOL = {
  name: "plan_roundup",
  description: "Record today's who-said-what video, or none.",
  input_schema: {
    type: "object",
    properties: {
      roundup: {
        type: "array",
        description: "One roundup, or empty when nothing qualifies.",
        items: {
          type: "object",
          properties: {
            parts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  item: { type: "integer" },
                  stretch: { type: "integer" },
                  who: { type: "string" },
                },
                required: ["item", "stretch", "who"],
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
      none_why: {
        type: "string",
        description: "When roundup is empty: one plain line saying why nothing qualified.",
      },
    },
    required: ["roundup"],
  },
} as const;

/** The model's line on why nothing qualified, when it gave one. */
export function noneWhy(input: unknown): string {
  const v = (input as { none_why?: unknown })?.none_why;
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, 300) : "";
}

/** The list the call reads: the across pass's, with each item's recording
 *  title, since a press conference's speaker is named only there. */
export function roundupPrompt(
  items: Array<AcrossItem & { title?: string }>,
  headlines: string[],
): string {
  return acrossPrompt(
    items.map((it) => ({
      ...it,
      setting:
        it.title && !it.setting.includes(it.title) ? `${it.setting} (${it.title})` : it.setting,
    })),
    headlines,
  );
}

const secs = (g: PlannedSegment) => Math.max(0, g.to - g.from) + AIR_S;
/** A person's name for counting: the card's words before the first comma. */
export const personOf = (who: string) =>
  who.split(",")[0]?.trim().toLowerCase().replace(/\s+/g, " ") ?? "";

/** Check the call's answer: real stretches, one per person, two people or
 *  more, a name on each, lengths in range. */
export function parseRoundup(
  input: unknown,
  items: AcrossItem[],
): { roundup: Roundup | null; dropped: string[] } {
  const raw = (input as { roundup?: unknown })?.roundup;
  const t = (Array.isArray(raw) ? raw[0] : null) as Record<string, unknown> | null;
  if (!t) return { roundup: null, dropped: [] };
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const headline = str(t.headline).slice(0, 120);
  const name = headline || "Who said what";
  const parts = Array.isArray(t.parts) ? (t.parts as Array<Record<string, unknown>>) : [];
  const segments: Roundup["segments"] = [];
  const people = new Set<string>();
  const used: AcrossItem[] = [];
  const seen = new Set<string>();
  const no = (why: string) => ({ roundup: null, dropped: [`${name}: ${why}`] });
  for (const p of parts) {
    const it = items[Number(p?.item) - 1];
    const g = it?.stretches[Number(p?.stretch) - 1];
    if (!it || !g) return no("names a stretch that is not listed");
    const who = str(p?.who).replace(/\s+/g, " ").slice(0, NAME_MAX);
    const person = personOf(who);
    if (!person) return no("a part has no name");
    // One stretch for each person: a second one for the same person is left out.
    if (people.has(person)) continue;
    const key = `${it.source}:${g.from}`;
    if (seen.has(key)) continue;
    seen.add(key);
    people.add(person);
    segments.push({ ...g, source: it.source, chapter: who });
    used.push(it);
  }
  if (people.size < MIN_PEOPLE) return no(`fewer than ${MIN_PEOPLE} people`);
  // All from one recording is an exchange the editor already plans.
  if (new Set(segments.map((g) => g.source)).size < 2) return no("all from one recording");
  if (segments.length > MAX_PARTS) return no(`more than ${MAX_PARTS} people`);
  const total = segments.reduce((n, g) => n + secs(g), 0);
  if (total < MIN_S || total > MAX_S)
    return no(`${Math.round(total)} seconds, outside ${MIN_S} to ${MAX_S}`);
  return {
    roundup: {
      headline,
      story: storyName(t.story),
      dek: str(t.dek).slice(0, 600),
      post: str(t.post).slice(0, 280),
      background: str(t.background).slice(0, 1200),
      why: str(t.why).slice(0, 400),
      risk: str(t.risk).slice(0, 600) || "none",
      related: [...new Set(used.flatMap((it) => it.related))].slice(0, 4),
      segments,
    },
    dropped: [],
  };
}
