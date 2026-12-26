// The payments search as anyone can use it (2026-12-25, the author: "Yeah, go
// ahead", on opening it to everyone; docs/areas/records-desk.md). The same
// reads as the desk in Admin, with what a public page needs: a search has to
// name something, an answer is kept for a day, and one visitor cannot ask
// without end. Beside the payments: what was said about the same name, and
// the pieces here that mention it.

import { type SaidLine, searchSaid } from "../clips/said";
import type { Env } from "../env";
import { inTime } from "../find/all";
import { siteHits } from "../site/pages/search";
import { saidInHouse } from "../story/find";
import { type Ask, type Found, type Loaded, type Sums, loaded, search, sums } from "./store";

/** Words so common that alone they would match most of the file. */
const COMMON = new Set(
  "the and for with from that this all any are was not program project support grant grants contribution contributions canada canadian government federal".split(
    " ",
  ),
);

/** Whether a search names something: a word that is not in nearly every
 *  record, a department, or an amount. */
export function namesSomething(ask: Ask): boolean {
  const words = (ask.q ?? "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return (
    words.some((w) => w.length >= 3 && !COMMON.has(w)) || !!ask.org || (ask.min ?? 0) >= 1_000_000
  );
}

/** An answer kept at the edge for a day. The file changes when it is loaded
 *  again, and the day it was loaded is part of the address. */
export async function kept<T>(key: string, make: () => Promise<T>): Promise<T> {
  const store = typeof caches === "undefined" ? null : (caches as { default?: Cache }).default;
  const at = new Request(`https://canopticon.com/_kept/${key}`);
  const had = await store?.match(at).catch(() => undefined);
  if (had) return (await had.json()) as T;
  const made = await make();
  await store
    ?.put(
      at,
      new Response(JSON.stringify(made), {
        headers: { "content-type": "application/json", "cache-control": "public, max-age=86400" },
      }),
    )
    .catch(() => undefined);
  return made;
}

const keyOf = (at: Loaded, ask: Ask): string =>
  `${at.loaded || "x"}-${at.slot}?${new URLSearchParams(
    Object.entries(ask)
      .filter(([k, v]) => k !== "when" && v !== undefined && v !== "")
      .map(([k, v]): [string, string] => [k, String(v).toLowerCase()])
      .sort(([a], [b]) => a.localeCompare(b)),
  )}`;

export const openSearch = (env: Env, at: Loaded, ask: Ask): Promise<Found> =>
  kept(`paid/${keyOf(at, ask)}`, () => search(env, at, ask));

export const openSums = (env: Env, at: Loaded, ask: Ask): Promise<Sums> =>
  kept(`sums/${keyOf(at, { ...ask, page: 1 })}`, () => sums(env, at, ask));

/** Whether this visitor may search now. Where the limit is not set up, or
 *  does not answer, the search goes ahead. */
export async function mayAsk(env: Env, visitor: string): Promise<boolean> {
  if (!env.OPEN_SEARCH || !visitor) return true;
  return env.OPEN_SEARCH.limit({ key: visitor }).then(
    (r) => r.success,
    () => true,
  );
}

export interface Around {
  /** Answers in Question Period that say the name, and the newest. */
  house: { count: number; day: string; name: string; item: string } | null;
  /** Lines in the recordings the public can search. */
  video: { count: number; more: boolean; first: SaidLine | null } | null;
  pieces: Array<{ route: string; title: string }>;
}

/** What else is here on the words searched for. A part that fails is left
 *  out: the payments are what was asked for. */
export async function aroundName(env: Env, q: string): Promise<Around> {
  const name = q.replace(/["“”]/g, " ").replace(/\s+/g, " ").trim();
  if (name.length < 3) return { house: null, video: null, pieces: [] };
  const [h, v] = await Promise.all([
    inTime(saidInHouse(env, [{ name }], "", 1), 5000),
    inTime(searchSaid(env, `"${name}"`, { where: "video" }), 5000),
  ]);
  const top = h?.rows[0];
  return {
    house:
      h?.count && top ? { count: h.count, day: top.day, name: top.name, item: top.item_id } : null,
    video: v?.lines.length
      ? { count: v.lines.length, more: v.lines.length >= 30, first: v.lines[0] ?? null }
      : null,
    pieces: siteHits(name)
      .pages.slice(0, 3)
      .map((p) => ({ route: p.route, title: p.headline ?? p.title })),
  };
}

/** What was agreed with whoever the words name, for the search of what was
 *  said. Null when nobody by that name is in the file. */
export async function paidToName(
  env: Env,
  q: string,
): Promise<{ count: number; total: number } | null> {
  const name = q.replace(/["“”]/g, " ").trim();
  if (!namesSomething({ q: name })) return null;
  const f = await inTime(
    (async () => {
      const at = await loaded(env);
      return at ? openSearch(env, at, { payees: [name] }) : null;
    })(),
    5000,
  );
  return f?.count ? { count: f.count, total: f.total } : null;
}
