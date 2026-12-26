// The subjects clips are filed under (2026-12-26, the author: "we gotta pull
// things together"). The clipper has always named each clip's story; the site
// used the name only to group a day's clips. Each subject with two clips or
// more is now a page, a clip's page leads to the others on its subject, and
// Videos lists them. Worked out from the clips themselves, so a new subject
// appears by itself and nothing is kept twice.

import { type Story, storyDefs } from "../site/content/store";
import { topicSlug } from "../site/theme";
import { type ClipCard, allCards } from "./shelf";

/** A subject has a page from this many clips, and is put forward to search
 *  engines from INDEX_FROM. */
export const PAGE_FROM = 2;
export const INDEX_FROM = 3;

export interface Subject {
  name: string;
  slug: string;
  /** Newest first, each exchange once. */
  clips: ClipCard[];
  last: string;
  first: string;
  /** The story on the site it belongs to, when it does. */
  story: Story | null;
}

/** Names the clipper files a clip under that are a programme, not a subject. */
const NOT_SUBJECTS = /^(this week in parliament|the week)$/i;

/** One subject the clipper has filed under two names: the page is the second's,
 *  and the first's address leads to it. Matched by hand. */
const ALSO: Record<string, string> = {
  "g20-in-miami": "G20",
  "canada-and-india": "Canada-India relations",
};
const nameOf = (filed: string): string => ALSO[topicSlug(filed)] ?? filed.trim();

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Two cuts of one exchange, as one: the better scored stays. Order kept. */
export function onceEach(list: ClipCard[]): ClipCard[] {
  const kept: ClipCard[] = [];
  for (const c of [...list].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))) {
    const p = c.part;
    const twin =
      p &&
      kept.some((k) => {
        const o = k.part;
        if (!o || o.of !== p.of) return false;
        const both = Math.min(o.to, p.to) - Math.max(o.from, p.from);
        return both / Math.max(1, Math.min(o.to - o.from, p.to - p.from)) >= 0.6;
      });
    if (!twin) kept.push(c);
  }
  const ids = new Set(kept.map((k) => k.id));
  return list.filter((c) => ids.has(c.id));
}

/** The story a subject's clips are filed to on the site. */
export const storyOfSubject = (name: string): Story | null =>
  storyDefs().find((s) => s.clips.some((x) => same(x, name))) ?? null;

export function subjectsOf(cards: ClipCard[]): Subject[] {
  const by = new Map<string, { name: string; list: ClipCard[] }>();
  for (const c of cards) {
    const name = nameOf(c.story ?? "");
    const slug = topicSlug(name);
    if (!name || !slug || NOT_SUBJECTS.test(name)) continue;
    const had = by.get(slug);
    if (had) had.list.push(c);
    else by.set(slug, { name, list: [c] });
  }
  return [...by]
    .flatMap(([slug, { name, list }]): Subject[] => {
      const clips = onceEach(list).sort((a, b) => b.day.localeCompare(a.day));
      if (clips.length < PAGE_FROM) return [];
      return [
        {
          name,
          slug,
          clips,
          last: clips[0]?.day ?? "",
          first: clips.at(-1)?.day ?? "",
          story: storyOfSubject(name),
        },
      ];
    })
    .sort((a, b) => b.last.localeCompare(a.last) || b.clips.length - a.clips.length);
}

let of: ClipCard[] | null = null;
let kept: Subject[] = [];
/** Every subject now, the one with the newest clip first. Worked out once for
 *  each reading of the clips. */
export function subjects(): Subject[] {
  const cards = allCards();
  if (of !== cards) {
    of = cards;
    kept = subjectsOf(cards);
  }
  return kept;
}
export const subjectBySlug = (slug: string): Subject | null =>
  subjects().find((s) => s.slug === topicSlug(nameOf(ALSO[slug] ?? slug))) ?? null;
export const subjectNamed = (name: string | null | undefined): Subject | null =>
  name ? subjectBySlug(topicSlug(nameOf(name))) : null;
export const subjectHref = (s: Pick<Subject, "slug">) => `/videos/on/${s.slug}`;

/** What to watch after a clip: the others on its subject; with none, the
 *  newest from anywhere. */
export function nextTo(
  id: string,
  story: string | null | undefined,
): { on: Subject | null; clips: ClipCard[] } {
  const on = subjectNamed(story);
  const me = allCards().find((c) => c.id === id);
  const apart = (list: ClipCard[]) =>
    me ? onceEach([{ ...me, score: 99 }, ...list.filter((c) => c.id !== id)]).slice(1) : list;
  const others = on ? apart(on.clips) : [];
  if (others.length) return { on, clips: others };
  return {
    on: null,
    clips: apart(onceEach(allCards().slice(0, 30))).slice(0, 6),
  };
}
