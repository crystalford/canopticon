// The brand book (2026-12-10, the author: a page that "will always update
// whenever we generate imagery, the logo, basically ads, or like these cover
// images", so the style and "the vocabulary of how we're … describing what
// Canopticon is" can be watched as it grows, "almost like a timeline"). In
// Admin: the mark and the palette as they stand, the words (every line used,
// tried or dropped, dated), and a timeline of everything made, newest first,
// with its files. Two entries are live: the newest covers and the newest clip
// stills come from the site itself, so they change as the site does. Files
// are kept in content/brand/files and copied to R2 on deploy.

import type { BrandBook, BrandEntry, BrandLine } from "../content/store";
import { esc, shell } from "../layout";
import { markSvg } from "../mark";
import { adminFrame, adminHead } from "./admin-frame";
import { settingsBack } from "./clips-tabs";
import { COVER_TOKENS } from "./cover-tokens";
import type { Entry } from "./entry";
import { entryGrid } from "./entry";
import { rowFold, rowGroup } from "./rows";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const dateWords = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return `${day} ${MONTHS[(m ?? 1) - 1]} ${y}`;
};

export const brandFile = (name: string) => `/admin/brand/files/${encodeURIComponent(name)}`;

/** The covers' six colours, the white of the point, and one lighter shade. */
const SWATCHES: Array<[string, keyof typeof COVER_TOKENS]> = [
  ["Navy", "navy-a"],
  ["Cobalt", "cobalt-a"],
  ["Ocean", "ocean-a"],
  ["Plum", "plum-a"],
  ["Slate", "slate-a"],
  ["Ink", "ink-a"],
  ["White, the point", "card"],
  ["Cobalt's lighter shade", "cobalt-t"],
];

function nowCard(): string {
  const swatches = SWATCHES.map(
    ([name, k]) =>
      `<li><span class="br-sw" style="background:${COVER_TOKENS[k][0]}"></span><b>${esc(name)}</b><span class="adm-k">${COVER_TOKENS[k][0]}</span></li>`,
  ).join("");
  return `<section class="adm-card br-now">
<div class="br-marks"><figure class="br-mk light">${markSvg(88, true, "br-mk-svg")}<figcaption>On light</figcaption></figure><figure class="br-mk dark">${markSvg(88, false, "br-mk-svg")}<figcaption>On dark</figcaption></figure></div>
<div class="br-type"><p class="br-type-a">Geist</p><p class="br-type-b">Headings at 700, the mark at 900, captions at 600.</p><p class="adm-k">One face for the site, the covers and the clips.</p></div>
<ul class="br-pal">${swatches}</ul>
</section>`;
}

const STATUS_ORDER: BrandLine["status"][] = ["in use", "on banners", "tried", "dropped"];
const STATUS_NAME: Record<BrandLine["status"], string> = {
  "in use": "On the site now",
  "on banners": "On the banners",
  tried: "Tried",
  dropped: "Dropped",
};

function lineRow(l: BrandLine): string {
  return `<li class="br-line${l.status === "dropped" ? " gone" : ""}"><p class="br-said">${esc(l.text)}</p><p class="adm-k">${esc(dateWords(l.date))}${l.where ? `. ${esc(l.where)}` : ""}${l.note ? `. ${esc(l.note)}` : ""}</p></li>`;
}

/** The lines, one row for each place they stand, opened when wanted. */
function words(lines: BrandLine[]): string[] {
  return STATUS_ORDER.flatMap((s) => {
    const ls = lines.filter((l) => l.status === s);
    return ls.length
      ? [
          rowFold(
            {
              title: STATUS_NAME[s],
              about: `${ls.length} ${ls.length === 1 ? "line" : "lines"}`,
              id: `words-${s.replace(" ", "-")}`,
            },
            `<ul class="br-lines">${ls.map(lineRow).join("")}</ul>`,
          ),
        ]
      : [];
  });
}

export interface BrandLive {
  /** The newest pieces, drawn as the site draws them. */
  covers: Entry[];
  /** The newest clips: id and headline. */
  clips: Array<{ id: string; headline: string }>;
}

function liveStrip(kind: BrandEntry["live"], live: BrandLive): string {
  if (kind === "covers")
    return live.covers.length
      ? `<div class="br-live"><p class="adm-k">Live: the newest covers on the site.</p>${entryGrid(live.covers.slice(0, 3))}</div>`
      : "";
  if (kind === "clips")
    return live.clips.length
      ? `<div class="br-live"><p class="adm-k">Live: the newest clips.</p><ul class="br-thumbs">${live.clips
          .slice(0, 4)
          .map(
            (c) =>
              `<li><a href="/admin/clips/${encodeURIComponent(c.id)}"><img src="/clips/${encodeURIComponent(c.id)}.jpg" alt="" loading="lazy"></a><span>${esc(c.headline)}</span></li>`,
          )
          .join("")}</ul></div>`
      : "";
  return "";
}

function entryRow(e: BrandEntry, live: BrandLive): string {
  const files = (e.files ?? [])
    .map(
      (f) =>
        `<li><a href="${brandFile(f.file)}" target="_blank" rel="noopener"><img src="${brandFile(f.file)}" alt="${esc(f.label ?? f.file)}" loading="lazy"></a><span>${esc(f.label ?? f.file)}</span><a class="btn sm br-dl" href="${brandFile(f.file)}" download="${esc(f.file)}">Download</a></li>`,
    )
    .join("");
  return `<li class="br-entry"><div class="br-when"><span>${esc(dateWords(e.date))}</span><span class="adm-tag">${esc(e.kind)}</span></div><div class="br-what"><h3>${esc(e.title)}</h3>${e.note ? `<p>${esc(e.note)}</p>` : ""}${files ? `<ul class="br-thumbs">${files}</ul>` : ""}${liveStrip(e.live, live)}</div></li>`;
}

/** What has been made, one row for each kind, newest first inside. */
function made(entries: BrandEntry[], live: BrandLive): string[] {
  return [...new Set(entries.map((e) => e.kind))].map((k) => {
    const of = entries.filter((e) => e.kind === k);
    return rowFold(
      {
        title: k,
        about: esc(`${of.length === 1 ? "" : `${of.length}, the newest: `}${of[0]?.title ?? ""}`),
        id: `made-${k.toLowerCase()}`,
      },
      `<ol class="br-timeline">${of.map((e) => entryRow(e, live)).join("")}</ol>`,
    );
  });
}

export function renderBrand(book: BrandBook, live: BrandLive): string {
  const body = `${settingsBack()}${adminHead(
    "Brand",
    "The mark, the colours, the words and everything made with them.",
  )}
${nowCard()}
${rowGroup("The words", words(book.lines))}
${rowGroup("Everything made", made(book.entries, live))}
<p class="adm-k br-how">Files live in the repository under content/brand, with each line and entry in brand.json. Whenever a session makes a logo, a banner, an ad, a cover style or a clip look, it adds the files and an entry there, and this page shows them after the next deploy.</p>`;
  return shell({
    title: "Brand",
    description: "Canopticon's brand book.",
    path: "/admin/brand",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("settings", body),
  });
}
