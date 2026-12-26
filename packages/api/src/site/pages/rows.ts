// Admin's list (2026-12-25): a heading, then a card of rows, each a name, a
// quiet line under it and one thing on the right: a way in, a switch or a
// button. Used by every page he reads down on a phone.

import { esc } from "../layout";

const GO =
  '<svg class="rw-go" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

export interface Row {
  title: string;
  /** Markup, already escaped. */
  about?: string;
  /** Red when something is wrong, green when it works. */
  tone?: "bad" | "ok";
  /** Where the row leads. Without it the row only shows its `end`. */
  href?: string;
  /** Markup at the left: a logo or a kind. */
  mark?: string;
  /** Markup at the right, in place of the arrow. */
  end?: string;
  id?: string;
}

export function rowOf(r: Row): string {
  const words = `${r.mark ? `<span class="rw-m">${r.mark}</span>` : ""}<span class="rw-b"><b>${esc(r.title)}</b>${r.about ? `<span${r.tone ? ` class="${r.tone}"` : ""}>${r.about}</span>` : ""}</span>`;
  const id = r.id ? ` id="${esc(r.id)}"` : "";
  if (r.href && !r.end) return `<a href="${esc(r.href)}" class="rw-r"${id}>${words}${GO}</a>`;
  return `<div class="rw-r"${id}>${r.href ? `<a href="${esc(r.href)}" class="rw-l">${words}</a>` : words}${r.end ? `<span class="rw-e">${r.end}</span>` : ""}</div>`;
}

/** Opens the row an address points at (#x), for browsers that do not. */
export const OPEN_AT_HASH =
  '(function(){function o(){var h=location.hash.slice(1),e=h&&document.getElementById(h);if(e&&e.tagName==="DETAILS"){e.open=true;e.scrollIntoView();}}addEventListener("hashchange",o);document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest(\'a[href^="#"]\');if(a&&a.hash===location.hash)o();});o();})();';

/** One group: nothing at all when it has no rows. */
export function rowGroup(title: string, rows: string[], under = ""): string {
  if (!rows.length) return "";
  return `<section class="rw"><h2>${esc(title)}</h2><div class="rw-c">${rows.join("")}</div>${under ? `<p class="rw-u">${under}</p>` : ""}</section>`;
}

/** A row that opens in place. `act` is a word at the right that says what
 *  opening it is for, in place of the arrow. */
export function rowFold(
  r: Omit<Row, "href" | "end"> & { act?: string },
  inside: string,
  open = false,
): string {
  const id = r.id ? ` id="${esc(r.id)}"` : "";
  return `<details class="rw-f"${id}${open ? " open" : ""}><summary class="rw-r">${r.mark ? `<span class="rw-m">${r.mark}</span>` : ""}<span class="rw-b"><b>${esc(r.title)}</b>${r.about ? `<span${r.tone ? ` class="${r.tone}"` : ""}>${r.about}</span>` : ""}</span>${r.act ? `<span class="btn sm rw-act">${esc(r.act)}</span>` : GO}</summary><div class="rw-in">${inside}</div></details>`;
}
