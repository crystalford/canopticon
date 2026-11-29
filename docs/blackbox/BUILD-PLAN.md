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
- `entryRow(e)`: the cover as a 168px thumbnail on the left, the title and sentence in the middle, the type, facts and date in their own column on the right. On a phone the facts go under the sentence.
- `entryLead(e)`: the first card of a list, wide: cover on the left, text on the right, larger.
- One adapter per source: `entryOfItem(LibraryItem)`, `entryOfTheory`, `entryOfMethod`, `entryOfProbe`, `entryOfTerm`. `allEntries()` in `site/data.ts` returns every public piece of every type above, newest first. Probes and methods join it (the Library was "the record" and left them out; the author now wants everything in one list).

Used by: the front page (replace `miniCard` and its `Mini`), every index, the Library, topic pages, search results, "Read next", "Cited by", a theory's and a series' lists. After phase 3 nothing else on the site should draw a list row or a list card.

## 3. Covers

> **The style is settled (2026-11-29); the per-piece list is not. Do not build covers until `COVERS.md` has been redone in the new style.** The author's words on the type-as-image set: "okay i think we have our styles and such". What is decided:
> - **The manner is type as image**, after Quentin Fiore's pages for McLuhan: Geist Black, flat inks, the piece's own words, numbers, graphs and formulas as the picture. `prototypes/cover-type.html` (drawn by `cover_type.py`) is the reference: 29 covers in five ways in — words, numbers, graphs, formulas, shapes.
> - **`docs/blackbox/UNITS.md` is the list of every unit** a piece can be drawn as (cover, figure, share card, shot), what feeds each, which types use which, and the order to build them in. Read it with this section.
> - **Inks**: black, white, cobalt, red, violet, green, pink, yellow, and six tints. He asked for yellow so no colour was missing. He rejected blue and yellow together on white.
> - **No outlined type** (text drawn as an outline with no fill). He ruled it out twice. Strike through, fade to a pale solid, leave letters out or black out instead.
> - **Every cover carries the logomark** (section 9) small in its bottom right corner, which the drawing leaves clear. Every chart and figure carries the small button at its foot.
> - Still out: the type-only "record card" ("too templateish… it would look too much like an automatic cover"), so there is **no generic automatic cover**; the poster set copied from his Substack covers (`prototypes/cover-posters.html`), which was too far from what he had chosen; the drawn covers below (soft washes, rounded chips, thin arrows), which he found "a bit basic".
> - He asked that feedback be absorbed without pivoting: keep developing what he approved.
>
> Until the per-piece list is redone, phase 1 builds the entry, the index page and everything else with a plain placeholder where the cover goes. **The rest of this section describes the superseded drawn version**; its rules about every mark being the piece's own, the build check, the id suffixes and the room left for real images still hold.

Every entry has a cover, drawn on the server from the piece's own data. No model, no image files, no script. New module `site/pages/covers.ts`; it must not import `layout.ts` (the same cycle rule as `emblems.ts`).

**A cover is a small illustration of that piece's own idea.** The author saw four versions. Deep coloured gradients with out-of-focus discs: "a step down". Formula chips and line patterns standing for a form: consistent, but "an abstract default template". A drawing per piece in flat line and chip: "a good start", to be "significantly improved across the board" with the aesthetic pushed. The fourth version is the standard, and it is already drawn for 91 pieces:

- **`docs/blackbox/prototypes/covers.py`** is the reference: one function per motif (about forty), each returning one self-contained SVG. Port it to TypeScript as it stands; keep the coordinates.
- **`packages/api/content/covers.json`** is the list: for each piece its motif, the words and numbers it shows, and its wash. `docs/blackbox/COVERS.md` is the same list for reading. Every theory, method, essay, brief, paper and finished probe is in it.
- `python3 docs/blackbox/prototypes/covers_sheet.py` checks every cover's words against its piece and writes every cover to one page (`sheet.html`); `prototypes/next-library.html` shows them in the Library, as cards and as list thumbnails.

The rules, for these and for every cover added later:
- **Every mark is the piece's own**: its words, its numbers, its structure. No grey placeholder bars, no generic icon for a type, no decoration. If a cover could be moved to another piece and still make sense, it is wrong. Add a motif when a piece needs one; do not bend a piece to a motif.
- **One idea, about six words, one thing lit.** It must still read as a shape at 168px wide.
- **The look** (all of it is in `frame()`, `chip()` and `dot()`): a light wash by topic (blue, violet, teal, rose; white for documents and words; the grey ground for pages of text), lit from the top left, with a soft glow of the wash's own colour low on the right and a dot grid fading from the centre. White pieces sit on the wash with a soft shadow. The lit thing is a cobalt gradient with a glow under it; what fails is a brick gradient; what is missing is dashed; structure is ink, 3.5–4px, round ends. The drawing is cropped a little tight (`viewBox="14 9 372 232"`) so it fills its frame. The shadows and glows are SVG filters inside the drawing; the site's rule against CSS box-shadows stands. **No amber, no orange** (a fire is drawn in brick). A straight line cannot take a gradient stroke in SVG (it has no height to map to); use the solid colour.
- A leading `*` lights a label, `!` marks it failing, `?` missing or unknown, `~` plain.
- Words and numbers on a cover must be in the piece's own file. Check it at build (`build-content.mjs`), as charts and emblems are checked.
- Give every SVG id a suffix that includes the density (card, lead, thumbnail), because one piece can appear twice on a page.
- In dark mode the covers keep their light washes: they are pictures.

How a piece gets its cover, in order:
1. Its entry in `covers.json`.
2. Its type, from its own text:
   - Essay or brief with no entry (one published from the workspace): its `glance_formula` as chips (three lines at most); without one, its title up to the colon as a `shift`-style single chip.
   - Report or investigation: `document` — what kind of document it is in its own words (from its title), its subject words as chips, and one number large (sources read; else a key figure with its label).
   - Term: `word` — the word split at its roots, each half with its meaning under it, and how to say it. Add `roots` to each entry in `terms.json` (for narcocrasis: `narco|numbness` and `crasis|a tempered mixture`).
   - Open question: the question's own first words on white inside a dashed frame.
   - Probe: its own opening lines set in its form. A scene is `page` (scene heading, first action lines, the first cue in cobalt and its line). A poem or lyric is `verse`. A character is the name large with the first line about them. A concept is its name set as a label. A story idea or build note is its first sentence as `verse`.

A piece with no entry takes its wash from its topic: one fixed map `topicWash` in `site/theme.ts` (every topic named, spread across the four washes, matching the washes already given to that topic's pieces in `covers.json`).

The theories' covers in the list are simpler cuts of their emblems (about six words each). The full emblem stays on the theory's own page and in its downloads.

A later phase adds real images: a piece may name an image file as its cover. Leave room for it (one function decides the cover) but do not build it now.

## 4. One index page

One component draws every list page: extend `renderLibrary` in `site/pages/library.ts` (it already has shelves, topic filter, sort and paging) or replace it with `renderIndex`; either way one function.

- **Head**: `pageHead()` as now.
- **Bar**, one row that wraps: a filter field (GET form, `?q=`), **Type** as a segmented control (only when the page holds more than one type; Probes offers its forms there, the Lexicon its families), **Topic** and **Sort** as plain `<details>` menus of links, **View** (Cards, List) on the right. Everything is a link or a GET form; the page works with no script. Hide the whole bar when the page holds fewer than twelve entries (Theories, Methods).
- **List**: on the first page with no filter, the newest entry as `entryLead`, then the rest as a grid of `entryCard` (three across at 1280, one on a phone); `?view=list` draws `entryRow`s in one white panel. 24 cards or 50 rows a page, with "Newer" and "Older" links.
- Address parameters: `type`, `topic`, `sort`, `view`, `q`, `page`. Keep the old `kind=` links working (`/research?kind=Brief`).

| Page | Holds | Notes |
|---|---|---|
| `/library` | every type | the master list; its Type control lists all nine; linked from the footer only |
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

- **The logomark goes beside the wordmark** in the top bar and the footer, as the button in section 9. The wordmark itself does not change.
- Top bar: the six sections and Search, as now. **The Library is not in the top bar.** The author asked for it to live in the footer only "until we bring the whole site together"; do not add it to the menu without his say.
- **The front page's six section cards keep their small icons** (a line icon in a tinted square, as live). Drawings in the covers' style were tried on them and the author preferred the icons: "they look very much like default thumbnail". `prototypes/next-front.html` shows the front page with them.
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

1. **The entry and its covers.** `covers.ts` ported from `prototypes/covers.py` with every motif and every by-type cover, `covers.json` read into the store with its build check, the new `entry.ts`, tests (every public piece yields an entry with a non-empty cover; cover words are in the piece; no amber). Send the author one page with every cover as the site draws it. Swap the front page's cards to it.
2. **The index page and the Library.** One component; `/library` with every type; `/essays` and `/research` on it.
3. **Every other list.** `/probes`, `/theories`, `/methods`, `/lexicon`, `/open`, `/topics/<slug>`, `/search`, "Read next", "Cited by". Delete the row and card code and CSS this replaces.
4. **Navigation.** The new footer (with the Library link), the phone strip.
5. **One page design for every piece** (section 6): the inventory first, then the build.
6. **Cleanup.** Share cards (`site/og/card.ts`) drawn from the same cover; remove dead CSS and the stale wording listed in `SITEWIDE.md` section 3 ("the record's largest line of work", About's old section list).

Not in this plan, and not to be started without the author asking: versions and "what changed", a series as its own page type, cover images, video and shorts, anything from the "ideas" list in `SITEWIDE.md`.

## 8. What the author has ruled on (do not relitigate)

- The front page keeps "An independent research publication by Chris Telford." and the six section cards at the top. No other headline.
- No "Rebuild it", and nothing that describes the site as ending in the reader rebuilding anything.
- Drawings and the short-version panel are one feature of a piece. Do not describe them as what the site is.
- Plain words. No sentences on public pages about the site's own checking, quoting or linking. No slogans, no "X, not Y".
- The logomark is the full stop in black and white; the wordmark stays as it is. No outlined type in any cover or figure. No blue and yellow together on white.
- No amber anywhere. No black pills. No box-shadows. No capital-letter labels. No numbering on a list that is not a sequence. Commas between facts, never slashes or middle dots.
- He likes to see a design before a large change that is not in this file: mock it up first.
- Never push to main. Nothing secret in the repo. Ask before running the engine test.

## 9. The logomark

Chosen 29 November 2026 from six options (`prototypes/logomark-options.html`): **the full stop**. A Geist Black c and a round full stop of the same weight, in one colour, on a rounded tile. `prototypes/logomark.html` shows it at every size and in use.

- **Black and white only.** A black tile with a white c and full stop, or a white tile with black. The author was unsure of the blue full stop and asked for white "for now, because you can't see it well"; do not bring a colour back without his say.
- **The wordmark is unchanged.** He said so twice. The mark sits beside it.
- **The drawing**: `prototypes/logomark.svg` (black tile) and `logomark-light.svg` (white tile), drawn as outlines so it needs no font. `prototypes/mark.py` holds the path and the full stop's position on a 64-unit box (tile radius 14.5). The live favicon (`FAVICON_SVG` in `src/public/routes.ts`) is already this drawing.
- **The button**: the mark and the wordmark together in one rounded shape, which the author liked. Dark: a black button, a white tile, the wordmark in white. Light: a white button with a hairline edge, a black tile, the wordmark in black. Use it in the top bar, the footer and on share cards.
- **On a cover**: the mark alone, 24 units in the 400×250 frame, at the bottom right (x 364, y 214), black tile on light or coloured grounds, white tile on black. The corner is kept clear by the drawing.
- **On a chart or figure**: the small button at the foot on the right, opposite the source line, so a saved or shared chart still says where it came from.
- Add one module (for example `site/mark.ts`) that returns the mark and the button as SVG and HTML, and use it everywhere; do not paste the path into several files.
