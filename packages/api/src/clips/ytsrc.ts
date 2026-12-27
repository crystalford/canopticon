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
// - The White House (2026-12-11): video made by the US government, a work
//   of the US government with no copyright (17 U.S.C. 105; whitehouse.gov's
//   copyright notice says the same), posted like any clip with the White
//   House named. Only videos in which someone speaks to be heard are fetched
//   (briefings, remarks, press conferences, interviews), never a ball or a
//   tree lighting (`speaks`).
// - News outlets (CBC News, CTV News, Global News), which license nothing.
//   Until 2026-12-11 their cuts were for the author's commentary only; that
//   night he chose to treat them as clips ("we get the clips, and then i can
//   commentate on any if i want .. i still want clips to be put out there
//   across the board"), told of the risk: short excerpts for news reporting
//   (fair dealing, CBC v. Conservative Party, 2021 FC 425), the outlet named
//   on screen and in every post, never monetised, taken down if asked. Their
//   cuts are posted like any clip and tagged in Admin as commentary
//   candidates (`commentary`).

export type YtSource = "pmo" | "boc" | "wh" | "state" | "cbc" | "ctv" | "global";

export interface YtChannel {
  source: YtSource;
  channel: string;
  name: string;
  /** A news outlet: its cuts are tagged in Admin as commentary candidates. */
  commentary: boolean;
  /** Videos fetched a day from this channel, at most. */
  perDay: number;
  /** When set, only titles it matches are fetched (a channel that posts
   *  ceremonies and music as well as speech). */
  speaks?: RegExp;
}

/** The White House's videos worth reading: someone speaking to be heard. */
const WH_SPEAKS =
  /\b(?:briefing|remarks|press conference|press gaggle|gaggle|delivers|address(?:es)?|speech|interview|statement|participates|meets with|bilateral|Q&A|announces?|announcement|signs|hosts a)\b/i;
/** …and not a ceremony, a party or a performance, even when it says remarks. */
const WH_NOT =
  /\b(?:ball|tree lighting|lighting of|turkey|pardon|tour|holiday reception|Christmas party|Hanukkah|performance|concert|choir|arrival ceremony|wreath|Easter egg)\b/i;

/** The State Department's videos worth reading (2026-12-16, the author: the
 *  Secretary of State's "No U.S.-Canada deal by G20" broke out on another
 *  channel and the clipper had no State Department source): the Secretary
 *  and the spokesperson speaking, never a ceremony. */
const STATE_SPEAKS =
  /\b(?:briefing|remarks|press availability|press conference|joint press|statement|interview|delivers|meets with|Q&A|testif(?:y|ies)|speaks)\b/i;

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
    source: "wh",
    channel: "UCYxRlFDqcWM4y7FfpiAN3KQ",
    name: "The White House",
    commentary: false,
    perDay: 3,
    speaks: WH_SPEAKS,
  },
  {
    source: "state",
    channel: "UC6ZhpmNnLxlOYipqh8wbM3A",
    name: "U.S. Department of State",
    commentary: false,
    perDay: 3,
    speaks: STATE_SPEAKS,
  },
  {
    source: "cbc",
    channel: "UCuFFtHWoLl5fauMMD5Ww2jA",
    name: "CBC News",
    commentary: true,
    perDay: 3,
  },
  {
    source: "ctv",
    channel: "UCi7Zk9baY1tvdlgxIML8MXg",
    name: "CTV News",
    commentary: true,
    perDay: 3,
  },
  {
    source: "global",
    channel: "UChLtXXpo4Ge1ReTEboVvTDg",
    name: "Global News",
    commentary: true,
    perDay: 3,
  },
];

export const YT_SOURCES = new Set<string>(YT_CHANNELS.map((c) => c.source));
export const COMMENTARY_CANDIDATES = new Set<string>(
  YT_CHANNELS.filter((c) => c.commentary).map((c) => c.source),
);
export const channelOf = (source: string) => YT_CHANNELS.find((c) => c.source === source);
/** The watched channel of this name, as YouTube gives it. */
export const channelNamed = (name: string) =>
  YT_CHANNELS.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());

/** The note on a recording asked for by its link (outside.ts, 2026-12-27):
 *  read into the footage library, never planned or cut by itself. */
export const ASKED_BY_LINK = "Asked for by link";
/** The seconds of such a video heard in one check. A longer one is heard a
 *  part at a time, after the shorter ones: on the first day a two-hour
 *  announcement ran a check past its time and held up ten short videos. */
export const LINK_PART_S = 1020;
/** A video from a channel that is not watched: `web:<channel's name>`. */
export const isWeb = (source: string) => source.startsWith("web:");
export const isYouTube = (source: string) => YT_SOURCES.has(source) || isWeb(source);

/** The seconds read from a fetched video, at most (two hours since
 *  2026-12-17: at 45 minutes, Carney's year-end news conference was cut off
 *  before the question on a "lopsided" India deal on autos, at 45:04). */
export const YT_MAX_S = 7200;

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

/** Worth fetching from this channel: `isWorthy`, and for a channel with
 *  `speaks`, a title naming someone speaking and no ceremony. */
export function worthyOn(ch: { source: string }, v: Pick<YtVideo, "title">): boolean {
  if (!isWorthy(v)) return false;
  const c = channelOf(ch.source);
  if (!c?.speaks) return true;
  return (
    c.speaks.test(v.title) && !((c.source === "wh" || c.source === "state") && WH_NOT.test(v.title))
  );
}

/** The news channels' political shows (2026-12-11, the author: the Sunday
 *  shows, whose interviews with ministers and critics are clipped all
 *  weekend): CTV's Question Period and Power Play, Global's The West Block,
 *  CBC's Rosemary Barton Live and Power & Politics. Asked for whatever
 *  their subject, ahead of the channel's other videos, up to SHOWS_PER_DAY
 *  a channel a day beside its own allowance. */
export const SHOWS_PER_DAY = 6;
export function isPoliticsShow(title: string): boolean {
  return (
    /\b(?:question period|west block|rosemary barton|power\s*(?:&|and)\s*politics|power play)\b/i.test(
      title,
    ) || isFullInterview(title)
  );
}

/** An outlet's full interview or full event (2026-12-18, the author: two
 *  Carney clips were cut from CTV's two-minute reports on its year-end
 *  interview, anchor and all, while the full one-on-one waited unread; "we
 *  should prioritize getting the source material"): asked for like a
 *  political show, first and on the shows' allowance, and never set aside. */
export function isFullInterview(title: string): boolean {
  return /(?:^|\|\s*)FULL\b|\bone[- ]on[- ]one\b|\b(?:full|extended|exclusive)\s+interview\b|\bsit[- ]?down\b|\bsits down with\b/i.test(
    title,
  );
}

/** A news outlet's video worth answering (2026-12-11, the author: "higher up
 *  stuff", the national story, with a high bar): never local morning shows,
 *  weather, crime or sport, whatever words it shares with the news. */
/** A local station's newscast or morning show ("CTV News Calgary at 6",
 *  "CTV News Regina Dec. 11", "Noon Update", "Global News Hour"): a city's
 *  stories, seldom anyone national speaking. */
const LOCAL_CAST =
  /\bCTV News (?!Channel\b)[A-Z][a-z]+(?: [A-Z][a-z]+)?(?: at| for| Noon| Six| Dec| Jan| Feb| Mar| Apr| May| Jun| Jul| Aug| Sep| Oct| Nov|,| [0-9])|\bNoon Update\b|\bat (?:Six|6|11(?::30)?)\b|\bSix for\b|\bGlobal News (?:Hour|Morning|at)\b|\bFeel Goods\b/;

/** How worth fetching a news video looks from its title, before anything is
 *  downloaded: what it touches on this site and in today's headlines, a
 *  person's own words in quotation marks, and someone in office or in the
 *  news by role. */
/** Someone in national or provincial office, or an ambassador, named in a
 *  title: enough on its own for a news outlet's video to be read (2026-12-22:
 *  Hoekstra's year-end interview and Premier Smith on the hacked data were
 *  set aside as everyday uploads). A mayor or a chief is not. */
export function namesSomeone(title: string): boolean {
  return /\b(?:prime minister|premier|ambassador|finance minister|cabinet minister|Carney|Poilievre|Joly|Champagne|Anand|Hoekstra|LeBlanc|Freeland|Lewis|Blanchet|Doug Ford|Premier Ford|Eby|Danielle Smith|Smith (?:says|defends|on|responds|warns|announces)|Scott Moe|Moe (?:says|on)|Kinew|Fr[eé]chette|Legault|Macklem|Trump|Rubio|Vance|Hegseth|Lutnick|Greer|Putin|Zelensky|Starmer|Macron|Netanyahu)\b/i.test(
    title,
  );
}

export function newsRank(title: string, touches: number): number {
  let r = Math.min(touches, 4) * 2;
  if (/[‘“"'][^‘’“”"']{8,}[’”"']\s*:/.test(title) || /^[‘“"]/.test(title)) r += 3;
  if (
    /\b(?:minister|premier|prime minister|president|leader|MP|MPP|senator|mayor|Carney|Poilievre|Joly|Champagne|Anand|Ford|Eby|Smith|Legault|Trump|Modi|Unifor|ambassador|CEO|chief|commissioner|governor)\b/i.test(
      title,
    )
  )
    r += 2;
  return r;
}

export function newsWorthy(title: string): boolean {
  if (LOCAL_CAST.test(title)) return false;
  return !/\bYour Morning\b|\bmorning show\b|\bweather\b|\bsnow(?:fall|storm|y)?\b|\bstorms?\b|\bforecast\b|\btraffic\b|\bcharged\b|\bmurder\b|\bhomicide\b|\bstabb\w*|\bshooting\b|\bcrash\b|\bfire\b|\bmissing\b|\bsports?\b|\bNHL\b|\bNBA\b|\bNFL\b|\bweekend\b/i.test(
    title,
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
export const ytCredit = (source: string) =>
  isWeb(source) ? source.slice(4) : (channelOf(source)?.name ?? "YouTube");

/** The clip page's "From …" line. */
export function ytFrom(source: string): string {
  if (source === "pmo") return "the Prime Minister's channel";
  if (source === "wh") return "the White House";
  if (source === "state") return "the US Department of State";
  if (source === "boc") return "the Bank of Canada";
  return ytCredit(source);
}

/** What the editor is told the recording is. */
export function ytSetting(source: string, title: string): string {
  const ch = channelOf(source);
  if (source === "pmo")
    return `a video from the Prime Minister's own channel (${title}): an announcement, a speech or a press conference with reporters' questions; the words were transcribed by machine and only English speech was kept, so names and words can be misheard`;
  if (source === "wh")
    return `a video from the White House's own channel (${title}): a press briefing, the President's remarks, a press conference or an interview; the words were transcribed by machine, so names and words can be misheard, and speakers are named only where the words or the title name them`;
  if (source === "state")
    return `a video from the US Department of State's own channel (${title}): the Secretary of State's remarks, a press availability, a joint press conference with a foreign minister or the spokesperson's briefing; the words were transcribed by machine, so names and words can be misheard, and speakers are named only where the words or the title name them`;
  if (source === "boc")
    return `a video from the Bank of Canada (${title}): the Governor or a deputy governor, a press conference after a rate decision or a speech; the words were transcribed by machine and only English speech was kept`;
  return `a news video from ${ch?.name ?? "a news outlet"} (${title}): a report, an interview or a press conference the outlet carried. Cut what a viewer would want to see: a politician's or official's own words, a claim, a figure, a clash, a statement that stands on its own; prefer the people speaking over the reporter's narration, and leave out the anchor's links. The outlet is named on screen and in every post. The words were transcribed by machine and only English speech was kept, so names and words can be misheard`;
}

/** The line on a clip's page about where the video is from. */
export function ytNote(source: string): string {
  if (source === "pmo")
    return "Video from the Prime Minister of Canada's own channel, reproduced with credit for non-commercial use. The words above were transcribed by machine and can contain errors.";
  if (source === "wh")
    return "Video from the White House, a work of the US government, which has no copyright; cut to length. The White House does not endorse this site. The words above were transcribed by machine and can contain errors.";
  if (source === "state")
    return "Video from the US Department of State, a work of the US government, which has no copyright; cut to length. The Department does not endorse this site. The words above were transcribed by machine and can contain errors.";
  if (source === "boc")
    return "Video from the Bank of Canada, used with credit under its terms; cut to length. The Bank does not endorse this site. The words above were transcribed by machine and can contain errors.";
  return `A short excerpt from ${ytCredit(source)}, shown for news reporting with the outlet named; the full video is on its YouTube channel, and it is taken down if the outlet asks. The words above were transcribed by machine and can contain errors.`;
}
