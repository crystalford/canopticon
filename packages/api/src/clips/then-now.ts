// Said then, said now (2026-12-10, the author's "go ahead"). A clip of a
// named member today, beside what the same person said in Question Period
// years before, from Hansard (2016 on) and the House's own archived video.
// Code finds the earlier answers by the same person on the same subject; one
// Claude call picks the one that plainly relates (a position changed, the
// same promise made before, or a contradiction), or none; code finds that
// answer in its recording and files one joined cut: "Then" over the old
// answer, "Now" over today's, the old one first. Answers spoken in French are
// left out (only the interpreter can be heard). Nothing is written but what
// the two texts say.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import type { PlannedSegment } from "./editor";
import { POST_SCORE_RULES } from "./editor";
import { type HansardHit, hansardLink, searchHansard } from "./hansard";
import { ottawaDay } from "./queue";

type Fetch = typeof fetch;

/** An earlier answer must be at least this many days before today's. */
export const THEN_MIN_DAYS = 60;
/** Earlier answers offered per speaker. */
export const PER_SPEAKER = 8;
/** Autopilot: tries a day, and the score a clip needs to be tried. */
export const PAIR_TRIES_PER_DAY = 2;
export const PAIR_AUTO_MIN_SCORE = 8;
/** What the attempts are booked as in clip_spend (one row per clip tried). */
export const PAIR_SPEND = "claude-thennow";

const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
export const dayWords = (d: string) => {
  const [y, m, dd] = d.split("-").map(Number);
  return y && m && dd ? `${dd} ${MONTHS[m - 1]} ${y}` : d;
};

const HONORIFIC = /^(?:(?:the\s+)?(?:rt\.?\s+)?hon\.?|mr\.?|mrs\.?|ms\.?|dr\.?|miss)\s+/i;

/** A person's name from a turn's label, or null for the chair, a role or
 *  the interpreter. Pure, for the tests. */
export function personName(label: string | null | undefined): string | null {
  let s = (label ?? "").replace(/[:>]+/g, " ").trim();
  for (let i = 0; i < 3; i++) s = s.replace(HONORIFIC, "").trim();
  if (!s) return null;
  if (
    /\b(speaker|chair|president|minister|secretary|member|interpret|voice|answer|question|clerk|deputy|leader|some hon)/i.test(
      s,
    )
  )
    return null;
  const parts = s.split(/\s+/);
  if (parts.length < 2 || parts.length > 5) return null;
  return parts.every((p) => /^\p{Lu}/u.test(p)) ? s : null;
}

interface NowClip {
  id: string;
  day: string;
  source_id: string;
  speaker: string | null;
  party: string | null;
  text: string;
  turns: string | null;
  headline: string | null;
  dek: string | null;
  story: string | null;
  related: string | null;
  segments: string | null;
  start_s: number;
  end_s: number;
  score: number;
  post_score: number | null;
  kind: string | null;
}

interface Turn {
  speaker?: string | null;
  name?: string | null;
  party?: string | null;
  text: string;
}

const turnsOf = (c: Pick<NowClip, "turns" | "text" | "speaker" | "party">): Turn[] => {
  try {
    const t = JSON.parse(c.turns || "[]") as Turn[];
    if (Array.isArray(t) && t.length) return t;
  } catch {}
  return [{ speaker: c.speaker, party: c.party, text: c.text }];
};

/** The people speaking in a clip, its own speaker first, two at most. */
export function speakersOf(c: Pick<NowClip, "turns" | "text" | "speaker" | "party">): string[] {
  const out: string[] = [];
  for (const label of [c.speaker, ...turnsOf(c).map((t) => t.name ?? t.speaker)]) {
    const n = personName(label);
    if (n && !out.some((x) => x.toLowerCase() === n.toLowerCase())) out.push(n);
  }
  return out.slice(0, 2);
}

/** The roles named in a clip's turns ("Leader of the Opposition", "Prime
 *  Minister"), for the people the captions name only by role. Pure. */
export function rolesOf(c: Pick<NowClip, "turns" | "text" | "speaker" | "party">): string[] {
  const out: string[] = [];
  for (const t of turnsOf(c)) {
    if (t.name) continue;
    const r = (t.speaker ?? "").replace(/[:>]+/g, " ").replace(HONORIFIC, "").trim();
    if (!r || personName(r) || /speaker|chair|interpret|voice|clerk|some hon/i.test(r)) continue;
    if (
      /^(prime minister|leader of|minister|secretary of state|parliamentary secretary)/i.test(r) &&
      !out.includes(r)
    )
      out.push(r);
  }
  return out;
}

/** Who held a role on a day, by the record: the newest Hansard intervention
 *  under that exact role on or before it. */
export async function nameForRole(env: Env, role: string, day: string): Promise<string | null> {
  const words = role.match(/[\p{L}]+/gu) ?? [];
  if (!words.length) return null;
  const rows = await all<{ name: string; detail: string }>(
    env.DB,
    "SELECT name, detail FROM hansard WHERE hansard MATCH ? AND day <= ? ORDER BY day DESC LIMIT 40",
    [`detail:"${words.join(" ")}"`, day],
  ).catch(() => []);
  const want = role.toLowerCase();
  return rows.find((r) => r.detail.trim().toLowerCase() === want)?.name ?? null;
}

const STOP = new Set(
  "the a an and of in on for to with by at from or vs is are was be its it as about over into new this that their they will would should government canada canadian canadians minister speaker house".split(
    " ",
  ),
);

/** The searches for earlier answers on a clip's subject: its story's name
 *  as a phrase, its story's words, then the headline's longest words.
 *  Pure, for the tests. */
export function subjectSearches(
  story: string | null,
  headline: string | null,
  names: string[] = [],
): string[] {
  const own = new Set(names.flatMap((n) => n.toLowerCase().split(/\s+/)));
  const words = (t: string) =>
    (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [])
      .map((w) => w.replace(/['’]s$/i, ""))
      .filter((w) => w.length > 2 && !STOP.has(w.toLowerCase()) && !own.has(w.toLowerCase()));
  const out: string[] = [];
  const s = (story ?? "").trim();
  if (s) {
    out.push(`"${s.replace(/"/g, "")}"`);
    const w = words(s);
    if (w.length > 1) out.push(w.join(" "));
  }
  const h = words(headline ?? "")
    .filter((w) => w.length > 4)
    .sort((a, b) => b.length - a.length);
  if (h.length >= 2) out.push(h.slice(0, 2).join(" "));
  if (h.length >= 1) out.push(h[0] as string);
  return [...new Set(out)];
}

export interface ThenCandidate extends HansardHit {
  n: number;
}

/** Earlier English answers by the clip's speakers on its subject, newest
 *  first within each speaker, at most PER_SPEAKER each. */
export async function thenCandidates(env: Env, c: NowClip): Promise<ThenCandidate[]> {
  const before = ottawaDay(
    new Date(new Date(`${c.day}T12:00:00Z`).getTime() - THEN_MIN_DAYS * 86400_000),
  );
  const out: ThenCandidate[] = [];
  const seen = new Set<string>();
  const names = speakersOf(c);
  // People the captions name only by role, named from the record.
  for (const role of rolesOf(c)) {
    if (names.length >= 2) break;
    const n = await nameForRole(env, role, c.day);
    if (n && !names.some((x) => x.toLowerCase() === n.toLowerCase())) names.push(n);
  }
  for (const name of names) {
    const mine: HansardHit[] = [];
    for (const q of subjectSearches(c.story, c.headline, names)) {
      const hits = await searchHansard(env, q, { name, before, limit: 20 }).catch(() => []);
      for (const h of hits)
        if (h.lang !== "FR" && !seen.has(h.item_id) && h.text.length > 120) {
          seen.add(h.item_id);
          mine.push(h);
        }
      if (mine.length >= PER_SPEAKER) break;
    }
    mine.sort((a, b) => b.day.localeCompare(a.day));
    for (const h of mine.slice(0, PER_SPEAKER)) out.push({ ...h, n: out.length + 1 });
  }
  return out;
}

export const THEN_SYSTEM = `You are the video editor for Canopticon, an independent research publication. You make "Said then, said now" videos: a member of Canada's House of Commons speaking today, beside what the same person said in Question Period years before, with nothing added but the two dates.

You are given today's exchange (live captions, so a word may be misheard) and a numbered list of earlier answers by the same people, from Hansard, the House's official record. Choose at most one earlier answer, and only when a viewer who sees the two one after the other would see how they relate without being told:
- "changed": the person argued one position then and the opposite now (on a policy, a bill, a number, a practice).
- "repeated": the person made the same promise, target or claim then, so today's sounds like a repeat (say so only from the texts: whether it was delivered is not in them).
- "contradicts": what was said then is contradicted by what is said now, on a matter of fact.

Rules:
- The same person must speak in both. A change of role (opposition then, minister now) is fine and must be stated plainly in the dek.
- A shared topic is not enough. If the two would only be "about the same thing", choose none. None is often the right answer.
- If circumstances plainly changed between the two (a new law, a pandemic, a new government), say so in "risk", and choose none if the change alone explains the difference.
- Write only from the two texts. No opinion, no verdict words ("flip-flop", "hypocrisy", "U-turn"), no claim about what happened in between.
- Plain words, the way a person says them. The headline names the person and the subject (70 characters or fewer) and never compresses a finding. The dek says what was said then and what is said now, with both dates, in one or two sentences. The post is the caption for X and TikTok, 260 characters or fewer, no link, no hashtags, no question asked for engagement.
- Never choose, or score, by the speaker's party.

${POST_SCORE_RULES}

Answer with the tool choose_then.`;

export const THEN_TOOL = {
  name: "choose_then",
  description: "Choose the earlier answer to show before today's, or none.",
  input_schema: {
    type: "object",
    properties: {
      choice: {
        type: "integer",
        description: "The earlier answer's number, or 0 for none.",
      },
      relation: { type: "string", enum: ["changed", "repeated", "contradicts", "none"] },
      why: {
        type: "string",
        description: "One or two sentences: what each said, from the texts only.",
      },
      headline: { type: "string" },
      dek: { type: "string" },
      post: { type: "string" },
      risk: { type: "string", description: "What could mislead a viewer, in a sentence." },
      score: { type: "integer", description: "How worth posting, 1 to 10." },
      score_why: { type: "string" },
    },
    required: ["choice", "relation", "why"],
  },
};

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n).trimEnd()} …` : t);

/** The user message: today's exchange, then the numbered earlier answers. */
export function thenPrompt(c: NowClip, setting: string, cands: ThenCandidate[]): string {
  const now = turnsOf(c)
    .map(
      (t) =>
        `${[t.name ?? t.speaker, t.party].filter(Boolean).join(", ") || "Unnamed"}: ${t.text.trim()}`,
    )
    .join("\n");
  const then = cands
    .map(
      (h) =>
        `[${h.n}] ${dayWords(h.day)}. ${[h.name, h.detail, h.party].filter(Boolean).join(", ")}${h.subject ? `. Subject: ${h.subject}` : ""}\n${clip(h.text, 1100)}`,
    )
    .join("\n\n");
  return `TODAY, ${dayWords(c.day)}, ${setting}${c.headline ? ` (cut as "${c.headline}")` : ""}:\n${now}\n\nEARLIER ANSWERS BY THE SAME PEOPLE (Hansard):\n${then}`;
}

export interface ThenChoice {
  item: ThenCandidate;
  relation: "changed" | "repeated" | "contradicts";
  why: string;
  headline: string;
  dek: string;
  post: string;
  risk: string;
  score: number | null;
  scoreWhy: string;
}

/** Checks Claude's answer against the list. Pure, for the tests. */
export function parseThen(
  input: unknown,
  cands: ThenCandidate[],
): { choice: ThenChoice | null; why: string } {
  const p = (input ?? {}) as Record<string, unknown>;
  const str = (k: string, max: number) =>
    typeof p[k] === "string" ? (p[k] as string).trim().slice(0, max) : "";
  const why = str("why", 600);
  const n = Number(p.choice);
  const relation = String(p.relation ?? "none");
  if (!n || relation === "none")
    return { choice: null, why: why || "No earlier answer relates closely enough." };
  const item = cands.find((x) => x.n === n);
  if (!item) return { choice: null, why: `Claude chose answer ${n}, which is not on the list.` };
  if (!["changed", "repeated", "contradicts"].includes(relation))
    return { choice: null, why: `Unknown relation "${relation}".` };
  const headline = str("headline", 90);
  const dek = str("dek", 500);
  if (!headline || !dek || !why)
    return { choice: null, why: "Claude left the headline, dek or why empty." };
  if (/flip-?flop|hypocri|u-turn/i.test(`${headline} ${dek} ${str("post", 400)}`))
    return { choice: null, why: "Claude used a verdict word; not kept." };
  const s = Math.round(Number(p.score));
  return {
    choice: {
      item,
      relation: relation as ThenChoice["relation"],
      why,
      headline,
      dek,
      post: str("post", 280),
      risk: str("risk", 400),
      score: s >= 1 && s <= 10 ? s : null,
      scoreWhy: str("score_why", 300),
    },
    why,
  };
}

/** The first and last sentences of a text, for finding its ends in speech. */
export function endsOf(text: string): { firstText: string; lastText: string } {
  const sentences = text
    .replace(/\s+/g, " ")
    .split(/(?<!\b(?:Mr|Mrs|Ms|Dr|Hon|St|No)\.)(?<=[.?!])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.split(" ").length >= 3);
  return {
    firstText: sentences[0] ?? text.slice(0, 200),
    lastText: sentences[sentences.length - 1] ?? text.slice(-200),
  };
}

/** The joined cut's stretches: the earlier answer under "Then: <date>", then
 *  today's stretches under "Now: <date>". Pure, for the tests. */
export function pairSegments(
  then: { source: string; from: number; to: number; text: string; name: string; party: string },
  thenDay: string,
  now: Array<PlannedSegment & { source?: string; start_s?: number; duration_s?: number }>,
  nowSource: string,
  nowDay: string,
): Array<PlannedSegment & { source: string; chapter?: string }> {
  const first: PlannedSegment & { source: string; chapter: string } = {
    source: then.source,
    from: then.from,
    to: then.to,
    first: 0,
    last: 0,
    ...endsOf(then.text),
    speaker: then.name,
    party: then.party || null,
    chapter: `Then: ${dayWords(thenDay)}`,
  };
  const rest = now.map((g, i) => {
    const { start_s: _s, duration_s: _d, ...keep } = g;
    return {
      ...keep,
      source: g.source ?? nowSource,
      ...(i === 0 ? { chapter: `Now: ${dayWords(nowDay)}` } : {}),
    };
  });
  return [first, ...rest];
}

/** Today's clip as stretches: its planned ones, else its own span. */
function nowSegments(c: NowClip): Array<PlannedSegment & { source?: string }> {
  try {
    const s = JSON.parse(c.segments || "null") as Array<
      PlannedSegment & { source?: string }
    > | null;
    if (Array.isArray(s) && s.length) return s;
  } catch {}
  return [
    {
      from: c.start_s,
      to: c.end_s,
      first: 0,
      last: 0,
      ...endsOf(c.text),
      speaker: c.speaker,
      party: c.party,
    },
  ];
}

/** Finds an earlier answer to pair with a clip, and files the joined cut
 *  to be cut. */
export async function makeThenNow(
  env: Env,
  clipId: string,
  f: Fetch = fetch,
  opts: { redo?: boolean } = {},
): Promise<{ ok: boolean; line: string; id?: string }> {
  const c = await one<NowClip & { source: string; source_title: string; reasons: string }>(
    env.DB,
    `SELECT m.id, m.day, m.source_id, m.speaker, m.party, m.text, m.turns, m.headline, m.dek, m.story, m.related,
            m.segments, m.start_s, m.end_s, m.score, m.post_score, m.kind, m.reasons, s.source, s.title AS source_title
       FROM clip_moments m JOIN clip_sources s ON s.id = m.source_id WHERE m.id = ?`,
    [clipId],
  );
  if (!c) return { ok: false, line: "No such clip." };
  if (c.kind === "pair") return { ok: false, line: "That is already a then-and-now video." };
  const made = await one<{ id: string }>(
    env.DB,
    "SELECT id FROM clip_moments WHERE kind = 'pair' AND reasons LIKE ? AND status != 'dismissed' LIMIT 1",
    [`%"then-now:${clipId}"%`],
  );
  if (made && opts.redo)
    await run(env.DB, "UPDATE clip_moments SET status = 'dismissed', public = 0 WHERE id = ?", [
      made.id,
    ]);
  else if (made)
    return { ok: true, line: "A then-and-now video of this clip is already made.", id: made.id };
  const who = [...speakersOf(c), ...rolesOf(c)];
  if (!who.length)
    return { ok: false, line: "Nobody in this clip is named, so there is no one to look up." };
  const cands = await thenCandidates(env, c);
  if (!cands.length)
    return {
      ok: false,
      line: `Hansard has nothing earlier from ${who.join(" or ")} on this subject in English.`,
    };
  const W = await import("./watch");
  const { callClaude } = await import("./judge");
  const { loadStoredKey } = await import("../write/stored-key");
  await loadStoredKey(env, true);
  const res = await callClaude(
    env,
    {
      system: THEN_SYSTEM,
      tool: THEN_TOOL,
      user: thenPrompt(c, W.settingOf(c.source, c.source_title), cands),
      maxTokens: 2000,
    },
    f,
  );
  if ("error" in res) return { ok: false, line: `Choosing failed: ${res.error}` };
  await W.spend(env, `${PAIR_SPEND}:${clipId}`, Math.max(0.01, res.cents));
  const { choice, why } = parseThen(res.input, cands);
  const cost = `${res.cents.toFixed(1)} cents`;
  if (!choice) return { ok: false, line: `No earlier answer to pair (${cost}): ${why}` };
  const { locateHansard } = await import("./hansard-video");
  const at = await locateHansard(env, choice.item.item_id, f);
  if ("error" in at)
    return { ok: false, line: `Chose ${dayWords(choice.item.day)}, but: ${at.error}` };
  const segs = pairSegments(
    {
      source: at.sourceId,
      from: at.from,
      to: at.to,
      text: choice.item.text,
      name: choice.item.name,
      party: choice.item.party.replace(/\.$/, ""),
    },
    choice.item.day,
    nowSegments(c),
    c.source_id,
    c.day,
  );
  const id = W.newId();
  const text = [choice.item.text, ...turnsOf(c).map((t) => t.text)].join("\n").slice(0, 20000);
  await run(
    env.DB,
    `INSERT INTO clip_moments (id, source_id, day, start_s, end_s, speaker, party, text, quote, score, reasons, related, around,
     status, kind, segments, headline, dek, post, why, risk, story, post_score, post_why, background)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 'planned', 'pair', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      c.source_id,
      c.day,
      c.start_s,
      c.end_s,
      choice.item.name,
      choice.item.party.replace(/\.$/, "") || null,
      text,
      choice.item.text.slice(0, 200),
      c.score,
      JSON.stringify([
        "Said then, said now",
        `then-now:${clipId}`,
        `hansard:${choice.item.item_id}`,
        choice.relation,
      ]),
      c.related ?? "[]",
      JSON.stringify(segs),
      choice.headline,
      choice.dek,
      choice.post || choice.dek.slice(0, 260),
      choice.why,
      choice.risk || "none",
      c.story,
      choice.score,
      choice.scoreWhy || null,
      `${choice.why} The earlier answer in Hansard: ${hansardLink(choice.item)}`,
    ],
  );
  const { enqueue } = await import("./jobs");
  await enqueue(env, "cut", id, `Cutting: ${choice.headline}`, {
    page: `/admin/clips/${id}`,
  }).catch(() => null);
  return {
    ok: true,
    id,
    line: `Paired with ${choice.item.name} on ${dayWords(choice.item.day)} (${choice.relation}, ${cost}); cutting it now.`,
  };
}

/** Autopilot's evening try: today's best House clips scored
 *  PAIR_AUTO_MIN_SCORE or more, not tried before, until one pair is made or
 *  PAIR_TRIES_PER_DAY clips have been tried. */
export async function autoThenNow(env: Env, f: Fetch = fetch, now = new Date()): Promise<string[]> {
  const today = ottawaDay(now);
  const madeToday = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM clip_moments WHERE kind = 'pair' AND day = ?",
    [today],
  );
  if ((madeToday?.n ?? 0) > 0) return [];
  const tried = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM clip_spend WHERE day = ? AND what LIKE ?",
    [today, `${PAIR_SPEND}:%`],
  );
  let left = PAIR_TRIES_PER_DAY - (tried?.n ?? 0);
  if (left <= 0) return [];
  const { HOUSE_SQL } = await import("./data");
  const rows = await all<{ id: string; headline: string | null }>(
    env.DB,
    `SELECT id, headline FROM clip_moments
     WHERE day = ? AND status = 'cut' AND public = 1 AND COALESCE(kind, 'clip') IN ('clip', 'exchange')
       AND COALESCE(post_score, 0) >= ? AND ${HOUSE_SQL}
       AND NOT EXISTS (SELECT 1 FROM clip_spend WHERE what = '${PAIR_SPEND}:' || clip_moments.id)
     ORDER BY post_score DESC, score DESC LIMIT 6`,
    [today, PAIR_AUTO_MIN_SCORE],
  ).catch(() => []);
  const lines: string[] = [];
  for (const r of rows) {
    if (left <= 0) break;
    const res = await makeThenNow(env, r.id, f).catch((e: Error) => ({
      ok: false,
      line: e.message,
    }));
    lines.push(`Said then, said now (${r.headline ?? r.id}): ${res.line}`);
    // Only a call to Claude counts as a try; a clip with nobody named costs nothing.
    if (/cents|^Chose/.test(res.line)) left--;
    if (res.ok) break;
  }
  return lines;
}
