# Harvest: what every research report can become

Not served. Written 2026-12-03 after the author asked that every report he runs
yield Canopticon work without his having to ask each time ("is there an essay,
theory, pattern, more research, an innovation, a coined term, an ambitious
idea, a thesis, a method… to be honest there should be more than what I'm just
naming"). Every report he hands over, for any project, is published and then
harvested by this file. The running list of scouting candidates stays in
`docs/scouting.md`; how good angles are found is `docs/research-angles.md`.

## When

After a report is published to the record (or held, if he says so), in the
same session, before anything else. A report made for Aldershot or Ancaster is
still harvested for Canopticon: product research is full of findings that
stand on their own.

## What to look for

Read the report for each of these. Most reports yield five to fifteen
candidates; keep every one in the log below, ranked.

**Pieces to publish**
1. **Essay**: an argument of the author's kind that the report's evidence
   carries further than the report does.
2. **Brief**: one question the report raises and answers only in part.
3. **Theory**: a pattern that recurs across this report and earlier pieces,
   stated as a mechanism with a remedy.
4. **Coined term**: a thing the report describes with no good name.
5. **Method**: a procedure in the report that works outside its project, as a
   paste-in instruction.
6. **Proposal**: an ambitious idea the report makes possible, with a demo.
7. **Probe**: a looser idea for the author to explore in his own words.
8. **Thesis to test**: a claim the report leans on that has not been tested
   (for Test a thesis, or a Research-mode run he starts).
9. **Checked piece**: a list, benchmark, forecast or promise in the report that
   can be checked against what came after.
10. **Join**: two reports or pieces in the record that answer each other and
    have not been set side by side.
11. **Number worth charting**: a figure or table that would make a bar chart,
    a CSV or an embed.
12. **Open question**: something the report says no one has measured, for
    `/questions`.
13. **Term we use**: a standard term the report relies on that belongs in
    `glossary.json`.

**Work on what is already published**
14. **New evidence** for or against an existing theory (a proposition to
    regrade, a counter-example, a worked example).
15. **Correction or update** to a live piece (a figure superseded, a follow-up
    due).
16. **News hook**: a dated event the report points at, with a follow-up date.

**Things to build**
17. **Canopticon feature**: something the report shows the site itself should
    do.
18. **Product problem**: a problem in Aldershot, Ancaster or another project
    the report shows how to solve (noted for that project, not built here
    unless asked).
19. **Experiment**: a small test the author could run himself.

## How to judge a candidate

Run *The open seam*'s four checks: a **stake** (someone acts differently),
**open** (search before calling it new, and record what the search found),
a **seam** (two bodies of evidence not yet joined) and **movable** (doable
with reading, arithmetic and the sources at hand). Then:

- **New**: what it adds that the report itself does not say. A restatement of
  the report is not a candidate.
- **Joins**: which live pieces or theories it touches (search the content
  folder for the names).
- **Cost**: cheap (one session from sources in hand), medium (needs new
  sources), big (needs his Research mode, data or a build).

Rank by stake and newness first, cost second. Mark the top three.

## How to give it to him

A short list in the reply: the top three, each one line saying what it is and
what is new in it, then the rest in one line each, then a question with the
top pick marked recommended and a "decide for me" choice. The whole log goes in
this file. Leave the author's own situation out of every candidate.

## The log

### Aldershot: choosing and composing (2026-12-03)

`content/research/aldershot-choosing-and-composing.md`. Searches run: AI video
clip length against film shot length (already joined: invideo and Magnific
write that a 15-second clip holds several 4-second shots); the rule of three
in moderation audits (statistical auditing of moderation exists, arXiv
2306.07466, 2611.18437; its use for checking AI output by hand was not found).

1. **Done 2026-12-03** (the essay *What ten clean checks prove* and the method *Size a spot check*). **Method and essay: what a handful of clean checks proves.**
   The rule of three: n checks with no error bound the error rate below about
   3/n at 95%, so 10 clean checks of an AI's citations say only "under 30%",
   and 200 are needed for 1.5%. A frequency claim should count only what was
   checked. Joins the certainty handoff and the verification floor. New: the
   bound applied to checking a model's output, sources or quotes by hand.
   Cheap.
2. **Done 2026-12-03** (the essay *The fit-anywhere sentence* and the method *Find the fit-anywhere sentences*; the name is a working name, no `terms.json` entry until the author settles it). **Coined term and method: the fit-anywhere sentence.** A line
   that would sit as well over any other picture, or in any other piece on
   the topic, carries nothing of its own evidence (Mayer and Moreno's
   coherence effect, d 0.90 for removing extraneous material). A test: score
   the sentence against its own evidence and twenty others; if its own is not
   near the top, cut it. Names the commonest fault of AI prose. Joins the
   load-bearing core. Cheap; name to be settled with the author.
3. **Done 2026-12-03** (`content/checked-sources.json`, the build's stale list and Admin's Re-check card). **Canopticon feature: stale marks.** When a document a piece
   quotes or cites changes (the Rumble and video reports were replaced on
   3 December), mark the piece for a re-check, the way build systems mark
   dependents dirty and skip those whose inputs did not change (Mokhov,
   Mitchell and Peyton Jones 2018). Cheap to build at content build time.
4. **Checked piece: random against the benchmark.** Random scores matched
   published video-summary methods on SumMe and TVSum (Otani 2019). Run the
   same check on other benchmarks a field leans on. Joins the cleared target.
   Medium; known in machine learning, so search for which fields never ran it.
5. **Essay: a slate of options helps only when the options differ in kind.**
   Choice overload averages zero across 50 experiments (Scheibehenne 2010);
   parallel prototypes beat serial ones by comparison (Dow 2010). Medium.
6. **Method: estimate by your own record.** Best-guess thesis estimates
   averaged 33.9 days against 55.5 taken (Buehler 1994); show counts of the
   steps left and the person's own completion record instead of a time.
   Joins horizon collapse loosely. Cheap; well known, so only as a method.
7. **Brief: shots got shorter as generated clips got longer.** Shots averaged
   10.5 s in 1930–1955 and about 4 s now (Cutting); generated clips went from
   10 to 30 s in 2026 (the video report). Already joined by vendors, so only
   as a section of a larger piece.
8. **Term we use: outcome or length compliance**, early cutoff, MinHash: none
   used in two pieces yet; hold.
9. **Open question**: whether an arousal order (louder, higher, faster) reads
   to viewers as escalation. Untested (the report's E1).
10. **Product problem (Aldershot)**: the build order's first three items are
    ready to build (duplicate detection, risk tiers, narration gates).

### Earlier reports, threads named at the time (2026-12-03)

- Rumble: identifiers per surveyed user (**done**: the Rumble users brief),
  the retired metric (**done**: the retired measure theory), one counterparty
  in five roles (open).
- Generative video: the quadratic cost under a linear price (**done**: the
  brief *Generated video is sold by the second, and each second costs more
  the longer the clip*).
