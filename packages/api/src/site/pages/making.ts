// Stories, Making (2026-12-25): everything he has begun, with where it
// stands, and the ways to begin something. Pieces, videos, ideas and practice
// had each been a tab.

import { on } from "../../addons/state";
import { type Making, type MakingKind, isResting } from "../../story/making";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";
import { rowGroup, rowOf } from "./rows";

const icon = (d: string) =>
  `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PEN = icon('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>');
const FILM = icon(
  '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M10 9.5v5l4.5-2.5z"/>',
);
const MIC = icon(
  '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
);
const LENS = icon('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>');
const MARK: Record<MakingKind, string> = {
  Piece: PEN,
  Research: LENS,
  Video: FILM,
  Essay: FILM,
  Commentary: MIC,
  "News package": MIC,
};
const WORD: Record<MakingKind, string> = {
  Piece: "Piece",
  Research: "Research",
  Video: "Video",
  Essay: "Video essay",
  Commentary: "Commentary",
  "News package": "News package",
};

const day = (at: string) => {
  const d = new Date(/T/.test(at) ? at : `${at.replace(" ", "T")}Z`);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        timeZone: "America/Toronto",
      });
};

export function renderMaking(a: {
  list: Making[];
  ideas: number;
  practised: string | null;
  flash: { error?: string | undefined; done?: string | undefined };
  now?: Date;
}): string {
  const now = a.now ?? new Date();
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const line = (m: Making) =>
    rowOf({
      href: m.href,
      title: m.title,
      mark: MARK[m.kind],
      about: esc([`${WORD[m.kind]}, ${m.state}`, day(m.at)].filter(Boolean).join(". ")),
    });
  const resting = (m: Making) => isResting(m, now);
  const fresh = a.list.filter((m) => !resting(m) && !m.untouched);
  const old = a.list.filter((m) => resting(m) && !m.untouched);
  const never = a.list.filter((m) => m.untouched);
  const waits = fresh.filter((m) => m.yours);
  const begun = fresh.filter((m) => !m.yours);
  const begin = [
    on("pieces") ? '<a href="/admin?begin=piece" class="btn primary">Write a piece</a>' : "",
    on("videos") ? '<a href="/admin/clips/essays" class="btn">Make a video</a>' : "",
    on("commentary") && on("clips")
      ? '<a href="/admin/clips" class="btn">Talk over a clip</a>'
      : "",
  ].join("");
  const more = [
    on("videos")
      ? rowOf({
          href: "/admin/clips/essays",
          title: "Video ideas",
          about: a.ideas
            ? `${a.ideas} from what is already on the site`
            : "Found from what is already on the site",
        })
      : "",
    on("videos")
      ? rowOf({
          href: "/admin/productions",
          title: "Videos, shot by shot",
          about: "Their pictures and your voice",
        })
      : "",
    on("practice")
      ? rowOf({
          href: "/admin/practice",
          title: "Practise talking about a piece",
          about: a.practised
            ? `Last on ${esc(day(a.practised))}`
            : "Read one aloud and get your pace back",
        })
      : "",
  ].filter(Boolean);
  const body = `${adminHead("Making", "Everything you have begun, and where it stands.")}${clipsTabs("making")}${note}${begin ? `<div class="mk-go">${begin}</div>` : ""}${
    fresh.length
      ? `${rowGroup("Ready for you", waits.map(line))}${rowGroup("Under way", begun.map(line))}`
      : `<section class="adm-card"><p class="adm-q">Nothing under way.${old.length ? " What you have not touched in three weeks is below." : " Begin something above, or open a story and make something from it."}</p></section>`
  }${old.length ? `<details class="rw-old"><summary>Not touched in three weeks (${old.length})</summary>${rowGroup("Begun earlier", old.map(line))}</details>` : ""}${never.length ? `<details class="rw-old"><summary>Set up and not started (${never.length})</summary>${rowGroup("Nothing in them yet", never.map(line))}</details>` : ""}${rowGroup("More", more)}`;
  return shell({
    title: "Making",
    description: "What is being made.",
    path: "/admin/making",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", body),
  });
}
