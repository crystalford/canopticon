// What Canopticon already knows (2026-12-26, idea 2 of docs/admin-plan.md):
// every passage the research has noted, from every report, found again by its
// words. Each was checked word for word against its page when it was noted, and
// that page is still kept, so a new report can cite it after one more check
// (notes.ts), without reading the web again.
//
// Nothing is copied here. A fact is a note; this finds notes across reports,
// and keeps what is known about how one stands to another: a newer figure
// that replaced it, or a source that disagrees with it. Code decides when two
// may clash; the researcher says whether they do; both are always kept and
// shown, and the author can take any fact out.

import type Anthropic from "@anthropic-ai/sdk";
import type { Env } from "../env";
import { all, one, run } from "../lib/d1";

export interface FactLink {
  how: "replaced" | "disagrees";
  why: string;
  /** Whether the other one is the newer. */
  newer: boolean;
  id: string;
  claim: string;
  url: string;
  on: string;
}

export interface Fact {
  id: string;
  claim: string;
  quote: string;
  url: string;
  title: string;
  /** The day it was noted, YYYY-MM-DD. */
  on: string;
  draftId: string;
  /** The report it was noted for, "" when that has no title. */
  report: string;
  links: FactLink[];
}

export interface FactStore {
  /** Every word must appear, as in Admin's search. */
  search(q: string, limit?: number): Promise<Fact[]>;
  /** What bears on a question or a heading, best first: most of its words. */
  about(text: string, o?: { not?: string[]; limit?: number }): Promise<Fact[]>;
  /** An earlier fact on the same thing with other figures, or null. */
  clash(note: { claim: string; quote: string; url: string }, not: string[]): Promise<Fact | null>;
  /** Marks an older fact beside a note of this draft. A reason, or null. */
  settle(
    draftId: string,
    n: number,
    factId: string,
    how: FactLink["how"],
    why: string,
  ): Promise<string | null>;
  drop(id: string, back?: boolean): Promise<boolean>;
  count(): Promise<{ facts: number; reports: number }>;
  /** For one report: how many of its notes an earlier report had already
   *  made, and where it differs from earlier ones. */
  forReport(draftId: string, not: string[]): Promise<{ known: number; differs: Differs[] }>;
}
export interface Differs {
  how: FactLink["how"];
  why: string;
  now: string;
  was: string;
}

// ---- words and figures ----------------------------------------------------------

const PLAIN = new Set(
  "about above after again against also among been before being between both canada canadian canadas could does doing during each even every federal find found from government have having here into itself just keep like long made make many more most much need only other ottawa over people percent report research same section short should since some such than that their them then there these they this those through time under until very want were what when where which while with within without would write year years your million billion thousand dollars said says shows according including number total different evidence effect effects study studies data".split(
    " ",
  ),
);

/** The words that say what a text is about, each cut to its stem's start so
 *  "rents" and "rental" meet. */
export function subjectWords(text: string): string[] {
  return [...subjectTerms(text).keys()];
}
/** Each stem with the first whole word it came from. */
function subjectTerms(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const w of text
    .toLowerCase()
    .normalize("NFKD")
    .match(/[a-z][a-z'’-]*[a-z]|\d{3,}/g) ?? []) {
    const clean = w.replace(/['’]s?$/, "");
    if (clean.length < 4 || PLAIN.has(clean) || /^(?:19|20)\d\d$/.test(clean)) continue;
    const stem = clean.replace(/(?<=\w{3}[^s])s$/, "").slice(0, 6);
    if (!out.has(stem)) out.set(stem, clean);
  }
  return out;
}

/** The figures in a text: amounts, shares and counts, never years or a small
 *  whole number, which is as often a list's. */
export function figuresIn(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/(?<![\w.])\d[\d,]*(?:\.\d+)?/g)) {
    const raw = m[0].replace(/,(?=\d{3})/g, "").replace(/,$/, "");
    const after = text.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 12);
    if (/^(?:19|20)\d\d$/.test(raw) && !/^\s*(?:%|per ?cent|million|billion)/i.test(after))
      continue;
    if (
      Number(raw) < 13 &&
      !raw.includes(".") &&
      !/^\s*(?:%|per ?cent|million|billion)/i.test(after)
    )
      continue;
    out.add(String(Number(raw)));
  }
  return [...out];
}

const shared = (a: string[], b: string[]) => a.filter((x) => b.includes(x)).length;

/** Whether two notes look like the same fact with different figures. Close on
 *  purpose: a researcher is asked about each, so a loose match costs a step. */
export function mayClash(
  a: { claim: string; quote: string },
  b: { claim: string; quote: string },
): boolean {
  const fa = figuresIn(`${a.claim} ${a.quote}`);
  const fb = figuresIn(`${b.claim} ${b.quote}`);
  if (!fa.length || !fb.length || shared(fa, fb)) return false;
  const wa = subjectWords(a.claim);
  const wb = subjectWords(b.claim);
  const least = Math.min(wa.length, wb.length);
  return least >= 3 && shared(wa, wb) >= Math.max(3, Math.ceil(least * 0.6));
}

// ---- the store --------------------------------------------------------------------

interface Hit {
  id: string;
  claim: string;
  quote: string;
  url: string;
  created_at: string;
  draft_id: string;
  title: string | null;
  meta: string | null;
}

const flat = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/** A quoted full-text query: every word, or any. */
const query = (words: string[], join: " " | " OR ") => words.map((w) => `"${w}"`).join(join);

export function d1Facts(env: Env, userId: string): FactStore {
  const hits = (match: string, limit: number) =>
    all<Hit>(
      env.DB,
      `SELECT n.id, n.claim, n.quote, n.url, n.created_at, n.draft_id, d.meta,
              (SELECT s.title FROM research_sources s WHERE s.user_id = n.user_id AND s.url = n.url LIMIT 1) AS title
         FROM (SELECT note_id, rank AS r FROM research_facts WHERE research_facts MATCH ? AND user_id = ? ORDER BY rank LIMIT ?) f
         JOIN research_notes n ON n.id = f.note_id
         LEFT JOIN drafts d ON d.id = n.draft_id
        WHERE NOT EXISTS (SELECT 1 FROM research_notes x WHERE x.user_id = n.user_id AND x.url = n.url AND x.quote = n.quote AND x.dropped_at IS NOT NULL)
        ORDER BY f.r`,
      [match, userId, limit],
    );
  /** One fact for a passage noted in several reports, the newest, with what is
   *  known about any of them. */
  const facts = async (rows: Hit[], limit: number): Promise<Fact[]> => {
    const by = new Map<string, Hit[]>();
    for (const r of rows) {
      const k = `${r.url}|${flat(r.quote)}`;
      by.set(k, [...(by.get(k) ?? []), r]);
    }
    const groups = [...by.values()].slice(0, limit);
    const ids = groups.flat().map((r) => r.id);
    const links: Array<{
      old_id: string;
      new_id: string;
      how: string;
      why: string;
      oc: string;
      ou: string;
      od: string;
      nc: string;
      nu: string;
      nd: string;
    }> = [];
    for (let i = 0; i < ids.length; i += 40) {
      const group = ids.slice(i, i + 40);
      const marks = group.map(() => "?").join(",");
      links.push(
        ...(await all<(typeof links)[number]>(
          env.DB,
          `SELECT l.old_id, l.new_id, l.how, l.why, o.claim AS oc, o.url AS ou, o.created_at AS od, w.claim AS nc, w.url AS nu, w.created_at AS nd
             FROM research_fact_links l JOIN research_notes o ON o.id = l.old_id JOIN research_notes w ON w.id = l.new_id
            WHERE l.user_id = ? AND (l.old_id IN (${marks}) OR l.new_id IN (${marks})) AND o.dropped_at IS NULL AND w.dropped_at IS NULL`,
          [userId, ...group, ...group],
        ).catch(() => [])),
      );
    }
    return groups.map((g) => {
      const r = g.reduce((a, b) => (b.created_at > a.created_at ? b : a));
      const mine = new Set(g.map((x) => x.id));
      let report = "";
      try {
        report = String((JSON.parse(r.meta ?? "{}") as { title?: string }).title ?? "");
      } catch {
        report = "";
      }
      return {
        id: r.id,
        claim: r.claim,
        quote: r.quote,
        url: r.url,
        title: r.title ?? r.url,
        on: r.created_at.slice(0, 10),
        draftId: r.draft_id,
        report,
        links: links
          .filter((l) => mine.has(l.old_id) || mine.has(l.new_id))
          .map((l) => {
            const old = mine.has(l.old_id);
            return {
              how: l.how === "replaced" ? ("replaced" as const) : ("disagrees" as const),
              why: l.why,
              newer: old,
              id: old ? l.new_id : l.old_id,
              claim: old ? l.nc : l.oc,
              url: old ? l.nu : l.ou,
              on: (old ? l.nd : l.od).slice(0, 10),
            };
          }),
      };
    });
  };

  const about: FactStore["about"] = async (text, o = {}) => {
    const terms = [...subjectTerms(text)].slice(0, 24);
    const words = terms.map(([stem]) => stem);
    if (words.length < 2) return [];
    // Whole words, which the table stems its own way.
    const any = terms.flatMap(([, w]) => w.match(/[a-z0-9]+/g) ?? []);
    const rows = await hits(query(any, " OR "), 120);
    const need = words.length >= 5 ? 3 : 2;
    const scored = rows
      .filter((r) => !(o.not ?? []).includes(r.draft_id))
      .map((r) => ({ r, k: shared(words, subjectWords(`${r.claim} ${r.quote}`)) }))
      .filter((x) => x.k >= need)
      .sort((a, b) => b.k - a.k)
      .map((x) => x.r);
    return facts(scored, o.limit ?? 8);
  };

  return {
    async search(q, limit = 40) {
      const parts: string[] = [];
      for (const m of q.matchAll(/"([^"]+)"|([\p{L}\p{N}][\p{L}\p{N}'’-]*)/gu)) {
        const words = (m[1] ?? m[2] ?? "").match(/[\p{L}\p{N}]+/gu) ?? [];
        if (words.length) parts.push(words.join(" "));
      }
      return parts.length ? facts(await hits(query(parts.slice(0, 8), " "), limit * 2), limit) : [];
    },
    about,
    async clash(note, not) {
      if (!figuresIn(`${note.claim} ${note.quote}`).length) return null;
      const near = await about(note.claim, { not, limit: 12 });
      return (
        near.find(
          (f) =>
            // Already settled the other way, or replaced: the newer is asked.
            !f.links.some((l) => l.how === "replaced" && l.newer) &&
            !(f.url === note.url && flat(f.quote) === flat(note.quote)) &&
            mayClash(note, f),
        ) ?? null
      );
    },
    async settle(draftId, n, factId, how, why) {
      const [mine, old] = await Promise.all([
        one<{ id: string }>(
          env.DB,
          "SELECT id FROM research_notes WHERE draft_id = ? AND user_id = ? AND n = ? LIMIT 1",
          [draftId, userId, n],
        ),
        one<{ draft_id: string }>(
          env.DB,
          "SELECT draft_id FROM research_notes WHERE id = ? AND user_id = ? LIMIT 1",
          [factId, userId],
        ),
      ]);
      if (!mine) return `There is no note #${n} in this report.`;
      if (!old) return "There is no earlier fact with that id. Copy it exactly.";
      if (old.draft_id === draftId) return "That is one of this report's own notes.";
      await run(
        env.DB,
        `INSERT INTO research_fact_links (id, user_id, old_id, new_id, how, why, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(old_id, new_id) DO UPDATE SET how = excluded.how, why = excluded.why`,
        [
          crypto.randomUUID().replace(/-/g, "").slice(0, 16),
          userId,
          factId,
          mine.id,
          how,
          why.slice(0, 400),
          new Date().toISOString(),
        ],
      );
      return null;
    },
    async drop(id, back = false) {
      const r = await one<{ url: string; quote: string }>(
        env.DB,
        "SELECT url, quote FROM research_notes WHERE id = ? AND user_id = ?",
        [id, userId],
      );
      if (!r) return false;
      // Every report's copy of the same passage goes, or comes back, together.
      await run(
        env.DB,
        "UPDATE research_notes SET dropped_at = ? WHERE user_id = ? AND url = ? AND quote = ?",
        [back ? null : new Date().toISOString(), userId, r.url, r.quote],
      );
      return true;
    },
    async count() {
      const r = await one<{ facts: number; reports: number }>(
        env.DB,
        "SELECT COUNT(*) AS facts, (SELECT COUNT(DISTINCT draft_id) FROM research_notes WHERE user_id = ?) AS reports FROM (SELECT 1 FROM research_notes WHERE user_id = ? GROUP BY url, quote HAVING MAX(dropped_at) IS NULL)",
        [userId, userId],
      ).catch(() => null);
      return { facts: r?.facts ?? 0, reports: r?.reports ?? 0 };
    },
    async forReport(draftId, not) {
      const skip = [draftId, ...not];
      const [k, d] = await Promise.all([
        one<{ n: number }>(
          env.DB,
          `SELECT COUNT(*) AS n FROM research_notes n WHERE n.draft_id = ? AND n.user_id = ?
              AND EXISTS (SELECT 1 FROM research_notes x WHERE x.user_id = n.user_id AND x.url = n.url AND x.quote = n.quote AND x.created_at <= n.created_at AND x.draft_id NOT IN (${skip.map(() => "?").join(",")}))`,
          [draftId, userId, ...skip],
        ).catch(() => null),
        all<{ how: string; why: string; now: string; was: string }>(
          env.DB,
          `SELECT l.how, l.why, w.claim AS now, o.claim AS was FROM research_fact_links l
             JOIN research_notes w ON w.id = l.new_id JOIN research_notes o ON o.id = l.old_id
            WHERE w.draft_id = ? AND l.user_id = ? ORDER BY l.created_at`,
          [draftId, userId],
        ).catch(() => []),
      ]);
      return {
        known: k?.n ?? 0,
        differs: d.map((x) => ({ ...x, how: x.how === "replaced" ? "replaced" : "disagrees" })),
      };
    },
  };
}

// ---- for the researchers ------------------------------------------------------------

export const KNOWN_FACTS_TOOL: Anthropic.Beta.BetaToolUnion = {
  name: "known_facts",
  description:
    "What earlier reports here already found: passages checked word for word against their pages, with the address, the day each was noted, and whether a newer figure replaced it or a source disagrees. Look here before the web. To use one, note it with note_evidence using its exact words and address; its page need not be read again.",
  input_schema: {
    type: "object",
    properties: {
      about: { type: "string", description: "The question or subject, in a few words" },
    },
    required: ["about"],
  },
};
export const SETTLE_FACT_TOOL: Anthropic.Beta.BetaToolUnion = {
  name: "settle_fact",
  description:
    'Say how a note you made stands to an earlier fact on the same thing: "replaced" when yours is newer or corrects it, "disagrees" when two sources differ about the same thing and neither settles it. Both are kept. If they measure different things, do not call this.',
  input_schema: {
    type: "object",
    properties: {
      fact: { type: "string", description: "The earlier fact's id" },
      note: { type: "number", description: "Your note's number" },
      how: { type: "string", enum: ["replaced", "disagrees"] },
      why: { type: "string", description: "One plain sentence: what differs, and why" },
    },
    required: ["fact", "note", "how", "why"],
  },
};
export const FACT_TOOLS = [KNOWN_FACTS_TOOL, SETTLE_FACT_TOOL];
export const FACT_TOOL_NAMES = ["known_facts", "settle_fact"];

export const FACTS_HOW = `

WHAT IS ALREADY KNOWN
known_facts holds every passage earlier reports here checked against its page. Look there first, and build on it: a report should add to what is known, not find it again.
- A known fact is still a source's claim on a day. Where it can have changed (a price, a count, a rule, who holds an office), look for a newer figure before you use it.
- Known facts are one report's sources, chosen for its question. Look for what they leave out, above all evidence against them.
- When a note of yours differs from an earlier fact on the same thing, you are told. Settle it with settle_fact, and say in the report what changed or who disagrees, with both sources.`;

/** Ended as a sentence, for one put beside another. */
export const ended = (s: string): string =>
  /[.!?…]["”')]*$/.test(s.trim()) ? s.trim() : `${s.trim()}.`;

const day = (iso: string) => iso || "an unknown day";

/** Facts as a researcher reads them. */
export function describeFacts(list: Fact[]): string {
  return list
    .map((f) => {
      const newer = f.links.find((l) => l.how === "replaced" && l.newer);
      const against = f.links.filter((l) => l.how === "disagrees");
      return `- ${f.claim}\n  "${f.quote}"\n  ${f.title}, ${f.url}\n  noted ${day(f.on)}${newer ? `. A NEWER FIGURE REPLACED IT on ${day(newer.on)}: ${newer.claim} (${newer.url}). Use that one` : ""}${against.length ? `. DISPUTED: ${against.map((l) => `${l.claim} (${l.url}). ${l.why}`).join(" ")}` : ""}`;
    })
    .join("\n");
}

/** What is known on a section, for its researcher's first message. */
export const knownBrief = (list: Fact[]): string =>
  list.length
    ? `\n\nALREADY KNOWN on this, from earlier reports, each checked against its page. Note the ones you will use with note_evidence (exact words and address; no need to read the page again), then look for what they leave out: newer figures, independent sources, and evidence against them.\n${describeFacts(list)}`
    : "";

export const clashText = (f: Fact, n: number): string =>
  `\nAN EARLIER REPORT HAS A DIFFERENT FIGURE. On ${day(f.on)} it noted: ${f.claim} — "${f.quote}" (${f.title}, ${f.url}; fact ${f.id}). If yours is newer or corrects it, or the two sources disagree about the same thing, call settle_fact with fact ${f.id} and note ${n}. If they measure different things, go on.`;
