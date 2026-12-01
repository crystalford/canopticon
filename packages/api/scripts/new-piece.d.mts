// Types for the helpers tests import from new-piece.mjs.
export function parseArgs(argv: string[]): {
  kind: string;
  slug: string;
  opts: Record<string, string | boolean>;
};
export function prependRow(text: string, row: Record<string, unknown>): string;
export function prependEntry(text: string, key: string, value: Record<string, unknown>): string;
export function countSources(md: string): number;
export function articleFile(o: Record<string, unknown>): string;
export function theoryFile(o: Record<string, unknown>): string;
export function methodFile(o: Record<string, unknown>): string;
