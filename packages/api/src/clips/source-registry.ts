// Every source the clipper watches, in one list (2026-12-11, the author: the
// sources "in the backend so you can turn on and off which are currently
// being monitored", with how each works, what it costs and a manual check).
// Read by the Admin Sources page, the watch (which skips a source switched
// off), the spend ledger (each cost booked to the source it was spent on) and
// the public "Where the videos come from" section of /videos.
//
// No imports beyond types: the site and the watch both read it.

import type { Room } from "./data";

export type SourceKey =
  | "house"
  | "senate"
  | "committees"
  | "hansard"
  | "pmo"
  | "cpac"
  | "boc"
  | "wh"
  | "state"
  | "ussen"
  | "fed"
  | "pentagon"
  | "un"
  | "unifeed"
  | "eu"
  | "nasa"
  | "cbc"
  | "ctv"
  | "global"
  | "kino";

export type SourceGroup = "canada" | "world" | "commentary" | "shows";

export interface ClipSource {
  key: SourceKey;
  name: string;
  /** Two letters for the placeholder mark, when no logo could be fetched. */
  symbol: string;
  group: SourceGroup;
  /** What is taken from it, in a line (shown publicly). */
  what: string;
  /** On what terms, in a line (shown publicly). */
  terms: string;
  href: string;
  /** The Videos room its clips are counted under. */
  room?: Room;
  /** How the watch reads it, in plain words (Admin). */
  how: string;
  /** Read through the home downloader on the author's computer. */
  downloader?: boolean;
  /** Recordings it reads (or, for committees, plans) a day by default; none
   *  when every one is read. Changed per source on Admin's Sources page. */
  perDay?: number;
}

export const CLIP_SOURCES: readonly ClipSource[] = [
  {
    key: "house",
    name: "House of Commons (ParlVU)",
    symbol: "Hc",
    group: "canada",
    what: "Question Period and the House's sittings, with the House's own captions.",
    terms: "Used under the Speaker's permission: accurate, not official, never for gain.",
    href: "https://parlvu.parl.gc.ca",
    room: "house",
    how: "Lists the day's House recordings on ParlVU. Question Period is read soon after it ends, from its own recording, with the House's captions (no transcription needed), and the editor plans every cut worth making. The full sitting is not read again.",
  },
  {
    key: "senate",
    name: "Senate (SenVU)",
    symbol: "Se",
    group: "canada",
    what: "Sittings of the Senate and its committees, with the Senate's captions.",
    terms: "Used under the Senate's terms: accurate, not official, never for gain.",
    href: "https://senparlvu.parl.gc.ca",
    room: "senate",
    how: "Lists the day's Senate recordings on SenVU and reads each sitting once it is archived, with the Senate's captions. A long sitting is read only around its strongest moments.",
  },
  {
    key: "committees",
    perDay: 2,
    name: "Committees",
    symbol: "Cm",
    group: "canada",
    what: "Commons and Senate committee hearings, read only when they touch what this site covers.",
    terms: "Used under the Speaker's or the Senate's permission, as the sittings are.",
    href: "https://parlvu.parl.gc.ca",
    room: "committees",
    how: "Reads a hearing once archived, but the editor plans it only when two or more of its moments touch this site's subjects or today's headlines, two hearings a day at most.",
  },
  {
    key: "hansard",
    name: "Hansard",
    symbol: "Hn",
    group: "canada",
    what: "The House's written record of Question Period since 2016, to find what was said before.",
    terms: "The House's published record, quoted and linked.",
    href: "https://www.ourcommons.ca/en/parliamentary-business",
    how: "Reads the current session's next three records each check into the searchable record. It makes no clips of its own: it feeds Find the video and Said then, said now.",
  },
  {
    key: "pmo",
    perDay: 3,
    name: "Prime Minister of Canada",
    symbol: "Pm",
    group: "canada",
    what: "The Prime Minister's announcements, speeches and press conferences.",
    terms: "Reproduced with credit, for non-commercial use.",
    href: "https://www.pm.gc.ca",
    room: "pmo",
    downloader: true,
    how: "Reads the channel's YouTube feed each check. Up to three videos a day are downloaded on your computer, transcribed (English only, the first 45 minutes) and planned by the editor.",
  },
  {
    key: "cpac",
    perDay: 20,
    name: "CPAC",
    symbol: "Cp",
    group: "canada",
    what: "Press conferences, announcements and scrums from Headline Politics.",
    terms: "Short excerpts for news reporting, CPAC named on screen and in every post.",
    href: "https://www.cpac.ca",
    room: "cpac",
    how: "Lists Headline Politics episodes from the last two days on cpac.ca. Once archived, up to four a check and twenty a day are transcribed from the room's own sound (English only, the first 45 minutes) and planned.",
  },
  {
    key: "boc",
    perDay: 2,
    name: "Bank of Canada",
    symbol: "Bc",
    group: "canada",
    what: "Rate decisions and the Governor's press conferences.",
    terms: "Used with credit under the Bank's terms; changes indicated.",
    href: "https://www.bankofcanada.ca",
    room: "boc",
    downloader: true,
    how: "Reads the Bank's YouTube feed each check, skipping the French copies. Up to two videos a day are downloaded on your computer, transcribed and planned.",
  },
  {
    key: "wh",
    perDay: 3,
    name: "The White House",
    symbol: "Wh",
    group: "world",
    what: "Press briefings, the President's remarks and press conferences.",
    terms: "A work of the US government, with no copyright.",
    href: "https://www.whitehouse.gov",
    room: "wh",
    downloader: true,
    how: "Reads the White House's YouTube feed each check and keeps only videos where someone speaks (briefings, remarks, press conferences, interviews, meetings with leaders), never a ball or a ceremony. Up to three a day are downloaded on your computer, transcribed and planned.",
  },
  {
    key: "state",
    perDay: 3,
    name: "U.S. Department of State",
    symbol: "Sd",
    group: "world",
    what: "The Secretary of State's remarks and press availabilities, and the spokesperson's briefings.",
    terms: "A work of the US government, with no copyright.",
    href: "https://www.state.gov",
    room: "state",
    downloader: true,
    how: "Reads the State Department's YouTube feed each check and keeps only videos where someone speaks (remarks, press availabilities, joint press conferences, briefings), never a ceremony. Up to three a day are downloaded on your computer, transcribed and planned; a video breaking out on YouTube gets past the day's three.",
  },
  {
    key: "ussen",
    perDay: 3,
    name: "US Senate committees",
    symbol: "Us",
    group: "world",
    what: "Committee hearings: senators questioning nominees, officials and executives.",
    terms: "The Senate's own recording, a work of the US government, with no copyright.",
    href: "https://www.senate.gov/committees/",
    room: "ussen",
    how: "Reads twelve Senate committees' lists of hearings (Judiciary, Armed Services, Foreign Relations, Banking, Commerce, Finance, Homeland Security, Health, Intelligence, Budget, Appropriations, Energy) and, once a hearing is over, its video and live captions straight from the Senate's own player: no download, no transcription. Up to three hearings a day, each planned by the editor.",
  },
  {
    key: "fed",
    name: "Federal Reserve",
    symbol: "Fr",
    group: "world",
    what: "The chair's press conference after each rate decision, with the Fed's own transcript.",
    terms: "A work of the US government, in the public domain.",
    href: "https://www.federalreserve.gov",
    room: "fed",
    how: "Looks on the Fed's calendar for a press conference in the last three days and reads it once its video is posted, about an hour and a half after it ends, with the Fed's own timed transcript.",
  },
  {
    key: "pentagon",
    perDay: 2,
    name: "Pentagon (DVIDS)",
    symbol: "Dv",
    group: "world",
    what: "Briefings, speeches and testimony from the US Department of War.",
    terms: "A work of the US government, in the public domain.",
    href: "https://www.dvidshub.net",
    room: "pentagon",
    how: "Reads the War.gov feed for videos of the last three days where someone speaks: one a check, two a day, with DVIDS's captions.",
  },
  {
    key: "un",
    perDay: 2,
    name: "UN Web TV",
    symbol: "Un",
    group: "world",
    what: "Security Council meetings, heard on the English channel.",
    terms: "Used for news reporting, with credit.",
    href: "https://webtv.un.org",
    room: "un",
    how: "Lists the Security Council's meetings of the last two days: one read a check, two a day, with UN Web TV's English transcript.",
  },
  {
    key: "unifeed",
    perDay: 2,
    name: "UNifeed",
    symbol: "Uf",
    group: "world",
    what: "The UN's free news footage: interviews and statements from the field.",
    terms: "Only stories listed with no restrictions on their use.",
    href: "https://media.un.org/unifeed/en",
    room: "un",
    how: "Looks at the front page's stories and reads one only when it has no restrictions, an English soundbite and a link to this site's subjects or today's headlines: two a day.",
  },
  {
    key: "eu",
    perDay: 2,
    name: "European Commission",
    symbol: "Ec",
    group: "world",
    what: "Press conferences and statements from the Commission's Audiovisual Service.",
    terms: "© European Union, CC BY 4.0; cut, captioned and titled here.",
    href: "https://audiovisual.ec.europa.eu",
    room: "eu",
    how: "Lists press conferences and statements of three minutes or more, open under CC BY, and reads those that touch this site's subjects or today's headlines: two a day, the first 30 minutes, English only.",
  },
  {
    key: "nasa",
    name: "NASA",
    symbol: "Na",
    group: "world",
    what: "News conferences and briefings from NASA's library.",
    terms: "Generally not under copyright; no endorsement implied.",
    href: "https://images.nasa.gov",
    room: "nasa",
    how: "Reads this year's news conferences and briefings from NASA's library, two a check, with their captions; the editor plans one only when it touches this site's subjects or today's headlines.",
  },
  {
    key: "cbc",
    perDay: 3,
    name: "CBC News",
    symbol: "Cb",
    group: "commentary",
    what: "Reports, interviews and press conferences the outlet carried.",
    terms:
      "Short excerpts for news reporting, CBC named on screen and in every post; taken down if asked.",
    href: "https://www.cbc.ca/news",
    room: "news",
    downloader: true,
    how: "Reads CBC News's YouTube feed each check and asks for a video only when it is a national story that touches this site's subjects or today's headlines (never local, weather, crime or sport): three a day, downloaded on your computer, transcribed and planned. Its cuts go out like any clip and are marked as commentary candidates.",
  },
  {
    key: "ctv",
    perDay: 3,
    name: "CTV News",
    symbol: "Ct",
    group: "commentary",
    what: "Reports, interviews and press conferences the outlet carried.",
    terms:
      "Short excerpts for news reporting, CTV named on screen and in every post; taken down if asked.",
    href: "https://www.ctvnews.ca",
    room: "news",
    downloader: true,
    how: "Reads CTV News's YouTube feed each check and asks for a video only when it is a national story that touches this site's subjects or today's headlines (never local, weather, crime or sport): three a day, downloaded on your computer, transcribed and planned. Its cuts go out like any clip and are marked as commentary candidates.",
  },
  {
    key: "global",
    perDay: 3,
    name: "Global News",
    symbol: "Gl",
    group: "commentary",
    what: "Reports, interviews and press conferences the outlet carried.",
    terms:
      "Short excerpts for news reporting, Global named on screen and in every post; taken down if asked.",
    href: "https://globalnews.ca",
    room: "news",
    downloader: true,
    how: "Reads Global News's YouTube feed each check and asks for a video only when it is a national story that touches this site's subjects or today's headlines (never local, weather, crime or sport): three a day, downloaded on your computer, transcribed and planned. Its cuts go out like any clip and are marked as commentary candidates.",
  },
  {
    key: "kino",
    name: "Kino Casino (Kick)",
    symbol: "Kc",
    group: "shows",
    what: "PPP's rants and the show's segments on DarkSydePhil and Jeremy Hambly, from its streams on Kick.",
    terms: "Clipped with the show's permission; Kino Casino named on screen.",
    href: "https://kick.com/kinocasinogaming",
    room: "kino",
    downloader: true,
    how: "Every two hours your computer reads the channel's list of past streams on Kick (with yt-dlp) and downloads the sound of each new one. The sound is transcribed here a part at a time, a cheap scan marks where PPP rants or the hosts talk about DSP or The Quartering, and Claude plans the cuts from those stretches only, scored 7 or more. Your computer then downloads the video of each planned stretch, and it is cut. Kick keeps a replay seven days. Its cuts go only to the Kino channel.",
  },
];

export const SOURCE_KEYS = new Set<string>(CLIP_SOURCES.map((s) => s.key));
export const sourceSpec = (key: string) => CLIP_SOURCES.find((s) => s.key === key);

/** Which source a recording belongs to (clip_sources.source and title). */
export function keyOfRecording(source: string, title: string): SourceKey {
  if (source === "parlvu")
    return /^(?:Question Period|HoC Sitting)/i.test(title) ? "house" : "committees";
  if (source === "senvu") return /^Senate sitting/i.test(title) ? "senate" : "committees";
  if (source === "dvids") return "pentagon";
  return (SOURCE_KEYS.has(source) ? source : "house") as SourceKey;
}

/** The same, in SQL, over a clip_sources row aliased `s`. */
export const KEY_SQL = `CASE
  WHEN s.source = 'parlvu' AND (s.title LIKE 'Question Period%' OR s.title LIKE 'HoC Sitting%') THEN 'house'
  WHEN s.source = 'senvu' AND s.title LIKE 'Senate sitting%' THEN 'senate'
  WHEN s.source IN ('parlvu', 'senvu') THEN 'committees'
  WHEN s.source = 'dvids' THEN 'pentagon'
  ELSE s.source END`;
