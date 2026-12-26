// The record's own data, as a researcher reads it (2026-12-26, the first of
// the ideas in docs/admin-plan.md): federal grants and contributions, Question
// Period, and what was said in the recordings. Until now the research team
// had the web and the site's documents, and only Admin's chat could search
// these.
//
// Each look-up makes a page like any other the team reads: text, kept with
// the report, at an address a reader can open. So nothing new had to be
// trusted. A note taken from one is checked word for word against it, a
// figure in the report is looked for in it, and the Sources list links to it.
// Sums are added up here, in code; a model never adds.

import type Anthropic from "@anthropic-ai/sdk";
import type { AddOnId } from "../addons/list";
import { on } from "../addons/state";
import { type HansardHit, hansardLink, hansardQuery } from "../clips/hansard";
import { type FootageHit, ftsQuery, onceEach } from "../clips/library";
import { SAID_SOURCES, momentHref, saidSourceName } from "../clips/said";
import type { Env } from "../env";
import { all, one } from "../lib/d1";
import { namesSomething } from "../records/open";
import { placeOf } from "../records/shape";
import {
  type Ask,
  type Org,
  type Row,
  type Sums,
  loaded,
  orgs,
  record,
  search,
  sourceUrl,
  sums,
} from "../records/store";
import { type PaidAsk, SITE_PAID, asksOf, paidHref } from "../site/pages/paid";
import { KINDS, RECIPIENT_TYPES, exact, money, quarterOf } from "../site/pages/records";
import { longDate } from "../site/theme";
import type { ResearchSource } from "./research";

const str = { type: "string" } as const;
const words = {
  ...str,
  description:
    'Words that must all appear; words in "quotation marks" must stand together. Few and plain.',
};
const from = { ...str, description: "YYYY-MM-DD, this day or later" };
const to = { ...str, description: "YYYY-MM-DD, this day or earlier" };

const OF: Record<string, AddOnId> = {
  federal_payments: "payments",
  federal_agreement: "payments",
  question_period: "hansard",
  recordings: "recordings",
};
export const OWN_TOOL_NAMES = Object.keys(OF);
export const isOwnTool = (name: string): boolean => name in OF;

const TOOLS: Anthropic.Beta.BetaToolUnion[] = [
  {
    name: "federal_payments",
    description:
      "Federal grants and contributions in Canada, from the government's own file: how many agreements match, what they add up to, the totals by year, recipient, department and program (added up by code), and the largest agreements. Give at least one of recipients, words, department or min.",
    input_schema: {
      type: "object",
      properties: {
        recipients: {
          type: "array",
          items: str,
          description:
            "Who the money went to: any of these names. The file uses legal names (Stellantis is FCA Canada), so give every name you know.",
        },
        words: {
          ...words,
          description: `${words.description} Looked for in the recipient, title, program and description. Use instead of recipients for a subject.`,
        },
        department: { ...str, description: "A department's name or its code in the file" },
        from,
        to,
        min: { type: "number", description: "Dollars, at least" },
      },
    },
  },
  {
    name: "federal_agreement",
    description:
      "One federal agreement in full, by the department_code and ref federal_payments gave: what it is for, its dates, expected results, and what it was worth each time it was changed.",
    input_schema: {
      type: "object",
      properties: { department_code: str, ref: str },
      required: ["department_code", "ref"],
    },
  },
  {
    name: "question_period",
    description:
      "What was said in Question Period in the House of Commons since 2016, from Hansard. Returns the exchanges that match, each with what was said just before and after.",
    input_schema: {
      type: "object",
      properties: {
        words,
        speaker: { ...str, description: "A member's name" },
        from,
        to,
        newest: { type: "boolean", description: "Newest first; otherwise best match first" },
      },
      required: ["words"],
    },
  },
  {
    name: "recordings",
    description:
      "What was said in recordings of the House, its committees, the Senate, the Prime Minister, the Bank of Canada, and US, UN and European bodies, from their captions, each with what was said around it. For what was said outside Question Period.",
    input_schema: {
      type: "object",
      properties: { words, speaker: str, from, to },
      required: ["words"],
    },
  },
];

/** The tools for what is switched on (Add-ons). */
export const ownTools = (): Anthropic.Beta.BetaToolUnion[] =>
  TOOLS.filter((t) => on(OF[(t as { name: string }).name] as AddOnId));

/** What a research conversation is told about them. */
export const ownHow = (): string =>
  ownTools().length
    ? `

THE RECORD'S OWN DATA
Beside documents, Canopticon holds data most researchers do not have: federal_payments and federal_agreement (every federal grant and contribution in the government's file), question_period (Hansard since 2016) and recordings (captions of public proceedings). Use them whenever the question touches federal money, a federal program or organization, or what a minister or member said, and before the web for those. A question about anything else does not need them.
- Each look-up is kept as a page with its own address. Note from it with note_evidence and cite it like any page.
- A total is what federal_payments gives, in its own figures. Never add or subtract amounts yourself; narrow the search instead, so the code adds what you need.
- An amount is what was agreed, which can be more than was paid: write "agreed", never "paid", "spent" or "received". The file has grants and contributions only, so no contracts, loans outside those programs, tax credits or provincial money. Say so where a reader could take the total for everything.
- A year in federal_payments is the start date in the file, which can be years before the agreement was made. Say "starting in 2018", never "agreed in 2018", and give the quarter it was filed for.
- Nothing found means nothing under those words. Try the legal name or another wording before saying there was none.
- Look at both sides: what was asked and what was answered, and members of every party in the same neutral words.`
    : "";

/** For a researcher and a reviewer, in short. */
export const OWN_BRIEF =
  '- If your section touches federal money in Canada, a federal program, or what a minister or member said, look first in the record\'s own data: federal_payments, federal_agreement, question_period, recordings. Each answer is a page with an address: note from it with note_evidence like any other. Never add amounts yourself; ask for the total you need. An amount is what was agreed, so never write "paid". These count toward your sources but do not replace the web: find what independent sources say too.';

/** Looks a researcher may make in the record's own data, for one section. */
export const OWN_LOOKS = 6;
/** And everyone together, in one message. */
export const OWN_LIMIT = 60;

export interface OwnAnswer {
  text: string;
  pages: ResearchSource[];
  error?: boolean;
}
const bad = (text: string): OwnAnswer => ({ text, pages: [], error: true });
const page = (url: string, title: string, text: string): ResearchSource => ({
  url,
  title,
  retrievedAt: new Date().toISOString(),
  kind: "record",
  text,
});
const n = (x: number) => x.toLocaleString("en-CA");
const many = (x: number, a: string, b = `${a}s`) => `${n(x)} ${x === 1 ? a : b}`;
/** "$1,234,567,890 ($1.23 billion)". */
const dollars = (v: number | null) =>
  v === null
    ? "no amount given"
    : Math.abs(v) >= 1e6
      ? `${exact(v)} (${money(v)})`
      : exact(v) || "$0";
const iso = (x: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(x ?? "")) ? String(x) : undefined);
const text = (x: unknown, max = 160) =>
  String(x ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

// ---- payments -----------------------------------------------------------------

/** The department a name or a code means, or the likely ones to choose from. */
export function departmentOf(list: Org[], asked: string): Org | Org[] {
  const flat = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const q = flat(asked);
  const exactly = list.find((o) => flat(o.org) === q || flat(o.title) === q);
  if (exactly) return exactly;
  const ws = q.split(" ").filter((w) => w.length > 2 && w !== "and" && w !== "the");
  const near = list.filter((o) => ws.length && ws.every((w) => flat(o.title).includes(w)));
  return near.length === 1 && near[0] ? near[0] : near.sort((a, b) => b.total - a.total);
}

const share = (v: number, total: number) =>
  total > 0 ? ` (${((v / total) * 100).toFixed(1)}% of the total)` : "";
const parts = (heading: string, list: Sums["year"], total: number, none: string) =>
  list.length
    ? `${heading}\n${list
        .map(
          (r) =>
            `- ${r.k || none}: ${many(r.n, "agreement")}, ${dollars(r.total)}${share(r.total, total)}`,
        )
        .join("\n")}`
    : "";

/** "filed for the second quarter of 2022–23". */
const filed = (ref: string) => quarterOf(ref).replace(/^F/, "f");
const agreementLine = (r: Row, i: number) =>
  `${i + 1}. ${dollars(r.value)} agreed with ${r.recipient || "a recipient not named"}, by ${r.org_title}${
    r.title || r.program ? `, for ${text(r.title || r.program, 200)}` : ""
  }${r.start ? `, from ${r.start}` : ""}${r.end ? ` to ${r.end}` : ""}${filed(r.ref) ? `, ${filed(r.ref)}` : ""}${r.amendments ? `, changed ${r.amendments === 1 ? "once" : `${r.amendments} times`}` : ""}. [department_code: ${r.org}; ref: ${r.ref}]`;

export const WHAT_AMOUNTS_ARE =
  "A start date is the one the file gives, and can be years before the agreement was made public: the quarter it was filed for is the better guide to when it was made. Each amount is what was agreed, which can be more than was paid. An agreement that was changed is counted once, at its latest amount; five departments, Indigenous Services the largest, file only the change, so each of their changes is counted on its own. Contracts, loans outside these programs, tax credits and provincial money are not in the file.";

async function payments(env: Env, i: Record<string, unknown>): Promise<OwnAnswer> {
  const at = await loaded(env);
  if (!at) return bad("The payments file is not loaded just now.");
  const names = (Array.isArray(i.recipients) ? i.recipients : [])
    .map((x) => text(x, 80).replace(/[|"]/g, " ").trim())
    .filter(Boolean)
    .slice(0, 6);
  const q = names.length ? names.join(" | ") : text(i.words, 120);
  if (q.length > 120) return bad("Those names are too long together. Ask for fewer at a time.");
  if (names.length && text(i.words))
    return bad("Give recipients or words, one or the other: they are two different searches.");
  let org: Org | undefined;
  if (text(i.department)) {
    const d = departmentOf(await orgs(env, at.slot), text(i.department));
    if (Array.isArray(d))
      return bad(
        d.length
          ? `Several departments match. Use one of these codes: ${d
              .slice(0, 8)
              .map((o) => `${o.org} (${o.title})`)
              .join("; ")}.`
          : "No department by that name is in the file.",
      );
    org = d;
  }
  const min = Number(i.min) > 0 ? Number(i.min) : undefined;
  const ask: PaidAsk = {
    ...(q ? { q } : {}),
    ...(names.length ? { only: true } : {}),
    ...(org ? { org: org.org } : {}),
    ...(iso(i.from) ? { from: iso(i.from) as string } : {}),
    ...(iso(i.to) ? { to: iso(i.to) as string } : {}),
    ...(min ? { min } : {}),
  };
  if (!namesSomething(ask))
    return bad(
      "That would match most of the file. Give a name, a department, or an amount of a million dollars or more.",
    );
  const query: Ask = asksOf(ask);
  const [found, s] = await Promise.all([search(env, at, query), sums(env, at, query)]);
  const looked = [
    names.length
      ? `recipient named ${names.map((x) => `"${x}"`).join(" or ")}`
      : q
        ? `the words ${q}`
        : "",
    org ? `department ${org.title}` : "",
    ask.from ? `started on or after ${ask.from}` : "",
    ask.to ? `started on or before ${ask.to}` : "",
    min ? `${exact(min)} or more` : "",
  ]
    .filter(Boolean)
    .join("; ");
  if (!found.count)
    return {
      text: `Nothing in the payments file matches: ${looked}. It uses legal names, so try another name or fewer words before saying there was none.`,
      pages: [],
    };
  // Added up twice, two ways. If they ever differ, no total is given.
  const total = s.year.reduce((sum, r) => sum + r.total, 0);
  if (Math.abs(total - found.total) > 1 || s.year.reduce((k, r) => k + r.n, 0) !== found.count)
    return bad("The totals did not agree with each other, so none is given. Narrow the search.");
  const blank = s.blank
    ? ` ${many(s.blank, "agreement gives", "agreements give")} no amount and ${s.blank === 1 ? "adds" : "add"} nothing to it.`
    : "";
  const url = `${SITE_PAID}${paidHref({ ...ask, sums: true })}`;
  const title = `Federal grants and contributions: ${names.length ? names.join(" or ") : q || org?.title || "largest agreements"}${ask.from || ask.to ? `, ${ask.from ?? "earliest"} to ${ask.to ?? "latest"}` : ""}`;
  const body = [
    title,
    `The Government of Canada's own file of grants and contributions${at.loaded ? `, as it stood on ${longDate(at.loaded)}` : ""}. Looked for: ${looked}.`,
    `TOTAL\n${many(found.count, "agreement adds", "agreements add")} up to ${dollars(found.total)}. The total is the agreed amount of every agreement that matched, added together.${blank}`,
    parts("BY YEAR, the year the file gives as the start", s.year, found.total, "No start given"),
    parts(
      `BY RECIPIENT, as the file names them${s.recipient.length >= s.most ? `, the ${s.most} largest` : ""}`,
      s.recipient,
      found.total,
      "Not named",
    ),
    parts(
      `BY DEPARTMENT${s.department.length >= s.most ? `, the ${s.most} largest` : ""}`,
      s.department,
      found.total,
      "Not named",
    ),
    parts(
      `BY PROGRAM${s.program.length >= s.most ? `, the ${s.most} largest` : ""}`,
      s.program,
      found.total,
      "No program given",
    ),
    `THE LARGEST AGREEMENTS\n${found.rows.slice(0, 20).map(agreementLine).join("\n")}`,
    `WHAT THESE FIGURES ARE\n${WHAT_AMOUNTS_ARE}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return {
    text: `${url}\n\n${body}\n\nLook down BY RECIPIENT before you use the total: a name can match someone else. If it does, ask again with the exact names.`,
    pages: [page(url, title, body)],
  };
}

async function agreement(env: Env, i: Record<string, unknown>): Promise<OwnAnswer> {
  const at = await loaded(env);
  if (!at) return bad("The payments file is not loaded just now.");
  const r = await record(env, at, text(i.department_code, 40), text(i.ref, 80));
  if (!r)
    return bad("No agreement has that department_code and ref. Copy both from federal_payments.");
  const person = r.recipientType === "P";
  const url = sourceUrl(r.org, r.ref);
  const title = `Federal agreement ${r.ref}: ${money(r.value)} with ${r.recipient || "a recipient not named"}`;
  const fact = (k: string, v: string) => (v ? `${k}: ${v}` : "");
  const body = [
    title,
    [
      fact("Agreed", dollars(r.value)),
      fact("Recipient", r.recipient),
      fact("Also known as", r.recipientOp === r.recipient ? "" : r.recipientOp),
      fact("Recipient type", RECIPIENT_TYPES[r.recipientType] ?? ""),
      // Where a person lives is in the file and is left out here.
      fact("Where", person ? "" : placeOf(r)),
      fact("Department", r.orgTitle),
      fact("Program", r.program),
      fact("Title", r.title),
      fact("Kind", KINDS[r.kind] ?? ""),
      fact("Starts", r.start),
      fact("Ends", r.end),
      fact("In the government's file", quarterOf(r.ref)),
      fact("Reference number", r.ref),
    ]
      .filter(Boolean)
      .join("\n"),
    r.amendments
      ? `HOW IT CHANGED\n${[
          r.firstValue !== null ? `First agreed: ${dollars(r.firstValue)}` : "",
          `Changed ${many(r.amendments, "time")}${r.amended ? `, last on ${r.amended}` : ""}`,
          r.firstValue !== null && r.value !== null && r.value !== r.firstValue
            ? `Difference from first to latest: ${dollars(r.value - r.firstValue)}`
            : "",
        ]
          .filter(Boolean)
          .join("\n")}`
      : "",
    r.description ? `WHAT IT IS FOR, in the department's words\n${r.description}` : "",
    r.results ? `EXPECTED RESULTS, in the department's words\n${r.results}` : "",
    r.more ? `MORE FROM THE DEPARTMENT\n${r.more}` : "",
    `WHAT THESE FIGURES ARE\n${WHAT_AMOUNTS_ARE}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return {
    text: `${url}\n\n${body}${person ? "\n\nThis went to a person. Do not name them in the report unless they are a public figure." : ""}`,
    pages: [page(url, title, body)],
  };
}

// ---- what was said --------------------------------------------------------------

/** Exchanges or moments given for one search, and the lines either side. */
const GIVEN = 6;
const AROUND = 4;

interface Said extends HansardHit {
  id: number;
}

async function questionPeriod(env: Env, i: Record<string, unknown>): Promise<OwnAnswer> {
  const asked = text(i.words);
  const fts = hansardQuery(asked);
  if (!fts) return bad("Give the words to look for.");
  const name = (text(i.speaker, 60).match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");
  // The words in what was said or its subject: a member called Ford is not
  // the car maker.
  const match = `{text subject} : (${fts})${name ? ` AND name : "${name}"` : ""}`;
  const where = ["hansard MATCH ?"];
  const binds: unknown[] = [match];
  if (iso(i.from)) {
    where.push("day >= ?");
    binds.push(iso(i.from));
  }
  if (iso(i.to)) {
    where.push("day <= ?");
    binds.push(iso(i.to));
  }
  const cols =
    "rowid AS id, sitting, day, clock, name, detail, party, subject, lang, kind, person_id, item_id, text, '' AS snippet";
  const [rows, count] = await Promise.all([
    all<Said>(
      env.DB,
      `SELECT ${cols} FROM hansard WHERE ${where.join(" AND ")} ORDER BY ${i.newest === true ? "day DESC, clock DESC" : "rank"} LIMIT 30`,
      binds,
    ),
    one<{ n: number; first: string; last: string }>(
      env.DB,
      `SELECT COUNT(*) AS n, MIN(day) AS first, MAX(day) AS last FROM hansard WHERE ${where.join(" AND ")}`,
      binds,
    ),
  ]);
  if (!rows.length)
    return {
      text: "Nothing in Question Period matches those words. Try fewer, or another wording.",
      pages: [],
    };
  const shown = new Set<number>();
  const pages: ResearchSource[] = [];
  for (const h of rows) {
    if (pages.length >= GIVEN) break;
    if (shown.has(h.id)) continue;
    // A sitting's interventions were put in one after another, so the ones
    // beside it are beside it in the table.
    const beside = await all<Said>(
      env.DB,
      `SELECT ${cols} FROM hansard WHERE rowid BETWEEN ? AND ? ORDER BY rowid`,
      [h.id - AROUND, h.id + AROUND],
    );
    const turn = beside.filter((x) => x.sitting === h.sitting && x.subject === h.subject);
    for (const x of turn) shown.add(x.id);
    const title = `Question Period, ${longDate(h.day)}: ${h.subject || "Oral Questions"}`;
    pages.push(
      page(
        hansardLink(h),
        title,
        [
          title,
          "House of Commons Debates (Hansard), the official record.",
          ...turn.map(
            (x) =>
              `${[x.name, x.detail, x.party].filter(Boolean).join(", ")}${x.lang === "FR" ? " (spoken in French; Hansard's translation)" : ""}${x.clock ? `, ${x.clock}` : ""}:\n${x.text}`,
          ),
        ].join("\n\n"),
      ),
    );
  }
  return {
    text: `${many(count?.n ?? rows.length, "question or answer matches", "questions and answers match")}, from ${count?.first ?? ""} to ${count?.last ?? ""}${name ? ", by that speaker" : ""}. ${many(pages.length, "exchange")} given, ${i.newest === true ? "newest" : "best match"} first. The count is for you to judge by, not to cite.\n\n${pages.map((p) => `${p.url}\n${p.text}`).join("\n\n---\n\n")}`,
    pages,
  };
}

interface Moment extends FootageHit {
  id: number;
}

async function recordings(env: Env, i: Record<string, unknown>): Promise<OwnAnswer> {
  const fts = ftsQuery(text(i.words));
  if (!fts) return bad("Give the words to look for.");
  const name = (text(i.speaker, 60).match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");
  const match = `{text} : (${fts})${name ? ` AND speaker : "${name}"` : ""}`;
  // Only what the public can search here too: CPAC's and the news outlets'
  // recordings stay out (clips/said.ts).
  const where = [
    "footage MATCH ?",
    `s.source IN (${SAID_SOURCES.map(() => "?").join(",")})`,
    "s.page_url IS NOT NULL",
  ];
  const binds: unknown[] = [match, ...SAID_SOURCES];
  if (iso(i.from)) {
    where.push("s.day >= ?");
    binds.push(iso(i.from));
  }
  if (iso(i.to)) {
    where.push("s.day <= ?");
    binds.push(iso(i.to));
  }
  const cols =
    "f.rowid AS id, f.text, f.speaker, f.party, f.source_id, f.t, f.t_end, f.turn_t0, f.turn_t1, s.title, s.day, s.source, s.page_url";
  const rows = onceEach(
    await all<Moment>(
      env.DB,
      `SELECT ${cols} FROM footage f JOIN clip_sources s ON s.id = f.source_id WHERE ${where.join(" AND ")} ORDER BY rank LIMIT 40`,
      binds,
    ),
  ) as Moment[];
  if (!rows.length)
    return {
      text: "Nothing in the recordings matches those words. Try fewer, or another wording.",
      pages: [],
    };
  const shown = new Set<number>();
  const pages: ResearchSource[] = [];
  for (const h of rows) {
    if (pages.length >= GIVEN) break;
    if (shown.has(h.id)) continue;
    const beside = (
      await all<Moment>(
        env.DB,
        `SELECT ${cols} FROM footage f JOIN clip_sources s ON s.id = f.source_id WHERE f.rowid BETWEEN ? AND ? ORDER BY f.rowid`,
        [h.id - 8, h.id + 8],
      )
    ).filter((x) => x.source_id === h.source_id);
    for (const x of beside) shown.add(x.id);
    const said: string[] = [];
    let who = "";
    for (const x of beside) {
      if (!said.length || x.speaker !== who) said.push(`${x.speaker || "Speaker not named"}:`);
      who = x.speaker;
      said[said.length - 1] += ` ${x.text}`;
    }
    const at = `${Math.floor(h.t / 3600)}:${String(Math.floor((h.t % 3600) / 60)).padStart(2, "0")}:${String(Math.floor(h.t % 60)).padStart(2, "0")}`;
    const title = `${h.title}, ${longDate(h.day)} (${saidSourceName(h.source)}, recording)`;
    pages.push(
      page(
        momentHref(h.source, h.page_url, h.t) ?? "",
        title,
        [
          title,
          `From the recording's captions, about ${at} in. Captions can mishear a name or a number.`,
          ...said,
        ].join("\n\n"),
      ),
    );
  }
  return {
    text: `${many(pages.length, "moment")} given, best match first.\n\n${pages.map((p) => `${p.url}\n${p.text}`).join("\n\n---\n\n")}`,
    pages,
  };
}

/** One look in the record's own data. The caller keeps the pages. */
export async function lookUp(env: Env, name: string, input: unknown): Promise<OwnAnswer> {
  const id = OF[name];
  if (!id) return bad(`No tool called ${name}.`);
  if (!on(id)) return bad("That part of the record is switched off.");
  const i = (input ?? {}) as Record<string, unknown>;
  try {
    if (name === "federal_payments") return await payments(env, i);
    if (name === "federal_agreement") return await agreement(env, i);
    if (name === "question_period") return await questionPeriod(env, i);
    return await recordings(env, i);
  } catch (e) {
    return bad(`That could not be looked up just now: ${(e as Error).message.slice(0, 160)}`);
  }
}

/** What the page says while it looks. */
export function ownLabel(name: string, input: unknown): string {
  const i = (input ?? {}) as Record<string, unknown>;
  const what = Array.isArray(i.recipients) && i.recipients.length ? i.recipients.join(", ") : "";
  if (name === "federal_payments")
    return `Looked up federal payments: ${what || text(i.words, 90) || text(i.department, 90) || "the largest"}`;
  if (name === "federal_agreement") return `Read a federal agreement: ${text(i.ref, 60)}`;
  return `Searched ${name === "question_period" ? "Question Period" : "the recordings"}: ${text(i.words, 90)}`;
}
