// A clip's title and description as YouTube takes them, and uploading one by
// hand (2026-12-10, the author: "not everything is just about a short").

import { type ClipRow, credited, setting, sourceLink } from "../../clips/data";
import { fileOfStory } from "../content/store";
import { esc } from "../layout";
import { rowFold } from "./rows";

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

/** Uploading a clip by hand, on its own page (2026-12-26; it had been a list
 *  of its own, "Clips not on YouTube yet", which also listed clips that were
 *  there: the Clips list filters by place now). The title and description to
 *  copy, the picture, and the mark that says it is up. */
export function uploadFold(r: ClipRow): string {
  if (!r.clip_key || !r.public) return "";
  const tid = `ut-${r.id}`;
  const did = `ud-${r.id}`;
  const house = r.source === "parlvu" || r.source === "senvu";
  const mark = r.youtube_manual_at
    ? `<input type="hidden" name="undo" value="1"><button type="submit" class="btn">Not uploaded after all</button>`
    : '<button type="submit" class="btn primary">Mark as uploaded to YouTube</button>';
  return rowFold(
    {
      id: "upload",
      title: "Upload it yourself",
      about: r.youtube_manual_at
        ? "You marked it as on YouTube"
        : "A title and description to copy, and the picture",
    },
    `${house ? '<p class="cl-p">Do not turn on ads for it: the permission to use House and Senate video rules out making money from it.</p>' : ""}<label class="adm-k" for="${tid}">Title</label><input id="${tid}" class="st-input" value="${esc(uploadTitle(r))}" readonly><div class="cc-acts"><button type="button" class="btn sm" data-copy-target="${tid}">Copy the title</button></div>
<label class="adm-k" for="${did}">Description</label><textarea id="${did}" class="st-text" rows="8" readonly>${esc(uploadDescription(r))}</textarea><div class="cc-acts"><button type="button" class="btn sm" data-copy-target="${did}">Copy the description</button><a href="/clips/${r.id}.jpg" download="${esc(r.id)}.jpg" class="btn sm">Save the picture</a></div>
<form method="post" action="/op/admin/clips/uploaded" class="cc-acts"><input type="hidden" name="id" value="${r.id}">${mark}</form>`,
  );
}
