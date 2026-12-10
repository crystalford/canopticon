// Hansard (2026-12-10, the author's "whatever you recommend" on Hansard and
// "said then, said now"). The House of Commons publishes each sitting's
// record as XML some hours after it rises, back to the 42nd Parliament
// (2016): every Oral Questions exchange under its subject, each intervention
// with the member's database id, full name, role or riding, party, the floor
// language and the clock time (to the minute, every few minutes). That is a
// better source of names, subjects and French than the live captions, and,
// kept in one full-text table, a searchable record of what every member has
// said in Question Period for ten years: the "then" of said then, said now.
//
// Only Oral Questions is kept: a sitting's record runs to 600 KB of XML and
// Question Period to about 40 KB of text, so ten years of it fit easily.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";

export const HANSARD = "https://www.ourcommons.ca/Content/House";

/** Parliament and session as the Commons writes them in its addresses:
 *  421 (2015-19), 431, 432, 441 (2021-25), 451 (from May 2025). */
export const SESSIONS = ["421", "431", "432", "441", "451"] as const;
export const CURRENT_SESSION = "451";

export const hansardUrl = (session: string, sitting: number) => {
  const n = String(sitting).padStart(3, "0");
  return `${HANSARD}/${session}/Debates/${n}/HAN${n}-E.XML`;
};

export interface HansardItem {
  /** The intervention's id in the record. */
  id: string;
  /** Question, Answer, Debate (a question's opening or a follow-up), … */
  kind: string;
  /** The member's id in the Commons' database, "" for the chair. */
  personId: string;
  name: string;
  /** A role ("Minister of Finance…", "Leader of the Opposition") or a
   *  riding ("Bourassa"). */
  detail: string;
  /** True when `detail` is a role, not a riding. */
  isRole: boolean;
  party: string;
  subject: string;
  /** EN or FR: the language spoken on the floor. The English record
   *  translates French, so FR text is a translation. */
  lang: string;
  /** HH:MM, the clock time last marked before it ("(1420)"), "" before the
   *  first mark. */
  clock: string;
  text: string;
}

export interface HansardSitting {
  session: string;
  sitting: number;
  /** YYYY-MM-DD */
  day: string;
  items: HansardItem[];
}

const MONTHS: Record<string, string> = {
  january: "01",
  february: "02",
  march: "03",
  april: "04",
  may: "05",
  june: "06",
  july: "07",
  august: "08",
  september: "09",
  october: "10",
  november: "11",
  december: "12",
};

/** "Thursday, February 5, 2026" → "2026-02-05". */
export function hansardDay(s: string): string {
  const m = /([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/.exec(s);
  const mm = m ? MONTHS[(m[1] ?? "").toLowerCase()] : undefined;
  return m && mm ? `${m[3]}-${mm}-${(m[2] ?? "").padStart(2, "0")}` : "";
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

const plain = (s: string) =>
  decode(s.replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();

const ROLE =
  /^(?:Minister|Associate Minister|Prime Minister|Deputy Prime Minister|Leader|Parliamentary Secretary|Secretary of State|President|Government House Leader|Deputy Leader|Chief Government Whip|Speaker|Deputy Speaker)/;

/** "Hon. Pierre Poilievre (Leader of the Opposition, CPC)" → name, detail,
 *  party; "Abdelhaq Sari (Bourassa, Lib.)"; "The Speaker". */
export function speakerOf(label: string): {
  name: string;
  detail: string;
  isRole: boolean;
  party: string;
} {
  const t = plain(label);
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(t);
  const rawName = (m ? m[1] : t) ?? "";
  const name = rawName
    .replace(/^(?:The\s+)?(?:Right\s+)?(?:Rt\.\s+)?(?:Hon\.\s+)?/, "")
    .replace(/^(?:Mr\.|Mrs\.|Ms\.)\s+/, "")
    .trim();
  if (!m) return { name: name || t, detail: "", isRole: false, party: "" };
  const inner = (m[2] ?? "").trim();
  const cut = inner.lastIndexOf(",");
  const party = cut >= 0 ? inner.slice(cut + 1).trim() : "";
  const detail = cut >= 0 ? inner.slice(0, cut).trim() : inner;
  return { name, detail, isRole: ROLE.test(detail), party };
}

/** Oral Questions from a sitting's English record, intervention by
 *  intervention, in order; the chair's lines are left out. */
export function parseHansard(xml: string, session: string, sitting: number): HansardSitting {
  const day = hansardDay(/Name="Date">([^<]*)</.exec(xml)?.[1] ?? "");
  const items: HansardItem[] = [];
  const start = xml.indexOf('Rubric="OralQuestionPeriod"');
  if (start < 0) return { session, sitting, day, items };
  const end = xml.indexOf("</OrderOfBusiness>", start);
  const q = xml.slice(start, end > 0 ? end : undefined);
  let lang = "EN";
  let subject = "";
  let clock = "";
  const token =
    /<FloorLanguage language="(\w+)"|<SubjectOfBusinessTitle>([\s\S]*?)<\/SubjectOfBusinessTitle>|<Timestamp Hr="(\d+)" Mn="(\d+)"|<Intervention([^>]*)>([\s\S]*?)<\/Intervention>/g;
  for (const m of q.matchAll(token)) {
    if (m[1]) lang = m[1].toUpperCase();
    else if (m[2] !== undefined) subject = plain(m[2]);
    else if (m[3]) clock = `${m[3].padStart(2, "0")}:${(m[4] ?? "").padStart(2, "0")}`;
    else if (m[5] !== undefined) {
      const attrs = m[5];
      const body = m[6] ?? "";
      const who = /<PersonSpeaking>\s*<Affiliation([^>]*)>([\s\S]*?)<\/Affiliation>/.exec(body);
      // A language mark inside the intervention changes the language for
      // what follows; the intervention takes the one it opened in.
      const opened = lang;
      for (const l of body.matchAll(/<FloorLanguage language="(\w+)"/g))
        lang = (l[1] ?? lang).toUpperCase();
      if (!who) continue;
      const label = plain(who[2] ?? "");
      if (/^The (?:Acting )?(?:Deputy )?(?:Speaker|Chair)\b/.test(label)) continue;
      const s = speakerOf(label);
      const content = /<Content>([\s\S]*)<\/Content>/.exec(body)?.[1] ?? "";
      const paras = [...content.matchAll(/<ParaText[^>]*>([\s\S]*?)<\/ParaText>/g)].map((p) =>
        plain(p[1] ?? ""),
      );
      const text = paras.filter(Boolean).join("\n");
      if (!text) continue;
      items.push({
        id: /\bid="(\d+)"/.exec(attrs)?.[1] ?? "",
        kind: /\bType="([^"]*)"/.exec(attrs)?.[1] ?? "",
        personId: /\bDbId="(\d+)"/.exec(who[1] ?? "")?.[1] ?? "",
        name: s.name,
        detail: s.detail,
        isRole: s.isRole,
        party: s.party,
        subject,
        lang: opened,
        clock,
        text,
      });
    }
  }
  return { session, sitting, day, items };
}

/** Fetches and parses one sitting; null when the Commons has no record for
 *  it (not published yet, or past the session's last sitting). */
export async function fetchHansard(
  session: string,
  sitting: number,
  f: typeof fetch = fetch,
): Promise<HansardSitting | null> {
  const res = await f(hansardUrl(session, sitting), {
    redirect: "manual",
    headers: {
      "user-agent":
        "Mozilla/5.0 (compatible; CanopticonClipper/1.0; +https://canopticon.com/about)",
    },
  });
  if (res.status !== 200) return null;
  const xml = await res.text();
  if (!xml.includes("<Hansard")) return null;
  return parseHansard(xml, session, sitting);
}

/** Puts a sitting's Question Period in the archive, replacing what was kept
 *  for it before, and notes it as read. */
export async function storeHansard(env: Env, s: HansardSitting): Promise<number> {
  const key = `${s.session}:${s.sitting}`;
  await run(env.DB, "DELETE FROM hansard WHERE sitting = ?", [key]);
  const stmts = s.items.map((it, i) =>
    env.DB.prepare(
      "INSERT INTO hansard (text, name, subject, detail, party, sitting, day, clock, lang, kind, person_id, item_id, seq, is_role) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    ).bind(
      it.text,
      it.name,
      it.subject,
      it.detail,
      it.party,
      key,
      s.day,
      it.clock,
      it.lang,
      it.kind,
      it.personId,
      it.id,
      i,
      it.isRole ? 1 : 0,
    ),
  );
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  await run(
    env.DB,
    "INSERT INTO hansard_sittings (sitting, session, number, day, items, read_at) VALUES (?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(sitting) DO UPDATE SET day = excluded.day, items = excluded.items, read_at = excluded.read_at",
    [key, s.session, s.sitting, s.day, s.items.length],
  );
  return s.items.length;
}

/** Reads sittings into the archive: the ones not read yet in a session,
 *  from `from` (default: after the last read), at most `n`, stopping at the
 *  first the Commons does not have. Sittings with no Question Period (a
 *  Friday's short record is kept anyway) are noted with 0 items. */
export async function readHansard(
  env: Env,
  session: string,
  opts: { from?: number | undefined; n?: number } = {},
  f: typeof fetch = fetch,
): Promise<{ read: number; items: number; last: number; stopped: string }> {
  const last =
    opts.from ??
    ((
      await one<{ n: number }>(
        env.DB,
        "SELECT MAX(number) AS n FROM hansard_sittings WHERE session = ?",
        [session],
      )
    )?.n ?? 0) + 1;
  let read = 0;
  let items = 0;
  let n = last;
  let missing = 0;
  for (; read < (opts.n ?? 10); n++) {
    const s = await fetchHansard(session, n, f);
    if (!s) {
      // Numbers are continuous, but a missing one or two can be a record
      // not yet posted; three in a row is the end of what exists.
      if (++missing >= 3) return { read, items, last: n - 3, stopped: "no more records" };
      continue;
    }
    missing = 0;
    items += await storeHansard(env, s);
    read++;
  }
  return { read, items, last: n - 1, stopped: "batch done" };
}

/** Keeps the archive current: the sittings of the current session not read
 *  yet, a few at a time (each check). */
export async function catchUpHansard(env: Env, f: typeof fetch = fetch) {
  return readHansard(env, CURRENT_SESSION, { n: 3 }, f);
}

export interface HansardHit {
  sitting: string;
  day: string;
  clock: string;
  name: string;
  detail: string;
  party: string;
  subject: string;
  lang: string;
  kind: string;
  person_id: string;
  item_id: string;
  text: string;
  snippet: string;
}

/** Words and quoted phrases only, so a search is never read as operators. */
export function hansardQuery(q: string): string {
  const parts: string[] = [];
  for (const m of q.matchAll(/"([^"]+)"|([\p{L}\p{N}][\p{L}\p{N}'’-]*)/gu)) {
    const words = (m[1] ?? m[2] ?? "").match(/[\p{L}\p{N}]+/gu) ?? [];
    if (words.length) parts.push(`"${words.join(" ")}"`);
  }
  return parts.join(" ");
}

/** The sitting's page on ourcommons.ca, at the intervention. */
export function hansardLink(h: Pick<HansardHit, "sitting" | "item_id">): string {
  const [session = "", n = ""] = h.sitting.split(":");
  const parl = `${session.slice(0, -1)}-${session.slice(-1)}`;
  return `https://www.ourcommons.ca/DocumentViewer/en/${parl}/house/sitting-${Number(n)}/hansard#Int-${h.item_id}`;
}

/** Searches the archive by words, optionally by member name and before a
 *  day; best matches first. */
export async function searchHansard(
  env: Env,
  q: string,
  opts: { name?: string | undefined; before?: string | undefined; limit?: number } = {},
): Promise<HansardHit[]> {
  const fts = hansardQuery(q);
  if (!fts) return [];
  const where = ["hansard MATCH ?"];
  const nameWords = (opts.name ?? "").match(/[\p{L}\p{N}]+/gu) ?? [];
  const binds: unknown[] = [nameWords.length ? `${fts} name:"${nameWords.join(" ")}"` : fts];
  if (opts.before) {
    where.push("day < ?");
    binds.push(opts.before);
  }
  binds.push(Math.min(50, opts.limit ?? 20));
  return all<HansardHit>(
    env.DB,
    `SELECT sitting, day, clock, name, detail, party, subject, lang, kind, person_id, item_id, text,
            snippet(hansard, 0, '[', ']', ' … ', 24) AS snippet
       FROM hansard WHERE ${where.join(" AND ")} ORDER BY rank LIMIT ?`,
    binds,
  );
}

/** How much of the record is kept, by session. */
export async function hansardSize(env: Env) {
  return all<{ session: string; sittings: number; items: number; first: string; last: string }>(
    env.DB,
    "SELECT session, COUNT(*) AS sittings, SUM(items) AS items, MIN(day) AS first, MAX(day) AS last FROM hansard_sittings GROUP BY session ORDER BY session",
  );
}
