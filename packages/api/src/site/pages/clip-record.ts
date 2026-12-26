// What is behind a clip, drawn on its page (2026-12-26, clips/record.ts): the
// claims beside what the sources show, what was asked and what was answered,
// what the same person said before, and the background with its sources.

import { dayWords } from "../../clips/data";
import type { ClipRecord, Passage } from "../../clips/record";
import { STANDING_WORDS } from "../../clips/record";
import { esc } from "../layout";

const from = (p: Passage): string => {
  if (p.own === "house" || p.own === "video") return p.title;
  let host = "";
  try {
    host = new URL(p.url).hostname.replace(/^www\./, "");
  } catch {}
  const t = p.title.length > 90 ? `${p.title.slice(0, 88).replace(/\s+\S*$/, "")}…` : p.title;
  return t && t !== p.url ? `${t}${host ? `, ${host}` : ""}` : host;
};
const link = (p: Passage, words = from(p)) =>
  p.url ? `<a href="${esc(p.url)}" class="ulink" rel="noopener">${esc(words)}</a>` : esc(words);
/** A row of a table kept with its marks, as a line that can be read. */
const line = (q: string) =>
  q
    .replace(/\\(?=[^\w\s])/g, "")
    .replace(/^[\s|]+|[\s|]+$/g, "")
    .replace(/\s*\|\s*/g, ", ");
/** Claims with a sentence on what the sources show. One kept before that was
 *  required (record.ts) is not shown as a bare verdict. */
const told = (r: ClipRecord) => r.claims.filter((c) => c.says);
const quoted = (p: Passage) => `<li>“${esc(line(p.quote))}”<span>${link(p)}</span></li>`;
const money = (n: number) =>
  n >= 1e9
    ? `$${(n / 1e9).toFixed(1)} billion`
    : n >= 1e6
      ? `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)} million`
      : `$${Math.round(n).toLocaleString("en-CA")}`;

/** Over a clip's page while he reads what was found (2026-12-26): put it on
 *  the site or not, and go to the next one, without leaving the page. */
export function readingBar(a: {
  id: string;
  shown: boolean;
  next: string | null;
  left: number;
  done?: string | undefined;
}): string {
  const then = a.next ? `<input type="hidden" name="then" value="${esc(a.next)}">` : "";
  const press = a.shown
    ? `<button type="submit" class="btn" formaction="/op/admin/clips/record/hide">Take it off the page</button>`
    : `<button type="submit" class="btn primary" formaction="/op/admin/clips/record/show">Put it on the page</button>`;
  return `<form method="post" class="cr-bar"><input type="hidden" name="id" value="${esc(a.id)}">${a.shown ? "" : then}<p>${a.done ? `<b>${esc(a.done)}</b> ` : ""}${a.shown ? "This is on the site." : "Only you can see what was looked up. The clip itself is on the site."}${a.left ? ` ${a.left} more to read.` : ""}</p><div>${press}${a.next ? `<a href="/admin/clips/${esc(a.next)}/preview" class="btn">${a.shown ? "Next" : "Skip to the next"}</a>` : ""}<a href="/admin/clips/${esc(a.id)}#record" class="btn">Back to Admin</a></div></form>`;
}

/** What stands right under the video: the claims, then the questions. */
export function recordTop(r: ClipRecord): string {
  const claims = told(r)
    .map(
      (c) =>
        `<li class="cr-c"><blockquote>“${esc(c.quote)}”<cite>${esc(c.who)}</cite></blockquote><p class="cr-s ${c.standing}">${esc(STANDING_WORDS[c.standing])}</p>${c.says ? `<p class="cr-w">${esc(c.says)}</p>` : ""}${c.passages.length ? `<ul class="cr-q">${c.passages.map(quoted).join("")}</ul>` : ""}</li>`,
    )
    .join("");
  const asked = r.asked
    .map(
      (a) =>
        `<li class="cr-a"><div><h3>Asked</h3><p>${esc(a.question)}</p></div><div><h3>Answered</h3><p>${a.answer ? esc(a.answer) : "No answer to this in the clip."}</p></div>${a.left ? `<div class="cr-l"><h3>Left out of the answer</h3><p>${esc(a.left)}</p></div>` : ""}</li>`,
    )
    .join("");
  return `${claims ? `<h2>The claims, and what the sources show</h2><ol class="cr">${claims}</ol>` : ""}${asked ? `<h2>What was asked, and what was answered</h2><ol class="cr">${asked}</ol>` : ""}`;
}

/** After the exchange: earlier statements, federal payments. */
export function recordBefore(r: ClipRecord): string {
  const before = r.before
    .map(
      (b) =>
        `<li class="cr-b"><p class="cr-d">${esc(b.day ? dayWords(b.day) : "")}</p><blockquote>“${esc(b.quote)}”<cite>${link(b)}</cite></blockquote>${b.note ? `<p class="cr-w">${esc(b.note)}</p>` : ""}</li>`,
    )
    .join("");
  const paid = r.money
    ? `<h2>Federal money</h2><p>${esc(r.money.name)}: ${r.money.count.toLocaleString("en-CA")} federal ${r.money.count === 1 ? "agreement" : "agreements"} worth ${money(r.money.total)}. <a href="/paid?q=${encodeURIComponent(r.money.name.split(", ")[0] ?? "")}" class="ulink">See them</a>.</p>`
    : "";
  return `${before ? `<h2>Said before</h2><ol class="cr">${before}</ol>` : ""}${paid}`;
}

/** The background as sentences, each with what it rests on. "" leaves the
 *  page its own. */
export function recordBackground(r: ClipRecord): string {
  if (r.background.length < 2) return "";
  return `<h2>Background</h2><ul class="cr-bg">${r.background
    .map((b) => `<li>${esc(b.text)} <span>${link(b.passage)}</span></li>`)
    .join("")}</ul>`;
}

/** The same, as Markdown for the clip's twin (site/clip-text.ts). */
export function recordMarkdown(r: ClipRecord): string[] {
  const src = (p: Passage) => (p.url ? `[${from(p)}](${p.url})` : from(p));
  return [
    ...(told(r).length
      ? [
          "## The claims, and what the sources show",
          "",
          ...told(r).flatMap((c) => [
            `- **${c.who}:** "${c.quote}" ${STANDING_WORDS[c.standing]}.${c.says ? ` ${c.says}` : ""}`,
            ...c.passages.map((p) => `  - "${p.quote}" ${src(p)}`),
          ]),
          "",
        ]
      : []),
    ...(r.asked.length
      ? [
          "## What was asked, and what was answered",
          "",
          ...r.asked.flatMap((a) => [
            `- Asked: "${a.question}"`,
            `  - Answered: ${a.answer ? `"${a.answer}"` : "no answer to this in the clip."}`,
            ...(a.left ? [`  - Left out of the answer: ${a.left}`] : []),
          ]),
          "",
        ]
      : []),
    ...(r.before.length
      ? [
          "## Said before",
          "",
          ...r.before.map(
            (b) =>
              `- ${b.day ? dayWords(b.day) : ""}: "${b.quote}" ${src(b)}${b.note ? ` ${b.note}` : ""}`,
          ),
          "",
        ]
      : []),
  ];
}
