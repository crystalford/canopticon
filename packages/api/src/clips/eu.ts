// The European Commission (2026-12-09, the author's "okay, sure" after a look
// for footage beyond the legislatures, "but the quality then has to be
// high"): its Audiovisual Service publishes every press conference and
// press statement under CC BY 4.0 (credit "© European Union", changes
// indicated, meaning not distorted). The service's own media API lists the
// videos and gives each one's files: `1080p-qaa.mp4` is the video with the
// room's own sound. There are no transcripts, so a press conference is
// transcribed with Whisper (in watch.ts), English speech only. Held to the
// high bar for everything outside the House.

type Fetch = typeof fetch;

export const EU_API = "https://8hwk2cyeyb.execute-api.eu-west-1.amazonaws.com/parrotfish-prod";
export const EU_PAGE = "https://audiovisual.ec.europa.eu/en/media/video";
const UA = "canopticon-clipper/1.0 (+https://canopticon.com)";

interface Lang {
  language: string;
  content: string;
}

export interface EuItem {
  /** "I-299254" */
  reference: string;
  title: string;
  summary: string;
  /** YYYY-MM-DD, from the recording's start. */
  day: string;
  seconds: number;
  /** Listed as the European Union's, under CC BY. */
  open: boolean;
}

export interface EuVideo {
  title: string;
  /** The video with the room's own sound. */
  media: string | null;
  seconds: number;
}

const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const english = (xs: Lang[] | undefined) =>
  plain(xs?.find((x) => x.language === "EN")?.content ?? xs?.[0]?.content ?? "");

/** One search result as the clipper needs it. */
export function itemOf(r: Record<string, unknown>): EuItem {
  const holders =
    ((r.copyright as { holders?: Lang[] } | undefined)?.holders ?? []).map((h) => h.content) ?? [];
  const start = String(r.startDateTime ?? "");
  return {
    reference: String(r.reference ?? ""),
    title: english(r.titles as Lang[]),
    summary: english(r.summaries as Lang[]),
    day: start.slice(0, 10),
    seconds: Math.round(Number(r.duration ?? 0)),
    open:
      holders.some((h) => /european union/i.test(h)) &&
      Array.isArray(r.ccBy) &&
      (r.ccBy as unknown[]).length > 0,
  };
}

/** A press conference, statement, read-out or briefing of some length; not
 *  a ceremony, a panel or a test upload. */
export const isWorthy = (it: Pick<EuItem, "title" | "seconds">) =>
  /\b(press conference|press statements?|midday briefing|read-?out|press point|doorstep)\b/i.test(
    it.title,
  ) &&
  !/^test\b/i.test(it.title) &&
  it.seconds >= 180;

/** The same press conference is listed whole and in chapters: keep the
 *  longest of each title and day. */
export function longestOf(items: EuItem[]): EuItem[] {
  const best = new Map<string, EuItem>();
  for (const it of items) {
    const k = `${it.day}|${it.title.toLowerCase()}`;
    const had = best.get(k);
    if (!had || it.seconds > had.seconds) best.set(k, it);
  }
  return [...best.values()];
}

export async function listVideos(f: Fetch = fetch): Promise<EuItem[]> {
  const res = await f(`${EU_API}/media/search?mediaType=VIDEO&size=60`, {
    headers: { "user-agent": UA, accept: "application/json" },
  });
  if (!res.ok) throw new Error(`The Commission's media search answered ${res.status}`);
  const body = (await res.json()) as { items?: Array<Record<string, unknown>> };
  return longestOf((body.items ?? []).map(itemOf).filter((i) => i.reference && isWorthy(i)));
}

/** A video's file with the room's own sound, from its media record. */
export function videoOf(r: Record<string, unknown>): EuVideo {
  const sets = (r.hls as Array<{ videos?: Array<{ url?: string }> }> | undefined) ?? [];
  let media: string | null = null;
  for (const s of sets)
    for (const v of s.videos ?? [])
      if (!media && v.url && /\/1080p-qaa\.mp4$/.test(v.url)) media = v.url;
  return {
    title: english(r.titles as Lang[]),
    media,
    seconds: Math.round(Number(r.duration ?? 0)),
  };
}

export async function fetchVideo(reference: string, f: Fetch = fetch): Promise<EuVideo> {
  const res = await f(
    `${EU_API}/media?reference=${encodeURIComponent(reference)}&withChapters=true`,
    {
      headers: { "user-agent": UA, accept: "application/json" },
    },
  );
  if (!res.ok) throw new Error(`The Commission's media record answered ${res.status}`);
  return videoOf((await res.json()) as Record<string, unknown>);
}

const ENGLISH = new Set(
  "the and of to is that in it we this for are be with have on not as will our you they i what but at by from has there can which very also would all about more an was do been".split(
    " ",
  ),
);

/** The share of a transcript's words that are common English words. */
export function englishWordShare(text: string): number {
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  if (words.length < 8) return 0;
  return words.filter((w) => ENGLISH.has(w)).length / words.length;
}

/** The line under a Commission clip: the credit CC BY 4.0 asks for. */
export const EU_NOTE =
  "Video © European Union, 2026, from the European Commission's Audiovisual Service, licensed under CC BY 4.0; cut, captioned and titled by Canopticon. The words above were transcribed by machine from the video's sound (English speech only) and can contain errors.";
