// The Video essays tab (2026-12-10; ideas first since 2026-12-13, the
// author: one piece read out was "too much like a direct essay -> video
// essay pipeline"). Ideas proposed from across the site come first, each
// with its question, its point and what it draws on; then the essays
// started; then, folded, the old way in: one piece's top as the script.

import type { EssayIdea, IdeaDraw } from "../../clips/essay-ideas";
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

const DRAW_KIND: Record<IdeaDraw["kind"], string> = {
  piece: "Piece",
  theory: "Theory",
  report: "Research",
  file: "Story file",
  story: "Clips",
  question: "Open question",
};

/** What an idea draws on, as links where there is a page. */
export function drawsHtml(draws: IdeaDraw[]): string {
  return draws
    .map((d) => {
      const what = `<span class="ei-k">${esc(DRAW_KIND[d.kind])}</span> ${esc(d.label)}${d.kind === "story" && d.clips?.length ? ` (${d.clips.length} clip${d.clips.length === 1 ? "" : "s"})` : ""}`;
      return d.href
        ? `<a class="ei-d" href="${esc(d.href)}">${what}</a>`
        : `<span class="ei-d">${what}</span>`;
    })
    .join("");
}

function ideaCard(i: EssayIdea): string {
  const status = (to: string, label: string, cls = "btn sm") =>
    `<form method="post" action="/op/admin/clips/essay/idea-status"><input type="hidden" name="id" value="${esc(i.id)}"><input type="hidden" name="to" value="${to}"><button type="submit" class="${cls}">${label}</button></form>`;
  const actions =
    i.status === "made" && i.commentary_id
      ? `<a href="/admin/clips/essays/${esc(i.commentary_id)}" class="btn sm primary">Open the essay</a>`
      : `<form method="post" action="/op/admin/clips/essay/from-idea"><input type="hidden" name="id" value="${esc(i.id)}"><button type="submit" class="btn sm primary">Make this one</button></form>${i.status === "kept" ? status("new", "Unkeep") : status("kept", "Keep")}${status("dismissed", "Set aside", "btn sm ghost")}`;
  return `<li class="ei" id="idea-${esc(i.id)}"><div class="ei-top"><h3 class="ei-t">${esc(i.title)}</h3>${i.status === "kept" ? '<span class="adm-tag q">Kept</span>' : ""}${i.status === "made" ? '<span class="adm-tag ok">Made</span>' : ""}</div>
<p class="adm-k">${esc(i.shape)} · about ${i.minutes} minutes</p>
<p class="ei-q">${esc(i.question)}</p>
<p class="ei-p">${esc(i.point)}</p>
${i.why ? `<p class="ei-w"><strong>Why someone would watch:</strong> ${esc(i.why)}</p>` : ""}
<div class="ei-ds"><span class="ei-lab">Draws on</span>${drawsHtml(i.draws)}</div>
${i.needs ? `<p class="ei-n"><strong>Still to find:</strong> ${esc(i.needs)}</p>` : ""}
<div class="ei-a">${actions}</div></li>`;
}

export function ideasSection(ideas: EssayIdea[], looking: boolean): string {
  const live = ideas.filter((i) => i.status !== "dismissed");
  const ordered = [
    ...live.filter((i) => i.status === "kept"),
    ...live.filter((i) => i.status === "new"),
    ...live.filter((i) => i.status === "made"),
  ];
  const aside = ideas.filter((i) => i.status === "dismissed");
  const find = `<form method="post" action="/op/admin/clips/essay/ideas"><button type="submit" class="btn${ordered.length ? "" : " primary"}"${looking ? " disabled" : ""}>${looking ? "Looking for ideas…" : ordered.length ? "Find more ideas" : "Find ideas"}</button></form>`;
  const bar = looking
    ? '<div class="jrow" data-job-for="ideas"><div class="jbar"><span style="width:5%"></span></div><span class="job-n">Claude is reading the site, about a minute and a half</span></div>'
    : "";
  return `<section class="adm-card up"><div class="ei-head"><h2 class="sec-h">Ideas <span class="sec-m">${ordered.length}</span></h2>${find}</div>
<p class="adm-k">Each idea is a new video, not a piece read out: it joins things on the site, zooms out from them, runs a theory on the news, or follows one thing through time. Make this one writes a script from everything it draws on; the video then shows their clips, charts and statements under your voice.</p>${bar}
${ordered.length ? `<ol class="ei-l">${ordered.map(ideaCard).join("")}</ol>` : looking ? "" : '<p class="adm-k">No ideas yet. Find ideas reads the whole site, about a minute and a half, a few cents.</p>'}
${
  aside.length
    ? `<details class="ei-aside"><summary>Set aside (${aside.length})</summary><ol class="ei-l">${aside
        .map(
          (i) =>
            `<li class="ei small" id="idea-${esc(i.id)}"><div class="ei-top"><h3 class="ei-t">${esc(i.title)}</h3><form method="post" action="/op/admin/clips/essay/idea-status"><input type="hidden" name="id" value="${esc(i.id)}"><input type="hidden" name="to" value="new"><button type="submit" class="btn sm">Put it back</button></form></div><p class="ei-q">${esc(i.question)}</p></li>`,
        )
        .join("")}</ol></details>`
    : ""
}</section>`;
}

export function renderEssays(a: {
  pieces: EssayPiece[];
  started: EssayStarted[];
  ideas?: EssayIdea[];
  looking?: boolean;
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
    "You speak to camera; under your voice run the clips, charts and quoted statements the essay draws on, and your face opens and closes it. Start from an idea, record one take, and it is made in a few minutes.",
  )}${clipsTabs("essays")}${note}${ideasSection(a.ideas ?? [], a.looking ?? false)}${started}<details class="adm-card up ei-pieces"><summary class="sec-h">Or read one piece out <span class="sec-m">${a.pieces.length}</span></summary><p class="adm-k">The piece's top is the script, unchanged. Newest first.</p><ol class="up-l">${rows}</ol></details>`;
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
