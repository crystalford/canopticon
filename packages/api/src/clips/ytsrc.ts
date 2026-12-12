// YouTube channels as clip sources (2026-12-11), read through the home
// downloader (homefetch.ts): the channel's free feed is read from the cloud,
// the video itself is fetched on the author's computer, then transcribed
// with Whisper (English speech only) and planned like CPAC's press
// conferences, under the bar for everything outside the House.
//
// Two kinds of channel:
// - Sources whose terms allow reuse with credit: the Prime Minister's
//   channel (pm.gc.ca's notices allow non-commercial reproduction with
//   credit) and the Bank of Canada (its terms allow use with credit, changes
//   indicated, no endorsement implied). Their cuts go on the site and out
//   like any clip, with the source named.
// - News outlets (CBC News, CTV News, Global News), which license nothing:
//   their cuts are made for the author's commentary only (fair dealing for
//   criticism and news reporting, CBC v. Conservative Party, 2021 FC 425).
//   A cut from them stays off the site and out of every lane; it is the
//   footage he records commentary over, and the commentary video is what
//   goes out, the outlet named.

export type YtSource = "pmo" | "boc" | "cbc" | "ctv" | "global";

export interface YtChannel {
  source: YtSource;
  channel: string;
  name: string;
  /** Cuts are for the author's commentary only, never posted bare. */
  commentary: boolean;
  /** Videos fetched a day from this channel, at most. */
  perDay: number;
}

export const YT_CHANNELS: readonly YtChannel[] = [
  {
    source: "pmo",
    channel: "UCyvEONnqE2Krm9Zi0LVvGmA",
    name: "Prime Minister of Canada",
    commentary: false,
    perDay: 3,
  },
  {
    source: "boc",
    channel: "UCY4EvEbIox0M4JuEsu5OKnQ",
    name: "Bank of Canada",
    commentary: false,
    perDay: 2,
  },
  {
    source: "cbc",
    channel: "UCuFFtHWoLl5fauMMD5Ww2jA",
    name: "CBC News",
    commentary: true,
    perDay: 2,
  },
  {
    source: "ctv",
    channel: "UCi7Zk9baY1tvdlgxIML8MXg",
    name: "CTV News",
    commentary: true,
    perDay: 2,
  },
  {
    source: "global",
    channel: "UChLtXXpo4Ge1ReTEboVvTDg",
    name: "Global News",
    commentary: true,
    perDay: 2,
  },
];

export const YT_SOURCES = new Set<string>(YT_CHANNELS.map((c) => c.source));
export const COMMENTARY_ONLY = new Set<string>(
  YT_CHANNELS.filter((c) => c.commentary).map((c) => c.source),
);
export const channelOf = (source: string) => YT_CHANNELS.find((c) => c.source === source);

/** The seconds read from a fetched video, at most. */
export const YT_MAX_S = 2700;

export interface YtVideo {
  id: string;
  title: string;
  published: string;
  day: string;
  description: string;
  url: string;
}

const unxml = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();

/** A channel's feed (its latest 15 uploads) as videos. */
export function parseFeed(xml: string, ottawaDay: (d: Date) => string): YtVideo[] {
  const out: YtVideo[] = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1] ?? "";
    const id = /<yt:videoId>([\w-]{11})<\/yt:videoId>/.exec(e)?.[1];
    const title = unxml(/<title>([\s\S]*?)<\/title>/.exec(e)?.[1] ?? "");
    const published = /<published>([^<]+)<\/published>/.exec(e)?.[1] ?? "";
    if (!id || !title || !published) continue;
    out.push({
      id,
      title,
      published,
      day: ottawaDay(new Date(published)),
      description: unxml(/<media:description>([\s\S]*?)<\/media:description>/.exec(e)?.[1] ?? ""),
      url: `https://www.youtube.com/watch?v=${id}`,
    });
  }
  return out;
}

export async function listChannel(
  ch: YtChannel,
  ottawaDay: (d: Date) => string,
  f: typeof fetch = fetch,
): Promise<YtVideo[]> {
  const res = await f(`https://www.youtube.com/feeds/videos.xml?channel_id=${ch.channel}`);
  if (!res.ok) throw new Error(`${ch.name}'s feed answered ${res.status}`);
  return parseFeed(await res.text(), ottawaDay);
}

/** Worth fetching by its title: no Shorts, trailers or teasers. */
export function isWorthy(v: Pick<YtVideo, "title">): boolean {
  return (
    !/#shorts?\b|\btrailer\b|\bteaser\b|\bpromo\b|\bcoming up\b|\bLIVE NOW\b/i.test(v.title) &&
    !looksFrench(v.title)
  );
}

/** A French title (the Bank of Canada and the Prime Minister post each
 *  video in both languages; only English speech is transcribed, so the
 *  French one is never worth downloading): two or more French function
 *  words a title in English does not carry. */
export function looksFrench(title: string): boolean {
  const hits = title.match(
    /(?:^|[\s'’])(nous|avons|vous|le|la|les|des|du|une|pour|avec|dans|sur|est|sont|faire|leur|cette|ce|au|aux)(?=[\s,.:!?]|$)/gi,
  );
  return (hits?.length ?? 0) >= 2;
}

/** The name burned into a cut and given in its post. */
export const ytCredit = (source: string) => channelOf(source)?.name ?? "YouTube";

/** What the editor is told the recording is. */
export function ytSetting(source: string, title: string): string {
  const ch = channelOf(source);
  if (source === "pmo")
    return `a video from the Prime Minister's own channel (${title}): an announcement, a speech or a press conference with reporters' questions; the words were transcribed by machine and only English speech was kept, so names and words can be misheard`;
  if (source === "boc")
    return `a video from the Bank of Canada (${title}): the Governor or a deputy governor, a press conference after a rate decision or a speech; the words were transcribed by machine and only English speech was kept`;
  return `a news video from ${ch?.name ?? "a news outlet"} (${title}): a report, an interview or a press conference the outlet carried; cuts from it are only for the author's own commentary, so choose moments worth answering: a claim, a figure, a contested statement; the words were transcribed by machine and only English speech was kept`;
}

/** The line on a clip's page about where the video is from. */
export function ytNote(source: string): string {
  if (source === "pmo")
    return "Video from the Prime Minister of Canada's own channel, reproduced with credit for non-commercial use. The words above were transcribed by machine and can contain errors.";
  if (source === "boc")
    return "Video from the Bank of Canada, used with credit under its terms; cut to length. The Bank does not endorse this site. The words above were transcribed by machine and can contain errors.";
  return `Short excerpts from ${ytCredit(source)} used for criticism and news reporting, with the source named. The words above were transcribed by machine and can contain errors.`;
}
