// UNifeed (2026-12-09, the author's "go" after a look for footage beyond the
// legislatures): the United Nations' free news footage service. Each story is
// a short edited package (soundbites and pictures) with a direct MP4 and a
// shotlist that writes out every soundbite word for word and names its
// speaker; each is marked with its restrictions ("NONE" for most). There are
// no timed captions, so a story is transcribed with Whisper before it is
// planned (in watch.ts). Held to the high bar for everything outside the
// House: a story is read only when its shotlist touches this site's
// subjects or today's headlines, at most UNIFEED_PER_DAY a day.

import type { Cue } from "./parlvu";

type Fetch = typeof fetch;

export const UNIFEED = "https://media.un.org/unifeed/en";
const UA = "canopticon-clipper/1.0 (+https://canopticon.com)";

export interface UnifeedItem {
  /** "d3701648" */
  id: string;
  title: string;
  /** Seconds, from the listing. */
  seconds: number | null;
}

export interface Soundbite {
  /** "English", "Arabic" … as the shotlist says. */
  language: string;
  /** "Graciela Gatti Santana, Judge / President, …" */
  who: string;
  text: string;
}

export interface UnifeedStory {
  title: string;
  media: string | null;
  seconds: number | null;
  restrictions: string;
  dateline: string;
  soundbites: Soundbite[];
  /** The shotlist and description as plain text, for the relevance rule. */
  text: string;
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_m, n: string) => String.fromCharCode(Number(n)));

const plain = (html: string) =>
  decode(
    html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();

/** "00:02:06" or "02:06" in seconds. */
export function clockSeconds(s: string): number | null {
  const parts = s.trim().split(":").map(Number);
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) return null;
  return parts.reduce((a, n) => a * 60 + n, 0);
}

/** The asset page's address from its id ("d3701648" → …/asset/d370/d3701648). */
export const assetUrl = (id: string) => `${UNIFEED}/asset/${id.slice(0, 4)}/${id}`;

/** The stories on UNifeed's front page, newest first, each once. */
export function parseList(html: string): UnifeedItem[] {
  const out = new Map<string, UnifeedItem>();
  for (const m of html.matchAll(
    /href="\/unifeed\/en\/asset\/d\d{3}\/(d\d{5,9})"[^>]*>([\s\S]*?)<\/a>/g,
  )) {
    const id = m[1] ?? "";
    const text = plain(m[2] ?? "");
    if (!id || !text || /^view\b/i.test(text)) continue;
    const item = out.get(id) ?? { id, title: "", seconds: null };
    if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(text)) item.seconds = clockSeconds(text);
    else if (!item.title) item.title = text;
    out.set(id, item);
  }
  return [...out.values()].filter((i) => i.title);
}

const MONTHS =
  "january february march april may june july august september october november december".split(
    " ",
  );

/** The day in a dateline ("09 DECEMBER 2026, NEW YORK CITY" → 2026-12-09). */
export function datelineDay(dateline: string): string | null {
  const m = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(dateline);
  const mo = m ? MONTHS.indexOf((m[2] ?? "").toLowerCase()) : -1;
  if (!m || mo < 0) return null;
  return `${m[3]}-${String(mo + 1).padStart(2, "0")}-${(m[1] ?? "").padStart(2, "0")}`;
}

/** A story worth a look: not pictures alone, a preview or a montage. */
export const isWorthy = (title: string) =>
  !/\b(b-?roll|broll|preview|montage|photo op|walk-?in|arrivals?)\b/i.test(title);

/** One story's page: the MP4, its length, restrictions, dateline, and the
 *  soundbites from the shotlist. */
export function parseStory(html: string): UnifeedStory {
  const text = plain(html);
  const field = (name: string, next: string) =>
    new RegExp(`${name}:\\s*(.+?)\\s+(?:${next}):`).exec(text)?.[1]?.trim() ?? "";
  const media =
    /https:\/\/s3\.amazonaws\.com\/downloads\.unmultimedia\.org\/tv\/unifeed\/[^"'\s<>]+\.mp4/.exec(
      html,
    )?.[0] ?? null;
  const trt = field("TRT", "SOURCE");
  const soundbites: Soundbite[] = [];
  for (const m of text.matchAll(/SOUNDBITE \(([A-Za-z ]+)\)\s*([^:“"]{3,200}?):\s*[“"](.+?)[”"]/g))
    soundbites.push({
      language: (m[1] ?? "").trim(),
      who: (m[2] ?? "").trim(),
      text: (m[3] ?? "").trim(),
    });
  const title =
    field("STORY", "TRT") ||
    (/<title>([^<|]+)/.exec(html)?.[1]?.trim() ?? "").replace(/\s*\|.*$/, "");
  const start = text.indexOf("STORY:");
  return {
    title,
    media,
    seconds: trt ? clockSeconds(trt) : null,
    restrictions: field("RESTRICTIONS", "LANGUAGE"),
    dateline: /DATELINE:\s*(.+?)\s+(?:View more|Shotlist)/.exec(text)?.[1]?.trim() ?? "",
    soundbites,
    text: start >= 0 ? text.slice(start, start + 8000) : text.slice(0, 8000),
  };
}

/** The speaker's name from a shotlist's "Name, Title, Body". */
export const speakerName = (who: string) => who.split(",")[0]?.trim() ?? who;

/** Whether a story may be used: no restrictions, an English soundbite. */
export function usable(s: UnifeedStory): string | null {
  if (!s.media) return "No video file on the page";
  if (s.restrictions && !/^none\b/i.test(s.restrictions)) return `Restrictions: ${s.restrictions}`;
  if (!s.soundbites.some((b) => /english/i.test(b.language))) return "No soundbite in English";
  return null;
}

export async function listStories(f: Fetch = fetch): Promise<UnifeedItem[]> {
  const res = await f(UNIFEED, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`UNifeed answered ${res.status}`);
  return parseList(await res.text()).filter((i) => isWorthy(i.title));
}

export async function fetchStory(id: string, f: Fetch = fetch): Promise<UnifeedStory> {
  const res = await f(assetUrl(id), { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`The story page answered ${res.status}`);
  return parseStory(await res.text());
}

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .match(/[a-z0-9']+/g) ?? [];

type W = { word: string; start: number; end: number };

/** Where each English soundbite begins among Whisper's words: the index of
 *  its first word, with the speaker's name from the shotlist. Soundbites not
 *  found (misheard, or cut by UNifeed's editor) are left unnamed. */
export function speakerStarts(ws: W[], soundbites: Soundbite[]): Map<number, string> {
  const flat: Array<{ w: string; at: number }> = [];
  ws.forEach((x, i) => {
    for (const w of words(x.word)) flat.push({ w, at: i });
  });
  const out = new Map<number, string>();
  let from = 0;
  for (const b of soundbites.filter((x) => /english/i.test(x.language))) {
    const head = words(b.text).slice(0, 4);
    if (head.length < 3) continue;
    for (let i = from; i <= flat.length - head.length; i++) {
      const hits = head.filter((w, k) => flat[i + k]?.w === w).length;
      if (hits >= head.length - 1) {
        out.set(flat[i]?.at ?? 0, speakerName(b.who));
        from = i + head.length;
        break;
      }
    }
  }
  return out;
}

/** Whisper's words as caption lines of about a phrase, in the recording's
 *  own seconds; a line breaks where a speaker begins, and that line opens
 *  ">> Name: ", so the turns are read as the Senate's and the Fed's are. */
export function wordsToCues(ws: W[], starts: Map<number, string> = new Map()): Cue[] {
  const out: Cue[] = [];
  let cur: W[] = [];
  let who: string | null = null;
  const flush = () => {
    const a = cur[0];
    const z = cur[cur.length - 1];
    if (a && z) {
      const text = cur
        .map((w) => w.word.trim())
        .join(" ")
        .replace(/\s+([,.;:?!])/g, "$1");
      out.push({ t: a.start, end: z.end, text: who ? `>> ${who}: ${text}` : text });
    }
    cur = [];
    who = null;
  };
  ws.forEach((w, i) => {
    const prev = cur[cur.length - 1];
    if (starts.has(i) || (prev && w.start - prev.end > 0.8)) flush();
    if (starts.has(i)) who = starts.get(i) ?? null;
    cur.push(w);
    const len = cur.map((x) => x.word.trim()).join(" ").length;
    if (len >= 60 || (/[.?!]$/.test(w.word.trim()) && cur.length >= 5)) flush();
  });
  flush();
  return dropRepeats(out);
}

const norm = (t: string) =>
  t
    .replace(/^>> [^:]+: /, "")
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Whisper sometimes loops on one sentence (2026-12-10: "And so this is a
 *  completely different view from day one" seventeen times at one moment of
 *  a CPAC press conference, "Thank you very much" twenty-five times at its
 *  end), which would reach the burned captions. A line the same as the one
 *  before it is dropped, and a line that is one phrase said twice keeps one. */
/** A phrase of two words or more said three times or more in a row, once. */
export function loopsOnce(text: string): string {
  return text.replace(/(^|\s)(\S+(?:\s+\S+){1,11}?)(?:\s+\2(?=\s|$)){2,}/gi, "$1$2");
}

export function dropRepeats(cues: Cue[]): Cue[] {
  const out: Cue[] = [];
  for (const raw of cues) {
    // A phrase looped three times or more inside one line (2026-12-14:
    // "I'm going to go ahead and" seventy times in Carney's G20 remarks)
    // is said once.
    const c = { ...raw, text: loopsOnce(raw.text) };
    const twice = /^(.{12,}?)[,.]?\s+(?:and\s+)?\1([.,!?]?)$/i.exec(
      c.text.replace(/^>> [^:]+: /, ""),
    );
    const text = twice
      ? `${c.text.startsWith(">> ") ? (c.text.match(/^>> [^:]+: /)?.[0] ?? "") : ""}${twice[1]}${twice[2] ?? ""}`
      : c.text;
    const prev = out[out.length - 1];
    if (prev && norm(prev.text) === norm(text)) {
      prev.end = Math.max(prev.end, c.end);
      continue;
    }
    out.push({ ...c, text });
  }
  return out;
}

/** The line under a UNifeed clip. */
export const UNIFEED_NOTE =
  "Video from UNifeed, the United Nations' free news footage service, which lists this story with no restrictions on its use. The words above were transcribed by machine from the video's sound and can contain errors; speakers are named from UNifeed's shotlist.";
