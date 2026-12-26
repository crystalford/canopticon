// What each story holds (2026-12-24): its pieces and its clips, newest first,
// read from content/stories.json and the clip cache. A clip belongs to a story
// when it is filed under one of the story's names or bears on one of its
// pieces. The /stories pages, their Markdown and a piece's "In the story" line
// all read this.

import { type ClipCard, clipsById, clipsFor, clipsOfStory } from "../clips/shelf";
import {
  type Story,
  checkedArticles,
  newsArticles,
  storyDefs,
  storyOfPiece,
} from "./content/store";
import { libraryRowForRoute } from "./data";
import { type Entry, entryOfItem } from "./pages/entry";

export interface StoryView {
  story: Story;
  pieces: Entry[];
  clips: ClipCard[];
  /** The day of its newest piece or clip. */
  updated: string;
}

const entryFor = (slug: string): Entry[] => {
  const row = libraryRowForRoute(`/articles/${slug}`);
  return row ? [entryOfItem(row)] : [];
};

const newestFirst = (a: { date?: string | undefined }, b: { date?: string | undefined }) =>
  (b.date ?? "").localeCompare(a.date ?? "");

export function storyView(story: Story): StoryView {
  const pieces = story.pieces.flatMap(entryFor).sort(newestFirst);
  const seen = new Map<string, ClipCard>();
  for (const c of [
    ...story.clips.flatMap(clipsOfStory),
    ...clipsById(story.cut ?? []),
    ...story.pieces.flatMap((p) => clipsFor(`/articles/${p}`)),
  ])
    seen.set(c.id, c);
  const clips = [...seen.values()].sort((a, b) => b.day.localeCompare(a.day));
  const updated = [pieces[0]?.date ?? "", clips[0]?.day ?? ""].sort().pop() ?? "";
  return { story, pieces, clips, updated };
}

/** Every story, the one with the newest piece or clip first. */
export const allStories = (): StoryView[] =>
  storyDefs()
    .map(storyView)
    .filter((v) => v.pieces.length)
    .sort((a, b) => b.updated.localeCompare(a.updated));

/** News and Checked pieces that belong to no story, newest first. */
export function singlePieces(): Entry[] {
  const slugs = new Set([...newsArticles(), ...checkedArticles()].map((a) => a.slug));
  return [...slugs]
    .filter((s) => !storyOfPiece(s))
    .flatMap(entryFor)
    .sort(newestFirst);
}
