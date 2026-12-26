// What Admin's chat pages are drawn from: the box, what was said, and the small
// words both the chat (chat.ts) and the research tool (research.ts) use.

import { on } from "../../addons/state";
import type { PieceState } from "../../chat/piece";
import { ended } from "../../write/facts";
import { esc } from "../layout";

export const cost = (cents: number) =>
  cents < 0.5 ? "under 1¢" : cents < 100 ? `${Math.round(cents)}¢` : `$${(cents / 100).toFixed(2)}`;
const DAY = new Intl.DateTimeFormat("en-CA", {
  day: "numeric",
  month: "short",
  timeZone: "America/Toronto",
});
export const day = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : DAY.format(d);
};

const UP =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
export const TICK =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-11"/></svg>';

export const box = (action: string, words: string, first = false, story = "", say = "") =>
  `<form method="post" action="${esc(action)}" enctype="multipart/form-data" class="ac-box" data-ac-form>${story ? `<input type="hidden" name="story" value="${esc(story)}">` : ""}<p class="ac-q" data-ac-quote hidden></p><label class="vh" for="ac-text">Your message</label><textarea id="ac-text" name="text" rows="${first ? 3 : 2}" maxlength="20000" placeholder="${esc(words)}"${say ? " autofocus" : ""}>${esc(say)}</textarea><label class="ac-file"${on("files") ? "" : " hidden"}><input type="file" name="file"${on("files") ? "" : " disabled"} multiple accept=".md,.txt,.pdf,.docx" data-ac-file /><span data-ac-files>Add a file</span></label><button type="submit" class="ac-send" aria-label="Send">${UP}</button></form>`;

/** What was said, as paragraphs: bold, lists and line breaks, nothing else. */
export function prose(text: string): string {
  // Links to the web or to a page here, and to nowhere else.
  const inline = (s: string) =>
    esc(s)
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s/)][^\s)]*)\)/g,
        (_, label: string, href: string) =>
          `<a href="${href}" class="ulink"${href.startsWith("/") ? "" : ' rel="noopener" target="_blank"'}>${label}</a>`,
      );
  return text
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n");
      if (lines.every((l) => l.startsWith("> ")))
        return `<blockquote>${inline(lines.map((l) => l.slice(2)).join(" "))}</blockquote>`;
      if (lines.every((l) => /^\s*[-*] /.test(l)))
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*] /, ""))}</li>`).join("")}</ul>`;
      return `<p>${lines.map((l) => inline(l.replace(/^#+ /, ""))).join("<br>")}</p>`;
    })
    .join("");
}

/** A button that begins another chat in the same story. */
export const inStory = (story: string, text: string, label: string, primary = false) =>
  `<form method="post" action="/op/chat/start" enctype="multipart/form-data" class="ac-next"><input type="hidden" name="story" value="${esc(story)}"><input type="hidden" name="text" value="${esc(text)}"><button type="submit" class="btn${primary ? " primary" : ""}">${esc(label)}</button></form>`;

/** Where a report differs from what earlier ones found. */
export const differsHtml = (list: NonNullable<PieceState["research"]>["differs"]): string =>
  list.length
    ? `<details class="ac-chk" open><summary>It changes ${list.length === 1 ? "a fact" : `${list.length} facts`} you already had</summary><ul>${list
        .map(
          (x) =>
            `<li><b>${x.how === "replaced" ? "Newer" : "Disputed"}</b>: ${esc(ended(x.now))} Before: ${esc(ended(x.was))} ${esc(ended(x.why))}</li>`,
        )
        .join("")}</ul></details>`
    : "";
