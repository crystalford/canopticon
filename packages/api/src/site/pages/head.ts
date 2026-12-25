// The top of a reading page (2026-11-29, second pass): what it is and its
// topic on one quiet line above the title, then the byline under the dek —
// who wrote it, and when and how long, the way a publication sets it. The
// author found one line of facts joined by slashes odd.

import { esc } from "../layout";
import { photoCredit, photoFor, photoImg } from "../photos";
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

/** The top of a reading page (2026-12-24, the author of the photograph, the
 *  drawn cover and the formula stacked one under another: "that whole top
 *  thing needs … to do better with how it's all designed"). A piece with a
 *  photograph opens on it, with what the piece is and its title over the
 *  dark foot, the same way the front page shows it; under it the byline
 *  beside what the photograph shows, then the dek. The dark foot belongs to
 *  the words, so a long title is always on it. A page with no photograph
 *  keeps the plain heading. `kline`, `dek` and `byline` are HTML already. */
export function pieceHead(
  route: string,
  o: { kline: string; title: string; long?: boolean; dek?: string; byline: string },
): string {
  const h1 = `<h1 class="h-display${o.long ? " long" : ""}">${esc(o.title)}</h1>`;
  const p = photoFor(route);
  if (!p) return `<header class="rp-head">${o.kline}${h1}${o.dek ?? ""}${o.byline}</header>`;
  return `<header class="rp-head rp-pho"><div class="rp-hero">${photoImg(p, "(max-width: 1200px) 100vw, 1136px", true)}<div class="rp-hero-b">${o.kline}${h1}</div></div><div class="rp-meta">${o.byline}<p class="rp-cap">${photoCredit(p)}</p></div>${o.dek ?? ""}</header>`;
}
