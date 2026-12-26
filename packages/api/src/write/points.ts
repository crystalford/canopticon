// What a report could say (2026-12-26). A finished report holds dozens of
// checked facts and usually supports several different points. One reader
// finds them; a second, on a stronger model, never sees why the first liked
// them and argues against each from every fact there is. The author picks.
//
// What code holds, whatever either model says:
//  - a point stands on notes, and a note is a passage already found word for
//    word on its page (notes.ts). One that names no real note is left out;
//  - a figure in a point has to be in the notes it stands on, or the point is
//    marked and says which figure is not there;
//  - a point that did not survive is kept and shown as such, never hidden.

import type Anthropic from "@anthropic-ai/sdk";
import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import type { StreamFn } from "./agent";
import { DEFAULT_ENGINE, OPUS_PRICE, engine, workersModel, workersStep } from "./engines";
import { OPUS, SONNET } from "./models";
import { type Note, sectionsOf } from "./notes";

export type Verdict = "holds" | "limit" | "fails";
export const VERDICT_WORDS: Record<Verdict, string> = {
  holds: "Holds up",
  limit: "Holds, put this way",
  fails: "Did not hold up",
};

/** A checked passage beside a point. */
export interface Backing {
  claim: string;
  quote: string;
  url: string;
}

export interface Point {
  n: number;
  /** One plain sentence. */
  point: string;
  /** What it tells somebody who did not know it. */
  why: string;
  carries: Backing[];
  verdict: Verdict;
  /** The strongest case against it. */
  against: string;
  counters: Backing[];
  /** How to put it so the case against does not land; "" when it can stand
   *  as worded. */
  say: string;
  /** Figures in the sentence that its facts do not give. */
  loose: string[];
  /** How many were proposed with it, whatever became of them. */
  of?: number;
  /** His own, given to be argued against. */
  own?: boolean;
}

export interface PointsRow {
  status: "working" | "ready" | "failed";
  own: string | null;
  points: Point[];
  madeFrom: string;
  problem: string | null;
  cents: number;
  pieceChat: string | null;
}

/** What it costs, about, for the button that asks for it. */
export const ABOUT_CENTS = 15;
export const MOST_POINTS = 6;
const MOST_NOTES = 140;

const FINDER = SONNET;
const FINDER_PRICE = { input: 2, output: 10 };
const ARGUER = OPUS;

/** The words to write: the safer wording where the second reader gave one. */
export const wording = (p: Point): string => p.say || p.point;

/** The report's text, short enough to compare: a changed report is a new one. */
export function fingerprint(body: string): string {
  let h = 5381;
  for (let i = 0; i < body.length; i++) h = ((h * 33) ^ body.charCodeAt(i)) >>> 0;
  return `${body.length}-${h.toString(36)}`;
}

// ---- what is asked ------------------------------------------------------------------

const PLAIN = `Write each one the way a person would say it aloud, in one sentence a stranger understands with no other context: who, what, how much, when. Name the people, departments and programs. Start from the specific case and not from a theory about it. No slogans, no contrast built for effect ("not X but Y"), no colon titles, no word that only insiders use.`;

export const FINDER_HOW = `You read a finished research report and every checked fact behind it, and say what points an article could make from them. The author picks one, or two or three that belong together, and writes the article from it.

A point is something the evidence shows that a reader would repeat to someone else. "The program had several problems" is a topic. "Ottawa has agreed to pay X for Y, and none of it has been delivered" is a point.

Give between three and ${MOST_POINTS}, and make them compete: each should lead to a different article. Do not give the same finding at different strengths. Look for:
- what the money, the dates or the counts show when two facts from different sources are put side by side;
- what was said set against what was done, where both are in the facts;
- something the report mentions in passing that matters more than its headline;
- what nobody can answer from the public record, where the facts show who was asked and what they gave.
At least one should be a point the report's own summary does not make.

${PLAIN}

A point about a party, a government or a person rests on what they said or did, and is put the same way whoever it is about. Do not say why someone did something unless a fact gives their reason.

For each, list the numbers of the facts it stands on, the fewest that carry it. Use only facts in the list. A report with a dozen facts nearly always carries three or more; a second reader tests them after you, so offer the ones you are less sure of too. Call give_points once, with all of them in it, and write nothing else.`;

export const ARGUER_HOW = `You are the second reader. Somebody proposes points an article could make from a set of checked facts. Your work is to argue against each as well as an informed opponent would, and then to say honestly whether it survives.

For each point:
- Ask what the facts it stands on do not show: a share with no base, a sum that mixes promised and paid, a comparison of unlike years or places, one case standing for many, a date that has not come yet, a cause nobody established, an ordinary explanation left out.
- Look through the whole list for facts that cut against it, and give their numbers.
- against: the strongest case, in one to three plain sentences, as the opponent would put it. Always give one, even for a point that holds.
- verdict: "holds" when the point can stand as worded; "limit" when it is true only if put more narrowly; "fails" when the facts do not carry it or the case against wins.
- say: for "limit", the whole point again as one plain sentence that is true as it stands. Keep it as strong as the facts allow and add no figure that is not in them. For "holds" and "fails", leave it empty.

Do not be kind and do not be contrary: a point that survives a hard argument should be told so. Judge a point about any party, government or person by the same test. ${PLAIN} Call judge_points once, with every point in it, and write nothing else.`;

const ints = { type: "array", items: { type: "integer" } };
const GIVE: Anthropic.Beta.BetaToolUnion = {
  name: "give_points",
  description: "The points an article could make.",
  input_schema: {
    type: "object",
    properties: {
      points: {
        type: "array",
        items: {
          type: "object",
          properties: {
            point: { type: "string", description: "One plain sentence." },
            why: {
              type: "string",
              description: "One short sentence: what a reader learns from it.",
            },
            facts: { ...ints, description: "The numbers of the facts it stands on." },
          },
          required: ["point", "why", "facts"],
        },
      },
    },
    required: ["points"],
  },
} as Anthropic.Beta.BetaToolUnion;
const JUDGE: Anthropic.Beta.BetaToolUnion = {
  name: "judge_points",
  description: "The case against each point, and whether it survives.",
  input_schema: {
    type: "object",
    properties: {
      points: {
        type: "array",
        items: {
          type: "object",
          properties: {
            n: { type: "integer", description: "The point's number." },
            against: { type: "string" },
            facts: { ...ints, description: "The numbers of facts that cut against it, if any." },
            verdict: { type: "string", enum: ["holds", "limit", "fails"] },
            say: { type: "string" },
          },
          required: ["n", "against", "verdict"],
        },
      },
    },
    required: ["points"],
  },
} as Anthropic.Beta.BetaToolUnion;

const site = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
const one1 = (s: string) => s.replace(/\s+/g, " ").trim();

/** Every fact, numbered as its note is, under the part of the report it was
 *  found for. */
export function factList(notes: Note[], body: string): string {
  const heads = new Map(sectionsOf(body).map((s) => [s.n, s.heading]));
  const by = new Map<number, Note[]>();
  for (const n of notes) {
    const k = n.section ?? 0;
    by.set(k, [...(by.get(k) ?? []), n]);
  }
  return [...by]
    .sort((a, b) => a[0] - b[0])
    .map(
      ([k, list]) =>
        `${heads.get(k) ?? "Other facts"}\n${list
          .map((n) => `${n.n}. ${one1(n.claim)} "${one1(n.quote).slice(0, 420)}" (${site(n.url)})`)
          .join("\n")}`,
    )
    .join("\n\n");
}

const withoutSources = (body: string) => body.split("\n## Sources")[0] ?? body;

// ---- one answer from a model --------------------------------------------------------

type Asked = { input: Record<string, unknown>; cents: number };

/** One tool call, asked for a second time if it was answered in words. Claude
 *  when it is connected, else the open model the researchers run on. */
export async function ask(
  a: { env: Env; stream: StreamFn | null; draftId: string },
  who: { model: string; price: { input: number; output: number }; effort: "medium" | "high" },
  system: string,
  tool: Anthropic.Beta.BetaToolUnion,
  text: string,
): Promise<Asked> {
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: text }];
  const name = (tool as { name: string }).name;
  let cents = 0;
  for (let round = 0; round < 2; round++) {
    const m = a.stream
      ? await a
          .stream({
            model: who.model,
            max_tokens: 16_000,
            thinking: { type: "adaptive" },
            output_config: { effort: who.effort },
            system,
            tools: [tool],
            messages,
          } as unknown as Parameters<StreamFn>[0])
          .finalMessage()
      : await workersStep(
          a.env,
          workersModel(DEFAULT_ENGINE),
          system,
          [tool],
          messages,
          undefined,
          `${a.draftId}-points`,
        );
    const price = a.stream ? who.price : engine(DEFAULT_ENGINE).price;
    cents +=
      ((m.usage.input_tokens ?? 0) * price.input + (m.usage.output_tokens ?? 0) * price.output) /
      10_000;
    const use = m.content.find((b) => b.type === "tool_use" && b.name === name) as
      | { input: Record<string, unknown> }
      | undefined;
    if (use) return { input: use.input ?? {}, cents };
    const said = m.content.filter((b) => b.type === "text");
    if (said.length)
      messages.push({ role: "assistant", content: said } as Anthropic.Beta.BetaMessageParam);
    messages.push({ role: "user", content: `Record your answer with ${name} now.` });
  }
  throw new Error("It answered without giving the points.");
}

/** A list a model gave, whether as a list or as its own JSON. */
export const listAt = (
  input: Record<string, unknown>,
  key: string,
): Array<Record<string, unknown>> => {
  let v = input[key];
  // Some models send a list as its own JSON.
  if (typeof v === "string")
    try {
      v = JSON.parse(v);
    } catch {
      v = [];
    }
  return Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : [];
};
const listOf = (input: Record<string, unknown>) => listAt(input, "points");
const numbers = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.map(Number).filter(Number.isInteger))] : [];

const backing = (ns: number[], notes: Note[]): Backing[] =>
  ns.flatMap((n) => {
    const x = notes.find((y) => y.n === n);
    return x ? [{ claim: x.claim, quote: x.quote, url: x.url }] : [];
  });

const UNIT: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
/** Each figure with its size and the step its last digit stands for: "$1.2
 *  billion" is 1.2e9, give or take half of 0.1e9. Years and small whole numbers
 *  are left out, as figuresIn leaves them out. "$2.3-billion" is the same as
 *  "$2.3 billion": most Canadian outlets write the hyphen. */
function sizes(text: string): Array<{ said: string; at: number; half: number }> {
  return [
    ...text.matchAll(
      /(?<![\w.])(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:[\s-]*(thousand|million|billion|trillion)\b|\s*(%|per ?cent))?/gi,
    ),
  ].flatMap((m) => {
    const whole = Number((m[1] ?? "").replace(/,/g, ""));
    const unit = UNIT[(m[3] ?? "").toLowerCase()] ?? 1;
    const plain = !m[2] && !m[3] && !m[4];
    if (plain && (whole < 13 || (/^(?:19|20)\d\d$/.test(m[1] ?? "") && whole < 2100))) return [];
    const at = Number(`${whole}${m[2] ?? ""}`) * unit;
    // A round number written out ("310,000") is as loose as its zeros.
    const zeros = m[2] ? 0 : (/0+$/.exec(String(whole))?.[0].length ?? 0);
    const step = m[2] ? 10 ** -(m[2].length - 1) : unit === 1 ? 10 ** zeros : 1;
    return [{ said: m[0].trim(), at, half: (step * unit) / 2 }];
  });
}

/** Figures the sentence gives that none of its facts do, as it says them. A
 *  total the facts only add up to is caught too: nobody has checked the sum. */
export function looseFigures(sentence: string, facts: Backing[]): string[] {
  const have = sizes(facts.map((f) => `${f.claim} ${f.quote}`).join(" . "));
  // A table gives its numbers in thousands or millions and says so at its head:
  // "48,302.3" is $48.3 billion. Only a number exact enough to be nothing else.
  const scaled = have.flatMap((h) =>
    !/[a-z%]/i.test(h.said) && h.said.replace(/\D/g, "").replace(/0+$/, "").length >= 4
      ? [h.at * 1e3, h.at * 1e6]
      : [],
  );
  return sizes(sentence)
    .filter((s) => !have.some((h) => Math.abs(h.at - s.at) <= s.half))
    .filter((s) => !/[a-z]/i.test(s.said) || !scaled.some((at) => Math.abs(at - s.at) <= s.half))
    .map((s) => s.said);
}

const RANK: Record<Verdict, number> = { holds: 0, limit: 1, fails: 2 };

/** The points for one report. `own` is a point of the author's, argued against
 *  on its own and added to the ones there are. */
export async function findPoints(a: {
  env: Env;
  stream: StreamFn | null;
  draftId: string;
  title: string;
  body: string;
  notes: Note[];
  own?: string | null;
  had?: Point[];
  say?: (line: string) => void;
}): Promise<{ points: Point[]; cents: number }> {
  const notes = a.notes.slice(0, MOST_NOTES);
  if (notes.length < 3)
    throw new Error("This report kept too few checked facts to work out points from.");
  const facts = `THE CHECKED FACTS\n${factList(notes, a.body)}`;
  let cents = 0;
  let drafts: Array<{ point: string; why: string; facts: number[] }>;
  if (a.own) {
    a.say?.("Arguing against your point");
    drafts = [{ point: one1(a.own), why: "", facts: [] }];
  } else {
    a.say?.("Working out what it could say");
    const r = await ask(
      a,
      { model: FINDER, price: FINDER_PRICE, effort: "high" },
      FINDER_HOW,
      GIVE,
      `THE REPORT: ${a.title}\n\n${withoutSources(a.body).slice(0, 60_000)}\n\n${facts}${
        a.had?.length
          ? `\n\nOFFERED BEFORE\nThe author asked for others, so find different ones:\n${a.had.map((p) => `- ${wording(p)}`).join("\n")}`
          : ""
      }`,
    );
    cents += r.cents;
    drafts = listOf(r.input)
      .map((p) => ({
        point: one1(String(p.point ?? "")),
        why: one1(String(p.why ?? "")),
        facts: numbers(p.facts).filter((n) => notes.some((x) => x.n === n)),
      }))
      .filter((p) => p.point && p.facts.length)
      .slice(0, MOST_POINTS);
    if (!drafts.length) throw new Error("It found no point that its facts carry.");
    a.say?.(`Arguing against ${drafts.length === 1 ? "the point" : `${drafts.length} points`}`);
  }
  // The second reader is told what each stands on, and never why it was liked.
  // One it passes over is put to it again.
  const said = new Map<number, Record<string, unknown>>();
  for (let round = 0; round < 2; round++) {
    const left = drafts.map((d, i) => ({ ...d, n: i + 1 })).filter((d) => !said.has(d.n));
    if (!left.length) break;
    const r = await ask(
      a,
      { model: ARGUER, price: OPUS_PRICE, effort: "medium" },
      a.own
        ? `${ARGUER_HOW}\n\nThis point is the author's own and comes with no facts named. Give in "carries" the numbers of the facts that support it, the fewest that carry it.`
        : ARGUER_HOW,
      a.own ? OWN_JUDGE : JUDGE,
      `WHAT WAS LOOKED INTO: ${a.title}\n\n${facts}\n\nTHE POINTS\n${left
        .map(
          (d) => `${d.n}. ${d.point}${d.facts.length ? ` (stands on ${d.facts.join(", ")})` : ""}`,
        )
        .join("\n")}\n\nJudge ${left.length === 1 ? "it" : `all ${left.length}`} in one call.`,
    );
    cents += r.cents;
    for (const j of listOf(r.input))
      if (left.some((d) => d.n === Number(j.n)) && one1(String(j.against ?? "")))
        said.set(Number(j.n), j);
  }
  const made = drafts.flatMap((d, i) => {
    const j = said.get(i + 1);
    // One nobody argued against is not shown as though somebody had.
    if (!j) return [];
    const carries = backing(a.own ? numbers(j.carries) : d.facts, notes);
    let verdict = (["holds", "limit", "fails"] as const).find((v) => v === j.verdict) ?? "limit";
    const say = verdict === "limit" ? one1(String(j.say ?? "")) : "";
    const loose = looseFigures(say || d.point, carries);
    if (!carries.length) verdict = "fails";
    else if (loose.length && verdict === "holds") verdict = "limit";
    return [
      {
        n: 0,
        point: d.point,
        why: d.why,
        carries,
        verdict,
        against: one1(String(j.against)),
        counters: backing(
          numbers(j.facts).filter((n) => !d.facts.includes(n)),
          notes,
        ),
        say: say === d.point ? "" : say,
        loose,
        of: drafts.length,
        ...(a.own ? { own: true } : {}),
      } satisfies Point,
    ];
  });
  if (!made.length) throw new Error("The second reader gave no answer.");
  const points = [...(a.own ? (a.had ?? []) : []), ...made].sort(
    (x, y) => RANK[x.verdict] - RANK[y.verdict],
  );
  return { points: points.map((p, i) => ({ ...p, n: i + 1 })), cents };
}

const OWN_JUDGE = (() => {
  const t = structuredClone(JUDGE) as unknown as {
    input_schema: { properties: { points: { items: { properties: Record<string, unknown> } } } };
  };
  t.input_schema.properties.points.items.properties.carries = {
    ...ints,
    description: "The numbers of the facts that support it.",
  };
  return t as unknown as Anthropic.Beta.BetaToolUnion;
})();

/** What the writer is asked: the points he picked, what each stands on, and
 *  the case each has to answer. */
export function pointsBrief(title: string, slug: string, picked: Point[]): string {
  const facts = (list: Backing[]) =>
    list.map((f) => `- ${one1(f.claim)} "${one1(f.quote)}" (${site(f.url)})`).join("\n");
  return `Write a piece from my research report "${title}" (id: ${slug}). I have read the points and picked ${picked.length === 1 ? "this one" : `these ${picked.length}`}, so do not ask me about them again: read the report, then write it.\n\n${picked
    .map((p, i) =>
      [
        `**${picked.length === 1 ? "The point" : `Point ${i + 1}`}:** ${wording(p)}`,
        p.carries.length ? `What it stands on:\n\n${facts(p.carries)}` : "",
        `The case against it, to be answered beside it: ${p.against}`,
        p.loose.length
          ? `Check before you use it: ${p.loose.join(", ")} is not in those facts. Find it in the report or leave it out.`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    )
    .join("\n\n")}`;
}

// ---- kept ---------------------------------------------------------------------------

type Row = {
  status: string;
  own: string | null;
  points: string;
  made_from: string;
  problem: string | null;
  cents: number;
  piece_chat: string | null;
};
const parse = (s: string): Point[] => {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export function pointStore(env: Env, userId: string) {
  const now = () => new Date().toISOString();
  return {
    async get(draftId: string): Promise<PointsRow | null> {
      const r = await one<Row>(
        env.DB,
        "SELECT status, own, points, made_from, problem, cents, piece_chat FROM research_points WHERE draft_id = ? AND user_id = ?",
        [draftId, userId],
      ).catch(() => null);
      return r
        ? {
            status: r.status === "working" ? "working" : r.status === "ready" ? "ready" : "failed",
            own: r.own,
            points: parse(r.points),
            madeFrom: r.made_from,
            problem: r.problem,
            cents: r.cents ?? 0,
            pieceChat: r.piece_chat,
          }
        : null;
    },
    /** Ask for them. What there was stays until the new ones are in. */
    async want(draftId: string, own: string | null = null): Promise<void> {
      await run(
        env.DB,
        `INSERT INTO research_points (draft_id, user_id, status, own, updated_at) VALUES (?, ?, 'working', ?, ?)
         ON CONFLICT (draft_id) DO UPDATE SET status = 'working', own = excluded.own, problem = NULL, updated_at = excluded.updated_at`,
        [draftId, userId, own, now()],
      );
    },
    async keep(draftId: string, points: Point[], madeFrom: string, cents: number): Promise<void> {
      await run(
        env.DB,
        "UPDATE research_points SET status = 'ready', own = NULL, points = ?, made_from = ?, problem = NULL, cents = cents + ?, updated_at = ? WHERE draft_id = ? AND user_id = ?",
        [JSON.stringify(points), madeFrom, cents, now(), draftId, userId],
      );
    },
    async failed(draftId: string, problem: string): Promise<void> {
      await run(
        env.DB,
        "UPDATE research_points SET status = 'failed', problem = ?, updated_at = ? WHERE draft_id = ? AND user_id = ?",
        [problem.slice(0, 300), now(), draftId, userId],
      );
    },
    async wrote(draftId: string, chatId: string): Promise<void> {
      await run(
        env.DB,
        "UPDATE research_points SET piece_chat = ?, updated_at = ? WHERE draft_id = ? AND user_id = ?",
        [chatId, now(), draftId, userId],
      );
    },
    /** How many each report has to choose from, for the list: those that held. */
    async counts(): Promise<Map<string, { status: string; n: number; pieceChat: string | null }>> {
      const rows = await all<{
        draft_id: string;
        status: string;
        n: number;
        piece_chat: string | null;
      }>(
        env.DB,
        "SELECT draft_id, status, (SELECT COUNT(*) FROM json_each(points) WHERE json_extract(value, '$.verdict') <> 'fails') AS n, piece_chat FROM research_points WHERE user_id = ?",
        [userId],
      ).catch(() => []);
      return new Map(
        rows.map((r) => [r.draft_id, { status: r.status, n: r.n ?? 0, pieceChat: r.piece_chat }]),
      );
    },
  };
}
