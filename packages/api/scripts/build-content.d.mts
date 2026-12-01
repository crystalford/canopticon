// Types for the helpers tests import from build-content.mjs.
export function parseFrontMatter(text: string): { meta: Record<string, unknown>; body: string };
export function verbatimNormal(s: string): string;
export function parseSpoken(body: string): Array<{
  title: string;
  from: string;
  caveat: string;
  paras: string[];
  body: string;
  words: number;
  seconds: number;
}>;
export function articleCounts(
  body: string,
  statedWords?: number,
): { min: number; quotes: number; sources: number; stat: string };
export function derivedLibrary(
  rows: Array<Record<string, unknown>>,
  articles: Record<string, { body: string; words?: number }>,
  theories: Record<string, { propositions: Array<{ grade: string }> }>,
): Array<Record<string, unknown>>;
export function figureNotes(body: string): string[];
export function voiceNotes(body: string): string[];
