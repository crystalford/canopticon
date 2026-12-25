// /ideas (2026-12-24, the author, shown a mock: "Go ahead, looks great").
// The site's lasting work in one place: the theories first, then the essays
// and briefs that argue them, the methods and proposals built from them, the
// probes and the words. Each part keeps its own page and address; this is
// where a reader finds out they exist. The address used to lead to /lexicon.

import { catalog } from "../catalog";
import { storyOfPiece } from "../content/store";
import { pageHead, shell } from "../layout";
import { followLinks, placeTabs } from "../types";
import { type Entry, entryList } from "./entry";
import { photoCard } from "./front";
import { collectionLd } from "./library";

const DEK =
  "Patterns given a name, the evidence behind each one, and ways to use them. They come out of the stories and the research, and outlast both.";

const part = (id: string, name: string, line: string, href: string, all: string, body: string) =>
  body
    ? `<section class="sec" aria-labelledby="${id}"><div class="sec-h"><h2 id="${id}">${name}</h2><a href="${href}" class="sec-a">${all}</a></div><p class="sec-p">${line}</p>${body}</section>`
    : "";

export function renderIdeas(opts: { signedIn?: boolean } = {}): string {
  const all = catalog().filter((i) => i.field !== "Lab notes");
  const of = (...types: string[]) => all.filter((i) => types.includes(i.type));
  const n = (type: string) => catalog().filter((i) => i.type === type).length;
  const rows = (list: Array<{ entry: Entry }>, max: number) =>
    entryList(list.slice(0, max).map((i) => i.entry));
  const [first, ...theories] = of("theory");
  // Essays and briefs on a story are under Stories.
  const writing = of("essay", "brief").filter(
    (i) => !i.collections.includes("news") && !storyOfPiece(i.route.split("/").pop() ?? ""),
  );
  const words = n("term") + n("standard");
  const way = (href: string, name: string, line: string, count: number) =>
    `<a href="${href}" class="ways-a"><span><b>${name}</b><span>${line}</span></span><span class="ways-n">${count}</span></a>`;
  const body = `${pageHead({
    title: "Ideas",
    dek: DEK,
    follow: followLinks("theory"),
    after: placeTabs("/ideas"),
  })}<section aria-labelledby="id-t"><div class="sec-h"><h2 id="id-t">Theories</h2><a href="/theories" class="sec-a">All ${n("theory")} theories</a></div>${first ? photoCard(first.entry, true) : ""}<div class="sy-under">${rows(theories, 4)}</div></section>${part(
    "id-e",
    "Essays and briefs",
    "Arguments, short and long, and briefs that each answer one question from the research.",
    "/essays",
    "All essays",
    rows(writing, 5),
  )}${part(
    "id-m",
    "Methods",
    "Steps built from the theories, with an instruction to paste into an AI tool.",
    "/methods",
    `All ${n("method")} methods`,
    rows(of("method"), 3),
  )}${part(
    "id-p",
    "Proposals",
    "Ideas for doing something differently, argued from what has been tried, some with a demo.",
    "/proposals",
    `All ${n("proposal")} proposals`,
    rows(of("proposal"), 3),
  )}<nav class="ways" aria-label="More ideas">${way("/probes", "Probes", "Ideas in progress: stories, scenes, short probes and poems.", n("probe"))}${way("/lexicon", "Lexicon", "The words coined here and the terms the pieces rely on.", words)}${way("/papers", "The McLuhan series", "Seven long essays on McLuhan and the senses.", catalog().filter((i) => i.collections.includes("mcluhan")).length)}</nav>`;
  return shell({
    title: "Ideas",
    description:
      "Ideas by Chris Telford: named theories with the evidence behind each, the essays that argue them, and the methods and proposals built from them.",
    path: "/ideas",
    nav: "ideas",
    signedIn: opts.signedIn ?? false,
    head: collectionLd("Canopticon ideas", DEK),
    body,
  });
}
