# Units: the charts a cover can be

**Third version, 2026-11-29.** The covers are charts (`BUILD-PLAN.md` section 3, `COVERS.md` for each piece). This file listed the type-as-image units, which the author set aside; that list is kept below the line as history.

Every chart is drawn by `packages/api/src/site/pages/covers.ts` on one light ground, the subject at the top, data black, context grey, missing dashed, one mark in the topic's colour. Marks on a word: `*` the point, `!` where it fails, `?` missing, `~` context.

| Chart | Use it for | Feeds it |
|---|---|---|
| flow | causes in order | `nodes` (2 to 5), `plain` for a chain of parts |
| paths | two routes set against each other | `rows`, words joined by → + − = > |
| sum | parts that add up to a result | `terms` with their signs, `result` |
| bars | a few things on one real scale | `rows` [label, value or null, words, lit], `max`, `tick` |
| pairs | two conditions, no scale | `rows` [label, word, share, lit] |
| numline | values on a number line | `lo`, `hi`, `ticks`, `per`, `points`, `zone` |
| tracks | two things over time, one breaks | `a`, `b`, `gap` |
| slope | two lines parting from a start | `start`, `up`, `down` |
| range | a range of multiples against 1× | `lo`, `hi`, `max`, `ref`, `label`, `per` |
| waffle | n in 100 | `n`, `label`, `rest` |
| curve | a level that dips during a period and returns | `labels` (4) |
| strips | often against rarely | `a`, `b`, `out` |
| intervals | how sure each reading is | `rows` [label, half width, lit] |
| steps | a level that shifts and stays shifted | `a`, `b`, `spike` |
| handoff | what passes and what stays | `from`, `to`, `passed`, `kept` |
| lists | two lists side by side | `lh`, `left`, `rh`, `right` |
| checklist | a method's steps | `items`, `done`, `out` |
| blocks | paragraphs, the load-bearing ones lit | `count`, `lit`, `label`, `out` |
| term | a coined word at its roots | `a`, `ma`, `b`, `mb`, `say`, `row` |
| quote | a line and who said it | `line`, `by` |
| titled | a piece's own words as its title | `label`, `text`, `note` |

---

# The units: every visual the site can make from a piece

Written 29 November 2026 by the design pass, after the logomark was chosen. The author asked for "all the available creative units we will be able to produce for data → visualization on the essays, research reports, probes (all of our content)". A cover, a figure inside a piece, a share card and a shot in a short are the same unit at different sizes, so this is one list.

A **unit** is one kind of picture, drawn by code from fields the piece already carries. Nothing here calls a model, and nothing is an image file.

`prototypes/covers-all.html` shows every listed piece's cover (91) and one of each by-type cover; `prototypes/units.py` draws them and `covers_sheet.py` redraws and checks the page. `prototypes/logomark.html` shows the mark on a cover and on a chart.

## What this was researched from

- **The Financial Times' Visual Vocabulary**, the newsroom standard for choosing a chart. It sorts charts by what the data says, in nine groups: deviation, correlation, ranking, distribution, change over time, part-to-whole, magnitude, spatial, flow. Read: its README. https://github.com/Financial-Times/chart-doctor/blob/main/visual-vocabulary/README.md
- **Datawrapper's list of visualization types** (27: bars in six forms, columns, lines, area, dot plot, range plot, arrow plot, scatter, pies and donuts, waterfall, table, three kinds of map). It is what small newsrooms publish with. Its own count for 2024 put **tables first, at 21.6% of everything published**, with split bars sixth. Read: the list page and the 2024 post. https://www.datawrapper.de/developer/visualization-types · https://www.datawrapper.de/blog/popular-chart-types-2024
- **The Data Viz Project** (Ferdio, Copenhagen): more than 160 types, sorted by family (chart, diagram, plot, table, geospatial) and by function (comparison, concept visualization, correlation, distribution, geolocation, part to whole, trend over time). Read: its about page. https://datavizproject.com/
- **Lengler and Eppler's "periodic table of visualization methods"** (100 methods in six groups: data, information, concept, strategy, metaphor, compound). It is the source for the units that show an idea and carry no numbers. Read: the abstract and one review. The paper itself was not read. https://americansforthearts.org/by-program/reports-and-data/legislation-policy/naappd/towards-a-periodic-table-of-visualization-methods-for-management
- **Dan Roam's six pictures** (*The Back of the Napkin*): who or what → a portrait, how much → a chart, where → a map, when → a timeline, how → a flowchart, why → a plot of several variables. Read: a summary. The book itself was not read. https://dmccreary.github.io/infographics/back-of-the-napkin
- Earlier in this pass: Eye magazine on Quentin Fiore's pages for McLuhan and on David Pearson's type-only Penguin Great Ideas covers (the source of the manner).

Most of what those catalogues list needs a dataset. This publication's pieces mostly carry an argument, a mechanism, a few figures and a formula. So the list below is cut to what the pieces can feed, and it adds the units for ideas that the chart catalogues leave out.

## The manner (every unit)

- **Geist Black** for anything that is a picture, with tight tracking. IBM Plex Mono for small labels only.
- **Flat inks**: black, white, cobalt, red, violet, green, pink, yellow, and six tints (sky, lilac, mint, blush, lemon, fog). The values are in `cover_type.py` (`INK`, `TINT`). No gradients, no glows, no shadows, no amber.
- **No outlined type.** The author ruled it out twice. To show something missing or silenced: strike it through, fade it to a pale solid, leave the letters out, or black it out.
- **Colour pairs that failed**: blue and yellow together on white. Yellow works as a ground with black, or as the accent on black.
- **Every word and number is the piece's own.** The build fails otherwise (the rule charts, emblems and figure plans already follow).
- **One unit, one idea.** It must read at 150px wide.
- **The mark.** A cover carries the logomark alone, 24 units square in a 400×250 frame, in the bottom right corner, which the drawing leaves clear: a black tile on a light or coloured ground, a white tile on black. A chart or figure inside a piece carries the small button (mark and wordmark) at its foot on the right, opposite the source line.

## The units

Status: **Live** = drawn on the site today. **Drawn** = in `cover-type.html`. **New** = to design.

### 1. Words — the idea in its own words

| Unit | What it shows | Fed by | Status |
|---|---|---|---|
| `word` | One or two of the piece's words set huge, with one device that acts the idea out: dissolve, cut short, letters left out, a letter as a shape, black out, grow, step down, fade, spread apart, crowd, run off the edge, reverse out | `glance_words`, the title | Drawn (12) |
| `sentence` | The piece's one sentence, set large on a ground | `glance_sentence` | New |
| `quote` | One quotation, large, with who said it and when | a `<q>` receipt; a `quote` in the figure plan; a probe's `sparked_by` | New (the figure plan draws a small one) |
| `definition` | A term as a dictionary entry: the word, how to say it, the plain handle, the definition | `terms.json`: `say`, `plain`, `definition` | Live as a card; New as a cover |
| `roots` | A coined word split at its roots, each half with its meaning | `terms.json`: `etymology` (needs a `roots` field) | New |
| `question` | An open question's own first words, large | the open question's title | New |
| `page` | A scene as a script page, or a poem's first lines | a probe's `screenplay` or `verse` block | Live in the probe; New as a cover |

### 2. Formulas — how the parts combine

| Unit | What it shows | Fed by | Status |
|---|---|---|---|
| `formula` | The piece's formula with the operators (+ − = → >) at full size | `glance_formula` (every piece has one) | Drawn (2) |
| `struck` | A formula with one term struck through: what is left out | `glance_formula` with a minus | Drawn (1) |
| `overprint` | Two words printed over each other to make a third thing | a term's roots; "A + B" | Drawn (1) |
| `versus` | Two things side by side, one line each | a `compare` in the figure plan; a term's `differs` | Live small in the figure plan; New as a cover |

### 3. Numbers — how much

| Unit | What it shows | FT group | Fed by | Status |
|---|---|---|---|---|
| `number` | One figure, huge, with what it counts | magnitude | a key figure; a `chart` value | New (a one-figure cut of `numbers`) |
| `numbers` | Two to four figures, each sized by its value | magnitude | `chart` bars | Drawn (2) |
| `ratio` | One figure leading to another: 1% → 2–5%, 3–8× | magnitude | figures in the text | Drawn (2) |
| `grid` | One in twenty: a grid of units with some lit | part-to-whole (gridplot) | "N in M", a percentage | Drawn |
| `bars` | Ordered bars with the value at the end of each | ranking | `chart` | Live (in a piece); Drawn as a cover |
| `paired` | Two groups compared bar by bar (Datawrapper's split bars) | magnitude | `chart` with two series (needs a second value per bar) | New |
| `range` | Low to high, or before to after, as a dot at each end with a line between | distribution (dot plot) | figures in the text given as a range | New |
| `slope` | Two moments joined by a line for each thing | change over time | two dated figures per thing | New |
| `line` | A real series over time, thick, with its words at poster weight | change over time | a series (needs a `series` field) | Drawn schematically (1) |
| `curve` | The shape of a relation with the point that matters marked: a bell, an inverted U, a dip and return | distribution, correlation | named in the text; no data | Drawn (3) |
| `table` | A small table with the figure that matters lit | none (Datawrapper's most used) | a Markdown table in the piece | Live as plain text; New as a figure |
| `evidence` | What it is good for: each outcome with a verdict and a certainty in dots | none | `evidence` | Live |
| `grades` | A theory's propositions as a bar of strong, moderate, proposed | part-to-whole | `propositions` | Live on the theory page |
| `sources` | What a piece stands on: its sources counted by kind, or by how each was read | part-to-whole | `references` and `read` | New |

### 4. Mechanisms — how it works

| Unit | What it shows | Fed by | Status |
|---|---|---|---|
| `loop` | A cycle of steps, with the step that what helps cuts | `cycle`, `cycle_exit`, `cycle_cut` | Live |
| `chain` | Cue words in causal order, with the first link that fails marked | a `chain` in the figure plan; the mechanism chain's own format | Live small; New as a cover |
| `steps` | A procedure as a short checklist, what goes in at the top and what comes out at the foot | a method's `steps`, `input`, `output` | Live |
| `before-after` | One state, then the other, with what changed | a `compare` in the figure plan | New |
| `timeline` | Dated events on one line | dates in the text (needs a `timeline` field) | New |
| `layers` | One thing resting on another: habits on upkeep, figure on ground | named in the text | New |
| `matrix` | Four cases on two axes, or four forms of one mechanism | *False Quiet*'s four forms; needs a `matrix` field | New |
| `overlap` | Two or three circles and what they share | a paper's `joins` | New |
| `tetrad` | McLuhan's four questions about one medium: what it enhances, obsoletes, retrieves, reverses into | the record's tetrad shape (see `graph/lib/draft-tetrad.ts`) | New as a picture |
| `tree` | A family: a theory with its methods, essays and terms; the Lexicon's two families | the store's own links (`theory:`, `family`, `joins`) | New |
| `skeleton` | The argument as its moves in order | `build` | Live as chips |
| `emblem` | A theory's own drawing | `site/pages/emblems.ts` | Live; to be redrawn in this manner |

### 5. Shapes

| Unit | What it shows | Fed by | Status |
|---|---|---|---|
| `shape` | One plain shape and the words, cropped by the frame: a disc, a dip, a dot standing in for a letter's dot | the piece's central image | Drawn (3) |

### 6. Places — where

| Unit | What it shows | Fed by | Status |
|---|---|---|---|
| `map` | A place marked, or regions shaded by a rate | needs map outlines and a figure per region | Not now. Only a few pieces are about a place (Hamilton, Ontario). Use `numbers` until there are more. |

### 7. Made from several units

| Unit | What it is | Fed by | Status |
|---|---|---|---|
| Share card | The piece's cover at 1200×630 with its title and the button | the cover | Live in the old look (`site/og/card.ts`) |
| Square picture | The cover or a figure at 1080×1080 to download | the cover | Live for theories |
| Carousel | The argument as one card per move, each with its unit | `build` and `figure_plan` | New |
| Short | The same cards filmed, one shot per move | `figure_plan` → `packages/shorts` | Built, run by hand |
| Moving cover | The cover's device playing once: the word dissolving, the line cutting short | the `word` unit | Later |

## The names in `units.py`

The tables above name units by what they show. In `units.py` the `word` unit is split by device, and these are the function names `covers.json` uses:

| In `units.py` | What it draws |
|---|---|
| `stack` | Lines of words, each fitted to the width. A line can be lit, faded, struck, small, reversed out in a band, left out as bars (`gap`), set letter by letter out of line (`jitter`), cut short (`cut`), tilted (`lean`), or have letters slip (`leak`) |
| `para`, `ceiling`, `over` | A paragraph filling the frame; words crowding under a bar; one word resting on a line of others |
| `checklist`, `marked`, `links`, `drain` | For methods, each with what comes out lit at the foot: a ticked list; numbered things with some marked; words joined as a chain; a bar that runs out with a marker ahead of the end |
| `push` | A block coming in against a few words held at the edge |
| `rows`, `grow`, `shrink`, `funnel`, `stagger`, `runoff` | One word on every row with a row left out or struck; lines growing, shrinking, narrowing, out of step, running off the edge |
| `dissolve`, `truncate`, `missing`, `redact`, `step`, `fade`, `quiet`, `spread`, `press`, `leave`, `mirror`, `straddle`, `figureground`, `blank`, `wall` | One device each, named for what the type does |
| `formula` | Rows with their operators; a row can be struck, lit or faded |
| `overprint`, `mix` | Two or three words printed into each other |
| `numbers`, `number`, `ratio`, `grid`, `axis`, `bars` | Figures by size, one figure, one figure leading to another, a grid of units, a number line, bars filled with their own word |
| `curve` | `dip`, `cross`, `diverge`, `arch`, `bell`, `ratchet` |
| `versus` | Two halves on two grounds, side by side or one over the other |
| `roots`, `page` | A term at its roots; a scene's first spoken line |
| `curdle`, `bigx`, `tittle`, `dipshape` | Drawn for one piece each |

## Which unit, by what the piece says

| The piece says | Unit |
|---|---|
| It names something | `word`, `definition`, `roots`, `overprint` |
| A adds to B and gives C | `formula`, `struck` |
| This against that | `versus`, `paired`, `before-after` |
| How much, or how many | `number`, `numbers`, `ratio`, `grid`, `bars` |
| It changed over time | `line`, `slope`, `timeline` |
| The more of one, the more or less of the other | `curve` |
| It goes round | `loop` |
| One thing causes the next | `chain` |
| Do this, then this | `steps` |
| Several kinds of one thing | `matrix`, `tree` |
| What is known and how surely | `evidence`, `grades`, `sources` |
| Someone said it | `quote` |
| It is still open | `question` |

## Which units each type can use

| Type | Cover (first choice, then the others) | Inside the piece |
|---|---|---|
| Theory | `word` or `curve` from its emblem's idea; `formula` | `emblem`, `loop`, `grades`, `sources`, `chain` |
| Essay, paper | `word`; `formula`; `number`; `curve`; `shape` | `bars`, `loop`, `versus`, `quote`, `skeleton`, `timeline` |
| Brief | `number` or `numbers`; `grid`; `ratio`; `word` | `bars`, `paired`, `range`, `evidence`, `table` |
| Report, investigation | `number` (its key figure); `numbers`; `word` from its title | `table`, `bars`, `sources`, `quote` |
| Term | `roots`; `overprint`; `definition` | `versus` (how it differs), `tree` (its family) |
| Open question | `question` | none |
| Method | the unit that acts out its procedure: `checklist`, `marked`, `links`, `drain`, `formula` | `steps`, `chain` |
| Probe | `page` for a scene, poem or lyric; `word` for a probe or concept; `quote` when it starts from one | `page`, `quote` |

**There is still no generic automatic cover.** A piece published from the workspace with nothing chosen for it gets its `glance_formula` as a `formula` cover; a report gets its title's main words as a `word` cover with no device. Both are real units fed by the piece.

## What the pieces need that they do not carry yet

Fields to add when a unit is built, each checked at build like `chart` is (every word and figure must be in the piece's text):

- Nothing for a cover: `content/covers.json` holds each piece's unit and words (see `COVERS.md`).
- `roots` on a term: `narco|numbness` and `crasis|a tempered mixture`.
- `series` for `line`: dated values with a source, as `chart` has.
- A second value per bar for `paired`.
- `timeline`: `date|what happened`.
- `matrix`: two axis names and four cells.

## Order to build in

1. The cover units, all drawn: port `prototypes/units.py` (see the names below).
2. The live figures restyled in the manner, with the button at the foot: `bars`, `loop`, `steps`, `evidence`, `grades`, `skeleton`, and the theories' emblems.
3. New units that need no new data: `sentence`, `quote`, `definition`, `question`, `page`, `versus`, `chain` as covers, `sources`, `table`.
4. New units that need a field: `roots`, `paired`, `range`, `slope`, `line`, `timeline`, `matrix`, `overlap`, `tetrad`, `tree`.
5. The carousel, then moving covers.

The per-piece list is done: `COVERS.md` and `content/covers.json` give the unit, ground and words for each of the 91 pieces, all drawn in `prototypes/covers-all.html`.
