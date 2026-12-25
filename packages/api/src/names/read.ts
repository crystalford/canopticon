// Everything the site holds on one name, joined (2026-12-25): what Ottawa
// agreed to pay it, every time it was named in Question Period and by whom,
// the clips and recordings, and the pieces that mention it. Reads only, kept
// for a day.

import { clipHeadline, setting } from "../clips/data";
import { hansardLink } from "../clips/hansard";
import type { Env } from "../env";
import { all, one } from "../lib/d1";
import { kept } from "../records/open";
import { filedIn } from "../records/shape";
import { type Loaded, loaded } from "../records/store";
import { allArticles } from "../site/content/store";
import { anyOf, saidOnVideo, storyClips } from "../story/find";
import type { NameDef } from "./list";

export interface Agreement {
  org: string;
  orgTitle: string;
  ref: string;
  value: number | null;
  first: number | null;
  updates: number;
  start: string;
  end: string;
  what: string;
  /** The quarter it was first reported in (quarterOf), or null. */
  quarter: number | null;
}

export interface Line {
  day: string;
  name: string;
  detail: string;
  party: string;
  subject: string;
  french: boolean;
  text: string;
  href: string;
}

export interface NamePage {
  loaded: string;
  /** The last sitting searched. */
  to: string;
  agreements: Agreement[];
  total: number;
  beside: Array<{ name: string; total: number }>;
  house: {
    count: number;
    /** [quarter, times], every quarter with at least one. */
    quarters: Array<[number, number]>;
    parties: Array<[string, number]>;
    members: Array<{ name: string; party: string; n: number }>;
    first: Line | null;
    /** The newest from each party, newest first. */
    newest: Line[];
  };
  video: { count: number; more: boolean; from: string } | null;
  clips: Array<{ id: string; title: string; where: string; day: string; seconds: number | null }>;
  /** Slugs of the pieces that mention it, the ones most about it first. */
  pieces: string[];
}

/** Quarters of the calendar, numbered in order: 2022's first is 8088. */
export const quarterOf = (day: string): number =>
  Number(day.slice(0, 4)) * 4 + Math.floor((Number(day.slice(5, 7)) - 1) / 3);
/** The same, from the government's year, which starts in April. */
export const quarterFiled = (ref: string): number | null => {
  const at = filedIn(ref);
  return at ? Math.floor(at / 10) * 4 + (at % 10) : null;
};
const MONTHS = ["January to March", "April to June", "July to September", "October to December"];
export const quarterName = (q: number): string => `${MONTHS[q % 4]} ${Math.floor(q / 4)}`;

/** Question Period in the copy of Hansard here starts in this quarter. */
export const FIRST_QUARTER = quarterOf("2015-12-03");

const PARTIES: Record<string, string> = {
  CPC: "Conservative",
  "Lib.": "Liberal",
  NDP: "New Democrat",
  BQ: "Bloc Québécois",
  GP: "Green",
  "Ind.": "Independent",
};
export const partyName = (p: string): string => PARTIES[p] ?? p;
/** "Hon. Mélanie Joly (Minister of Industry, Lib.)" is "Mélanie Joly". */
export const plainMember = (n: string): string =>
  n
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/^((Right|Rt\.?)\s+)?Hon\.\s+/i, "")
    .trim();

/** SQLite's lower() changes A to Z only. */
const lower = (s: string) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());

interface FileRow {
  who: string;
  org: string;
  org_title: string;
  ref: string;
  value: number | null;
  first_value: number | null;
  amendments: number;
  start: string;
  end: string;
  title: string;
  program: string;
  description: string;
  agreement_number: string;
  history: string;
}

async function filedTo(env: Env, at: Loaded, spellings: string[]): Promise<FileRow[]> {
  if (!env.RECORDS || !spellings.length) return [];
  const { results } = await env.RECORDS.prepare(
    `SELECT lower(recipient) AS who, org, org_title, ref, value, first_value, amendments, start, "end", title, program,
            substr(description, 1, 300) AS description, agreement_number, history
       FROM gc_${at.slot}
      WHERE id IN (SELECT rowid FROM gc_fts_${at.slot} WHERE gc_fts_${at.slot} MATCH ?)
        AND lower(recipient) IN (${spellings.map(() => "?").join(",")})
      ORDER BY value DESC, start DESC LIMIT 500`,
  )
    .bind(`{recipient} : (${anyOf(spellings)})`, ...spellings.map(lower))
    .all<FileRow>();
  return results;
}

/** What an agreement is for, from the first field that says it. A title that
 *  is only a number says nothing. */
export function whatFor(r: Pick<FileRow, "title" | "description" | "program">): string {
  const said = [r.title, r.description, r.program].find((t) => /\p{L}{4}/u.test(t));
  return said ?? "";
}

function agreement(r: FileRow): Agreement {
  let firstRef = r.ref;
  try {
    const h = r.history ? (JSON.parse(r.history) as Array<[number, string, number, string?]>) : [];
    firstRef = h[0]?.[3] ?? r.ref;
  } catch {
    // The record stands on its own reference.
  }
  return {
    org: r.org,
    orgTitle: r.org_title,
    ref: r.ref,
    value: r.value,
    first: r.first_value,
    updates: r.amendments,
    start: r.start,
    end: r.end,
    what: whatFor(r),
    quarter: quarterFiled(firstRef) ?? (r.start ? quarterOf(r.start) : null),
  };
}

interface Spoken {
  day: string;
  name: string;
  detail: string;
  party: string;
  subject: string;
  lang: string;
  person_id: string;
  sitting: string;
  item_id: string;
  text: string;
}

const tally = <T>(list: T[], key: (x: T) => string): Map<string, T[]> => {
  const m = new Map<string, T[]>();
  for (const x of list) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
};

/** Whether a text says any of the names. */
const says = (text: string, names: string[]) => {
  const t = text.toLowerCase();
  return names.some((n) => t.includes(n.toLowerCase()));
};

/** The whole sentences around the first one that says a name: that one, then
 *  the ones after it, then the ones before, while they fit. */
export function inContext(text: string, names: string[], max = 460): string {
  const all = text
    .replace(/\s+/g, " ")
    .trim()
    .split(
      /(?<=[.!?]["”’)]?)(?<!\b(?:Mr|Mrs|Ms|Dr|Hon|St|No|Inc|Ltd)\.)\s+(?=["“‘(]?[\p{Lu}\p{N}])/u,
    );
  const at = Math.max(
    0,
    all.findIndex((x) => says(x, names)),
  );
  let a = at;
  let b = at + 1;
  const long = (i: number, j: number) => all.slice(i, j).join(" ").length;
  while (b < all.length && long(a, b + 1) <= max) b++;
  while (a > 0 && long(a - 1, b) <= max) a--;
  return `${a > 0 ? "… " : ""}${all.slice(a, b).join(" ")}${b < all.length ? " …" : ""}`;
}

function house(rows: Spoken[], said: string[]): NamePage["house"] {
  const line = (r: Spoken): Line => ({
    day: r.day,
    name: plainMember(r.name),
    detail: r.detail,
    party: r.party,
    subject: r.subject,
    french: r.lang === "FR",
    text: inContext(r.text, said),
    href: hansardLink(r),
  });
  const quarters = new Map<number, number>();
  for (const r of rows) quarters.set(quarterOf(r.day), (quarters.get(quarterOf(r.day)) ?? 0) + 1);
  const members = [
    ...tally(
      rows.filter((r) => r.party),
      (r) => r.person_id || r.name,
    ).values(),
  ]
    .map((l) => ({
      name: plainMember(l[0]?.name ?? ""),
      party: l[0]?.party ?? "",
      n: l.length,
    }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  // The words themselves, never only the subject the exchange is listed under.
  const spoken = rows.filter((r) => r.party && says(r.text, said));
  const seen = new Set<string>();
  const newest: Line[] = [];
  for (const r of spoken) {
    if (seen.has(r.party)) continue;
    seen.add(r.party);
    newest.push(line(r));
  }
  const first = spoken.at(-1);
  return {
    count: rows.length,
    quarters: [...quarters].sort((a, b) => a[0] - b[0]),
    parties: [
      ...tally(
        rows.filter((r) => r.party),
        (r) => r.party,
      ),
    ]
      .map(([p, l]): [string, number] => [p, l.length])
      .sort((a, b) => b[1] - a[1]),
    members: members.slice(0, 6),
    first: first ? line(first) : null,
    newest: newest.slice(0, 5),
  };
}

/** The pieces that say the name, by how often they do. */
export function piecesOn(said: string[]): string[] {
  const times = (s: string) =>
    said.reduce((n, w) => n + s.toLowerCase().split(w.toLowerCase()).length - 1, 0);
  return allArticles()
    .filter((a) => !a.withdrawn)
    .map((a) => ({
      slug: a.slug,
      date: a.date,
      n: times(JSON.stringify(a)) + 50 * times(`${a.title} ${a.headline ?? ""} ${a.dek}`),
    }))
    .filter((a) => a.n >= 3)
    .sort((a, b) => b.n - a.n || b.date.localeCompare(a.date))
    .slice(0, 6)
    .map((a) => a.slug);
}

export async function readName(env: Env, at: Loaded, d: NameDef): Promise<NamePage> {
  const names = d.said.map((name) => ({ name }));
  const [file, near, rows, span, video, clips] = await Promise.all([
    filedTo(env, at, d.filed),
    filedTo(
      env,
      at,
      (d.beside ?? []).flatMap((b) => b.filed),
    ),
    all<Spoken>(
      env.DB,
      `SELECT day, name, detail, party, subject, lang, person_id, sitting, item_id, text
         FROM hansard WHERE hansard MATCH ? ORDER BY day DESC, clock DESC LIMIT 5000`,
      [`{text subject} : (${anyOf(d.said)})`],
    ),
    one<{ last: string }>(env.DB, "SELECT MAX(day) AS last FROM hansard_sittings"),
    saidOnVideo(env, names, "").catch(() => null),
    d.clips?.length ? storyClips(env, d.clips, []).catch(() => []) : [],
  ]);
  const agreements = file.map(agreement);
  const add = (l: FileRow[]) => l.reduce((t, r) => t + (r.value ?? 0), 0);
  return {
    loaded: at.loaded,
    to: span?.last ?? "",
    agreements,
    total: add(file),
    beside: (d.beside ?? []).map((b) => ({
      name: b.name,
      total: add(near.filter((r) => b.filed.map(lower).includes(r.who))),
    })),
    house: house(rows, d.said),
    video: video?.count
      ? { count: video.count, more: video.more, from: video.rows.at(-1)?.day ?? "" }
      : null,
    clips: clips
      .filter((r) => r.public === 1)
      .slice(0, 6)
      .map((r) => ({
        id: r.id,
        title: clipHeadline(r),
        where: setting(r),
        day: r.day,
        seconds:
          r.clip_start !== null && r.clip_end !== null
            ? Math.round(r.clip_end - r.clip_start)
            : null,
      })),
    pieces: piecesOn(d.said),
  };
}

/** A name's page, read once a day. Null while the file is being loaded. */
export async function namePage(env: Env, d: NameDef, today: string): Promise<NamePage | null> {
  const at = await loaded(env);
  if (!at) return null;
  // Changes when the name's entry is edited, so an edit shows at once.
  // The number changes when the reading does.
  const edition = [...`2${JSON.stringify(d)}`]
    .reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 11)
    .toString(36);
  return kept(`name/${d.slug}/${at.loaded}-${at.slot}-${today}-${edition}`, () =>
    readName(env, at, d),
  );
}
