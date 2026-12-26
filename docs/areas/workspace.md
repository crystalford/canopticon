# The writing workspace and the research engines

The chat beside the page, the engines (Claude or Workers AI), the research team and every check on a report, Test a thesis, Deepen, Read it.

> Moved here from `CLAUDE.md` on 2026-12-22, text unchanged. Until then the whole project was described in that one file.
> Entries are dated. **Where two entries disagree, the later date wins.** Paths are in `packages/api` unless they say otherwise.

## Log

New entries go here, newest first: the date, what changed, where the code is, and why.

- **A finished report shows the points it could make, each argued against, and
  the piece is written from the ones he picks** (2026-12-26, an idea in
  `docs/admin-plan.md`, the author: "go ahead also the research tool needs
  design improvements while you are at it"; `src/write/points.ts`, migration
  0129, `src/chat/piece.ts`, `src/operator/routes/research-tool.ts`,
  `src/site/pages/research.ts`; `tests/points.test.ts`). One reader (Claude
  Sonnet) finds three to six points in the report and its checked facts. A
  second (Claude Opus) is given the points and every fact, and is not told why
  the first chose them; it makes the strongest case against each and says
  whether it holds, holds in a narrower wording, or does not. **What code
  holds:** a point has to name facts that are there; a figure in it has to be
  in those facts (`looseFigures`, compared by size, so $310 million matches
  $309,874,112), or the card says which is not; one that did not hold up is
  shown, with why, and cannot be picked. He can give a point of his own, which
  is argued against the same way. It runs once when a report is first finished,
  and by a button on any earlier one; a claim test has a verdict instead. If
  the page is closed the every-minute check finishes it. **Writing from the
  points** keeps the report in his uploads (private; `write/keep.ts`, moved out
  of the route) and starts a piece that is given the points, their facts and
  the case each has to answer, and told they are already picked. When Claude is
  not connected both readers are the open model the researchers run on.
- **The research tool has its own screens** (same change). `/admin/research` is
  where a question is asked, with what for, how long and who as choices, and
  where every earlier question is listed with its stage. It is in the side
  menu; on a phone, where the bar holds six, Home's "Research a question" and
  "Test a claim" lead to it. A question's chat shows Research, Points and Piece
  as steps. While it works it shows pages read, facts checked, and each section
  with its count (`researchNow`, sent by `/state`); it was one line of text.
  A finished report shows its title, its short version, three numbers, the next
  step, and then Checks, Go deeper, and Keep, download or publish as rows; it
  was one card with up to six buttons. What was said folds away, except what he
  has asked since.
- **What the research has already found is kept and used again** (2026-12-26,
  idea 2 of `docs/admin-plan.md`, the author: "go"; `src/write/facts.ts`,
  migration 0128, `src/write/agent.ts`, `team.ts`, `notes.ts`,
  `site/pages/find.ts`; `tests/facts.test.ts`). A fact is a research note, a
  passage already checked word for word against a page that is still kept.
  Nothing is copied: `research_facts` is a word index over every report's
  notes, past ones included. **Each researcher is handed what is known on its
  section before it looks** (`knownBrief`), and `known_facts` finds more. To
  use one it is noted again: the page another report read is brought over
  (`SourceStore.elsewhere`) and the words are checked against it once more.
  **When a new note has other figures for the same subject** (`mayClash`, in
  code) the researcher is told and says with `settle_fact` whether it replaces
  the old one or disagrees with it. Both stay, each shown beside the other
  (`research_fact_links`), the writer is told to say so, and the report card
  lists it. In Search they are **Checked facts**, with Take it out and Undo:
  taken out, no search or new report finds it. The chat's search has them too.
  Never public. A report being deepened does not count its own parent's notes.
  **Run live once the same night**: 154 facts from three reports were there on
  the first day (the published research documents are searched as documents and
  are not in it). A short report on NextStar's promises used 5 of them, 18
  sources, 1,197 words, no quotation missing, 42 cents. It met no clash, so
  that part is proven by tests only.

- **The researchers use the record's own data** (2026-12-26, idea 1 of
  `docs/admin-plan.md`, the author: "go ahead"; `src/write/own-records.ts`,
  `src/write/team.ts`, `runTool` in `src/write/agent.ts`, `sums` in
  `src/records/store.ts`, `/paid` in `site/pages/paid.ts`;
  `tests/own-records.test.ts`). Four tools for the writer, the researchers and
  the reviewers: `federal_payments`, `federal_agreement`, `question_period`,
  `recordings`. **Each look-up is kept as a page** (`research_sources`, kind
  `record`) at an address a reader can open, so the checks already there
  (notes, quotations, figures, Sources) cover it with nothing new to trust.
  Totals are added up in SQL two ways and refused if they differ; the model is
  told never to add. A total is cited to `/paid?…&sums=1`, which shows the
  same totals by year, recipient, department and program to anyone, and takes
  several names as `q=A | B&in=recipient`, exact dates and a kind. An
  agreement is cited to the government's own page, an exchange to its place in
  Hansard, a moment to its recording. CPAC's and the news outlets' recordings
  are left out, as on `/said`. Limits: 6 look-ups a section, 60 a message.
  Each follows its switch in Add-ons. Only conversations begun after this have
  them (a conversation's tools are frozen at its first turn).
  **Run live once the same night**, on NextStar and Stellantis, private: 1,198
  words against 600 to 1,200, 18 sources of which 15 are the record's own,
  every quotation found, 27 cents, under twenty minutes. The payments total was
  checked against its ten agreements one by one and matches. That check found
  a trap: the file starts Stellantis's agreement in 2018 though it was filed in
  2022, so the look-ups now give the quarter filed and say what a start date is.

- **A piece keeps to the length asked for** (2026-12-26, `src/write/length.ts`;
  `holdLength` in `src/chat/piece.ts`; `src/write/agent.ts`, `team.ts`;
  `tests/length.test.ts`). A test asked for a short piece and got about
  1,100 words: nothing had counted them. The length is read from his own
  words in code ("a short piece", "under 800 words", "make it half as long",
  "cut 300 words"), kept on the draft (`meta.length`), told to the writer at
  each save, and a turn that ends off it is sent back, twice at most, or once
  when it is too short (never padded). A research outline over the length is
  turned down before anyone reads for it. **With no length named nothing is
  held to one**: essays and reports run as long as their evidence, as before.
  Once a piece exists, a later message that names no length lets go of the old
  one. A message about one part ("a 300 word section") is not the piece's
  length. Checked live the same day on that test piece: "Make it half as long"
  gave 646 words against 480 to 650, for about 2 cents.
- **The old Writing page and the chat, compared control by control**
  (2026-12-26, the author: "make sure … that you saved whatever we did
  previously"). One writer, one research team, one set of checks; every old
  conversation opens in the chat. Three things had been left behind and are
  now in the chat (`reportChecks` in `site/pages/write.ts`, `pieceCard` in
  `site/pages/chat.ts`): what the reviewers raised about a report, with a
  button to have it fixed; which cited sources are really one; and Download.
  Not carried over: the "Tell me when it is done" browser notification.
  Also fixed: `write_draft` replaced a draft's whole `meta`, so a rewrite
  forgot which engine it ran on and anything else kept there.

## Entries moved from CLAUDE.md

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
