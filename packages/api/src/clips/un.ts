// The UN Security Council, from UN Web TV (2026-12-09, the author's ask to go
// beyond Parliament to US and world sources that work the way ParlVU does).
// UN Web TV lists each meeting with its video on Kaltura (partner 2503451); a
// meeting is a live entry whose recording (`recordedEntryId`) carries an HLS
// stream with every interpretation channel as an audio track (the cutter takes
// the first, so English is asked for) and an English transcript
// made live by machine. The transcript names no speakers, but the President
// gives the floor by name ("I now give the floor to the representative of
// France."), so each of those starts a turn (`markUnTurns`).
//
// Terms: UN Web TV's material may be used for news with credit; statements
// in other languages are heard through the UN's own English interpretation.

import type { Cue } from "./parlvu";

type Fetch = typeof fetch;

export const UNTV = "https://webtv.un.org";
const PARTNER = "2503451";
const KALTURA = "https://cdnapisec.kaltura.com";
const UA = "Mozilla/5.0 (compatible; CanopticonClipper/1.0; +https://canopticon.com/about)";
export const UN_LIST = `${UNTV}/en/search/categories/meetings-events/security-council`;

export interface UnAsset {
  /** The Kaltura entry, "1_5oysfcw4". */
  entry: string;
  title: string;
  /** YYYY-MM-DD */
  day: string;
  url: string;
}

/** A whole meeting's title, as against one speaker's clip of it
 *  ("Name (Office) on peace and security in Africa - Security Council,
 *  10286th meeting"). */
export const isMeeting = (title: string) =>
  /- Security Council, \d+(?:st|nd|rd|th) meeting$/.test(title) && !/\) on /.test(title);

/** The assets a UN Web TV listing shows: entry, full title (the picture's
 *  alt text; the heading is cut short), day and page. */
export function parseListing(html: string): UnAsset[] {
  const out: UnAsset[] = [];
  const seen = new Set<string>();
  for (const block of html.split(/<article\b/).slice(1)) {
    const entry = /entry_id\/(1_[a-z0-9]+)/.exec(block)?.[1];
    const href = /href="(\/en\/asset\/[^"]+)"/.exec(block)?.[1];
    const alt = /alt="([^"]+)"/.exec(block)?.[1];
    const day = /<time datetime="(\d{4}-\d{2}-\d{2})/.exec(block)?.[1];
    if (!entry || !href || !alt || !day || seen.has(entry)) continue;
    seen.add(entry);
    out.push({ entry, title: decode(alt), day, url: `${UNTV}${href}` });
  }
  return out;
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

export async function listMeetings(f: Fetch = fetch): Promise<UnAsset[]> {
  const res = await f(UN_LIST, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`UN Web TV answered ${res.status}`);
  return parseListing(await res.text()).filter((a) => isMeeting(a.title));
}

async function session(f: Fetch): Promise<string> {
  const res = await f(
    `${KALTURA}/api_v3/service/session/action/startWidgetSession?widgetId=_${PARTNER}&format=1`,
    { headers: { "user-agent": UA } },
  );
  const ks = ((await res.json()) as { ks?: string }).ks;
  if (!ks) throw new Error("Kaltura gave no session");
  return ks;
}

async function api<T>(f: Fetch, ks: string, path: string): Promise<T> {
  const res = await f(`${KALTURA}/api_v3/service/${path}&format=1&ks=${encodeURIComponent(ks)}`, {
    headers: { "user-agent": UA },
  });
  if (!res.ok) throw new Error(`Kaltura answered ${res.status}`);
  return (await res.json()) as T;
}

/** The stream to cut from: Kaltura's own address for the entry, which answers
 *  each time with freshly signed parts. English is asked for by name: it is
 *  usually first and is not always. The meeting on Cuba of 29 December 2026
 *  listed Russian first, and its clips would have been in Russian. */
export const streamFor = (entry: string) =>
  `${KALTURA}/p/${PARTNER}/sp/${PARTNER}00/playManifest/entryId/${entry}/defaultAudioLang/en/format/applehttp/protocol/https/a.m3u8`;

/** The same, asked for by its parts: the largest picture, and the interpreter's
 *  English. Once the UN has finished with a meeting the room's own sound is
 *  often in the list too, first and also called English (the meeting on Cuba,
 *  2026-12-29), so of two the one kept with the other languages is taken. Null
 *  when the list cannot be read. Pure. */
export function partsOf(master: string): string[] | null {
  const lines = master.split("\n");
  const sound = lines.flatMap((l) => {
    if (!l.startsWith("#EXT-X-MEDIA:TYPE=AUDIO")) return [];
    const lang = /LANGUAGE="(\w+)"/.exec(l)?.[1];
    const m = /\/v\/(\d+)\/[^"]*?flavorId\/(\w+)/.exec(l);
    return lang && m ? [{ lang, v: m[1], id: m[2] as string }] : [];
  });
  const picture = lines
    .flatMap((l, i) => {
      const w = /RESOLUTION=(\d+)x/.exec(l)?.[1];
      const id = /flavorId\/(\w+)/.exec(lines[i + 1] ?? "")?.[1];
      return w && id ? [{ w: Number(w), id }] : [];
    })
    .sort((a, b) => b.w - a.w)[0];
  const en = sound.filter((x) => x.lang === "en");
  const others = sound.find((x) => x.lang !== "en")?.v;
  const voice = en.find((x) => x.v === others) ?? en[0];
  return picture && voice ? [picture.id, voice.id] : null;
}
async function streamOf(entry: string, f: Fetch): Promise<string> {
  const url = streamFor(entry);
  const res = await f(url, { headers: { "user-agent": UA } }).catch(() => null);
  const got = res?.ok ? partsOf(await res.text()) : null;
  return got
    ? `${KALTURA}/p/${PARTNER}/sp/${PARTNER}00/playManifest/entryId/${entry}/flavorIds/${got.join(",")}/format/applehttp/protocol/https/a.m3u8`
    : url;
}

const stamp = (s: string): number => s.split(":").reduce((acc, n) => acc * 60 + Number(n), 0);

export function parseVtt(vtt: string): Cue[] {
  const out: Cue[] = [];
  for (const block of vtt.replace(/\r/g, "").split(/\n\n+/)) {
    const lines = block.split("\n");
    const i = lines.findIndex((l) => l.includes("-->"));
    const m = /([\d:.]+)\s*-->\s*([\d:.]+)/.exec(lines[i] ?? "");
    if (i < 0 || !m) continue;
    const text = lines
      .slice(i + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (text) out.push({ t: stamp(m[1] ?? "0"), end: stamp(m[2] ?? "0"), text });
  }
  return out;
}

/** Who the President gave the floor to, as a name for the turn
 *  ("the representative of the Russian Federation" → "Representative of the
 *  Russian Federation"; "His Excellency, Mr. Stavros Lambrinidis, head of …"
 *  → "Mr. Stavros Lambrinidis"). Commas end it: a turn's name has none. */
export function floorName(raw: string): string | null {
  let s = raw
    .trim()
    .replace(/^(?:his|her) excellency,?\s*/i, "")
    .split(",")[0]
    ?.trim();
  if (!s) return null;
  s = s.replace(/^the representative of\b/i, "Representative of");
  s = s.charAt(0).toUpperCase() + s.slice(1);
  if (s.length > 50) s = s.slice(0, 50).replace(/\s+\S*$/, "");
  return /^[A-Z][\w.'’ -]{2,50}$/.test(s) ? s : null;
}

const GIVE =
  /(?:I thank (?:(?:Mr|Mrs|Ms|Dr)\.\s+|[^.]){0,90}? for (?:the|his|her|their) (?:statement|briefing)s?\.\s+)?I (?:now )?(?:give|call on|invite)\b[^.]{0,20}?\bfloor to\s+((?:(?:Mr|Mrs|Ms|Dr|St)\.\s+|[^.])+?)\.(?=\s|$)/gi;

/** Turn marks where the President gives the floor: ">> The President: " at
 *  the thanks or the giving, and ">> <who>: " where that sentence ends. */
export function markUnTurns(cues: Cue[]): Cue[] {
  const starts: number[] = [];
  let full = "";
  for (const c of cues) {
    starts.push(full.length);
    full += `${c.text} `;
  }
  const inserts: Array<{ at: number; text: string }> = [];
  for (const m of full.matchAll(GIVE)) {
    const name = floorName(m[1] ?? "");
    if (!name || m.index === undefined) continue;
    inserts.push({ at: m.index, text: ">> The President: " });
    inserts.push({ at: m.index + m[0].length, text: ` >> ${name}: ` });
  }
  const out = cues.map((c) => ({ ...c }));
  for (const ins of inserts.sort((a, b) => b.at - a.at)) {
    let i = starts.length - 1;
    while (i > 0 && (starts[i] ?? 0) > ins.at) i--;
    const c = out[i];
    if (!c) continue;
    const local = Math.min(c.text.length, ins.at - (starts[i] ?? 0));
    c.text = `${c.text.slice(0, local)}${ins.text}${c.text.slice(local)}`
      .replace(/\s+/g, " ")
      .trim();
  }
  return out;
}

export interface UnRecording {
  title: string;
  day: string;
  media: string;
  cues: Cue[];
}

/** A meeting's recording and transcript, or why it cannot be read yet. */
export async function fetchMeeting(
  a: Pick<UnAsset, "entry" | "title" | "day">,
  f: Fetch = fetch,
): Promise<UnRecording | { wait: string }> {
  const ks = await session(f);
  const e = await api<{ recordedEntryId?: string; name?: string; type?: number }>(
    f,
    ks,
    `baseentry/action/get?entryId=${a.entry}`,
  );
  // A live entry plays its recording; an uploaded one is its own.
  const rec = e.type === 7 ? e.recordedEntryId : a.entry;
  if (!rec) return { wait: "No recording yet" };
  const caps = await api<{
    objects?: Array<{ id: string; languageCode?: string; format?: string }>;
  }>(f, ks, `caption_captionasset/action/list?filter:entryIdEqual=${rec}`);
  const en = (caps.objects ?? []).find((o) => o.languageCode === "en");
  if (!en) return { wait: "No English transcript yet" };
  const url = await api<string>(f, ks, `caption_captionasset/action/getUrl?id=${en.id}`);
  const vtt = await f(String(url), { headers: { "user-agent": UA } });
  if (!vtt.ok) return { wait: `The transcript answered ${vtt.status}` };
  const body = await vtt.text();
  if (!body.startsWith("WEBVTT")) return { wait: "The transcript is not WebVTT" };
  const cues = markUnTurns(parseVtt(body));
  if (cues.length < 40) return { wait: "The transcript is too short yet" };
  return { title: e.name ?? a.title, day: a.day, media: await streamOf(rec, f), cues };
}

/** The line under a UN clip. */
export const UN_NOTE =
  "Video from UN Web TV, used for news reporting with credit. The words above are UN Web TV's machine transcript of the English channel, which can contain errors; statements made in other languages are heard through the UN's English interpretation.";
