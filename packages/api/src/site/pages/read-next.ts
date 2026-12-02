// Read next (2026-12-02): three pieces at the end of every reading page, so
// a piece never ends in a dead end. The author's choice from the site-wide
// design audit; before it, only a few articles carried a hand-picked list.
// The first card is the closest relative (the theory a piece argues, a
// theory's method, a piece on the same theory), the second shares its
// collection, tags or field, and the third is the newest piece on the site.
// Hand-picked routes, where a piece has them, come first. No model: the
// catalog's own fields decide (site/catalog.ts).

import { type Item, catalog } from "../catalog";
import { article, method, paper, probe, proposal, storeVersion, theory } from "../content/store";
import type { TypeId } from "../types";
import { entryCard } from "./entry";

/** What a reader of an argument is offered next. */
const READS: readonly TypeId[] = ["theory", "essay", "brief", "method", "proposal"];

/** The theories a piece belongs to: itself for a theory, the one a piece
 *  names, and for a paper the theories it joins. */
function theoriesOf(route: string): string[] {
  const [, section, slug = ""] = route.split("/");
  const list = (...xs: Array<string | undefined | null>) =>
    xs.flatMap((x) => (x ? x.split(",").map((y) => y.trim()) : [])).filter(Boolean);
  switch (section) {
    case "theories":
      return [slug];
    case "articles":
      return list(article(slug)?.theory);
    case "papers": {
      const p = paper(slug);
      return list(p?.theory, p?.joins);
    }
    case "methods":
      return list(method(slug)?.theory);
    case "probes":
      return list(probe(slug)?.theory);
    default:
      return [];
  }
}

/** The text a piece is written in, to read which other pieces it links to. */
function bodyOf(route: string): string {
  const [, section, slug = ""] = route.split("/");
  switch (section) {
    case "theories":
      return theory(slug)?.body ?? "";
    case "articles":
      return article(slug)?.body ?? "";
    case "papers":
      return paper(slug)?.body ?? "";
    case "methods":
      return method(slug)?.body ?? "";
    case "proposals":
      return proposal(slug)?.body ?? "";
    default:
      return "";
  }
}

let linkCache: { v: number; map: Map<string, Set<string>> } | null = null;

/** The pieces each piece links to in its own text, by route. */
function linksOf(route: string): Set<string> {
  const v = storeVersion();
  if (!linkCache || linkCache.v !== v) linkCache = { v, map: new Map() };
  let set = linkCache.map.get(route);
  if (!set) {
    set = new Set(
      // A link in the text, or the site's own address in a Sources list.
      [
        ...bodyOf(route).matchAll(
          /(?:\]\(|canopticon\.com)(\/(?:articles|papers|theories|methods|proposals)\/[a-z0-9-]+)/g,
        ),
      ]
        .map((m) => m[1] ?? "")
        .filter(Boolean),
    );
    linkCache.map.set(route, set);
  }
  return set;
}

/** The kinds of piece offered after a piece of this type. */
function pool(type: TypeId): readonly TypeId[] {
  if (type === "probe") return ["probe"];
  if (type === "report" || type === "investigation") return ["report", "brief"];
  return READS;
}

/** How close a candidate is to the piece: the same theory counts most, then
 *  a link from one to the other in the text, a shared collection (News is a
 *  date, not a subject), tags, the field. */
function closeness(me: Item, mine: string[], c: Item): number {
  let n = 0;
  if (mine.length && theoriesOf(c.route).some((t) => mine.includes(t))) {
    n += 100;
    // After an essay or a method, its theory; after a theory, its method.
    if (me.type !== "theory" && c.type === "theory") n += 150;
    if (me.type === "theory" && c.type === "method") n += 150;
  }
  if (linksOf(me.route).has(c.route)) n += 60;
  if (linksOf(c.route).has(me.route)) n += 40;
  for (const col of c.collections) if (col !== "news" && me.collections.includes(col)) n += 30;
  n += 10 * Math.min(3, c.tags.filter((t) => me.tags.includes(t)).length);
  if (me.field && c.field === me.field) n += 8;
  if (me.type === "probe" && c.form && c.form === me.form) n += 8;
  return n;
}

/** The pieces to offer after the one at `route`, at most `n`. */
export function readNextItems(route: string, curated: string[] = [], n = 3): Item[] {
  const all = catalog();
  const me = all.find((i) => i.route === route);
  if (!me) return [];
  const kinds = pool(me.type);
  const out: Item[] = [];
  const take = (i: Item | undefined) => {
    if (i && i.route !== route && !out.some((o) => o.route === i.route) && out.length < n)
      out.push(i);
  };
  for (const r of curated) take(all.find((i) => i.route === r));
  // catalog() is newest first, so a stable sort keeps the newer of two
  // equally close pieces ahead.
  const mine = theoriesOf(route);
  const cands = all.filter((i) => i.route !== route && kinds.includes(i.type));
  const close = cands
    .map((i) => ({ i, s: closeness(me, mine, i) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  for (const x of close.slice(0, n - 1)) if (out.length < n - 1) take(x.i);
  // The last place goes to the newest piece, whatever it is about.
  for (const i of cands) take(i);
  return out;
}

/** The row itself, set under the page's two columns at full width. */
export function readNext(route: string, curated: string[] = []): string {
  const items = readNextItems(route, curated);
  if (!items.length) return "";
  return `<section class="rnext" aria-labelledby="rn-h" data-read-next><div class="sec-h"><h2 id="rn-h">Read next</h2><a class="sec-a" href="/library">The whole Library</a></div><div class="ent-grid hp-row">${items
    .map((i) => entryCard(i.entry))
    .join("")}</div></section>`;
}
