// From a Hansard answer to its video (2026-12-10). A Question Period
// intervention in the record carries its day, its sitting's number and the
// clock time marked a few minutes before it; ParlVU lists any day's events
// (Question Period has its own recording, "Question Period for HoC Sitting
// No. N") and each recording's captions are timed to the clock. So the
// recording is found by day and number, read like any other (older ones have
// their captions in capitals, set back in ordinary case with the record's
// own spelling of names), the intervention is found among the captions by
// its words near its clock time, and the stretch is cut.

import type { Env } from "../env";
import { all, one, run } from "../lib/d1";
import { type HansardHit, hansardUrl } from "./hansard";
import {
  type Cue,
  HOST,
  type ParlEvent,
  UA,
  eventUrl,
  fetchRecording,
  recordingStart,
} from "./parlvu";

type Fetch = typeof fetch;

/** A day's events in ParlVU's own list (back to 2022 at least). */
export async function listDay(day: string, f: Fetch = fetch): Promise<ParlEvent[]> {
  const d = day.replace(/-/g, "");
  const url = `${HOST.commons}/Harmony/en/api/Data/GetListViewData?categoryId=-1&fromDate=${d}&endDate=${d}&searchTime=&searchForward=true&order=0`;
  const res = await f(url, { headers: { "user-agent": UA, accept: "application/json" } });
  if (!res.ok) throw new Error(`ParlVU's list answered ${res.status}`);
  const data = (await res.json()) as {
    Weeks?: Array<{
      ContentEntityDatas?: Array<{
        Id?: number;
        Title?: string;
        ScheduledStart?: string;
        EntityStatusDesc?: string;
      }>;
    }>;
  };
  const out: ParlEvent[] = [];
  for (const w of data.Weeks ?? [])
    for (const e of w.ContentEntityDatas ?? [])
      if (e.Id && e.Title && (e.ScheduledStart ?? "").slice(0, 10) === day)
        out.push({ id: String(e.Id), date: d, title: e.Title, status: e.EntityStatusDesc ?? "" });
  return out;
}

/** The recording holding a sitting's Question Period: its own event when
 *  there is one, else the whole sitting. */
export function questionPeriodEvent(events: ParlEvent[], sitting: number): ParlEvent | null {
  const num = (t: string) => Number(/Sitting No\.?\s*(\d+)/i.exec(t)?.[1] ?? Number.NaN);
  return (
    events.find((e) => /^Question Period/i.test(e.title) && num(e.title) === sitting) ??
    events.find((e) => /^HoC Sitting/i.test(e.title) && num(e.title) === sitting) ??
    null
  );
}

/** True when a recording's captions are written in capitals (ParlVU's
 *  older ones). */
export function isCaps(cues: Cue[]): boolean {
  const letters = cues
    .slice(0, 400)
    .map((c) => c.text)
    .join(" ")
    .replace(/[^A-Za-z]/g, "");
  if (letters.length < 200) return false;
  const upper = letters.replace(/[^A-Z]/g, "").length;
  return upper / letters.length > 0.8;
}

/** Words always capitalised in the House, whatever the record says. */
const ALWAYS = [
  "Canada",
  "Canadian",
  "Canadians",
  "Ottawa",
  "Quebec",
  "Québec",
  "Ontario",
  "Alberta",
  "Manitoba",
  "Saskatchewan",
  "Nova",
  "Scotia",
  "Brunswick",
  "Newfoundland",
  "Labrador",
  "Yukon",
  "Nunavut",
  "Toronto",
  "Montreal",
  "Vancouver",
  "Liberal",
  "Liberals",
  "Conservative",
  "Conservatives",
  "NDP",
  "Bloc",
  "Québécois",
  "Parliament",
  "House",
  "Senate",
  "Speaker",
  "American",
  "Americans",
  "China",
  "India",
  "Ukraine",
  "Russia",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "COVID",
  "CBC",
  "RCMP",
  "CRA",
  "GST",
  "HST",
  "CPP",
  "EI",
];

/** Words the record capitalises in mid-sentence (names, places, parties),
 *  as it spells them: a word counts when the record writes it capitalised
 *  at least twice as often as not ("Trudeau", "Ukraine"; not "Safety",
 *  which is capitalised only in a minister's title). Speakers' names, and
 *  the House's usual words, always count. */
export function lexiconOf(texts: string[], names: string[] = []): Map<string, string> {
  const upper = new Map<string, { form: string; n: number }>();
  const lower = new Map<string, number>();
  for (const t of texts)
    for (const m of t.matchAll(/(?<=[\p{L}\p{N},;:] )([\p{L}][\p{L}'’-]*)/gu)) {
      const w = (m[1] ?? "").replace(/['’]+$/, "");
      if (w.length < 2) continue;
      const k = w.toLowerCase();
      if (/^\p{Lu}/u.test(w)) {
        const u = upper.get(k);
        upper.set(k, { form: u?.form ?? w, n: (u?.n ?? 0) + 1 });
      } else lower.set(k, (lower.get(k) ?? 0) + 1);
    }
  const lex = new Map<string, string>();
  for (const [k, u] of upper) if (u.n >= 2 * (lower.get(k) ?? 0)) lex.set(k, u.form);
  for (const n of names)
    for (const w of n.match(/[\p{L}][\p{L}'’-]*/gu) ?? [])
      if (/^\p{Lu}/u.test(w)) lex.set(w.toLowerCase(), w);
  for (const w of ALWAYS) lex.set(w.toLowerCase(), w);
  return lex;
}

/** A caption line in capitals set in ordinary case: lower case, the first
 *  word of a sentence and "I" capitalised, and every word the record
 *  capitalises spelt as it does. `start` says whether the line opens a
 *  sentence. */
export function sentenceCase(text: string, lex: Map<string, string>, start: boolean): string {
  let open = start;
  return text.toLowerCase().replace(/[\p{L}][\p{L}'’-]*|>>|[.?!]/gu, (w) => {
    if (w === ">>") {
      open = true;
      return w;
    }
    if (/^[.?!]$/.test(w)) {
      open = true;
      return w;
    }
    let out = lex.get(w) ?? (w === "i" || /^i['’]/.test(w) ? `I${w.slice(1)}` : w);
    if (open) out = out.charAt(0).toUpperCase() + out.slice(1);
    open = false;
    return out;
  });
}

/** Every cue set in ordinary case, sentence by sentence across lines. */
export function recase(cues: Cue[], lex: Map<string, string>): Cue[] {
  let start = true;
  return cues.map((c) => {
    const text = sentenceCase(c.text, lex, start);
    start = /[.?!]["”’)]*\s*$/.test(c.text.trim());
    return { ...c, text };
  });
}

const STOP = new Set(
  "the a an and or but of to in on for with at by from is are was were be been this that these those it its as not no so do does did have has had will would can could should we they he she you i our their his her my your them us me mr speaker".split(
    " ",
  ),
);

const words = (t: string) =>
  (t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !STOP.has(w));

/** Each caption word with the time it is shown (a line's span shared by
 *  length). */
function timedWords(cues: Cue[]): Array<{ w: string; t: number }> {
  const out: Array<{ w: string; t: number }> = [];
  for (const c of cues) {
    const ws = words(c.text);
    ws.forEach((w, i) => {
      out.push({ w, t: c.t + ((c.end - c.t) * i) / Math.max(1, ws.length) });
    });
  }
  return out;
}

/** Where a run of the record's words is said, among caption words in a
 *  window of seconds: the window of caption words holding the most of them.
 *  Null when fewer than half are found. */
function findRun(
  tw: Array<{ w: string; t: number }>,
  target: string[],
  lo: number,
  hi: number,
): { t0: number; t1: number; score: number } | null {
  if (!target.length) return null;
  const want = new Set(target);
  const span = Math.max(12, Math.round(target.length * 1.8));
  let best: { t0: number; t1: number; score: number } | null = null;
  for (let i = 0; i < tw.length; i++) {
    const a = tw[i];
    if (!a || a.t < lo) continue;
    if (a.t > hi) break;
    if (!want.has(a.w)) continue;
    const seen = new Set<string>();
    let last = a.t;
    for (let j = i; j < Math.min(tw.length, i + span); j++) {
      const b = tw[j];
      if (b && want.has(b.w) && !seen.has(b.w)) {
        seen.add(b.w);
        last = b.t;
      }
    }
    // On a tie inside the same run, the later start wins: an earlier match
    // that adds nothing is a stray word from the turn before (2026-12-10: a
    // pair opened on the Prime Minister's "inflation" before the question).
    if (!best || seen.size > best.score || (seen.size === best.score && a.t <= best.t1))
      best = { t0: a.t, t1: last, score: seen.size };
  }
  return best && best.score >= Math.ceil(want.size / 2) ? best : null;
}

/** Where the turn holding a moment begins, when the captions mark it (">>")
 *  in the eight seconds before: the speaker's own mark, or the line after
 *  the Speaker's introduction. Null when no mark is near. */
export function turnStart(cues: Cue[], t: number): number | null {
  let out: number | null = null;
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i] as Cue;
    if (c.t < t - 8) continue;
    if (c.t > t + 0.5) break;
    if (!c.text.includes(">>")) continue;
    if (/>>\s*(the\s+)?(speaker|acting speaker|deputy speaker|chair)\b/i.test(c.text)) {
      const next = cues[i + 1];
      if (next && next.t <= t + 0.5) out = next.t;
    } else out = c.t;
  }
  return out;
}

/** An intervention's stretch in a recording's captions, by its first and
 *  last words near its clock time. `startS` is the recording's start, in
 *  seconds after midnight; `clock` is "HH:MM" or "". Times are caption
 *  times (seconds from the recording's start); the cut finds the spoken
 *  ends from them. */
export function locateIntervention(
  cues: Cue[],
  startS: number,
  item: Pick<HansardHit, "clock" | "text">,
): { from: number; to: number } | null {
  const tw = timedWords(cues);
  if (!tw.length) return null;
  const all = words(item.text);
  if (all.length < 6) return null;
  const head = [...new Set(all.slice(0, 14))];
  const tail = [...new Set(all.slice(-12))];
  const [hh, mm] = item.clock.split(":").map(Number);
  const marked =
    item.clock && Number.isFinite(hh) && Number.isFinite(mm)
      ? (hh ?? 0) * 3600 + (mm ?? 0) * 60 - startS
      : null;
  // A clock mark comes a few minutes before what follows it.
  const lo = marked === null ? 0 : marked - 120;
  const hi = marked === null ? Number.POSITIVE_INFINITY : marked + 900;
  const a = findRun(tw, head, lo, hi);
  if (!a) return null;
  // Questions and answers in Question Period run 35 seconds; allow two
  // minutes at the record's pace of speech.
  const expect = all.length * 0.9;
  const b = findRun(tw, tail, a.t0, a.t0 + Math.max(60, expect * 2));
  const to = b ? b.t1 + 1.5 : a.t0 + Math.min(110, expect);
  const from = Math.max(0, turnStart(cues, a.t0) ?? a.t0 - 1);
  return to > from ? { from, to: Math.min(to, from + 119) } : null;
}

interface SourceLite {
  id: string;
  cues_key: string | null;
}

/** Reads an archived Question Period recording (or a whole sitting) into
 *  the clipper, as a recording read by hand: kept with its lines, never
 *  planned or posted on its own. */
export async function readArchive(
  env: Env,
  eventId: string,
  day: string,
  lex: Map<string, string>,
  f: Fetch = fetch,
): Promise<{ sourceId: string; startS: number; cues: Cue[] } | { error: string }> {
  const { storeCues } = await import("./watch");
  const sourceId = `parlvu:${eventId}`;
  const rec = await fetchRecording(eventId, f, "commons").catch((e: Error) => ({
    wait: e.message,
  }));
  if ("wait" in rec) return { error: `ParlVU: ${rec.wait}` };
  const start = recordingStart(rec.media);
  const cues = isCaps(rec.cues) ? recase(rec.cues, lex) : rec.cues;
  const key = await storeCues(env, sourceId, cues);
  await run(
    env.DB,
    `INSERT INTO clip_sources (id, source, title, day, page_url, status, media_url, cues_key, read_at, note)
     VALUES (?, 'parlvu', ?, ?, ?, 'read', ?, ?, CURRENT_TIMESTAMP, 'Read from the archive for Hansard')
     ON CONFLICT(id) DO UPDATE SET media_url = excluded.media_url, cues_key = excluded.cues_key, title = excluded.title, status = 'read', read_at = excluded.read_at`,
    [sourceId, rec.title, day, eventUrl(eventId, day.replace(/-/g, "")), rec.media, key],
  );
  return { sourceId, startS: start?.s ?? 0, cues };
}

const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
const dayWords = (d: string) => {
  const [y, m, dd] = d.split("-").map(Number);
  return y && m && dd ? `${dd} ${MONTHS[m - 1]} ${y}` : d;
};

/** Where a Hansard intervention is in the House's video: its recording
 *  (read into the clipper if it was not) and its stretch in caption time. */
export async function locateHansard(
  env: Env,
  itemId: string,
  f: Fetch = fetch,
): Promise<{ sourceId: string; from: number; to: number; h: HansardHit } | { error: string }> {
  const h = await one<HansardHit & { seq: number }>(
    env.DB,
    "SELECT sitting, day, clock, name, detail, party, subject, lang, kind, person_id, item_id, text, '' AS snippet, seq FROM hansard WHERE item_id = ? LIMIT 1",
    [itemId],
  );
  if (!h) return { error: "That answer is not in the archive." };
  if (h.lang === "FR")
    return { error: "It was spoken in French; only the interpreter's English can be heard." };
  const sitting = Number(h.sitting.split(":")[1]);
  const events = await listDay(h.day, f);
  const ev = questionPeriodEvent(events, sitting);
  if (!ev)
    return { error: `ParlVU lists no recording of sitting ${sitting} on ${dayWords(h.day)}.` };
  const sourceId = `parlvu:${ev.id}`;
  // The record's own spelling, for captions written in capitals.
  const texts = await all<{ text: string; name: string }>(
    env.DB,
    "SELECT text, name FROM hansard WHERE sitting = ?",
    [h.sitting],
  );
  const lex = lexiconOf(
    texts.map((x) => x.text),
    texts.map((x) => x.name),
  );
  const have = await one<SourceLite>(env.DB, "SELECT id, cues_key FROM clip_sources WHERE id = ?", [
    sourceId,
  ]);
  let cues: Cue[];
  let startS: number;
  if (have?.cues_key) {
    cues = JSON.parse((await (await env.FILES.get(have.cues_key))?.text()) ?? "[]") as Cue[];
    const media = await one<{ media_url: string }>(
      env.DB,
      "SELECT media_url FROM clip_sources WHERE id = ?",
      [sourceId],
    );
    startS = recordingStart(media?.media_url ?? "")?.s ?? 0;
  } else {
    const r = await readArchive(env, ev.id, h.day, lex, f);
    if ("error" in r) return { error: r.error };
    cues = r.cues;
    startS = r.startS;
  }
  const at = locateIntervention(cues, startS, h);
  if (!at) return { error: "Could not find those words in the recording's captions." };
  return { sourceId, from: at.from, to: at.to, h };
}

/** One Hansard intervention cut from its video: found, read, located, cut,
 *  and named from the record. */
export async function videoForHansard(
  env: Env,
  itemId: string,
  f: Fetch = fetch,
): Promise<{ ok: boolean; line: string; id?: string }> {
  const at = await locateHansard(env, itemId, f);
  if ("error" in at) return { ok: false, line: at.error };
  const { h, sourceId } = at;
  const sitting = Number(h.sitting.split(":")[1]);
  const { cutStretch } = await import("./watch");
  const cut = await cutStretch(env, sourceId, at.from, at.to, null, f);
  if (!cut.id) return cut;
  const party = h.party.replace(/\.$/, "");
  await run(
    env.DB,
    "UPDATE clip_moments SET speaker = ?, party = COALESCE(NULLIF(?, ''), party), headline = ?, dek = ? WHERE id = ?",
    [
      h.name,
      party,
      `${h.name} on ${h.subject || "Question Period"}, ${dayWords(h.day)}`,
      `${h.name}${h.detail ? `, ${h.detail}` : ""}, in Question Period on ${dayWords(h.day)}. From Hansard: ${hansardUrl(h.sitting.split(":")[0] ?? "", sitting)}`,
      cut.id,
    ],
  );
  return cut;
}
