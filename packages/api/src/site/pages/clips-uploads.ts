// To upload by hand (2026-12-10, the author: "not everything is just about a
// short… we do short form, we do long form, we do medium form", and Buffer
// posts only three a day to YouTube): every cut on the site from the last
// week, ranked, split by length, each with its files to download, a title and
// a description to copy, and a button to mark it uploaded to YouTube.

import { type ClipRow, credited, setting, sourceLink } from "../../clips/data";
import { fileOfStory } from "../content/store";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsFilter, clipsTabs } from "./clips-tabs";

export const UPLOAD_DAYS = 7;
/** Short form: YouTube Shorts and Instagram take three minutes. */
export const SHORT_MAX = 180;
/** Medium form up to ten minutes; past that, long form. */
export const MEDIUM_MAX = 600;

export type Form = "short" | "medium" | "long";
export const lengthOf = (r: Pick<ClipRow, "clip_start" | "clip_end">) =>
  Math.max(0, (r.clip_end ?? 0) - (r.clip_start ?? 0));
export const formOf = (seconds: number): Form =>
  seconds <= SHORT_MAX ? "short" : seconds <= MEDIUM_MAX ? "medium" : "long";

const runTime = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const dayWords = (d: string) => {
  const t = new Date(`${d}T12:00:00Z`);
  return Number.isNaN(t.getTime())
    ? d
    : t.toLocaleDateString("en-CA", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });
};

/** The title as YouTube takes it: the headline, at most 100 characters. */
export function uploadTitle(r: ClipRow): string {
  const t = (r.headline?.trim() || r.speaker || "A clip").replace(/\s+/g, " ");
  return t.length > 100 ? `${t.slice(0, 99).trimEnd()}…` : t;
}

/** The pieces a clip bears on and its story file, as lines with their
 *  addresses, or "" when there are none. */
export function readMore(r: ClipRow): string {
  let rel: Array<{ route: string; title: string }> = [];
  try {
    rel = JSON.parse(r.related || "[]");
  } catch {}
  const lines = rel
    .filter((x) => x.route?.startsWith("/") && x.title)
    .slice(0, 3)
    .map((x) => `${x.title}: https://canopticon.com${x.route}`);
  const file = fileOfStory(r.story);
  if (file)
    lines.push(
      `The story so far, with what each side has said: https://canopticon.com/files/${file.slug}`,
    );
  return lines.length ? `Read more:\n${lines.join("\n")}` : "";
}

/** The description: the dek and background, where and when, the source and
 *  its terms, and the clip's page with the full exchange. */
export function uploadDescription(r: ClipRow): string {
  const house = r.source === "parlvu" || r.source === "senvu";
  const where = setting(r);
  const src = sourceLink(r);
  const terms = house
    ? `${r.source === "senvu" ? "Senate of Canada" : "House of Commons"} proceedings, reproduced under the ${r.source === "senvu" ? "Senate's" : "Speaker's"} permission. Not an official record.`
    : "";
  const parts = [
    r.dek?.trim() ?? "",
    r.background?.trim() ?? "",
    `${where.charAt(0).toUpperCase()}${where.slice(1)}, ${dayWords(r.day)}.`,
    terms,
    src ? `Source: ${src.href}` : "",
    `The full exchange and its background: https://canopticon.com/clips/${r.id}`,
    // What the clip bears on (2026-12-17, the author's "let's do all of
    // them" on getting traffic from video): a long video's description is
    // the one place on YouTube a link can be clicked, so it names the pieces
    // and the story file behind it.
    readMore(r),
  ].filter(Boolean);
  return credited(parts.join("\n\n"), r);
}

const sentTo = (r: ClipRow): string[] => {
  let sent: Array<{ service?: string }> = [];
  try {
    sent = JSON.parse(r.buffer_sent || "[]");
  } catch {}
  const s = [...new Set(sent.map((x) => x.service).filter(Boolean) as string[])];
  const out = s.map((x) =>
    x === "youtube"
      ? "YouTube Shorts"
      : x === "tiktok"
        ? "TikTok"
        : x === "instagram"
          ? "Instagram"
          : x,
  );
  if (r.youtube_manual_at) out.push("YouTube (by hand)");
  if (r.x_id) out.push("X");
  return out;
};

/** Whether a clip is already on YouTube, uploaded directly or through Buffer. */
const onYouTube = (r: ClipRow): { id?: string } | null => {
  try {
    const x = (
      JSON.parse(r.buffer_sent || "[]") as Array<{ service?: string; id?: string; name?: string }>
    ).find((b) => b.service === "youtube");
    return x ? (x.name === "direct" && x.id ? { id: x.id } : {}) : null;
  } catch {
    return null;
  }
};

function row(r: ClipRow, rank: number, youtube = false): string {
  const len = lengthOf(r);
  const score = (r.post_score ?? 0) + (r.post_timing ?? 0);
  const sent = sentTo(r);
  const tid = `ut-${r.id}`;
  const did = `ud-${r.id}`;
  const files = [
    `<a href="/clips/${r.id}.mp4" download="${esc(r.id)}-wide.mp4" class="btn sm">Horizontal video</a>`,
    r.vertical_key
      ? `<a href="/clips/${r.id}-v.mp4" download="${esc(r.id)}-vertical.mp4" class="btn sm">Vertical video</a>`
      : "",
    `<a href="/clips/${r.id}.jpg" download="${esc(r.id)}.jpg" class="btn sm ghost">Thumbnail</a>`,
  ].join("");
  const mark = r.youtube_manual_at
    ? `<form method="post" action="/op/admin/clips/uploaded"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="undo" value="1"><button type="submit" class="btn sm ghost">Not uploaded after all</button></form>`
    : `<form method="post" action="/op/admin/clips/uploaded"><input type="hidden" name="id" value="${r.id}"><button type="submit" class="btn sm primary">Mark as uploaded to YouTube</button></form>`;
  // Direct to YouTube (2026-12-11): the button does the upload in the background.
  const yt = onYouTube(r);
  const direct = yt?.id
    ? `<a href="https://youtu.be/${esc(yt.id)}" class="btn sm" rel="noopener">See it on YouTube</a>`
    : yt
      ? ""
      : youtube && !r.youtube_manual_at
        ? [
            (len ?? 999) <= 180 || r.vertical_key
              ? {
                  form: "short",
                  label: `Upload the vertical${(len ?? 999) <= 180 ? " as a Short" : ""}`,
                }
              : null,
            { form: "video", label: "Upload the horizontal" },
          ]
            .map((x) =>
              x
                ? `<form method="post" action="/op/admin/clips/youtube/send"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="from" value="uploads"><input type="hidden" name="form" value="${x.form}"><button type="submit" class="btn sm${x.form === ((len ?? 999) <= 180 ? "short" : "video") ? " primary" : ""}">${x.label}</button></form>`
                : "",
            )
            .join("")
        : "";
  return `<li class="up-r" id="u-${r.id}"><div class="up-h"><span class="up-n">${rank}</span><div><a href="/admin/clips/${r.id}" class="ulink"><b>${esc(uploadTitle(r))}</b></a><p class="adm-k">${esc(dayWords(r.day))} · ${esc(setting(r))} · ${runTime(len)} · scored ${score}${r.post_timing ? ` (with ${r.post_timing} for timing)` : ""}${sent.length ? ` · already on ${esc(sent.join(", "))}` : ""}</p></div></div>
<video class="up-v" controls preload="none" playsinline poster="/clips/${r.id}.jpg" src="/clips/${r.id}.mp4" aria-label="${esc(uploadTitle(r))}"></video>
<details class="up-d"><summary>Files, title and description</summary><div class="cc-acts">${files}</div>
<label class="adm-k" for="${tid}">Title</label><input id="${tid}" class="st-input" value="${esc(uploadTitle(r))}" readonly><div class="cc-acts"><button type="button" class="btn sm ghost" data-copy-target="${tid}">Copy the title</button></div>
<label class="adm-k" for="${did}">Description</label><textarea id="${did}" class="st-text" rows="8" readonly>${esc(uploadDescription(r))}</textarea><div class="cc-acts"><button type="button" class="btn sm ghost" data-copy-target="${did}">Copy the description</button></div></details>
<div class="cc-acts">${direct}${yt?.id ? "" : mark}</div></li>`;
}

const FORMS: Array<{ form: Form; title: string; note: string }> = [
  {
    form: "long",
    title: "Long form, over ten minutes",
    note: "Ordinary YouTube videos: threads, supercuts and the week's round-up. Use the horizontal video.",
  },
  {
    form: "medium",
    title: "Medium form, three to ten minutes",
    note: "Ordinary YouTube videos with the horizontal file; TikTok takes the vertical.",
  },
  {
    form: "short",
    title: "Short form, three minutes or less",
    note: "YouTube Shorts and Instagram take the vertical. Buffer posts three a day to YouTube; upload more by hand from here.",
  },
];

export function renderUploads(a: {
  rows: ClipRow[];
  /** YouTube is connected for direct uploads. */
  youtube?: boolean;
  flash: { error?: string | undefined; done?: string | undefined };
}): string {
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const waiting = a.rows.filter((r) => !r.youtube_manual_at);
  const done = a.rows.filter((r) => r.youtube_manual_at);
  const sections = FORMS.map(({ form, title, note: n }) => {
    const list = waiting.filter((r) => formOf(lengthOf(r)) === form);
    return `<section class="adm-card up"><h2 class="sec-h">${esc(title)} <span class="sec-m">${list.length}</span></h2><p class="adm-k">${esc(n)}</p>${list.length ? `<ol class="up-l">${list.map((r, i) => row(r, i + 1, !!a.youtube)).join("")}</ol>` : '<p class="adm-q">Nothing this length in the last week.</p>'}</section>`;
  }).join("");
  const fold = done.length
    ? `<details class="sd-fold"><summary>Uploaded to YouTube by hand (${done.length})</summary><section class="adm-card up"><ol class="up-l">${done.map((r, i) => row(r, i + 1, !!a.youtube)).join("")}</ol></section></details>`
    : "";
  const body = `${adminHead(
    "Clips not on YouTube yet",
    `The last ${UPLOAD_DAYS} days, best first. Download the files, copy the title and description, and mark each one once it is up. Do not turn on ads for House or Senate clips: the permission to use them rules out making money from them.`,
  )}${clipsTabs("clips")}${clipsFilter("upload")}${note}${sections}${fold}`;
  return shell({
    title: "Clips not on YouTube yet",
    description: "Cuts ranked for uploading by hand.",
    path: "/admin/clips/uploads",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("clips", body),
  });
}
