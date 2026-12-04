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
export function docHash(body: string): string;
export function sourceDeps(piece: {
  body?: string;
  based_on?: Array<{ id: string }> | unknown;
}): string[];
export function staleMarks(
  pieces: Array<{ route: string; title: string; piece: unknown }>,
  research: Record<string, { title?: string; body: string }>,
  record: Record<string, Record<string, string>>,
): {
  stale: Array<{ route: string; title: string; docs: Array<{ id: string; title: string }> }>;
  unrecorded: string[];
};
