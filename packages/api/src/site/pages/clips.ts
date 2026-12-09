// /clips and /clips/<id> (2026-12-08): one clip a day from Parliament and
// CPAC, chosen by the clipper (src/clips/), with the words as captioned, who
// said them, where and when, a link to the full recording, and the pieces on
// this site that bear on it. The page (2026-12-08, second pass, the author
// found the first one odd at the top and thin): a headline naming the
// subject, a dek, the video, the exchange turn by turn with who spoke, the
// background, what happens next, the pieces it bears on as cards, and the
// facts in the side column. House video is reproduced under the Speaker's
// permission: accurate, not presented as official.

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
import { clipCardHtml, runTime } from "../../clips/shelf";
import { catalog } from "../catalog";
import { esc, pageHead, shell } from "../layout";
import { entryGrid } from "./entry";
import { kindLine } from "./head";

const SPEAKER_NOTE =
  "House of Commons proceedings, reproduced under the Speaker's permission. This is not an official record; the official record is Hansard.";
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

/** The turns, or one turn made from the moment where none were stored. */
function exchange(r: ClipRow): ClipTurn[] {
  const t = turnsOf(r);
  return t.length ? t : [{ speaker: r.speaker, party: r.party, text: r.text }];
}

const cardOf = (r: ClipRow) =>
  clipCardHtml({
    id: r.id,
    title: clipHeadline(r),
    where: setting(r),
    day: r.day,
    dek: r.dek ?? (r.quote ? `“${r.quote}”` : null),
    seconds: lengthOf(r),
  });

/** The rooms the Videos page can be narrowed to, in this order. */
export const ROOMS: Array<{ id: Room; name: string }> = [
  { id: "house", name: "House of Commons" },
  { id: "senate", name: "Senate" },
  { id: "committees", name: "Committees" },
  { id: "cpac", name: "CPAC" },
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

/** The Videos page (2026-12-09, the author: it said "From Parliament" though
 *  the Senate and committees had joined, and was not newest first): a filter
 *  by room, then one shelf a day, newest first. */
export function renderClips(
  rows: ClipRow[],
  opts: { signedIn?: boolean; room?: string | undefined } = {},
): string {
  const counts = new Map<Room, number>();
  for (const r of rows) for (const x of roomsOf(r)) counts.set(x, (counts.get(x) ?? 0) + 1);
  const room = ROOMS.find((x) => x.id === opts.room && counts.get(x.id))?.id;
  const shown = newestFirst(room ? rows.filter((r) => roomsOf(r).includes(room)) : rows);
  const rooms = ROOMS.filter((x) => counts.get(x.id));
  const filter =
    rooms.length > 1
      ? `<nav class="seg clip-rooms" aria-label="Where it was said"><a href="/videos"${room ? "" : ' aria-current="true"'}>All <span class="n">${rows.length}</span></a>${rooms
          .map(
            (x) =>
              `<a href="/videos?in=${x.id}"${room === x.id ? ' aria-current="true"' : ""}>${esc(x.name)} <span class="n">${counts.get(x.id)}</span></a>`,
          )
          .join("")}</nav>`
      : "";
  const days = [...new Set(shown.map((r) => r.day))];
  const shelves = days
    .map(
      (d) =>
        `<div class="sec-h"><h2>${esc(dayHeading(d))}</h2></div><ul class="clip-grid">${shown
          .filter((r) => r.day === d)
          .map(cardOf)
          .join("")}</ul>`,
    )
    .join("");
  const notes = [
    ...(rows.some((r) => r.source === "parlvu") ? [SPEAKER_NOTE] : []),
    ...(rows.some((r) => r.source === "senvu" || roomsOf(r).includes("senate"))
      ? [SENATE_NOTE]
      : []),
  ];
  const body = `${pageHead({
    title: "Videos",
    label: "Videos",
    dek: "Clips from the House of Commons, the Senate and their committees, with who spoke, the words as captioned, the background and a link to the full recording.",
  })}<div class="col-wide">${filter}${
    rows.length
      ? shelves
      : '<p class="clip-none">The first clip will appear here after the next sitting day.</p>'
  }${(notes.length ? notes : [SPEAKER_NOTE]).map((n) => `<p class="clip-src">${esc(n)}</p>`).join("")}</div>`;
  return shell({
    title: "Videos",
    description:
      "Clips from the House of Commons, the Senate and their committees, with the words as captioned and a link to the full recording.",
    path: "/videos",
    nav: "videos",
    signedIn: opts.signedIn ?? false,
    noindex: Boolean(opts.room),
    body,
  });
}

export function renderClip(r: ClipRow, opts: { signedIn?: boolean } = {}): string {
  const title = clipHeadline(r);
  const src = sourceLink(r);
  const rel = related(r);
  const dur = lengthOf(r);
  const turns = exchange(r);
  const where = setting(r);
  const clock = clockOf(r);
  const house = r.source !== "cpac";
  const dek = r.dek ?? (r.quote ? `“${r.quote}”` : "");
  const ld = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: title,
    description: r.dek ?? r.quote ?? r.text.slice(0, 200),
    uploadDate: r.day,
    contentUrl: `https://canopticon.com/clips/${r.id}.mp4`,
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
      r.source === "senvu"
        ? "The Senate's closed captions"
        : house
          ? "The House's closed captions"
          : "CPAC's captions",
    ],
  ]
    .map(([k, v]) => `<div class="pf-stack"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
    .join("");

  const background =
    r.background || r.context
      ? `<h2>Background</h2>${r.background ? paras(r.background) : ""}${r.context ? `<p class="clip-rec"><strong>What the record shows.</strong> ${esc(r.context)}</p>` : ""}`
      : "";

  const body = `<article class="rpage clip-page"><header class="rp-head">${kindLine(
    "Video",
    { href: "/videos", name: house ? "From Parliament" : "From CPAC" },
    cap(where),
  )}<h1 class="h-display${title.length > 70 ? " long" : ""}">${esc(title)}</h1>${dek ? `<p class="dek">${esc(dek)}</p>` : ""}</header>
<figure class="clip-v"><video controls playsinline preload="metadata" poster="/clips/${r.id}.jpg" src="/clips/${r.id}.mp4"></video><figcaption>${esc(cap(where))}, ${esc(dayWords(r.day))}${clock ? `, ${esc(clock)}` : ""}${dur ? `. ${runTime(dur)}` : ""}.${src ? ` <a href="${esc(src.href)}" rel="noopener">${esc(src.label)}</a>.` : ""}</figcaption></figure>
<div class="rr"><div class="col prose clip-body">
<h2>The exchange</h2>
<ol class="clip-ex">${ex}</ol>
${background}
${r.next ? `<h2>What happens next</h2>${paras(r.next)}` : ""}
${rel.length ? `<h2>On this site</h2>${cards.length ? `<div class="clip-rel">${entryGrid(cards)}</div>` : ""}${loose.length ? `<ul>${loose.map((x) => `<li><a href="${esc(x.route)}" class="ulink">${esc(x.title)}</a></li>`).join("")}</ul>` : ""}` : ""}
<h2>Source</h2>
<p>${esc(house ? `${r.source_title}, ${dayWords(r.day)}` : r.source_title)}.${src ? ` <a href="${esc(src.href)}" class="ulink" rel="noopener">${esc(src.label)}</a>.` : ""}</p>
<p class="clip-src">${house ? `${esc(r.source === "senvu" ? SENATE_NOTE : SPEAKER_NOTE)} The words above are the ${r.source === "senvu" ? "Senate's" : "House's"} closed captions, word for word; the captions in the video are timed to the speech.` : "Video from CPAC, shown for news reporting with the source named. The words above are CPAC's own captions, word for word."}</p>
</div><aside class="rail"><dl class="pfacts">${facts}</dl><div class="pfacts-a"><a href="/clips/${r.id}.mp4" download="canopticon-clip-${r.id}.mp4" class="btn sm">Download the clip</a>${src ? `<a href="${esc(src.href)}" class="btn sm" rel="noopener">Full recording</a>` : ""}</div></aside></div></article>`;
  return shell({
    title,
    description: r.dek ?? (r.quote ? `“${r.quote}”` : title),
    path: `/clips/${r.id}`,
    nav: "videos",
    ogType: "article",
    signedIn: opts.signedIn ?? false,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<meta property="og:video" content="https://canopticon.com/clips/${r.id}.mp4" />
<meta property="og:video:type" content="video/mp4" />`,
    body,
  });
}
