// CHANGES MADE FROM THE CHAT (2026-12-24, src/chat/). What the author has
// published from Admin's chat: which piece leads the front page, and a
// piece's title, line or photograph where it is listed. Kept in D1
// (site_changes) and read into memory with the uploads (site/uploads.ts), so
// a page view costs no query. The piece's own page keeps its own title:
// retitling a piece is a correction (standing rule 9).
//
// Imports nothing, so photos.ts and the cards can both read it.

export type EditField = "lead" | "title" | "line" | "photo";
/** `now` is null for "as it was made": the newest news piece, or the piece's
 *  own title, line or photograph. */
export type SiteEdit = { route: string; field: EditField; now: string | null };

const key = (route: string, field: EditField) => `${field} ${route}`;
const build = (list: SiteEdit[]) => {
  const m = new Map<string, string>();
  for (const e of list) {
    if (e.now === null) m.delete(key(e.route, e.field));
    else m.set(key(e.route, e.field), e.now);
  }
  return m;
};

let EDITS = new Map<string, string>();

/** The live changes, oldest first: a later one wins. */
export function setSiteEdits(list: SiteEdit[]): void {
  EDITS = build(list);
}

export const editOf = (route: string, field: EditField): string | null =>
  EDITS.get(key(route, field)) ?? null;

/** The piece the author chose to lead the front page, if one was chosen. */
export const chosenLead = (): string | null => editOf("/", "lead");

/** An entry with its title and line as the author last set them. */
export function shown<T extends { route: string; title: string; sentence: string }>(e: T): T {
  const title = editOf(e.route, "title");
  const line = editOf(e.route, "line");
  return title === null && line === null
    ? e
    : { ...e, title: title ?? e.title, sentence: line ?? e.sentence };
}

/** Draw something as it would look with these changes on top of the live
 *  ones. `draw` must not wait on anything: the changes are in place only
 *  while it runs, so no other request can see them. */
export function withEdits<T>(extra: SiteEdit[], draw: () => T): T {
  const before = EDITS;
  EDITS = new Map(before);
  for (const e of extra) {
    if (e.now === null) EDITS.delete(key(e.route, e.field));
    else EDITS.set(key(e.route, e.field), e.now);
  }
  try {
    return draw();
  } finally {
    EDITS = before;
  }
}
