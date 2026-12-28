// /clips and /clips/<id> (2026-12-08): one clip a day from Parliament and
// CPAC, chosen by the clipper (src/clips/), with the words as captioned, who
// said them, where and when, a link to the full recording, and the pieces on
// this site that bear on it. The page (2026-12-08, second pass, the author
// found the first one odd at the top and thin): a headline naming the
// subject, a dek, the video, the exchange turn by turn with who spoke, the
// background, what happens next, the pieces it bears on as cards, and the
// facts in the side column. House video is reproduced under the Speaker's
// permission: accurate, not presented as official.

import { CPAC_WEB_NOTE } from "../../clips/cpacweb";
import {
  type ClipRow,
  type ClipTurn,
  type Room,
  clipHeadline,
  clockOf,
  dayWords,
  roomsOf,
  setting,
  sourceLink,
  speakerParts,
  startsAt,
  turnsOf,
} from "../../clips/data";
import { DVIDS_NOTE } from "../../clips/dvids";
import { EU_NOTE } from "../../clips/eu";
import { type FactCheck, ratingLine } from "../../clips/factcheck";
import { FED_NOTE } from "../../clips/fed";
import { MONTAGE_NOTE, montageSources } from "../../clips/montage";
import { NASA_NOTE } from "../../clips/nasa";
import type { ClipRecord } from "../../clips/record";
import { clipCardHtml, runTime } from "../../clips/shelf";
import { storyOfSubject, subjectHref, subjectNamed } from "../../clips/subjects";
import { UN_NOTE } from "../../clips/un";
import { UNIFEED_NOTE } from "../../clips/unifeed";
import { USSEN_NOTE } from "../../clips/ussenate";
import { isYouTube, ytFrom, ytNote } from "../../clips/ytsrc";
import { catalog } from "../catalog";
import { clipEmbedControl, clipHead, clipPlayer } from "../clip-embed";
import { fileOfStory } from "../content/store";
import { esc, pageHead, shell } from "../layout";
import { placeTabs } from "../types";
import { recordBackground, recordBefore, recordTop } from "./clip-record";
import { sourcesSection } from "./clip-sources";
import { entryGrid } from "./entry";
import { kindLine } from "./head";
import { storyLineHtml } from "./stories";
import { afterClip, subjectChips } from "./subjects";

const SPEAKER_NOTE =
  "House of Commons proceedings, reproduced under the Speaker's permission. This is not an official record; the official record is Hansard.";
/** Kino Casino's clips (kino.ts), cut from its Kick streams with the show's
 *  permission. */
const KINO_NOTE =
  "Cut from Kino Casino's stream on Kick, with the show's permission. The words above were transcribed by machine from the sound, so names and words can be misheard.";
const SENATE_NOTE =
  "Senate of Canada proceedings, reproduced under the Senate's permission. This is not an official record; the official record is the Debates of the Senate and the committees' transcripts.";

const related = (r: ClipRow) => {
  try {
    return JSON.parse(r.related || "[]") as Array<{ route: string; title: string }>;
  } catch {
    return [];
  }
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const lengthOf = (r: ClipRow) =>
  r.clip_start !== null && r.clip_end !== null ? Math.round(r.clip_end - r.clip_start) : null;

/** Plain paragraphs, split on blank lines. */
const paras = (t: string) =>
  t
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => `<p>${esc(x)}</p>`)
    .join("");

/** The recordings a montage draws on, by outlet, each linked. */
function montageList(r: ClipRow): string {
  return `<ul class="clip-mt">${montageSources(r)
    .map((s) => {
      const t = s.url
        ? `<a href="${esc(s.url)}" class="ulink" rel="noopener">${esc(s.title)}</a>`
        : esc(s.title);
      return `<li>${esc(s.name)}: ${t}${s.day ? `, ${esc(dayWords(s.day))}` : ""}</li>`;
    })
    .join("")}</ul>`;
}

/** The turns, or one turn made from the moment where none were stored. */
function exchange(r: ClipRow): ClipTurn[] {
  const t = turnsOf(r);
  return t.length ? t : [{ speaker: r.speaker, party: r.party, text: r.text }];
}

/** The rooms the Videos page can be narrowed to, in this order. */
export const ROOMS: Array<{ id: Room; name: string }> = [
  { id: "house", name: "House of Commons" },
  { id: "senate", name: "Senate" },
  { id: "committees", name: "Committees" },
  { id: "un", name: "United Nations" },
  { id: "eu", name: "European Commission" },
  { id: "nasa", name: "NASA" },
  { id: "ussen", name: "US Senate" },
  { id: "fed", name: "Federal Reserve" },
  { id: "pentagon", name: "Pentagon" },
  { id: "cpac", name: "CPAC" },
  { id: "pmo", name: "Prime Minister" },
  { id: "wh", name: "White House" },
  { id: "state", name: "State Department" },
  { id: "boc", name: "Bank of Canada" },
  { id: "montages", name: "Montages" },
  { id: "news", name: "News commentary" },
  { id: "kino", name: "Kino Casino" },
];

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dayHeading = (d: string) =>
  `${WEEKDAYS[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${dayWords(d)}`;

/** Newest first: the latest day, and in a day the latest moment (by the
 *  recording's clock where it is known, else the order they were made). */
export function newestFirst(rows: ClipRow[]): ClipRow[] {
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      if (a.r.day !== b.r.day) return a.r.day < b.r.day ? 1 : -1;
      const ta = startsAt(a.r);
      const tb = startsAt(b.r);
      if (ta !== null && tb !== null && ta !== tb) return tb - ta;
      return a.i - b.i;
    })
    .map((x) => x.r);
}

/** The first sentence of a dek, for a card (the clip's page has it whole). */
export function firstSentence(t: string): string {
  const m =
    /^(.+?(?<!\b(?:Mr|Mrs|Ms|Dr|Sen|Hon|St|No|vs))[.?!]["”’)]?)\s+(?=["“‘(]?[A-Z0-9$])/.exec(t);
  return (m?.[1] ?? t).trim();
}

const isLong = (r: ClipRow) => r.kind === "thread" || r.kind === "supercut" || r.kind === "week";

/** How highly a cut was ranked within its own recording, 0 to 1: the
 *  editor numbers a recording's cuts best first, and the scale differs
 *  between recordings, so each is read against its recording's best. */
function rankWithin(rows: ClipRow[]): Map<string, number> {
  // Threads and supercuts are ranked on their own scale (a joined cut is
  // given 50), so they do not set a recording's best.
  const best = new Map<string, number>();
  for (const r of rows)
    if (!isLong(r)) best.set(r.source_id, Math.max(best.get(r.source_id) ?? 0, r.score));
  return new Map(
    rows.map((r) => {
      const top = best.get(r.source_id) ?? 0;
      return [r.id, top > 0 ? Math.min(1, r.score / top) : 0];
    }),
  );
}

/** Cuts of the same exchange (2026-12-09: Poilievre's statutory-release
 *  exchange was on the page three times): two clips or exchanges from one
 *  recording that share most of their length. The better-ranked one keeps
 *  the card; the others are linked under it. */
export function foldRepeats(
  rows: ClipRow[],
  rank: Map<string, number>,
): Array<{ r: ClipRow; also: ClipRow[] }> {
  const order = [...rows].sort((a, b) => (rank.get(b.id) ?? 0) - (rank.get(a.id) ?? 0));
  const kept: Array<{ r: ClipRow; also: ClipRow[] }> = [];
  for (const r of order) {
    // A receipt (a clip with cards) is its own card, never folded away.
    const home =
      isLong(r) || r.cards || r.clip_start === null || r.clip_end === null
        ? undefined
        : kept.find((k) => {
            const o = k.r;
            if (
              isLong(o) ||
              o.cards ||
              o.source_id !== r.source_id ||
              o.clip_start === null ||
              o.clip_end === null
            )
              return false;
            const shared =
              Math.min(o.clip_end, r.clip_end as number) -
              Math.max(o.clip_start, r.clip_start as number);
            const shorter = Math.min(
              o.clip_end - o.clip_start,
              (r.clip_end as number) - (r.clip_start as number),
            );
            return shorter > 0 && shared / shorter >= 0.6;
          });
    if (home) home.also.push(r);
    else kept.push({ r, also: [] });
  }
  return kept;
}

const cardOfKept = (k: { r: ClipRow; also: ClipRow[] }) =>
  clipCardHtml({
    id: k.r.id,
    title: clipHeadline(k.r),
    where: setting(k.r),
    day: k.r.day,
    dek: k.r.dek ? firstSentence(k.r.dek) : k.r.quote ? `“${k.r.quote}”` : null,
    seconds: lengthOf(k.r),
    also: k.also.map((a) => ({ id: a.id, seconds: lengthOf(a) })),
  });

/** One day: its best clip large, then the rest by story (2026-12-09, the
 *  author's pick: lead with the best, group by subject, each exchange once). */
function dayHtml(d: string, rows: ClipRow[]): string {
  const rank = rankWithin(rows);
  const kept = foldRepeats(rows, rank);
  // The lead: the best-ranked clip or exchange, House Question Period first
  // among equals, no longer than three minutes.
  const leadOf = kept
    .filter((k) => !isLong(k.r) && Boolean(k.r.headline?.trim()) && (lengthOf(k.r) ?? 0) <= 180)
    .sort(
      (a, b) =>
        (rank.get(b.r.id) ?? 0) - (rank.get(a.r.id) ?? 0) ||
        Number(roomsOf(b.r).includes("house")) - Number(roomsOf(a.r).includes("house")),
    )[0];
  const rest = kept.filter((k) => k !== leadOf);
  const groups = new Map<string, Array<{ r: ClipRow; also: ClipRow[] }>>();
  for (const k of rest) {
    const name = k.r.story?.trim() || "";
    groups.set(name, [...(groups.get(name) ?? []), k]);
  }
  const top = (ks: Array<{ r: ClipRow }>) => Math.max(...ks.map((k) => rank.get(k.r.id) ?? 0));
  const named = [...groups.entries()]
    .filter(([n]) => n)
    .sort((a, b) => b[1].length - a[1].length || top(b[1]) - top(a[1]));
  const loose = groups.get("") ?? [];
  const on = (name: string) => {
    const s = subjectNamed(name);
    return s ? `<a href="${subjectHref(s)}">${esc(name)}</a>` : esc(name);
  };
  const shelf = (name: string, ks: Array<{ r: ClipRow; also: ClipRow[] }>) =>
    `<div class="clip-story"><h3>${on(name)}</h3><ul class="clip-grid">${ks
      .sort((a, b) => (rank.get(b.r.id) ?? 0) - (rank.get(a.r.id) ?? 0))
      .map(cardOfKept)
      .join("")}</ul></div>`;
  const lead = leadOf
    ? (() => {
        const r = leadOf.r;
        const len = lengthOf(r);
        return `<article class="clip-lead"><video controls playsinline preload="none" poster="/clips/${esc(r.id)}.jpg" src="/clips/${esc(r.id)}.mp4"></video><div class="clip-lead-t"><span class="clip-m">${esc(cap(setting(r)))}${len ? `, ${runTime(len)}` : ""}${r.story ? `, on ${on(r.story)}` : ""}</span><h3><a href="/clips/${esc(r.id)}">${esc(clipHeadline(r))}</a></h3>${r.dek ? `<p>${esc(r.dek)}</p>` : ""}<a class="clip-lead-more" href="/clips/${esc(r.id)}">The exchange, word for word, and the background</a>${
          leadOf.also.length
            ? `<span class="clip-also">Also cut: ${leadOf.also.map((a) => `<a href="/clips/${esc(a.id)}">${lengthOf(a) ? runTime(lengthOf(a) as number) : "another length"}</a>`).join(", ")}</span>`
            : ""
        }</div></article>`;
      })()
    : "";
  return `<section class="clip-day"><div class="sec-h"><h2>${esc(dayHeading(d))}</h2></div>${lead}${named
    .map(([n, ks]) => shelf(n, ks))
    .join(
      "",
    )}${loose.length ? shelf(named.length ? "More from the day" : "The day's clips", loose) : ""}</section>`;
}

/** Whole days of clips, the newest first, until there are enough for a page,
 *  and the day to go on from. Pure. */
export function daysOf(
  rows: ClipRow[],
  before = "",
  enough = 36,
): { rows: ClipRow[]; next: string } {
  const out: ClipRow[] = [];
  for (const r of rows) {
    if (before && r.day >= before) continue;
    const last = out.at(-1)?.day ?? "";
    if (out.length >= enough && r.day !== last) return { rows: out, next: last };
    out.push(r);
  }
  return { rows: out, next: "" };
}

/** The Videos page (2026-12-09, the author: it said "From Parliament" though
 *  the Senate and committees had joined, and was not newest first): a filter
 *  by room, then each day, newest first: its best clip large, the rest by
 *  story, each exchange once. */
export function renderClips(
  rows: ClipRow[],
  opts: {
    signedIn?: boolean;
    room?: string | undefined;
    /** Only the days before this one: the way to older clips. */
    before?: string | undefined;
    /** Words looked for, and the clips that hold them. */
    q?: string | undefined;
    found?: ReadonlySet<string> | undefined;
  } = {},
): string {
  const counts = new Map<Room, number>();
  for (const r of rows) for (const x of roomsOf(r)) counts.set(x, (counts.get(x) ?? 0) + 1);
  const room = ROOMS.find((x) => x.id === opts.room && counts.get(x.id))?.id;
  // Kino Casino's clips (kino.ts) show in their own room only: the page
  // opens on the news.
  const q = (opts.q ?? "").trim();
  const inRoom = newestFirst(
    room ? rows.filter((r) => roomsOf(r).includes(room)) : rows.filter((r) => r.source !== "kino"),
  );
  const before = /^20\d\d-\d\d-\d\d$/.test(opts.before ?? "") ? (opts.before as string) : "";
  // Whole days until there are enough for a page (2026-12-26): it stopped at
  // the newest 150 clips, and the older ones could not be reached.
  const { rows: shown, next } = q
    ? { rows: inRoom.filter((r) => opts.found?.has(r.id)), next: "" }
    : daysOf(inRoom, before);
  const rooms = ROOMS.filter((x) => counts.get(x.id));
  const filter =
    rooms.length > 1
      ? `<nav class="seg clip-rooms" aria-label="Where it was said"><a href="/videos"${room ? "" : ' aria-current="true"'}>All news <span class="n">${rows.filter((r) => r.source !== "kino").length}</span></a>${rooms
          .map(
            (x) =>
              `<a href="/videos?in=${x.id}"${room === x.id ? ' aria-current="true"' : ""}>${esc(x.name)} <span class="n">${counts.get(x.id)}</span></a>`,
          )
          .join("")}</nav>`
      : "";
  const days = [...new Set(shown.map((r) => r.day))];
  const at = (o: { room?: string | undefined; before?: string }) => {
    const p = new URLSearchParams();
    if (o.room) p.set("in", o.room);
    if (o.before) p.set("before", o.before);
    const s = p.toString();
    return `/videos${s ? `?${s}` : ""}`;
  };
  const search = `<form class="clip-find" role="search" method="get" action="/videos">${room ? `<input type="hidden" name="in" value="${room}">` : ""}<label class="vh" for="clip-q">Search the videos</label><input id="clip-q" type="search" name="q" value="${esc(q)}" placeholder="A name, a subject or words that were said" enterkeyhint="search"><button type="submit" class="btn">Search</button>${q ? `<a href="${at({ room })}" class="btn quiet">Clear</a>` : ""}</form>`;
  const days_ = days
    .map((d) =>
      dayHtml(
        d,
        shown.filter((r) => r.day === d),
      ),
    )
    .join("");
  const paging =
    before || next
      ? `<nav class="clip-pages" aria-label="More days">${before ? `<a href="${at({ room })}" class="btn">Newest clips</a>` : ""}${next ? `<a href="${at({ room, before: next })}" class="btn" rel="next">Older clips</a>` : ""}</nav>`
      : "";
  const hits = foldRepeats(shown, rankWithin(shown));
  const body_ = q
    ? `<p class="clip-n">${hits.length ? `${hits.length} ${hits.length === 1 ? "clip" : "clips"} with “${esc(q)}”.` : `No clip has “${esc(q)}”.`} <a href="/said?q=${encodeURIComponent(q)}" class="ulink">Search every recording and Question Period</a>.</p><ul class="clip-grid">${newestFirst(
        hits.map((h) => h.r),
      )
        .map((r) => cardOfKept({ r, also: hits.find((h) => h.r === r)?.also ?? [] }))
        .join("")}</ul>`
    : days_ + paging;
  const notes = [
    ...(rows.some((r) => r.source === "parlvu") ? [SPEAKER_NOTE] : []),
    ...(rows.some((r) => r.source === "senvu" || roomsOf(r).includes("senate"))
      ? [SENATE_NOTE]
      : []),
    ...(rows.some((r) => roomsOf(r).includes("fed")) ? [FED_NOTE] : []),
    ...(rows.some((r) => roomsOf(r).includes("un")) ? [UN_NOTE] : []),
    ...(rows.some((r) => roomsOf(r).includes("pentagon")) ? [DVIDS_NOTE] : []),
    ...(rows.some((r) => r.source === "kino") ? [KINO_NOTE] : []),
  ];
  const body = `${pageHead({
    title: "Videos",
    after: placeTabs("/videos"),
    follow: { rss: "/videos/feed.xml" },
    dek: "Clips from Parliament, the Prime Minister, the White House, the United Nations and the news, with who spoke and their words in full.",
  })}<div class="col-wide">${search}${room || q || before ? "" : subjectChips()}${filter}${
    rows.length
      ? body_
      : '<p class="clip-none">The first clip will appear here after the next sitting day.</p>'
  }${(notes.length ? notes : [SPEAKER_NOTE]).map((n) => `<p class="clip-src">${esc(n)}</p>`).join("")}${sourcesSection(counts)}</div>`;
  return shell({
    title: "Videos",
    description:
      "Clips from the House of Commons, the Senate and their committees, with the words as captioned and a link to the full recording.",
    path: "/videos",
    nav: "videos",
    signedIn: opts.signedIn ?? false,
    noindex: Boolean(opts.room || q || before),
    head: `<link rel="alternate" type="application/rss+xml" title="Canopticon videos" href="/videos/feed.xml" />
<link rel="alternate" type="application/feed+json" title="Canopticon videos" href="/videos/feed.json" />
<link rel="alternate" type="text/markdown" href="/videos.md" />`,
    body,
  });
}

/** A receipt's cards, as words under the exchange (2026-12-09). */
function recordCards(r: ClipRow): string {
  let cards: Array<{ kicker?: string; quote?: string; who?: string }> = [];
  try {
    cards = JSON.parse(r.cards || "[]");
  } catch {}
  const ok = cards.filter((c) => c.quote && c.who);
  if (!ok.length) return "";
  return `<h2>What the record shows</h2>${ok
    .map(
      (c) =>
        `<p>${c.kicker ? `<strong>${esc(c.kicker)}.</strong> ` : ""}${esc(c.quote ?? "")} <span class="clip-rec-who">${esc(c.who ?? "")}.</span></p>`,
    )
    .join("")}`;
}

/** Fact-checks the author chose to show (2026-12-17, clips/factcheck.ts). Pure. */
export function factChecksBlock(checks: FactCheck[]): string {
  if (!checks.length) return "";
  return `<h2>Fact-checks by others</h2><p class="clip-fcn">Published fact-checks of claims like the ones made here. They are the publishers' own ratings.</p><ul class="clip-fc">${checks
    .map(
      (k) =>
        `<li><p class="clip-fcq">"${esc(k.claim)}"${k.claimant ? ` <span>(${esc(k.claimant)})</span>` : ""}</p><p><a href="${esc(k.url)}" class="ulink" rel="noopener">${esc(ratingLine(k))}</a></p></li>`,
    )
    .join("")}</ul>`;
}

export function renderClip(
  r: ClipRow,
  opts: {
    signedIn?: boolean;
    factChecks?: FactCheck[];
    /** What is behind it (clips/record.ts), once the author has shown it. */
    record?: ClipRecord | null;
    /** Over the page while he reads it before it is on the site. */
    bar?: string;
  } = {},
): string {
  const rec = opts.record ?? null;
  const subject = r.source === "kino" ? null : subjectNamed(r.story);
  const title = clipHeadline(r);
  const src = sourceLink(r);
  const rel = related(r);
  const dur = lengthOf(r);
  // The record names who speaks where the captions did not.
  const turns =
    rec && rec.turns.length > 1 && !turnsOf(r).some((t) => t.speaker || t.name)
      ? rec.turns.map((t): ClipTurn => ({ speaker: t.who, party: null, text: t.text }))
      : exchange(r);
  const where = setting(r);
  const clock = clockOf(r);
  const fed = r.source === "fed";
  const un = r.source === "un" || r.source === "unifeed";
  const uf = r.source === "unifeed";
  const eu = r.source === "eu";
  const ns = r.source === "nasa";
  const dv = r.source === "dvids";
  const yt = isYouTube(r.source);
  const us = r.source === "ussen";
  const mt = r.source === "montage";
  const house = r.source !== "cpac" && !mt && !fed && !un && !dv && !eu && !ns && !yt && !us;
  const dek = r.dek ?? (r.quote ? `“${r.quote}”` : "");
  const ld = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: title,
    description: r.dek ?? r.quote ?? r.text.slice(0, 200),
    uploadDate: r.day,
    contentUrl: `https://canopticon.com/clips/${r.id}.mp4`,
    embedUrl: clipPlayer(r.id),
    thumbnailUrl: `https://canopticon.com/clips/${r.id}.jpg`,
    ...(dur ? { duration: `PT${dur}S` } : {}),
    transcript: turns.map((t) => `${speakerParts(t).name}: ${t.text}`).join("\n"),
    publisher: { "@type": "Organization", name: "Canopticon", url: "https://canopticon.com" },
  };

  // The pieces it bears on, as the site's own cards where the catalog has them.
  const items = new Map(catalog({ signedIn: false }).map((i) => [i.route, i]));
  const cards = rel.flatMap((x) => {
    const e = items.get(x.route)?.entry;
    return e ? [e] : [];
  });
  const loose = rel.filter((x) => !items.get(x.route)?.entry);

  const ex = turns
    .map((t) => {
      const p = speakerParts(t);
      return `<li class="cx"><div class="cx-who"><b>${esc(p.name)}</b>${p.about ? `<span>${esc(p.about)}</span>` : ""}</div><p>${esc(t.text)}</p></li>`;
    })
    .join("");
  const names = [...new Set(turns.map((t) => speakerParts(t).name))];

  const facts = [
    [
      "Where",
      house && /^Question Period$/.test(where) ? "Question Period, House of Commons" : cap(where),
    ],
    ["When", `${dayWords(r.day)}${clock ? `, ${clock}` : ""}`],
    ...(dur ? [["Length", `${runTime(dur)}`]] : []),
    [names.length > 1 ? "Speakers" : "Speaker", names.join("; ")],
    [
      "Captions",
      us
        ? "The US Senate's live captions"
        : yt || mt || r.source === "kino" || r.source === "own"
          ? "A machine transcript of the video's sound"
          : ns
            ? "NASA's captions"
            : dv
              ? "DVIDS's machine captions"
              : uf || eu
                ? "A machine transcript of the video's sound"
                : un
                  ? "UN Web TV's machine transcript"
                  : fed
                    ? "The Federal Reserve's transcript"
                    : r.source === "senvu"
                      ? "The Senate's closed captions"
                      : house
                        ? "The House's closed captions"
                        : "CPAC's captions",
    ],
  ]
    .map(([k, v]) => `<div class="pf-stack"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
    .join("");

  const background =
    (rec && recordBackground(rec)) ||
    (r.background || r.context
      ? `<h2>Background</h2>${r.background ? paras(r.background) : ""}${r.context ? `<p class="clip-rec"><strong>What the record shows.</strong> ${esc(r.context)}</p>` : ""}`
      : "");

  const body = `${opts.bar ?? ""}<article class="rpage clip-page"><header class="rp-head">${kindLine(
    "Video",
    {
      href: "/videos",
      name: house
        ? "From Parliament"
        : mt
          ? "Montage"
          : fed
            ? "From the Federal Reserve"
            : un
              ? "From the United Nations"
              : dv
                ? "From the Pentagon"
                : eu
                  ? "From the European Commission"
                  : ns
                    ? "From NASA"
                    : us
                      ? "From the US Senate"
                      : isYouTube(r.source)
                        ? `From ${ytFrom(r.source)}`
                        : r.source === "kino"
                          ? "From Kino Casino"
                          : "From CPAC",
    },
    // Not twice: "From CBC News" and then "CBC News".
    isYouTube(r.source) && ytFrom(r.source).toLowerCase() === where.toLowerCase() ? "" : cap(where),
    [],
    subject ? [{ href: subjectHref(subject), name: subject.name }] : [],
  )}<h1 class="h-display${title.length > 70 ? " long" : ""}">${esc(title)}</h1>${dek ? `<p class="dek">${esc(dek)}</p>` : ""}</header>
<figure class="clip-v"><video controls playsinline preload="metadata" poster="/clips/${r.id}.jpg" src="/clips/${r.id}.mp4"></video><figcaption>${esc(cap(where))}, ${esc(dayWords(r.day))}${clock ? `, ${esc(clock)}` : ""}${dur ? `. ${runTime(dur)}` : ""}.${src ? ` <a href="${esc(src.href)}" rel="noopener">${esc(src.label)}</a>.` : ""}</figcaption></figure>${clipEmbedControl(r)}
${r.story ? storyLineHtml(storyOfSubject(r.story)) : ""}<div class="rr"><div class="col prose clip-body">
${rec ? recordTop(rec) : ""}<h2>${mt ? "What is said" : "The exchange"}</h2>
<ol class="clip-ex">${ex}</ol>
${rec ? recordBefore(rec) : ""}${recordCards(r)}
${background}${factChecksBlock(opts.factChecks ?? [])}
${r.next ? `<h2>What happens next</h2>${paras(r.next)}` : ""}
${fileOfStory(r.story) ? `<p class="clip-file">This clip is in the file <a href="/files/${esc(fileOfStory(r.story)?.slug ?? "")}" class="ulink">${esc(fileOfStory(r.story)?.title ?? "")}</a>, with what each side has said and the figures.</p>` : ""}
${rel.length ? `<h2>On this site</h2>${cards.length ? `<div class="clip-rel">${entryGrid(cards)}</div>` : ""}${loose.length ? `<ul>${loose.map((x) => `<li><a href="${esc(x.route)}" class="ulink">${esc(x.title)}</a></li>`).join("")}</ul>` : ""}` : ""}
<h2>${mt ? "The recordings" : "Source"}</h2>
${mt ? montageList(r) : `<p>${esc(house ? `${r.source_title}, ${dayWords(r.day)}` : r.source_title)}.${src ? ` <a href="${esc(src.href)}" class="ulink" rel="noopener">${esc(src.label)}</a>.` : ""}</p>`}
<p class="clip-src">${r.source === "kino" ? esc(KINO_NOTE) : r.source === "own" ? "Made by Chris Telford for Canopticon." : mt ? esc(MONTAGE_NOTE) : yt ? esc(ytNote(r.source)) : us ? esc(USSEN_NOTE) : ns ? esc(NASA_NOTE) : eu ? esc(EU_NOTE) : dv ? esc(DVIDS_NOTE) : uf ? esc(UNIFEED_NOTE) : un ? esc(UN_NOTE) : fed ? esc(FED_NOTE) : house ? `${esc(r.source === "senvu" ? SENATE_NOTE : SPEAKER_NOTE)} The words above are the ${r.source === "senvu" ? "Senate's" : "House's"} closed captions, word for word; the captions in the video are timed to the speech.` : r.page_url?.includes("cpac.ca") ? esc(CPAC_WEB_NOTE) : "Video from CPAC, shown for news reporting with the source named. The words above are CPAC's own captions, word for word."}</p>
</div><aside class="rail"><dl class="pfacts">${facts}</dl><div class="pfacts-a"><a href="/clips/${r.id}.mp4" download="canopticon-clip-${r.id}.mp4" class="btn sm">Download the clip</a>${src ? `<a href="${esc(src.href)}" class="btn sm" rel="noopener">Full recording</a>` : ""}</div></aside></div>${r.source === "kino" ? "" : afterClip(r.id, r.story)}</article>`;
  return shell({
    title,
    description: r.dek ?? (r.quote ? `“${r.quote}”` : title),
    path: `/clips/${r.id}`,
    nav: "videos",
    ogType: "article",
    signedIn: opts.signedIn ?? false,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<meta property="og:video" content="https://canopticon.com/clips/${r.id}.mp4" />
<meta property="og:video:type" content="video/mp4" />
${clipHead(r)}
<link rel="alternate" type="text/markdown" href="/clips/${r.id}.md" />`,
    body,
  });
}
