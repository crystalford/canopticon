# Names

One page for each company, group or person that public money and public talk
have in common: what Ottawa agreed to pay it, every time it was named in
Question Period and by whom, the clips and recordings, and the pieces here
that mention it.

- The names: `packages/api/src/names/list.ts`. Matched by hand.
- The reads: `src/names/read.ts`. Kept for a day; an edit to a name shows at once.
- The page: `src/site/pages/name.ts`, `/names/<slug>` and `/names/<slug>.md`.
- Tests: `tests/names.test.ts`.

## Adding a name

1. Find every spelling in the payments file (`/paid?q=<name>&in=recipient`).
   A company is often filed under an older legal name or a number.
2. Find every name it is said by with `GET /v1/admin/story/names?n=...`, the
   former and short ones too. Leave out a word that means something else.
3. Write one or two sentences on what it is, and the other names with where
   each is used.
4. `unlisted: true` keeps it live, unlinked and out of search engines.

## What a page may claim

- Money is what was agreed, in federal grants and contributions only.
- An agreement stands in the quarter a department first reported it. The
  file's own start date can be years earlier (Stellantis's 2022 agreement
  starts in 2018).
- "Named" is a question or an answer in Question Period that says one of the
  names, or is listed under it. The quoted lines are only ones that say it.
- One line from each party, the newest, whatever it says.

## Log

New entries go here, newest first: the date, what changed, where the code is, and why.

- **Stellantis is the first** (2026-12-25, the author: "Go ahead", on one page for each name, Stellantis first so he can look at one before the rest). Until now the payments and what was said were two searches, and they often use different names: Stellantis is "FCA Canada" in the file. The two stand on one line of time: a dot for each agreement, sized by its amount, over a bar for how often the name was said that quarter. Live and unlisted until he has looked at it. Next, if he says so: the names on `/never-named` and the ones the stories follow.
