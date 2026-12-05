# Canopticon

> **If you are an AI reading this to understand the project: this file is the
> source of truth. The primary product is THE PUBLICATION — canopticon.com,
> `packages/api`. You upload research documents and essays; it publishes them
> as citable, machine-readable artifacts. Everything else in this monorepo is
> a separate, compartmentalized system that is maintained but not grown.**
>
> **This changed on 2026-09-14.** This file previously said the primary
> product was CANOPTICON STUDIO, a generative film engine. It isn't, and
> hasn't been used. Studio is parked (see COMPARTMENTALIZED below) and the
> operator is continuing that work separately. Do not design against
> `docs/studio/`, however confident it sounds.

- **The Record** (primary): canopticon.com · **Studio** (parked): studio.canopticon.com
- **Twitter**: @canoptics · **GitHub**: crystalford/canopticon

---

# THE BLACK BOX SITE — the public record since 2026-10-11

> **What to build next: `docs/blackbox/BUILD-PLAN.md`** (2026-11-29). The design pass decided the
> structure (nine types, one entry unit with a cover, one index page, a master Library) and wrote
> it as phases to build in order; `docs/blackbox/prototypes/next-library.html` is the look, and
> every piece's cover is already chosen (`docs/blackbox/COVERS.md`, drawn by `prototypes/units.py`, all shown in `prototypes/covers-all.html`).
> `docs/blackbox/SITEWIDE.md` is the context it was written from.
>
> **The logomark and the units** (2026-11-29): the logomark is "the full stop" — a Geist Black c and a round full stop in one colour on a rounded tile, black and white only, the wordmark unchanged (`BUILD-PLAN.md` section 9, `prototypes/logomark.html`, `prototypes/mark.py`; the live favicon is already it). The cover style (2026-11-29, fourth pass, the author's choice after finding type-as-image goofy and flat grey charts too muted): **a white card on a soft wash**, the method cards' look. The subject is the card's heading; a chain is a list down a rail with the point in a soft band (two items: a pair of cards; three or four short ones: a line of steps); charts (bars, pairs, intervals, curve, strips, tracks, slope, range, steps, handoff, lists, checklist, blocks, waffle, numline) use the same vocabulary: soft grey marks on pale tracks, quiet labels, the point in cobalt. Four washes (`HUES` in `covers.ts`: blue, violet, teal, rose), fixed by a piece's address so a list comes out varied; the mark in the card's corner. A chart shows only figures written in the piece. **Covers are on every list** (same day): theories, methods and probes as entry cards, Library/shelf rows and topic pages with a cover thumbnail, and the short-version panel of every reading page shows the piece's cover (the old emblems are no longer on cards or panels). **Open questions live at `/questions`** (`/open` began with `/op`, which the operator sign-in caught; it 301s). **Term marks** (same day, `site/term-mark.ts`, `tests/term-mark.test.ts`): every coined word in `terms.json` carries a `symbol` (two letters, "Nc"; build-checked: the word's first letter, then a later one, none repeated), drawn like the logomark — Geist Black on an ink tile, a round stop in its family's colour (krasis plum, voice indigo, else steel) — on the front page's Words coined here, the Lexicon's cards and the term's own page. **`docs/blackbox/UNITS.md`** lists every unit a piece can be drawn as and what feeds it. **The per-piece list is done** (same day): `content/covers.json` gives each of the 91 pieces its chart and words, written from `prototypes/covers_list.py` by `covers_write.py`; the build checks every word against the piece. **Phase 1 is built** (2026-11-29): `site/pages/covers.ts` is `units.py` ported as it stands (every unit, the Geist Black widths in `cover-metrics.ts`, `drawCover(spec, uid)` returning the SVG and every string it drew, `coverFor(subject, uid)` choosing a piece's cover: its `covers.json` entry, else one drawn from its type's own fields — a formula, a report's title with its kind and sources, a term's `roots` from `terms.json`, an open question's own words, a scene's first spoken line, a poem's first line; ground by `topicGround` in `theme.ts`). `build-content.mjs` puts `covers.json` in the store and fails the build on an unknown unit, ground or ink, or a cover word or figure not in the piece (`COVER_UNITS` there must match `UNIT_NAMES`); term `roots` must spell the word and their meanings be in its etymology. `site/mark.ts` is the one drawing of the logomark (favicon, the header and footer button `.wm`/`.ft-wm` via `markThemed`, which inverts with dark mode, and every cover's corner). `site/pages/entry.ts` has the entry (`Entry`, `entryCard`, `entryLead`, `entryRow`, `entryGrid`, `entryList`, adapters `entryOfItem/Theory/Method/Probe/Term`) and `allEntries()` in `site/data.ts` is every public piece, methods and probes included; the front page's Newest, Theories and Essays-and-briefs cards are entries (the featured theory keeps its emblem). Sentences are never clamped. Pages load Geist 300..900. `scripts/covers-sheet.mts <outDir>` draws every cover as the site does; `tests/covers.test.ts` pins the rules.
>
> **`docs/blackbox/README.md` is the design spec and its prototypes are the
> tie-breaker.** Everything public is now rendered by `packages/api/src/site/`;
> `src/public/` is the old public site, still mounted behind it for the few
> routes not yet rebuilt (and Admin's workbench), and is residue to delete (build
> order step 9). Where this section and older text below disagree, this
> section wins.

- **Every research report is harvested** (2026-12-03, the author's standing ask: "is there anything here for canopticon? … build something so i don't have to ask every time"). When he hands over a report, for any project (Aldershot and Ancaster included), publish it to the record and then, in the same session and without being asked, harvest it by **`docs/harvest.md`**: read it for the nineteen kinds of yield listed there (essay, brief, theory, coined term, method, proposal, probe, thesis to test, checked piece, join, chart, open question, glossary term, new evidence for a live theory, correction, news hook, Canopticon feature, product problem, experiment), run the open-seam checks with a search before calling anything new, log every candidate there ranked, and give him the top three with a question (top pick recommended, "decide for me"). A restatement of the report is not a candidate.
- **Stale marks** (2026-12-03, the third piece harvested from the Aldershot report; `tests/stale-marks.test.ts`). `content/checked-sources.json` records, for every essay, brief and theory that quotes, links (`](doc:id)`) or rests on (`based_on`) a research document, a short hash of each such document as it stood when the piece was last checked against it. The build never writes it: it lists on its console every piece whose document has changed since ("stale: N piece(s) to re-check"), puts them in the store (`staleMarks()`), and Admin shows a **Re-check** card naming each piece and the documents that changed (`staleCard`). A piece with such sources and no entry fails the build. After checking a piece (a new one, or one a changed report touches), run `node scripts/build-content.mjs --mark-checked=<slug>`; `--mark-checked` alone records every piece as it stands. The idea is the build system's (dependents marked dirty, unchanged inputs skipped).
- **One Library, one template** (2026-12-01, the author's ask for CMS-like consistency; proposal artifact "One Library, one template"; `tests/listing.test.ts`). Where this bullet and older ones below disagree, this wins. **`src/site/types.ts`** is the type table: the seven sections (`SECTION_LIST`: id, name, path, job, follow kind), the types (`TYPE_LIST`: theory, essay, brief, report, investigation, term, standard (glossary), question, method, proposal, probe, and figure/asked, which live inside documents; `inAll`), the collections (`COLLECTION_LIST`: News, Checked, the McLuhan series at `/papers`), `trailTo()` and `followLinks()`. A piece has one type (address and card), one field, any tags, any collections. **Every list page's header label is its path in the Library** (`pageHead({ trail, facts, follow })`: "Library / Collections / News", "Library / Lexicon / Open questions", "Library / Fields / Health"); the 01–07 section numbers are gone; pages outside the Library (Search, About, Follow, Privacy) carry a plain label. **`src/site/catalog.ts`** makes every public piece one `Item` (type, field, tags, collections, form, stage, minutes, entry); methods, proposals, probes and standard terms are in the Library. **`src/site/pages/listing.ts`** is the one engine (`renderListing(preset, query)`): the Library (`LIBRARY` in `library.ts`) has side filters with counts (type by section, Inside the documents, field, collection, form/stage for probes, tag, length), chosen filters as removable chips, sort (Newest, Oldest, A–Z, Shortest read; Marked useful for the author) and a Cards/Rows switch; every other list page is a preset with a bar of filters (`.fbar`: the type control where a page spans types, `<details class="fdd">` menus, the filter box): Essays, Research, Open questions (`library.ts`), Theories, Methods, Proposals, Probes, News, Checked, each field (`/topics/<field>`) and tag (`/tags/<tag>`) page. Each keeps its card (theories' emblems, methods' procedures); Theories keep the grading key, a field its works-cited timeline. Query parameters: `type` (type or section id), `field`, `tag`, `in`, `form`, `stage`, `len`, `sort`, `view`, `q`, `page`; older `kind=`, `topic=`, `sub=` still land. Investigations, key figures and questions-asked stay out of Everything. **The top bar** (nav option A, the author's pick): Theories · Essays · Research · Methods · News, then a **Library** menu (`libraryMenu()` in `layout.ts`, a `<details class="nav-lib">`): every section with its job, the seven fields, the collections, Open questions, All tags, the whole Library, Search, Follow. The Lexicon, Proposals, Probes, Open questions, McLuhan series and Library pages light up Library. The footer's Read column starts with The Library.
- **The front page, brought up to the Library** (2026-12-02, the author's ask after the Library, fields, collections and nav changed; `site/pages/front.ts`, `tests/front-page.test.ts`). It keeps what he approved (the site line, the section tiles, the newest theory as one panel, News, Newest, Words coined here, the dark Follow panel) and adds what the site now has. In order: the masthead with **eight tiles** (the seven sections, then the Library, tinted; class `lad-lib`, since `.lib` is the old list's class); the newest theory; **News** (3 cards); **Newest** (3 cards from the catalog: essays, briefs, methods, proposals); **From a question to a method** (About's one chain, `chainHtml()` in `about.ts`); **Theories** (3); **Methods** (3, skipping one already under Newest); the **Follow** panel, now mid-page so it is not stacked on the footer's email box, with links to follow part of the site (new theories, new methods, news, choose fields, RSS, connect an AI tool); **Essays and briefs** (the author's `FRONT_PICKS`, as rows, with All essays and All briefs); **Checked beside Proposals** (two list panels, `.hp-two`; a proposal with a demo says so); **Browse by field** (the seven fields with their notes from `fields.json`, and a Tags tile; no counts); Words coined here. No piece appears in two rows of cards. On a phone each row of cards scrolls sideways (`.ent-grid.hp-row`, ≤640px: one card and the edge of the next). **The hero features a signup** (same day, the author's ask: bump the section tiles down, feature a signup): `hero()` is the site line with three links (Start with the theories, Browse the Library, About) beside `signup()`, the dark Follow panel as a card (`.fl.hero-f`: the email form and the links to follow only part of the site); there is no second Follow panel mid-page (the footer keeps its box). The eight tiles moved down as **What's here** (`sectionsSection()`, `#k-h`), just above Browse by field. Order now: hero, the newest theory, News, Newest, the chain, Theories, Methods, Essays and briefs, Checked beside Proposals, What's here, Browse by field, Words coined here. **The blurb** (same day): the author found "patterns given names, checked against the record, and turned into methods anyone can run" did not sell it ("it doesn't sound good") and chose **subjects first**: the hero's headline is `SITE_HEAD`, "Independent research on health, the economy, media and how people learn.", with `SITE_SUB` under it, "By Chris Telford. Each piece works one question through the studies and the figures, names the pattern behind it, and leaves a method you can use." About's heading is `SITE_HEAD`. `SITE_LINE` (footer, feeds, llms.txt, share descriptions) is now the two joined, still opening "An independent research publication by Chris Telford". Do not bring the three-part line back.
- **The filter bar's search** (2026-12-03, the author found it stranded on a second row on Research): `.fbar .lib-search` takes what the first row leaves (`flex: 1 1 170px`, no max width, its input `width: 0` so the field's built-in width cannot hold it at ~250px) and the whole row when it wraps; Research's placeholder is "Filter the research".
- **Follow in the top bar, and the not-found page** (2026-12-02, the sixth design fix; `tests/header-follow.test.ts`). The header carries an ink **Follow** button after Search on every page (`.hd-follow`, nav id `follow`; a signed-in operator sees Admin there instead), since the signup is the site's one ask. The not-found page (`renderNotFound` in `site/pages/notice.ts`) is "Page not found": a search box filled with the words from the address, buttons to the Library and five sections, and the three newest pieces as cards; the line about the site being rebuilt is gone.
- **Plain words in place of leftover colours** (2026-12-02, the fifth design fix; `tests/plain-words.test.ts`). Fields carry no colours of their own anywhere now: Follow's field boxes are a bold name with one cobalt tick (`.f-tn`, `box()` takes no colour), its preview and Search's results say kind and field as a line of words (`.f-pk`, `.s-meta`: the first word in cobalt, the rest joined by commas), Search's "Narrow by topic" chips are neutral with the chosen one in ink. The links at the end of a piece (Run it, Based on, Elsewhere in the record, the Markdown copies: `.src-pill`, `.based a`) are underlined links, where they were green pills. Counts and labels that were pills are words (`.series-n`, `.sec-m` on a field's works, `.thread-s`, `.objection-k`); the thread's "Not run yet" had been an amber pill. `statbox` is deleted (nothing used it after the method page was rebuilt).
- **Wide tables and reference lists** (2026-12-02, the fourth design fix; `tests/wide-tables.test.ts`). `md.ts` marks a table of five or more columns `tbl wide` (10 of the 41 tables in pieces); from 1180px, where the side column is always beside the text, it takes the side column's width too (`width: calc(100% + 72px + var(--rail))`, above the sticky contents list). `site.js` gives `.rail-sticky` the class `aside` (faded, not clickable) while a wide table overlaps it; without the script the table simply covers the list as it passes. The numbered list under `## Sources` (or References) in the article dialect is `ol.srcs`, set like a theory's references (14px, quiet), so 53 sources no longer run two screens at body size. The evidence table's outcome and finding are one size up. The audit's claim that tables had "empty space beside them" came from full-page screenshots, where the sticky contents list is drawn once: in a browser the list sits beside every table, which is why only the wide ones break out.
- **Covers follow the theme** (2026-12-02, the third design fix; `site/pages/cover-tokens.ts`, `tests/dark-covers.test.ts`). Covers stayed bright white cards on a dark page. `covers.ts` still draws with fixed colours, so a cover made into a picture keeps its light look; on the site each of those colours is a token (`COVER_TOKENS`: name, the colour drawn, its dark value; written into both theme blocks by `coverTokens`) and `coverRules()` repaints by matching the colour written in the SVG (`.cv-svg [fill="#ffffff"] { fill: var(--cv-card) }`, and the same for stroke and stop-color). The corner mark carries `class="cv-mk"` (`markAt`) and inverts as the header button does. The test fails if a cover draws a colour with no token. `LOOK_DARK=1` makes `scripts/look-site.mts` look in dark mode.
- **Read next** (2026-12-02, the second design fix; `site/pages/read-next.ts`, `tests/read-next.test.ts`). Every reading page (essay, brief, file-shipped paper, theory, method, proposal, probe, research document) ends with three entry cards under its two columns (`.rnext`), where before a piece ended at its citation; the comment that a fallback "would be a choice the author did not make" is superseded by his choice. No model: `readNextItems(route, curated)` scores the catalog. The same theory counts most (a piece's `theory`, a paper's `joins`; after an essay or method its theory leads, after a theory its method), then a link between the two pieces in their text or Sources, a shared collection (News is a date, so it does not count), shared tags, the field; the last card is the newest piece. A probe is offered probes, a research document reports and briefs, everything else theories, essays, briefs, methods and proposals. Hand-picked routes (an article's `readNext`, a McLuhan paper's neighbours in the series) come first. Hand-built papers keep their own Read next; lexicon pages keep their "More terms" lists; a withdrawn article has none.
- **Crawl health** (2026-12-02, `site/crawl.ts`, `tests/crawl-health.test.ts`; from the author's Search Console screenshots: 2,414 indexed, 15,114 not, of which 10,388 "excluded by noindex", 1,923 not found, 583 alternate with canonical, 380 duplicate without canonical, 168 redirects, 75 soft 404, 65 server errors). The indexed count fell from about 9,000 because the graph-era subject pages (one per person, organisation and subject, 13,000 nodes) were retired on 2026-09-24; the sitemap holds about 440 real pages. The noindex bucket was our doing: every retired subject address (`/s/<slug>` and the fourteen arrangement prefixes, unknown `/topics/<slug>`) 301ed to `/search?q=<subject>`, and search results are noindex. Now: **a retired subject address answers 410 Gone** with a page offering the Library and a search (`retiredNotice`, `RETIRED_PREFIXES`); **robots.txt keeps crawlers off `/search?` and every list parameter** (`CRAWL_SKIP` built from `LIST_PARAMS`; the test fails if the Library offers a filter robots.txt does not name, since every combination of filters is another address; `?v=` on the stylesheet and script stays open); **a `.md` twin, a method's SKILL.md and an article's CSV table send `Link: <page>; rel="canonical"`** (`canonicalOf`, a middleware in `site/routes.ts`); a list whose filters match nothing is noindex; a probe with a short dek gets a fuller meta description (`probeDescription`), and the test checks every probe, essay, method and proposal in the sitemap has one of at least 50 characters. **Pages send `cache-control: private, no-cache`** (was `no-store`, which forbids the browser's back-button cache); a signed-in operator's pages stay `private, no-store`. Measured the same day: every sitemap address answers 200 with its own canonical; pages are 7 to 15 kB compressed and render in a few milliseconds; the stylesheet is 28 kB compressed. The 404 and server-error buckets wait on the author's export of example addresses. Still his to do: submit `sitemap.xml` and `news-sitemap.xml` in Search Console.
- **Embeds** (2026-12-02, the first of four link-building pieces the author chose; `site/embed.ts`, `tests/embeds.test.ts`). Under every table and the chart of an essay or brief, beside the CSV download, a folded **Embed this table / chart** gives a snippet: an iframe of the figure, then a credit paragraph in the host page's own HTML with a real link to the piece (CC BY 4.0 asks for the credit anyway). The iframe shows `/embed/articles/<slug>/table-<n>` or `/chart`: the figure alone on the site's stylesheet, always light, with a line saying where it is from; noindex, canonical to the piece, frameable by anyone, not in the sitemap. The embed page cuts its figure from the same HTML the article renders (`articleBodyHtml`, `embedFigure`), so nothing is written twice. Copy uses the existing `data-copy-target`.
- **Send it out** (2026-12-03, the author's "go" on making submissions automatic where a site allows it; `site/share.ts`, `site/share-accounts.ts`, `site/share-data.ts`, `site/pages/share.ts`, `tests/send-it-out.test.ts`). **`/admin/share`** lists each piece dated in the last two weeks (everything `followItems()` carries) with a post written from the piece's own title and one-sentence short version, no model: `shortPost` fits X (a link counts 23) and never cuts a sentence (the summary, else its first sentence, else the title alone); `longPost` is title, sentence, link. The post is editable in its box; `site.js` keeps the count and the links in step. **Posting by API, by button only** (standing rule 4): Bluesky (an app password; the link rides in a card with the site's share picture) and Mastodon (an access token), each connected by pasting its key on the page: tested at once, stored encrypted in `operator_secrets` (`getSecret`/`putSecret`/`dropSecret` in `write/stored-key.ts`, which now holds any named secret), never shown again. Posting was tested against stand-ins for both networks; no live account had been connected when it shipped. **Opened, not automated**: X, LinkedIn, Threads, Reddit, Hacker News and email are links to each site's own submit page with the piece filled in (`intents`), because Reddit and Hacker News refuse automated posts and LinkedIn's API needs an approved app. `share_sends` (migration 0075) records each post made and each piece marked as sent ("Mark as sent", "Mark all N as sent", "Put it back"); Admin shows a card with the count not yet sent (`shareCard`) and a Send it out link in its head line. **On deploy** (`deploy-api.yml`, after IndexNow, never failing it): when a piece changed, the feed hub every feed names (`HUB` in `feeds.ts`, WebSub) is told about `feed.xml`, `feed.json` and each field's feed (nothing had ever pinged it), and the Internet Archive is asked to save each changed piece (up to 12). `.github/workflows/archive-site.yml` (by hand) saves every page in the sitemap, slowly.
- **The GitHub front page and the MCP Registry** (2026-12-02, the third and fourth link-building pieces). `README.md` is a front door for a reader arriving from GitHub: the site line, the sections, a table of every theory with its one sentence and its method (links to canopticon.com), how to use the site (follow, the MCP connector, skills, `.md` copies, CSV and embeds), the CC BY 4.0 line, then where things are and how it runs. When a theory or method is added, add its row. `server.json` at the repository root is the site's listing in the official MCP Registry, name `io.github.crystalford/canopticon`, one `streamable-http` remote at `https://canopticon.com/mcp`; `.github/workflows/publish-mcp.yml` (by hand only) checks the server answers, signs in with GitHub's OIDC token (no secret) and publishes it. The registry refuses a version it already holds, so raise `version` in `server.json` and `serverInfo.version` in `site/mcp.ts` together (`tests/citable.test.ts` checks they match, and the description's 100-character limit).
- **IndexNow is on** (2026-12-02, after the author asked what else gets the site listed). A live probe answered `INDEXNOW_KEY not set`: no ping had ever been sent to Bing, DuckDuckGo, Yandex, Seznam or Naver. The key is public by design (the engines fetch it at `/<key>.txt`), so it is a var in `wrangler.toml`, not a secret. `POST /v1/admin/indexnow` with no `paths` now sends every address in the sitemap (it had been theories, papers and articles) and answers with a count; the deploy's step covers methods, proposals, probes and research documents too, and sends a paper at `/papers/<slug>` (it had sent `/articles/<slug>`). **Sent from the runner, not the Worker** (same day): the shared endpoint answered the Worker 429 on its first pings while the same request from elsewhere was accepted, so the deploy step now posts straight to `api.indexnow.org` from the GitHub runner with the key read from `wrangler.toml` (no Access token needed), and `pingIndexNow` (the Publish button's path) tries `www.bing.com/indexnow` and `yandex.com/indexnow` when the shared endpoint refuses. All 449 live sitemap addresses were sent once by hand and accepted (200). `tests/crawl-health.test.ts` checks the key and its file. (The repository's description and topics on GitHub are the author's to set: this session cannot write repository settings.)
- **Reading pages, one style** (2026-12-02, the first of six site-wide design fixes the author chose after an audit; `tests/reading-pages.test.ts`). Methods, probes, coined terms, open questions and terms we use had kept the older top (coloured pills, a boxed side card of pills, red section numbers, no cover). They now open as essays and theories do: `.rpage` with `rp-head` (`kindLine` in words, title, dek, `byline`), then one panel beside the piece's cover (`briefPanel` in `site/pages/glance.ts`, the short-version panel for pieces whose short version is made of other parts): a method's formula with Use it, Takes and Gives; a coined term's plain handle, definition and how to say it (its mark sits beside the title, `.rp-term`); an open question as it stands; a term we use with its definition and source. A probe has no short version, so its cover heads the side column (`.rail-cover`) above its form and stage. Side columns are `pfacts` and the contents (`argToc`), as on the other reading pages; a term's field and tags come from its Library row. The three hand-built pages (`/concepts/cpai`, `/concepts/the-overhearer`, `/questions/hot-coffee-whey`) keep their bodies; `wordsTop` in `static.ts` swaps their two pills for the kind line. A cover in the short-version panel now sits at the top of its cell with no grey bands.
- **The sections** (2026-11-24, `tests/structure.test.ts`): **six, each with one job** (Methods and Probes added 2026-11-28), in one order everywhere — the top bar, the footer (three columns), the front page, About and llms.txt: **Theories** (`/theories`, the idea) · **Essays** (`/essays`, the argument; 2026-11-29: the author found "Writing" overlapped every section and the essay/paper split unneeded, so essays and papers are **one kind to a reader** — `kindLabel` shows Paper as Essay in the same colours, one shelf with no member chips, papers keep `/papers/<slug>` and their DOIs, `/papers` is "The McLuhan series", and `/writing` 301s to `/essays` keeping topic and sort) · **Research** (`/research`, the evidence: reports, the briefs written from them, and Investigations) · **Lexicon** (`/lexicon`, the words) · **Methods** (`/methods`, the tools) · **Probes** (`/probes`, ideas in progress), with **Open questions** at `/open`. **Methods** (2026-11-28, `content/methods/<slug>.md`, `site/pages/methods.ts`, `tests/methods.test.ts`): a theory's protocol made into something to run — front matter `theory` (must exist), `version`, `use_when`, `input`, `output`, `steps`; body sections What it rests on · Steps · The instruction (one fenced block: the exact text for a model) · Worked example · Where it fails, all build-checked. The page shows the instruction in its own panel (Copy, "Download as a skill") before the worked example; `/methods/<slug>.md` is the twin; `/methods/<slug>/SKILL.md` is a Claude skill (name, description from `use_when`, the instruction, where it fails); JSON-LD HowTo; sitemap, llms.txt and llms-full.txt carry them; the theory's page links "Run it". Results shown on a method page were run by the author and stored — nothing calls a model for a visitor. Methods so far (2026-11-28): find the load-bearing core, build a mechanism chain, check a conclusion before handing it on (the certainty handoff), find the restock gaps in a routine. The section's essay, linked from the index lede: *Research gets used when it becomes a procedure* (`content/articles/research-becomes-a-procedure.md`, topic AI-directed development: the 54.9% of recommended care, the checklist studies, Bachelard and Baird on instruments, and Ontario's compulsory checklist as the limit — steps travel without their reasons, so a method stays beside its theory). The author found five sections confusing ("you click writing and get briefs or essays, then papers is long original work"): a section is a *purpose*, and "paper" and "brief" are labels on a piece, like its length. Papers live at `/papers/<slug>` (`/articles/<paper>` and its `.md`, `/changes`, `/vN` 301 there); `/papers` (`site/pages/papers.ts`) stays as the McLuhan series' page, linked from Writing and the footer, not a section. `/ideas` 301s to the Lexicon; `/briefs` to `/research?kind=Brief`; `/investigations` to `/research?kind=Investigation`. Writing, Research and Open questions are **shelves**: one Library group at its own address (`Shelf` in `site/pages/library.ts`: `group`, optional default `member`, lede), showing member chips (Writing: Essays · Papers; Research: Reports · Briefs · Investigations) instead of tabs; the Library stays as "Everything". **Every article is an Essay or a Brief**: its front matter carries `form: "Essay" | "Brief"` (build-enforced, and its `library.json` row's kind must match) — an essay argues one of the author's ideas (it names a pattern or applies a theory), a brief answers one question from the research documents. The document type is still `Article` and the address `/articles/`; test kinds with `isWriting()` (store; it means "is an article", essays and briefs). A brief's page lights up Research in the top bar, an essay's or paper's Writing. Workspace-published articles are Briefs, uploaded articles Essays. `kindLabel` (theme) is what a reader sees: Concept → **Term**, Open problem → **Open question**; `pill()` applies it. The front page: a masthead naming the four sections in words (**no counts** — the author found "3 Theories" made the site look thin), then Theories, Writing (the series card, then the other papers and hand-picked essays, `FRONT_ESSAYS`), Research (hand-picked briefs, `FRONT_ARTICLES`, beside the six newest reports, then the topics) and the Lexicon (cards drawn from `terms.json`) with the open-questions line. On phones the sections take their own row under the wordmark.
- **Probes** (2026-11-28, the sixth section, `content/probes/<slug>.md`, `site/pages/probes.ts`, `tests/probes.test.ts`): the author's ideas in progress, less formal than the rest — story ideas, scenes, characters, short probes (McLuhan's word for exploratory pieces), poems, lyrics and build notes. Front matter `title`, `dek`, `form` (one of those seven, plus **Concept** since 2026-11-29: an album, product, brand or channel idea), `stage` (Seed · Draft · Finished), `date`, optional `sparked_by` (in words), `source_url`, `theory` (must exist); build-checked. A scene can be written in a ```screenplay block (a Fountain subset: scene headings, action, cues, parentheticals, dialogue, transitions), set as a script page in the mono face (`screenplayHtml`); a poem or lyric in a ```verse block keeps its line breaks and stanzas (`verseHtml`). **The Substack drafts** (2026-11-29): 49 of the author's 2024 drafts — 27 scenes, 4 characters, 4 story ideas, 4 poems, 10 concepts — came over from his Substack export as Seeds, the draft whole under "The seed", converted by script (paragraphs with line breaks became screenplay cues and dialogue; italic asides became parentheticals; image credits dropped); each `sparked_by` says it was a Substack draft. The recurring character the author had named Chris is **Milo** (his ask: readers would take Chris for him); the album credit "Producer: Chris Telford" stays. Two personal-feeling scenes (*20,000 Fuck You's of Nattokinase*, *Rock Me Gently*) were held back until he had read them, then added. Some 2024 drafts read like early AI-tool drafts; he wants them kept as relics of his first uses of AI. Left out on purpose: an earnings report (pay figures), a list of people's names, an ad campaign for a real company and the Substack template. **22 of the 23 published Substack posts** (December 2025: The Amputation, The Escape Hatch Is the Trap, Intuition Is Just Early Data, After Abundance and the rest) are probes too, form Probe, stage Finished, the post whole under "The seed" — **with no link back** (the author may delete the Substack). The fluoride post is held back: he found it one-sided (it was written as a counter-argument), so it becomes a balanced research brief instead. `/probes` lists them, newest first, with form chips once there are two forms; each has a `.md` twin, JSON-LD CreativeWork (genre = form, creativeWorkStatus = stage), and is in the sitemap and llms.txt; not in the Library, which is the record. A probe keeps the author's seed in his own words, under "## The seed", never added to; the exploration he asks for follows it (sourced like an essay) and is shown to him before it goes live — he found a probe that only restated his words "trivializes it". The first: *Fire as a dialogue* (2026-11-28, Draft): how to build a story whose theme runs through every layer (setting, structure, action, a third voice, thought), with the fire and then the screens that replaced it as the worked example, a screenplay sketch, and five steps. Rebuilt 2026-11-29 on the author's research report and the passage he found: McLuhan said "Fire is a kind of dialogue" in conversation, quoted by Jane Howard, "Oracle of the Electric Age", *Life*, 25 February 1966 (opening page; the page number is unconfirmed — Google Books points to 91, the Estate's site to 99). He never developed it in his books; the probe says so, and adds the unbundled hearth (Schivelbusch), Lynn's fire-with-sound experiment, and the hearth circle against the panopticon.
- **One page system** (2026-11-24, `tests/structure.test.ts` "one page system"): two kinds of page and two headers. **Index pages** (Theories, Writing, Papers, Research, Lexicon, Open questions, Library, Search, a topic, About, Follow) wear `pageHead()` (`layout.ts`): a small label naming the section with the front page strip's number and job (`SECTIONS`: "01 · The ideas" … "04 · The words", or "Everything", "Topic", "Search"), one title size (`.ph-t`, `--t-display`), one intro paragraph (`.ph-d`), optional actions (`.ph-a`), a rule; the body uses the full width, with section headings as `.sec-h` (an `h2`, and a count `.sec-m` or link `.sec-a` on the right) and lists in card panels. Theories are cards (`.th-grid`), the Lexicon's entries are term cards in groups, Papers is panels. **Detail pages** (essays, briefs, papers, theories, terms, open questions, research documents) keep kind and topic pills, `h1.h-display` (`.long` past 70 characters: one size down), the dek and a byline; a research document now has the article's header (no breadcrumb; Research or Investigation, its kind, its topic) and its side column puts facts before contents, as the others do. The hand-built term, open-question and About pages carry the same classes (`pill lg`, `h-display`, `idea-def`, `ph`), not their own inline header.
- **The reading page** (2026-11-29, the first build of the sitewide redesign; prototypes are the "Next …" pages in the CANOPTICON V2 design project): an essay's or brief's page opens with a line of facts in words (`.kline`: form, topic, minutes, sources, date, author — no pills), the title and dek, then **the short version as one panel** (`shortVersion` in `site/pages/glance.ts`, `.glance.short`): on the left the piece's own drawing (`site/pages/piece-figures.ts`, `pieceFigure(slug)`; the fluoride brief has the first) or, where it has none, its formula as chips; on the right the few words, the sentence, thirty seconds aloud and the thesis in full, folded. It replaces the At a glance and Thesis boxes; How it's built is a quiet line under it. The panel is one feature of a reading page; the author does not want drawings treated as the site's core output or the front page rewritten around them (he keeps "An independent research publication by Chris Telford" and the six section cards). **The side column carries the argument** (`argToc`, `sectionAnswers` in `article.ts`): each section with its own first sentence when that is short enough to show whole (the essay convention puts the answer first), then the facts (`.pfacts`). Inside `.rpage` the evidence panel is a plain table under one rule. **Theories wear it too** (same day): the emblem with its downloads on a white card in the panel, "What helps" beside the sentence, the claim as the opening paragraph with the grading line under it (the `theory-card` box is gone), and the side column as "The theory, part by part". Section headings inside `.rpage` drop their red numbers; the fluoride drawing was redrawn narrower so its labels read on a phone. **Papers and research documents** (same day): a file-shipped paper has the same top (its kind reads Essay), panel and side column, with the series or joined theories under the argument; a research document's pills became the same line of facts, its side column leads with contents and ends with the facts (`.pfacts`), and Cited by names the kind in words. Hand-built papers, the front page and the indexes follow.
- **The front page and the reading top, second pass** (2026-11-29, `site/pages/front.ts`, `site/pages/head.ts`): the front page is the approved "Next Front" design with the author's six section cards kept at the top (the masthead's second line is gone): the newest theory as one panel (emblem, few words, sentence, What helps), **Newest** (the three newest essays, briefs, papers or methods as cards in miniature: drawing or formula on a wash, kind and topic, few words, title, sentence), the other theories, **Essays and briefs** (the author's picks, `FRONT_PICKS`), **Words coined here** (`NAMED_HERE`, plus Open questions) and one dark Follow panel with a plain email form. The author rejected a "Knowledge into understanding" headline and any drawing-first framing: the drawings are one feature, not the site's core. Reading pages now put the kind and topic above the title (`kindLine`) and a byline under the dek (`byline`: author, date, minutes, sources — the slash-joined line of facts read oddly); How it's built is its own panel with numbered move chips, and the role **So** displays as **Conclusion** (`roleLabel`); the side column puts its facts first and the sticky argument list last (it had slid over the facts); formula arrows travel with the chip they point to.
- **Cards and rows** (2026-11-28, `site/pages/entry.ts`, `tests/cards.test.ts`): the author found the first pass only "marginally better" and chose, from three prototypes, **figure cards**. A theory's card opens with a drawing of the idea on a tinted panel: its loop (`ringFigure`: steps on an ellipse, heads beside their points, the arrow the way out cuts dashed and crossed in brick, the frame widened to hold the longest label, arrowhead ids per card), or its formula where it has no loop; then the name, its `glance_sentence`, **Way out** (`cycle_exit`) and a grade bar (`gradeBar`: one segment per proposition, strong solid, moderate grey, proposed open; the /theories legend uses the same swatches). A method's card draws a track (`trackFigure`: the first and last words of its required `glance_formula`, one mark per step). A term is set like a dictionary entry (`termCard`: the word large, how to say it, the plain handle, the definition, the etymology in italic, else where it was first stated). Rows show the piece's own `glance_sentence`, else the first sentence of its summary (`handleOf`), never one cut off; facts join with commas (`metaLine`), and where a list mixes kinds the kind leads as a coloured word (`kindWord`). **What helps** (2026-11-29): a theory's `cycle_exit` is labelled "What helps" on its card, in its emblem and in its ring — the author found "Way out" (and the ring's "Where it breaks") made no sense, and that only some theories had one; every theory now carries one. No capital labels, no pills where the section names the kind, no numbering on a list that is not a sequence (the McLuhan series keeps its numbers). Topic chips have no colours of their own.
- **Filters and pronunciation** (2026-11-24): a shelf's or the Library's filters sit in one panel (`.filters`) of labelled rows — **Show** (one segmented control: All, then each member; on the Library the group tabs, then "Within" for members), **Topic** (quiet text chips; a sideways strip on phones), and **Kind** (kind of document), folded behind one line (`<details class="fsub">`) and offered only when Reports is chosen, counted over reports alone. Sort sits on the list's header line (`.lib-sort`). **List rows** (2026-11-29, the author found half the width empty): a row is the title and its line on the left and its facts in their own column on the right (`.lib-f`, one to a line: kind, topic, the rest); the Essays shelf runs in two columns (`.lib.two`) with the facts under each piece. Topic chips carry no colours of their own. **Pronunciation shows only for a coined single word** (`sayOf` in the store: heterocrasis yes, "the visual detour" no); the entry keeps its `say`.
- **Plain words: the site does not advertise its plumbing** (2026-11-24, `tests/structure.test.ts` "plain words", and About's stale-phrase list in `tests/public-site.test.ts`). The author has twice found trust-line copy crept back in and called it gobbledygook: "Every figure and quote is copied word for word from a stored document, and links back to it", "A research record you can check: every quote traceable to its source", "Everything here can be checked", "How it is checked". It reads like advertising internal linking. **Do not write sentences about the site's own checking, quoting or linking on public pages** — front page, footer, About, ledes, share cards, meta descriptions. Describe the work instead ("An independent research publication by Chris Telford: theories, the essays and papers that argue them, and the research they stand on"). The checks still run and the receipts still link; they are not a selling point. About's "How it stays honest" and "Reading a research page" sections are gone; `/method` and friends 301 to `/about`. Inside documents and papers, the author's own words about checking stay, and so does llms.txt's one line for machines.
- **The content store.** `packages/api/content/` holds the record as files:
  `research/` (public documents), `research-held/` (private — stored, never
  served), `articles/` (the essay contract: `<q doc section>` = verbatim),
  `papers/`, `pages/` (hand-built pages ported as-is: About, three concepts,
  one open problem), and the derived JSON lists. `scripts/build-content.mjs`
  compiles it into `src/site/content/store.gen.json` (gitignored) and FAILS
  the build if any `<q>` is not a literal substring of its document. Wrangler
  runs it via `[build]`; `typecheck` and `test` run it first. Read the store
  only through `src/site/content/store.ts` — the accessors are where "held"
  and "projects are private" are enforced. `tests/site.test.ts` pins both.
- **Routes.** `src/site/routes.ts` is mounted in front of `src/public/routes.ts`
  and calls `next()` for what it does not own. `/library` is the public
  Library; the operator console is at **`/admin`** (it was `/library`).
  Documents uploaded after the handoff live only in D1 and render through the
  same document page (guarded by `OWN_UPLOADS_SQL`).
- **Design.** `src/site/styles.ts` (served at `/site.css`) and `src/site/layout.ts`.
  **Clean light by default, dark by choice** (2026-11-28: the author found the
  paper palette "scrappy" and asked for sleek and professional): cool neutrals
  on near-white, Geist at 600 for headings, 14px radii, a dot grid behind the
  card figures. Dark follows the device (`prefers-color-scheme`) unless the
  reader picks with the header's half-circle button (`[data-theme-toggle]`,
  shown by `site.js`, kept in `localStorage.theme`, applied before paint by
  the inline script `tests/site.test.ts` allows; since 2026-12-01 the test also allows Google Tag Manager's start-up line, `GTAG_INIT`, beside `gtm.js?id=GTM-MR4VTXPW` — the author's container, added by `googleTag()` in `layout.ts` on public pages only, never on Admin or for a signed-in operator); `:root[data-theme]`
  overrides the device. The dark tokens are written once and used twice; raw
  colours are tokens (`--fig`, `--dot`, `--grade-mid`, washes, `--press`,
  `--on-ink`), and **the refinement pass** (2026-11-29: the author asked to improve what is here, not redesign — pushed toward a crisp product site, with Ghost's site as his reference): index pages (`.ph`, `.mast`) stand on a cool grey `--ground` with white cards, headings at 700 and tighter, the front page's six sections as tiles with a drawing each, the McLuhan series as one gradient panel holding its papers in a white inset (`.ser-list`), Follow along as one dark `--panel`, and figure cards ending in a line of facts (`cardFoot`; a circled arrow was tried and dropped — the author disliked it) — **the grade bar is off the cards** (the author found 2-of-10 strong read as a weak theory; the grades stay on each theory page); **every theory has its own emblem** (2026-11-29, `site/pages/emblems.ts`, `tests/emblems.test.ts`): the author found the generic ring basic and alike, and asked for each idea simplified and drawn deliberately — a symptom curve that falls and returns, sender and receiver with the reasons left behind, answer-first against guess-first, it arrives / becomes ground / removed, a zipper chain with one link broken, paragraphs marked core and pulled into a skeleton, habits standing on a supply that runs out. One vocabulary (chips; `hot` cobalt = the working path, `bad` brick = where it fails, `ghost` dashed = what is missing), drawn on the card and in the theory page's At a glance; every word it shows must be in the theory's own file (the test). A theory without one keeps its ring. **Made to be beautiful and shared** (same day, the author's ask): each emblem has its own colour wash (`h-blue|violet|teal|rose`), a gradient on the working path, filled arrowheads and one soft glow on the point it is about, and draws its **way out** in cobalt (the research rules: an arrow means causes, a line means next; one thing lit, no decoration; same colour, same meaning — so a card's "Way out" label is cobalt too). Its colours are tokens written once in `EMBLEM_TOKENS` (light and dark) and its rules once in `emblemRules()`, resolved to `var(--…)` for the site and to the light values for pictures. **`og/figure.ts`** composes a theory's picture: square 1080 at `/theories/<slug>/figure.png` (and `.svg`), linked under the drawing as "Download the picture", and wide 1200×630 as the theory's share card (`/card/theories/<slug>.png`), both rendered by resvg and kept in R2 (`keptPng` in `site/routes.ts`). `emblems.ts` must not import `layout.ts` (styles.ts imports it; a cycle). **A method's card draws its procedure** (`methodFigure` in `emblems.ts`, replacing the dotted `trackFigure`, which the author disliked): a small checklist panel on its theory's colour — the formula's parts down a line with square markers, what goes in at the top and what comes out lit at the foot. The Theory and Method pills and the index-page number badge are tinted, never black (the author found the black pill looked bad); and in dark the inline-coloured pills and kind words fall back
  to the quiet chip. Cobalt = interaction, brick = the author's marks,
  green = verified. No box-shadows (focus halos are outlines: `--halo`). Reading column 720px,
  rail 280px (`--rail`) on articles and documents alike. The wordmark is unchanged, beside the logomark in one button; Search is a
  field-like control (an icon on phones). Polish pass 2026-11-17: calmer article marks, list rows that
  stack date-first on phones, a one-line phone header, the chat log scrolling inside its pane. **One type scale**
  (2026-11-17): every font-size is a `--t-*` token (eight fixed steps, four fluid headings). **Share
  cards**: every page carries `og:image` (`cardPath` in `layout.ts`); `/card/<page path>.png` draws
  a 1200×630 card from the page's library row (`site/og/card.ts`, pure SVG, text wrapped with
  Geist's real widths from `og/metrics.ts`) and renders it in the Worker (`og/render.ts`:
  resvg-wasm + the vendored Geist, OFL), kept in R2 at `cards/<hash of the SVG>.png` — drawn once,
  redrawn only when what it says changes. Held or private pages resolve to the record's card. `/site.js` is
  enhancement only (`/` focuses search, progress bar, TOC, cite copy,
  passage finding, hovercards); every page is whole without it.
- **Theories** (2026-11-22): `content/theories/<slug>.md`, served at `/theories/<slug>` (`site/pages/theory.ts`, `.md` twin, a `Theory` row in `library.json`, its own Library group). A theory is a named idea stated formally: front matter carries the `claim`, `coined`, `version`/`revised`, `based_on`, `related` and `propositions` (each `statement`, `grade` = Strong | Moderate | Proposed, `basis`); the body, in the article dialect, must have the sections Definition, Mechanism, Evidence, Measures, Protocol, Scope and Counter-evidence. The build fails on a missing section, an ungraded proposition, or any `<q>` that is not word for word in its document. JSON-LD is a ScholarlyArticle about a DefinedTerm. The site now calls itself "An independent research publication by Chris Telford" (footer, front page, About), not a notebook: answer engines repeat a site's self-description. Self-extinguishing maintenance is the first theory. **What makes it more than an essay** (2026-11-22, all build-enforced except the diagram and the check): a numbered `references` list of the primary studies (`text`, `url` where an open copy exists; shown as References, in JSON-LD `citation`, and in the `.md` twin), each proposition naming the ones it rests on (`refs: "1,3"`, shown as `[n]` links with a count); **the grading rubric, enforced**: Strong = measured directly in at least two independent studies (two refs), Moderate = follows from established findings, not tested as stated (one), Proposed = not yet tested — stated on every page under "How propositions are graded"; a required `## Prior work` section (what already has a name, and what this adds); `[n]` in the body links to the reference. Optional: a `cycle` (3–8 steps, "Head|detail") and `cycle_exit`, drawn as a server-side SVG ring after the Mechanism's first paragraph (a list on phones), and a related `/theories/…` link must resolve. The theory also carries a four-question check and two worked examples, one outside the body. Optional `cycle_cut` (1-based) marks the step whose incoming arrow the way out cuts. Every reference was checked against its Crossref / Europe PMC record (2026-11-22) and links to a free full text where one exists, else the DOI. Every reference also says what was read (`read: full | abstract | secondary`, required at build, shown on the page with a count) — never imply a paper was read in full. **DOIs**: a theory or paper may carry `doi` (Zenodo; build checks the form), shown in the byline and as `citation_doi`, JSON-LD `identifier` and `sameAs`; `docs/zenodo.md` is how to deposit, and `scripts/print-site.mts <outDir> <path…>` prints a page to PDF for it. The seven McLuhan-series papers carry the same (2026-11-23): every reference has a DOI or address where one exists and a **Checked** status (Text checked · Opened · Abstract read · Record checked · Secondary · Cited, legend on each page); their public "Before submission" checklists are gone, and what only the author can still decide is in `docs/papers-open.md` (not served). **The term standard and the Lexicon** (2026-11-23): every coined term in `content/terms.json` carries a full entry, required by the build — `definition` (opens "X is …", ≤45 words: the sentence an answer engine lifts), `say`, `etymology`, `coined`, `plain` (a plain-English handle, JSON-LD `alternateName`), `questions` (the everyday searches it answers), `examples`, `differs` (the nearest existing names and how it differs), `related` (must resolve), `family` (`krasis` | `voice`) and `checked`; the concept page (`site/pages/idea.ts`) renders them, with a DefinedTerm `@id` …#term in `…/lexicon#set`. **`/lexicon`** (`site/pages/lexicon.ts`, `/lexicon.md`, in the sitemap, llms.txt, llms-full.txt and the footer) lists every theory and term, grouped (theories · the krasis family · the return of voice · other). One page owns a term: `/concepts/self-extinguishing-maintenance` 301s to its theory. A paper outside the McLuhan series says "Builds on" it, and may name its theory (`theory:`). Two theories: self-extinguishing maintenance, and **cognitive ectothermy** (from the paper *Why Temperature*, `content/papers/why-temperature.md`, McLuhan's hot and cool read as regulation); each links the other. Then **ground blindness** (what is in steady use is seen only when removed) and, 2026-11-24, **the certainty handoff** (`content/theories/the-certainty-handoff.md`, topic AI-directed development, from the essay on unverified hunches, which names it with `theory:`): a conclusion handed on carries the sender's confidence without its grounds, so neither side checks it; it runs both ways with an AI. Its 20 references were checked against Crossref (one against Europe PMC and arXiv), and all but the five marked secondary were read as abstracts — say so, never "read in full". **The paper that joins them**, *False Quiet* (`content/papers/false-quiet.md`, 2026-11-24): the four theories are one mechanism (a check runs on a felt discrepancy; the discrepancy is silenced by the response, not the cause) in four forms, suppressed · adapted · pre-empted · substituted, with one remedy (an independent reading), and McLuhan's 1965 "The Relation of Environment to Anti-Environment" as its prior statement (quoted from page 8 of the typescript the author supplied). A paper names the theories it joins with `joins: "slug, slug"` (build-checked, `joinedTheories` in the store): its page says "Joins" instead of "Builds on" the series, its rail lists the theories, and `/papers` shows it under "Across the theories". Its term, *false quiet*, is in the Lexicon; each theory links back. **The restock gap** (2026-11-26, `content/theories/the-restock-gap.md`, the fifth theory, Habits & maintenance): daily habits are automatic, but the supply tasks that keep them stocked recur too rarely to become habits, are put off, and are reminded only by running out, so a whole chunked routine (and anything tied to it) fails at its least automatic link; the remedy is the two-bin system's early reminder. Reframed the same day after the author found it confusing (it read as being about stocking): it now leads with **habits rest on non-habits** — supplies, money, services, people, kept up by untracked upkeep tasks — with Shapiro's food-stamp cycle and Harkin's monitoring meta-analysis added (12 propositions, 18 references). Not joined to False Quiet (the paper's four forms are unchanged). Its 16 references were checked against Crossref; all were read as abstracts except the two-bin paper (secondary). **How it's built** (2026-11-27, `site/pages/build.ts`, `tests/essay-build.test.ts`): every essay, brief and paper carries its argument as a chain of moves in front matter (papers since the same day: refs are reference numbers, author names found in the reference list, or `series`) (`build:` list of `move: "Role|what it says|refs"`, refs = Sources numbers or `record` for quoted research documents; build-enforced for essays, at least four moves, refs must exist). Shown after the glance as a folded panel whose summary is the whole chain of roles (Puzzle → Reframe → … → So), and in the `.md` twin. A move with no refs whose role needs evidence is marked "reasoned, no source", so the weak links show (roles exempt: opening, question, puzzle, claim, name, objection, limit, so, method, example). The skeleton is meant as the root other forms (shorts, video essays) are built from, and as a way to write: chain first, check every link, then prose. **The figure plan** (2026-11-28, `figurePlan` in `build-content.mjs`, `planFigure` in `site/pages/build.ts`, `tests/figure-plan.test.ts`): a piece may give each move of its skeleton one figure (`figure_plan:` list of `move`, `kind` = chain | compare | steps | loop | quote, `data`, `title`, `hot`, `say`), drawn small under its move in the panel and listed in the `.md` twin; the build fails on a move that does not exist, a second figure for one move, or a cue word, quotation or number not in the piece's text. The same plan drives **`packages/shorts`** (separate, run by hand, never deployed): `plan.mjs` turns it into a spec (title + short version, one shot per move over its `say` line, the formula to close), `player.html` is the v13 dark look drawing each kind from data, `render.mjs` films it. Pilot: the memory essay, nine moves, nine figures — withdrawn 2026-11-28 (below), so no published piece carries a plan now; `tests/figure-plan.test.ts` tests the drawing on its own example. **Withdrawn 2026-11-28:** the essays *Make and do* and *How one word can bring back an idea* (the memory essay) were taken off the site for a rewrite from scratch, without the make-and-do handle. The author found the handle not exactly right once checked against Aristotle (*Nicomachean Ethics* VI.4–5: making and acting are different, neither includes the other, and the end of action is *good* action; "do" is looser than praxis, and "make do" joins what Aristotle keeps apart), and the memory essay had put a practice in his voice he never stated ("make, do and end" — "end" was the drafter's). Their text is kept, unserved, in `docs/withdrawn/`. **Check a definition, quotation or personal claim against its source before writing on it, and never write the author's own practice in his voice unless he said it.** **The mechanism chain** (2026-11-27, `content/theories/the-mechanism-chain.md`, the sixth theory, topic McLuhan & media theory, from the author's own thesis): using a thing teaches its function and procedure, which feels like knowing its mechanism (the illusion of explanatory depth, spared for procedures because they are ordered steps); hold a mechanism the same way, as a chain of part-and-action cue words in causal order (zipper: hook · hollow · push · settle · pry), rebuild it from the words, and the first link that will not come back is where understanding stops. 11 propositions (2 proposed: the chain format and the break point), 19 references, worked examples zipper, toilet, bicycle. Prior work says plainly that the diagnosis is Rozenblit and Keil's. **The load-bearing core** (2026-11-27, `content/theories/the-load-bearing-core.md`, the seventh theory, topic McLuhan & media theory): every paragraph does one main job — core (a claim, or evidence/reasoning it cannot stand without), limit, elaboration, aside, restatement, frame — and the core plus limits, read in order, is the argument and the skeleton other forms are rebuilt from; the deletion test is applied to the argument, so needed evidence is core (where RST makes it a satellite). 12 propositions (5 strong, 2 proposed), 17 references (RST and nuclearity, macrorules, the levels effect, summaries vs full texts, seductive details, signalling, skimming, argument mapping), all read as abstracts or secondary. Worked examples: the narcocrasis paper (load share 42%; its section-drawn skeleton missed six load-bearing paragraphs) and the essay *Why you can't see your own addiction*, the same idea at 818 words (88%) — the memory essay (74%) was the second example until it was withdrawn. **The second reading** (2026-11-29, `content/theories/the-second-reading.md`, the eighth theory, topic Health & self-care, from the author's probe *Intuition is just early data* and the supplements essay's test of one): a first reading of whether something works on you is real early data with four errors it cannot see (expectation, recovery that would have happened anyway, other changes, effects that cannot be felt); a second reading through a channel an error cannot reach removes it, in levels — a measure, an off period, a blind. 10 propositions (2 strong: felt and measured improvement part, Wechsler 2011 and Hróbjartsson 2010; symptoms blamed on statins appear on placebo, Wood 2020 and Herrett 2021), 12 references, none read in full. Its emblem: the four errors in brick, the three levels in cobalt reaching the ones they remove. **At a glance** (2026-11-25, `glance()` in `site/pages/theory.ts`, `tests/theory.test.ts`): every theory opens, above the claim card, with its short version from front matter: `glance_words` (the answer to "what's that?"), `glance_formula` (lines joined by ` || `, arrows drawn), `glance_sentence`, and `glance_aloud` (about thirty seconds to read out, folded). The `.md` twin leads with it too. The author asked for this "shorts for words" layer on every piece. **Since 2026-11-26 every essay and paper carries it too** (build-enforced: all four `glance_*` fields; `site/pages/glance.ts` is the one renderer, `glanceMarkdown` the twin's; on the hand-built papers `withGlance` in `site/routes.ts` puts it before the first section, the "In short"; `tests/glance.test.ts`). Since the same day every brief file does too (workspace-published briefs in D1 are not checked). The method for writing one (five formula forms, the other ways to shorten) lives in the author's short-versions doc, not on the site. **Figures** (2026-11-26, `site/pages/figure.ts`, `tests/figures.test.ts`): an essay, brief or paper may carry a loop (`cycle` / `cycle_exit` / `cycle_cut`, the theories' ring) and one bar chart (`chart: - bar: "Label|value"`, `chart_title`, `chart_unit`, `chart_prefix`, `chart_note`, `chart_source`), each placed after the first paragraph of the section its `cycle_after` / `chart_after` names (`placeAfter`; hand-built papers too). The chart is HTML and CSS, no script. **The build fails if a chart value is not written in the piece's own text** (`figures()` in `build-content.mjs`), so a figure can only draw what the piece already says and sources. First set: charts on the medicine essay, the herpes and Hamilton briefs; loops on four essays.
- **What it is good for** (2026-11-29, `evidence:` in an article's front matter, `evidenceHtml` in `site/pages/figure.ts`, `tests/evidence-grid.test.ts`): the author asked for an Examine-style breakdown of what a substance is good for and the limits of the research. One row per outcome tested (`outcome`, `finding`, `studies`, `refs`), rated twice — `verdict` (helps · might · none · harm · unknown, shown grouped in that order) and `certainty` (GRADE's high · moderate · low · very low, as four dots) — plus `limits` from a fixed list (few, small, one group, unblinded, disagree, maker-funded, different form, marker only, no placebo, lab only, stopped early, and since the fluoride brief observational — shown as "Not randomised" — and bias), which the panel counts over the rows as "What holds the evidence back". Placed by `evidence_after` like a chart, titled by `evidence_title`; the `.md` twin carries it as a table. Build-checked: enums, every number in a finding or study count written in the piece's text, refs in its Sources (or `record` with `based_on`). First: the lactoferrin brief, resting on the author's report in the record.
- **The hands report and brief** (2026-11-30): the author asked for a research report and an essay on fingers that are stiff every morning after heavy manual work, with the weight on supplements and an Examine-style comparison. The report is `content/research/morning-finger-stiffness-in-heavy-manual-work.md` (66 sources, written from PubMed in a Claude conversation; eight sources opened in full text, the rest abstracts) and the brief is `content/articles/stiff-fingers-in-the-morning-after-heavy-manual-work.md` (*…the supplements, compared*; Brief, Health & self-care, 53 sources, `based_on` the report, `theory: the-second-reading`, a twenty-row evidence table and a bar chart of pain relief beyond placebo on a 100-point scale). Its findings: boswellia extract (17 points, Cochrane, from small maker-funded trials) and curcumin (11.55) lead; the two supplements tested in hands, chondroitin and turmeric with boswellia, give about 8.5, under the 15 points trials treat as noticeable; collagen is the one tested in healthy people sore from use; fish oil shortens morning stiffness in inflammatory arthritis; magnesium, vitamin D, vitamin K and krill oil show nothing; no trial enrolled manual workers, and the cause (tendon, joint, inflammation, blood sugar or iron) decides which result applies. Both pieces are written about manual workers in general and never mention the author's own hands. The timing of gelatin before work, the week-off observation and the reading of the 30-minute boundary are the pieces' own reasoning and are labelled so. Amounts are reported as the trials used them, with a line saying they are not recommendations, and both pieces say to be examined.
- **Scouting, and the lithium brief** (2026-11-29): the author asked that new work scout for hard, open problems (learning, health, recent inventions) instead of extending pieces already on the site; candidates must be still open, movable by reading and reasoning, and matter to what someone does. The first: *Lithium and Alzheimer's: three doses, three kinds of evidence* (`content/articles/lithium-and-alzheimers-three-doses.md`, Brief, Health & self-care, 26 sources, an evidence table by dose). Its finding is a dose ladder: the 2025 *Nature* mouse result used a trace dose (water at 30 µg/L, blood lithium kept in its natural 0–2 µEq/L), the human trials a drug dose about a hundred times higher in carbonate (the 2026 pilot: mean 195 mg, 0.17 mEq/L, inconclusive), and the 5 mg supplement capsule sits between with no finished trial; three orotate trials were registered in 2026 (none recruiting), and whether orotate differs from carbonate once swallowed is disputed. The blood-level estimates are the brief's own arithmetic from the pilot trial (about 4.6 µEq/L per mg a day) and are labelled so. The *Nature* study, the pilot trial and the registry entries were read in full, the rest as abstracts; Health Canada's status for lithium orotate was checked only as far as its 2016 advisory. It describes evidence and gives no dosing advice. **Second pass, the same day** (the author asked whether it was novel; the dose gap itself is the paper's own point): three arguments of the brief's own were added and are labelled as its arithmetic or reading. (1) Mass balance: the paper's human blood lithium (1.53–10.41 µg/L) times kidney clearance (10–40 mL/min) puts ordinary intake at about 0.02–0.6 mg a day, so a 5 mg capsule gives an estimated 15–100 times the natural blood level and about twenty times the authors' own 8 µg/L benchmark (from the published peer-review file). (2) The carbonate trials raised brain lithium to about 250 times natural and more than twenty times the 3.7 µM at which fibril binding is half-filled, so capture by plaques cannot explain their modest results. (3) Lower conductivity in organic salts is what fully separated ions predict (Kohlrausch: lithium acetate 79.5 against lithium chloride 115.0), so it is no evidence that orotate holds its lithium; the review file shows no referee raising it. Also added: carbonate at a microdose worked in a 2015 mouse study, the salts were absorbed alike in rats (1976), the Scottish water studies, and four studies that would settle the open questions. 35 sources.
- **The amyloid brief** (2026-11-30, the author's ask, written from PubMed abstracts): *Amyloid plaque and supplements: has anything been shown to clear it?* (`content/articles/amyloid-plaque-and-supplements.md`, Brief, 27 sources, a fifteen-row evidence table). Antibody drugs clear plaque and slow decline by about 27% (lecanemab) and 29% (donanemab) — the brief's arithmetic from the trials' scores — while gantenerumab cleared less and slowed nothing, so full clearing buys a modest gain; no supplement is shown to clear plaque (genistein in 24 people and an absorbable curcumin in 40, with a tracer that also marks tangles, are the only scan signals); fish oil, ginkgo and standard curcumin did nothing; vitamin E and B vitamins slowed decline or shrinkage with no plaque measured. It says it is not medical advice.
- **The missing baseline** (2026-11-30, `content/theories/the-missing-baseline.md`, the ninth theory, Health & self-care, from the author's own idea: "if you aren't at baseline, then taking one thing isn't going to help, you have to get to a nutritional baseline", widened in the same message to exercise, learning and conversation): an input changes an outcome only with **headroom** (the person is short of it), **a partner** (what it works with is present) and **a load** (something calls on it); trials of one input in people as they are dilute or lose the effect; fill the baseline, then add the one thing and measure. 10 propositions (4 strong: headroom — VITACOG by homocysteine, vitamin D in the deficient, protein's ceiling at 1.62 g/kg; partner — B vitamins only with high omega-3, magnesium and vitamin D, iron and vitamin C; single supplements fail for cognition; combined programmes give small gains), 19 references, all abstracts but the lithium pilot. Prior work says plainly that the law of the minimum (Sprengel 1828, Liebig) and Heaney's nutrient-trial guidelines came first. No emblem; its cover is a checklist of the three conditions. The essay *One supplement on a missing baseline* (`content/articles/one-supplement-on-a-missing-baseline.md`, Essay, 18 sources) names it with `theory:`. Protein and stimulants, which he raised, are not covered because no trial was found.
- **Borrowed evidence** (2026-11-30, `content/theories/borrowed-evidence.md`, the tenth theory, Health & self-care, from a pattern across the hands, lithium and amyloid briefs): a supplement claim is usually true of something next to what the buyer takes, borrowed on **the animal**, **the amount**, **the product** or **the people**; the count of borrows, none to four, is its **evidence distance**. The marker-to-outcome step is left to the cleared target, the next theory. 10 propositions (2 strong: animal results often fail in people, Perel 2007 and Contopoulos-Ioannidis 2003; trial samples unlike users, Van Spall 2007 and Kennedy-Martin 2015), 15 references, all abstracts but the two lithium papers. Prior work names GRADE's indirectness, external validity, transportability and historical borrowing in trial statistics. Newmaster 2013 (herbal DNA barcoding) was retracted and is not cited; Hackam 2006 has no abstract and is not cited. The job-site worked example is labelled an illustration.
- **The cleared target** (2026-11-30, `content/theories/the-cleared-target.md`, the eleventh theory, Health & self-care, from the amyloid brief and the surrogate-endpoint literature): a treatment can clear what it was aimed at (a marker, a level, a scan) while the outcome barely moves or worsens, in three forms — **only a sign** (homocysteine and B vitamins for the heart, beta carotene), **only a share** (amyloid), **a side road** (CAST's heart-rhythm drugs, torcetrapib). 9 propositions (3 strong), 16 references, all abstracts but Strathern (secondary). Prior work names surrogate endpoints and Goodhart's law. Its first worked example turns the check on this site's own missing baseline: VITACOG's brain shrinkage is itself a marker. Written after the author asked that work run on without pauses between pieces.
- **The longevity brief** (2026-11-30, the author's ask): *Longevity supplements on the ladder* (`content/articles/longevity-supplements-on-the-ladder.md`, Brief, Health & self-care, `theory: the-cleared-target`, 18 sources, all abstracts, a thirteen-row evidence table). Evidence climbs five rungs — cells or short-lived animals, mouse lifespan across laboratories (the NIA Interventions Testing Program), a marker in people, function in people, disease or death in people — and no longevity supplement has reached the top. In the program, resveratrol, curcumin, green tea extract, fish oil, fisetin, alpha-ketoglutarate and metformin alone did not extend lifespan; rapamycin, acarbose, glycine and Protandim (males) did. Human results are mostly markers (NR and NMN, omega-3 and calorie restriction on DNA clocks); spermidine did nothing for memory; metformin's survival studies conflict. Cover: a checklist of the rungs, three ticked. Not medical advice.
- **Why so few trials: the report and the unowned question** (2026-11-30, the author's ask: why, with so much money in health and wellness, so few studies exist for many supplements). The report `content/research/why-so-few-supplement-trials.md` (21 sources, abstracts, agency pages, a STAT essay by a trial investigator; Budish, Roin and Williams searched in its introduction; Arrow 1962 cited, not read) finds two causes: large trials run where a law requires them (Kefauver-Harris 1962 for drugs; DSHEA 1994 asks no approval of supplements) and where the payer can keep the return (a pivotal trial's median $19.0 million, Moore 2018; nature not patent eligible, *Myriad* 2013; prevention trials outlast patents, Budish 2015). Public funders ran the large supplement trials (VITAL, SELECT) and found no effect; the EU required evidence without ownership and about one claim in five passed (EFSA 2011). The essay *The unowned question* (`content/articles/the-unowned-question.md`, Essay, 12 sources, two `<q>` from the report) names the pattern: a question with no owner — a patent, a public mandate or a brand — gets small trials or none; for a seller of a common ingredient a positive trial is shared and a negative one is its own (the essay's reading). The term is not yet in `terms.json`.
- **The shilajit report** (2026-11-30, the author's ask): `content/research/shilajit-and-fulvic-acid.md` (24 sources, abstracts; the strength trial's full text searched for product and funding). About ten human trials, most of one standardised extract (PrimaVie, Natreon; ≥50% fulvic acid), 35–63 people, 8–48 weeks: testosterone up in men 45–55, bone density preserved in 60 women with osteopenia, pro-c1α1 up, strength kept in the stronger half (maker-funded); the largest, 160 Iranian tibia-fracture patients, healed in 129 days against 153. Fulvic acid alone is tested in people only as a patented sugar-derived form (safety, eczema). Cautions: metals above limits in some samples; fulvic acid in water is one of four factors linked to Kashin-Beck disease and weakened mouse bone collagen. Not medical advice.
- **The open seam** (2026-11-30, `content/theories/the-open-seam.md`, the twelfth theory, topic AI-directed development, the author's ask for a theory of finding worthwhile research topics, then a method): a question is worth working when it has a **stake**, is **open** (checked by search), sits on a **seam** (two bodies of knowledge each hold part of the answer, unjoined) and is **movable** with the means at hand — the seam test. Language models propose seams cheaply (Si 2024: rated more novel) but their ideas lose that lead when executed (Si 2025); with an automatic checker, model search beat the best known (FunSearch). Seams collect around unowned questions. Prior work: problem finding, Swanson's undiscovered public knowledge, structural holes, atypical combinations, Davis's "That's interesting". 12 propositions (2 strong; the twelfth, added the same day: a question listed as open is often already answered, so the label is a claim to check — Feng 2026's Erdős count and the priorities brief), 15 references, all abstracts or secondary. Worked examples: the lithium brief (all four), the patient priorities brief (the openness check became the finding), the turned-down media carry-over count ("a bit boring"), the unowned question. Its Scope says where models give most leverage: large separated literatures, public data, formal domains with checkers. Its method, **Find an open seam** (`content/methods/find-an-open-seam.md`), runs it: a stake, candidate seams from a model, an openness search recorded, the cheapest joining step, a score from 0 to 4; the instruction forbids calling a seam open without a search; worked example the lithium brief set out after the fact.
- **Terms we use** (2026-11-30, the author's ask: wiki-style pages for standard terms like *surrogate endpoint* that pieces rely on): `content/glossary.json` (id, term, aliases, a definition opening with the term, `source` {name, https url} — the body that owns the term — `use`, how the site uses it, and `builds`, theories here built on it); the build finds every public piece whose prose (before its Sources/References) uses the term or an alias and fails a term used in fewer than two (`appears`). Each has a page at `/glossary/<id>` (`site/pages/glossary.ts`: definition with its source, How this site uses it, Built on here, Where it appears; JSON-LD DefinedTerm in its own set `…/lexicon#used`, "Terms used at Canopticon", apart from the coined lexicon), a section at the foot of `/lexicon` (`#used`; `/glossary` 301s there), the sitemap and `lexicon.md`/llms.txt. The first mention in an essay, brief, paper, theory or research document links to the page with the definition as its title (`withGlossary`/`glossaryLinks` in `site/links.ts`, kind `term`); links never go inside an SVG, table or figure (`SKIP`). No hover cards (the author dropped them). First thirteen: surrogate endpoint, biomarker, placebo, double-blind, open-label, randomised controlled trial, systematic review, meta-analysis, confidence interval, regression to the mean, indirectness, illusion of explanatory depth, n-of-1 trial (FDA, Cochrane EPOC and CEBM glossaries, and the papers that named them). `tests/glossary.test.ts`.
- **The wrong clock** (2026-11-30, `content/theories/the-wrong-clock.md`, the thirteenth theory, Habits & maintenance, the first question chosen by running *Find an open seam* live: six candidates scored, this the only 4 of 4): a licence for a practical skill runs on the **calendar clock** (time since the test) while the skill decays on the **use clock** (time since last use); they agree for daily users and diverge for the **occasional user**, certified and out of practice. Half the accuracy gained in training is lost after about 6.5 months of non-use (Tatel & Ackerman 2025, 457 reports); life-support skills decay within 6–12 months against two-year certificates (Yang 2012); boosters slow it (Sutton 2011). Pilots (3 takeoffs and landings in 90 days) and Ontario nurses (practice within 3 years) are keyed to use; US forklift evaluation (every 3 years, no non-use trigger) and the Ontario driver's licence (no test until 80) to the calendar. Remedy: a check after months of non-use, set near the half-loss time. 10 propositions (2 strong), 9 references, all abstracts or the rule pages. The forklift example is labelled an illustration.
- **The gig minimum wage brief** (2026-11-30, a runner-up from the live run of *Find an open seam*): *Ontario's minimum wage for gig drivers, measured against what ride-hail drivers earn* (`content/articles/ontario-gig-minimum-wage-against-driver-earnings.md`, Brief, Canadian economy & policy, 5 sources, a bar chart). Ontario's Digital Platform Workers' Rights Act (1 July 2025) guarantees the general minimum wage ($17.60 from October 2025) per work assignment, acceptance to completion, gross, tips excluded, no expense rule. The City of Toronto study (Young, Farber and Rahman 2024, 84 million trips, read in part) puts the median driver's gross per engaged hour at $33.18 (early 2024), net $15.35 per engaged hour and $5.97 per hour logged in, costs $0.56/km, engaged share 65.5%. The floor is about 53% of the median gross on its own clock (the brief's arithmetic) and leaves out waiting and vehicle costs; BC pays $20.88 per engaged hour plus $0.45/km ride-hail. CCPA (Slee and Wieditz 2023) had predicted it would not raise full-time pay. Written about drivers in general; not legal advice.
- **The sleep apnea brief** (2026-11-30, the other runner-up from the live run): *Sleep apnea and gig drivers: what trucking learned, and what no one has measured* (`content/articles/sleep-apnea-and-gig-drivers.md`, Brief, Health & self-care, `theory: borrowed-evidence`, 6 sources, a five-row evidence table). Untreated sleep apnea raises crash risk (ratio likely 1.21–4.89, Tregear 2009); treatment lowers it (0.278 before vs after, Tregear 2010); in a trucking company's mandatory program untreated drivers had five times the preventable crash rate, adherent ones matched controls (Burks 2016); in a US survey of 276 rideshare drivers a third reported a work crash and frequent tired driving tripled the odds (Shannon 2024). No study of sleep apnea in gig drivers was found; Ontario's mandatory-reporting list (O. Reg. 340/94 s. 14.1(3)) does not name sleep apnea. Not medical advice.
- **Scouting outward, and the priorities brief** (2026-11-30): the author pointed out that the live run of *Find an open seam* drew its stakes from his own life and the site's threads; scouting must start from what is new in the world. Two outward rounds (fresh studies, the WEF 2026 emerging-technology list, replications, new datasets, recent inventions, maths and code) found most fresh topics joined within weeks, and one pattern: listed-open questions are often answered (Google DeepMind: 8 of 13 "open" Erdős problems already solved in the literature, Feng 2026). The piece: *The questions patients asked a decade ago: which have answers now?* (`content/articles/patient-research-priorities-a-decade-on.md`, Brief, Health & self-care, `theory: the-open-seam`, 27 sources, a table and a bar chart). James Lind Alliance top-ten lists had never been checked for answers (Crocker 2023 recommended labelling them; 17% of 525 priorities led to funded research). Sixteen concrete questions from seven lists (vitiligo 2010, stroke 2012, acne 2014, hidradenitis 2014, mesothelioma 2015, anaesthesia 2015, ADHD 2016): 8 answered, 5 partly, 3 open (the brief's reading); the answered ones mostly had a public funder (NIHR, PCORI, CRUK) or a company product behind them; the open ones are diet, light devices and generic ketamine; two ADHD questions had been answered by meta-analyses (2013, 2015) before or around the list. Not medical advice. **The running list** is `docs/scouting.md` (not served; the author's ask: keep collecting candidates rather than dropping them, work the recommended ones from the top): the thread "listed as open, already answered" with the next lists to check (AHRQ Future Research Needs first), the candidates found so far, and what is done. "Already joined" means a review or explainer connected the pieces within weeks; such topics stay on the list, ranked lower.
- **The Task Force's open screening questions** (2026-11-30, the second check in the "listed as open, already answered" thread, `docs/scouting.md`): *Not enough evidence: the oldest open screening questions, checked against the trials since* (`content/articles/screening-questions-the-task-force-left-open.md`, Brief, Health & self-care, `theory: the-open-seam`, 27 sources, a table and a bar chart). The NIH Office of Disease Prevention lists 57 US Preventive Services Task Force I statements with no status; the National Academies (2022) counted 53 of 86 topics with one. Every I statement last reviewed 2011–2018, 14 in all, taken by date: 1 answered (vitamin D for fractures: VITAL 2022, NIH-funded; the Task Force's draft D of 17 December 2024 still "in progress"; the NIH list of May 2025 still showed it open), 5 partly (thyroid via TRUST and Feller 2018; nontraditional risk factors and ABI via DANCAVAS; autism via a cluster trial of referrals; adolescent alcohol via one trial in 10- to 13-year-olds), 8 open (bladder, oral cancer, celiac, vision under 3, scoliosis, skin self-examination counselling, ECG, iron in infants). The AHRQ Future Research Needs reports were tried first and dropped: their priorities are research areas, not checkable questions, and the reports on NCBI Bookshelf were blocked to the session. Not medical advice.
- **NICE's research recommendations** (2026-11-30, the third check in the thread): *The research NICE asked for in 2014: what the trials since have answered* (`content/articles/nice-research-recommendations-a-decade-on.md`, Brief, Health & self-care, `theory: the-open-seam`, 20 sources, a table and a bar chart). NICE keeps research recommendations in a database funders monitor, with no answered status (CG188/5 "Last reviewed: 27/11/2014"). All 18 from four 2014 guidelines (acute heart failure CG187, pressure ulcers CG179, drug allergy CG183, gallstones CG188), chosen for concrete comparisons: 2 answered (thiazide, CLOROTIC 2023; low-dose dopamine, ROSE December 2013, before the guideline), 6 partly (ultrafiltration, balloon pump, mattresses PRESSURE 2, children's oral challenge, cholecystectomy timing, C-GALL 2024), 10 open (mostly record-keeping, information, nursing and surgical routine). Not medical advice.
- **Cochrane's insufficient evidence** (2026-11-30, the fourth check in the thread): *Insufficient evidence in 2013: what the trials since have shown* (`content/articles/cochrane-insufficient-evidence-a-decade-on.md`, Brief, Health & self-care, `theory: the-open-seam`, 24 sources, a table and a bar chart). Drawn by rule: PubMed, Cochrane reviews dated 2013 with "insufficient evidence" and randomised trials in the abstract (120); 50 with a linked update and 2 withdrawn set aside; every fourth of the other 68 by PMID (17), none with a later version in Crossref; 4 set aside whose conclusions did not call the main question insufficient; 13 left. 3 answered (acupuncture no better than sham, Ee 2016; oral magnesium no help in withdrawal, Airagnes 2023; surgical staging in cervical cancer, Uterus-11 2020), 5 partly, 5 open; all 13 still carry the 2013 conclusion; Ménière's surgery re-reviewed under a new number in 2023 (same result). Prior work: Shojania 2007 (median 5.5 years to an update signal). Not medical advice.
- **The four checks joined** (2026-11-30, the author's "whatever you recommend"): *Which open medical questions get answered? Sixty-one, checked a decade on* (`content/articles/which-open-questions-get-answered.md`, Essay, Health & self-care, `theory: the-open-seam`, 9 sources, two tables and a bar chart). Patients 8/16, screening 1/14, NICE 2/18, Cochrane 3/13: 14 answered, 21 partly, 26 open. Sorted by the essay (its own sorting): questions about a drug or supplement 10 of 20 answered (50%), all others (screening, tests, devices, operations, practice, records) 4 of 41 (about 10%). Three answered before or around listing; no list-keeper records an answered status. Links the unowned question. Depends on the Cochrane brief (#383) being live. Not medical advice.
- **Scouting across every field, and the AI forecasts** (2026-11-30): the author found the scouting "narrow" (four medical list checks in a row) and asked for every field, medicine last; he also corrected that a new study written up by others still has angles (what it measured against the headline, its numbers against other data). He does not want more on gig work (the two live gig briefs stay). `docs/research-angles.md` (not served) records the five moves that found angles. First piece of the wider sweep: *What AI researchers predicted in 2016, checked ten years on* (`content/articles/ai-forecasts-2016-checked-2026.md`, Brief, AI-directed development, `theory: the-open-seam`, 15 sources, two tables and a bar chart). Grace et al.'s 32 narrow tasks; AI Impacts' March 2023 scoring found 10 achieved; by November 2026, 14 achieved (Agent57's 2020 result counted as achieved, the 2023 scoring had not; essays 2023; translation vs a bilingual amateur 2024; Putnam December 2025 against a median of about 2051), 6 partly, 12 not. Grouped by the brief: text, code and maths 9 of 13 (69%), seeing/hearing/sound 3 of 9, games 2 of 7, physical 0 of 3; seven tasks overdue against the median year, four of them games. Company reports are named as such; occupations and human-level AI not checked.
- **Proposals, the seventh section** (2026-11-30, the author's ask: "a pitch", an idea explored, argued and given a demo; chosen over folding them into Essays or Probes): `content/proposals/<slug>.md` (`title`, `dek`, `topic`, `date`, optional `revised`, `glance_words`, `glance_sentence`, optional `demo` — a sentence saying what the demo lets a reader do; body in the article dialect with a numbered `## Sources` list every `[n]` must fall inside, and a section heading naming the objections; all build-checked), `site/pages/proposals.ts` (index, reading page with the short version, a "Try it" panel and the argument in the rail, `.md` twin, JSON-LD CreativeWork genre Proposal), `tests/proposals.test.ts`. Order everywhere: Theories · Essays · Research · Lexicon · Methods · **Proposals** ("06 · Ideas argued") · Probes (now "07"); the front strip runs four across on a wide screen. Not in the Library (like probes); in `allEntries`, the sitemap, llms.txt (its own list) and llms-full.txt. The first: *Choose where your tax goes: a proposal for Canada* (Canadian economy & policy, 7 sources): everyone pays as now; the fixed core (debt interest, transfers, promised benefits, $309.7bn, 56.6% of 2024–25 spending) stays outside choice; each area of direct program spending keeps an 80% floor and the other 20% (about $47.5bn) follows taxpayers' splits across ten areas; no choice means Parliament's budget (unlike Italy's 8‰, where non-choosers follow choosers); opt-in top-up plans with enrolment rules (the self-employed EI experience: 13,137 joined, benefits $14.0m against premiums $2.7m). Prior work named plainly: Buchanan 1963, tax choice bills, the US $3 checkbox, Japan's hometown tax, percentage philanthropy in Central Europe; the new part is splitting what a national government spends on its own programs. **The demo** (`site/pages/tax-demo.ts`, `/proposals/choose-where-your-tax-goes/demo`): the *Directed share worksheet*, labelled "A concept, not a government form", no government branding; a plain GET form (tax amount, ten weights 0–10) whose arithmetic the server does from the query, so it works with no script; `site.js` only fetches the same page as a slider moves and swaps in `[data-demo-out]`. It shows the fixed core, the floor, the directed share, the split by area, a million people choosing the same, and the national pool — naming the largest areas only where they stand above the rest (`nationally`: a tie is not a ranking). Opt-in plans are left out until priced.
- **News and politics: the budget brief** (2026-11-30, the author's ask to publish news, politics and economics; no new section — a current story is a Brief, checked with the angle moves in `docs/research-angles.md`): *Budget 2026's numbers side by side: what each figure in the coverage counts* (`content/articles/budget-2026-numbers-side-by-side.md`, Brief, Canadian economy & policy, 9 sources, two tables and a bar chart). The first angle tried (does the operating budget balance once tax breaks are not counted as capital?) was already answered by the Parliamentary Budget Officer and became one section; the grocery benefit was already analysed too. What the brief adds is the reconciliation: new measures $142.1bn + $9.4bn since spring = $151.5bn (Scotiabank $151.2bn, the minister $146bn, unexplained); the 2026-27 deficit $62.3bn against the spring's $65.3bn and $43.8bn before new measures (both the minister's "Deficits are lower" and the critics' "windfall spent" hold); $158.3bn of new room, 96% absorbed; operating balance +$11.2bn in 2027-28 on the government's definition, -$15.5bn on national accounts; the PBO release gives both $324.8bn and $331.6bn for three budgets ($6.8bn unexplained); debt charges $60.2bn against $57.4bn of health transfers (a transfer, not health spending). The budget document itself could not be opened (publications.gc.ca served an archive notice); its figures come from the PBO's tables. Each side's case is given in its own words (Champagne, his spokesperson, Scotiabank; the PBO, Chong, Poilievre; Lewis). No verdict on the policy.
- **The Stellantis brief** (2026-11-30, the second news piece; deepened the same day with a Research-mode pass the author asked for): *What does Stellantis owe for Brampton? Ottawa's $831 million leans on a battery plant sold for $100* (`content/articles/what-stellantis-owes-for-brampton.md`, Brief, Canadian economy & policy, 21 sources, a bar chart and a table). Five figures: $24m (Stellantis's offer, Brampton's share), $222.4m (federal payments to March 2025 under the $529m agreement, frozen since), "hundreds of millions" (Joly), $831m (a senior federal source) and about $873m (Ford). The brief's findings, labelled as its arithmetic or reading: every published federal payment to Stellantis and NextStar together is $753.8m ($222.4m + $490.8m + $40.6m), still $77.2m short, so the $831m can only be approached by counting NextStar money — which ISED told MPs in December 2025 was not in the dispute, and whose 49% Stellantis stake went to LG Energy Solution on 6 February 2026 for $100 (LG's Korean FSS filing, via ESG Today); the bridge is the July 2023 amendment's "consideration" recital (from CBC's contract report, paraphrased). ISED's November 2025 committee briefing lists what was released and what redacted: released s. 6.3.1(a) jobs, 6.3.4 closures, 6.3.10, s. 14 default and Schedule 5; redacted "section 14.3 of Amendment 1" (specific remedies) and s. 4.1 (split by plant) — the two passages that would settle the amount; MPs saw them unredacted. ISED's enforcement order (notice of breach, then declaration of default, then recovery) makes the $831m a projection. On unviability: ISED's own ~12.5% effective tariff supports Stellantis; Stellantis's 9 November 2026 SEC 6-K exhibit presents the sale as reaching ~80% North American capacity utilisation (FaSTLAne 2030) and does not mention tariffs. The NextStar SIF clause (repay "all or part", interest from the date of demand) is the only published template. Idle cost $135m a year ≈ $1.2bn to end-2035. Deadline 12 December 2026; sale expected mid-December; Filosa speaks to investors 3 December. The Research-mode report behind it is published whole as `content/research/stellantis-brampton-contract-and-clawback.md` (77 sources, its own caveats; the brief names it in `based_on`). Not legal advice. **Follow up when the deadline passes.**
- **The auto-subsidy clawback brief** (2026-11-30, the third news piece, the author's pick from four): *When an auto deal breaks, what does Canada get back? It depends on when it paid* (`content/articles/auto-subsidies-what-canada-gets-back.md`, Brief, Canadian economy & policy, 14 sources, a five-deal table). Finding: in the deals that broke down, what Ottawa stood to lose was set by when it paid. Northvolt (up to $1.34bn plus production incentives up to $4.6bn): no federal money disbursed (ISED QP note, 2024). Ford Oakville EV (2020, $295m): grants record 815949 "Agreement terminated. No funds disbursed", amended 27 March 2026; replaced by $464.5m for Super Duty trucks (record 515512, to 2038, ~1,800 jobs against the original 5,400). Stellantis: $222.4m reimbursed against costs before production, now in default. GM ($259m, record 816085, "partially repayable", 2020–2024): amount paid not published. NextStar: running. No court recovery of a paid auto subsidy found; the 2009 old-Chrysler loan was written off (federal 2018, over $2.5bn with interest; Ontario $445m, "no legal recourse"). Quebec lost its $270m Northvolt equity and recovered almost $200m of a secured $240m land loan. Joly: "if there was no production, obviously there was no funding" — true of production incentives, not of Stellantis's retooling money. Cover: pairs, "paid before the plan changed". Its companion essay is *Pay on proof: what protects public money when a subsidy deal breaks* (`content/articles/pay-on-proof.md`, Essay, 5 sources): the payment schedule and security decide what can be lost, and the clawback clause comes last; evidence the brief, Good Jobs First 2012 (124 of 238 US state programs with recapture, 84 of 178 penalties discretionary, 21 publish enforcement figures; Evergreen Solar $3m of $21m), Foxconn in Wisconsin (nearly $3bn promised, paid only on jobs and investment, about $37.4m awarded by end-2021; LAB report 22-2), and Bartik 2018 (incentives tip 2–25% of decisions). Handle: "pay on proof".
- **News page** (2026-11-30, the author's choice: "News page now, top bar later"): `/news` (`site/pages/news.ts`, `newsArticles()` in the store, `tests/news.test.ts`) lists every live essay or brief with `news: true` in its front matter (build-checked true/false), newest first, as entry cards; linked from the footer's Browse column and a front-page News section (three newest, placed after the featured theory; Newest skips them); in the sitemap. **In the top bar since 2026-11-30** (after Probes), once there were eight news pieces. A news piece stays an essay or a brief at its own address. First four: the budget brief, the Stellantis brief, the clawback brief and *Pay on proof*.
- **The homelessness brief** (2026-11-30, the fifth news piece): *Ending homelessness in ten years: months before the budget, Ottawa's target for chronic homelessness was no further rise* (`content/articles/ending-homelessness-against-the-last-target.md`, Brief, Canadian economy & policy, `news: true`, 15 sources, two tables and a bar chart). Budget 2026: "nearly $30 billion" over ten years ($11.2bn over four from 2027-28), mostly capital (Build Canada Homes $10bn for about 25,000 supportive and transitional homes; operations left to provinces, agreements before the spring update), no definition of ending homelessness or milestone in the sources found. The 2017 target: chronic homelessness -50% by 2027-28 (interim -31% by March 2024). HICC's indicator 1.2.1 (shelter users in chronic homelessness, from a 2016 baseline): +7% 2021-22, +17%, +22%, +34% 2024-25; the 2025-26 and 2026-27 Departmental Plans set the target at the latest result, "reflecting no change". Brief's arithmetic: implied baseline ~26,900, half ~13,450, a 63% fall needed from 2024's 36,058. PBO 2024 priced the target at $3.5bn a year more in operating funding (144,413 supportive units, ~$24,000 a unit); Reaching Home (sunset March 2028) is renewed at ~$700m a year with veterans, against $727.9m spent in 2024-25. The 2025 enumeration fell 2.6% from 2023-24 (stated). The budget document itself was not opened.
- **The temporary residents brief** (2026-11-30, a news piece, the author's pick: immigration "has been in the news cycle"): *Temporary residents under 5% by the end of 2027: after September's revision, the count has to fall three times as fast as in its record year* (`content/articles/temporary-residents-five-per-cent-target.md`, Brief, Canadian economy & policy, `news: true`, 9 sources, a bar chart). StatCan's 23 September 2026 revision raised the NPR count by 240,087 for 1 April 2026 (more permit extensions, CBSA exit and maintained-status adjustments) and lowered the peak (7.2%, 2,984,285, 1 Oct 2024; coverage also gives 7.6% and 7.4%). Revised 1 July 2026: 2,779,774, 6.7%, after a record annual fall of 154,614; asylum claimants 530,090 (~19%). Brief's arithmetic: 5% of 41.8 million ≈ 2,090,000, so about 690,000 fewer in 18 months, ~460,000 a year, three times the record; the PBO's February "just under 5%" (5.3% without transitions) started from the old series (~2.8M at 1 Oct 2025), about where the revised count stood in July 2026. Transitions announced with the 2027-2029 plan (up to 200,000, plus ~140,000 in a program's final year, as CP reported) could cover up to ~340,000; departures are assumed, not measured (Mahboubi). Next estimate (1 October 2026) due in December. Sides: Champagne, Carney ("controlled increase"), Rempel Garner, Mahboubi.
- **Headcount growth** (2026-11-30, `content/theories/headcount-growth.md`, the fourteenth theory, Canadian economy & policy, from the author's own thesis that immigration is "fuel for the fire of accelerated expansion" and an integral economic driver): an economy that counts growth in totals (GDP, jobs, starts, tax base) can grow by adding people; the total rises while output per person stalls, plentiful labour holds back pay and machines (Lewis 2011; Hornbeck & Naidu 2014; Clemens, Lewis & Postel 2018, where farms mechanised and local wages did not rise), capital per worker thins (StatCan 2024: investment per worker −15% 2006–2021; Robson & Bafale 2023: −~25% from the 2014 peak, 58 cents per US dollar), and sectors built on a rising population depend on it, so a slowdown reads as recession (Carney, June 2026: lower immigration "one of several factors"). Remedy: count per person, set intake against measured capacity. Revised the same day from the author's Research-mode report (economics only; its tests of claims from an X post were set aside at his ask): Canadian wage evidence (Chen & Fang 2025, IZA DP 18240: the 2014 TFWP tightening raised domestic wages 3.7–4.5% in exposed occupations, effect 2017–2019) and the dependence step measured (Ontario colleges after the 2024 study-permit cap: −48% international enrolment, 600+ programmes cut, 8,000+ job losses, from the OPSEU–College Employer Council contract via Business Standard; GTHA new condo sales 1,599 in 2025, −95% since 2021, Urbanation via CP24). Prior work quotes Doyle et al. on business-lobby pressure. No Canadian causal study of the machines link was found; the theory says so. 13 propositions (6 strong), 21 references. Prior work says plainly that Doyle, Skuterud & Worswick (CJE 2025) already argued for a GDP-per-person aim and a levels rule, and that Young 1995 and the "per capita recession" came first; what it adds is the loop. Cover: flow, add people → the total rises → per person stalls. The author's other immigration threads (the right numbers, the country mix, low-wage sectors and local jobs) are to become an essay and proposals built on it.
- **The capacity rule, the second proposal** (2026-11-30, from the author's immigration threads and the *Headcount growth* theory): *Set immigration by capacity: a published rule tying intake to the homes being built* (`content/proposals/set-intake-by-capacity.md`, Canadian economy & policy, 18 sources). The cap on population growth from immigration (permanent plus net temporary) = (homes completed − homes held back for the shortage) × people per home − natural increase; cut by vacancy ÷ 3 when rental vacancy is below 3%; low-wage temporary permits pause in any region with unemployment ≥ 6%, every sector (extending ESDC's September 2024 rule, which exempts primary agriculture, construction, food manufacturing, hospitals and care). Defaults: 276,000 completions (2024, PBO), 65,000 held back (PBO's yearly gap), 2.46 per home (2018 Canadian Housing Survey: 36,444,100 people / 14,790,400 households), natural increase ~0 (−781 in Q4 2025), vacancy 3.1% (2025; 2.2% in 2024) → about 519,000 a year, 1.2% of 41,798,407; at 2.2% vacancy about 381,000; at 256,000 completions about 470,000. Against 189,425 growth in the year to July 2026 and 1.27 million in 2023. Prior work named: Poilievre's January 2024 pledge and Freeland's 2025 platform (no formula), Fraser's reply, Doyle, Skuterud & Worswick's earnings rule (who; this sets how many). The demo, the *Intake capacity worksheet* (`site/pages/capacity-demo.ts`, `/proposals/set-intake-by-capacity/demo`), is a plain GET form on the tax demo's `td-*` classes and `data-live` script, with three preset links; labelled "A concept, not government policy". Next in the series: a per-country share cap and an employer fee on low-wage foreign workers.
- **The country ceiling, the third proposal** (2026-11-30, from the author's question why so many immigrants come from one country): *A ceiling on any one country's share: a proposal for Canada's economic immigration* (`content/proposals/a-ceiling-on-any-one-countrys-share.md`, Canadian economy & policy, 13 sources). No country of citizenship takes more than 15% of a year's economic invitations (Express Entry and PNPs), phased 25% → 20% → 15%; released places go to the next-ranked candidates with no queue or priority dates; unused places go back by rank; permit holders at announcement counted outside; the same ceiling on new study permits; family, refugee and humanitarian classes left out. Figures (IRCC 2026 and 2025 annual reports, Express Entry 2024 report): India 68,085 of 225,680 economic admissions in 2025 (30.2%; next Cameroon 9.4%; top ten 72.3%), 43,004 of 98,903 Express Entry invitations in 2024 (43.5%); 69% of invitations to candidates in Canada (CIC News); study permits to Indians fell 86% in late 2023 after the dispute (Reuters). A 15% ceiling releases 34,233 places on 2025's figures (11,665 at 25%, 22,949 at 20%); on 2024's invitations it holds India and Cameroon. Prior work named: the US's equal 20,000 cap of 1965 and today's 7% (CRS R47164; the Indian EB-2 date was 15 July 2012 in November 2024), the US diversity lottery, Quebec's 25%-per-draw cap on its Regular Skilled Worker Program (9 Oct 2024, paused 31 Oct), CIMM Report 4 recommendation 3 (caps by overstay and asylum rates), Canada's francophone target. Objections stated plainly, first that it brings nationality back into selection (1962, 1967, IRPA s. 3(3)(d)) and binds in practice on India. The demo, the *Country share worksheet* (`site/pages/share-demo.ts`, `/proposals/a-ceiling-on-any-one-countrys-share/demo`): two published years, a ceiling 5–50%, holds any country over it and spreads released places in proportion (labelled an assumption); "A concept, not government policy". Next: the employer fee on low-wage foreign workers.
- **The employer levy, the fourth proposal** (2026-11-30, from the author's point that greenhouse and mushroom jobs should be good local jobs): *A levy on low-wage foreign hiring: a monthly charge that rises with dependence, paid into local hiring* (`content/proposals/a-levy-on-low-wage-foreign-hiring.md`, Canadian economy & policy, 15 sources). A monthly levy on each low-wage temporary foreign worker, as a share of wages, never recovered from the worker: 10% for foreign workers up to 10% of a workplace's staff, 20% from 10% to 30%, 30% above; covers every low-wage stream including SAWP and the agricultural stream (fee- and cap-exempt today); the money goes to a regional fund for first-year wage supplements for local hires, transport to rural worksites and labour-saving equipment; phased over three years; pairs with the capacity rule's 6% gate (pause there, price elsewhere). Figures: 74,789 TFWs of 280,991 agricultural employees in 2024 (26.6%, arithmetic; StatCan), greenhouse/nursery/floriculture 32,271; Ontario greenhouse wage $17.95 from 1 Oct 2026 (ESDC), median $20.50 (Job Bank); low-wage applications −70% since the 2024 rules. Evidence both ways: Chen & Fang 2025 (+3.7–4.5% wages) and Clemens, Lewis & Postel 2018 (bracero exclusion: no wage effect detected, mechanisation and crop shifts), so the fund pays for both the local hire and the machine. Worked example: a greenhouse of 100 with 80 foreign workers pays a blended 25%, $4.49 an hour, about $497,000 over 8 months; a local hire could earn $22.44 for the same cost. Prior work: Singapore's tiered foreign worker levy, the UK Immigration Skills Charge (£1,320), Canada's LMIA fee ($275 in 2013, $1,000 in 2014, agriculture exempt), the Conservatives' September 2025 plan to scrap the TFWP. The demo, the *Low-wage levy worksheet* (`site/pages/levy-demo.ts`, `/proposals/a-levy-on-low-wage-foreign-hiring/demo`): workplace, wage, hours, months, the three rates and the region's unemployment. Next: the essay that joins the series.
- **The series essay** (2026-11-30, the author's ask for the "what about it" that joins the immigration series): *Four immigration questions: how many, from where, into which jobs, and how fast* (`content/articles/four-immigration-questions.md`, Essay, Canadian economy & policy, `theory: headcount-growth`, 10 sources, six of them the series' own pieces). The debate argues one number; it holds four questions, each settled by a published measure: homes for how many (the capacity rule, ~519,000 a year now against 189,425 growth and 2023's 1.27 million), a country ceiling for from where (India 30.2%; the 2023 dispute cut Indian study permits 86% in a quarter), a levy for which jobs (Chen & Fang and the bracero study both ways), phase-ins for how fast (the 5% temporary-resident goal needs three times the record fall). Each replaces a target with a rule anyone can check; on today's figures the answers fit neither camp. Links the cosign problem. Cover: checklist of the four questions. **The immigration series**: the temporary residents brief, Headcount growth, the three proposals (capacity, country ceiling, levy) and this essay; the social topics from the author's X post wait until he returns to them.
- **The Bank of Canada brief** (2026-11-30, a news piece, the author's pick of "a fresh news story" after the immigration series): *Is the Bank of Canada's 2.5% rate tight or loose? It depends on which inflation counts, and the new mandate changed that* (`content/articles/bank-of-canada-mandate-and-the-december-decision.md`, Brief, Canadian economy & policy, `news: true`, 14 sources, a bar chart and two tables). Before the 9 December decision: the neutral range 2.25–3.25% (unchanged, April 2026 MPR); October 2026 total CPI 3.1% (gasoline +30.9%), CPI-trim 1.8%, CPI-median 2.0%, CPI-common 2.5%, ex-energy 2.0%; real rate at 2.5% about −0.6% on headline and +0.5% to +0.7% on core, against a real neutral of about 0.25–1.25% (the brief's arithmetic). Macklem (24 Nov): the 2% target "applies to total CPI", the Bank relies on CPI-trim and CPIX. The finding: CP reported "maximum sustainable employment" as "absent from the 2026 renewal"; the 5 November joint statement keeps the phrase once ("It supports maximum sustainable employment and economic growth") but drops the 2021 commitment to "actively seek" it with the range's flexibility, and drops climate. Sides: Rosenberg ("stimulative territory", via the Financial Post), Holt (hike), ATB (pause, then January). CPIX's October value was not found. No view on the decision. **Follow up after 9 December.**
- **The LNG brief, and News in the top bar** (2026-11-30, the eighth news piece, the author's "go ahead" on LNG): *West Coast LNG's $19 billion a year: two-thirds of the capacity is already decided, and the model assumes the workers will be there* (`content/articles/west-coast-lng-nineteen-billion.md`, Brief, Canadian economy & policy, `news: true`, 7 sources, a bar chart and a table). On ATB Economics and Studio.Energy's *The GDP Payoff of West Coast LNG Expansion* (30 Nov 2026): 14 → 50 Mtpa by 2035, real GDP +$19.0bn a year on average (peak $25.4bn 2033, $8.0bn in 2026), jobs 66,500 average, ~102,000 peak (2028), 35,200 by 2035, royalties and taxes $4.2bn by 2035, against a baseline of LNG Canada's first phase alone. The findings (the brief's arithmetic and reading): 33.1 of the 50 Mtpa are operating or committed (Phase 1 14, Phase 2 14 approved Sept 2026, Cedar 3, Woodfibre 2.1), 45.1 with Ksi Lisims (12); only Ksi Lisims, Tilbury Phase 2 (2.5) and Summit Lake (2.7) are undecided, so much of the gain is decisions already made; "102,000 jobs" headlines use the peak year; the model assumes "labour, engineering services and construction inputs" stay available "without extreme cost inflation", the constraint the Financial Post called the biggest obstacle (BC expects ~170,000 openings in trades over ten years). Not investment advice. **News is now in the top bar** (`layout.ts`, after Probes, `nav: "news"`); `tests/news.test.ts` pins it there once eight news pieces exist.
- **Reach outweighs the message** (2026-11-30, the author's pick "another field" after the Canadian-economy news run): *Reach outweighs the message: Canada's three years without news on Facebook, read against a new study of persuasion* (`content/articles/reach-outweighs-the-message.md`, Essay, Attention & feeds, `news: true`, 5 sources). The seam: Tappin, *Exposure matters more than persuasiveness for digital mass persuasion* (Nature Human Behaviour, 26 Nov 2026; read through the author's December 2025 essay: exposure varies ~10–100× across content, persuasiveness ~2–10× in megastudies such as Hewitt's 617 ads) joined with Canada's Meta news block (MEO 2024: −85% engagement on Facebook and Instagram, −43% across social media, ~11 million fewer daily views, no substitution, 212 of 713 local outlets inactive, 22% aware; MEO June 2026: 41% of Facebook and 26% of Instagram users aware, influencers 89% of X engagement during major events, unattributed claims 76% vs 31%) and the resumed Ottawa–Meta talks (NetNewsLedger, 4 Nov 2026; Google $100m a year, $102.5m in year two). The essay's reading: the Act's debate counted payments (production, the factor that varies least) while the block removed reach (the factor that varies most). Limits stated: persuasion is not information, engagement is not exposure. Cover: pairs, how many see it against how much it moves them.
- **Absorbed support, and the temporary-support brief** (2026-11-30, the author's ask: "the subsidized economy", how much is kept afloat by government; he chose testing the "temporary" label): *Temporary support, checked: fifteen Canadian measures announced with an end date, and which of them ended* (`content/articles/temporary-support-checked.md`, Brief, Canadian economy & policy, `theory: absorbed-support`, 26 sources, a fifteen-row table and a bar chart). Ended on schedule 3 (Home Renovation Tax Credit 2009, digital news subscription credit, GST/HST break); ended early 3 (Greener Homes, closed Feb 2024 against a March 2027 end; iZEV, stopped Jan 2025; Air Canada's credit lines, left Nov 2021 with $3.975bn undrawn, shares sold Dec 2024 at a $126m profit with warrants); extended then ended 3 (Infrastructure Stimulus Fund, once; the wage subsidy, 12 weeks → Oct 2021, successors to May 2022; CEBA forgiveness, to 18 Jan 2024); extended or made permanent 6 (Local Journalism Initiative, "sunsetting in March 2024" → 2027 → ongoing in Budget 2026; journalism credit 35% for four years → through 2028; 2% alcohol excise cap, one year → +2 → +2; Ontario gas tax cut, extended four times → permanent; Accelerated Investment Incentive reinstated in Budget 2025; Canada Post's repayable "bridge", a second in Feb 2026). Chosen and sorted by the brief, not a random sample. Prior work: CRS on US tax extenders (PATH Act: all 52), state sunset reviews (Cato, *Regulation* Fall 2026), Fagan & Bilgel 2015 (a sunset raises passage ~60%), CCPA 2025 ("most sunsetting programs tend to be renewed"). The theory **Absorbed support** (`content/theories/absorbed-support.md`, the fifteenth theory, Canadian economy & policy): temporary support ends by completion (a one-off purchase or project), exhaustion (a capped fund) or decision (a date); support that pays a **standing cost** (payroll, a tax rate, an operating loss, a weekly price) is budgeted in, so it can end only by decision, and the decision usually extends it. 10 propositions (1 strong: temporary measures are usually continued, CRS and the sunset study), 7 references; prior work names policy feedback (Pierson 1993) and the soft budget constraint (Kornai 1986). Its worked examples read the journalism credit's 35% rate, now through 2028, as the extended kind (no prediction framing: the author does not want it in his pieces). Cover: flow, a standing cost → budgets it in → extended; the brief's, bars of the four outcomes.
- **The subsidy ledger** (2026-11-30, the author's pick after the temporary-support brief: "map who runs on public money"): *Who runs on public money: Canada's business support by sector, and which of it pays a standing cost* (`content/articles/who-runs-on-public-money.md`, Brief, Canadian economy & policy, `theory: absorbed-support`, 15 sources, an eight-row sector table and a bar chart). Total: federal and provincial subsidies and capital transfers $87.7bn in 2024 (2025 $; federal $44.7bn, provinces $43.0bn; 2015 $25.1bn), Fraser (Whalen & Palacios 2026) from StatCan 36-10-0450; excludes tax credits, loans, guarantees, equity; the 2024 federal jump from $16.0bn not explained. Sectors: news (CBC ~$1.4bn + $150m, journalism credit $70m, LJI $19.6m/yr), film and TV credits $360m + $390m, farm BRM ($441m + $279m + >$1.3bn FPT; supply management 28% of those receipts, OECD), SR&ED ~$4.1bn, clean ITCs ~$3.5bn (2025, tax expenditures report), oil and gas (IISD: 75% of $31.9bn federal energy support 2024–25, Trans Mountain refinancing $19.75bn), Canada Post loans, VIA $385m. The brief's reading: established sectors' support pays standing costs with no end date; the battery deals' $32.8bn of $37.7bn (87%, PBO 2023) is paid per battery to 2032–33, a standing payment with an end date, the combination all six times extended in the temporary-support check. Same PR: the theory's prediction wording removed.
- **The 2024 subsidy jump** (2026-12-01, the author's pick from the ledger's loose end): *The 2024 jump in federal business subsidies was mostly a settlement for First Nations children* (`content/articles/the-2024-subsidy-jump.md`, Brief, Canadian economy & policy, `theory: absorbed-support`, 9 sources, a year table and a quarterly bar chart). Statistics Canada's tables downloaded as CSV (36-10-0450-01 annual, 36-10-0477-01 quarterly; the shell can reach statcan.gc.ca's WDS): Fraser's "corporate subsidies" = subsidies + capital transfers to business; federal $15.5bn (2023) → $43.3bn (2024) → $11.7bn (2025), current dollars; federal capital transfers to business $31.0bn in Q1 2024 vs $1.0/1.1/1.5bn in Q2–Q4. StatCan (NBSFF Q1 2024) tied Q1 to the $23.3bn FNCFS settlement payment (Feb 2024; trust, CIBC Trust Corporation, received $23,343,940,000) and CEBA forgiveness ("over $5 billion"). The placement in the business line is the brief's reading (other capital-transfer lines total $12.3bn in 2024). Q1 at the other quarters' average → federal ~$13.5bn in 2024, below 2023; the Fraser 2024 total about two-thirds without it; provinces' capital transfers to business $11.0bn → $20.2bn in 2025, unexplained. The ledger brief's dek, thesis and first section were corrected to say so and link it.
- **GDP per person, four years on** (2026-12-01, a news piece, the author's "fresh news story"): *Four years of growth, all from more people: Canada's GDP per person is still below its 2022 peak* (`content/articles/four-years-of-growth-from-more-people.md`, Brief, Canadian economy & policy, `news: true`, `theory: headcount-growth`, 8 sources, a year table and a two-bar chart). On the Q3 2026 release (30 Nov: +0.5% q/q, 2.2% annualized, per capita +0.4% after +1.0%) and StatCan's own per-capita table 36-10-0706-01 (downloaded as CSV): real GDP per person $60,951 (2017 $) in Q3 2026 against the Q3 2022 peak $61,020 (−0.1%, $69) and the Q4 2023 low $59,605; real GDP +7.2% (36-10-0104) and population +7.3% (17-10-0009, 1 July 2022 38,945,628 → 1 July 2026 41,798,407) over the four years; 2023 and 2024 population faster than GDP; in the year to Q3 2026 GDP +1.6%, per person +1.2%. RBC (hike expected 9 Dec) and The Hub (RBC: the revision cut Q2 y/y per-person growth 1.7% → 0.7%) cited. Annual figures are averages of quarters; the population column is derived.
- **Five of the author's Research-mode reports** (2026-12-01, published whole in `content/research/`): *Teaching When Information Is Everywhere* (`teaching-when-information-is-everywhere`, McLuhan & media theory, 63 sources: McLuhan tied discovery to the environment's information level, never the learner's; the expertise reversal meta-analysis and the first LLM studies supply the learner half; its addition is a **verification floor**, whether the learner can check what comes back — handle "Probe + check"; the learner-level condition is named as the author's own addition); *Chios Mastic (Mastiha)* (`chios-mastic-critical-review`, 85 sources: one unreplicated dyspepsia RCT, 77% vs 40%; H. pylori as a sole agent 0/8 and 31–38%); *Fulvic Acid and Shilajit: A Literature Review* (`fulvic-acid-and-shilajit-literature-review`, 102 sources; it overlaps the earlier `shilajit-and-fulvic-acid` and both stay, made differently); and two consumer reports, *The Best, Healthiest "All-in-One" Protein Powder* (`all-in-one-protein-powder-ranking-canada`, 95 sources) and *Protein + Omega-3 + Micronutrients in One Daily Smoothie* (`protein-omega-3-smoothie-products-vs-diy-stack`, 68 sources). The two consumer reports were written for the author; before publishing, every reference to him, his town, his work and his vehicle was taken out, "Decide for me" became "Simplest", and each opens with a line saying it was written for a reader doing heavy physical work in Canada, with prices and tests as of November 2026, not medical advice. Long bare addresses in a document's Sources now wrap on phones (`.dbody li, .dbody p`).
- **Two more of the author's Research-mode reports** (2026-12-03, published whole in `content/research/`): *Rumble (RUM Group, rumble.com): How Big It Is, How the Numbers Are Built, and Where the Business Went* (`rumble-how-big-it-is-and-how-the-numbers-are-built`, Attention & feeds: 57 million reported monthly users in Q2 2026 against about 32 million Similarweb visits and a Pew-implied 4% of US adults; the MAU is a GA4 count of browsers, apps and devices, unaudited, retired as a headline after Q2 2026; content costs 160% of revenue in 2023, 86% in 2025; Quake AI over 70% of Q3 2026 revenue; Tether in five roles) and *Generative Video, December 2026: Why Clips Stay Short, Where the Field Stands, and What Has to Change* (`generative-video-why-clips-stay-short`, AI-directed development: drift past a 5 to 15 second training horizon first, quadratic attention second, pricing third, chip supply weak as a cause of length; the cap went from about 10 s to 30 s in 2026 at Kling, Seedance and Wan; its own range for a one-minute single generation is mid-2027 to mid-2028). **Both first arrived as pasted text, which strips the citation numbers and the list of links.** The Rumble report was replaced the same day from the author's file: citations [1] to [113] in the text and a 113-link Sources list (escaped `\$`, `\[Month\]`, bare `<…>` addresses and a challenge-page title tidied in that list only). The video report was replaced the same way from its file (citations [1] to [102], a 102-link Sources list); the eleven arXiv papers its text names were checked against arXiv's records (all resolve, titles match) and are linked in place. A report pasted into chat loses its links: ask for the file. Two references to the person asking were taken out (the Rumble report's own cross-post anecdote, the video report's "the user's sense"); the "Threads for CANOPTICON" and Breakdown sections stay, as in the earlier reports. Their figures after mid-2026 were not checked against sources. Threads the reports name for pieces: identifiers per surveyed user, the retired metric, one counterparty in five roles, the quadratic cost under a linear price.
- **The Bill C-39 report** (2026-12-04, the author's Research-mode report, sent as a file with its links): `content/research/bill-c-39-building-canada-strong-act.md` (Canadian politics & power, 78 sources): the Building Canada Strong Act passed the House 169–153 on 3 December 2026 on Liberal votes under a whip, after the Conservatives backed second reading (296–26) and turned against it; it removes the Building Canada Act's 2030 sunset, lets cabinet list regions where findings are deemed made, adds feasibility tests to four environmental Acts, rewrites s. 107 of the Canada Labour Code, and, less covered, moves disclosure to 30 days after issuance, defines "new right of way" to exclude corridor land, and lets cabinet put an administrator over the St. Lawrence Seaway's operator. Only the Sources list was tidied (bare `<…>` addresses). Harvested in `docs/harvest.md`.
- **Federal sunset clauses, checked** (2026-12-04, the first harvest from the C-39 report, the author's "decide for me"): `content/articles/federal-sunset-clauses-checked.md` (Brief, Canadian politics & power, `news: true`, `series: "checked"`, `theory: absorbed-support`, `based_on` the C-39 report with four `<q>`, 12 sources, a bar chart and an eight-row table, `follow_up` 18 December for the Senate's vote). Eight sunsets: investigative hearings and recognizance with conditions lapsed in 2007 after a 159–124 vote, unused (LoP S-3 summary); recognizance, restored 2013 and re-sunset by the National Security Act, 2017, lapsed again on 21 June 2024, never used, no review begun, no resolution tabled (Justice's annual report); the pandemic payments act and Patent Act emergency licensing ended on 30 September 2020 as written; the 2022 public order emergency was revoked after nine of thirty days; kept: the Bank Act's charter (s. 21 amended eleven times since 1991, now 30 June 2033), the mental-illness exclusion from MAID (to 2024, then 2027, the second on the provinces' request), and the Building Canada Act (sunset deleted by C-39, before the Senate). The brief's reading, labelled: sunsets ended where lapse returned the ordinary law, and were kept where something had been built on the power.
- **The Seaway clauses** (2026-12-04, the second harvest from the C-39 report, the author's "go ahead"): *Ottawa's new power over the St. Lawrence Seaway: two years into a 20-year agreement, C-39 lets the minister end it* (`content/articles/seaway-clauses-in-bill-c-39.md`, Brief, Canadian politics & power, `news: true`, `based_on` the C-39 report with five `<q>`, 9 sources, a bar chart and a three-row clause table, `follow_up` 18 December). Clause 247 (administrator with all the corporation's powers, two years extendable to three), 248 (end the agreement despite its terms, after notice, negotiation and arbitration), 250 (threat orders, not for labour disputes), per the LoP summary, which gives no reason or trigger; no coverage found. The agreement: 1998 commercialization, extended in 2017 to 31 March 2023, a 20-year agreement signed 31 March 2024 (SLSMC annual report); the board is users' representatives plus one each from Ottawa, Québec and Ontario. Money: Seaway assets a third of Transport Canada's portfolio; statutory payment $115.3m (2025-26) → $130.5m forecast (2026-27), +13%; tolls $82.6m in 2023-24, +2.5% for 2026. Disruptions: the eight-day October 2023 strike (CME $34m a day, CMC upwards of $110m a day), a tentative Unifor agreement on 16 September 2026. The brief's reading, labelled: the clauses fit the bill's pattern of direct control over arm's-length transport bodies (the port-board clauses 219 and 221).
- **Section 107, checked** (2026-12-04, the third harvest from the C-39 report, the author's "go ahead"; re-angled the same day after he found the C-39 pieces "a bit dry" and asked for a compelling angle): *Ottawa's back-to-work power, checked: Bill C-39 rules out the two referrals that settled in days* (first published as *Ten back-to-work referrals, checked*; it now opens on the finding: the two referrals made before work stopped, the kind C-39 removes, reached a contract in 6 and 15 days, those made during a stoppage 185 to 703; in both fast cases a deal had been reached and voted down, which may explain the speed, and two cases are few — said in the piece). **A Checked piece leads with the tension its data shows, not its tally** (`content/articles/section-107-referrals-checked.md`, Brief, Canadian politics & power, `news: true`, `series: "checked"`, `based_on` the C-39 report with eight `<q>`, 22 sources, a day-count bar chart and a ten-row table, `follow_up` 18 December). ESDC's Question Period note (October 2025) lists ten referrals, once in 2023, eight in 2024, once in 2025 (the CLC's "at least eight since June 2024" leaves out ICS Courier, March 2024, whose terms and outcome were not found). Arbitrator's award: CN (Kaplan, 7 April 2025, 3% a year, to 31 December 2026), CPKC (30 May 2025, to 2027), Port of Montreal (five years to 2028, announced by October 2026). The parties: West Coast ports 2023 (ratified 74.66% six days later), WestJet (board ruled the direction left the right to strike; strike; ratified 12 July 2024), ILWU 514 foremen (ratified June 2025), Canada Post (strikes again from September 2025; ratified 1 June 2026). Both: Air Canada (defied, mediated deal 19 August 2025, wages rejected 99.1%, arbitrator 17 February 2026). Port of Quebec: 987-day lockout ended 15 May 2025, no award found. Days to a settled contract 6 to 703 (the brief's arithmetic). The CIRB upheld s. 107 in the Canada Post case 2–1 (August 2025) and cannot review a direction; TCRC's challenges stayed at the FCA pending the Federal Court; no court ruling on the merits by September 2026. The brief's reading: C-39's "strike or lockout underway" rule would rule out the two pre-emptive referrals (2023 ports, WestJet) and leave the seven made during a stoppage.
- **The C-39 essay, and the news section made editorial** (2026-12-04): the author found the three C-39 briefs "straight factual slop" ("like whats the news there"): every piece had come out of one mould (question headings with a bolded answer, a tally, a table, "the brief's reading" hedges), with no argument and no stakes, and the report had been sliced into ledgers when its real piece was the thread through them. **The news section has four kinds of piece**: the news story (what happened, the stakes first, people and dates), analysis (one finding with weight, told as a narrative), the argument (a thesis made as strongly as the evidence allows, the best case against stated fairly, the stance the author's own), and the theory (a pattern named across stories). A report is read for its through-line before it is cut into pieces, and news pieces use plain headings with a narrative lede, not the question-and-answer mould. On a political bill the stance is the author's: without one, write analysis that gives each side its own case. The first: *What the Building Canada Strong Act really changes is who decides* (`content/articles/building-canada-strong-act-who-decides.md`, Essay, Canadian politics & power, `news: true`, `based_on` the C-39 report with eighteen `<q>`, 5 sources including the three briefs as evidence): opens on clause 102 (disclosure moved to 30 days after authorization, uncovered), then a ten-row table of decisions that move (sunset deleted, deemed findings, disclosure, post-approval conditions, schedules by order, pipelines under 300 km, bridges and tunnels, the Seaway, the Federal Court of Appeal, s. 107 narrowed), the checks added (regional assessment first, published reasons, the deemed authorization's five-year lapse, s. 107 reasons and committee review; the review clause rejected), the three threads, the government's case and the critics' case in their own words, and what is open (Part 1 waits for cabinet orders, Schedule 3 empty, the Senate by 18 December, CN's arbitrated contract to 31 December). Cover: flow, Parliament → cabinet → the minister.
- **The voice and identity work, and the dissent report** (2026-12-04): after the C-39 essay the author asked to develop Canopticon's voice by defining Canopticon, anchored in authorship; he gave his background (McLuhan, Frye, Steve Mann, Orwell, the panopticon, the music, film school, the outsider years) as **raw material for an invented identity, never to be retold on the site** ("more invention rather than retreading who i am"; telling his own story is a separate project). Decisions so far: **two voices** (his signed first person and a house voice), **Canopticon takes positions**, the reader is not chosen yet, and Canopticon is also **an invitation to his peers**. The working doc is the Claude Doc "Who Canopticon is" (the outsider's eye, the lineage as ingredients, four invented identities: the instrument, the post outside the walls, the counter-archive, the cut; two voices; taking positions; how it sounds; the kinds of piece; before and after; the stance and the invitation; what the research found; open questions). The research behind it is the author's Research-mode report *The Mechanics of Uncaptured Dissent* (`content/research/mechanics-of-uncaptured-dissent.md`, McLuhan & media theory, 90 works cited plus a list of sources consulted; written in the dark, direct register he asked for): voices stay free on low costs, income apart from patrons, primary records, proximity and a few peers (I.F. Stone, Fugazi, Albini, Havel, Solzhenitsyn, Foucault's *parrhesia*); Asch and Milgram read with their archival corrections; isolation's 29 percent mortality odds; a capture checklist, a retention playbook and eighteen voice moves. It arrived with citations glued to words ("them1"); they were set as [n] against its Works cited, and a garbled run of dollar figures restored. Harvested in `docs/harvest.md` (top pick: a published code of refusals and a corrections ledger).
- **One-sided scrutiny, and the immigration reversals** (2026-12-04, the author's thesis, tested by his Research-mode report *Opposition Without Self-Accountability: Liberals and Conservatives, 2006–2026*, published as `content/research/opposition-without-self-accountability.md`, 74 sources, and harvested in `docs/harvest.md`; he chose "decide for me"). The theory `content/theories/one-sided-scrutiny.md` (the twenty-first, Canadian politics & power; **the name is a working name**, the report's own phrase, with no `terms.json` entry until one lands): where two parties govern along the same course, a party's reversal is challenged almost only by its opponents, whose criticism its supporters discount, so the reversal is described as a repair or a return and seldom owned; remedy, a ledger of each party's positions in its own words, dated, with any acknowledgment. 11 propositions (3 strong: the hostile media effect, Vallone 1985 and Hansen & Kim 2011; negative partisanship and Canadian affective polarization, Medeiros & Noël 2014 and Johnston 2023; own-camp corrections persuade more, Berinsky 2017 and Benegal & Scruggs 2018), 18 references (abstracts via Crossref and OpenAlex; news and the 2014 ESDC release read through summaries, marked secondary; the report in full). Prior work names brokerage politics (*Absent Mandate*), the cartel party, Downs, negative partisanship and demand-side media slant; its test is the own-side share of criticism, which no study has measured (the Maple's 2025 question count has no outlet split). Its first evidence, the Checked brief *Three immigration reversals, checked: each was called a return to how things were, and only the Liberals admitted fault* (`content/articles/three-immigration-reversals-checked.md`, Brief, `series: "checked"`, six `<q>` from the report, 5 sources, a bar chart of permanent resident admissions and a three-row table): Harper's 2014 overhaul promised to "restore the Temporary Foreign Worker Program to its original purpose" (ESDC release, which put approved low-skill workers at 65,000 to 84,000 since 2006); Poilievre's "The Conservative party is pro-immigration" (CP, December 2022) to "We need more people leaving than coming for the next couple years" (CBC, July 2025), described as running the system as it was run "for the 30 years prior to Trudeau"; Trudeau's "we didn't get the balance right" (AP, 24 October 2024) came as his own caucus pressed him not to run again; Carney, as adviser, "we didn't live up to our values on immigration" (CP, November 2024). Every quotation was checked at a news report or release; the report's search did not cover Hansard, and both pieces say so. Shell `curl` to news sites is refused in this environment; use WebFetch, one call at a time (parallel fetches collide on approval).
- **The corrections ledger, and a code of refusals in draft** (2026-12-04, the top pick harvested from the dissent report, the author's "decide for me"). `src/site/corrections.ts` is the ledger (`CORRECTIONS`: date, kind Corrected | Replaced | Retitled | Withdrawn, title, route, what changed), newest first, served at **`/corrections`** (`site/pages/corrections.ts`, a page outside the Library like Privacy; in the footer's The site column and the sitemap). A corrected, replaced or retitled article or research document carries a quiet note at the top of its text (`.corrnote`, `correctionsFor(route)`) linking to the ledger; a withdrawn article keeps its own line. First entries: the section 107 retitle (4 Dec), the Rumble and video reports replaced from the author's files (3 Dec), the subsidy ledger's $23 billion settlement correction (1 Dec), *Make and do* and the memory essay withdrawn (28 Nov), *The change you stop seeing* withdrawn (10 Oct). **Add an entry whenever a published piece is corrected, replaced, retitled or withdrawn**; additions of material are not corrections. `tests/corrections.test.ts` checks every route resolves, titles match and withdrawn states agree. **The code of refusals is not live**: it is drafted in the "Who Canopticon is" doc (four lines already true: the record first, each side in its own words, your own side gets the same test, corrections in public; five choices only he can make: no money from anyone covered, no single patron, no access traded for terms, saying where a model did the work, and advertising given Ancaster), to go on `/code` once he approves. The 2025 press-question measurement (own-side pressure) is tabled: the questions exist only as CPAC video.
- **The first two signed essays with a stance** (2026-12-04, both shown to the author before going live; his "go ahead"). *Everyone is the greengrocer now: Havel's sign, the rebel sell, and the bill* (`content/articles/everyone-is-the-greengrocer.md`, Essay, McLuhan & media theory, `based_on` the dissent report with two `<q>`, 15 sources, ~1,040 words): everyone who tells Havel's greengrocer story casts himself as the greengrocer, and most defiance is a display that gets sold back (Heath and Potter), so the part anyone can see is who sends the bill; the case is Carney's Davos speech of 20 January 2026 (official PMO transcript): a standing ovation, the middle powers' "This fiction was useful" said aloud, two overstated claims in the same speech (a cancelled capital gains increase called a cut; a PBO "upper bound estimate" called a trillion fast-tracked), signs taken down to obey (the Net-Zero Banking Alliance after Republican pressure; the Beijing EV-for-canola deal four days earlier), and the bill for something else (the Board of Peace invitation withdrawn; 50% tariffs on about $20 billion in August); Havel as an interested narrator (Yurchak via Fitzpatrick, Kotkin) and, in office, signer of the 2003 Iraq letter. It replaces a 2,800-word draft the author found needed "some sort of edge"; that draft stays on the branch `claude/greengrocer-essay`, unpublished. *Same ship, different hands: Canada's two parties steer one course, and each answers only to the other* (`content/articles/same-ship-different-hands.md`, Essay, Canadian politics & power, `theory: one-sided-scrutiny`, `based_on` the opposition report with seven `<q>`, 6 sources, ~970 words): one course since 2006 with large differences of scale (each side's best case given), each party running on the other's record (30% of Conservative candidate content mentioned Carney, 5% of Liberal content Poilievre), two audiences reading two takedowns (48% of Conservatives trust national news against 84% of Liberals), the 2025 ballot question moved to the United States, and the argument that the one pressure a party cannot discount is its own voters'. The author's own vote, his view that the Conservatives ran the better campaign and his coworker are left out, as he had not asked for them on the site.
- **AI finds the flaws in hours** (2026-12-05, the author's pick from the ranked content list, the Sheets artifact "Canopticon content list", where #1 scored 29 of 35): *AI finds the flaws in hours. Ottawa's own audits show how far behind it is on fixing them* (`content/articles/ai-finds-flaws-in-hours.md`, Brief, Canadian politics & power, tags AI and Cyber security, `news: true`, 17 sources, a time-to-exploit bar chart and a seven-row table of audit findings, `follow_up` 18 December). Ottawa disclosed AI-assisted intrusions on 30 November (NEXCOL: ~125,000 documents, ~4,600 people and organizations, detected 25 Nov, restored 28 Nov; a DND recruitment site targeted; "more than one department"), the day departments owed TBS their critical-services lists under the SPIN *Direction on Government of Canada Cyber Security Readiness in the Frontier Artificial Intelligence Era* (effective 1 Oct 2026: AI "collapses the window between vulnerability disclosure and exploitation"). Set against: the Cyber Centre's 21 Nov advisory (ARTEX copied 12,000+ times; assume found and exploited within hours), Mandiant time-to-exploit 63 → 44 → 32 → 5 days, Glasswing (75 of 530 disclosed flaws patched), Verizon 2026 (median fix 43 days; 26% of KEV remediated), and the government's own audits (38% of applications healthy in 2024-25 against 40%; a third of 1,480 mission-critical in poor health; no inventory of what needs patching or is out of vendor support; the endpoint project 2017 → at least 2027; SIEM paused June 2024; patch guidance 48 hours / two weeks / three months / a year; CRA's patch audit findings redacted; Global Affairs' month-long VPN breach of 2023-24 and a seven-day information delay). Openness: coverage (The Hub, AP, GovInfoSecurity) went breach by breach; the general "bottleneck has moved to remediation" point was made by the Cloud Security Alliance in June and is credited; the Canadian join (directive, audits, deadline day) was not found. The brief's reading, labelled: AI removed the cover custom government code had (the guidance says commercial scanners usually cannot check it). It says plainly that nothing published ties NEXCOL to an old system. CBC pages refuse WebFetch from this environment.
- **A third of the places** (2026-12-05, the author's stance, shown before going live; his "looks good, run it"): *A third of the places from one country: India plans its emigration as an export, and Canada should stop letting that plan set its intake* (`content/articles/a-third-of-the-places.md`, Essay, signed first person, Canadian politics & power, tags India and Immigration, `news: true`, 26 sources, a share chart and a seven-row timeline table, `follow_up` 14 December for the CEPA text). For Modi's visit on 11–12 December. India 30.2% of 2025 economic immigrants (Cameroon 9.4%; top ten from IRCC's 2026 annual report), 43.5% of 2024 Express Entry invitations, 73% of US H-1B approvals (Pew, FY2023); the NITI Aayog working paper (19 May 2026; views its authors') calls mobility "a pivotal instrument of economic transformation, demographic optimisation, and geostrategic positioning", remittances $137.67bn in 2024; 28 mobility agreements (Jaishankar); LMIAs sold for $10,000–$70,000 (up to $180,000) while worth 50 or 200 CRS points, removed spring 2025; the RCMP's 2024 findings and Ottawa's change of assessment on the trade calendar (briefing Jan 2026, senior official 25 Feb, Duheme 19 Mar, CSIS May), no evidence published. **The author's mosaic framing** replaced a plain ceiling as the remedy: a published effective number of source countries (about 8 now, 15–17 with India at 15%; the essay's arithmetic from the top ten) with a floor, reached by a 15% share limit and draws aimed at regions that send few people (precedent: the francophone target, 8.5% in 2025, met at 8.9%). Where it holds the line: no investigator says the migrants are part of a plan, Indian migrants are the main victims of the LMIA market and the coercion, and the "what you see at the counter" answer is the permit market. Its "case against me" names the strongest objections. An earlier analysis draft (*Cleared on a trade timetable*) was folded into it.
- **Defence money up, reserves cut** (2026-12-05, the author's pick from the content list, #3, "Defence doubles, the reserves shrink"): *Defence money is up $7.5 billion. The army is ending full-time reserve contracts and pausing cadets for lack of funds* (`content/articles/defence-money-up-reserves-cut.md`, Brief, Canadian politics & power, tags Defence and Reserves, `news: true`, 11 sources, a bar chart of where DND's increase came from, `follow_up` 19 December for the promised Class B count). DND authorities $44.4bn → $51.9bn (+$7,538.2m: Coast Guard transfer $4,089.2m, capital profiles $1,836.9m, infrastructure tied to 2% $1,657.1m, Arctic radar $1,155.7m; QFR June 2026); operating costs cut ~$460m a year from 2026-27 (DM/CDS, Dec 2025); mobilization planning direction (May 2025) reserves 30,000 → 100,000 plus 300,000 volunteers; reserve enrolment 3,200 vs 2,200; Feb 2026 the Combat Training Centre advertised three-year Class B instructor jobs; Nov 2026 Class B contracts ended, some with 30 days' notice mid-term, training cut, "lack of funding" (Ottawa Citizen); at committee 26 Nov McGuinty had no count, Topshee: ~10,000 on Class B, "higher than it should be"; cadet activities paused to April 2027 though the budget rose to $265m (program +59%, 61,000+ participants); Ombud Feb 2026: Primary Reserve 26,254 (2016) → 28,985 (2024). The government's case given in full. The brief's reading, labelled: money rose in lines that count and build, while trainers come from a reserve pay allocation the army says cannot cover them; the missing number is the finding. Whether the Coast Guard counts toward NATO's 2% is not claimed (no primary source reached).
- **Ottawa's targets follow its results** (2026-12-05, the author's pick from the content list, "Ottawa's retired targets"): *Ottawa's targets follow its results. Chronic homelessness is 46% above the baseline, and the target has moved up behind it* (`content/articles/ottawa-targets-follow-results.md`, Brief, Canadian politics & power, tags Performance reporting and Homelessness, `news: true`, `series: "checked"`, `theory: the-retired-measure`, 10 sources, a bar chart and an eight-row table, `follow_up` 15 March 2027 for the 2027-28 plans). Its data is Treasury Board's GC InfoBase open data (open.canada.ca dataset a35cf382…; the shell can download it, following the redirect to Azure blob storage): `programs_results.csv` (targets and results by year, 2018-19 to 2025-26 results and 2026-27 plan targets) joined to `programs_indicators.csv` for names. **An indicator's key is (indicator_id, program_code, dept_code)**: `indicator_id` alone is reused across different indicators. Rows were counted once per department and wording a year, and a target move counted only where the wording was unchanged and the target a floor or a ceiling. Findings (the brief's count): 4,903 indicators, 94 organizations; after a miss the next target was eased 15.0% of 2,873 times, raised 6.5%, unchanged 78.5%; after a hit raised 16.5% of 6,098, eased 4.9%; same direction all eight years; 204 of 432 eased brought to the result or past it; 137 of 753 miss-to-met turnarounds met only a lowered target; the 2026-27 plans eased 45 and raised 22 of 267 missed in 2025-26 (housing units 41,700 → 16,527 → 5,000, with HICC's note that the first target overestimated; Primary Reserve positions filled 95% → 68.91% → 80%; parole appeals within 120 days 95% → 28% → 85%); holding all targets changes the met share (about 54%, as the CTF reported) by 1.3 points at most; missed indicators were dropped about as often as met ones (11.0% against 10.3%), those with no result 19.9%. HICC's 2025-26 Departmental Results Report (publications.gc.ca PDFs download from the shell with a cookie jar and a referrer) puts chronic homelessness 46.3% above the 2016 baseline, against a 2025-26 target of 22%; the 2026-27 target is 34%, "reflecting no change from 2024-25". Prior work credited: the PBO's 2023 look at ISC and CIRNAC targets (Giroux at INAN), Weitzman's ratchet principle, Indjejikian et al. 2014 on bonus targets, Hood 2006. The same PR added the 46.3% result to the homelessness brief (with source 16) and, to the retired-measure theory, the result in its worked example and the federal finding in Counter-evidence (rebasing shows, dropping does not), as reference 18.
- **Slopaganda and reach** (2026-12-05, the author's pick from the content list, scored 26): *Oxford defines slopaganda as AI propaganda that is widely distributed. In Canada's last election, the harmful kind drew 0.1% of the views* (`content/articles/slopaganda-and-reach.md`, Essay, house voice, Attention & feeds, tags AI and Elections, `news: true`, 10 sources, a three-bar chart). Hook: Oxford's word of the year (1 December 2026), defined as "low-quality propaganda produced using generative artificial intelligence and widely distributed online", up 1,300% (via Deccan Herald); the term's current sense is Klincewicz, Alfano and Ebrahimi Fard's 2025 paper (arXiv 2503.01560). Evidence: Livernoche et al., WWW '26 (arXiv 2512.13915; McGill, Université de Montréal, Mila): 187,778 posts on X, Bluesky and Reddit, 24–29 April 2025, reposts and accounts under 100 followers left out; on X AI fakes were 7.9% of election images and drew 0.5% of views, politically harmful ones 0.1%; fewer views than real images at every leaning; right-leaning 9.2% of images against left 3.9%; small accounts posted most; realistic fakes drew more engagement. OpenAI's June 2026 threat report: two PRC-linked clusters at Category One, "little or no observable engagement", one group's own planning reports about Facebook ads and recommendation systems. Where AI material travelled: Musk's 2024 repost of the cloned-voice Harris parody, "viewed more than 123 million times" (AP); 40+ Facebook pages running AI scam ads styled as CBC, CTV or Toronto Sun news during the 2025 campaign, 24% of Canadians reporting a fake news post or page in the past month (McGill CMTD, 18 April 2025). Bill C-25, the Strong and Free Elections Act (royal assent 18 June 2026), extends impersonation of electoral actors to realistic deepfakes made to mislead, parody excluded; the government's descriptions name no measure on large accounts or ads. Prior work credited: Simon, Altay & Mercier 2023 and the site's *Reach outweighs the message*; the liar's dividend (Chesney & Citron). The cover, bars, shows the image share against the view shares.
- **AI mathematics: was it open?** (2026-12-05, the author's pick from the content list, "AI and the end of mathematics"): *A machine can now check a proof in a day. Whether the problem was still open is checked by hand* (`content/articles/ai-mathematics-was-it-open.md`, Essay, house voice, AI-directed development, tags AI and Mathematics, `news: true`, `theory: the-open-seam`, 9 sources, a two-bar chart). Context found: Levent Alpöge (Anthropic) posted a Riemann hypothesis proof made with an unreleased Claude on 20 November 2026, a 17.4-million-line Lean library certified by the Lean and Mathlib teams on 21 November (Science News; WinBuzzer); a 113,000-line version checked by Andrew Sutherland to prove the same five statements; Masullo's human-written proof of GRH shared by Vakil the same day; Clay undecided, its rules "pre-AI era" (Bridson via BBC). OpenAI's `openai/math` repository (raw files reachable from the shell): 736 manuscripts in 376 families, ~42% of top-line results formalized, ~4,000 problems posed, three withdrawn on 7 October, "We defer to the math community completely on matters of credit, precedence, and concurrent work", family 235 credits a concurrent human result made public 5 October. Argument: Kallel & El Louadi (arXiv 2608.28997) name three layers (derivational validity, representational fidelity, significance); the essay adds precedence, with Feng et al. (arXiv 2601.22401: 8 of 13 "open" Erdős problems already solved, "open through obscurity rather than difficulty") and the site's 61 medical questions, and proposes a precedence record in any disclosure schema. **It ends with a disclosure line**: researched and drafted with Claude, Anthropic's model, used in the proof it discusses. Nature's pages refuse WebFetch here.
- **The coal pledge, measured** (2026-12-05, the author's pick after he found the rest of the content list weak): *The coal export ban stopped quietly in November 2024. A month later, a thermal coal mine expansion was let past federal review* (`content/articles/coal-export-ban-and-the-vista-mine.md`, Brief, Canadian politics & power, tags Coal and Climate, `news: true`, 9 sources, a ten-year bar chart and a table of shipments by origin). On the CESD's Report 18 (29 October 2026): the 2021 promise to ban thermal coal exports "from and through Canada by 2030" stopped in November 2024 with no documented direction, during registered lobbying by Westshore and Trigon Pacific, formalized August 2025 in the spending review; Nichols (ADM) told the environment committee on 19 November it came "from the political level" and that free trade obligations to the US weighed. Shipments by the audit's exhibit (9 Mt 2016 to 20 Mt 2023 to 16.6 Mt 2025; 61% US-origin in 2025, Canadian-mined about 6.6 Mt; earlier years the brief's arithmetic from totals and shares). The brief's join: the promise had two halves, and the trade reason fits only the US coal passing through; a month after the work stopped, on 6 December 2024, IAAC found the Vista Phase II expansion (Hinton, Coalspur) did not warrant designation, though the 2021 ministerial statement (still posted, modified July 2024, no note of withdrawal) treats new and expanded thermal mines "undergoing a federal review" as likely unacceptable; the AER approved it in July 2026 (+4.2 Mt a year, about 11 years; still needs a DFO permit), about 64% more than 2025's Canadian-mined shipments if all mined and shipped. Emissions abroad from the coal shipped 42 Mt in 2024 against 14 Mt from Canada's own coal power, estimated only on request. Eby offered the 2030 end date as tariff leverage in February 2025 and August 2026, after the work had stopped. The government's case in its own words ("the previous government", "HR decisions", trade risks, a rationale promised). Nothing published ties the Vista decision to the stop; the brief says so. The lobbying registry and its open data refuse this environment (a security check).
- **Size a spot check, and What ten clean checks prove** (2026-12-03, the first pieces harvested from the Aldershot report, the author's "decide for me"): the method `content/methods/size-a-spot-check.md` (theory the certainty handoff, cover bars: 60, 200 and 300 checks for 5%, 1.5% and 1%) and the essay `content/articles/what-ten-clean-checks-prove.md` (Essay, AI-directed development, `based_on` the Aldershot report with two `<q>`, 4 sources, a bar chart). The rule of three (Hanley & Lippman-Hand 1983, cited as secondary: no abstract online): n clean checks bound the error rate below about 3/n at 95% (exact: 25.9% at 10, 13.9% at 20, 3.0% at 100, 1.5% at 200, the essay's arithmetic); measured AI error rates (legal research tools 17–33%, Magesh 2025; public models on law ≥58%, Dahl 2024; GPT-4 citations 18% fabricated, Walters & Wilder 2023); a tool wrong 17% of the time passes ten clean checks 15.5% of the time, one wrong 5% of the time 59.9%; one or two errors raise the bound to about 4.7/n and 6.3/n; frequency claims count only checked instances. Prior use in medicine and auditing is stated; what is new is its use on a model's output.
- **The fit-anywhere sentence** (2026-12-03, the second harvest from the Aldershot report): the essay `content/articles/the-fit-anywhere-sentence.md` (Essay, AI-directed development, `theory: the-load-bearing-core`, `based_on` the Aldershot report with one `<q>`, 5 sources) and the method `content/methods/find-the-fit-anywhere-sentences.md` (cover handoff). A fit-anywhere sentence could move unchanged into any other piece on its topic; the test names what in it only this piece could say. Evidence: 10-K filings 1996–2013 grew more boilerplate and less specific (Dyer, Lang & Stice-Lawrence 2017); risk disclosures with more named-entity words drew larger market reactions and helped analysts (Hope, Hu & Lu 2016); extraneous material costs learning (Mayer & Moreno 2003, median d 0.90, via the report); concrete statements judged truer (Hansen & Wänke 2010); AI-idea stories more alike (Doshi & Hauser 2024). The link to model prose is labelled the essay's reading. **The name is a working name**, from the report's "fit-anywhere check": no `terms.json` entry until the author settles it. Same PR: article bylines say "1 quote", "1 source" and "1 reference" in the singular.
- **Generated video sold by the second** (2026-12-03, the author's "decide for me" on the next harvest item, from the video report's thread): *Generated video is sold by the second, and each second costs more the longer the clip* (`content/articles/video-priced-by-the-second.md`, Brief, AI-directed development, `news: true`, `based_on` the video report with six `<q>`, 5 sources, a bar chart and a table). Video models charge one rate per second; in HunyuanVideo attention took 800 of 945 seconds of a 5-second 720p clip on an H100 (Zhang et al., sliding-tile attention, arXiv 2502.04507), and a count of operations for Wan 2.1 14B from its published config (40 layers, width 5,120, feed-forward 13,824; 75,600 tokens) gives about 72%. The brief's rule: compute per second at k times the length is 1 + (k − 1) × the attention share, so 4.6–5.2× at 30 s and 8.9–10.3× at 60 s (whole 60 s clip 107–124×, the report's 132× being attention alone); a second at today's 30 s cap takes 2.7–2.8× a second at last year's 10 s; Omni 1.2's 30% cut with 15 s would halve price per unit of compute if its attention share matched (labelled an if). Sliding-tile, radial (arXiv 2506.19852) and mixture-of-contexts attention and extension chains keep compute per second flat or near it. Closed models' attention and margins are unpublished, and the brief says so. It was the first piece to need `--mark-checked`.
- **An Aldershot build brief** (2026-12-03, the author's Research-mode report for Aldershot, sent as a file with its links): `content/research/aldershot-choosing-and-composing.md` (kind Build brief, topic Video & design, so Lab notes; 61 sources). Answers eight design questions and a risk question for Aldershot's Pattern cuts and scripts: duplicates collapsed by audio fingerprint (Chromaprint) with transcript shingles as a fallback, one instance of each kind ordered by measured arousal with the person choosing the closer, a thread map in place of a library summary, narration written to a word budget with code gates (models break length instructions often), input hashes marking stale lines after a thesis change, and, for a cut about a named living person, every characterising line and on-screen clip confirmed. Six experiments (E1 to E6) and five disagreements with the brief. Only the Sources list was tidied (escaped characters, bare addresses, a README title).
- **The retired measure, and the Rumble brief** (2026-12-03, the author's pick of a theory from a pattern across the site's pieces): `content/theories/the-retired-measure.md` (the twentieth theory, topic Economics): a measure an organization reports by choice is kept while it reads well and retired once it turns, in three forms, **dropped**, **swapped** or **rebased** (target or baseline moved to the latest result); retirement is mostly quiet, and since a missing figure cannot be told from one never available, the record is cut where things went badly; remedy, a ledger of every measure with its last value and the date it stopped. 11 propositions (3 strong: guidance stoppers had performed poorly, Houston, Lev & Tucker 2010 and Chen, Matsumoto & Rajgopal 2011; trial outcome switching, Chan 2004, Mathieu 2009, Dwan 2013; most retirements unannounced, 26 of 222 guidance stoppers, Chan's trialist survey, COMPare), 17 references (abstracts, the guidance papers' working-paper figures, Dye 1985, Rubin 1976 and Campbell secondary). Worked examples Rumble (all three forms), Ottawa's homelessness target (rebased), Twitter 2019 (swap); counter-evidence Netflix (dropped subscribers while growing), Kim et al. 2025 (measures dropped for poor design), Apple's stated reason. Cover: flow. Its first brief, *Rumble's monthly users, per person* (`content/articles/rumble-users-per-person.md`, Brief, Attention & feeds, `news: true`, `based_on` the Rumble report with nine `<q>`, 5 sources, a bar chart and a five-row ledger table): 52 million US and Canada monthly users (Q4 2024, the last split) against about 10.9 million US adults implied by Pew = 4.8 identifiers per surveyed user (the report's arithmetic); Pinterest, counting authenticated accounts, 102–106 million US and Canada against 36% of ~260 million US adults ≈ 1.1 (the brief's arithmetic); web visits −27.5% while MAU rose 51 → 57 million; the regional split, minutes watched (after a 28% fall), upload hours and the MAU headline all retired. A brief's `based_on` entry needs a `label` or the Based on line shows empty.
- **The verification floor** (2026-12-01, `content/theories/the-verification-floor.md`, the sixteenth theory, McLuhan & media theory, from the author's report *Teaching When Information Is Everywhere*, which it names in `based_on` and quotes once): open probing of an abundant source (a language model, the web) teaches only above the point where the learner can check what comes back, set by domain knowledge, checking skill and the source's reliability; below it, add structure (sequence, worked examples, hints not answers, a primary source). Handle, the report's words: "structure falls as checkable knowledge rises". 12 propositions (2 strong: discovery needs structure, Alfieri 2011 and Sinha & Kapur 2021; the expertise reversal effect, Kalyuga and Tetzlaff 2025), 16 references, none read in full (abstracts via Crossref and arXiv, the rest secondary through the report). Prior work names Ausubel, the expertise reversal effect, the guidance debate, productive failure, lateral reading, Stadler's redistributed epistemic labour, McLuhan 1966 and Postman 1979; what it adds is the join of McLuhan's environment variable to the learner's, and checking as the condition. Counter-evidence leads with Kestin 2025 (structured AI tutor helped both sides). Cover: flow, can I check it? → set the structure → probe. Theory pages now say "1 quote", not "1 quotes".
- **The verification floor's method and essay** (2026-12-01, the author's "1 and 2"): the method **Check before you probe** (`content/methods/check-before-you-probe.md`): name what you would need to spot a wrong answer, place yourself with a first-step task, rate the source on the topic, then probe (above the floor), generate then compare (near it) or follow a sequence with hints and a primary source (below it), and end with a test without the source; worked example reading Budget 2026's figures (labelled an illustration); cover pairs (a method's cover unit must differ from every other method's, `tests/covers.test.ts`). The essay *Learning with AI helps those who already know: what the first studies show, and how a session can close the gap* (`content/articles/learning-with-ai-helps-those-who-already-know.md`, Essay, McLuhan & media theory, `theory: the-verification-floor`, `based_on` the teaching report with two `<q>`, 12 sources): open model access widens the gap between learners who know a subject and those who don't (Stadler 2026, Lehmann, Bastani's 17% drop), feels easier to both, and structure closed it (Bastani's hint tutor, Kestin, the World Bank Nigeria working paper).
- **Horizon collapse** (2026-12-01, `content/theories/horizon-collapse.md`, the seventeenth theory, Habits & maintenance, the author's term, kept for the wider condition after it came up while naming the pattern in *Pricing yourself out*): under sustained threat or loss of resources the future a person can see contracts in three dimensions, **reach** (how far ahead they plan), **options** (how many they notice) and **self** (who they can imagine becoming); it contracts with the number of **open fronts** (unresolved demands that must be watched, worst when open-ended) more than their size, and produces front-closing choices at a high cost later. Remedy: close the cheapest fronts and date the rest before a big decision. Anchor: Ong, Theseira & Ng 2019 (196 Singaporeans; each debt account cleared ≈ a quarter SD better cognition, −11% anxiety, −10% present bias; amount had no effect). 12 propositions (1 strong: SST, Carstensen 1999 and Kooij 2018), 19 references (Crossref-checked; Ong and Orkin abstracts, the rest secondary through the report). Prior work names the foreshortened future (Ratcliffe 2014), reduced positive future-thinking (MacLeod), SST, threat rigidity, COR, scarcity and its disputed audit, Pepper & Nettle, Orwell ("annihilates the future") and Frankl ("provisional existence of unknown limit"); McLuhan's figure/ground reading is labelled interpretation. The Protocol says it is not financial or medical advice and gives 9-8-8. Its Research-mode report is published whole as `content/research/horizon-collapse-and-open-fronts.md` (28 sources). The pivot that produced it (a naming attempt, a near-miss name given its own room, research on it, a new thesis) is a working pattern the author liked.
- **Pricing yourself out: a pattern written up with its name left open** (2026-12-01, the author's idea, from his own experience, which is NOT told on the site: every example is invented and unlike his situation): at a fork that shapes a life, a person who can afford the option they want takes the lesser one because a small visible sum (cash in hand, a lower monthly payment) is treated as the deciding cost; money was not the limit, the saving leaves their finances where they were, and the cost is paid in time and forward motion. He rejected some twenty names over several rounds (among them panic thrift, self-repossession, the false constraint and the Research-mode report's pick, "the wrong ledger": "so generic it could be a crypto wallet"); he likes **pricing yourself out**, finds **self-underinvestment** interesting and **the progress refund** "kind of", and chose to keep writing under working names and table the coinage ("if i can't get the hit on first bat we just table it"). **No entry in `terms.json` until he settles a name.** He keeps **horizon collapse** for something else: the wider state in which a person's life, options and horizons collapse. Published: the report `content/research/choosing-less-to-keep-a-small-sum.md` (22 sources, retitled from "The Wrong Ledger", with a line saying the name is not settled; map of existing terms, mechanism, candidate names; the nearest research neighbour is Kivetz & Keinan's repenting hyperopia; best-evidenced mechanism: an easy-to-read number takes over the choice, Hsee 1996 and Argyle, Nadauld & Palmer 2020; no study of what happens after refunding a commitment); the essay `content/articles/pricing-yourself-out.md` (Essay, Habits & maintenance, 9 sources checked against Crossref, two `<q>` from the report, two invented illustrations: a hairdresser's refunded course and a carpenter's shorter van); and the open question `/questions/what-to-call-taking-less-to-keep-a-small-sum` (`problems.json`).
- **Trim and fold** (2026-12-01, `content/theories/trim-and-fold.md`, the eighteenth theory, Habits & maintenance, the author's term for a pass he finds himself doing again and again, named while working on Ancaster): systems grow by addition, so a pass in a fixed order reverses it: **lay out the skeleton** (every part beside its one job, who uses it, how often), **trim** (remove what does no job), **fold** (merge what does the same job), **hone**, then **automate** last, and repeat. 12 propositions (1 strong: people overlook subtractive changes, Adams et al. 2021 in *Nature* and the Fillon 2022 replication), 11 references; Lehman's second law, Eder 2012 (25% of methods never run in two years, 7.6% of changes to them), feature fatigue (Thompson 2005), code clones drifting into faults (Juergens 2009: 52% inconsistent, 107 faults), Hammer 1990 ("don't automate, obliterate"), Bainbridge 1983, Kapser & Godfrey 2008 (deliberate clones) and Chesterton's fence. What it adds: the fold as its own step and the order with automation last. Worked examples: this site's own history (from this file), a bookkeeper's close (illustration), Adams's 651 suggestions. Its method **Trim and fold a system** (`content/methods/trim-and-fold-a-system.md`, cover paths) has a paste-in instruction that forbids recommending removal of a part whose job is unknown; worked example a one-person shop's eleven tools (illustration). The name is free outside printing and CAD.
- **The buried bottleneck** (2026-12-01, `content/theories/the-buried-bottleneck.md`, the nineteenth theory, Prices & markets, from the author's idea after a video on Ajinomoto, the MSG maker whose build-up film insulates AI chip substrates): when demand for a finished product surges, the limiting input sits several tiers down its bill of materials, at a material or processing step with one or two makers the buyers at the top do not track; **concentration** tends to peak at processing steps (IEA 2025: top-three refiners 86% vs miners 77%; SIA/BCG 2021: 50+ points with one region over 65%) while **visibility** falls with each tier (Toyota tracked to tier two; McKinsey surveys: 2% to the third tier in 2021, 17% in 2022, 60% tier-one visibility and deeper falling in 2024); relieving one link moves the limit (Goldratt). 10 propositions (1 strong: deep disruptions travel up, Carvalho et al. 2021 QJE and Matsuo 2015 on Renesas, a fourth- or fifth-tier supplier with 44.0% of automotive microcontrollers), 11 references; prior work names the theory of constraints, the nexus supplier (Yan et al. 2015), chokepoints (Farrell & Newman 2019) and the law of the minimum; what it adds is the location where the two gradients cross, and the score. Its method **Descend the bill of materials** (`content/methods/descend-the-bill-of-materials.md`, cover tracks): tier by tier until one or two suppliers, scored by supplier share, lead time and years to new capacity; the instruction forbids a share without a source and any advice on who profits; worked example data-centre power (illustration). The brief **AI data centres, descended: where the supplier count runs out** (`content/articles/ai-data-centres-descended.md`, Brief, Prices & markets, `news: true`, 9 sources, a five-row table and a bar chart): Ajinomoto Build-up Film (95% or more, full load Q2 2026, ~30% price notice May 2026, China shipments cut 30%), Nittobo glass cloth (largest buyers booked most capacity; tripling by FY to March 2029; its share not confirmed), helium (Ras Laffan ~a third of world output, halted; Korea 64.7% from Qatar), single-crystal turbine castings (three or four foundries; GE Aerospace buying CPP for $11.75bn; SpaceX foundry), grain-oriented electrical steel (one US mill; core imports $126m 2018 to $524m 2025), GE Vernova backlog and slots 100, 116, 122 GW in 2026; the "half of US data centres delayed" claim (Sightline 30–50%) set against SemiAnalysis's dispute. Copper, gallium and germanium not checked; not investment advice.
- **Rearmament, descended** (2026-12-01, the author's "go ahead" on running *Descend the bill of materials* on another build-out; the second run of the method): *Rearmament, descended: the shells stalled on metal parts, and the layers below them have few makers* (`content/articles/rearmament-descended.md`, Brief, Canadian politics & power, `news: true`, `theory: the-buried-bottleneck`, 10 sources, a six-row table and a bar chart). Canada met 2% in 2026 ($63bn in ten months) and pledged 5% by 2035; $1.4bn for ammunition (18 March 2026: IMT Ingersoll shell bodies $305.4m, GD-OTS nitrocellulose $355.7m, charge loading $57.9m, shell loading $642m; no targets or dates). The US Army made 36,000 shells a month in March 2026 against 100,000 by October 2025 (DoD IG via Defense News and Breaking Defense; 71,000 projected without Mesquite; 140,000 aimed for December 2027); the IG named projectile metal parts "the limiting factor" (Mesquite $469m, none to spec; Scranton 15,000 of 35,000; Ingersoll ~10,000 of 15,000; Wilkes-Barre 21,000). Below: US TNT "entirely reliant on overseas sources" (Army, Repkon Graham KY plant, $435m ceiling), Nitro-Chem 18,000 t to a US buyer 2027–2029; nitrocellulose imported from France, the Czech Republic and South Korea, the Army's $500m+ in the Quebec propellant plant (19FortyFive); solid rocket motors from two makers (six in 1995), ammonium perchlorate from one US source, AMPAC ($100m expansion), binder second source 18–24 months to qualify (Breaking Defense, Govini); antimony 48% China (CSIS), China's US ban suspended to 27 January 2027 (Reuters, 24 Nov 2026). The brief's reading: the audited limit sat in the middle and the deeper layers are where the next limit is likely; Canada's nitrocellulose plant is the deepest step its money reaches. It stays at the level of firms and markets, with no technical detail of the products.
- **Tools for making pieces** (2026-12-01, after the author asked what the day's work had taught and what to add; he chose "decide for me"): **`scripts/new-piece.mjs`** (`brief|essay|theory|method|report <slug> --title --topic [--theory] [--news] [--file]`) writes a piece with every field the build requires and files its Library row (and, for a report, its research-index entry) by inserting text, never re-serialising the JSON; placeholders read `TODO:` and **the build fails on any content file or list that still holds one**. **The Library row's counts are now worked out by the build** (`articleCounts` / `derivedLibrary` in `build-content.mjs`): an article's `min` (the page's own rule: stated `words`, else words ÷ 200), `quotes`, `sources` (numbered Sources entries, else the record documents quoted) and `stat`, and a theory's "N propositions · K strong"; the typed values in `library.json` are ignored for those rows (51 articles had disagreed with their pages). **Advisory notes on every build, never failing it**: paragraphs of an essay or brief with a figure and no citation (`figureNotes`; exempt: section answer lines, the piece's labelled arithmetic or reading, illustrations) and the author's repeated corrections (`voiceNotes`: "X, not Y", defining by what a thing is not, prediction framing, talk of the site's own checking); `node scripts/build-content.mjs --notes` (or `--notes=<slug>`) lists them. **Follow-ups**: an article may carry `follow_up: "YYYY-MM-DD"` and `follow_up_note` (build-checked), and Admin's Waiting column shows a card for those due within two weeks or overdue (`followUps` in `site/pages/admin.ts`); the Stellantis brief (12 December) and the Bank of Canada brief (9 December) carry them. `tests/new-piece.test.ts`. Not built yet: "Run a method" buttons in the writing workspace.
- **Subscribable** (2026-12-01, the author's ask to make the site something people want to subscribe to; he chose "decide for me" from a growth plan): **follow by kind** as well as topic — Theories, Methods, News, Essays, Research, Proposals (`FOLLOW_KINDS` in `site/digest.ts`; kinds follow the sections: a brief is Research, a paper an Essay, `news: true` is News), as boxes on `/follow` (`?kind=` and `?topic=` preselect), stored in `pub_subscriptions.kinds` (migration 0074) and named in the consent sentence (`coverage`; `script.ts` computes the same sentence); feeds take `k=` and now carry methods and proposals; Methods and News heads link "Get … by email", and an article's email panel carries its topic. **The weekly email** is built from what was published (`followItems`, `nextDigest`: the past week before the first send, then from three days before the last send, never a piece an earlier email carried — `digest_sends.urls`) and **sent only by a button** (standing rule 4): Admin's "This week's email" card (`digestCard`, `digest-data.ts`) → `/admin/digest` preview (each reader gets only their picks) → `POST /op/admin/digest/send` (Resend batch, 100 a request, `sendDigests` in `lib/email.ts`; HTML and text, CASL footer added to both). **Nothing sends until `RESEND_API_KEY` and `MAILING_ADDRESS` are set** and canopticon.com is verified as a sending domain. Both are GitHub repository secrets the deploy pushes to the Worker (since 2026-12-03; before that the site read them and nothing set them); mail goes out from hello@canopticon.com. **`/privacy`** (`site/pages/privacy.ts`, footer and Follow link it): Cloudflare logs, Google Analytics through GTM, the list and its consent record, Resend; contact `PRIVACY_CONTACT` (hello@canopticon.com, which must be a mailbox that is read). **Support**: `SUPPORT_URL` in `layout.ts` is the author's Buy Me a Coffee page; empty until he gives it, and while empty no button shows (Follow rail, footer). `tests/weekly-email.test.ts`.
- **Easier to find and cite** (2026-12-01, the author's "do whatever you can do without me" after the growth plan): **tables as data** — every pipe table in an essay or brief is served as CSV at `/articles/<slug>/table-<n>.csv` (`site/datasets.ts`: `pieceTables` cuts them from the Markdown the page renders, under their section heading, with the italic caption md.ts reads; nothing after Sources), linked under the table ("Download this table (CSV)", `withTableLinks`, anchor `#table-<n>`) and described in the page's JSON-LD as a schema.org **Dataset** (`datasetsLd`, with a `DataDownload`), for dataset search engines. **`/news-sitemap.xml`**: a Google News sitemap of `news: true` pieces dated in the last two days, listed in robots.txt. **A public MCP server at `/mcp`** (`site/mcp.ts`): stateless Streamable HTTP, one JSON-RPC request per POST answered as JSON (GET says what it is with 405; CORS open), four read-only tools — `search` (plain word matching over every followable piece and coined term), `list_recent`, `read_page` (any public page through the site's own `.md` twin, fetched from this app with no cookies, so held and private documents stay unreachable; only `/articles/ /papers/ /theories/ /methods/ /proposals/ /probes/ /p/`), `get_method` (the SKILL.md). No model is called and nothing is stored. Named in llms.txt and on Follow's "For AI tools and agents" card. `tests/citable.test.ts`.
- **The angle, seven fields, tags, Checked, footer and About** (2026-12-01, the author's "all of it, in order" on the proposal artifact): **the site line** is `SITE_LINE` in `layout.ts` — "An independent research publication by Chris Telford: patterns given names, checked against the record, and turned into methods anyone can run." — used by the front masthead (smaller, three lines), footer, About, feeds, llms.txt and share descriptions. **Seven fields and open tags** (`content/fields.json`): Media & attention · Mind & learning · Health · Economy & markets · Politics & power · Work, tools & habits · Lab notes (Ancaster and Aldershot product research). Stored topics are unchanged; the build (`applyFields` in `build-content.mjs`) maps each piece's `topic` to its field (`overrides` by route move learning and decision pieces to Mind & learning) and turns the old topic into **tags** (`from[topic].tags`, "Canada" for the Canadian ones), merged with any `tags:` a piece names; it fails on an unknown topic. Everything downstream reads `topic` as the field. D1 uploads, workspace-published articles, subscribers' stored topics, Admin's topic choice, `/follow?topic=`, `/feeds/<old>.xml` and `/library?topic=<old>` map old names through `fieldOf` in the store. `/topics/<field>` is a field's page (its note, its tags as chips); `/topics/<old-slug>` 301s to its tag (`redirect`) or field; `/tags` lists every tag, `/tags/<slug>` is a tag's page and `/tags/<slug>/feed.xml` its RSS; reading pages show tags beside the field (`kindLine`, `.ktag`). Follow by email is by field; tags are never email boxes. **Follow** leads with four tiles — Everything, New theories, New methods, News — then "More kinds" folded, then fields, then the preview. **The Checked series**: front matter `series: "checked"` (build-checked; ten pieces so far: the temporary-support, 61-questions and four list checks, the AI forecasts, the budget, homelessness and subsidy-jump briefs), `/checked` (`site/pages/checked.ts`), a "Checked" link in each piece's kind line, in the footer and llms.txt. **The footer** has the site line and an email box, then Read · Use · Follow · The site (it groups sections by purpose, so `tests/structure.test.ts` checks it carries every section rather than the top bar's order). **About** (`site/pages/about.ts`, replacing `content/pages/about.html`): the site line as its heading, How a piece is built with one real chain (the Ajinomoto question → the buried bottleneck → AI data centres → the method → rearmament), What's here (eight sections, the fields and tags), Who writes it (#m-author: the bio draft the author approved to start), Use it (#use: follow, the MCP connector, the CSV tables and .md twins), How to cite (#cite); no "For machines" section. Contact is chris@canopticon.com (also the privacy contact). `tests/fields.test.ts`.
- **The cosign problem** (2026-11-30, the author's idea: someone against immigration who doubts the climate alarm never asks how population growth fits the government's emissions targets, because using the premise concedes it): a coined term in `terms.json` (`/concepts/the-cosign-problem`, symbol Cp, topic Canadian politics & power, Lexicon group "other") and its essay *The cosign problem: why people leave their best consistency arguments unsaid* (`content/articles/the-cosign-problem.md`, Essay, 9 sources). Definition: an argument from an opponent's premise, even one made only to show their position breaks it, is heard as endorsing the premise, so people leave sound consistency arguments unsaid. Prior work named: Locke's argument from concessions (*ex concessis*, via the SEP's Fallacies entry), *arguendo*, issue ownership (Petrocik 1996), the illusory truth effect (Hasher 1977), Lakoff on frames. Evidence: Feinberg & Willer 2015 (asked to persuade the other side, 74% and 70% wrote in their own side's values, 9% and 8% in the other side's, which persuaded better; "tacitly endorsing"), Isiminger & Giner-Sorolla 2024 (73% chose a ready-made reframed message; refusers cited staying true to their beliefs), Gamez-Djokic et al. 2026 (read through PsyPost). Examples on both sides (deficits and tax cuts, scripture and policy, markets and migration); the essay leaves open whether the immigration-and-emissions argument holds, and says no study tests the consistency argument itself and its remedies are untested.
- **Rebuild it is gone** (2026-11-29): a panel at the end of every piece asked the reader to write the argument back from memory. The author had agreed to the idea from his architecture report without seeing it, and on seeing it did not want it: he does not see the point of it, and does not want "you rebuild it" presented as part of what the site is. Do not bring it back, and do not describe the site as ending in the reader rebuilding anything.
- **Search and answer engines** (2026-11-22): the author is one entity on every page (`site/author.ts`: `AUTHOR`, `@id` …/about#chris, `SAME_AS` for an ORCID iD once there is one; hand-built pages' Person is mapped to it in `renderStatic`). `<title>` and the meta description are trimmed for a result page (`searchTitle` ~60 chars, keeping the part before a colon; `searchDescription` ≤160, at a sentence) while the heading and og:title stay whole. **`/theories`** (`site/pages/theories.ts`, and `/theories.md`) is the DefinedTermSet every theory's JSON-LD points to (`…/theories#set`); `/ideas` carries a CollectionPage + DefinedTermSet. Theories are in the feeds and `llms-full.txt` whole (`theoryMarkdown` in `feeds.ts`, also the `.md` twin), and the sitemap dates them by revision. Hand-built papers get `citation_*` tags and their `.md` link. Research documents deliberately get no `citation_*` tags: Scholar is for the theories, papers and articles, not ~120 commissioned reports. **Titles and descriptions are pinned across the sitemap** (2026-11-24, `tests/search-basics.test.ts`): no two pages share a `<title>` (a term's page is "X: meaning and origin", its paper keeps the name; two documents whose short titles collide keep more of the title, `cutTitle`), and a research document with no summary block is described by its first paragraph of prose (`firstProse`), never by "Research brief · topic". An idea or open problem whose source is a held document neither links nor names it (`ideaSourcePublic` in the store). An upload's `.md` twin is the site's own (`uploadedDoc`): one front-matter block, not two. **IndexNow for file-shipped pages**: `POST /v1/admin/indexnow?paths=` (default: every theory, paper and article), called by the deploy's last step with the content files that push changed (Access service token; never fails the deploy); needs `INDEXNOW_KEY` on the Worker.
- **Adding an article** means `node scripts/new-piece.mjs brief|essay <slug> …` (or adding `content/articles/<slug>.md` and a row in
  `content/library.json` by hand; the row's minutes, sources and stat are derived), then, once it is checked, `node scripts/build-content.mjs --mark-checked=<slug>` if it quotes or rests on the record, then deploying. The verbatim check runs at build.
  **An article need not stand on a research report** (2026-11-22, ESSAY-CONTRACT.md "Sources outside the record"): it may cite the published literature — plain quotation marks and `[n]`, a numbered `## Sources` list with DOIs — and `<q>` is kept for record documents only. With no receipts the page shows its source count instead of a quote count. Inline Markdown (`site/md.ts inline`) links `[text](/path)` within the site in place, and turns a bare `https://` address (a DOI in Sources) into a link; long addresses wrap (`.prose li, .prose p`), so a Sources list no longer widens a phone page. Research for articles and theories can be done in a Claude conversation, not only in the workspace.
- **To look at it:** `pnpm tsx scripts/look-site.mts <outDir> <width> <path…>`;
  to check every receipt lands: `scripts/check-receipts.mts`.
- **Email** waits on a mailing address (CASL): `lib/email.ts` sends nothing
  without both `RESEND_API_KEY` and `MAILING_ADDRESS`.
- **Admin** is `/admin` (`site/pages/admin.ts`, actions in
  `operator/routes/admin.ts` under `/op/admin/*`), **the desk of design
  handoff v3** (2026-11-08): on the left, **Your work** — one list of the
  conversations Claude has worked on (a status dot and one status line built
  from the drafts list — never a draft's text — `draftRow`), newest first,
  older ones and finished ones (live / saved / shown) folded in place under
  "N older" and "Done"; a conversation opened and never used is not listed.
  No projects on the desk and no second list page (`/admin/write` redirects
  to `/admin`) — two places to look, not four. Then **one composer** (`POST /op/admin/start`) that starts anything: Claude
  guesses whether it is an article, research, a claim to test or a document
  to read (`write/kind.ts`: plain rules, shown above the box before it
  starts, `make it [kind]` chips to switch; the same rules go to the page as
  `data-kinds`, and the route guesses with them when no script ran). Files
  added there are stored and held like any upload; a read finds its document
  from the file or the exact-enough title (`matchTitle`), else asks which.
  On the right, **Waiting for you**: one primary action per card and a ⋯
  menu (Review · Read it · Keep private · Remove); Read as and topic sit in
  a "Change how it is read" disclosure inside the Publish form; decided
  cards come back with the **Show decided** toggle (`?decided=1`). The head
  line says what waits, whether Claude is connected and this month's spend
  (conversations started this month, list prices). **One control system**
  in `site/styles.ts`: `.btn` Secondary, `.primary` tonal blue, `.sm`,
  `.warn`, `.ghost`, `.chipb`, `.attach`, `.toggle`, `.more` (`.d-btn` is
  the same control). **Processing runs in Admin** (2026-11-17): Publish queues a document
  (`enqueueProcessing`); Admin's left column lists what is queued, running, failed or renamed
  (`processingModel` in `site/admin-data.ts`) and, while Admin is open, `site.js` presses
  `/op/process/advance` one step at a time and paints each row in place — never reloading, so a
  half-typed message stays. Failed rows offer Retry and Start over; a pipeline rename offers Put it
  back and Keep. The old operator console, `/admin/workbench`, is gone: it 301s to `/admin`, and its
  renderers (`public/render/library/*` but `export.ts`), its model (`public/models/library.ts`),
  `/library.json` and the old poller (`process-live.ts`) are deleted. The old research engine's
  routes (leads, Dig here, readings) remain only because the old `src/public` document and search
  pages still reference them; they go with that cleanup. Published Admin uploads join
  every public list through `site/uploads.ts` → `setUploadedRows()`. On a
  phone the desk's two halves are tabs (Your work · Waiting).
  **Each conversation page is the same desk** (v3): a top bar (‹ back to
  Admin, the title, kind · quotation check · engine · cost, the actions);
  an orange **Not ready** bar with the first reason, the rest behind "more",
  and **Ask Claude to fix it** (a form to `/turn`; the page sends it through
  the live chat, `data-ws-ask`); the reviewers and sources as quiet bars;
  the chat on the left with `↳` suggestions above an empty box; the page on
  the right under its future address. `[data-ws-state]` wraps the whole top
  and is redrawn after every write.
  **While Claude works** (2026-11-08, `write/progress.ts`): a research turn
  emits `progress` events — the stage (Plan · Research · Write · Review ·
  Summary, from the body and who is at work), sections written of laid out,
  researchers and reviewers working, notes, pages read — true counts, no
  percentage; the page shows them above the composer with a clock and
  "usually 15–25 min" (the engine test's times, team engines only), puts
  "(3/6)" in the tab title and "✓" when done, warns before the tab closes
  mid-turn, and can notify. **Stop** (`POST /op/write/:id/stop`) sets
  `meta.stopAt`; the writer, every researcher and every reviewer end at
  their next step (checked at most every 4 s) and everything written and
  noted is kept. **A spending cap stops a message the same way**
  (`messageCapCents`: $1.50 on Workers AI — a report costs $0.40–0.60 —
  and $8 on Claude); "keep going" carries on with a fresh cap. The meter is
  trusted: Cloudflare billed $23.75 for the engine tests the meter put at
  ~$24 (2026-11-08). Runs of steps fold into one line with counts and
  "Steps ▾" (`logHtml`, and live in `site.js`). `done` carries a summary
  (`TurnSummary`: words, sections, flags, sources) drawn as a finish card
  with the top bar's enabled actions cloned in.
- **The workspace** is `/admin/write` (`src/write/`, `site/pages/write.ts`,
  actions in `operator/routes/write.ts`): a chat with Claude beside the real
  article page, the way Claude Design works. Claude (Opus 5.5, through
  Cloudflare's AI Gateway Anthropic pass-through when `AI_GATEWAY_ID` +
  `CF_AIG_TOKEN` are set — Unified Billing, no Anthropic key — else the
  Anthropic API with `ANTHROPIC_API_KEY`; `env.AI.run()` cannot carry tools
  or caching, so the workspace never uses it; `claudeRoute()`) reads the
  record through tools (list, search, read), writes with `write_draft` and
  revises one passage with `edit_draft`; every write is checked word for
  word in code (`write/check.ts`, the build's rule) and failures go back to
  Claude and show red in the preview. Clicking a paragraph flags it into the
  chat. Its instructions are `docs/blackbox/ESSAY-CONTRACT.md`, whole,
  compiled into the store — change the contract, change the drafter. Drafts
  and their conversations are D1 rows (migration 0065), append-only. It may
  quote public research and the operator's own published or waiting uploads,
  never a held or private document. It also **reads Chris's own articles and
  papers** (`ownWriting` / `ownWritingText` / `searchOwnWriting` in
  `write/sources.ts`), listed and labelled apart, never quotable —
  `sourceText` does not return them, so a `<q>` from one fails the check.
  The instructions open with **THE RECORD** (what the record holds; Claude
  can read it and change nothing; it reports what looks wrong without
  saying where to fix it). Thinking is `display: "updates"` (beta
  `thinking-display-updates-2026-08-18`): non-empty thinking blocks stream
  as `update` events and show in the chat as italic progress lines. Needs `ANTHROPIC_API_KEY` (a GitHub
  secret the deploy pushes to the Worker). **Publish** runs the build's gates
  (every quote word for word, every quoted or named document already public,
  a real topic) and copies the draft into a new `published_versions` row
  (migration 0066) — nothing overwritten; the site shows the latest version.
  Edits stay private until "Update the live article"; "Take down" keeps the
  address and every version. Live articles join the store as an overlay
  (`setPublishedArticles`, loaded with the uploads in `site/uploads.ts`), so
  the article page, Library, topics, feeds, llms.txt, sitemap and cited-by
  all read them; `storeVersion()` rebuilds the derived lookups when the
  overlay changes. A draft also downloads as `content/articles/<slug>.md`.
  **Reports go straight into the chat** ("Add files" or drop): each is stored
  and held in Admin exactly like an Admin upload, and named to Claude in the
  next message. **Claude proposes** concepts, open problems and key figures
  (`propose_entry`, `write/entries.ts`), each grounded in a passage checked
  word for word; you add one as written or rewritten (a person writes the
  paragraph, contract §1b–1c) or dismiss it. Added entries live in
  `record_entries` (migration 0067) and join the store's concepts, problems,
  figures and Library (`setRecordEntries`). **Each draft's system prompt and
  tools are frozen at its first turn** (`drafts.frame`) and resent byte for
  byte: Claude's reasoning is bound to the exact conversation, and a changed
  prompt or tool list mid-conversation fails the request on newer accounts.
  `thinking.block_binding: drop_block` is the safety net. Never edit a
  draft's stored messages. **Never read a conversation or a draft's kept
  pages in one query**: a research draft stores every page read (in its
  messages and in `research_sources`), and one query over all of it exceeded
  D1's CPU limit. Sizes come from covering indexes (migration 0072,
  `draft_messages.chars`) and the text is read ~2 MB and ≤90 rows a query
  (`batches` in `write/drafts.ts`); the drafts list never selects
  `body_md` or `frame`.
- **Engines: Claude or Workers AI** (`write/engines.ts`, 2026-11-04). Every
  conversation runs on one engine, chosen beside New article / New research
  (remembered as the default in `users.preferences.engine` — **only a
  Cloudflare engine is ever remembered**: the operator has no regular
  Anthropic credit, so Claude runs only when chosen for that conversation)
  and frozen in the
  frame at the first turn (`frame.engine`; absent = Claude; a conversation
  with messages but no frame stays Claude). **The default and the only
  Cloudflare engine on the menu is `team:flash`, the research team with
  V4.1 Flash reading and writing** — chosen by the second engine test
  (`ops/eval/2026-11-07-1920.md`): the only engine to pass all four tasks,
  $0.25–0.29 a full report in 14–23 minutes, 0 quotations not found. Flash
  alone ran out of time on two reports; V4 Pro was slow and Workers AI timed
  out on it three times running; both are off the menu (frozen
  conversations keep them). The same test caught a code bug: a rewritten
  section with its own `###` subheadings replaced only its first part (21%
  of one report repeated) — a section now runs to the next numbered
  section, its own subheadings become `####`, and repetition is on the bar
  (`repeatedShare`, ≤5%). Earlier engines:
  `@cf/deepseek-ai/deepseek-v4.1-flash-1017` (default, $0.30/$1.20 per M) and
  `@cf/deepseek-ai/deepseek-v4-pro-0813` ($1.32/$3.96). **Chosen by a
  head-to-head on 2026-11-07** (`/v1/admin/engine-try`, one full-depth
  question, 60 steps): V4.1 Flash 9,513 words, 45/45 quotations found, $0.18;
  V4 Pro 6,982 words, 39/39, $0.75, more careful with figures; GLM-5.3
  $3.17 for the same (retired to `TRIAL_ENGINES`, where a conversation frozen
  on it still resolves); Kimi K2.7, GLM-5.3 Flash and Qwen 3.8 fell short.
  **The engine test decides, not impression:** `write/eval.ts` holds the
  tasks (three research questions of different kinds and one article) and
  the bar in numbers; the "Engine test" workflow
  (`.github/workflows/engine-test.yml`, by hand only) runs every named model
  on every task through `engine-try?eval=N`, grades each and writes
  `ops/eval/latest.md` naming the cheapest model that passed everything. A
  new Workers AI model goes in `TRIAL_ENGINES`, through the test, and into
  the menu only if it passes.
  **The research team** (`write/team.ts`, `runTeam` in `agent.ts`; engine
  `team:flash`, the default — `team:deepseek` with V4 Pro writing is on
  trial): when the lead lays the report out, one researcher per section
  still short of notes (≤6 at once, 16 steps each, V4.1 Flash) searches,
  reads and notes at
  the same time — same tools, page store, allowance and word-for-word note
  check; notes filed under its section by code and added one at a time. The
  lead is told what each found and could not find, then writes from the
  notes. Researchers cannot write or start researchers; a revised outline
  does not re-send them in the same message. Their calls are counted at
  Flash's rates. **Every Workers AI request goes through a per-model gate**
  (`gate()` in `engines.ts`: 3 at once to start, halved on 3021, widened by
  one per four answers, max 6; retries 10–60 s with jitter, six times):
  live, about half of every team's researchers had died on the per-minute
  limit after ~105 s with no notes, and the writer silently redid their
  research. A stopped researcher is re-queued once and the stop is said in
  the chat. **Time, not effort, was the limit** (engine test 2026-11-08
  13:15, McLuhan and the thesis both stopped at 25 minutes with parts
  unwritten): researchers fired four to six long searches a step, spent
  the message's whole allowance in four minutes, two of five noted nothing,
  and the writer re-researched for twelve minutes with no searches left. So
  **each researcher has its own budget** (`RESEARCHER_SEARCHES` 8, two at a
  time, searching off for its last four steps; refused searches say what to
  do instead), is told at halfway with nothing noted to stop searching and
  note; **the review has a deadline** (`REVIEW_MS`, 4 min — the slowest of
  five had taken five, flagging nothing); and **past 14 minutes**
  (`WRITE_BY_MS`) the writer is told to write every remaining section from
  its notes, and the gap checkpoint is not said. **Re-run with the fix**
  (`ops/eval/2026-11-11-1054.md`): both pass in 20 minutes — McLuhan 9,692
  words, every researcher came back with notes (5–16 each, 69 in all), 14
  reviewer flags, 13 changed; the thesis 7,229 words, verdict "Partly
  supported", 47 notes; every quotation found; $0.57 and $0.52.
  **Reading those two reports found what the bar does not measure**
  (2026-11-11): the independence check counted every Internet Archive copy
  as one publisher (`siteOf` now unwraps `web.archive.org/web/…/` to the
  site copied — the thesis report's 12 sources came from 8 sites, not
  "about 4"); every heading was numbered twice ("### 1. 1. …" — `skeleton`
  strips the model's own number, and still finds a section written under
  the doubled heading); and **`writingProblems`** (advisory, told to the
  writer on every `write_section` and reported by `engine-try` as
  `writing`) lists Key Findings with no citation, figures in the TL;DR or
  Key Findings that the Details never give, and sources that are a
  database's record or a search (`api.openalex.org`, `?q=`) rather than the
  document. **Read against the record's own Airbnb audit** (3,400 words,
  ~15 named sources, no links): the thesis report argued better and was
  far better sourced, but said five facts five to seven times each, stood
  on 12 sources (3 from one agency, key papers as abstracts only), left
  factual sentences uncited and wrote "I" and "as Chris stated it". So:
  `writingProblems` also lists **facts said in three or more parts**
  (`repeatedFacts`: a salient figure or a five-word quotation), **Details
  sentences with a figure and no citation** (`uncitedFacts`) and **the
  first person or Chris's name** (`voice`; "we" in reported speech and
  "Part I" excepted), splitting sentences outside quotation marks
  (`splitSentences`); `RESEARCH_HOW` now asks for density, not length
  ("state each fact once… refer back"), section targets of ~100 words per
  expected note, fifteen-plus distinct sources from several institutions,
  the third person, and a citation on every factual sentence; and a
  paper's page under 8,000 characters (an abstract or paywall) comes back
  from `web_fetch` with **its free full text** where a keyless index knows
  one (`doiOf`, `openAccessCopy` in `finder.ts`: Semantic Scholar's
  open-access PDF, else Europe PMC). **The rubric**
  (`rubric`/`RUBRIC` in `research.ts`, from a survey of respected research
  writing — CRS and GAO reports, Cochrane, the Stanford Encyclopedia,
  Annual Reviews, plain-language standards; academic writing runs ~65–150
  words per citation, the record's Airbnb audit ~230 words per source,
  the thesis report ~600): words per distinct source ≤250, no publisher
  over a quarter of the sources, sentences averaging ≤25 words with ≤15%
  over 35, a TL;DR of ≤150 words, the case against ≥60% the length of the
  case for, no "clearly"/"undoubtedly", and cited sources read as under
  3,000 characters named. Told to the writer on every `write_section`,
  reported by `engine-try` and as the "How it reads" table in the engine
  test; advisory until it has been checked against a person's reading. The
  instructions say how sure on one printed scale (IPCC likelihood terms,
  GRADE verbs) and "state exactly what was tested". **First run with it**
  (`ops/eval/2026-11-11-2342.md`): McLuhan 9,692 → 5,718 words, 14 → 16
  sources, 670 → 340 words per source, sentences 30 → 22.5 words (33% →
  15% over 35), TL;DR 245 → 159, first person 8 → 0; the thesis 12 → 16
  sources, 574 → 387 words per source, facts said again 7 → 1, uncited
  facts 7 → 0, verdict "Unsettled" in the scale's words ("about as likely
  as not"). McLuhan fell to 7 quotations (bar 10): "quote sparingly" plus
  short, dense sentences meant paraphrase everywhere — the instructions now
  ask for two to four short quotations of each section's decisive words,
  the record's receipts. Re-run (`ops/eval/2026-11-12-0018.md`): McLuhan
  passes, 52 quotations all found, 5,362 words, sentences 23.8, TL;DR 135,
  nothing said again, no first person — but 10 sources (511 words per
  source, the bar 250): one run each, and runs vary; breadth is the open
  problem. **Breadth, first steps** (2026-11-12): **citation chasing** —
  every paper page read (it carries a DOI) comes back with its RELATED
  WORK: what it cites and what later work cites it, most-cited first, with
  open-access links (`relatedWorks`, `describeRelated` in `finder.ts`;
  `/v1/admin/paper?doi=` shows it live, with each source's raw status).
  **Keyless only — no key, no bill:** Semantic Scholar's graph, else
  OpenCitations (the open citation index) with titles from Crossref.
  OpenAlex was tried first and dropped: since 2026-02 it wants a key and
  meters use, and live it answered nothing (`ops/probe/paper.json`).
  and **each researcher needs three independent sources**
  (`RESEARCHER_MIN_SOURCES`): before its searching ends, a researcher whose
  notes come from fewer sites is told to find a kind it lacks.
  **The Record method, Phase 1** (2026-11-12, `team.ts`, `runTeam`): before
  the researchers go, **one cheap call names 4–6 perspectives** — stakeholders
  who would see the question differently — and which sections each bears on
  (`perspectivesPrompt` / `parsePerspectives`, STORM's idea; the defaults —
  agency, independent researchers, practitioners, those affected, another
  jurisdiction — stand in if it fails); each researcher's brief names its
  section's. **Saturate:** after the first round, a section whose notes stand
  on fewer than three sites gets one second researcher (`DIVERSIFY_STEPS`
  10, `diversifyBrief`: the publishers it already has, find others); finding
  no new source is the stop, and the writer is told the section stands on
  what it has. **The evidence may revise the outline once**: the team's
  report invites it, new sections get researchers (`MAX_DISPATCHES` 2), and
  `outlineMoves` refuses a revision that would move or drop a section with
  notes (notes are filed by number — rename in place, add after the last).
  Neither a second round nor a re-dispatch starts past nine minutes
  (`SATURATE_BY_MS`). **Phase 2, the evidence checks** (`write/evidence.ts`,
  no model, nothing billed; advisory, told to the writer on every
  `write_section`, reported by `engine-try` as `evidence` and as "What the
  evidence carries" in the engine test): every cited sentence of the Key
  Findings and Details is checked for **a figure not on any page it cites**
  (naming the listed source, or the page read and never noted, that does
  give it — a figure on no page at all is `figureProblems`'), **certainty
  above its evidence** (the IPCC scale's top terms or GRADE's strong verbs
  resting only on news, preprints, encyclopedias or other pages, or on one
  publisher), and **Key Findings on one publisher**. A source's kind —
  official, systematic review, peer-reviewed study, university or scholarly
  page, book, preprint, news, encyclopedia, other — is read from its address
  and title by plain rules (`sourceKind`), and the cited sources are counted
  by kind. **First run of Phase 1** (`ops/eval/2026-11-12-0956.md`): both
  pass, 18–21 min, $0.96; perspectives named real stakeholders; but eight
  of eleven first-round researchers died on Workers AI's **3040 (capacity
  exceeded) and 8005 (internal error)** and their retry, started at once,
  failed again — so `workersStep` now waits out 3040 like the rate limit
  and retries 8005 twice, and a stopped researcher waits 20–40 s
  (`RETRY_AFTER_MS`) before its second go. **Re-run with the fix**
  (`ops/eval/2026-11-12-1106.md`): no researcher stopped, all ten came
  back with notes, both pass in 20–21 min, $1.24; McLuhan 5,846 words, 46
  quotations, 13 sources (the second round ran for two sections); the
  thesis 6,791 words, 53 quotations, 19 sources (14 before), "said again"
  7 and sentences 28.9 words — runs vary. 0 figures off their cited page,
  0 certainty above its evidence. Words per source 426 and 341 against a
  bar of 250: breadth is still the open problem. That run also tuned the
  checks: Open Journal Systems paths (`/index.php/<journal>/article/`) and
  small journals' hosts count as studies, IZA/CEPR papers as preprints,
  and a Key Finding that names its source ("Logan and Iseri state…",
  "per Statistics Canada", "Wolfson concludes") is not flagged as resting
  on one publisher (8 → 2 and 6 → 3 on that run). **Breadth, pushed**
  (2026-11-12): a section needs **four** independent sources
  (`RESEARCHER_MIN_SOURCES`, was three — so the second round runs below
  four); **one page gives a section at most three notes**
  (`MAX_NOTES_PER_PAGE`; the fourth is refused with where to look instead;
  notes in one step are checked in order, so a failed note takes no slot);
  and the team's report tells the writer **length follows the evidence**:
  the notes' source count × 250 words (`WORDS_PER_SOURCE`) across the
  Details, thin sections short and saying what is missing. **Measured**
  (`ops/eval/2026-11-12-2128.md`): sources 13 → 22 and 19 → 26, words per
  source 426 → 253 and 341 → 231 (the bar 250), 67 and 52 quotations all
  found, 19–21 min, $1.15 — the per-page cap moved researchers to other
  pages, though the thesis's went to other pages of the same publishers.
  **A voice, not a site, is the unit of independence** (`voiceOf` in
  `evidence.ts`): for a study, preprint, review or book each work is its
  own voice (a journal publisher, NBER, SSRN or arXiv is a platform for
  independent authors), for anything else the site is (an agency's or an
  outlet's pages are one voice). Used by the independence check's
  publisher groups, the per-section source count, the evidence checks and
  the rubric's top publisher — on that run, seven NBER papers by different
  economists had made a 26-source thesis "about 5 independent" (about 12
  now; the rest share long runs of wording). Attribution also reads "X
  also claimed", "Tyler's critique", "the McLuhans' own words". **The editing
  pass** (a checkpoint in `nudges`, said once a message): when every part
  is written and the message is under 20 minutes old (`POLISH_BY_MS`),
  `polishList` turns the rubric and the writing checks into what to fix —
  sentences over the average or too often past 35 words, facts said in
  three or more parts, a long TL;DR, uncited figures, the first person,
  empty certainty words, a short case against — and asks for one
  `edit_draft` pass with no new research (live, a finished thesis had all
  of these reported after each section and none fixed). **It cannot be
  skipped** (engine test `ops/eval/2026-11-12-2322.md`: both pass, $1.05,
  the thesis's facts said again 9 → 0 and about 16 of 24 independent, but
  its sentences averaged 33 words and no edit was made): a finished report
  the checks still fault, whose writer tries to end, gets the list once
  more as its own message (marked `FROM_CHECKS`) and one more turn; the
  chat shows "Editing pass: N things the checks still find". `engine-try`
  reports what is left as `polish`, the engine test as "Still to fix".
  Text the code adds — checkpoints beside tool results, the editing pass —
  shows in the chat as an activity line (`transcript`); it had shown as if
  Chris had written it. **How this was
  researched** (`write/method.ts`, Phase 3's first receipt): Save to
  Admin appends a section in counts code made — pages read in full,
  passages noted (each checked word for word), sources, publishers and
  about how many independent, sources by kind, quotations found word for
  word, reviewer flags and how many changed since, the thesis method, and
  that language models made it from free and open sources. A check that
  did not run is not mentioned; it carries no address, so "shares sources
  with" is unchanged. Published with the report on Publish. **Then the reviewers** (`runReview`, once per conversation,
  when the last Details section is written): one per section (12 steps,
  Flash) reads it against its notes and every note from a source it cites,
  searches for counter-evidence (noted like any evidence), and `flag`s a
  sentence as unsupported, overstated, counter or missing — a flag whose
  sentence is not in the section word for word is refused and counted. The
  writer is given every flag to fix before the summary; `meta.review` keeps
  them, and the workspace shows each with "changed" / "not changed" since
  (private, never published). Not yet on the engine-test bar: reported as a
  column until a hand-checked sample says how far to trust a flag. **Beside
  the reviewers, the support check** (`write/support.ts`): every cited
  sentence of the Details gets one calibrated yes/no from Cloudflare's Clef
  decision model (`@cf/cloudflare/clef-flash`, ~$0.04/M input, ~160 ms a
  call; answers `{type:"noul", noul: p}`) — "do the passages noted from the
  sources it cites state it?" Live probe: 0.69 and 0.89 for two supported
  sentences, 0.06 and 0.04 for two that added a claim. Below 0.2, and not
  already flagged, it goes to the writer as unsupported. `engine-try`
  reports the distribution (and every sentence with `full=1`) for
  validating it. **The independence check** (`write/independence.ts`, no
  model): when the reviewers run, the cited pages are compared for long runs
  of identical wording (twelve-word runs, six or more shared, across
  different sites — copies, or one origin) and grouped by publisher (several
  pages from one site); the writer is told which sources to count once,
  `meta.sources` keeps "N cited · about M independent" with the groups, the
  workspace shows them, and `engine-try` reports them. The record's own
  warning, mechanised. `POST /v1/admin/ai-run {model, input}` makes one raw
  Workers AI call, for learning a new model's shape live. **`team:flash2`**
  (trial): researchers and reviewers alternate V4.1 Flash and V4 Flash 0731,
  each with its own per-minute limit.
  Workers AI calls carry `x-session-affinity` per conversation — without it
  the cached prefix (≈94% of input, billed at ~2%) is not reused. Research on
  Workers AI gets 100 steps (Flash used all 60). Two of six models cited their
  note numbers as source numbers: `list_notes` now leads with "cite as [n]"
  and every write reports citations past the Sources list
  (`citationProblems`, also a Save problem). Every research write also lists
  **figures found in no page read** (`figureProblems`: three-plus digits or a
  decimal, separators ignored, years skipped — advisory, since a page may
  say "$1,900 million" for "$1.9 billion"), and a **gap checkpoint** (once,
  when the Details are written and the summary is not) asks for targeted
  searches before anything is written down as unpublished — live, Flash
  called uptake figures unpublished that two provinces had published. Same loop, instructions, tools and checks: the
  stored conversation stays Anthropic-shaped; `workersStep` converts it to the
  OpenAI chat format (`toChat`/`toFunctions`) and the reply back (`fromChat`).
  The web is our own tools there: `web_search` through Cloudflare's Web
  Search (`env.AI.websearch`, beta, billed on the Cloudflare account) via the
  gateway named in `SEARCH_GATEWAY_ID` (wrangler.toml, "canopticon-search").
  **Free by default — research never needs a bill or credits (2026-11-08):**
  `webSearch` asks Cloudflare's Web Search only when its gateway exists and
  can bill (a 402 / "credit balance is zero" turns it off for ten minutes);
  otherwise the **free source finder** (`write/finder.ts`) answers — GDELT
  news (three months), Crossref papers and reports, Europe PMC, Wikipedia
  and Open Canada data, keyless, asked at once, each result labelled. No
  general web search is free anywhere, so the Workers AI frames add
  `FREE_SEARCH_HOW`: fetch the authoritative source directly, follow the
  links a page lists (`pageLinks`: reports, PDFs and data first, at most 30,
  returned with a fresh read but never kept — the kept text is what
  quotations are checked against), cite Wikipedia's references, not
  Wikipedia. Cloudflare's Web Search needs prepaid AI Gateway credits
  (with auto top-up) — optional. **Measured on free sources only**
  (`ops/eval/2026-11-08-*.md`): all five tasks passed — 7,000–8,500-word
  reports, every quotation found, the thesis "Partly supported", $0.38–0.53
  a report. In that run the model also fetched DuckDuckGo, Bing and Brave
  result pages directly when search was thin; `web_fetch` now refuses
  search engines' result pages (`isSearchEnginePage`), since automated
  querying breaks their terms. **Second free run with that block**
  (`ops/eval/2026-11-08-0138.md`): 3 of 5 passed — the McLuhan report fell
  to 2,038 words and pharmacare ran out of time. Cause: researchers made
  ~100 long, quoted searches per report that the keyword sources could not
  match, and read little. So the finder now sends keywords (`keywords`: no
  quotation marks or operators, eight words) to the keyword sources, adds
  Semantic Scholar, the Internet Archive and Open Library (books, all free,
  keyless), the instructions say "short keywords, read early", and on
  Workers AI the web allowance is 100 searches and 100 reads a message
  (`WORKERS_WEB_LIMIT` — fetching is free there; Claude's stays 80; 160
  let the writer re-research until the report ran out of time). **Bug the
  third free run caught** (`ops/eval/2026-11-08-0240.md`, 1 of 5): a section
  written with its own `## ` heading made the closing cut there, and four
  written sections vanished from a report that said it was complete. A
  section's own `#`/`##`/unnumbered `###` headings now become `####`, and
  the closing is placed only after the last numbered section. **Fourth free
  run, with that fix: all five passed** (`ops/eval/2026-11-08-0337.md`,
  6,100–8,200 words, every quotation found, the thesis "Unsettled",
  $0.39–0.58, 19–24 minutes, no search-engine pages). **More sources,
  routed** (`route` in `finder.ts`, no model): every search asks a core
  (GDELT, Crossref, Semantic Scholar, DOAJ open-access journals, Wikipedia)
  plus the specialists the question's words call for — Europe PMC (health),
  Open Canada (Canada), World Bank documents (economy, development), arXiv
  (computing, AI, science), the US Federal Register (US rules), the
  Internet Archive and Open Library (books, ideas); none claimed → Canada
  data and books. A page gone, moved or refusing us is read from the
  Wayback Machine's copy (`waybackCopy`) and kept and cited at the
  archive's address. `/v1/admin/finder?q=…&all=1` (or `&only=a,b`) asks
  each source live and reports what it returned or why it failed — live
  2026-11-08, all answered except Semantic Scholar (429 on its shared
  keyless pool) and GDELT, which takes ~19 s against ~2 s for the rest. So
  **news is its own tool**, `news_search` (`NEWS_TOOL`, GDELT, 30 s),
  called for recent events only; `web_search` no longer waits for it.
  (Frames frozen before this keep `web_search` without news.)
  **Cloudflare only — no Brave, no third-party bills (2026-11-07):** the
  gateway had never been created, so every search had fallen through to
  Brave until its credits ran out. Brave is gone from the code (workspace,
  the retired crawler, answer-lead) and its keys are deleted from the Worker
  on deploy; the deploy creates the gateway when it is missing
  (`deploy-api.yml`, "Make sure the search gateway exists"). Never `AI_GATEWAY_ID` for this: that
  also moves the processing pipeline onto Claude (`preferredProvider`);
  `web_fetch` through `fetch` + `env.AI.toMarkdown`, 40,000 characters at a
  time with an offset, every page kept in `research_sources`. Measured spend
  before this (`/v1/admin/spend`, 2026-11-04): $72 recorded over 14
  conversations, research $68.62, more than half of it Claude cache writes —
  hence also `max_content_tokens` 60k → 30k on Claude's web_fetch.
  **A third Anthropic engine**, `claude-sonnet-advised`: Sonnet 5.5 runs the
  conversation ($2/$10) and consults Opus 5.5 through the advisor tool
  (`advisorTool`, beta `advisor-tool-2026-03-01`, 2,048-token cap, advisor
  caching on) — frozen into the frame's tools like the rest. Cost is counted
  by `claudeUsage`: the engine's rates, advisor iterations at Opus's, and $10
  per thousand web searches; **usage is saved after every step** (the
  operator's bill was ~$100 against $72 recorded: turns cut off by errors
  were never counted). Context editing clears rarely and in bulk (trigger
  500k, `clear_at_least` 200k): every clear rewrites the cached conversation.
  "Test the connection" also tries Sonnet with the advisor. **Claude's cache
  is one hour** (`ttl: "1h"` on the system block, the request and the
  advisor; writes priced at 2× input): the operator reads for longer than
  five minutes between messages, and each reply after that re-bought the
  whole conversation. **The previous request's end is marked as a cache
  breakpoint** (`markPreviousEnd`, in what is sent only): automatic caching
  looks back ~20 blocks, and one research step adds more (two per search or
  page read), so the previous entry was missed and the whole conversation
  re-written — the likely source of the 8.2M tokens of cache writes.
  **Loop hygiene (2026-11-05 audit):** a page is read once (`byUrl`, served
  from what was kept, no allowance spent); kept pages load once per turn
  (`ctx.kept`); read-only tools asked for together run in parallel; Claude's
  web allowance is counted per message and a spent allowance is said in the
  next tool result; on Workers AI `toChat` sheds old page reads in batches of
  eight past 800k characters, a `finish_reason: "length"` reply is
  `max_tokens`, `_unreadable` arguments get a plain message. Straight
  quotation marks open/close only at word edges (`reportQuotations`), and a
  failed quotation comes back with the page's nearest words
  (`nearestPassage`). `edit_draft` takes several passages (`also`, all or
  none) — live conversations had made up to 24 single-passage edits, each a
  full model call. Claude's search is `web_search_20260318` with
  `response_inclusion: "excluded"` (results its filtering used are not
  carried: 0.3–1.6M characters per conversation). `/v1/admin/turns` reports
  how conversations behaved (counts only).
  **Research writes from notes, section by section** (`write/notes.ts`,
  migration 0073 `research_notes`, new research conversations): the model
  lays the report out with `write_outline` (Details sections with target
  lengths), notes each passage it will use with `note_evidence` (checked word
  for word against the kept page when made — refused with the page's nearest
  words otherwise — and numbered in code), reads them back with
  `list_notes`, and writes each part with `write_section` (a section number,
  "summary", "closing"); the Sources list is rebuilt from the notes on every
  write, so citation numbers never drift. `write_report` is gone from new
  research frames. With notes kept, pages leave the model's view sooner:
  Claude clears at 250k (≥120k, keep 6), Workers AI past 300k characters.
  `reportProblems` lists parts still to write. **Checkpoints in code**
  (`nudges` in `agent.ts`, said once a message in the next tool result): no
  outline after the second step → write_outline now; six pages read and
  nothing noted → note first; outlined, nothing written, and sixteen pages
  read or fifteen notes or twelve steps → write (live, it had taken 45
  notes from 9 pages and not written). Live, DeepSeek otherwise read twenty pages chasing one figure
  and never outlined or noted.
- **Is Claude connected?** `/admin/claude` (`site/pages/claude.ts`,
  `write/connection.ts`): which settings are present (never their values) and
  "Test the connection" (`POST /op/admin/claude-test`) — one small call with
  the workspace's own model, betas and declared web tools. **An Anthropic key
  can be pasted there** (`write/stored-key.ts`, `operator_secrets`, migration
  0071): stored AES-GCM-encrypted with a key derived from `SESSION_SECRET`,
  tested at once (a 401/403 key is not kept), never shown again beyond its
  last four characters, loaded into a one-minute per-isolate cache on every
  `/op` request and signed-in page. Route order: AI Gateway, then the pasted
  key, then the `ANTHROPIC_API_KEY` secret (`claudeRoute`, `anthropicKey`).
- **Research** is the same workspace with a research draft ("New research";
  `write/research.ts`): Claude (Opus 5.5) checks the record, then searches the
  web and reads whole pages with Anthropic's server tools (`web_search`,
  `web_fetch` — fetch is `allowed_callers: ["direct"]` so every page comes back
  to us), and writes a report in the record's shape (TL;DR, Key Findings,
  Details, Open questions, numbered Sources with links). **Every page read is
  kept** in `research_sources` (migration 0069; PDFs through
  `env.AI.toMarkdown`) and **every quotation in the report is checked against
  those pages** on every write (whitespace collapsed, nothing else forgiven).
  **Depth, not brevity**: the instructions ask for a document of record at
  the record's own depth (median ~4,500 words, thorough ones 7,000+, no cap,
  never padded, usually ten or more sources read in full); research gets 60
  model calls per message (`RESEARCH_STEPS`; articles 24, reads 80) and every
  call may output 128,000 tokens, the model's maximum. Web allowance: 80
  searches and 80 page reads (`SEARCH_LIMIT` / `READ_LIMIT`, `max_uses`, per
  request); a `max_uses_exceeded` result is said once in the chat ("reply
  keep going"), and each research turn ends with what it spent ("This
  message: N web searches · M pages read"). Frozen with the frame, so only
  new research drafts get a changed allowance.
  "Save to Admin" sends the finished report through `createAndExtract` as a
  waiting upload (`origin: workspace-research`); it publishes there on
  Publish. Saved again under the same title it is **"Update in Admin"**:
  the new copy replaces the one still waiting (a published one is kept and
  the new copy is a new document); a new title in the same conversation is
  a new document (`meta.savedAs` / `savedTitle`). Once saved, **"Write an
  article from this"** starts an article draft seeded to read the saved
  report first (`reportBrief`, `meta.articleDraft`). A research conversation
  cannot write articles, and its instructions say to send Chris to that
  button rather than paste one into the chat. Fetched pages are sources, never content: nothing in
  `research_sources` is published. Context editing clears old tool results
  past 300k tokens; the kept pages remain. **This replaces the old research
  engine (`graph/lib/deep-research.ts`, `/op/research`), which is retired
  once the new one has produced real reports.**
- **Test a thesis** (2026-11-08; "Test a thesis" beside New research): a
  research conversation with `meta.mode = "thesis"`, whose frame adds
  `THESIS_HOW` (`write/research.ts`) to the research instructions — frozen
  like the rest. The claim is sharpened into one testable sentence; the
  outline is fixed: the thesis stated precisely, the strongest case for,
  the strongest case against (with alternative explanations), the crux,
  and what would change the conclusion — so the team's parallel researchers
  argue opposite sides by design, and the reviewers and support check
  test both. The TL;DR opens with **Verdict: Supported / Partly supported /
  Not supported / Unsettled**, confidence and the crux; sources are weighed
  for independence, not counted. Everything else is research: notes, every
  check, Save to Admin. The engine test's fifth task is a thesis
  (`verdictOf`; no verdict line fails the bar).
- **Deepen** (2026-11-08; "Deepen (free)" and "Deepen with Claude" on any
  written report): `POST /op/write/:id/deepen?with=free|claude` opens a new
  research conversation (`meta.mode = "deepen"`, `deepenFrom`) on the
  research team or on Sonnet advised by Opus, with the report, its notes
  (in order, so source numbers hold) and every kept page copied in —
  nothing fetched twice, every quotation still checks. Its first message
  (`deepenBrief`, sent once) is the loose ends found in code: the report's
  open questions, the reviewers' and support check's flags, and sources that
  echo one origin. `DEEPEN_HOW`: choose the three to six that matter, research
  them, revise in place (keep what is sound; a thesis keeps its verdict line
  unless the evidence changes it), and say in the chat what was added,
  corrected, overturned and still open. Cheap first draft, paid polish only
  where it counts.
- **Read it** (`docs/read-it.md`; `write/read.ts`, `site/pages/read.ts`,
  `operator/routes/read.ts`): a button on Admin's upload cards and on the
  signed-in document page. It opens a read draft (kind `read`) whose first
  message the page sends once; Claude (Opus 5.5) reads the document whole and
  notes cards with `note` and `pitch`. Every span is located in the document
  in code (`locateSpan`: exact, then whitespace, then emphasis — nothing else)
  and the document's text is what is stored; a miss is dropped and counted on
  the receipt. Key Findings, Caveats and question headings are taken first
  with no model (`shapeOf`). Roles: only findings and reasoning are evidence.
  A pitch the document already states is refused (contract §3 rule 11); proof
  is counted in code, 0 never shown, under 8 thin. Cards are kept or
  dismissed in the workspace's right pane; a dismissal is remembered in
  `read_ignores` forever. `reads` is the receipt (migration 0070). One read
  per document; pressing again opens it. Nothing a read finds is public until
  **"Show on the page"** (`reads.status = 'shown'`; "Take it off" undoes it):
  then the kept figures replace the page's picked key figures, and "What it
  finds", "Questions it answers" and "What it leaves open" follow the body
  (`site/pages/evidence.ts`, overlay `setShownReads` → `shownRead()`, loaded
  with the uploads; never for a held document). Never public: possible
  articles, advice and premises, the about-the-author flag, and the
  document's own Key Findings / Caveats bullets (already in the body).
  **"Write this"** on a possible article starts an article draft seeded with
  the thesis and its passages (`pitchBrief`, `drafts.meta.seed`, sent once on
  arrival). Admin cards show each read: date, kept, dropped, on its page. A
  kept **coined name or open problem** joins Ideas from the board with the
  paragraph the author writes there (`/op/read/card/:id/idea` → `addEntry`,
  the workspace proposal's gates). A shown read's kept **figures and open
  questions** also join the Library, search and topic lists
  (`keyFigures()` / `questions()`), each linking to its passage.
- **The record linking itself** (`site/links.ts`, no model anywhere): a
  document's text links, in place, the subjects it shares with other
  documents — the typed graph's subjects as a vocabulary
  (`graph/lib/crosslinks.ts subjectVocabulary` filtered by
  `isLinkableSubject`: at least two words and 8 characters; never a person,
  organisation, institution or place; no dates, no "The X", no news outlet or
  journal — rules set against the live vocabulary), two documents sharing one
  when **both texts carry the phrase** word for word (or its plain plural), on
  ≥2 and ≤ a tenth of documents (`linkIndex` in `content/store.ts`: a
  word-and-pair index, built once per isolate, ~0.3 s; live: 189 phrases, 87
  of 123 documents). Not the graph's own document links:
  entity resolution keeps one node per subject on the first document that
  named it, so only 2 of 6,175 subjects were "on" two documents (measured
  live 2026-10-14). One link per phrase and per destination, at most 12; the
  concepts it names (`conceptsNamedIn`; the concept page lists them back as
  "Where it appears"). After the body, **Elsewhere in the record**: a
  question it leaves open that another document answers, and a figure
  another gives for the same measure (`answeredElsewhere`,
  `measuredElsewhere` — matched by shared terms, which are shown; figures
  need shown reads). Loaded with the uploads overlay, so a page view runs no
  query; destinations are checked at render (never held). Live check:
  `/v1/admin/links` through the probe (vocabulary, phrases shared, documents
  linking out, links to held documents — always 0 — and build time).
- **Shares sources with** (document rail): other public documents citing the
  same pages — `sharedSources()` in `content/store.ts`, a query over the URLs
  each cites (store research + published uploads via `setUploadedSources`),
  newest first, never ranked by count. Two documents "agreeing" may be one
  upstream page echoing; this makes that visible.

---

# THE PRIMARY PRODUCT — the record

> **`docs/the-record.md` is the product definition; `docs/HANDOFF.md` is where
> the build stands; `docs/DESIGN-BRIEF.md` is the briefing for the redesign;
> `CHANGELOG.md` says what changed when; `docs/README.md` says which
> documents are current and which are history.** This file is the engineering source of truth and is
> being brought into line with them (2026-09-24).

**A research record that compounds — a mind you can cite.** Drop a `.md`,
`.txt`, `.pdf`, `.docx` or `.zip` on `/library` and it is live at `/p/<slug>`
at once — upload *is* publication. Then the pipeline reads it, one step per
request while the library tab is open, and the record says what it noticed:
contradictions, unsourced figures, open questions, **bridges** (a subject
shared by documents filed under different sections), and the operator's own
**readings**. Each is a button that starts research; the brief it produces is
a child of the document that raised it. Two kinds of thing get published:

- **Research** — a primary document, kept whole. Indexed at `/research` and
  under its section hub `/research/<section>`.
- **Essays** — arguments written to the convention below. Indexed at `/essays`.
  A model may *draft* one from a reading; the draft is a labelled file the
  operator rewrites and uploads under their own name.

```
UPLOAD ──▶ pieces row (published) ──▶ /p/<slug>
             │
             ├─ pipeline: title → digest → findings → passage → section → og → index → done
             │            (graph/lib/processing.ts, one step per POST /op/process/advance)
             ├─ /p/<slug>.md · JSON-LD · /sitemap.xml · /llms.txt · /llms-full.txt · /feed.json
             ├─ /q/<id>      verified quote receipts (readings are quotes too)
             └─ /search      "Ask the record": passages with receipts, then documents
```

**The goal is citability** — by people and by answer engines, with the
provenance intact. `docs/the-record.md` §1b names this NEO.

## The essay convention

An essay is a Markdown file. Its shape *is* the page's shape — the table of
contents, the section anchors, the Q&A structured data and the source links
are all derived from it, and **nothing calls a model at any point.**

```
# Title
A one-line dek.

A summary paragraph that stands alone.

## A question ending in a question mark?
The answer, in the first sentence or two.
Supporting paragraphs after that, citing sources as [1].

## Sources
1. Author. Title. Publisher, 2026.
```

An upload is classified as an essay when a majority of its `##` headings are
questions — that contract is exactly what the essay template and the FAQ
markup need. `packages/api/src/lib/essay.ts` is the parser, the classifier
and an advisory lint (opening paragraphs over 70 words, uncited sources).
**The lint never blocks a publish.** Notes are stored in the piece's metadata
and shown in `/library`.

## Questions are a worklist, not a page type

Tried and cut back. Questions ARE extracted from documents and they do merge
across them — but they get **no public URL**. They live in `/library` as the
operator's research queue: a question the documents provoked, with what is
missing attached, which is a far better research prompt than a topic.

Why the public pages went, having been built:

- **The evidence graded them moderate.** The commissioned research put
  *statistics with a named source and date* top (GEO, 3 of 9 tactics) and
  *question + sourced answer* only moderate. The spine was built on the weaker
  finding.
- **They compete with the documents.** Retrieval is passage-level, and a
  site's own pages displace each other rather than compounding. 50 dense
  documents are already bags of citable passages; a 2-4 sentence answer page
  is thin beside a 45KB dossier and takes queries from it.

**Find patterns across the corpus; never let repeatability be the mechanism
that decides what matters.** Cross-document detection is most of why extraction
exists. But frequency is a tally standing in for a quality judgement, and a
question worth chasing is worth chasing the first time it is asked. It is a
especially bad proxy here: the documents are the operator's own research
output, not independent sources, so three of them "agreeing" may be one
upstream page echoing three times. The queue is therefore ordered recent-first
— a list order, not a ranking.

The signals that ARE about quality are not counts: sources contradicting each
other, a figure carrying a named source and a date, and the corpus raising
something it cannot answer.

What survives publicly is on the document's own page and creates no new URL:
the **lead passage** (selected verbatim, never composed) and the **findings**
block.

`/numbers` was built and removed for the same reason `/answers` was. An index
of every verified figure is the strongest-evidenced primitive *on paper*, and
it did not survive contact with this corpus: the documents span media theory,
public health, housing, polling method and carbon finance, so one global list
stacks an overdose statistic beside a mortgage rate and asks a reader to make
sense of it. It was also a second copy of findings that already render beside
the thing they are about. **Two derived indexes built, two removed — the
pattern to notice is that a page the evidence supports in the abstract can
still be incoherent for the reader this corpus actually has.**

## Standing rules — non-negotiable## Standing rules — non-negotiable

1. **Verification is mechanical, never vouched for.** Every published quote
   is checked as a literal substring of a stored source, with its byte offset
   recorded, by code — not by an operator's say-so. Quotes that fail are
   dropped. `/q/<id>` is the public receipt.
2. **Nothing publishes without Publish** (since 2026-10-11, the Black Box
   Admin page; this replaces "upload is authorization"). A file dropped on `/admin`
   is read, sorted by its shape (`lib/sort-upload.ts`: research, paper,
   article, or personal — held private) and waits as working-material. One
   button publishes it; the pipeline and IndexNow run then, not on the drop.
   Every decision has an Undo except Remove.
3. **Nothing is written twice.** A page, its `.md` twin, its JSON-LD, the
   sitemap, `llms.txt` and the feed are all generated from one query over one
   table. They cannot drift apart because there is only one of them. New
   surfaces go in `public/machine.ts`, not into a second renderer.
4. **Nothing runs unattended.** The cron is disabled (`packages/api/wrangler.toml`:
   `crons = []` — commenting the block out did NOT remove the deployed
   schedule, which ran every two minutes until 2026-11-07; the handler also
   returns at once unless `CRON_ENABLED = "1"`).
   Work happens when a person does something. If you need a queue drained,
   add a button, not a schedule — an idle site should cost nothing.
5. **AI output is an input artifact, never a function.** Nothing calls a model
   at render time. If a model wrote something, it was frozen into a row first.
6. **Say what is true.** If a date is unknown, the page says so. If extraction
   only read part of a document, don't imply full coverage. An honest gap
   beats a confident guess — this is a record.
7. **No JavaScript required to read.** Every public page server-renders
   complete. A crawler that runs no JS must see everything a reader sees.

## The prioritisation function

> **Would I publish something here today, and would it be a pleasant ten
> minutes?**

Then: is it findable, is it quotable, does the provenance survive? A green
test suite answers none of those.

## What's built

`packages/api` — its own Worker, own D1 (`canopticon`), own R2, own Vectorize.

**Public** — `public/routes.ts` (every public route) · `public/layout.ts`
(the shell: head, OG/canonical, nav, footer with the trust line, mailing-list
form) · `public/machine.ts` (JSON-LD, the `.md` twin, APA/BibTeX, llms.txt,
feed) · `public/data.ts` (all piece queries) · `public/styles.ts` (one
stylesheet, served at `/styles.css`) · `public/render/` (`indexes.ts`,
`front.ts`, `about.ts`, `piece-template.ts`, `markdown.ts`, `receipts.ts`,
`quote-receipt.ts`, `search.ts`, `investigations.ts` — which is `/library`).

**Retired rooms redirect, never render.** A sweep on 2026-09-23 found six
routes still resolving as full pages, none linked, each describing a part of
the product that no longer exists — and `/how-it-works` printing six stat
tiles that read `undefined`. Now: `/how-it-works` → `/method`,
`/investigations` and `/patterns` → `/research`, `/watchlist` → `/library`,
`/videos` → `/`, and the `/op/design` prototype is unmounted. Their renderers
stay in the tree, unwired. On 2026-09-24 the rest of the graph era followed —
subject pages, the thirteen arrangement prefixes, records, briefs, topics,
activity, instruments, studio-produce, and every operator screen for signed
readings, proposals, faces, synthesis and outputs — each 301ing to the live
surface that does its job (`docs/the-record.md` §9 is the list and the plan
this is part of). `/method` was rewritten
to describe what is actually in the record; it had described a second-judge
model and "signed analyses" that were never built.

**A document page is assembled, not copied.** `lib/document-structure.ts`
promotes the document's own summary table and its "gaps" section to the top
and cuts them from the body (nothing is written twice). `receipts.ts`
splices verified quotes into the prose as links to their `/q/` receipts, and
`graph/lib/crosslinks.ts` splices phrases that link to the OTHER documents
sharing that subject — a query over the typed graph, no model, so it is free,
deterministic and always current. Both are placed in ONE pass and a receipt
wins any contested span: proof before navigation. `lib/title.ts` flags a
working title and `lib/title-candidates.ts` offers replacements selected
verbatim from the document, never composed. `graph/lib/topics.ts` files each
document into one of a CLOSED list of eight sections (free naming produced
forty near-duplicate buckets); "Everything else" is a real answer.

**Ingest** — `operator/routes.ts`'s `createAndExtract()` is the spine:
SHA-256 dedup → R2 → `uploaded_files` → `extract.ts` → a published `pieces`
row — then **the pipeline** (`graph/lib/processing.ts`, migration 0060,
2026-09-24): `title → digest(i/n) → findings → passage → section → done`, one
state machine per document, one step per `POST /op/process/advance`, pressed
by `/library`'s poller while the tab is open (`public/render/process-live.ts`).
The browser is the scheduler; nothing runs unattended. It replaced five
separate passes with five triggers, of which only the first tick of the first
ever ran by itself. `docs/the-record.md` §4 is the definition. `graph/lib/digestion-typed.ts` pulls verified quotes and typed nodes out
of the text; `graph/lib/aeo-extract.ts` pulls findings (a figure with its
source and date) and answered questions. `graph/lib/ingestion-receipt.ts`
reports, per document, what was read (`EXTRACTION_CHAR_CEILING` = 70,400 —
not 72,000, chunks overlap) and what survived verification. It returns null
when nothing ran, so "not extracted" never renders as confident zeros.

**Leads** — `graph/lib/leads.ts`: where the corpus is strange. Two documents
that contradict each other; a figure with no source named anywhere. Each is a
QUERY over the graph — no model, no count, ordered by recency and never by
frequency (the documents are the operator's own output, so three agreeing may
be one upstream page echoing). `graph/lib/answer-lead.ts` settles a
contradiction from the two documents already held: three sentences, up to
four quotes each located verbatim by `locateVerbatim`, and the number of
proposed quotes that FAILED that check shown in red. Small enough to check in
half a minute instead of having to be trusted. An answer with no surviving
quote becomes "not settled" — a finding, not an error. Stored in
`lead_answers`, keyed on a hash of the lead, so it vanishes when the lead does.

**Research on demand** — `graph/lib/deep-research.ts` is a state machine, one
model-heavy step per Worker execution: bank sources → write → one follow-up
search at a time → final brief. It was two passes that each ran an expand AND
a synthesis in one execution, and both stalled past Cloudflare's ceiling
("Sources banked, but no brief written"). `followup_queries` is the PLAN and
is never consumed; `followups_done` records what ran. Nothing drains it on a
schedule (rule 4) — `POST /op/research/advance` does one step, and the
workspace's poller presses it while the tab is open. **The browser is the
scheduler**: attended by construction, nothing when idle. The writer is
`@cf/openai/gpt-oss-120b` unless `RESEARCH_LLM_PROVIDER=anthropic` +
`ANTHROPIC_API_KEY` + a `cost_whitelists` row for `anthropic.research_writer`,
in which case it is Opus 5. **Since 2026-09-24 the preferred writer — and the
model for every judgement step in the pipeline — is Claude through
Cloudflare AI Gateway Unified Billing (`llm/claude-gateway.ts`) whenever
`AI_GATEWAY_ID` is set; Workers AI otherwise, and `/library` names which.**
Its budget is the honest limit: 5,000 chars per source, 12 sources, 4,000
output tokens. Deeper than that means more calls, not a bigger one. A run
records the document that started it (`research_runs.parent_piece_id`); the
brief is that document's child.

**The operator surface** — `/library` is the working page: upload first, the
documents, each with its receipt and its leads, the answered-questions index
below. `/op/research?q=` is the research workspace: the plan, the sources as
they land, two numbers, the one next action — rendered COMPLETE on the
server, the poller only keeps it current. Sign-in is `/op/login`, inside the
prefix Cloudflare Access protects (`/auth/login` sits outside it and could
never mint a session). `operator/operator-styles.ts` has its own token NAMES
for its thousand lines of console CSS, but every VALUE now resolves to the
publication's palette and the public names are aliased — one product.

**Design** — dark ground, one red accent (`#e0433c`), Archivo + JetBrains
Mono, Newsreader for reading columns. ONE shell width (`--shell`, `--gutter`)
for nav, content and footer; ONE panel treatment; a dashed border only on
`.chip.draft` and `.killed`. `tests/stylesheet-invariants.test.ts` pins all
of it, plus no backtick in the template literal (four separate build breaks,
always inside a CSS comment) and balanced braces. Six superseded design
systems were deleted from `styles.ts` in September 2026 — 500 rules that no
markup referenced; the current system is what remains.

**Looking at it** — `packages/api/scripts/look.mts` serves the real app
against a seeded in-memory D1 (`scripts/fixture.mts`) and screenshots
thirteen pages, including `/library` and the research workspace signed in.
There is no local dev server; this is the fastest way to see a change without
deploying, and it has caught more than the tests have. **If a state cannot
appear in a screenshot, it is not checked** — seed the fixture.

**The archive** — `/op/export` (linked from `/library` as "Download as .zip")
lists the reports as several downloads, and `GET /op/export/research.zip?part=N`
returns one of them: markdown, one `.md` per document plus an `INDEX.md`, each
body untouched under a small front-matter block. **At most 15 documents per
zip, dealt out evenly** (52 reports come out as four zips of 13), because
Claude Design reads about twenty files from a zip and silently drops the rest —
a single 53-file archive arrived as roughly its first twenty with nothing to
say the others were cut. Own uploads only (`OWN_UPLOADS_SQL`), read-only,
behind Access. The reports exist only in the live D1, so this is the one way
to get them out without a request per document. Built by
`lib/research-archive.ts`, which is pure and tested by unzipping its real
output. Parts are stable only while the corpus is: upload something between
two downloads and later parts shift by one, so re-download from the top. Mounted
at `/export/...` and not `/library/export.zip`: the `/library/:slug` redirect is
registered first and would swallow it. A missing or impossible `part` redirects
to the list rather than erroring.

**Probes** — `/v1/admin/runtime`, `/v1/admin/corpus-split`,
`/v1/admin/research-runs` (where every research run stopped, and how many are
waiting for the button). Read-only. Reach them through the admin-probe
workflow; the sandbox cannot.

## Known gaps, stated plainly

- **AI crawlers get through — checked by the operator 2026-09-15.** Cloudflare
  blocks them by default on zones created after July 2025, and a `robots.txt`
  that invites them cannot overrule the edge: with *Block AI Bots* on, they get
  a 403 before the Worker runs and the whole AEO effort is decorative. It is
  off for the canopticon.com zone, so the premise holds. Worth re-checking
  after any zone-settings change, since nothing in the repo would show it
  breaking: `curl -A GPTBot https://canopticon.com/`. **Only the operator can
  run this** — an agent sandbox's egress policy denies canopticon.com, and a
  403 from that proxy looks nothing like a 403 from Cloudflare.
- **Extraction reads at most ~72KB of any document** — `MAX_CHUNKS = 3` in
  **`graph/lib/aeo-extract.ts`**, against `chunkText`'s 24KB default. (This
  file used to credit `digestion-typed.ts`; that module exports a `MAX_CHUNKS`
  too, but nothing imports it, and the real chunker is `digestion.ts` at 3,000
  chars × 32.) Fine for timelines and quotes; don't imply the graph has read a
  whole book.
- **`quotes.byte_offset` is not a document position and must never be used as
  one.** It is measured against whatever string the writer happened to hold:
  a ~3,000-char chunk in `digestion-typed.ts` (the bulk of the corpus, and the
  chunk index is never stored), one of three 24KB chunks in `aeo-extract.ts`,
  and only in `lede.ts` a true prefix of `body_md`. `chunkText` also re-joins
  blocks with `"\n\n"` and carries an 800-char overlap, so a chunk is not even
  a contiguous slice — the offset can be wrong in principle, not merely
  shifted. They are character indices, not bytes. **To find a quote inside a
  document, call `locateVerbatim(body_md, verbatim_text)` at render time**, as
  `public/render/receipts.ts` does. `/q/<id>` used to tell readers the offset
  was "the exact position in the document", and that was false.
- **Email is built but unconfigured.** `lib/email.ts` sends via Resend over
  HTTP (a Worker cannot do SMTP). Signup now sends a confirmation, `/confirm`
  spends the token, and `/v1/admin/announce?slug=…` mails one published piece
  to CONFIRMED subscribers only — dry run unless `&execute=1`, because unlike
  every other endpoint the effect is in other people's inboxes and there is no
  undo. **Nothing sends until `RESEND_API_KEY` is set and the sending domain is
  verified with the provider**; without the key every call returns a stated
  reason and writes nothing, so an unconfigured deploy is inert rather than
  half-working.
- **The graph is real, not scaffolding.** Measured live 2026-09-14:
  **13,075 nodes · 18,774 edges · 6,137 verified quotes · 1,902 assertions**
  over 116 pieces. `docs/archive/canopticon-renovation.md` says it "has never eaten a
  real corpus" and an earlier version of this file repeated that — both are
  out of date. The legacy flat tables (`entities`, `topics`, `claims`) are at
  zero; the typed graph is what carries content.

## The corpus has more than one population — never treat them as one

`pieces` holds several things the schema cannot tell apart. Measured live
2026-09-15, after the purge below:

| `ingested_from` | n | what | publish it? |
|---|---|---|---|
| `feed-upload` | 50 | the operator's own uploaded documents | yes — all published |
| `deep-research` | 6 | the dormant research pipeline's own output — all `working-material` | **no** — unpublished 2026-09-16 |
| `record-expand` | 0 | third-party pages the crawler banked before 2026-09-24 | **never** — purged |

**Since 2026-09-24 the crawler writes `sources` only** (`graph/lib/record-builder.ts`),
rejects bot-challenge and sub-400-character pages at fetch time, and research
runs bank source ids (`research_runs.pass1_source_ids`, migration 0059). It
had not been retired: "Dig here" and the research workspace still reached it,
and every page it fetched became a `pieces` row in `/library`. Any row it left
behind matches `WEB_FETCHED_SQL` and is purged the same way as before.

The `record-expand` group was source material to quote from, never content.
Publishing it would have put Wikipedia articles and copyrighted news text on
canopticon.com as Canopticon's own work under the CC BY 4.0 `/about` asserts
over everything, and bulk duplicated third-party text is what search engines
penalise a whole domain for. **All 60 were deleted on 2026-09-15** (0 nodes
and 0 quotes attached — they had never been digested, so no provenance was
lost). The guard stays: the crawler is retired but unwired, not deleted.

⚠ **`deep-research` is a third population and needs its own guard.** Neither
the operator's uploads nor banked third-party pages, so `OWN_UPLOADS_SQL`
excludes it and `WEB_FETCHED_SQL` does not match it — which is why the purge
and the reslug both correctly stepped around it. Use `DEEP_RESEARCH_SQL`.

Four of the six were published until 2026-09-16 and are now all
`working-material`. They were ~2KB pass-1 summaries of third-party web pages
with no quotes and no receipts, published under a CC BY byline: the weakest
pages on a site whose whole argument is provenance. Two reasons they were thin,
both worth remembering — their sources were Wikipedia and government bio pages,
and pass 2 (the follow-up searches and re-synthesis) only ever ran from the
cron, so with the cron off they were frozen mid-process and published anyway.
Unpublished, not deleted; the rows are intact.

Every query that acts on one population is guarded twice — on `ingested_from`
and on the `web-fetched` tag — via `OWN_UPLOADS_SQL` / `WEB_FETCHED_SQL` in
`admin/runtime.ts`, asserted by `tests/corpus-guards.test.ts`. **Do not write
a new query over `pieces` that publishes or deletes without using them.**

Admin endpoints (probe-reachable, `?confirm=1`):
`/v1/admin/corpus-split` (read-only) · `/v1/admin/publish-uploads` ·
`/v1/admin/purge-web-fetched` (dry run unless `&execute=1`).

⚠ A purge deletes through `nodes`, never `pieces` alone: `nodes.piece_id` has
no foreign key (migration 0027), so deleting a piece does **not** cascade and
would leave its quotes alive but unmoored — a `/q/<id>` receipt with no
document behind it. `purgeTypedGraphForPiece()` is the correct primitive.

## What's next

`docs/HANDOFF.md` is current. In short: merge what is open; press *Process
everything* in `/library` with the tab open; create the AI Gateway with
Unified Billing and set `AI_GATEWAY_ID` / `CLAUDE_MODEL`; then use it —
upload, note passages, follow a bridge, publish a brief — before building
more. "Resurface", the tetrad as a Markdown shape, "New version", narrow
answers for unsourced figures and the sectioned research writer (Claude
only: outline → one section per step → assemble, every quote located
verbatim in a source's full text, the killed count in red) are built; what
is left is use, and the configuration only the operator can do.

---

# COMPARTMENTALIZED — maintained, not grown

Separate systems, each with its own Worker, database and deploy. **Do not
grow them, do not couple them to the publication, and do not treat their
docs as design authority for anything.**

### `packages/studio` — the film engine (studio.canopticon.com)

An editorial film generator: essay in, film out. Real, deployed, and the
largest thing in the repo by recent churn. **Parked, not dead** — the
operator is continuing this work separately, and it costs nothing idle (no
cron, no containers). Its own design authority is
`docs/studio/CANOPTICON_FILM_ENGINE.md`; `docs/studio/archive/` describes a
DELETED engine and binds nothing.

It was the primary product in this file until 2026-09-14. It isn't now. The
honest summary of why: it is a genuinely good engine that was never finished
to the point of being used, and pursuing it kept the publication from
shipping.

### `packages/video` — render surface + reaction tool (video.canopticon.com)

`routes/from-reading.ts` drafts a Record analysis into a video script;
`src/react/*` is a standalone reaction-video tool. Carries a Cloudflare
Container (`standard-4`) for rendering — **on-demand only, nothing schedules
it.** If costs ever spike, check Containers/Durable Objects usage here first.

### `packages/blindspot` — Instruments (blindspot.canopticon.com)

Standalone software side-projects, each judged on its own merits. The Blind
Spot (an inequality-measurement instrument) is the first. Push-button, no
cron, near-zero maintenance.

### Dormant inside `packages/api`

The autonomous-growth machinery — `autonomous-expand.ts`, `deep-research.ts`,
`settle-pipeline.ts`, `watcher.ts`, `profile-generator.ts`, and the
enrichment passes — is unwired and unreachable now the cron is off. It is
kept for reference. **This is the "make the thing build itself" impulse that
stalled the project twice.** Leave it alone.

---

# Stack

- **Runtime**: Cloudflare Workers + **Hono**, TypeScript.
- **Storage**: **D1** (SQLite) · **R2** · **Vectorize** (search).
- **AI**: **Claude via Cloudflare AI Gateway (Unified Billing)** when
  configured, **Workers AI** otherwise — and only at authoring time
  (the pipeline, research), never at render time. (`packages/video` calls MiniMax directly for voice
  cloning with its own key — compartmentalized, not a precedent.)
- **Rendering**: server-rendered HTML by string concatenation. No JSX, no
  React, no client framework, no frontend build step.
- **Migrations**: plain numbered SQL, applied on deploy via
  `wrangler d1 migrations apply`. `supabase/migrations/` (Record),
  `migrations-video/`, `migrations-studio/`. **Legacy tables are never
  dropped** — they are unread, which costs nothing, and dropping them risks
  live data.
- **Host**: Cloudflare, auto-deploy on merge to `main` per-package.

# Dev environment — IMPORTANT

- The operator works in Claude Code on the web, NOT a local IDE.
- **All testing/deployment is LIVE on Cloudflare.** No local dev server, no
  local D1. Merge to `main` → deploys automatically.
- Do NOT suggest `npm run dev`. Verify with:
  ```
  pnpm -r typecheck
  pnpm exec biome check .        # CI runs this WITHOUT --write
  pnpm -r test
  ```
- To SEE a change: `packages/api/scripts/look.mts` (needs
  `pnpm add -D -w playwright` and `CHROMIUM_PATH` pointing at the Chromium
  already on the machine — do not run `playwright install`).
- To inspect the live Record, trigger `.github/workflows/canopticon-admin-probe.yml`
  (workflow_dispatch with a `path`); it calls canopticon.com through Cloudflare
  Access and commits the response to `ops/probe/response.json`.
- **The repository is public** (since 2026-11-12, when the private repo
  hit 90% of its monthly Actions minutes — most of it the engine test, one
  job per task, each waiting ~20 minutes on the live report). Public repos
  run standard GitHub runners free. **Nothing secret goes in the repo:**
  keys live in GitHub secrets and the Worker; `content/research-held/` is
  readable on GitHub (the operator is fine with that — held means not
  served, not secret); never write the operator's email into a file. The
  operator surface relies on Cloudflare Access alone (security audit §1);
  `.github/workflows/access-check.yml` asks each hostname as a stranger
  and fails if one answers. **Its first run found www.canopticon.com open**
  (Access was bound to the apex only: `/op/export` answered 200 to a
  stranger, `/v1/admin` to a forged email header), so `src/index.ts` sends
  every www request to the apex (308, method kept) and the operator surface
  (`/op`, `/v1/admin`, `/admin`, `/auth`) answers 403 on any hostname but
  `canopticon.com` (`tests/one-host.test.ts`). The engine test is one job running every
  report in parallel; CI runs on pull requests only, cancelling superseded
  runs. The engine test still costs Workers AI (~$0.50 a report): ask first.
- Branch convention: `claude/<name>`. Never push to `main` directly; PR + CI +
  squash-merge. Branches are reused across PRs, so a designated branch may
  carry a stale tip with no merge base — archive it before force-pushing.

# Env / bindings

```
Record:  DB (D1 canopticon) · FILES (R2) · EMBEDDINGS (Vectorize) · AI
Studio:  DB (D1 canopticon-studio) · FILES (R2) · AI
Secrets: ANTHROPIC_API_KEY (optional) · RESEND_API_KEY (optional) · CRON_SECRET
         CF_ACCESS_CLIENT_ID · CF_ACCESS_CLIENT_SECRET (admin probe)
         SESSION_SECRET (operator session cookie)
```
