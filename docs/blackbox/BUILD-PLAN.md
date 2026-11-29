# The build plan: one structure, one unit, one index

Written 29 November 2026 by the design pass, for the model that does the building. The author asked for the design model to decide what to do and how, and for the building to be done from this file. Work through the phases in order, one pull request each. Where this file and older text in `CLAUDE.md` disagree about what the site should become, this file wins; where they disagree about how the code works today, read the code.

## Why

The author's words, on looking at Essays, Probes and Research side by side: "it all seems like each one was built on their own, with no regard for how the others are structured, so why not have one sort of set kind of thing". He wants the lists to "look more like a publication, with imagery", "a small thumbnail on each of the posts", and "a master library of everything, sortable, filterable". And: "we really need to figure out the site structure, the types and formats… only then will we be able to get to the more advanced stuff".

He is also tired of fixing one page at a time and having to come back and point at the next. So each phase below covers every page of its kind, and ends with screenshots sent to him.

## The reference design

`docs/blackbox/prototypes/next-library.html` is the approved direction, self-contained: open it in a browser, or screenshot it with Playwright. (`next-library.gen.py` is the script that drew it.) The same page is "Next Library" in the author's CANOPTICON V2 design project. The live front page (`site/pages/front.ts`) and reading page (`site/pages/article.ts`, `head.ts`, `glance.ts`) are already in the new system and are the reference for tone: cool grey ground, white cards, Geist at 700 for headings, 12–22px radii, no shadows.

## 1. The types

One list, used everywhere a kind is named. A type is what a piece is; a section is where its type lives.

| Type (what a reader sees) | What it is | Section | Address | Stored kind today |
|---|---|---|---|---|
| Theory | a named idea, stated formally, with graded propositions | Theories | `/theories/<slug>` | `Theory` |
| Essay | an argument; a paper is a long essay with a DOI | Essays | `/articles/<slug>`, `/papers/<slug>` | `Essay`, `Paper` |
| Brief | one question answered from the research | Research | `/articles/<slug>` | `Brief` |
| Report | a research document, kept whole | Research | `/research/<slug>` | `Research` |
| Investigation | an open working file | Research | `/research/<slug>` | `Research` on the Investigations shelf |
| Term | a word coined here | Lexicon | its term page | `Concept` |
| Open question | what the research raised and could not settle | Research (at `/open`) | its page | `Open problem` |
| Method | a procedure to run, from a theory | Methods | `/methods/<slug>` | `Method` |
| Probe | an idea in progress; its form (scene, story idea, character, probe, poem, lyric, build note, concept) is a label on it | Probes | `/probes/<slug>` | `Probe` |

Not types, and not in any list by default: key figures and "asked by the research" questions (fragments of a report; they stay in search and on the report's page), and projects (private).

Collections sit across the types and are not sections: a **topic** (`/topics/<slug>`), and a **series** (an ordered set of essays; the McLuhan series at `/papers` is the only one today, and the author expects more).

`kindLabel` in `site/theme.ts` is the one place a stored kind becomes a reader's word. Every list, pill, search result and topic row must go through it (today Search and the topic page still say "Paper" and "Concept").

## 2. The one unit: the entry

Every place a piece is listed uses one unit, in two densities. Build it in `site/pages/entry.ts` (replacing the row and card helpers that are there).

```ts
interface Entry {
  route: string;
  type: string;          // the reader's word, from kindLabel
  topic?: string;        // probes and terms may have none
  date: string;          // ISO; shown short ("29 Nov", with the year when not this year)
  title: string;
  sentence: string;      // glance_sentence, else the first sentence of the dek or summary, never cut mid-sentence
  facts: string;         // one line in words, commas: "Health & self-care, 9 min" / "7 steps, from The second reading"
  cover: string;         // HTML from cover(), section 3
  help?: string;         // theories only: "What helps"
}
```

- `entryCard(e)`: the cover on top (16:10), then the type as a cobalt word followed by the facts, the title, the sentence (three lines at most), the date.
- `entryRow(e)`: the cover as a 132px thumbnail on the left, the title and sentence in the middle, the type, facts and date in their own column on the right. On a phone the facts go under the sentence.
- `entryLead(e)`: the first card of a list, wide: cover on the left, text on the right, larger.
- One adapter per source: `entryOfItem(LibraryItem)`, `entryOfTheory`, `entryOfMethod`, `entryOfProbe`, `entryOfTerm`. `allEntries()` in `site/data.ts` returns every public piece of every type above, newest first. Probes and methods join it (the Library was "the record" and left them out; the author now wants everything in one list).

Used by: the front page (replace `miniCard` and its `Mini`), every index, the Library, topic pages, search results, "Read next", "Cited by", a theory's and a series' lists. After phase 3 nothing else on the site should draw a list row or a list card.

## 3. Covers

Every entry has a cover, drawn on the server from the piece's own data. No model, no image files, no script. New module `site/pages/covers.ts`; it must not import `layout.ts` (the same cycle rule as `emblems.ts`).

**Covers are light, minimal illustrations in the emblems' own vocabulary** (white chips, cobalt for the working path, brick for where it fails, dashed for what is missing), on the four light washes the emblems use (blue, violet, teal, rose). The author saw a version with deep coloured gradients and out-of-focus discs behind white words and called it "a step down": "the illustrations are our best shot", with "other creative minimalist ways" for pieces that have none. Do not build photographic, gradient-art or dark covers.

| Type | Cover |
|---|---|
| Theory | its emblem (`emblem(slug)`) |
| Method | its checklist (`methodFigure`) |
| Essay, Brief | its own drawing if it has one (`pieceFigure(slug)`); else its chart, loop or evidence grid in miniature if it has one; else **the formula cover**: its `glance_formula` as chips and arrows on a wash (what the front page's cards already draw) |
| Report, Investigation | **the document cover**: white, four grey text lines at the top, one number large at the bottom with its unit under it (sources if it has them, else minutes) |
| Term | **the word cover**: white, the word large, how to say it under it in the mono face |
| Open question | the document cover's frame with a dashed border (dashed means missing), the question's first words in ink |
| Probe | **the form cover**: a small line drawing of the shape its form takes on a page, on the grey ground. Scene: a script page (a dark scene-heading bar, a line of action, a short cobalt cue, two centred lines of dialogue). Poem: two ragged stanzas, one word lit. Story idea: an arc with its turning point lit. Probe: one heavy line, a shorter one, then dots trailing off. Draw the others (character, lyric, build note, concept) in the same manner. |

- A formula cover shows at most three lines; an arrow travels with the chip it points to (`chips()` in `glance.ts` already does this). A chip ending in "?" is dashed. In a **thumbnail** the same markup is used and CSS turns each chip into a short bar whose width follows its length (`--n`, the character count), so the thumbnail shows the shape of the argument with no words. See `.er-c .ch` in the prototype.
- A piece's wash comes from its topic: one fixed map `topicWash` in `site/theme.ts` (every topic named, spread across the four washes; an unknown topic falls back by a hash of its name). A theory keeps its emblem's own wash.
- Give every SVG id (gradients, markers) a suffix that includes the density, because one piece can appear twice on a page (as the lead and in a list).
- **No amber, no orange.**

A later phase adds real images: a piece may name `cover:` in its front matter and that image replaces the drawn cover. Leave room for it (one function decides the cover) but do not build it now. More pieces should also get their own drawing over time (`piece-figures.ts`); the author rates those highest.

## 4. One index page

One component draws every list page: extend `renderLibrary` in `site/pages/library.ts` (it already has shelves, topic filter, sort and paging) or replace it with `renderIndex`; either way one function.

- **Head**: `pageHead()` as now.
- **Bar**, one row that wraps: a filter field (GET form, `?q=`), **Type** as a segmented control (only when the page holds more than one type; Probes offers its forms there, the Lexicon its families), **Topic** and **Sort** as plain `<details>` menus of links, **View** (Cards, List) on the right. Everything is a link or a GET form; the page works with no script. Hide the whole bar when the page holds fewer than twelve entries (Theories, Methods).
- **List**: on the first page with no filter, the newest entry as `entryLead`, then the rest as a grid of `entryCard` (three across at 1280, one on a phone); `?view=list` draws `entryRow`s in one white panel. 24 cards or 50 rows a page, with "Newer" and "Older" links.
- Address parameters: `type`, `topic`, `sort`, `view`, `q`, `page`. Keep the old `kind=` links working (`/research?kind=Brief`).

| Page | Holds | Notes |
|---|---|---|
| `/library` | every type | the master list; its Type control lists all nine |
| `/essays` | Essay | a "Series" strip above the list: the McLuhan series as one card to `/papers` |
| `/research` | Brief, Report, Investigation | Type control: All, Briefs, Reports, Investigations |
| `/open` | Open question | |
| `/probes` | Probe | Type control lists the forms; stage (Seed, Draft, Finished) goes in the facts |
| `/theories` | Theory | no bar; cards show "What helps"; keep the grading legend under the list |
| `/methods` | Method | no bar; keep the essay link in the intro |
| `/lexicon` | Term (and the theories, as now) | Type control: the families |
| `/topics/<slug>` | every type in the topic | the same page with the topic fixed |
| `/search` | results | results are `entryRow`s under the search field |

## 5. Navigation

- Top bar: the six sections, then **Library** set apart by a rule (see the prototype), then Search. `tests/structure.test.ts` pins the six in order; Library is a seventh link after them.
- **Footer**: the author finds the present one "pretty basic". Build the prototype's: on white under a rule, the wordmark large with "An independent research publication by Chris Telford." and the email field (the same GET form to `/follow` the front page uses) on the left; then three columns: **Sections** (the six, each with its job in two words: the ideas, the arguments, the evidence, the words, the tools, ideas in progress), **Browse** (Library, Open questions, Topics, Search) and **The site** (About, Follow, RSS feed, For AI agents = `/llms.txt`); a last line with the licence in plain words. No capital-letter headings. The McLuhan series link is gone and "Everything" is now "Library" (done with this file). `tests/structure.test.ts` reads the footer's first six section links in order.
- Phones: the section strip under the wordmark runs off the right edge today ("Probes" shows as "P"). Make the strip scroll sideways with the last item visible on load, or wrap to two rows; no item may be cut.

## 6. One page design for every piece

The author: "some of the articles don't have any of the previous articles' formatting, like coloured pills and coloured sections and other enhancements, so throughout the site it's a whole patchwork". Pieces were built at different times and each kept the look of its day. After this phase a reader moving from any piece to any other sees one design.

First make the inventory: screenshot one of each at 1280 wide, top to bottom, and lay them side by side: an essay with quotations from the record, an essay on the published literature, a brief with an evidence panel, a brief with a chart, a brief published from the workspace (D1), a file-shipped paper, a hand-built McLuhan paper (`content/pages/…`, `withGlance` in `site/routes.ts`), a theory, a report, an investigation, a term (`site/pages/idea.ts`), an open question, a method, a probe that is a scene, and a probe that is a poem. List every difference in header, pills, section headings, boxes, side column and footer of the piece. Send the author the sheet and the list before changing anything, with what you propose to keep.

Then bring every one to the reading page already live on essays, briefs, theories and reports:
- the top: `kindLine`, title, dek, `byline`; no pills, no slashes;
- the short version panel where the piece has one; How it's built as its own panel;
- one set of in-body parts used by all (evidence panel, chart, loop, quotation marks and receipts, callouts), each styled once in `site/styles.ts`;
- the side column: facts first, then the contents or the argument, the same on all;
- a probe opens on its form cover as a band, with its form and stage in the byline.

Where older pieces have an enhancement the newer ones lost (coloured section markers, kind and topic colour), decide once whether it stays, apply the answer everywhere, and say which in the summary. Also here: About and Follow (old cream cards, coloured chips), and the topic page's and Search's coloured pills.

## 7. Phases

Each phase: build it, run the three checks from the repo root (`pnpm -r typecheck`, `pnpm exec biome check .`, `pnpm -r test`), screenshot every affected page at 1280 and 390 wide (`pnpm tsx scripts/look-site.mts <outDir> <width> "<path>@0:<height>"` from `packages/api`), **look at the screenshots and fix what looks wrong before opening the pull request**, then PR, CI, squash-merge, and send the author the screenshots with a short plain summary. Update `CLAUDE.md` in the same pull request.

1. **The entry and its covers.** `covers.ts`, the new `entry.ts`, `topicWash`, tests (every public piece yields an entry with a non-empty cover; no amber). Swap the front page's cards to it.
2. **The index page and the Library.** One component; `/library` with every type; `/essays` and `/research` on it.
3. **Every other list.** `/probes`, `/theories`, `/methods`, `/lexicon`, `/open`, `/topics/<slug>`, `/search`, "Read next", "Cited by". Delete the row and card code and CSS this replaces.
4. **Navigation.** Library in the top bar, the new footer, the phone strip.
5. **One page design for every piece** (section 6): the inventory first, then the build.
6. **Cleanup.** Share cards (`site/og/card.ts`) drawn from the same cover; remove dead CSS and the stale wording listed in `SITEWIDE.md` section 3 ("the record's largest line of work", About's old section list).

Not in this plan, and not to be started without the author asking: versions and "what changed", a series as its own page type, cover images, video and shorts, anything from the "ideas" list in `SITEWIDE.md`.

## 8. What the author has ruled on (do not relitigate)

- The front page keeps "An independent research publication by Chris Telford." and the six section cards at the top. No other headline.
- No "Rebuild it", and nothing that describes the site as ending in the reader rebuilding anything.
- Drawings and the short-version panel are one feature of a piece. Do not describe them as what the site is.
- Plain words. No sentences on public pages about the site's own checking, quoting or linking. No slogans, no "X, not Y".
- No amber anywhere. No black pills. No box-shadows. No capital-letter labels. No numbering on a list that is not a sequence. Commas between facts, never slashes or middle dots.
- He likes to see a design before a large change that is not in this file: mock it up first.
- Never push to main. Nothing secret in the repo. Ask before running the engine test.
