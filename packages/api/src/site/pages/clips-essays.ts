// The Video essays tab (2026-12-10): the pieces a video essay can be made
// from, newest first, each with what it would draw on (clips of its story,
// its chart, its top's length read aloud), and the essays already started.
// A video essay is a news package that starts from a piece (clips/essay.ts).

import { topOf } from "../../clips/package";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";

export interface EssayPiece {
  slug: string;
  title: string;
  date: string;
  news: boolean;
  /** Cut clips related to it. */
  clips: number;
  chart: boolean;
  /** Words in its top, the script. */
  words: number;
}

export interface EssayStarted {
  id: string;
  slug: string;
  title: string;
  status: string;
  out_id: string | null;
  when: string;
}

const STATUS: Record<string, string> = {
  draft: "Script ready, not recorded",
  recording: "Recording",
  recorded: "Recorded, waiting to be made",
  rendering: "Being made",
  done: "Made",
  failed: "Failed",
};

/** A piece's words read aloud, at about 2.6 words a second. */
export const readAloud = (words: number) => {
  const s = Math.round(words / 2.6);
  return s < 90 ? `about ${s} seconds` : `about ${Math.round(s / 60)} minutes`;
};

export function piecesFor(
  arts: Array<{
    slug: string;
    title: string;
    headline?: string;
    date: string;
    news?: boolean | string;
    body: string;
    chart?: string[];
    withdrawn?: unknown;
  }>,
  clipCount: Map<string, number>,
  limit = 40,
): EssayPiece[] {
  return arts
    .filter((a) => !a.withdrawn)
    .sort((x, y) => y.date.localeCompare(x.date))
    .slice(0, limit)
    .map((a) => ({
      slug: a.slug,
      title: a.headline || a.title,
      date: a.date,
      news: a.news === true || a.news === "true",
      clips: clipCount.get(`/articles/${a.slug}`) ?? 0,
      chart: !!a.chart?.length,
      words: topOf(a.body).split(/\s+/).filter(Boolean).length,
    }));
}

export function renderEssays(a: {
  pieces: EssayPiece[];
  started: EssayStarted[];
  flash: { error?: string | undefined; done?: string | undefined };
}): string {
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const has = new Set(a.started.map((e) => e.slug));
  const started = a.started.length
    ? `<section class="adm-card up"><h2 class="sec-h">Started <span class="sec-m">${a.started.length}</span></h2><ol class="up-l">${a.started
        .map(
          (e) =>
            `<li class="up-r"><div class="up-h"><div><h3 class="cq-h"><a href="/admin/clips/essays/${e.id}">${esc(e.title)}</a></h3><p class="adm-k">${esc(STATUS[e.status] ?? e.status)}, ${esc(e.when.slice(0, 10))}${e.out_id ? ` · <a href="/admin/clips/${e.out_id}" class="ulink">the video</a>` : ""}</p></div></div></li>`,
        )
        .join("")}</ol></section>`
    : "";
  const rows = a.pieces
    .map((p) => {
      const draws = [
        p.clips ? `${p.clips} clip${p.clips === 1 ? "" : "s"}` : "no clips yet",
        p.chart ? "a chart" : "",
      ]
        .filter(Boolean)
        .join(", ");
      return `<li class="up-r"><div class="up-h"><div class="es-m"><h3 class="cq-h"><a href="/articles/${esc(p.slug)}">${esc(p.title)}</a></h3><p class="adm-k">${esc(p.date)}${p.news ? ", news" : ""} · the top reads in ${esc(readAloud(p.words))} · ${esc(draws)}</p></div><form method="post" action="/op/admin/clips/essay/new"><input type="hidden" name="slug" value="${esc(p.slug)}"><button type="submit" class="btn sm${has.has(p.slug) ? "" : " primary"}">${has.has(p.slug) ? "Make another" : "Make a video essay"}</button></form></div></li>`;
    })
    .join("");
  const body = `${adminHead(
    "Video essays",
    "A video essay is a piece spoken by you: its top is the script, read to camera, and while you speak the clips of its story, its chart and the statements in its story file are shown under your sentences. Your face opens and closes it. Pick a piece, record one take, and it is made in a few minutes.",
  )}${clipsTabs("essays")}${note}${started}<section class="adm-card up"><h2 class="sec-h">Pieces <span class="sec-m">${a.pieces.length}</span></h2><p class="adm-k">Newest first. A piece with clips of its story makes the fullest essay; one without is your face, its chart and its cards.</p><ol class="up-l">${rows}</ol></section>`;
  return shell({
    title: "Video essays",
    description: "Make a video essay from a piece.",
    path: "/admin/clips/essays",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("studio", body),
  });
}
