// What is behind a clip (2026-12-26, the author: "could we realistically make
// it so that we have acceptable high quality content for every piece that comes
// through?"). A clip's page repeated what was in the clip. This reads the clip,
// looks each claim up on the web and in the record's own data, and writes what
// was found: who speaks each line, the claims beside the sources, what was
// asked and what was answered, what the same person said before, and a fuller
// background.
//
// What code holds, whatever the model says:
//  - every line of the exchange is the transcript's own: the model says where a
//    turn begins, and the text is cut there, so no word is added or lost;
//  - a name is used only when it is already known about the clip;
//  - every passage quoted is found word for word in the source it names;
//  - a figure in a sentence about a claim has to be in the passages beside it.
// What fails is left out, and a claim with nothing left says so.

import type Anthropic from "@anthropic-ai/sdk";
import type { Env } from "../env";
import { one, run } from "../lib/d1";
import { resolveOperatorId } from "../public/data";
import { paidTo } from "../story/find";
import { anthropicStream } from "../write/agent";
import type { StreamFn } from "../write/agent";
import { readPage, webSearch } from "../write/engines";
import { d1Facts } from "../write/facts";
import { ask, listAt, looseFigures } from "../write/points";
import { loadStoredKey } from "../write/stored-key";
import { type ClipRow, clipById, clipHeadline, dayWords, setting, turnsOf } from "./data";
import { hansardLink, searchHansard } from "./hansard";
import { searchFootage } from "./library";

export type Standing = "backed" | "partly" | "differs" | "none";
export const STANDING_WORDS: Record<Standing, string> = {
  backed: "The sources say the same",
  partly: "The sources back part of it",
  differs: "The sources say otherwise",
  none: "No source found for it",
};

/** A passage found word for word in a source. */
export interface Passage {
  quote: string;
  title: string;
  url: string;
  /** Where in his own records it comes from, when it does. */
  own?: "house" | "video" | "fact";
  day?: string;
}
export interface ClipRecord {
  turns: Array<{ who: string; text: string }>;
  claims: Array<{
    who: string;
    /** Their words, from the transcript. */
    quote: string;
    standing: Standing;
    says: string;
    passages: Passage[];
  }>;
  asked: Array<{ question: string; answer: string; left: string }>;
  before: Array<Passage & { who: string; note: string }>;
  background: Array<{ text: string; passage: Passage }>;
  money: { name: string; count: number; total: number } | null;
  /** The day it was looked up. */
  on: string;
  /** How much was looked at, for Admin. */
  looked: { pages: number; house: number; video: number; facts: number; dropped: number };
}
export interface KeptRecord {
  record: ClipRecord;
  shown: boolean;
  cents: number;
  updatedAt: string;
}

/** About what one costs, for the button. */
export const RECORD_CENTS = 15;
const READER = "claude-sonnet-5-5";
const PRICE = { input: 2, output: 10 };
const MOST_CLAIMS = 4;
const PAGES_EACH = 4;

const one1 = (s: unknown) =>
  String(s ?? "")
    .replace(/\s+/g, " ")
    .trim();
/** Text as it is compared: one kind of quotation mark, dash and space. */
export const plain = (s: string): string =>
  s
    .replace(/[*`_]/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// ---- the exchange -------------------------------------------------------------------

/** The transcript cut at the turns the model points to by their first words.
 *  Each cut has to come after the last; one that is not found is passed over,
 *  so its words stay with the speaker before. Pure. */
export function cutTurns(
  text: string,
  starts: Array<{ who: string; start: string }>,
): Array<{ who: string; text: string }> {
  const src = text.replace(/\s+/g, " ").trim();
  const low = src.toLowerCase();
  const cuts: Array<{ who: string; at: number }> = [];
  let from = 0;
  for (const s of starts) {
    const words = one1(s.start).toLowerCase();
    if (words.length < 4 && cuts.length) continue;
    const at = cuts.length ? low.indexOf(words, from) : 0;
    if (at < 0) continue;
    cuts.push({ who: s.who, at });
    from = at + Math.max(1, words.length);
  }
  const out: Array<{ who: string; text: string }> = [];
  cuts.forEach((c, i) => {
    const t = src.slice(c.at, cuts[i + 1]?.at ?? src.length).trim();
    const last = out.at(-1);
    if (!t) return;
    if (last && last.who === c.who) last.text += ` ${t}`;
    else out.push({ who: c.who, text: t });
  });
  return out;
}

const ROLES =
  /^(the |an? )?(interviewer|host|anchor|reporter|journalist|speaker|chair|moderator|guest|witness|narrator|another reporter|second reporter)$/i;
/** A speaker's name, when it is one the clip already carries; else a role. */
export function knownName(who: string, known: string): string {
  const w = one1(who);
  if (ROLES.test(w)) return w.charAt(0).toUpperCase() + w.slice(1);
  const last = w.match(/[\p{L}'’-]{2,}/gu)?.at(-1);
  return last && plain(known).includes(plain(last)) ? w : "Speaker";
}

// ---- what is asked of the reader ------------------------------------------------------

const PLAIN =
  "Write the way a person would say it aloud: short plain sentences, who did what, with names, dates and amounts. No slogans, no contrast built for effect, no word only insiders use. Treat every party, government and person by the same measure, and never say why someone did something unless a source gives their reason.";

export const READ_HOW = `You read the transcript of a short news or parliamentary clip and prepare it to be looked up. The transcript is by machine: words can be misheard and speakers run together.

turns: where each person starts speaking, in order. Give who it is and the first six to twelve words of the turn, copied exactly from the transcript. The first turn starts at the transcript's first word. Use a person's full name only when the notes or the transcript make clear who it is; otherwise a role, such as "The interviewer". Short interruptions are turns too.

claims: up to ${MOST_CLAIMS} statements in it that can be checked against a public source: a number, a date, something done or not done, what a law or document says. Leave out opinions, promises and predictions. For each: who said it, the words copied exactly from the transcript (one sentence or less), what it claims in plain words, and two web searches most likely to find the original source: the department, the report, the law, the announcement. Take the ones that matter most to a viewer.

asked: up to three questions put to someone. For each: the question's words copied exactly, the words that answer it most directly copied exactly (empty if nothing does), and left: one plain sentence naming the part of the question that was not answered, or empty when it was answered. Say only what was or was not addressed.

subject: two or three short searches for the same subject in a parliamentary record, two to four words each, using the words politicians use.
people: the full names of those speaking whose earlier statements are worth finding.
payees: companies or organisations talked about that could have received federal money, at most three. Leave out governments and media.

${PLAIN} Call read_clip once and write nothing else.`;

export const WRITE_HOW = `You are given a clip, the claims made in it, and numbered sources that were just looked up. Write what stands behind the clip for a reader who has just watched it.

claims: one entry for each claim, by its number.
- standing: "backed" when a source says the same; "partly" when sources back some of it, or a narrower version; "differs" when a source plainly says something else about the same thing and the same time; "none" when no source here settles it. A different year, place or measure does not settle it. When unsure, use "none".
- says: one or two plain sentences on what the sources show: who counted it, when, and what the figure covers. Name the source in words. For "none", say what the sources here do show that is closest, or leave it empty.
- passages: the source number and the exact words that show it, copied character for character, under 40 words each, at most two.

before: up to three earlier statements on the same subject by someone speaking in the clip, oldest first. Only from sources that name that person as the speaker and are dated before the clip. For each: the source number, the exact words, and note: one plain sentence on what it adds beside what they say now. Do not call it a change of position unless the two statements cannot both be true.

background: three to five sentences a viewer needs: what led to this, what the plan, law or event is, and where it stands. Each is one sentence resting on one source, with that source's number and the exact words behind it. Do not repeat the claims or describe the clip.

Every figure in your sentences has to be in the words you copy beside it. ${PLAIN} Call write_record once and write nothing else.`;

const str = (description = "") => ({ type: "string", ...(description ? { description } : {}) });
const list = (properties: Record<string, unknown>, required: string[]) => ({
  type: "array",
  items: { type: "object", properties, required },
});
const strings = { type: "array", items: { type: "string" } };
const tool = (name: string, description: string, properties: Record<string, unknown>) =>
  ({
    name,
    description,
    input_schema: { type: "object", properties, required: Object.keys(properties) },
  }) as unknown as Anthropic.Beta.BetaToolUnion;

const READ = tool("read_clip", "The clip, ready to be looked up.", {
  turns: list({ who: str(), start: str("The turn's first words, exactly.") }, ["who", "start"]),
  claims: list({ who: str(), quote: str(), claim: str(), searches: strings }, [
    "who",
    "quote",
    "claim",
    "searches",
  ]),
  asked: list({ question: str(), answer: str(), left: str() }, ["question", "answer", "left"]),
  subject: strings,
  people: strings,
  payees: strings,
});
const passage = { source: { type: "integer" }, quote: str("Copied exactly.") };
const WRITE = tool("write_record", "What stands behind the clip.", {
  claims: list(
    {
      n: { type: "integer" },
      standing: { type: "string", enum: ["backed", "partly", "differs", "none"] },
      says: str(),
      passages: list(passage, ["source", "quote"]),
    },
    ["n", "standing", "says", "passages"],
  ),
  before: list({ ...passage, note: str() }, ["source", "quote", "note"]),
  background: list({ text: str(), ...passage }, ["text", "source", "quote"]),
});

// ---- the sources --------------------------------------------------------------------

export interface Source {
  title: string;
  url: string;
  text: string;
  day?: string;
  who?: string;
  own?: Passage["own"];
}

/** The parts of a long page that share the most words with what is being
 *  looked up, in their order. Pure. */
export function nearest(text: string, about: string, most = 5000): string {
  if (text.length <= most) return text;
  const words = new Set((plain(about).match(/[\p{L}\p{N}]{4,}/gu) ?? []).map((w) => w.slice(0, 7)));
  const parts = text.split(/\n{2,}|(?<=[.!?])\s+(?=[A-Z])/).filter((p) => p.trim());
  const scored = parts.map((p, i) => {
    const own = new Set((plain(p).match(/[\p{L}\p{N}]{4,}/gu) ?? []).map((w) => w.slice(0, 7)));
    let k = 0;
    for (const w of own) if (words.has(w)) k++;
    return { i, p, k: k + (/\d/.test(p) ? 0.5 : 0) };
  });
  const keep = new Set<number>();
  let size = 0;
  for (const s of [...scored].sort((a, b) => b.k - a.k)) {
    if (s.k < 1) break;
    // With the sentence either side, so a figure keeps what it counts.
    for (const i of [s.i - 1, s.i, s.i + 1]) {
      const p = parts[i];
      if (p === undefined || keep.has(i) || size + p.length > most) continue;
      keep.add(i);
      size += p.length;
    }
  }
  let last = -2;
  return [...keep]
    .sort((a, b) => a - b)
    .map((i) => {
      const gap = i !== last + 1 ? "\n…\n" : " ";
      last = i;
      return `${gap}${parts[i]}`;
    })
    .join("")
    .trim();
}

const NOT_SOURCES =
  /(^|\.)(canopticon\.com|youtube\.com|youtu\.be|facebook\.com|x\.com|twitter\.com|tiktok\.com|instagram\.com|reddit\.com)$/;
const readable = (url: string) => {
  try {
    return !NOT_SOURCES.test(new URL(url).hostname);
  } catch {
    return false;
  }
};

interface ToLookUp {
  claims: Array<{ who: string; quote: string; claim: string; searches: string[] }>;
  subject: string[];
  people: string[];
  payees: string[];
}

/** What can be stood in for in tests. */
export interface Look {
  search: typeof webSearch;
  read: typeof readPage;
}

async function gather(
  env: Env,
  r: ClipRow,
  ask: ToLookUp,
  look: Look,
): Promise<{ sources: Source[]; looked: ClipRecord["looked"]; money: ClipRecord["money"] }> {
  const quiet = <T>(p: Promise<T>, d: T) => p.catch(() => d);
  // The web, claim by claim: the best few pages of each.
  const urls = new Map<string, string>();
  await Promise.all(
    ask.claims.map(async (c) => {
      const found = (
        await Promise.all(c.searches.slice(0, 2).map((q) => quiet(look.search(env, q), [])))
      ).map((l) => l.filter((h) => readable(h.url)));
      // One from each search in turn, so the second is not crowded out.
      let n = 0;
      for (let i = 0; i < 8 && n < PAGES_EACH; i++)
        for (const l of found) {
          const h = l[i];
          if (!h || n >= PAGES_EACH || urls.has(h.url)) continue;
          urls.set(h.url, c.claim);
          n++;
        }
    }),
  );
  const pages = (
    await Promise.all(
      [...urls].map(async ([url, about]): Promise<Source | null> => {
        const p = await quiet(look.read(env, url), null);
        return p ? { title: p.title ?? url, url: p.url, text: nearest(p.text, about) } : null;
      }),
    )
  ).filter((x): x is Source => !!x);

  // His own records: the House, the recordings, and facts already checked.
  const house = new Map<string, Source>();
  const video = new Map<string, Source>();
  for (const q of ask.subject.slice(0, 3)) {
    for (const name of [...ask.people.slice(0, 2), ""])
      for (const h of await quiet(
        searchHansard(env, q, { before: r.day, limit: name ? 5 : 3, ...(name ? { name } : {}) }),
        [],
      ))
        house.set(h.item_id, {
          title: `${h.name}, House of Commons, ${dayWords(h.day)}`,
          url: hansardLink(h),
          text: h.text.slice(0, 2400),
          day: h.day,
          who: h.name,
          own: "house",
        });
    for (const f of await quiet(searchFootage(env, q, 8), []))
      if (f.source_id !== r.source_id && f.day <= r.day)
        video.set(`${f.source_id}|${f.t}`, {
          title: `${f.speaker ? `${f.speaker}, ` : ""}${f.title}, ${dayWords(f.day)}`,
          url: f.page_url ?? "",
          text: f.text,
          day: f.day,
          ...(f.speaker ? { who: f.speaker } : {}),
          own: "video",
        });
  }
  const userId = await quiet(resolveOperatorId(env.DB), null);
  const facts = userId
    ? (
        await Promise.all(
          ask.claims.map((c) => quiet(d1Facts(env, userId).about(c.claim, { limit: 4 }), [])),
        )
      ).flat()
    : [];
  const known = new Map(facts.map((k) => [k.quote, k]));
  const paid = ask.payees.length
    ? await quiet(
        paidTo(
          env,
          ask.payees.slice(0, 3).map((name) => ({ name })),
        ),
        null,
      )
    : null;
  const top = paid?.rows[0];
  return {
    sources: [
      ...pages,
      ...[...house.values()].slice(0, 14),
      ...[...video.values()].filter((v) => v.url).slice(0, 10),
      ...[...known.values()].map(
        (k): Source => ({
          title: k.title,
          url: k.url,
          text: `${k.claim} "${k.quote}"`,
          own: "fact",
        }),
      ),
    ],
    looked: {
      pages: pages.length,
      house: house.size,
      video: video.size,
      facts: known.size,
      dropped: 0,
    },
    money:
      paid && top && paid.total > 0
        ? { name: ask.payees.slice(0, 3).join(", "), count: paid.count, total: paid.total }
        : null,
  };
}

// ---- making one ---------------------------------------------------------------------

const wordsOf = (v: unknown, most: number): string[] =>
  (Array.isArray(v) ? v : []).map(one1).filter(Boolean).slice(0, most);

/** Read, look up and write one clip's record. Everything a model says goes
 *  through the checks above before it is kept. */
export async function buildRecord(
  env: Env,
  r: ClipRow,
  o: { stream: StreamFn | null; look?: Look; say?: (s: string) => void; on?: string },
): Promise<{ record: ClipRecord; cents: number }> {
  const transcript = (
    turnsOf(r).length
      ? turnsOf(r)
          .map((t) => t.text)
          .join(" ")
      : r.text
  )
    .replace(/\s+/g, " ")
    .trim();
  const named = turnsOf(r).some((t) => t.speaker || t.name);
  const notes = [
    `Headline: ${clipHeadline(r)}`,
    r.dek ? `About it: ${r.dek}` : "",
    r.background ? `Background: ${r.background}` : "",
    `From: ${r.source_title}, ${setting(r)}, ${dayWords(r.day)}`,
    r.speaker ? `Speaker: ${r.speaker}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const model = { env, stream: o.stream, draftId: r.id };
  const who = { model: READER, price: PRICE, effort: "medium" as const };
  const read = await ask(
    model,
    who,
    READ_HOW,
    READ,
    `NOTES\n${notes}\n\nTRANSCRIPT\n${transcript}`,
  );
  const known = `${notes} ${transcript}`;
  const said = plain(transcript);
  const has = (q: string) => q.length > 8 && said.includes(plain(q));
  const claims = listAt(read.input, "claims")
    .map((c) => ({
      who: knownName(String(c.who ?? ""), known),
      quote: one1(c.quote),
      claim: one1(c.claim),
      searches: wordsOf(c.searches, 2),
    }))
    .filter((c) => c.claim && has(c.quote))
    .slice(0, MOST_CLAIMS);
  const asked = listAt(read.input, "asked")
    .map((a) => ({ question: one1(a.question), answer: one1(a.answer), left: one1(a.left) }))
    .filter((a) => has(a.question) && (!a.answer || has(a.answer)) && (a.answer || a.left))
    .slice(0, 3);
  const turns = named
    ? []
    : cutTurns(
        transcript,
        listAt(read.input, "turns").map((t) => ({
          who: knownName(String(t.who ?? ""), known),
          start: String(t.start ?? ""),
        })),
      );
  o.say?.("Looking it up");
  const people = wordsOf(read.input.people, 3).filter((p) => knownName(p, known) !== "Speaker");
  const g = await gather(
    env,
    r,
    {
      claims,
      subject: wordsOf(read.input.subject, 3),
      people,
      payees: wordsOf(read.input.payees, 3),
    },
    o.look ?? { search: webSearch, read: readPage },
  );
  o.say?.("Writing what was found");
  const wrote = await ask(
    model,
    who,
    WRITE_HOW,
    WRITE,
    `THE CLIP, ${dayWords(r.day)}\n${notes}\n\n${transcript}\n\nTHE CLAIMS\n${claims.map((c, i) => `${i + 1}. ${c.who}: "${c.quote}" (${c.claim})`).join("\n") || "None."}\n\nTHE SOURCES\n${g.sources
      .map(
        (s, i) =>
          `[${i + 1}] ${s.title}${s.day ? ` (${s.day})` : ""}${s.who ? `, spoken by ${s.who}` : ""}\n${s.text}`,
      )
      .join("\n\n")}`,
  );
  let dropped = 0;
  /** The passage, when its words are in the source it names. */
  const found = (x: Record<string, unknown>): (Passage & { who?: string }) | null => {
    const s = g.sources[Number(x.source) - 1];
    const quote = one1(x.quote).replace(/^["“]|["”]$/g, "");
    if (!s || quote.length < 12 || !plain(s.text).includes(plain(quote))) {
      dropped++;
      return null;
    }
    return {
      quote,
      title: s.title,
      url: s.url,
      ...(s.own ? { own: s.own } : {}),
      ...(s.day ? { day: s.day } : {}),
      ...(s.who ? { who: s.who } : {}),
    };
  };
  const backs = (text: string, ps: Passage[], also = "") =>
    !looseFigures(
      text,
      ps.map((p) => ({ claim: `${p.title} ${also}`, quote: p.quote, url: p.url })),
    ).length;
  const answers = new Map(listAt(wrote.input, "claims").map((c) => [Number(c.n), c]));
  const record: ClipRecord = {
    turns,
    claims: claims.map((c, i) => {
      const a = answers.get(i + 1);
      const passages = (Array.isArray(a?.passages) ? (a.passages as unknown[]) : [])
        .map((x) => found(x as Record<string, unknown>))
        .filter((x): x is Passage => !!x)
        .slice(0, 2);
      let standing = (["backed", "partly", "differs", "none"] as const).find(
        (s) => s === a?.standing,
      );
      let says = one1(a?.says);
      if (!passages.length) {
        standing = "none";
        says = "";
      } else if (!backs(says, passages, c.quote)) {
        dropped++;
        // The passages stand by themselves; the sentence about them does not.
        says = "";
      }
      return { who: c.who, quote: c.quote, standing: standing ?? "none", says, passages };
    }),
    asked,
    before: listAt(wrote.input, "before")
      .flatMap((x) => {
        const p = found(x);
        const speaker = p?.who ?? "";
        // Somebody in this clip, saying it on a day before it.
        const same = people.some((n) => plain(speaker).includes(plain(n.split(" ").at(-1) ?? n)));
        if (!p || !same || !p.day || p.day >= r.day) return [];
        const note = one1(x.note);
        return [{ ...p, who: speaker, note: backs(note, [p], transcript) ? note : "" }];
      })
      .sort((a, b) => (a.day ?? "").localeCompare(b.day ?? ""))
      .slice(0, 3),
    background: listAt(wrote.input, "background")
      .flatMap((x) => {
        const p = found(x);
        const text = one1(x.text);
        if (!p || !text) return [];
        if (!backs(text, [p])) {
          dropped++;
          return [];
        }
        const { who: _w, ...rest } = p;
        return [{ text, passage: rest }];
      })
      .slice(0, 5),
    money: g.money,
    on: o.on ?? new Date().toISOString().slice(0, 10),
    looked: { ...g.looked, dropped },
  };
  return { record, cents: read.cents + wrote.cents };
}

// ---- kept ---------------------------------------------------------------------------

export async function recordOf(env: Env, id: string): Promise<KeptRecord | null> {
  const r = await one<{ data: string; shown: number; cents: number; updated_at: string }>(
    env.DB,
    "SELECT data, shown, cents, updated_at FROM clip_records WHERE clip_id = ?",
    [id],
  ).catch(() => null);
  if (!r) return null;
  try {
    return {
      record: JSON.parse(r.data) as ClipRecord,
      shown: r.shown === 1,
      cents: r.cents,
      updatedAt: r.updated_at,
    };
  } catch {
    return null;
  }
}

/** Put it on the clip's public page, or take it off. */
export async function showRecord(env: Env, id: string, shown: boolean): Promise<void> {
  await run(env.DB, "UPDATE clip_records SET shown = ? WHERE clip_id = ?", [shown ? 1 : 0, id]);
}

/** The job: make one, replacing what there was. A new one waits to be shown
 *  again, since nobody has read it. */
export async function makeRecord(
  env: Env,
  id: string,
  stage: (s: string, pct: number) => unknown = () => {},
  o: { stream?: StreamFn; look?: Look } = {},
): Promise<{ ok: boolean; line: string }> {
  const r = await clipById(env, id);
  if (!r) return { ok: false, line: "That clip is gone." };
  await loadStoredKey(env);
  const { record, cents } = await buildRecord(env, r, {
    stream: o.stream ?? (await anthropicStream(env)),
    say: (s) => void stage(s, s.startsWith("Writing") ? 65 : 30),
    ...(o.look ? { look: o.look } : {}),
  });
  await run(
    env.DB,
    `INSERT INTO clip_records (clip_id, data, shown, cents, updated_at) VALUES (?, ?, 0, ?, ?)
     ON CONFLICT (clip_id) DO UPDATE SET data = excluded.data, shown = 0, cents = clip_records.cents + excluded.cents, updated_at = excluded.updated_at`,
    [id, JSON.stringify(record), cents, new Date().toISOString()],
  );
  const { spend } = await import("./watch");
  await spend(env, "record", cents).catch(() => {});
  const n = record.claims.length;
  return {
    ok: true,
    line: `Looked up ${n} ${n === 1 ? "claim" : "claims"}. Read it on the clip's page in Admin.`,
  };
}
