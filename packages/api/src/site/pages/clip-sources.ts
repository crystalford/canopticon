// Where the videos come from (2026-12-11, the author: "a sources section with
// actual logos (placeholders if we can't find their logo) with like parlvu,
// cpac, and all the sites we are monitoring"). Each source is shown with a
// mark drawn like the Lexicon's term marks (two letters on an ink tile, a
// round stop in its group's colour), not the source's own logo: the
// sources' marks are theirs, several sources' terms forbid using them, and a
// logo beside our clips would read as an endorsement none of them gives.
//
// Shown at the foot of /videos (#sources), each with what is taken from it,
// on what terms, how many clips on the site came from it, and its own site.

import type { Room } from "../../clips/data";
import { termMark } from "../term-mark";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type SourceGroup = "canada" | "world" | "commentary";

export interface ClipSource {
  name: string;
  /** Two letters, drawn as the mark. */
  symbol: string;
  group: SourceGroup;
  /** What is taken from it, in a line. */
  what: string;
  /** On what terms, in a line. */
  terms: string;
  href: string;
  /** The Videos room its clips are counted under. */
  room?: Room;
}

export const CLIP_SOURCES: readonly ClipSource[] = [
  {
    name: "House of Commons (ParlVU)",
    symbol: "Hc",
    group: "canada",
    what: "Question Period and the House's sittings, with the House's own captions.",
    terms: "Used under the Speaker's permission: accurate, not official, never for gain.",
    href: "https://parlvu.parl.gc.ca",
    room: "house",
  },
  {
    name: "Senate (SenVU)",
    symbol: "Se",
    group: "canada",
    what: "Sittings of the Senate and its committees, with the Senate's captions.",
    terms: "Used under the Senate's terms: accurate, not official, never for gain.",
    href: "https://senparlvu.parl.gc.ca",
    room: "senate",
  },
  {
    name: "Commons committees",
    symbol: "Cm",
    group: "canada",
    what: "Committee hearings, read only when they touch what this site covers.",
    terms: "Used under the Speaker's permission, as the House's sittings are.",
    href: "https://parlvu.parl.gc.ca",
    room: "committees",
  },
  {
    name: "Hansard",
    symbol: "Hn",
    group: "canada",
    what: "The House's written record of Question Period since 2016, to find what was said before.",
    terms: "The House's published record, quoted and linked.",
    href: "https://www.ourcommons.ca/en/parliamentary-business",
  },
  {
    name: "Prime Minister of Canada",
    symbol: "Pm",
    group: "canada",
    what: "The Prime Minister's announcements, speeches and press conferences.",
    terms: "Reproduced with credit, for non-commercial use.",
    href: "https://www.pm.gc.ca",
    room: "pmo",
  },
  {
    name: "CPAC",
    symbol: "Cp",
    group: "canada",
    what: "Press conferences, announcements and scrums from Headline Politics.",
    terms: "Short excerpts for news reporting, CPAC named on screen and in every post.",
    href: "https://www.cpac.ca",
    room: "cpac",
  },
  {
    name: "Bank of Canada",
    symbol: "Bc",
    group: "canada",
    what: "Rate decisions and the Governor's press conferences.",
    terms: "Used with credit under the Bank's terms; changes indicated.",
    href: "https://www.bankofcanada.ca",
    room: "boc",
  },
  {
    name: "The White House",
    symbol: "Wh",
    group: "world",
    what: "Press briefings, the President's remarks and press conferences.",
    terms: "A work of the US government, with no copyright.",
    href: "https://www.whitehouse.gov",
    room: "wh",
  },
  {
    name: "Federal Reserve",
    symbol: "Fr",
    group: "world",
    what: "The chair's press conference after each rate decision, with the Fed's own transcript.",
    terms: "A work of the US government, in the public domain.",
    href: "https://www.federalreserve.gov",
    room: "fed",
  },
  {
    name: "Pentagon (DVIDS)",
    symbol: "Dv",
    group: "world",
    what: "Briefings, speeches and testimony from the US Department of War.",
    terms: "A work of the US government, in the public domain.",
    href: "https://www.dvidshub.net",
    room: "pentagon",
  },
  {
    name: "UN Web TV",
    symbol: "Un",
    group: "world",
    what: "Security Council meetings, heard on the English channel.",
    terms: "Used for news reporting, with credit.",
    href: "https://webtv.un.org",
    room: "un",
  },
  {
    name: "UNifeed",
    symbol: "Uf",
    group: "world",
    what: "The UN's free news footage: interviews and statements from the field.",
    terms: "Only stories listed with no restrictions on their use.",
    href: "https://media.un.org/unifeed/en",
    room: "un",
  },
  {
    name: "European Commission",
    symbol: "Ec",
    group: "world",
    what: "Press conferences and statements from the Commission's Audiovisual Service.",
    terms: "© European Union, CC BY 4.0; cut, captioned and titled here.",
    href: "https://audiovisual.ec.europa.eu",
    room: "eu",
  },
  {
    name: "NASA",
    symbol: "Na",
    group: "world",
    what: "News conferences and briefings from NASA's library.",
    terms: "Generally not under copyright; no endorsement implied.",
    href: "https://images.nasa.gov",
    room: "nasa",
  },
  {
    name: "CBC News",
    symbol: "Cb",
    group: "commentary",
    what: "Reports and interviews, cut only to be answered in commentary.",
    terms: "Never posted on their own: excerpts for criticism and news reporting, CBC named.",
    href: "https://www.cbc.ca/news",
    room: "news",
  },
  {
    name: "CTV News",
    symbol: "Ct",
    group: "commentary",
    what: "Reports and interviews, cut only to be answered in commentary.",
    terms: "Never posted on their own: excerpts for criticism and news reporting, CTV named.",
    href: "https://www.ctvnews.ca",
    room: "news",
  },
  {
    name: "Global News",
    symbol: "Gl",
    group: "commentary",
    what: "Reports and interviews, cut only to be answered in commentary.",
    terms: "Never posted on their own: excerpts for criticism and news reporting, Global named.",
    href: "https://globalnews.ca",
    room: "news",
  },
];

const GROUPS: Array<{ id: SourceGroup; name: string; family: string }> = [
  { id: "canada", name: "In Canada", family: "voice" },
  { id: "world", name: "Elsewhere", family: "krasis" },
  { id: "commentary", name: "For commentary only", family: "" },
];

/** The section at the foot of /videos; `counts` are clips on the site by room. */
export function sourcesSection(counts: Map<Room, number>): string {
  const card = (s: ClipSource, family: string) => {
    const n = s.room ? (counts.get(s.room) ?? 0) : 0;
    const clips =
      s.room && n
        ? `<a href="/videos?in=${s.room}">${n} ${n === 1 ? "clip" : "clips"} here</a>`
        : "";
    return `<li class="vsrc"><div class="vsrc-h">${termMark({ symbol: s.symbol, family }, 40)}<h3>${esc(s.name)}</h3></div><p>${esc(s.what)}</p><p class="vsrc-t">${esc(s.terms)}</p><p class="vsrc-l">${clips}<a href="${esc(s.href)}" rel="noopener">${esc(new URL(s.href).hostname.replace(/^www\./, ""))}</a></p></li>`;
  };
  return `<section class="vsrcs" id="sources" aria-labelledby="sources-h"><h2 class="sec-h" id="sources-h">Where the videos come from</h2><p class="vsrcs-d">Every clip is cut from a public recording by one of these. The marks are this site's own, not the sources' logos.</p>${GROUPS.map(
    (g) =>
      `<h3 class="vsrcs-g">${esc(g.name)}</h3><ul class="vsrc-grid">${CLIP_SOURCES.filter(
        (s) => s.group === g.id,
      )
        .map((s) => card(s, g.family))
        .join("")}</ul>`,
  ).join("")}</section>`;
}
