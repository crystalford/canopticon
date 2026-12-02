// The top of a reading page (2026-11-29, second pass): what it is and its
// topic on one quiet line above the title, then the byline under the dek —
// who wrote it, and when and how long, the way a publication sets it. The
// author found one line of facts joined by slashes odd.

import { esc } from "../layout";
import { topicSlug } from "../theme";

/** The kind of piece, then its topic: two words above the title. */
export function kindLine(
  kind: string,
  topic?: { href: string; name: string },
  extra = "",
  tags: readonly string[] = [],
  links: ReadonlyArray<{ href: string; name: string }> = [],
): string {
  // Tags (2026-12-01) follow the field, each linking to its own page.
  const t = tags
    .map((x) => `<a href="/tags/${esc(topicSlug(x))}" class="ktag">${esc(x)}</a>`)
    .join("");
  const l = links.map((x) => `<a href="${esc(x.href)}" class="kser">${esc(x.name)}</a>`).join("");
  return `<div class="kline"><b>${esc(kind)}</b>${topic ? `<a href="${esc(topic.href)}">${esc(topic.name)}</a>` : ""}${l}${t}${extra ? `<span>${esc(extra)}</span>` : ""}</div>`;
}

/** The tags a stored piece carries, if any. */
export const tagsOf = (x: unknown): string[] =>
  Array.isArray((x as { tags?: unknown })?.tags) ? ((x as { tags: string[] }).tags ?? []) : [];

/** The byline: the author, then the facts in a line of plain words. Each
 *  fact is HTML already escaped by the caller (dates carry <time>). */
export function byline(facts: string[]): string {
  return `<div class="byl"><a href="/about#m-author" class="byl-av" aria-hidden="true" tabindex="-1">CT</a><span class="byl-t"><a href="/about#m-author" class="byl-n">Chris Telford</a><span class="byl-f">${facts.filter(Boolean).join(", ")}</span></span></div>`;
}
