// ParlVU, the House of Commons' own video site (2026-12-08, the clipper).
//
// Its front page lists the day's sittings and committee meetings with their
// status. Each event page (/Harmony/en/PowerBrowser/PowerBrowserV2/<date>/-1/<id>)
// carries everything the clipper needs, in the page itself:
//   - `availableStreams`: HLS playlists; once the event has ended they point
//     into /archives/, and the file name ends in the clock time the recording
//     starts at (…_10-01-12_VH.mp4 = 10:01:12, Ottawa time);
//   - `dataModel.ccItems.en`: the English closed captions, one short line per
//     item, with wall-clock Begin and End in the same Ottawa time.
// So a caption's place in the recording is its Begin minus the start clock.
// No transcription is needed and nothing here calls a model.
//
// The Speaker's permission covers reproducing House and committee proceedings
// "in whole or in part and in any medium" if the reproduction is accurate and
// not presented as official, and not for financial gain
// (ourcommons.ca/en/important-notices).

export const PARLVU = "https://parlvu.parl.gc.ca";
/** The Senate's own video site (2026-12-08): the same platform, the same
 *  pages, archived streams and closed captions. Its captions name each
 *  speaker at the start of a line ("Hon. Tony Loffreda:", "Senator Burey:",
 *  "The Chair:") with no ">>", and mark French with "(French follows -
 *  Interpretation)" until "(Following French)". The Senate's permission to
 *  reproduce its proceedings has the House's terms: accurate, not presented
 *  as official, not for financial gain (sencanada.ca/en/intellectual-property). */
export const SENVU = "https://senparlvu.parl.gc.ca";

export type Chamber = "commons" | "senate";
export const HOST: Record<Chamber, string> = { commons: PARLVU, senate: SENVU };
/** The clip_sources.source for each chamber, and back. */
export const SOURCE_OF: Record<Chamber, string> = { commons: "parlvu", senate: "senvu" };
export const chamberOf = (source: string): Chamber | null =>
  source === "parlvu" ? "commons" : source === "senvu" ? "senate" : null;

export interface ParlEvent {
  id: string;
  /** YYYYMMDD as ParlVU writes it. */
  date: string;
  title: string;
  /** "Not Started", "In Progress", "Ended", "Adjourned"… as shown. */
  status: string;
}

export interface Cue {
  /** Seconds from the start of the recording. */
  t: number;
  end: number;
  text: string;
}

export interface Recording {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  day: string;
  /** The archived HD stream with English audio (the floor, interpreted). */
  media: string;
  cues: Cue[];
  /** Spans (in seconds, like the cues) spoken in French on the floor, so
   *  heard in English through the interpreter. */
  french: Span[];
}

export interface Span {
  from: number;
  to: number;
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

/** Today's events from ParlVU's front page (the "Today" list). */
export function parseEventList(html: string): ParlEvent[] {
  const t = html.replace(/\s+/g, " ");
  const out: ParlEvent[] = [];
  const seen = new Set<string>();
  const re =
    /href="\/Harmony\/en\/PowerBrowser\/PowerBrowserV2\/(\d{8})\/-1\/(\d+)" title="([^"]*)".{0,700}?class="eventStatus [A-Za-z]*">([^<]*)</g;
  for (const m of t.matchAll(re)) {
    const id = m[2] ?? "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, date: m[1] ?? "", title: decode(m[3] ?? ""), status: decode(m[4] ?? "") });
  }
  return out;
}

export const eventUrl = (id: string, date = "20260101", chamber: Chamber = "commons") =>
  `${HOST[chamber]}/Harmony/en/PowerBrowser/PowerBrowserV2/${date}/-1/${id}`;

/** Seconds since midnight for "HH:MM:SS(.fff)". */
const clock = (hms: string): number => {
  const [h, m, s] = hms.split(":").map(Number);
  return (h ?? 0) * 3600 + (m ?? 0) * 60 + (s ?? 0);
};

/** One JSON value that starts right after `marker` in the page. */
function jsonAfter(page: string, marker: RegExp): unknown {
  const m = marker.exec(page);
  if (!m) return undefined;
  const start = m.index + m[0].length;
  const open = page[start];
  if (open !== "[" && open !== "{") return undefined;
  const close = open === "[" ? "]" : "}";
  // Walk to the matching bracket, skipping strings.
  let depth = 0;
  let inStr = false;
  for (let i = start; i < page.length; i++) {
    const ch = page[i];
    if (inStr) {
      if (ch === "\\") i++;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(page.slice(start, i + 1));
        } catch {
          return undefined;
        }
      }
    }
  }
  return undefined;
}

interface StreamRow {
  Url?: string;
  AudioOnly?: boolean;
}

/** The archived English HD stream, or the 750 one when HD is missing. */
export function archivedStream(streams: StreamRow[]): string | null {
  const urls = streams
    .filter((s) => !s.AudioOnly && typeof s.Url === "string")
    .map((s) => s.Url as string)
    .filter((u) => u.includes("/archives/") && /wowzalanguage=eng/.test(u));
  return urls.find((u) => /_VH\d?\.mp4/.test(u)) ?? urls[0] ?? null;
}

/** "…_10-01-12_VH.mp4" → seconds since midnight, and the day from the path.
 *  Recordings from 2025 end "_VH2.mp4" (found 2026-12-14 cutting a June
 *  2025 Question Period answer). */
export function recordingStart(url: string): { day: string; s: number } | null {
  const m = /\/(\d{4}-\d{2}-\d{2})\/[^/]*_(\d{2})-(\d{2})-(\d{2})_V[HL]\d?\.mp4/.exec(
    decodeURIComponent(url),
  );
  if (!m) return null;
  return { day: m[1] ?? "", s: clock(`${m[2]}:${m[3]}:${m[4]}`) };
}

interface CcRow {
  Begin?: string;
  End?: string;
  Content?: string;
}

export function toCues(rows: CcRow[], day: string, startS: number): Cue[] {
  const out: Cue[] = [];
  for (const r of rows) {
    if (!r.Begin || !r.Content) continue;
    // Captions past midnight carry the next day's date.
    const bDay = r.Begin.slice(0, 10);
    const extra = bDay > day ? 86400 : 0;
    const t = clock(r.Begin.slice(11)) + extra - startS;
    const eDay = (r.End ?? r.Begin).slice(0, 10);
    const end = clock((r.End ?? r.Begin).slice(11)) + (eDay > day ? 86400 : 0) - startS;
    const text = r.Content.replace(/\s+/g, " ").trim();
    if (!text || t < 0) continue;
    out.push({ t: Math.round(t * 100) / 100, end: Math.round(Math.max(t, end) * 100) / 100, text });
  }
  return out;
}

/** Everything the clipper needs from one event page, or the reason it can't
 *  be used yet. */
/** A Senate caption line that names its speaker ("Hon. Tony Loffreda:",
 *  "Senator Burey:  Sharon…", "The Chair:", "Hon. Senators:  Agreed.") gets
 *  the ">>" the House's captioners put before a new speaker, so one reader
 *  splits both chambers into turns. */
export function markSenateTurns(cues: Cue[]): Cue[] {
  const LABEL =
    /^(?:The Hon\. the (?:Acting )?Speaker(?: pro tempore)?|The (?:Acting |Deputy )?Chair|Hon\. [A-Z][^:]{1,60}|Some Hon\. Senators|Hon\. Senators|An Hon\. Senator|Senator [A-Z][^:]{1,40}|[A-Z][\w.'’-]+(?: [A-Za-z][\w.'’()-]*){0,6})\s*:(?:\s|$)/;
  return cues.map((c) =>
    LABEL.test(c.text) && !/^(note|re|nb)\s*:/i.test(c.text) ? { ...c, text: `>> ${c.text}` } : c,
  );
}

/** French on the Senate floor, as its captions mark it. */
export function senateFrenchSpans(cues: Cue[]): Span[] {
  const out: Array<{ s: { t: number }; to: number }> = [];
  let from: number | null = null;
  for (const c of cues) {
    if (/french follows/i.test(c.text)) {
      if (from === null) from = c.t;
    } else if (/following french/i.test(c.text) && from !== null) {
      out.push({ s: { t: from }, to: c.t });
      from = null;
    }
  }
  if (from !== null) out.push({ s: { t: from }, to: cues[cues.length - 1]?.end ?? from });
  return mergeSpans(out);
}

/** Every span either chamber's English captions mark as French. */
export const markedFrench = (cues: Cue[]): Span[] =>
  unionSpans(interpretedSpans(cues), senateFrenchSpans(cues));

export function parseEventPage(
  page: string,
  id: string,
  chamber: Chamber = "commons",
): Recording | { wait: string } {
  const streams = jsonAfter(page, /var availableStreams\s*=\s*/) as StreamRow[] | undefined;
  const media = streams ? archivedStream(streams) : null;
  if (!media) return { wait: "no archived recording yet" };
  const start = recordingStart(media);
  if (!start) return { wait: "recording start time not found in the stream address" };
  // Older pages (2022 and before) keep the captions under "eng" and "fra".
  const cc = jsonAfter(page, /\n\s*ccItems\s*:\s*/) as
    | { en?: CcRow[]; fr?: CcRow[]; eng?: CcRow[]; fra?: CcRow[] }
    | undefined;
  const raw = toCues(cc?.en ?? cc?.eng ?? [], start.day, start.s);
  const cues = chamber === "senate" ? markSenateTurns(raw) : raw;
  if (cues.length < 20) return { wait: "no English captions" };
  // The Senate's French captions are marked differently; its English ones
  // say where the French is.
  const fr = chamber === "senate" ? [] : toCues(cc?.fr ?? cc?.fra ?? [], start.day, start.s);
  // Neither side's marks are complete (a captioner misses a speaker change
  // now and then), so a span either one marks counts: a missed English
  // moment costs a candidate; a missed French one costs the day's clip.
  const french = unionSpans(fr.length >= 20 ? frenchSpans(fr) : [], markedFrench(cues));
  const title = /"TITLE":\{"id":"\d+","text":"([^"]*)"/.exec(page)?.[1] ?? `ParlVU ${id}`;
  return { id, title: decode(title), day: start.day, media, cues, french };
}

/** Where the floor spoke French, read from the French captions: each
 *  speaker begins with "- ", and a speaker heard through the interpreter
 *  begins "(voix de l'interprète)", so a speaker without it spoke French. */
export function frenchSpans(fr: Cue[]): Span[] {
  const VOIX = /\(\s*voix de l['’]interpr[eè]te\s*\)/i;
  const segs: Array<{ t: number; french: boolean | null }> = [];
  for (const c of fr) {
    // A new speaker starts at "- ", and the interpreter's mark starts an
    // English speaker even where the dash was missed.
    const pieces = c.text.split(/(?:^|\s)-\s+(?=\S)|(?=\(\s*voix de l['’]interpr)/i);
    pieces.forEach((p, i) => {
      const text = p.trim();
      if (!text) return;
      const starts = i > 0 || /^-\s/.test(c.text) || VOIX.test(text.slice(0, 40));
      if (!starts) {
        // The first words on the page belong to a speaker who began earlier.
        if (!segs.length) segs.push({ t: c.t, french: null });
        return;
      }
      segs.push({ t: c.t, french: !VOIX.test(text.slice(0, 40)) });
    });
  }
  const last = fr[fr.length - 1]?.end ?? 0;
  return mergeSpans(
    segs.map((s, i) => ({ s, to: segs[i + 1]?.t ?? last })).filter((x) => x.s.french === true),
  );
}

/** The same from the English captions alone, when there are no French
 *  ones: "[Speaking French]" or "Voice of Interpreter" starts a span, and
 *  "[End of Interpretation]" or the next speaker not marked so ends it. */
export function interpretedSpans(cues: Cue[]): Span[] {
  const out: Array<{ s: { t: number }; to: number }> = [];
  let from: number | null = null;
  let lastMark = Number.NEGATIVE_INFINITY;
  // A mark inside the Speaker's own line ("The Speaker: [Speaking French]
  // (Voice of Interpreter): The Honourable Minister.") is the Speaker's
  // French, and ends with the next speaker however soon they start.
  let chairMark = false;
  let lastChair = Number.NEGATIVE_INFINITY;
  for (const c of cues) {
    if (/the speaker\s*:|the chair\s*:/i.test(c.text)) lastChair = c.t;
    const mark = /speaking french|voice of interpreter/i.test(c.text);
    const opens = />>/.test(c.text);
    const chairLine = opens
      ? /^\s*>>\s*the (speaker|chair)\s*:/i.test(c.text.slice(c.text.lastIndexOf(">>")))
      : c.t - lastChair < 3;
    if (mark) {
      if (opens && !chairLine && from !== null && chairMark) {
        // A new speaker heard through the interpreter, after the Speaker's.
        chairMark = false;
      }
      lastMark = c.t;
      if (from === null) from = c.t;
      if (chairLine) chairMark = true;
      continue;
    }
    const ends =
      /end of interpretation/i.test(c.text) || (opens && (chairMark || c.t - lastMark > 4));
    if (ends && from !== null) {
      out.push({ s: { t: from }, to: c.t });
      from = null;
      chairMark = false;
    }
  }
  if (from !== null) out.push({ s: { t: from }, to: cues[cues.length - 1]?.end ?? from });
  return mergeSpans(out);
}

export function unionSpans(a: Span[], b: Span[]): Span[] {
  return mergeSpans(
    [...a, ...b].sort((x, y) => x.from - y.from).map((x) => ({ s: { t: x.from }, to: x.to })),
  );
}

function mergeSpans(xs: Array<{ s: { t: number }; to: number }>): Span[] {
  const out: Span[] = [];
  for (const x of xs) {
    const prev = out[out.length - 1];
    if (prev && x.s.t - prev.to < 1) prev.to = Math.max(prev.to, x.to);
    else out.push({ from: x.s.t, to: x.to });
  }
  return out;
}

/** How much of [start, end] the floor spent in French. */
export function frenchShare(spans: Span[], start: number, end: number): number {
  if (end <= start) return 0;
  let n = 0;
  for (const s of spans) n += Math.max(0, Math.min(end, s.to) - Math.max(start, s.from));
  return n / (end - start);
}

export async function listToday(
  f: typeof fetch = fetch,
  chamber: Chamber = "commons",
): Promise<ParlEvent[]> {
  const res = await get(`${HOST[chamber]}/Harmony/en/`, f);
  if (!res.ok)
    throw new Error(`${chamber === "senate" ? "Senate ParlVU" : "ParlVU"} answered ${res.status}`);
  return parseEventList(await res.text());
}

export async function fetchRecording(
  id: string,
  f: typeof fetch = fetch,
  chamber: Chamber = "commons",
): Promise<Recording | { wait: string }> {
  const res = await get(eventUrl(id, undefined, chamber), f);
  if (!res.ok) return { wait: `ParlVU answered ${res.status}` };
  return parseEventPage(await res.text(), id, chamber);
}

export const UA = "Mozilla/5.0 (compatible; CanopticonClipper/1.0; +https://canopticon.com/about)";

/** An event's title without reading its whole page (pages run to several
 *  megabytes; the title is near the top). Null when there is no event. */
export async function peekTitle(
  id: string,
  f: typeof fetch = fetch,
  chamber: Chamber = "commons",
): Promise<string | null> {
  const res = await get(eventUrl(id, undefined, chamber), f);
  if (!res.ok || !res.body) return null;
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let seen = "";
  try {
    while (seen.length < 900_000) {
      const { done, value } = await reader.read();
      if (done) break;
      seen += dec.decode(value, { stream: true });
      const m = /"TITLE":\{"id":"\d+","text":"([^"]*)"/.exec(seen);
      if (m) return decode(m[1] ?? "");
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return null;
}

/** ParlVU answers 503 now and then; try twice more, a few seconds apart. */
async function get(url: string, f: typeof fetch): Promise<Response> {
  let res = await f(url, { headers: { "user-agent": UA } });
  for (let i = 0; i < 2 && (res.status === 503 || res.status === 502 || res.status === 429); i++) {
    await new Promise((r) => setTimeout(r, 2500 * (i + 1)));
    res = await f(url, { headers: { "user-agent": UA } });
  }
  return res;
}
