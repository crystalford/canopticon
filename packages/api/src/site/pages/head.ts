// The top of a reading page (2026-11-29, second pass): what it is and its
// topic on one quiet line above the title, then the byline under the dek —
// who wrote it, and when and how long, the way a publication sets it. The
// author found one line of facts joined by slashes odd.

import { esc } from "../layout";

/** The kind of piece, then its topic: two words above the title. */
export function kindLine(kind: string, topic?: { href: string; name: string }, extra = ""): string {
  return `<div class="kline"><b>${esc(kind)}</b>${topic ? `<a href="${esc(topic.href)}">${esc(topic.name)}</a>` : ""}${extra ? `<span>${esc(extra)}</span>` : ""}</div>`;
}

/** The byline: the author, then the facts in a line of plain words. Each
 *  fact is HTML already escaped by the caller (dates carry <time>). */
export function byline(facts: string[]): string {
  return `<div class="byl"><a href="/about#m-author" class="byl-av" aria-hidden="true" tabindex="-1">CT</a><span class="byl-t"><a href="/about#m-author" class="byl-n">Chris Telford</a><span class="byl-f">${facts.filter(Boolean).join(", ")}</span></span></div>`;
}
