# The plan for Admin

Agreed 24 December 2026. Chris, after the chat went live: "let's come up with a full plan first … upgrade / redo the admin and everything", because designing it for a user "might start to show us a shape, because we're actually designing the software rather than it just being a sprawling toolset"; the tools should "make sense, as specific features, integrations you could toggle on and off". Shown the plan: "sounds good."

The full version he read is the Claude Doc "Canopticon Admin: the full plan". This is the short one a session needs.

**The shape: Find, Story, Make, Send.** You find something, follow it as a story, make something from it, and send it out. The story is the centre.

**Five places:** Home (the chat, what needs him, the stories he is on), Stories, Search, Published, Settings. Clips was added on 26 December and Studio on 27 December 2026, both his asks.

**Every tool is an add-on he can switch on or off, of one of three kinds.** Sources, where material comes from: federal grants, Hansard, recordings, web research, uploads, events. Makers, what can be made: pieces, clips, videos, commentary, record cards, practice. Outlets, where it goes: the site, social accounts, the weekly email. A new idea has to be one of the three. Off hides a tool everywhere and deletes nothing.

**The test for every page** is a writer who has never seen it, with one story they care about.

| Step | What changes | State |
|---|---|---|
| 1. One chat | Research, claims, close reading and uploads move into the chat; Writing leaves the menu | Built 24 December 2026 (`docs/areas/admin.md`) |
| 2. Five places | The new menu and Home, the old pages inside it | Built 24 December 2026 (`docs/areas/admin.md`) |
| 3. One search | Money, what was said, video and research in one box | Built 24 December 2026 (`docs/areas/admin.md`) |
| 4. Stories | The story page, for a single story first, shown to him before the rest | Done 25 December 2026: the car industry first, then the other seven (`docs/areas/admin.md`) |
| 5. Add-ons | The switches, and a page for each | Built 25 December 2026 (`docs/areas/admin.md`) |
| 6. Published | What is live, its numbers, and sending it out | Built 25 December 2026 (`docs/areas/admin.md`) |
| 7. Accounts | It was "one other person". On 25 December he said it is "more like just open for people to sign up and make their own account", and "we're not there yet" | Waiting; the thinking is in `docs/what-canopticon-is.md` |

**The path between the steps** (25 December 2026). With 1 to 6 built, the walk a new person would take still broke between Find and Story: only a code change could start a story. Starting, keeping from a search, naming and closing one were built that day (`docs/areas/admin.md`), and one new story was to be taken the whole way to a draft to find what else gets in the way.

Editing the text of older pieces from the chat fits after step 1. The clipper keeps running throughout.

**After the steps** (25 December 2026). Every Admin page was walked on a phone as someone who had never seen it. The small problems were fixed, and five pages were rebuilt from rough mocks he said "go ahead" to: Stories (Following, Coming up, Making), Accounts, Clip sources, a clip's page and YouTube. All five are built from one list (`site/pages/rows.ts`): what needs a look first, then a row each, with numbers and explanations under the row.

**For later** (his idea, 25 December 2026): commentary with other people. He sends a link to two or three commentators; each watches the clip on their phone and records or uploads a take, with no account; the takes come back to Admin and are cut into one video with the clip, the speakers side by side or in turn. To settle then: whether each person approves the finished cut before it goes out. It would be the first way for someone else to use Canopticon without signing up.

**Decided 30 December 2026:** the word is "Projects", his own, and a project holds its research (`docs/areas/admin.md`). The public site keeps "Stories" for what it is following.

**Not decided:** whether other people can use the clipper, since cutting video is the costly part; whether Kino Casino belongs in here.

**Hidden, not deleted** (24 December 2026, his "Okay, great"): the close-up tests and This week in Parliament. Nothing links to them; `/admin/clips/closeups` and `/admin/clips/week` still open.

**The public site's menu** was asked for next, before step 3, and built the same night in the same shape: Stories, Ideas, Videos, Library (`docs/areas/site.md`). Step 4's story page in Admin works on the same stories (`content/stories.json`).

## The research and writing tool as the centrepiece: ideas (26 December 2026)

The author: "one of the possible big things we work on … a really good research
and writing tool that could be like a keystone of Canopticon." Offered to him,
**the first three built on 26 December (`docs/areas/workspace.md`), the rest
not decided**.

1. **The researchers use the record's own data.** Today the team's tools are the
   web and the site's documents (`RESEARCHER_TOOLS` in `src/write/team.ts`);
   the payments file, Question Period and the recordings are reached only by
   the chat's search. Give them those, and have figures worked out by code with
   the working shown. Offered as the first to build.
2. **One store of checked facts across reports.** Notes belong to one report
   (`src/write/notes.ts`) and are lost to the next. Keep them, start each
   report from them, and show where two sources disagree or a figure has been
   replaced.
3. **A step that looks for the point.** Several rival points from the evidence,
   each argued against, before he picks. **Built 26 December 2026**
   (`docs/areas/workspace.md`).
4. **He steers part way.** After the first round it shows what it is finding and
   asks which way to go, without stopping if he is away.
5. **It learns from his edits.** What he cuts and rewrites is kept as examples
   the writer reads.
6. **Fewer sources, read more closely.** Onweller et al. 2026
   (arXiv:2605.06635) found citations got less accurate the more two models
   searched. To be tested here before anything changes.
