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

export const eventUrl = (id: string, date = "20260101") =>
  `${PARLVU}/Harmony/en/PowerBrowser/PowerBrowserV2/${date}/-1/${id}`;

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
  return urls.find((u) => /_VH\.mp4/.test(u)) ?? urls[0] ?? null;
}

/** "…_10-01-12_VH.mp4" → seconds since midnight, and the day from the path. */
export function recordingStart(url: string): { day: string; s: number } | null {
  const m = /\/(\d{4}-\d{2}-\d{2})\/[^/]*_(\d{2})-(\d{2})-(\d{2})_V[HL]\.mp4/.exec(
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
export function parseEventPage(page: string, id: string): Recording | { wait: string } {
  const streams = jsonAfter(page, /var availableStreams\s*=\s*/) as StreamRow[] | undefined;
  const media = streams ? archivedStream(streams) : null;
  if (!media) return { wait: "no archived recording yet" };
  const start = recordingStart(media);
  if (!start) return { wait: "recording start time not found in the stream address" };
  const cc = jsonAfter(page, /\n\s*ccItems\s*:\s*/) as { en?: CcRow[] } | undefined;
  const cues = toCues(cc?.en ?? [], start.day, start.s);
  if (cues.length < 20) return { wait: "no English captions" };
  const title = /"TITLE":\{"id":"\d+","text":"([^"]*)"/.exec(page)?.[1] ?? `ParlVU ${id}`;
  return { id, title: decode(title), day: start.day, media, cues };
}

export async function listToday(f: typeof fetch = fetch): Promise<ParlEvent[]> {
  const res = await get(`${PARLVU}/Harmony/en/`, f);
  if (!res.ok) throw new Error(`ParlVU answered ${res.status}`);
  return parseEventList(await res.text());
}

export async function fetchRecording(
  id: string,
  f: typeof fetch = fetch,
): Promise<Recording | { wait: string }> {
  const res = await get(eventUrl(id), f);
  if (!res.ok) return { wait: `ParlVU answered ${res.status}` };
  return parseEventPage(await res.text(), id);
}

export const UA = "Mozilla/5.0 (compatible; CanopticonClipper/1.0; +https://canopticon.com/about)";

/** An event's title without reading its whole page (pages run to several
 *  megabytes; the title is near the top). Null when there is no event. */
export async function peekTitle(id: string, f: typeof fetch = fetch): Promise<string | null> {
  const res = await get(eventUrl(id), f);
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
