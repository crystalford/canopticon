# Admin

The signed-in side: its frame and places, Overview, Traffic and Search Console, the story desk, Send it out, the brand book, the desk for uploads, the Claude connection.

> Moved here from `CLAUDE.md` on 2026-12-22, text unchanged. Until then the whole project was described in that one file.
> Entries are dated. **Where two entries disagree, the later date wins.** Paths are in `packages/api` unless they say otherwise.

## Log

New entries go here, newest first: the date, what changed, where the code is, and why.

- **No alarm while clipping is switched off** (2026-12-31; `site/admin-home.ts`).
  Needs you said "No check has finished in over two hours" after clipping had been
  switched off on the Videos page. It now asks the switch first.
- **A link that stands on its own is a button** (2026-12-31, the author: "it's just
  a text underline link.. it makes things look incomplete. like you made a button,
  but then didnt make a button for the other"; `site/needs.ts`, `site/script.ts` the
  jobs tray, `pages/chat.ts`, `clips-admin.ts`, `settings.ts` and the rest). Beside a
  button, at the end of a card or alone on a line, it is `btn sm`. A link inside a
  sentence stays underlined. "View the site" is a row like the others, with an icon.
- **Stories are Projects, and a project holds its research** (2026-12-30, the
  author: "Canopticon should have a project file. So like factory reset is a
  project. So I could open that project and that's where all the research that I've
  done goes to"; from a mock he said was fine; `src/story/research.ts`,
  `site/pages/project-admin.ts`, `site/pages/project-parts.ts`,
  `operator/routes/stories.ts`; `tests/projects.test.ts`). One place, so nothing does
  the same job twice: a project is a story, and only the word changed. The
  addresses, the tables and the code keep the older one.
  - **Filing** is a row of `story_items` (kind `report`: the document, what the
    project calls it, its subject there). A project's page has its reports by day,
    with a search box and its subjects, and ⋯ beside each moves it or takes it out.
    Filing never publishes: a waiting report is marked "Only you".
  - **New reports file themselves** by the chat they came from (kind `chat`),
    when every report from that chat is in the project. A chat that mixes subjects is
    not followed: its reports wait under Not in a project
    (`/admin/stories/unfiled`). Stop on the project's page turns it off.
    The eleven copies blacked out that day had arrived without their chat; a
    report sent again word for word with its chat now has it kept (`keepChat`).
  - **The project's chat and its writer** are given all its research by title, up to
    80 reports, and read in full the ones that bear on what was asked. One sorted as
    personal is never given to them.
  - Filling one through the probe: `POST /op/stories/start` with a title and a line,
    `POST /op/stories/<slug>/research` with `reports` as `[{ref, title, subject}]`
    (ref is the chat artifact's id), then `POST /op/stories/<slug>/show`. The bodies
    are in public logs, so only ever titles that are already public.
  - "Projects are private" (`docs/blackbox/README.md`) is about the two hub pages at
    `/admin/projects/`, which stay private. These are public: `docs/areas/site.md`.

- **Reports sent from his chats are now listed in Admin, and can be published by
  name** (2026-12-30, the author: "Can you publish all the ones you just uploaded to
  Canopticon?"; `src/lib/corpus-guards.ts`, `src/admin/runtime.ts`,
  `src/admin/reports.ts`, `tests/admin-reports-publish.test.ts`). The 61 reports sent
  that afternoon were stored but showed nowhere: Admin and the site list only
  `feed-upload`, and these carry `claude-report`. Both now count as his own uploads.
  `POST /v1/admin/reports/publish` presses Publish for the reports it is given by
  artifact id, with a field for each. It has no "all", and a report that is not
  waiting is refused. A corrected copy sent for a report still waiting takes its
  place.
- **Research reports arrive by themselves** (2026-12-30, the author: "every time I
  make a research report, which is a new artifact, it gets basically automatically
  uploaded to Canopticon"; `src/admin/reports.ts`,
  `.github/workflows/report-inbox.yml`, `tests/admin-reports.test.ts`). A daily
  Claude task looks for new reports in his chats, asks `GET /v1/admin/reports` which
  have come already, and starts the workflow once for each new one. The report waits
  in Admin like a dropped file and nothing publishes without Publish. The text is
  checked by its hash on arrival, and it carries the day it was made, which becomes
  its date when published. The report travels as a workflow input and is never
  committed or printed, because this repository and its logs are public.
- **The site starts lighter** (2026-12-29, the author: "across the board, if we
  can just sort of optimize it"; the `Text` rule in `packages/api/wrangler.toml`,
  `src/site/content/store.ts`). A page takes 2 to 20 ms to make, but in a quiet
  hour the middle page view used 440, because nearly every one woke a new copy of
  the Worker, which read all 10 MB of the published writing as program code. It is
  now text, parsed once. Starting and answering went from about 490 ms to 350 in
  Cloudflare's own runtime (workerd). The minute timer costs almost nothing. The
  renderer, told to stop, now finishes the call it is on first.
- **The Cloudflare bill, project by project** (2026-12-29, the author: "my
  Cloudflare bill was $158 last month, so we're gonna have to try to rein that in",
  then, of the machine on the invoice, "how do we know which machine that is,
  considering we have at least 4 projects?"; `scripts/what-it-costs.mjs`, run by
  hand with the workflow What it costs; `clips/costs.ts`;
  `packages/video/src/render/container.ts` and its test). The invoice adds every
  project together; Cloudflare's usage records do not. 29 November to 28 December,
  US$94.39 before tax. Memory of the machines that make video was $45: about $16
  Canopticon's (150 hours awake, 45 of processor time) and most of the rest one
  in another project that was up 271 hours in a row from 18 December. Workers AI
  was $27.70, $18 of it one model on 20 and 21 December, asked in a way this site
  does not ask. Of 487 GB in R2, 47 are Canopticon's. Canopticon's renderer now
  sleeps one minute after its last call instead of five, and a call nobody read to
  the end no longer keeps it up. `/v1/admin/clips/health` says `up`, the seconds
  since it woke. The Claude the site uses is not on that invoice: the site's own
  count for December is $54 (`/v1/admin/costs`).
- **The three longest pages were shortened** (2026-12-27; `brand.ts`,
  `records.ts`, `add-ons.ts`). Brand was over sixteen phone screens: the lines and
  what has been made are rows that open. What was paid lists 20 at a time, with
  its filters folded until one is on. Add-ons is one row a tool, with what the
  tool does on its own page.
- **Admin came down to five places** (2026-12-27, the author: "it's way too big
  and bloated, we want it to be sleek and user friendly so every surface has a
  purpose"; `site/pages/admin-frame.ts`, `setup.ts`, `clips-tabs.ts`, `find.ts`,
  `chat.ts`, `published.ts`, `admin-overview.ts`, `layout.ts`;
  `tests/admin-frame.test.ts`). **Home** asks and says what needs him, **Stories**
  is what there is on a subject, **Studio** makes, **Videos** finds and shares
  (`docs/areas/clips.md`), **Published** says how it is doing. **Search** and
  **Settings** stand beside them: in the bar at the top of a phone on every Admin
  page, at the foot of the menu on a computer. Settings is one list at
  `/admin/setup`: Accounts, Clip sources, Posting, Add-ons, Brand, What ran.
  Research is a row in Search and YouTube opens from Published. A page that
  belongs to a place has one way back to it; only Stories and the Studio keep
  tabs. Home lost its best clips and most of its list of work, which Videos and
  the Studio have, and its rarer starts are behind More. What is running in the
  background is a strip on top of the phone's menu, where a pill had covered the
  page. Every address is as it was, and nothing was deleted.
- **Studio is a place of its own** (2026-12-27; `site/pages/admin-frame.ts`,
  `clips-tabs.ts`, `studio-home.ts`). Everything that is made begins there and is
  listed there; Stories lost its Making tab and Clips its Make a video tab. A
  phone's bottom bar holds six, so Settings moved to a button in the bar at the
  top. The whole entry is in `docs/areas/studio.md`.
- **Needs you is settled where it stands** (2026-12-27, the author, with a
  screenshot of Home: "i dont like how the links are highlighted here also this
  list needs work like i dont want lots of work for me to do.. and when i click
  these, it goes to another page, which requires either opening or doing
  something there, so again like as little friction as possible";
  `src/site/needs.ts`, `tests/needs.test.ts`). Each line opens in its place to
  show what it is (an upload's first paragraphs, what was found behind a clip,
  the change a chat suggested), its buttons answer without leaving the page
  (Publish, Not now; Add it to the clip's page, Leave it off; Publish, Leave it as
  it is), and each has an Undo; a refusal is said on the line. The buttons post to
  the routes that were there, so without JavaScript they are ordinary forms. A
  file that reads as personal is never offered for publishing here. Three show and
  the rest fold away. "Not now" on an alert, a file with no text or a changed
  document is kept in the `home_aside` key (`POST /op/home/aside`); a lookup left
  off is `clip_records.shown = 2`. **Off the list**: scripts to record, now under
  Pick up where you left off with their own page (they and montages had been
  listed there as commentaries with a dead link, `story/making.ts` `madeHere`),
  and "good clips not on YouTube yet", which is still a filter on Clips. **The blue
  on hover** is gone from Admin's rows and cards; a quiet underline shows what is
  under the pointer.
- **Claude 5.6** (2026-12-26, the author: "these are the models now … so we may
  have to upgrade our model"; `src/write/models.ts` holds every name and price).
  Opus 5.5 became 5.6 and Sonnet 5.5 became 5.6, at the same prices, everywhere
  the site asks for Claude. Read Anthropic's migration guide before the next one.
  Two things had to change: Admin's chat fixes its instructions and tools for a
  whole answer (`src/chat/turn.ts`), since a step whose instructions differ from
  the one before is refused, and the clip editor says its effort outright
  (`src/clips/judge.ts`), since the default fell from high to medium.

- **Admin's pages joined by what a clip is about, and four things put right**
  (2026-12-26, the author: "go through the admin again … let's again do another
  big upgrade … we gotta pull things together"; `tests/subjects.test.ts`). Every
  page was walked on a phone and a computer.
  - A clip's subject is a link: in the Clips list it narrows the list, and on a
    clip's page it opens the others on it. Stories shows the subjects with three
    clips or more that no story covers (`subjectsFree`), each opening its clips.
    The same subjects are pages on the site (`docs/areas/site.md`).
  - Home shows the best clips of the last two days, with their scores and where
    each has gone. They were read for Home already and shown nowhere.
  - Stories has a picture for each, and counts all its clips.
  - On a phone the progress box covered a quarter of the page. It is one line
    until it is pressed.
  - YouTube lost its tabs until its first reading, then had them inside a
    sentence. Uploads says what a file is and what to do in plain words.

- **Research is a place in the side menu** (2026-12-26;
  `site/pages/admin-frame.ts`, `side`): after Home, on a computer only. The
  screens are described in `docs/areas/workspace.md`.
- **Clips is a place in the side menu** (2026-12-26, the author: "can you just
  make a side nav for clips"; `site/pages/admin-frame.ts`, `clips-tabs.ts`,
  `tests/admin-frame.test.ts`): between Stories and Search, with All clips,
  YouTube and Clip sources as its tabs. It had been behind Published, and Clip
  sources behind Settings. It goes when the Clips add-on is off. The "Clip
  desk" is now called Clips everywhere.
- **A chat asked through the probe answers in numbers only** (2026-12-26,
  `POST /op/chat/:id/send` as JSON, `src/operator/routes/chat.ts`,
  `tests/length.test.ts`): steps, words, the length asked for, cost. It used
  to return what was said, and a probe's answer is committed to this public
  repository. The page itself is unchanged.
- **Stories file themselves, and Home stops sending him looking** (2026-12-26; his words: "whenever new stuff gets added, then it will go into that collection", and "I don't want it to be like looking for stuff to get that story"; `src/story/find.ts` `aboutIt` and `storyClips`, `view.ts` `storyDesk`, `making.ts`, `site/pages/chat.ts`, `story-desk.ts`; `tests/make-from-story.test.ts`). In Admin a clip, a piece or a record card joins a story by itself when one of the story's names stands in its headline, title or recipient, as a word of its own; a name only spoken in it files nothing. The story's page on the site is unchanged by this: only what was cut for it or written for it shows there. A story's page leads with what was made. Home lists no stories: under Needs you is "Pick up where you left off", what he has put work into in the last three weeks. What was set up and never started (lines nobody recorded, a piece with nothing in it) is folded at the foot of Making. What the clipper noticed is folded on Stories as "Subjects the clipper noticed", because "story" now means one thing.
- **What is made from a story comes back to it** (2026-12-25; his "go" to walking Make and Send on test content; `src/story/view.ts`, `store.ts` `madeFor`, `find.ts` `storyClips` and `keptMoments`, `making.ts` `recordedOn`, `src/clips/jobs.ts` `forStory`, `site/pages/story-admin.ts`, `records.ts`; `tests/make-from-story.test.ts`). The walk went from one story to a clip, commentary, a record card and sending each out, and found: (1) a clip cut from a story's lists went to the Clip desk and the story never knew. The job now carries the story, the clip is filed with it, and Made shows it being cut, or why it could not be. (2) What was kept could only be kept: a kept moment now has Cut it, a kept answer Find the video, a kept payment Make a card. (3) Commentary and packages over a story's clips, and cards from its payments, are listed under Made; a finished one opens its own video. (4) A piece under Made opens where it is sent out from. (5) A card had a picture and nothing to post with it: it has the words, Copy, and X, Threads and Bluesky opened with them filled in. (6) A clip and a record opened from a story lead back to it. (7) The message that a video is being made was pinned over the top of the page, because its class name was also the loading bar's (`.busy`, now `.busy-top`). A clip cut for a story and put on the site shows on the story's public page. The commentary job itself had been broken since 21 December (`docs/areas/studio.md`).
- **A clip's page and YouTube, from the mocks** (2026-12-25; `site/pages/clips-admin.ts` `renderClipAdmin`, `commentary.ts` `commentaryRows`, `clips-youtube.ts`, `rows.ts`; `tests/admin-walk.test.ts`, `tests/yt-insights.test.ts`). A clip's page opens on the video, Send it out and the two downloads, then rows: caption and posting (open while it has gone nowhere) and the tall version; what can be made from it (commentary, a news package, then and now, a piece); and what is known about it (the words, why it was cut, fact-checks, its page, taking it off the site). YouTube leads with what the last weekly review found and any rule it suggests, then the most watched clips, with the tables, rules in use and tests running each in a row under More. Nothing was removed from either. A link to a row (`#send`, `#fc`, `#review`) opens it.
- **Accounts and Clip sources are lists** (2026-12-25; from the mocks; `site/pages/settings.ts` `accountList`, `clips-sources-admin.ts`, `rows.ts`; `tests/admin-frame.test.ts`, `tests/sources.test.ts`). Accounts is one row for each thing Canopticon can be connected to, under Needs a look, Connected and Not connected. Connect opens that one's steps in place; every step, key box and Disconnect that was on the page is inside its row. Old addresses (`#shorts`, `#traffic`, `#set-factcheck`, `#set-fetcher`) open the row they meant. Clip sources is one row a source: its logo, what it gave this week and its switch. Its numbers, limits, failures and Check now open under it. A source whose newest event was a failure, and the home downloader when it is off with videos waiting, come first. When it looks, the stories several sources are on, and which sources earn their place are at the foot.
- **Stories is three tabs: Following, Coming up and Making** (2026-12-25; from the rough mocks he said "go ahead" to; `src/story/making.ts`, `site/pages/making.ts`, `site/pages/rows.ts`, `tests/making.test.ts`). `/admin/making` lists everything begun and not finished, of every kind, with where it stands: pieces and research with something written, videos with shots still to record, and commentary, news packages and video essays, with what waits on him first and what he has not touched in three weeks folded. Video ideas, Videos and Practice open from it and keep its tab lit. "Write a piece" opens Home with the box begun (`/admin?begin=piece`). `rows.ts` is the list the other pages from the mocks are built from.
- **A walk through every Admin page on a phone** (2026-12-25; his "go" to it; `tests/admin-walk.test.ts`, `tests/admin-frame.test.ts`). Every page a link in Admin reaches was opened at 390 wide on the test copy, as someone who had never seen it. Fixed: what needs him is one list, on Home, and What ran no longer keeps a second one that disagreed with it or asks him to turn autopilot on (the dates set on older pieces are folded at its foot); the Clip desk says how things stand once while he posts by hand; the page of clips to upload is called Clips not on YouTube yet; the Accounts tab opens a page called Accounts; the weekly email says in words why it cannot send; the rate decisions on Coming up are a list that fits, and the page's gaps are gone (a class name it shared with the public evidence table); the networks table on Accounts stacks and is folded; an empty Videos page leads to Video ideas; Practice has a way back and written dates; small buttons are at least 38 pixels tall on a touch screen. **Waiting for his word, with rough mocks first**: Clip sources, YouTube, Accounts and a clip's page, which are too long and explain too much, and whether Video ideas, Videos and Practice belong under Stories.
- **The first story got to a finished draft** (2026-12-25; `src/write/check.ts` `waitsOnDocument`, `site/pages/chat.ts`; `tests/own-stories.test.ts`). On the live site: research in the story (52,790 characters, about 35 minutes, $1.57), kept in his uploads, then a piece written from it in the same story (12,972 characters, 8 cents), left unpublished. One thing held it: a piece cannot go out before the report it quotes, and the page offered "Ask it to fix this", which the chat cannot do. That problem now has "Open your uploads" beside it, and only what the chat can fix is asked of the chat.
- **What the first story taken the whole way found** (2026-12-25; `src/story/view.ts` `tooLittle`, `researchFor`, `storyThin`, `src/chat/turn.ts`, `site/pages/chat.ts` `emptyCard`; `tests/own-stories.test.ts`). A new story was started on the live site by the number a company is filed under, one payment was kept, and its chat was asked for a piece. The writer, which reads only what Canopticon holds, searched about thirty times and wrote nothing. Three breaks, fixed: (1) a story with fewer than three things kept, no research and nothing published now has the chat say so and ask to research it first; asked again, it starts the writer. (2) Research made in a story is given to that story's writer by its id, whether or not it is out; before, only what he kept and what was published was. A kept payment now carries the government's own link. (3) A chat where nothing was written says so, with "Research it first" and "Find more to keep", and "Write a piece from it" on a report stays in the story, where it used to open the old writing page and lose it. **The live check never carries a draft's words**: `GET /v1/admin/story` gives the length, the state and the count of problems, because what a probe reads is committed to the public repository.
- **Start a story from anything found** (2026-12-25, the author, with the plan open: "i thought we were working on the system"; then "yes", to fixing where Find does not lead to Story; `src/story/own.ts`, migration 0127 `own_stories`, `operator/routes/stories.ts`, `site/pages/story-start.ts`, `story-admin.ts`, `find.ts`; `tests/own-stories.test.ts`). Every step of the plan was built and the path through them was broken in the middle: a story was a line of `content/stories.json`, which only a code change could add, and Search had no way to one. **Now**: a search offers "Start a story about …", and every payment, answer and moment found has "Keep for a story", which asks which one, or starts one with it. After that the search stays with the story (`for=`), Keep is one press, and "Always look for …" adds the search to the story's names. The Stories tab has "Start a story", and so does each story the clipper found, whose clips then file there. Home lists the ones he started. **A story he starts is private**: "Only you can see this". It can go on the site once a piece from it is published, and shows its pieces and clips there, never what he kept. **Name and settings** on a story renames it, puts it on or off the site, and closes it; closing takes it off the list and deletes nothing. The site's own eight stories can be renamed (which changes the site) and closed (which does not). `followed()` is now `src/story/own.ts` and reads the database; `storyDefs()` stays the public list and only ever holds what is on the site. The actions take JSON too, for the probe.
- **Published is one page** (2026-12-25, step 6 of `docs/admin-plan.md`, the author: "okay go ahead"; `site/published-data.ts`, `site/pages/published.ts`; `tests/published.test.ts`). `/admin/published` lists every piece a reader can follow and every clip on the site, newest first or most viewed, each with how often it was seen and the networks it went to. Four numbers on top (visitors and pages opened over 28 days, clip views off the site, the weekly email), each opening its page. **Not sent yet** holds the last two weeks' that have gone nowhere.
  - **A piece has its own page** (`/admin/published/piece?at=/articles/…`): its post, the accounts and sites to send it to, the picture that goes with the link, and the clips that bear on it. It replaced the Posts page; `/admin/share` leads to Not sent yet, and "Mark all as sent" moved there. A clip opens the page it has always had. Nothing is posted without a button.
  - **It took the place of five tabs.** Clips is now called the **Clip desk** (`/admin/clips`, same page, same autopilot switch), and it, Clips to upload, Visitors, YouTube and Weekly email are linked from Published and lead back to it.
  - **The numbers**: a page's own from Google Analytics since it began counting (`pageViews` in `site/traffic.ts`, kept ten minutes); a clip's from what X, YouTube and Buffer reported (`seenOf`: one network counted once, by its larger number). What cannot be read says so and is never shown as zero.
  - A post made through "Open it in" happens on the other site, so nothing here knows of it: Mark as sent is for that.
  - Probe: `GET /v1/admin/published`.

- **Add-ons: every tool with a switch** (2026-12-25, step 5 of `docs/admin-plan.md`, the author: "Go ahead."; `src/addons/`, `site/pages/add-ons.ts`, `operator/routes/add-ons.ts`, migration `0126_addons_off.sql`; `tests/add-ons.test.ts`). `/admin/add-ons`, where Settings opens. Fifteen, each a source (federal payments, Question Period, recordings, web research, your files, coming up), a maker (pieces, clips, commentary, your own videos, record cards, practice) or an outlet (your site, social accounts, weekly email), with what it has now, its switch, and a page saying what it does, where it is used and what happens while it is off. **All of them start on; nothing changed when this shipped.**
  - **One list**, `src/addons/list.ts`. A new tool goes there first. `on("clips")` (`state.ts`) answers anywhere in a render, because the set that is off is read once per request and kept with it; outside Admin everything is on.
  - **Off takes it out of** the menus, Home, Search, the story pages, the clip page and the chat, which says it is off when asked for it. Its own pages show a button to switch it back on. A button pressed on a page left open does nothing and says so. Nothing is deleted, and what is live on the site stays live. The site has no switch.
  - **Some need another**: clips need recordings, commentary needs clips, record cards need payments.
  - **Clips off stops the clipper's own checks** (`src/index.ts`). **Social accounts off stops every post**, waiting ones included, and nothing is posted if the switch cannot be read (`clips/queue.ts`). Posting by itself is still its own switch on the Clips page, and was off when this shipped.
  - A clip's own page and a story's page open whatever is off. Kino Casino is not in the list: it is on hold, and whether it belongs in Admin is not decided.
  - Probe: `GET /v1/admin/add-ons`.

- **The other seven stories have the same page** (2026-12-25, the author, asked whether to: "Okay, sure. Go ahead."; `content/stories.json`, `src/story/find.ts`; `tests/story-page.test.ts`). Each has `follow`, the names its page looks for, taken from what its pieces are about and tried against the live record first with `GET /v1/admin/story/names?n=name~as spoken~as paid|…`. New in `follow`: `paid: ""` is a subject spoken of and never paid ("sunset clause"), and `said: ""` is a company looked for only in the payments, because the captions' word matching ignores endings and finds "coherence" for Cohere. A story can have `from`, a day before which nothing said is counted: New federal powers starts on 1 June 2023, since Parliament reuses bill numbers and an earlier C-39 was about something else.

- **A story in one place: the car industry** (2026-12-25, step 4 of `docs/admin-plan.md`, the author: "go"; `src/story/`, `site/pages/story-admin.ts`, `operator/routes/stories.ts`, migration `0125_story_items.sql`; `tests/story-page.test.ts`). `/admin/stories/car-industry`, from the top of the Stories tab. **Gathered** counts what the record holds on the story's names, one line each, opening a list: what he kept, federal agreements by who received them, answers in Question Period, moments on video, the statements on file and the research its pieces rest on, with how many are newer than his last piece on it. **Made** is every piece, clip and chat, what is not finished first. The box begins a chat that stays with the story.
  - **The names** are `follow` in `content/stories.json`: `name`, and where they differ `said` (as spoken) and `paid` (as the payments file spells it: Stellantis is FCA Canada). He can add and take off names on the page; those are rows of `story_items`. A story gets this page when it has `follow`. Payments match the recipient only; Hansard and the captions match the words, so Ford the premier is not Ford the company.
  - **Keep** on a list keeps that thing for the story. The words stored are read again from the record by code, never taken from the page. A piece or research begun from the story is given everything kept, with the links and the rule for quoting it, and the pieces already published.
  - **What is written from a story's chat and published joins that story**, here and on its public page (`piecesOfStories`, read with the uploads).
  - **The chat can now search** (`search`, every chat: `src/find/all.ts`) and, in a story, look at its newest (`look_in_story`). Answers link to Hansard, a record or a page.
  - Probe: `GET /v1/admin/story?slug=car-industry` gives counts, public records and the time taken.

- **One search** (2026-12-24, step 3 of `docs/admin-plan.md`, the author: "continue with the next step in the admin plan"; `src/find/all.ts`, `site/pages/find.ts`, `siteHits` in `site/pages/search.ts`, `scripts/fixture-said.mts`; `tests/one-search.test.ts`). Search opens on `/admin/search`: one box over **Money** (federal grants and contributions), **In the House** (Question Period since 2016), **Recordings** (every sentence the clipper has read) and **Yours** (pieces, research, every cut whether or not it is on the site, chats). All shows the best few of each, with what can be done: open the record and make its card, find an answer's video, cut a moment, or open the clip already cut from it. A search of several words puts the payments that hold them side by side first (sorted by size alone, "Canada Water Agency" led with relief agencies), and quotation marks keep words together in every part. A chip shows one part in full. Nothing calls a model, so a search costs nothing. The four run side by side; one that fails or takes over 15 seconds says "did not answer in time" rather than looking empty. **What was paid** and **What was said** stay beside it as tabs, with their filters and the box for pasting a link. A cut started here comes back here (`back=search`). Probe: `GET /v1/admin/find?q=&in=` gives counts, the time taken and the first public results.

- **Five places** (2026-12-24, step 2 of `docs/admin-plan.md`, the author: "Okay, great"; `site/pages/admin-frame.ts`, `site/pages/clips-tabs.ts`, `site/pages/chat.ts`, `src/site/routes.ts`; `tests/admin-frame.test.ts`). The menu is **Home, Stories, Search, Published, Settings**: down the left on a computer, along the bottom on a phone. **Home** (`/admin`) is the chat's opening page with everything that needs him: changes and uploads waiting, a source or the home downloader failing, pieces resting on a changed document, good clips not on YouTube, and stories with nothing written. `/admin/chat` leads there; a chat keeps its address. The old Overview is **What ran** (`/admin/today`), linked from Home. The pages there were before are tabs inside a place, at their old addresses, until each is rebuilt: Stories (Stories, Coming up, Video ideas, Videos, Practice), Search (What was paid, which was Records; What was said, which was Footage), Published (Clips, Posts, Weekly email, Visitors, YouTube), Settings (Accounts, Clip sources, Brand). Admin's header no longer carries the public menu. The close-up tests and This week in Parliament are linked from nowhere and still open. This replaces the nine places below.

- **One chat; Writing leaves the menu** (2026-12-24, step 1 of `docs/admin-plan.md`; `src/chat/turn.ts` tools `start`, `find_documents`, `read_document`, `find_work`, `open`; `src/chat/piece.ts`; `site/pages/chat.ts`; `site/pages/admin.ts`; migration 0124; `tests/chat.test.ts`, `tests/admin.test.ts`). The author had asked what the difference was between Writing and the chat: they ran the same writer behind two doors. The chat now starts web research, tests a claim and reads a document closely as well as writing, each shown beside the conversation with its own buttons (Keep it, Write a piece from it, Go deeper; Show it on the document's page), a Stop button and a true line on where a report stands. **`/admin/write/<id>` opens in the chat**: `forDraft` makes the chat for work begun in Writing, from a story, an event or a document, once, and sends its first message if it had one waiting. Older work is in the same list as the chats. **`/admin/uploads`** is the other half of the old page, what waits for a decision, reached from the chat's first page; `/admin/write` redirects there. Stories from the clips is a tab of Clips until step 4. `renderWorkspace` in `site/pages/write.ts` and its script are no longer reached; they are kept until he has used the chat for a while, then to be taken out.
- **Writing in the chat** (2026-12-24, the author, offered it as the next step: "okay cool looks good whatever you recommend"; `src/chat/piece.ts`, `start_piece`, `find_drafts` and `open_piece` in `src/chat/turn.ts`, `site/pages/chat.ts`, migration 0123, `tests/chat.test.ts`). Asking the chat for a piece, or to go on with one he started, hands that chat to the writing workspace's own writer (`write/agent.ts` `runTurn`): the same instructions, the points shown to him before anything is written, every quotation checked. `admin_chats.draft_id` joins the two, so the piece is also in Writing. The page shows the piece beside the conversation (click a paragraph to ask about it), what still keeps it from publishing with a button to have it fixed, and Publish, Publish the changes and Take it down, through the workspace's gates. Reports can be added in the box; they wait in Admin like any upload. The writer is the usual engine unless he asks for Claude. **An answer goes on when the page is closed:** `work_beat` is refreshed while one is being made, and the every-minute check (`finishCutOff`, `src/index.ts`) picks up one that has been silent for a minute, four times at most; the page waits and shows it when he comes back. It finishes only what he asked for, so standing rule 4 holds. **Not in it yet:** the text of pieces published from the repository (most of the site) cannot be edited from the chat, and web research stays in Writing.
- **Chat: change the site by asking** (2026-12-24, the author, shown a rough mock and the plan in `docs/what-canopticon-is.md`: "Go ahead."; `src/chat/store.ts`, `src/chat/turn.ts`, `src/site/edits.ts`, `site/pages/chat.ts`, `operator/routes/chat.ts`, migration 0122, `tests/chat.test.ts`). `/admin/chat`, first in Admin's menu. He says what he wants in plain words; Claude (Sonnet 5.5, a few cents an answer, at most 40) looks at the front page, the pieces and the photographs with tools and proposes a change, shown as each old and new value with a picture of the result. **It changes four things:** which piece leads the front page, and a piece's title, line or photograph where it is listed (cards, lists, the shared-link picture). A piece's own page keeps its own title, because retitling is a correction (standing rule 9). Nothing is live until Publish; Undo brings back what was there. Every figure in a new title or line must be in the piece, checked in code (`resolveEdits`). A change is a row of `site_changes` that is never overwritten: the site shows every live row in the order it was published, read into memory with the uploads (`site/uploads.ts`), and `withEdits` draws a preview without touching what readers see. A chosen lead stays until he changes it, and the section is headed "Start here" instead of "Newest" while it is not the newest news piece. Chats and changes carry a writer and a publication, so others can join later. The handlers take JSON too, so the whole path runs through the probe: `POST /op/chat/start`, `/op/chat/<id>/send`, `/op/chat/change/<id>/publish`, `/undo` or `/drop`.

- **Records is a ninth place** (2026-12-22; `site/pages/admin-frame.ts`): Overview · Traffic · Writing · Clips · Studio · **Records** · Send out · Brand · Settings. The desk itself is in `docs/areas/records-desk.md`.

## Entries moved from CLAUDE.md

- **Taking over a workspace conversation** (2026-12-13, the author: a research run on Alberta's Compassionate Intervention Act cost $9.42 and he wants the credits for clips; "take over from here … then clear it from the admin"): probes `GET /v1/admin/write/list`, `GET /v1/admin/write/draft?id=` (body, notes, what he typed), `POST /v1/admin/write/stop?id=[&close=1]` (Stop; `close` sets `meta.closed`, which takes it off Admin's Your work while its spend still counts), `GET /v1/admin/upload/text?id=` and `POST /v1/admin/upload/remove?id=[&execute=1]` (an upload by id or slug; the workspace names uploads by slug). The report was finished in a Claude Code session from the Gemini draft, the run's 48 notes and the primary studies, and published as `content/research/alberta-compassionate-intervention-act.md`; both waiting copies were removed from Admin.
- **Traffic** (2026-12-17, the author: "can you read my google analytics", then "go ahead"; `site/traffic.ts`, `site/pages/traffic.ts`, `tests/traffic.test.ts`): Admin has a **Traffic** place (`/admin/traffic`, after Overview): visitors right now, visitors, page views, new visitors and time on the site against the period before (7, 28 or 90 days), visitors a day as bars, where they came from (GA's channel groups) and the sites that sent them, the pages read, and countries, read from the GA4 property the site's Google Tag Manager feeds, through the Google Analytics Data API (`batchRunReports`, `runRealtimeReport`, kept five minutes per isolate). **Settings → Site traffic** connects it: the Google app kept for YouTube is approved once more for `analytics.readonly` only, with the Google account that owns the property (a YouTube key may be a brand account), kept as `ga_oauth`; Google sends the approval to the YouTube callback (the one address registered on the app), which hands a pending `slot: "ga"` to `gaCallback`; the account's properties are listed through the Analytics Admin API (`accountSummaries`) and the one named for canopticon is chosen, else he picks (`/op/admin/ga/property`). Prerequisites, written out on Settings: switch on the **Google Analytics Data API** and **Google Analytics Admin API** in the same Google Cloud project. Read-only probe: `GET /v1/admin/traffic?days=28[&fresh=1]` (no tokens or addresses).
- **Search Console** (2026-12-17, the author's "yes lets do all 3" after Analytics; `site/search-console.ts`, `tests/search-console.test.ts`): the Analytics key (`ga_oauth`) is now approved with the `webmasters` scope too (`gaAuthorizeUrl`; the granted `scope` kept on the key, `scGranted`), and the callback finds canopticon.com's Search Console property (`listSites`, `pickSite`: the domain property first, never an unverified one; `scSite`, else `scError`). The Traffic page has **From Google Search** (`searchSection`, `#search`): clicks, times shown, click rate and average position against the period before, the Videos tab, Discover and Google News, what people searched, the pages Google sent them to, clips in Google's video search, the three sitemaps with **Send to Google** (`submitSitemap`, `/op/admin/sc/sitemap`, the only write) and **Is a page on Google?** (URL Inspection, `/op/admin/sc/inspect`, answered in one sentence, `inspectionWords`). Settings → Site traffic has a Search Console line (`scRow`: Reconnect Google, Look again, `/op/admin/sc/look`). Prerequisites written out there: the same Google account owns canopticon.com in Search Console, and the Google Search Console API is enabled. Probe: `GET /v1/admin/traffic?search=1[&fresh=1]`.
- **Admin consolidated** (2026-12-11, the author: "so much going on… take a good look at everything and let's consolidate"; `site/pages/clips-tabs.ts`, `tests/admin-frame.test.ts`): Admin's menu is seven places, **Overview · Writing · Clips · Studio · Send out · Brand · Settings** (Email, Share and Practice folded in). A place with more than one page has one tab row (`TAB_GROUPS`, `clipsTabs`): Writing = Conversations, **Stories from the clips** (the story desk, moved out of Clips); Clips = Clips, Footage; Studio (`/admin/clips/essays` first) = Video essays, Practice, with commentary and package pages in it; Send out (`/admin/share`) = Posts, Weekly email. To upload is a filter on the Clips list, "All cuts / Not on YouTube yet" (`clipsFilter`; `/admin/clips/uploads` lights the Clips tab), and every row there plays its cut in place (`.up-v`). This week is no longer a tab: it is linked from Behind the scenes, and the week cut is a row like any other. The Today card is one sentence ("Today, <day>: N cuts made, M waiting to be cut."), the rest folded; Check for recordings moved into Behind the scenes as **Look for new videos now** (autopilot looks every half hour); the On the site tab is gone (the menu has View the site). Old addresses are unchanged.
- **Overview, the home screen** (2026-12-10, the author: "bring it together, polish… I'm gonna be using it"; `site/admin-home.ts`, `site/pages/admin-overview.ts`, `tests/admin-frame.test.ts`): `/admin` opens on a strip of six tiles (autopilot on or paused, cut today and waiting, posted to X and to TikTok-and-Shorts against the day's limits, spent today and this month, uploads waiting; a tile turns clay when something is off), then **Needs you** (only what waits on a decision, each with its button: autopilot paused with Turn it on, follow-ups past due, pieces to re-check, stories with strong clips and no piece, clips scored 7 or more not on YouTube, uploads waiting to publish, X or Buffer not connected; "Nothing waits on you" otherwise), **Best clips, last two days** (thumbnails with score and where they went), **Going out next** (the next three on X and on TikTok, YouTube and Instagram, from `lineUp`), **Coming up** (follow-ups not yet due) and **Activity** (three days shown, the rest folded). `homeData` reads it all at once, each part best effort. `todayWork` in `clips/data.ts` is exported for it.
- **The story desk** (2026-12-10, the author: "we need to write more based on all this stuff … merge the video and the writing, it can inspire new investigations, research, essays, ideas"; `clips/desk.ts`, `site/pages/story-desk.ts`, migration 0095 `story_desk`, `tests/desk.test.ts`): **`/admin/clips/stories`** (Stories to write, linked from the Clips page) lists the running stories (`clip_moments.story`, one however it is capitalised) of the last `DESK_DAYS` (14) days with a clip scored `DESK_MIN_SCORE` (7) or more (8 outside the House), those with clips no published piece covers first (`groupStories`, `rankStories`: no piece, best score, how many, newest), then "Written about already" and "Set aside" folded. **Write a piece** or **Research it** starts a conversation in Writing whose first message (`storyBrief`, assembled by code, no model) holds up to six of its clips as captioned turn by turn with their pages, backgrounds and recordings; the pieces already published on it (build on them, say what is new); its story file's last statements, approved contradictions, open questions and next date; and what was said in the House about it before its first clip (`saidBefore`: Hansard searched for the story's name as a phrase, else all its words, else its first two (`hansardSearches`: the editor's story names are seldom said as phrases), one per year newest first, eight at most, each with its link, `hansardLink` now in `clips/hansard.ts`). The brief says the clips are live captions to check, not record documents (plain quotation marks and Sources, never `<q>`), and asks for the opening and points first, no draft until he says go. Pressed again, it opens the same conversation. Set aside / Put it back. **See what it would be given** shows the brief. Probes: `GET /v1/admin/clips/stories`, `GET /v1/admin/clips/stories/brief?story=`. **This week's test** (same day): `POST /v1/admin/clips/week?test=1` arranges Monday to today under the key `test-<Monday>`, marked as sent to Substack so it never posts; the first (Monday to Thursday 7 to 10 December, 11 cents, five stories) cut with a title card at each story and was taken off the site (`POST /v1/admin/clips/hide?id=`); `GET /v1/admin/clips/frames` takes `?id=` for any clip. The stored X limit was set to 1. **Buffer had only YouTube and TikTok connected** on 10 December: Substack (and Instagram) must be connected in Buffer before the Substack lane posts.
- **The brand book** (2026-12-10, the author: a page that always updates "whenever we generate imagery, the logo, basically ads, or like these cover images", to watch the style and "the vocabulary of how we're … describing what Canopticon is" grow, like a timeline; `site/pages/brand.ts`, `brand-css.ts`, `tests/brand.test.ts`): **`/admin/brand`** (Brand in Admin's places): the mark on light and dark, Geist, the palette from `COVER_TOKENS`; **the words** (every line, dated, grouped as on the site now, on the banners, tried, dropped); **everything made**, newest first, each entry with its files to open and download; two entries are live (the newest covers and the newest clip stills, from the site). Data is `content/brand/brand.json` (`lines`: date, text, where, status, note; `entries`: date, kind Logo | Banner | Covers | Clips | Site | Ad | Video, title, note, files, live covers | clips), build-checked (`brandBook` in `build-content.mjs`: dates, kinds, statuses, every file present), files in `content/brand/files`, copied to R2 at `brand/<name>` by the deploy when added or changed and served signed in at `/admin/brand/files/<name>`. **Whenever a session makes brand imagery or new marketing words** (a logo, banner, ad, cover style, clip look, tagline), add the files to `content/brand/files` and an entry or line to `brand.json` in the same PR. The first entries: the 8 December banners (three lines on deep blue: "An instrument for seeing what you live inside.", "What surrounds you is the hardest thing to see.", "The watchtower, turned around.", as X headers centred and beside the logo and as YouTube banners; the light X header "Everything is on the record. Almost no one reads the record."), the logo files, the logomark, the cover style, both clip looks, the site palette.
- **Admin, started over** (2026-12-08, the author: "way too much going on… more professional, like a SaaS… mostly automated, with the history of what it's automating"; `site/pages/admin-frame.ts`, `admin-overview.ts`, `settings.ts`, `site/admin-activity.ts`, `tests/admin-frame.test.ts`). Every Admin page sits in one frame: places down the left (**Overview** `/admin`, **Writing** `/admin/write`, **Clips**, **Email** `/admin/digest`, **Share**, **Settings** `/admin/settings`), the page on the right. **Overview** is the day's clip, Coming up (dated follow-ups, six shown) and **Activity**, a log by day read from the tables the work already writes (clip recordings read, picks, cuts, posts, pieces published by date, uploads published, the weekly email, share posts; `activity()`), nothing stored for it. **Writing** is the old desk (conversations, composer, uploads waiting) without the follow-up, stale-marks-aside, email, share, names and held cards; desk actions redirect to `/admin/write`. **Settings** holds every connection: Claude (links `/admin/claude`), X and Apify (`clipConnections`), Bluesky and Mastodon (`accountsSection`), the email's status; key forms redirect back to Settings. **The old processing pipeline is retired**: Publish no longer queues it, Admin no longer shows or drives it, and `POST /v1/admin/processing/retire?execute=1` closed the rows left (20 on 8 December: 11 failed on Workers AI, 7 stuck running). The edit-in-place panel (Claude beside an article as you browse, signed in) is the next build.
- **Send it out** (2026-12-03, the author's "go" on making submissions automatic where a site allows it; `site/share.ts`, `site/share-accounts.ts`, `site/share-data.ts`, `site/pages/share.ts`, `tests/send-it-out.test.ts`). **`/admin/share`** lists each piece dated in the last two weeks (everything `followItems()` carries) with a post written from the piece's own title and one-sentence short version, no model: `shortPost` fits X (a link counts 23) and never cuts a sentence (the summary, else its first sentence, else the title alone); `longPost` is title, sentence, link. The post is editable in its box; `site.js` keeps the count and the links in step. **Posting by API, by button only** (standing rule 4): Bluesky (an app password; the link rides in a card with the site's share picture) and Mastodon (an access token), each connected by pasting its key on the page: tested at once, stored encrypted in `operator_secrets` (`getSecret`/`putSecret`/`dropSecret` in `write/stored-key.ts`, which now holds any named secret), never shown again. Posting was tested against stand-ins for both networks; no live account had been connected when it shipped. **Opened, not automated**: X, LinkedIn, Threads, Reddit, Hacker News and email are links to each site's own submit page with the piece filled in (`intents`), because Reddit and Hacker News refuse automated posts and LinkedIn's API needs an approved app. `share_sends` (migration 0075) records each post made and each piece marked as sent ("Mark as sent", "Mark all N as sent", "Put it back"); Admin shows a card with the count not yet sent (`shareCard`) and a Send it out link in its head line. **On deploy** (`deploy-api.yml`, after IndexNow, never failing it): when a piece changed, the feed hub every feed names (`HUB` in `feeds.ts`, WebSub) is told about `feed.xml`, `feed.json` and each field's feed (nothing had ever pinged it), and the Internet Archive is asked to save each changed piece (up to 12). `.github/workflows/archive-site.yml` (by hand) saves every page in the sitemap, slowly.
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
