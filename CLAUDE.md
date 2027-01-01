# Canopticon

> **If you are an AI reading this: this file is short on purpose.** It holds
> the rules, what is switched on right now, and a map. The detail is in
> `docs/areas/`, one file per area. **Read the file for the area you are about
> to touch before you change anything in it**, and search those files (`grep -rn`)
> before saying something is not built or not decided.

Canopticon is canopticon.com, an independent research publication by Chris
Telford, and the system that runs it: the public site, Admin, the writing
workspace, and the clipper, which cuts clips from Parliament and other public
recordings. All of it is `packages/api`, one Cloudflare Worker. The other
packages are separate and parked (COMPARTMENTALIZED, below).

- **Site**: canopticon.com · **GitHub**: crystalford/canopticon · **X**: @canoptics

## Where things are written down

| If you are working on | Read first |
|---|---|
| A page readers see: the front page, reading pages, the Library, covers, fields and tags, News, the Lexicon, story files, feeds, search engines, the weekly email | `docs/areas/site.md` |
| Writing or changing a piece | `docs/writing-process.md` (the standard), then `docs/areas/writing.md` |
| A piece that is already published, or one that builds on it | `docs/areas/pieces.md` (find its entry) |
| The clipper as a whole, the Clips pages, clips on the public site | `docs/areas/clips.md` |
| Where clips come from, the home downloader, Hansard, the footage library | `docs/areas/clips-sources.md` |
| Which moments are cut, scores, joined cuts, captions and the burned-in look | `docs/areas/clips-editor.md` |
| Posting: X, Buffer, TikTok, YouTube, pace, the brake, the numbers read back | `docs/areas/clips-posting.md` |
| What to add to the videos next, in order | `docs/video-list.md` |
| Kino Casino | `docs/areas/kino.md` |
| The Studio, where every video is made: answering a video, clips with him between them, essays with charts and pictures, montages, Practice, the films | `docs/areas/studio.md`, `docs/commentary-voice.md`, `docs/productions/` |
| Admin: Chat, Overview, Traffic, Settings, Send it out, the brand book, the upload desk | `docs/areas/admin.md` |
| Admin as a whole: the plan agreed on 24 December 2026, step by step | `docs/admin-plan.md` |
| The Records desk: federal grants and contributions, how the file is loaded, cards made from one record | `docs/areas/records-desk.md` |
| A page for one name: what it was paid and what was said about it | `docs/areas/names.md` |
| The writing workspace, the research engines, Read it | `docs/areas/workspace.md` |
| Research reports he hands over | `docs/harvest.md` (publish, then harvest, every time) |
| Finding what to write next | `docs/scouting.md`, `docs/research-angles.md` |
| The pipeline, corpus guards and old operator surface from before October 2026 | `docs/areas/record.md` |
| The design spec and its prototypes | `docs/blackbox/` |
| What Canopticon is, as a concept and as something other people could use (work in progress, nothing decided) | `docs/what-canopticon-is.md` |

## Keeping this written down

- **When a change ships, add a dated entry at the top of the Log in the
  matching area file**: what changed, where the code is, the test, and why, in
  the author's words where he gave them. Not in this file.
- This file changes only when a rule, the map or "Right now" changes.
  `packages/api/tests/instructions.test.ts` fails if it grows past 40 KB or
  names an area file that does not exist.
- Where two entries disagree, the later date wins. An entry that stops being
  true gets a dated note saying so; it is not silently rewritten.
- Until 2026-12-22 everything was in this one file, about 80,000 words, read
  whole by every session. It was split so a session reads only what it needs.

## Right now (1 January 2027)

- **Nothing posts to YouTube by itself, on any channel** (his word, 31 December:
  "completely off… manually from now on"), after YouTube removed the second
  channel. Do not turn it back on. Every other network is by hand too.
- **The House rose on 9 December and returns on 25 January 2027.** This week in
  Parliament is switched off.
- **He posts only videos with him in them** (1 January 2027): he answers clips or
  explains a story, like the Canadian car tariff one. Clips are material for those and
  are not posted by themselves.
- **Kino Casino is on hold** until he has reviewed the first batch.
- **Buffer's request allowance is spent** until about 8 January 2027.
- **No paid video generation.** His original videos are drawn on the CPU, and
  he records the voice himself.
- **New pieces carry no `follow_up` date** unless he asks for one.

## How Chris wants the work done

These are his own asks, each made more than once.

- Say what you are about to do before doing it. Do what was asked and no more.
  Never remove, cancel or re-cut something he did not ask you to.
- Open a PR, wait for CI, squash-merge it yourself, and keep going down the list.
- Run and check things yourself against the live setup, through the probe.
- **Plain words everywhere**: on the site, in Admin and in replies. Say the
  thing a person would say aloud. No label that has to be decoded, no
  compressed finding as a title, no defining a thing by what it is not, no
  sentences about the site's own checking. `docs/writing-process.md` is the
  standard for pieces.
- A piece's points are shown to him before anything is written.
- Posting to his social accounts needs his direct yes. When he asks for clips
  to go out, send him the video and he posts it. Never many at once.
- Admin pages are built like a finished product, not an add-on.
- A new source or pipeline is run on one item first, the newest, so he can
  look at it before it scales.
- Each of his original videos has its own look. Never amber.
- Do not build a page or video on the real Government of Canada or CRA
  template. An invented form with its own look, marked a concept, is fine.

## Standing rules

1. **Verification is mechanical, never vouched for.** Every quotation from a
   stored document is checked by code as a literal substring of it. A quote
   that fails is dropped, or fails the build.
2. **Nothing publishes without Publish.** A file dropped on Admin waits. One
   button publishes it. Every decision has an Undo except Remove.
3. **Nothing is written twice.** A page, its `.md` twin, its JSON-LD, the
   sitemap, `llms.txt` and the feeds are generated from the one content store
   (`src/site/content/store.ts`). A new surface reads the store; it is never a
   second copy.
4. **Nothing runs unattended, except the clipper.** Its schedules find and cut
   clips. Posting by itself happens only where he has switched it on.
   (Research reports from his chats also arrive in Admin daily, sent by a
   Claude task outside this repo; they wait there for Publish.)
   Every other schedule stays off. If a queue needs draining, add a button.
5. **AI output is an input, never a function.** Nothing calls a model when a
   page is rendered. Whatever a model wrote was stored first.
6. **Say what is true.** If a date is unknown, the page says so. A stated gap
   beats a confident guess.
7. **No JavaScript required to read.** Every public page is complete as
   served.
8. **Nothing secret goes in the repository.** It is public. Keys live in
   GitHub secrets and the Worker, or are pasted on Settings and stored
   encrypted. Never write the operator's email into a file. Probe answers are
   committed, so a probe never returns a token, an address or an email.
9. **A published piece that is corrected, replaced, retitled or withdrawn gets
   an entry in `src/site/corrections.ts`.** Adding material is not a correction.
10. **Clips from the House and Senate are never monetised.** CPAC's and news
    outlets' clips are short excerpts with the source named, never monetised,
    and taken down if the source asks.
11. **Ask before running the engine test.** It costs money.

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
- To SEE a change, from `packages/api`: `CHROMIUM_PATH=<chromium> pnpm tsx
  scripts/look-site.mts <outDir> <width> <path…>` serves the real app against
  the seeded test copy (`scripts/fixture.mts`) and screenshots each path;
  `LOOK_AS_OPERATOR=1` signs it in for Admin, `LOOK_DARK=1` looks in dark mode.
  Use the Chromium already on the machine; do not run `playwright install`.
  **If a state cannot appear in a screenshot, it is not checked: seed the
  test copy.**
- The content build is `node scripts/build-content.mjs` (from `packages/api`);
  `typecheck` and `test` run it first. It fails on a quotation that is not in
  its document, a cover word or chart value not in the piece, or a `TODO:`.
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
Records: RECORDS (D1 canopticon-records; loaded by records-load.yml, by hand)
Studio:  DB (D1 canopticon-studio) · FILES (R2) · AI
Secrets: ANTHROPIC_API_KEY (optional) · RESEND_API_KEY (optional) · CRON_SECRET
         CF_ACCESS_CLIENT_ID · CF_ACCESS_CLIENT_SECRET (admin probe)
         SESSION_SECRET (operator session cookie)
```
