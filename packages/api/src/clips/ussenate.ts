// US Senate committee hearings as a clip source (2026-12-11, the author:
// "do 1 and 2", the first being the US Senate's committee hearings: senators
// questioning nominees, officials and executives, among the most shared
// political video there is). Video made by the Senate's own recording studio
// is a work of the US government, with no copyright.
//
// Every committee posts its hearings on its own site, each page carrying the
// Senate's player (`senate.gov/isvp/?comm=<comm>&filename=<file>`). The
// player's stream (`www-senate-gov-media-srs.akamaized.net/hls/live/<id>/
// <comm>/<file>/master.m3u8`, the id from the player's own table) stays up
// once the hearing ends, with the live captions as WebVTT in 12-second parts
// (`master/text_1.m3u8`): roll-up captions in capitals, one word added at a
// time, speakers marked "SEN. REED:", "CHAIR WICKER:" or ">>". No download
// and no transcription: the captions are read, the roll-up folded into lines
// (`foldRollUp`), set back in ordinary case with the names from the hearing's
// own page (`recase`, `lexiconOf`), and the turns marked as the Senate of
// Canada's are (`markHearingTurns`). Like ParlVU's, the captions trail the
// speech, so a cut is aligned on the spoken words (`cutPlanned`, as for ParlVU).

import type { Cue } from "./parlvu";

type Fetch = typeof fetch;

export interface Committee {
  /** The player's committee code. */
  comm: string;
  name: string;
  site: string;
  /** The page listing its hearings. */
  list: string;
}

/** The committees read, the ones whose hearings travel. */
export const US_COMMITTEES: readonly Committee[] = [
  {
    comm: "judiciary",
    name: "Judiciary",
    site: "https://www.judiciary.senate.gov",
    list: "/committee-activity/hearings",
  },
  {
    comm: "armed",
    name: "Armed Services",
    site: "https://www.armed-services.senate.gov",
    list: "/hearings",
  },
  {
    comm: "foreign",
    name: "Foreign Relations",
    site: "https://www.foreign.senate.gov",
    list: "/hearings",
  },
  { comm: "banking", name: "Banking", site: "https://www.banking.senate.gov", list: "/hearings" },
  {
    comm: "commerce",
    name: "Commerce",
    site: "https://www.commerce.senate.gov",
    list: "/hearings",
  },
  { comm: "finance", name: "Finance", site: "https://www.finance.senate.gov", list: "/hearings" },
  {
    comm: "govtaff",
    name: "Homeland Security and Governmental Affairs",
    site: "https://www.hsgac.senate.gov",
    list: "/hearings",
  },
  {
    comm: "help",
    name: "Health, Education, Labor and Pensions",
    site: "https://www.help.senate.gov",
    list: "/hearings",
  },
  {
    comm: "intel",
    name: "Intelligence",
    site: "https://www.intelligence.senate.gov",
    list: "/hearings",
  },
  { comm: "budget", name: "Budget", site: "https://www.budget.senate.gov", list: "/hearings" },
  {
    comm: "approps",
    name: "Appropriations",
    site: "https://www.appropriations.senate.gov",
    list: "/hearings",
  },
  {
    comm: "energy",
    name: "Energy and Natural Resources",
    site: "https://www.energy.senate.gov",
    list: "/committee-activity/hearings",
  },
];

/** The player's stream numbers, by committee code (senate.gov/isvp). */
export const STREAM_IDS: Record<string, string> = {
  ag: "2036803",
  aging: "2036801",
  approps: "2036802",
  armed: "2036800",
  banking: "2036799",
  budget: "2036798",
  commerce: "2036779",
  energy: "2036797",
  epw: "2036783",
  ethics: "2036796",
  finance: "2036795",
  foreign: "2036794",
  govtaff: "2036792",
  help: "2036793",
  indian: "2036791",
  intel: "2036790",
  jec: "2036789",
  judiciary: "2036788",
  rules: "2036787",
  smbiz: "2036786",
  vetaff: "2036785",
};

export const committeeName = (comm: string) =>
  US_COMMITTEES.find((c) => c.comm === comm)?.name ?? comm;

/** Hearings read a day, at most. */
export const USSEN_PER_DAY = 3;
/** Hearing pages opened a check, at most (each committee's newest first). */
export const PAGES_PER_CHECK = 12;

const SKIP =
  /business-meeting|executive-business|executive-session|markup|calendar|witness|transcript|category|nominations\/?$|\?|#/i;

/** A committee's hearing pages, newest first as its list gives them. */
export function hearingLinks(html: string, c: Committee): string[] {
  const host = new URL(c.site).host;
  const out: string[] = [];
  for (const m of html.matchAll(/href="([^"]+)"/g)) {
    let href = (m[1] ?? "").replace(/&amp;/g, "&");
    if (href.startsWith("/")) href = `${c.site}${href}`;
    let u: URL;
    try {
      u = new URL(href);
    } catch {
      continue;
    }
    if (u.host !== host || SKIP.test(href)) continue;
    if (
      !/^\/(?:committee-activity\/)?(?:hearings|meetings)\/[a-z0-9][a-z0-9_-]{8,}\/?$/i.test(
        u.pathname,
      )
    )
      continue;
    const clean = `${u.origin}${u.pathname}`;
    if (!out.includes(clean)) out.push(clean);
  }
  return out;
}

export interface HearingPage {
  comm: string;
  filename: string;
  title: string;
  /** The hearing's day, from the file name's MMDDYY. */
  day: string | null;
  /** The page's own words, for setting names in ordinary case. */
  text: string;
  /** Where the hearing starts in the recording, in seconds (the player's
   *  `stt`, "21:20"), else 0. */
  start: number;
}

const unhtml = (s: string) =>
  s
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&rsquo;|&#8217;/g, "’")
    .replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/&[a-z]+;|&#\d+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The day a file name gives: "armedA111726" is 17 November 2026. */
export function dayOfFile(filename: string): string | null {
  const m = /(\d{2})(\d{2})(\d{2})[a-z]*$/i.exec(filename);
  if (!m) return null;
  const mm = Number(m[1]);
  const dd = Number(m[2]);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  return `20${m[3]}-${m[1]}-${m[2]}`;
}

/** A hearing page: its player's committee and file, title and words. */
export function parseHearingPage(html: string): HearingPage | null {
  const p = /isvp\/\?[^"'\s]*/i.exec(html.replace(/&amp;/g, "&"))?.[0];
  if (!p) return null;
  const q = new URLSearchParams(p.slice(p.indexOf("?") + 1));
  const comm = q.get("comm") ?? "";
  const filename = q.get("filename") ?? "";
  if (!/^[a-z]+$/.test(comm) || !/^[A-Za-z0-9_]{4,40}$/.test(filename)) return null;
  const og = /<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i.exec(html)?.[1];
  const tt = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const title = unhtml(og ?? tt ?? filename)
    .replace(
      /\s*[|–-]\s*(?:United States Senate|U\.?S\.? Senate|The United States Senate)[^|]*$/i,
      "",
    )
    .replace(/\s*\|\s*[^|]*Committee[^|]*$/i, "")
    .replace(/^(?:TIME CHANGE|RESCHEDULED|POSTPONED|UPDATED?|NEW TIME|LOCATION CHANGE)\s*:\s*/i, "")
    .trim();
  const body = /<main[\s\S]*?<\/main>/i.exec(html)?.[0] ?? html;
  const stt = /^(\d+):(\d{2})$/.exec(q.get("stt") ?? "");
  return {
    comm,
    filename,
    title,
    day: dayOfFile(filename),
    text: unhtml(body).slice(0, 20000),
    start: stt ? Number(stt[1]) * 60 + Number(stt[2]) : 0,
  };
}

/** A recording's length in seconds, from its first variant's playlist, or
 *  null. */
export async function hlsSeconds(master: string, f: Fetch = fetch): Promise<number | null> {
  const m = await f(master).catch(() => null);
  if (!m?.ok) return null;
  const variant = (await m.text())
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith("#"));
  if (!variant) return null;
  const v = await f(new URL(variant, master).toString()).catch(() => null);
  if (!v?.ok) return null;
  let s = 0;
  for (const x of (await v.text()).matchAll(/#EXTINF:([\d.]+)/g)) s += Number(x[1]);
  return s > 0 ? s : null;
}

/** An older hearing archived without captions (the Senate's recordings
 *  before about 2024) is transcribed with Whisper instead, this many
 *  seconds of audio a check, so no one check outlasts its run; what was
 *  heard is kept in R2 between checks (2026-12-18, the author asked for
 *  Dario Amodei's July 2023 testimony). */
export const HEAR_PART_S = 3000;

/** A speaker's turn from the printed record, to name who speaks where: the
 *  name to show and the turn's first words. */
export interface RecordTurn {
  who: string;
  text: string;
}

export const streamBase = (comm: string, filename: string) =>
  `https://www-senate-gov-media-srs.akamaized.net/hls/live/${STREAM_IDS[comm]}/${comm}/${filename}`;

const clock = (s: string) => {
  const m = /(?:(\d+):)?(\d{2}):(\d{2})\.(\d{3})/.exec(s);
  if (!m) return 0;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
};

/** One WebVTT part's cues, each with every line it shows. */
export function parseVtt(vtt: string): Array<{ t: number; end: number; lines: string[] }> {
  const out: Array<{ t: number; end: number; lines: string[] }> = [];
  for (const block of vtt.replace(/\r/g, "").split(/\n\n+/)) {
    const rows = block.split("\n");
    const i = rows.findIndex((r) => r.includes("-->"));
    if (i < 0) continue;
    const [a, b] = (rows[i] ?? "").split("-->");
    const lines = rows
      .slice(i + 1)
      .map((l) => l.replace(/<[^>]+>/g, "").trim())
      .filter(Boolean);
    if (lines.length) out.push({ t: clock(a ?? ""), end: clock(b ?? ""), lines });
  }
  return out;
}

/** Roll-up captions, which add a word at a time and scroll, as whole lines:
 *  each line from the moment it first shows to the moment the next begins. */
export function foldRollUp(cues: Array<{ t: number; end: number; lines: string[] }>): Cue[] {
  const out: Cue[] = [];
  let cur: Cue | null = null;
  for (const c of cues) {
    const last = c.lines[c.lines.length - 1] ?? "";
    if (!last) continue;
    if (cur && (last === cur.text || last.startsWith(cur.text))) {
      cur.text = last;
      cur.end = Math.max(cur.end, c.end);
      continue;
    }
    // The line just finished shown again above a new one: nothing new.
    if (cur?.text.startsWith(last)) {
      cur.end = Math.max(cur.end, c.end);
      continue;
    }
    if (cur) {
      cur.end = Math.max(cur.end, c.t);
      out.push(cur);
    }
    cur = { t: c.t, end: c.end, text: last };
  }
  if (cur) out.push(cur);
  return out;
}

/** "SEN. REED:", "CHAIR WICKER:" or ">>" at a line's start opens a turn. */
const LABEL =
  /^(?:>>\s*)?((?:SEN(?:ATOR)?\.?|CHAIR(?:MAN|WOMAN)?|RANKING MEMBER|MR\.|MS\.|MRS\.|DR\.|SECRETARY|GENERAL|ADMIRAL|ADM\.|GEN\.|JUDGE|DIRECTOR)\s+[A-Z][A-Z'’.-]+(?:\s+[A-Z][A-Z'’.-]+)?)\s*:\s*/;

/** The names in the captions' speaker labels ("REED", "WICKER"). */
export function labelNames(cues: Cue[]): string[] {
  const names = new Set<string>();
  for (const c of cues) {
    const m = LABEL.exec(c.text);
    if (!m) continue;
    const parts = (m[1] ?? "").split(/\s+/).slice(1);
    for (const p of parts) if (p.length > 2) names.add(p.charAt(0) + p.slice(1).toLowerCase());
  }
  return [...names];
}

/** Turns marked as the House's captions mark them (">> Name: …"). */
export function markHearingTurns(cues: Cue[]): Cue[] {
  return cues.map((c) => {
    const m = LABEL.exec(c.text);
    if (m) {
      const who = (m[1] ?? "")
        .replace(/^SEN(?:ATOR)?\.?/, "Sen.")
        .replace(
          /^CHAIR(MAN|WOMAN)?/,
          (_, x: string | undefined) => `Chair${x ? x.toLowerCase() : ""}`,
        )
        .replace(/^RANKING MEMBER/, "Ranking Member")
        .replace(/\b([A-Z])([A-Z'’.-]+)/g, (_, a: string, b: string) => a + b.toLowerCase());
      return { ...c, text: `>> ${who}: ${c.text.slice(m[0].length)}` };
    }
    return c;
  });
}

export interface HearingRead {
  media: string;
  cues: Cue[];
}

/** What `readHearing` says of a recording archived without captions. */
export const NO_CAPTIONS = "The stream has no captions.";

/** A hearing's stream and captions, once it is over and archived; else the
 *  reason to wait. */
export async function readHearing(
  comm: string,
  filename: string,
  pageText: string,
  f: Fetch = fetch,
): Promise<HearingRead | { wait: string }> {
  if (!STREAM_IDS[comm]) return { wait: `No stream known for the committee "${comm}".` };
  const base = streamBase(comm, filename);
  const master = await f(`${base}/master.m3u8`);
  if (!master.ok) return { wait: `The stream answered ${master.status}.` };
  const m = await master.text();
  const subs = /TYPE=SUBTITLES[^\n]*URI="([^"]+)"/.exec(m)?.[1];
  if (!subs) return { wait: NO_CAPTIONS };
  const subUrl = new URL(subs, `${base}/master.m3u8`).toString();
  const list = await f(subUrl);
  if (!list.ok) return { wait: `The captions answered ${list.status}.` };
  const pl = await list.text();
  if (!/#EXT-X-ENDLIST/.test(pl)) return { wait: "Still live, or not archived yet." };
  const parts = pl
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  if (parts.length < 10) return { wait: "Too short to be a hearing." };
  const all: Array<{ t: number; end: number; lines: string[] }> = [];
  for (let i = 0; i < parts.length; i += 40) {
    const batch = await Promise.all(
      parts.slice(i, i + 40).map(async (p) => {
        const r = await f(new URL(p, subUrl).toString()).catch(() => null);
        return r?.ok ? parseVtt(await r.text()) : [];
      }),
    );
    for (const b of batch) all.push(...b);
  }
  all.sort((a, b) => a.t - b.t);
  const folded = foldRollUp(all).filter((c) => /[A-Za-z]/.test(c.text));
  if (folded.length < 50) return { wait: "Too few captions to read." };
  const { lexiconOf, recase } = await import("./hansard-video");
  const marked = markHearingTurns(folded);
  const lex = lexiconOf([pageText], labelNames(folded));
  return { media: `${base}/master.m3u8`, cues: recase(marked, lex) };
}

/** The line on a clip's page about where the video is from. */
export const USSEN_NOTE =
  "Video and captions from the US Senate's own recording of the hearing, a work of the US government with no copyright. The words above are the Senate's live captions, set in ordinary case, and can contain errors.";
