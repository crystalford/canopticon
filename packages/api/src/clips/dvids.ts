// The Pentagon, from DVIDS (2026-12-09, after the European Parliament turned
// out to answer automated requests with a bot check). DVIDS is the US
// Department of War's own media service: its War.gov unit has a public RSS
// feed of everything it posts, and each video page carries a direct MP4 and
// a timed WebVTT caption file. The captions are made by machine and name no
// speakers, so a recording is one run of text and the editor works out who
// is speaking from what is said.
//
// Terms: every DVIDS page marks the item "Public domain", as a work of the
// US government.

import type { Cue } from "./parlvu";
import { parseVtt } from "./un";

type Fetch = typeof fetch;

export const DVIDS = "https://www.dvidshub.net";
/** The War.gov unit (the Office of the Secretary and the press office). */
export const DVIDS_FEED = `${DVIDS}/rss/unit/66`;
const UA = "Mozilla/5.0 (compatible; CanopticonClipper/1.0; +https://canopticon.com/about)";

export interface DvidsItem {
  /** The video's number, "1031888". */
  id: string;
  title: string;
  /** YYYY-MM-DD, Ottawa time. */
  day: string;
  url: string;
}

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

const ottawa = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The videos in the feed (its pictures and webcast pages left out). */
export function parseFeed(xml: string): DvidsItem[] {
  const out: DvidsItem[] = [];
  const seen = new Set<string>();
  for (const block of xml.split(/<item\b/).slice(1)) {
    const link = /<link>\s*([^<]+?)\s*<\/link>/.exec(block)?.[1] ?? "";
    const id = /dvidshub\.net\/video\/(\d+)\//.exec(link)?.[1];
    const title = /<title>([\s\S]*?)<\/title>/.exec(block)?.[1];
    const date = /<pubDate>([^<]+)<\/pubDate>/.exec(block)?.[1];
    const t = date ? Date.parse(date) : Number.NaN;
    if (!id || !title || Number.isNaN(t) || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, title: decode(title), day: ottawa.format(new Date(t)), url: decode(link) });
  }
  return out;
}

/** A video worth reading: someone speaking at length (a briefing, a speech,
 *  testimony, a press conference, an interview), not a ceremony, a montage
 *  or footage without a speaker. */
export const isWorthy = (title: string) =>
  /\b(briefing|press conference|news conference|media availability|speaks|remarks|testif\w*|hearing|interview|address(?:es)?|town hall|delivers)\b/i.test(
    title,
  ) && !/\b(ceremony|b-roll|broll|montage|reflective moments|pep rally|week \d+)\b/i.test(title);

/** The machine captions put a space before every stop ("everyone ."). */
export const tidyCaption = (s: string) =>
  s
    .replace(/\s+([.,?!;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

/** A video page's title and its MP4. */
export function parsePage(html: string): { title: string | null; media: string | null } {
  const title = /<title>\s*(?:DVIDS\s*-\s*Video\s*-\s*)?([^<]+?)\s*<\/title>/.exec(html)?.[1];
  const media = /https:\/\/[a-z0-9.-]+\.cloudfront\.net\/video\/[^"'\s]+?\.mp4/.exec(html)?.[0];
  return { title: title ? decode(title) : null, media: media ?? null };
}

export async function listVideos(f: Fetch = fetch): Promise<DvidsItem[]> {
  const res = await f(DVIDS_FEED, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`DVIDS answered ${res.status}`);
  return parseFeed(await res.text()).filter((v) => isWorthy(v.title));
}

export interface DvidsRecording {
  title: string;
  day: string;
  media: string;
  cues: Cue[];
}

/** A video's MP4 and captions, or why it cannot be read yet. */
export async function fetchVideo(
  v: Pick<DvidsItem, "id" | "title" | "day">,
  f: Fetch = fetch,
): Promise<DvidsRecording | { wait: string }> {
  const page = await f(`${DVIDS}/video/${v.id}`, { headers: { "user-agent": UA } });
  if (!page.ok) return { wait: `The video page answered ${page.status}` };
  const { title, media } = parsePage(await page.text());
  if (!media) return { wait: "No video file on the page yet" };
  const cc = await f(`${DVIDS}/video/closedcaption/id/${v.id}`, { headers: { "user-agent": UA } });
  if (!cc.ok) return { wait: `The captions answered ${cc.status}` };
  const body = await cc.text();
  if (!body.startsWith("WEBVTT")) return { wait: "No captions yet" };
  const cues = parseVtt(body)
    .map((c) => ({ ...c, text: tidyCaption(c.text) }))
    .filter((c) => c.text);
  if (cues.length < 40) return { wait: "The captions are too short" };
  return { title: title ?? v.title, day: v.day, media, cues };
}

/** The line under a Pentagon clip. */
export const DVIDS_NOTE =
  "Video and captions from DVIDS, the US Department of War's media service. As a work of the US government it is in the public domain. The words above are DVIDS's machine captions, which can contain errors and do not name the speakers.";
