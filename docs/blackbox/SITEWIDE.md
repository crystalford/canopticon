# Sitewide review: the brief for the next pass

Written 29 November 2026, at the end of a long working session, for the model that takes over the design and structure of the whole site. The author's words for the job: improve everything sitewide, "the structure, everything", and "come up with innovative things", because much of what has been discussed in conversation has not reached the site. He found the site "showing signs of becoming very good but still sort of here and there".

Read this file, then `CLAUDE.md` (the Black Box section is the engineering record), then `reference/architecture-of-understanding.md` (the author's own research report on what Canopticon should be; its Synthesis section is the most useful part). Where this file and CLAUDE.md disagree on how the site works today, CLAUDE.md wins; this file is about what to do next.

## 1. What the site is now

canopticon.com, "An independent research publication by Chris Telford". Six sections in one order everywhere, each with one job:

| Section | Address | Job | Count (29 Nov) |
|---|---|---|---|
| Theories | `/theories` | the ideas, stated formally, with graded propositions | 8 |
| Essays | `/essays` | the arguments (essays and papers, one kind to a reader) | 29, with the McLuhan series of 7 at `/papers` |
| Research | `/research` | the evidence: reports, briefs written from them, investigations | 101 reports, 28 briefs, 34 investigations |
| Lexicon | `/lexicon` | the words coined here | 13 terms |
| Methods | `/methods` | procedures to run, each from a theory, with a model instruction and a skill | 5 |
| Probes | `/probes` | ideas in progress: scenes, story ideas, characters, poems, concepts, short probes | 72 |

Beside them: Open questions (`/open`, 67), the Library (`/library`, everything), topic hubs (`/topics/<slug>`), Search, About, Follow, and the machine surfaces (`.md` twins, llms.txt, feeds, JSON-LD, share cards).

Every page is server-rendered by `packages/api/src/site/` (Hono, HTML strings, no client framework), styled by one stylesheet (`site/styles.ts`), and readable without JavaScript.

### Page kinds and their parts

- **Index pages** wear `pageHead()`: a numbered label, one title, one intro, a rule.
- **Detail pages** (theory, essay, brief, paper, research document, term, open question, method, probe) share the pill row, `h1.h-display`, dek and byline, then stack some of: At a glance, How it's built, Thesis, In short, the evidence panel, a chart, a loop, the body, Rebuild it, Sources.
- **Figures** are drawn on the server: theory emblems (`site/pages/emblems.ts`), method checklists, loops, bar charts, the evidence panel (`site/pages/figure.ts`), the figure plan (`site/pages/build.ts`).

## 2. What the author has decided (keep these)

Design:
- Clean light by default, dark by choice; cool neutrals, Geist, 14px radii, a dot grid behind figures. Reference: Ghost's site; "a crisp product site", tech-looking and professional, not a journal and not a serif publication.
- Improve what is here; do not start over. Show him a design before building it.
- Figure cards for theories and methods. Every theory has its own emblem (see `emblems.ts` for the rules: an arrow means causes, one thing lit, cobalt = the working path and "What helps", brick = where it fails, dashed = what is missing).
- No amber, anywhere. No black pills. No box-shadows. No capital labels. No numbering on lists that are not sequences. Topic chips carry no colours of their own.
- The grade bar is off the cards (2-of-10 strong read as a weak theory).
- No counts in the masthead ("3 Theories" made the site look thin).

Words:
- Plain words. Never advertise the site's checking, quoting or linking on public pages ("Every quote traceable…" was removed twice).
- No slogan writing, no "X, not Y", no defining by what a thing is not.
- Every piece carries its short version ("shorts for words"): a word or two, a formula, one sentence, thirty seconds aloud.

Working:
- Offer two or three options with one marked recommended, and a "decide for me". He often says decide.
- Ambitious ideas are welcome as the default for product thinking.

## 3. Where it is "here and there": what an audit of every page found

Screenshots of every page kind at 1280 and 390 wide were taken for this file. To make them again: `pnpm tsx scripts/look-site.mts <outDir> <width> "<path>@y:h" …` from `packages/api`.

1. **Four side rails for one job.** Theories and articles show stat boxes (sources, date). Research documents show a Kind / Topic / Published / Length table, then contents, then "Cited by". Terms and open questions show a Kind / Topic / Status table with coloured pills and a "Cite this" box. Hand-built papers show "In this series" plus stat boxes. Probes have no rail. One rail pattern should serve all.
2. **The stack before the body.** An essay can open with four boxes before its first paragraph: At a glance, How it's built, Thesis, and (on papers) In short. Each was added for a good reason; together they read as clutter. The architecture report's **skeleton block** (§(b) of its Synthesis) is the obvious single replacement: kind, question, thesis, load-bearing claims, terms first, formula, map, strongest objection, then Rebuild it at the end.
3. **Old styling left in corners.** About's "What you will find" cards are on the old cream paper colour, with their own pill colours. The open-question page has a pink "The problem" box and coloured pills in its rail. Follow colours its topic chips. Search results use coloured pills for kind and topic, and a pill for the date. The topic page has coloured count pills.
4. **The kind label leaks.** `kindLabel` should show a Paper as Essay and a Concept as Term. Search results still say "Paper" and "Concept", and the topic page's rows say "Paper".
5. **Old wording.** The topic page still says "The record's largest line of work"; About still lists Briefs and Open questions as if they were sections. The word "record" is the old product's.
6. **Indexes differ for no reason.** Essays, Research, Open questions and the Library have the filter panel; Probes has bare chips; Theories and Methods have no filters (fine at 8 and 5); the Lexicon has group chips. Row layouts differ: the Essays two-column, Research with a facts column, Open questions with kind in red.
7. **Topic hubs are hidden.** `/topics/<slug>` pages exist, with an intro, counts and lists, and nothing in the top bar or front page leads to them except chips.
8. **Phones.** The top bar's section strip runs off the right edge (Probes is cut to "P").
9. **Pills by colour, by kind.** Theory is violet, Brief green, Essay rose, Research grey, Method green, Open question red: colour is carrying kind in one place and topic in another.
10. **Two old public sites still mounted.** `src/public/` is residue behind `src/site/` for a few routes; build-order step 9 in `docs/blackbox/README.md` is to delete it.

## 4. Discussed and not yet on the site

From the author's architecture report (`reference/architecture-of-understanding.md`, Synthesis):
- **The Reconstruction Loop**: source → research → claims → skeleton → renderings → reconstruction → new version. Stages 5 and 6 (the reader rebuilds; gaps make the next version) carry most of the learning effect and are the least built. "Rebuild it" at the end of each piece is the first step.
- **The claim as the atom**: one assertion with its warrant, evidence, strength and version, which pieces render. The theories' propositions and the pieces' `build:` moves are already close to this.
- **Three layers plus a workshop** as the structure: Evidence (research, briefs, investigations), Ideas (theories, essays, lexicon), Practice (methods, review, rebuild), Workshop (probes, open questions). The current six sections map onto it almost exactly; the layers could be the grouping in the top bar and footer.
- **Features ranked by evidence**: retrieval prompts and a spaced review queue; Rebuild it with AI feedback that points to gaps without supplying answers; the skeleton block; Lexicon terms shown before the pieces that use them (pre-training); a plain / mechanism / expert depth switch; a guarded tutor that withholds its answer until you try; the load-bearing strip-down for any text a visitor brings; versioned claims with "what changed". Its app framing: features 1, 2 and 7 applied to any document is the sellable product.
- **One report → every form**, with invariants (thesis, claims and their order, strength labels, terms, strongest objection, rebuild prompt) and a table of forms from brief to long video. `packages/shorts` and the figure plan are the start of this.
- **A news-analysis unit** (claims in the story, source check, established / reported / unknown, competing explanations, frame analysis, base rates, update log), published as ClaimReview.

From conversations (the author's memory of the project and this session):
- Nothing is done, only versioned: compress each piece into shorter forms and keep going while it yields new directions. A visible version history and "what changed" per piece.
- Video: every piece into a short (about a minute) and later long form, from one repeatable template that starts with the formula and shows each part; he records the voice. Dark, cinematic, loopable. No social-media script style.
- Translating expert language (neuroscience, medicine) into breakdowns: the lactoferrin brief's glossary and chains are the model.
- Topic subscriptions and a newsletter (Follow exists; email waits on a mailing address).
- "Kernels of exploration": the system suggests, and catches his passing thoughts; capturing them is the bottleneck.
- Probes linked to what they grew into (a probe that became an essay or theory should say so, both ways).
- Labels on the 2024 probes that came from early AI tools, once he names which.
- A self-test tracker for the second reading: the method's log as a small tool.
- The evidence panel on the alcohol and medicine pieces.
- Essays he has asked for: how the brain misjudges everyday economics (up-front cost over larger forgone gain); whether learning one idea can change a person in a flash; why expert language sounds foreign; the unbundled hearth; knowing the gist of what you take.
- The name's link to "panopticon", left unexplored; "inquiry" as the word for one piece of work.
- Ask Howick's group for their data, to test whether treatments nobody can patent sit at lower certainty.

## 5. What must not break

The standing rules in CLAUDE.md, and the tests that pin them: every quotation word for word (`build-content.mjs` fails the build otherwise), no model call at render, no JavaScript needed to read, nothing secret in the repo, the plain-words test, one page system (`tests/structure.test.ts`), emblem words from the theory's own file (`tests/emblems.test.ts`), no box-shadows and no `!important` (`tests/stylesheet-invariants.test.ts`), one inline script. Run before every push, from the repo root: `pnpm -r typecheck`, `pnpm exec biome check .`, `pnpm -r test`. Branch `claude/<name>`, PR, CI, squash-merge; never push to main.

## 6. Where to design

The author's Claude Design project, moved to claude.ai as an artifact titled **CANOPTICON V2** (https://claude.ai/artifact/JmznNCF3g6FLwKUonBDJdh), holds the earlier prototypes, among them the "Improved Theories" page the figure cards came from. Prototype there, show him, then port into `site/`.

## 7. A suggested order

1. **One detail-page system.** One header, one rail, and the skeleton block replacing the four boxes, drawn for an essay, a theory, a research document and a probe side by side. This is where the site feels most "here and there", and it is where readers spend their time.
2. **One index system.** The same filter panel, row and card on every index; topic hubs made reachable.
3. **Sweep the leftovers** in §3 (cream cards, coloured pills, kind labels, old wording, the phone top bar), and delete `src/public/`.
4. **Structure**: the three layers plus a workshop as the grouping of the six sections, with options and one recommended.
5. **The first learning features**: Rebuild it with feedback, Lexicon terms before the piece, the depth switch. Each needs the no-model-at-render rule thought through: stored results, or a model only when the reader asks, with the cost said.
6. **Then the bigger swings**: the strip-down tool for any document, the review queue, video from every piece.
