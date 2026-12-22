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

### The mechanics of uncaptured dissent (2026-12-04)

`content/research/mechanics-of-uncaptured-dissent.md`, the author's Research-mode report on rebels who kept their spirit, run for Canopticon's voice and identity (the "Who Canopticon is" doc). It arrived as a file whose citations had been glued to the words ("them1"); they were set as [n] against its Works cited list, a garbled run of dollar figures was restored, and the two source lists were tidied. Searches run: Milgram's Condition 13 applied to automation and interfaces (already joined: Cummings's "moral buffer", 2004; an arXiv paper, 2605.21401; a 2026 essay, "Manufacturing Obedience", third-bit.com).

1. **Ledger done 2026-12-04** (`/corrections`); **the code is drafted in the "Who Canopticon is" doc, waiting on the author.** **Canopticon feature and identity: the code and the corrections ledger.** A written code of refusals, published as a page (no single-patron money, no exclusive leaks traded for control, primary records first, the other side in its own words, corrections public), on the model of Solzhenitsyn's itemized refusals and Fugazi's flyer terms; and a corrections ledger listing every correction and withdrawal with its date (the report's "self-correction cost" test; the site already has several: the withdrawn essays, the subsidy-ledger correction, the section 107 re-angle). New for the site; cheap. Top pick.
2. **Method: draw the ledger.** Albini's 1993 balance sheet as a procedure: take one unit of revenue (an album, a subscription, a grant, a subsidy) and lay out who takes what, line by line, until the surplus is located. Joins *Pay on proof*, the subsidy ledger, the Stellantis brief. "Follow the money" is old; the line-item procedure as a paste-in method is new here. Cheap.
3. **Done 2026-12-04** (the essay *Everyone is the greengrocer now*). **Essay (Chris's voice): the greengrocer's sign and the rebel sell.** Havel's quiet non-participation set against Heath and Potter's case that rebellion sells: where performed defiance feeds the market and where refusal to perform breaks the structure. An argument piece for the new voice. Medium.
4. **Theory or essay: the Condition 13 effect.** Obedience peaked (92.5%) when the subject only instructed someone else; dashboards and AI agents put operators in that seat. Already joined (Cummings's moral buffer and later work), so lower; an essay could still apply it to AI agents with the proximity gradient (Conditions 3, 4, 7, 14). Medium.
5. **Essay: the hidden denominator in famous studies.** Asch's "75% yielded at least once" against 36.8% of answers; Milgram's 65% against a range of 2.5% to 92.5% across 24 variations. Joins the site's denominator pieces (GDP per person). Cheap; check what explainers already say.
6. **Theory: capture by instalments.** Dependence accrues through small payments that ask nothing until one payer controls both source and distribution; the sharp test is the single patron of both. Joins absorbed support and the retired measure. Prior work: regulatory capture (Stigler 1971), recuperation (Debord), audience capture. Medium; search before naming.
7. **More research (Research mode): the gaps.** The report left 22 of the requested figures and most requested thinkers and studies undocumented (Orwell, Baldwin, Camus, Nemeth, Janis, Linehan, Black Mountain, the Situationists). A second pass on those would finish the identity work. Big.
8. **Open question: does audience capture measurably change independent writers?** No longitudinal data found; movable only with a dataset of newsletters over time. Big.
9. **Term we use: parrhesia** (Foucault's fearless speech), once two pieces use it.

### Opposition without self-accountability (2026-12-04)

The author's Research-mode report testing his own thesis (published as
`opposition-without-self-accountability`): two parties on one course, each
checked mainly by its opponents. Open-seam checks run: the report found no
study measuring what share of criticism of a party's reversals comes from its
own side; a search found close neighbours, all American: partisan media
criticize the out-party more than they praise the in-party (a 2026
ResearchGate paper), asymmetric rhetoric in television news (arXiv
2611.25140), and flip-flop experiments (Gooch, *American Politics Research*,
2022: switching costs a hypothetical politician 10.5 favourability points, and
criticism of the switch backfires slightly). Canada, and own-side pressure on
reversals, are untested.

1. **Done 2026-12-04** (the theory *One-sided scrutiny*). **Theory (working name: one-sided scrutiny).** Pressure on a reversal =
   opponent pressure + own-side pressure; own-side pressure is small, so a
   party describes its reversal as a repair (Trudeau, Kenney: employers and
   "bad actors") or a restoration (Poilievre: "the way it was run for the 30
   years prior"), and the reversal is never owned. Remedy: a ledger of each
   party's positions in its own words, with the date and the words of any
   acknowledgment. Joins *the retired measure* (a position retired quietly,
   reframed as a return), *the cosign problem* and *headcount growth*. The
   evidence is asymmetric: Trudeau and Carney said "we didn't get the balance
   right" and "we didn't live up to our values"; no Poilievre or Harper-era
   acknowledgment found. Big. Name tabled until one lands. **Top pick.**
2. **Done 2026-12-04** (the brief *Three immigration reversals, checked*). **Checked piece: two reversals, one test.** Both parties' immigration
   reversals side by side (Harper 2007 expansion and 2014 cap; Trudeau-era
   surge and 2024 caps; Poilievre 2022 "pro-immigration" to 2025 "more people
   leaving than coming"), each with the words used to acknowledge or reframe
   it. Every [U] quotation checked against Hansard or video first. Medium; the
   theory's first evidence.
3. **Tabled 2026-12-04** (the questions exist only as CPAC video; no transcripts reachable, and The Maple's count has no outlet split; the author tabled it). **Experiment: measure own-side pressure.** Code the 2025 campaign's
   broadcast press-conference questions (The Hill Times counted 323 to Carney
   and 138 to Poilievre, 23 March to 27 April) by outlet type and by whether
   each raised the leader's own past position. No study has done the outlet
   split. Big (CPAC transcripts); movable; a dataset of the site's own.
4. **Done 2026-12-04** (the essay *Same ship, different hands*). **Argument essay (the author's voice): same ship, different hands.** 2025
   as a choice of manager: the ballot question moved off the record and onto
   Trump (CES: 57.8% chose the Liberals on the US relationship), so the
   Liberal reversal was never tested directly. Stance his. Medium.
5. **Brief: both blamed employers.** The 2014 Kenney reform and the 2024
   Liberal tightening on one chart from ESDC's LMIA open data. Medium; joins
   *headcount growth* and the levy proposal.
6. **Chart:** the budgetary balance by year and government (Finance Canada's
   Fiscal Reference Tables), only inside 4 or 5.
7. **New evidence for *headcount growth*:** permanent and temporary resident
   series marked by governing party; the direction shared, the scale not.
   Cheap.
8. **New evidence for *the retired measure*:** Budget 2026's "we have taken
   back control of immigration" places the loss of control before the
   government's own term, with the party unchanged. Cheap; a line in 1.
9. **Open question:** what share of criticism of a party's reversals comes
   from its own side? Into `problems.json` once 1 is written.
10. **Canopticon feature: a position ledger.** A build-checked unit listing a
    party's statements on one subject with dates, sources and any
    acknowledgment, like the evidence grid. Big.
11. **News hook:** Lena Diab (October 2026) said levels will rise again;
    Budget 2026's 200,000 temporary-to-permanent transitions sit outside the
    headline target. Fold into 2.
12. **Terms we use:** hostile media effect, affective polarization, brokerage
    politics. Hold until two pieces use them.
13. **No correction needed:** the site's temporary-residents brief already
    uses StatCan's revised series; the report quotes the earlier peak and
    flags the revision.

### Bill C-39, the Building Canada Strong Act (2026-12-04)

`content/research/bill-c-39-building-canada-strong-act.md`. Searches run:
Canadian sunset clauses and what became of them (the 2001 Anti-terrorism Act's
preventive arrest and investigative hearings lapsed in 2007 after the House
declined to extend them, and came back in 2013 under Bill S-7; the Fraser
Institute and law firms have written on C-39 removing the Building Canada
Act's sunset; no compilation of federal sunset outcomes found); the Seaway
(Transport Canada's February 2026 note: a modernized SLSMC agreement signed
March 2024, the statutory payment rising from $115.29 million in 2025-26 to
$130.5 million forecast for 2026-27, Seaway infrastructure a third of the
department's assets; nothing found on why the bill adds an administrator
power); Ontario's special economic zones (criteria regulation O. Reg. 373/25
in force 1 January 2026; no designation found yet); the Statutes Repeal Act
(18 Acts listed as not in force at 31 December 2025).

1. **Done 2026-12-04** (the brief *Federal sunset clauses, checked*). **Checked brief: sunset clauses on federal powers, and what
   became of each.** C-39 deletes the Building Canada Act's 2030 sunset about
   18 months in. The anti-terrorism powers lapsed on schedule in 2007; the 2020
   COVID spending powers are to check; the Statutes Repeal Act puts
   unproclaimed laws on a clock Parliament can defer. Joins *Absorbed
   support* and the temporary-support brief: does a power behave like support
   that pays a standing cost? New: no list of federal sunset outcomes found.
   Medium (statutes and Library of Parliament summaries are reachable).
2. **Done 2026-12-04** (the brief *Ottawa's new power over the St. Lawrence Seaway*). **News brief: the Seaway clauses.** C-39 lets cabinet put an administrator
   over the Seaway operator and lets the minister end its agreement
   "regardless" of its terms (cl. 247–248), two years after a modernized
   agreement, with the federal payment rising 13% in a year. New: the report
   found no coverage; the motive is unstated. Medium; follow-up with the
   Senate study.
3. **Done 2026-12-04** (the brief *Ten back-to-work referrals, checked*). **Checked brief: each use of section 107 since 2024 and what followed**
   (settled, arbitrated, defied, in court). ESDC counts nine uses, the CLC at
   least eight; opendatacanada counted them but not their outcomes. Medium.
4. **Essay or theory: deemed approval.** C-39's regions deem every finding
   made; Ontario's special economic zones do the same; tacit-approval rules
   elsewhere (the EU Services Directive, US permit shot clocks) show what
   deeming does once used. Big; no Ontario zone designated yet.
5. **Canopticon feature: a claims table.** The report's "claims circulating
   online, tested against the text" (Confirmed / Partly accurate /
   Unsupported, with what settles each) as a build-checked table unit like
   the evidence grid. Medium.
6. **New evidence for *Absorbed support*.** The Building Canada Act as a
   worked example of a sunset removed before any review of use. Cheap; fold
   into 1.
7. **Thesis to test: the labour rewrite takes effect on Royal Assent.** Read
   the bill's coming-into-force clauses against Part 3 Division 1. Cheap; a
   section of any C-39 brief.
8. **Open question:** which pending pipelines fall under 300 km of new right
   of way once land alongside existing corridors is excluded (cl. 119). Needs
   CER filings.
9. **News hook:** Senate committee 7 December, House rises 11 December,
   Senate 18 December; any C-39 piece carries a follow-up date.
10. **Terms we use:** time allocation, omnibus bill, order in council, Henry
    VIII clause. Hold until two pieces use them.
11. **Chart:** the party votes across the four divisions (the Conservative
    reversal); only as part of a larger piece.

### Canada's battery bet, 2020–2026 (2026-12-06)

The author's Research-mode report, asked for after he found *Ottawa's grants to
business* "barely scratching the surface" (was the battery bet good, what was
it for, Stellantis and Joly, debt, the tariff fight, foreign ownership,
corruption, regulation). Published whole as
`content/research/canada-ev-battery-bet-2020-2026.md` (34 sources, mostly news
and aggregators; one clarification: "the brief" in its caveats named as the
grants piece). Openness checks: The Hub's "Ottawa committed more than $36
billion to saving the auto sector… Is it worth it?" (4 December 2026) counts
commitments at face value, with no paid-versus-promised, no IRA motive, no
contract clauses, no Ontario third and no storage cells; energy-storage.news
(5 November 2025) reports NextStar's LFP storage line and says nothing on
whether the per-battery payments cover it; nothing found on that question.

1. **Done 2026-12-06** (the signed essay *Ottawa's battery bet*, its own address; the grants piece stays as the count). **Signed essay, replacing or deepening *Ottawa's grants to business*.**
   The point was keeping plants from the IRA, sold as climate policy; the
   per-battery design protects the future money and not the ~$522 million
   already paid and lost; Ottawa's own contracts excuse the companies (the
   2023 Stellantis unviability amendment, no clawback of per-battery money,
   "efforts" on jobs); nothing recovered; results, recipients and consent
   conditions kept out of view. Joins the Public Accounts count already done.
   Big. Points to be shown first.
2. **Brief: are the per-battery payments now paying for grid batteries?**
   NextStar added LFP storage cells (production from November 2025); the
   per-battery payments since 2024-25 are "Name withheld"; nothing published
   on eligibility. Needs the contract text CBC reported and ISED's answer.
   Medium; may end as an open question.
3. **Done 2026-12-06** (ledger: Corrected; ISED's PowerCo $700 million could not be confirmed and was left out). **Correction to the live grants piece.** Ontario reimburses a third of
   the two per-battery agreements (net federal ~$18.5 billion of $27.7
   billion; ~$21–22 billion of the $30.7 billion); ISED's "$700 million
   contributed" to PowerCo against $27 million in the Public Accounts;
   Umicore says it drew nothing against $58 million listed. Cheap; ledger
   entry.
4. **Update to the Stellantis brief on 12 December** (follow-up already
   due): the default deadline, the $24 million offer against $831 million,
   Joly's House figure, the 2023 amendment, the Roshel close on ~15 December.
5. **Brief: who drew the black bars?** ISED told OGGO the redactions were
   the company's; Stellantis wrote that ISED proposed every one; the
   privilege question unresolved. Medium; needs committee records.
6. **Join: the Auto Pact and the battery deals.** Production commitments
   bought without ownership, twice (The Hub touches the pact; not the join).
   Big; essay.
7. **Checked piece: the PBO's 2023 break-even against what happened.** The
   15- and 23-year estimates assumed schedules since missed (PowerCo 2029,
   NextStar ~1,300 of 2,500 jobs). Medium; a section of 1.
8. **New evidence for *The retired measure*.** Per-battery payments listed
   as "Name withheld", and no plant-level job results. Cheap.
9. **Proposal: a results register for business subsidies.** The five things
   the grants piece says Ottawa should publish, as a rule with a demo; pairs
   with *Pay on proof*. Medium.
9b. **Done 2026-12-06, one level out** (the signed essay *Canada's car industry, 1965 to 2026*: the Auto Pact's rule, money after 2001, the remission quotas and the Chinese ownership condition). **Next level in, logged from Gemini's review:** which idle Canadian plants Chery is looking at, and who the Canadian partners for a majority-owned joint venture would be, and whether those plants carry unrecovered subsidies. Needs reporting.
10. **Open question:** how the US 45X foreign-entity rules treat NextStar's
    and PowerCo's sales. Needs US Treasury guidance.
11. **News hooks:** 12 December (Stellantis deadline), ~15 December (Roshel
    close), 1 January 2027 (the threatened 50% tariff).

### Earlier reports, threads named at the time (2026-12-03)

- Rumble: identifiers per surveyed user (**done**: the Rumble users brief),
  the retired metric (**done**: the retired measure theory), one counterparty
  in five roles (open).
- Generative video: the quadratic cost under a linear price (**done**: the
  brief *Generated video is sold by the second, and each second costs more
  the longer the clip*).

### The ParlVU test: new sources for an automated news clipper (2026-12-09)

`content/research/parlvu-test-new-clip-sources.md`, the author's Research-mode report run from the prompt for finding clip sources (the working name "the ParlVU test": own video, timed words, reachable by a server, findable, reuse allowed, worth clipping). Published as Lab notes with the second person taken out. Searches run: a side-by-side of Canadian legislatures' video reuse terms (not found; Michael Geist wrote on the House's 2007 YouTube takedown, and the Procedure and House Affairs committee heard the Law Clerk on it in 2009, 40-2 PROC meeting 6; Ontario's own terms are at ola.org/en/office-assembly/copyright-privacy). Already built the same evening, outside the report: the Pentagon from DVIDS.

1. **Canopticon feature: ICJ hearings from UN Web TV.** The clipper already reads UN Web TV; the International Court of Justice's hearings sit on the same platform with an English channel, and the Registry offers its clips "free of charge and free of copyright for editorial, non-commercial use", which the clipper's use (no monetising, under the Speaker's terms already) fits. Episodic (a few hearing weeks a year). Cheap. Top pick.
2. **Brief (Checked): what each Canadian legislature lets the public do with its video.** The House, the Senate and the ten provinces' terms side by side: who may excerpt (broadcasters only, anyone non-commercially, anyone with the Speaker's written approval), the election blackouts (Alberta, Saskatchewan), the "complete" and "not altered except for length" rules, and the House's 2007 YouTube takedown as the history. Stake: everyone who posts political clips. New: no side-by-side was found. Cheap to medium (the terms pages are public; the report has eight of them).
3. **Canopticon feature, waiting on the author: the Oireachtas, then Alberta.** The Oireachtas allows commercial and non-commercial reuse but asks for an application first (his to send) and bars satire and party broadcasts; Alberta allows non-commercial use with captions on House video and an election blackout, and needs a reachability test from the Worker. Cheap once cleared.
4. **Experiment**: a read-only probe that fetches each "likely" source (Oireachtas MP4, Saskatchewan and Alberta archives, Manitoba, PEI) from the Worker, to settle Test 3. Cheap.
5. **Product problem**: US Supreme Court argument audio passes on reach and findability but is audio only with untimed transcripts; it would need Whisper alignment and an audiogram layout. Medium; the reuse terms are unknown.
6. **Open question**: whether a clip counts as "complete" under PEI's rule, or "non-commercial" under Alberta's and the ICJ's, for a site that does not monetise; for each office, not for us to settle.
7. **Term we use**: none new.

### Alberta's Compassionate Intervention Act (2026-12-13)

`content/research/alberta-compassionate-intervention-act.md`, the author's Gemini-assisted draft, a workspace research run ($9.42, stopped and taken over) and a Claude Code pass that took the evidence back to the primary studies. 27 sources. The premier's 10 December remarks are already a clip (Premier Smith on who would be ordered into forced treatment).

1. **Brief (news): the centres got dearer and later, and their size is stated two ways.** $180 million for two 150-bed centres opening in 2029 (February 2025) became $291 million opening in early 2030; the minister said 150 beds each in March 2026, the government's page now says 100. One clean finding with a public paper trail, and it pairs with the clip. Cheap. Top pick.
2. **Check: what Alberta would have to publish for anyone to know if it works.** The CCSA's condition is Canadian evaluation; the studies' harm signal is in the two weeks after release (Sweden 14 against 4 per 100 person-years). A short list of the numbers (applications, orders, renewals, length held, deaths and overdoses within 30 days of release) against what the government has committed to publish (nothing found). Cheap. Follow-up when the regulations appear.
3. **Commentary angle (the coverage):** the "helped 390" count against Edmonton police's 559 admissions; the word "helped" is undefined. Fits the commentary studio over the Smith clip. Cheap.
4. **Follow-ups:** the regulations (spring 2027), the start in May 2027, the first court challenge. Bill 39's text on non-refusable medication not yet read.

### One account for every tax dollar (2026-12-22)

`content/research/one-account-for-every-tax-dollar.md`, run for the proposal
*Where your tax goes, line by line* (`content/proposals/your-tax-line-by-line.md`),
which is its first yield. Searches run: Global Affairs' program inventory
change (the department's own 2026-27 plan says it "streamlined" its framework,
46 indicators to 28, five core responsibilities to two; no coverage of the
program list falling from 43 to 8 was found); the 2025-26 deficit against its
forecasts (already joined: Finance's own Annual Financial Report states the
$27.5 billion gap to the spring update, and The Logic and The Canadian Press
covered the April revision; a count over many years was not searched).

1. **Done 2026-12-22** (the brief *Global Affairs Canada's program list, 2024 to 2026*; the merge came before the budget that cut aid, which the first note here had backwards). **Check: Global Affairs' program list, 43 lines to 8.** From Treasury
   Board's open data (counted for the proposal): in 2024-25 the department
   reported humanitarian assistance, five regional aid lines, multilateral
   assistance and peace operations separately; in 2025-26 all aid is one
   $5.8 billion line, and its 2026-27 plan cuts that line to $3.8 billion and
   its indicators from 46 to 28. New: the count, and that the list got coarser
   the year before the cut. Joins *The retired measure* (swapped and dropped)
   and *Ottawa's yearly performance targets*. Cheap: the data is in hand; the
   indicators file would show which measures stopped. **Top three.**
2. **Analysis: Canada's support for Ukraine, by label.** "Over $25.5 billion"
   against $12.2 billion in loans outstanding with debt service suspended to
   February 2030, $4.9 billion of it to be repaid from frozen Russian assets;
   Finance's August 2022 release saying one $450 million payment met two
   announcements; Kiel's count against Ottawa's. New: each announcement sorted
   into gift, loan or guarantee with what was paid and what is owed back.
   Joins *Roshel and the Brampton plant*. Medium: needs the announcements
   listed and Kiel's database opened. **Top three.**
3. **Essay: Ottawa as an investor, and the ledger nobody keeps.** GM and
   Chrysler (the Auditor General could not total it), Air Canada (a $126
   million profit), Trans Mountain (no impairment recorded against the PBO's
   valuation), the Strategic Innovation Fund (about 40% repayable, no figure
   for what was repaid), $341 billion in loans and investments and $618
   billion in guarantees, and the Canada Strong Fund seeded in a deficit year.
   New: the cases set side by side with what each returned. Joins *Pay on
   proof*, *Ottawa's grants to business* and *Absorbed support*. Medium.
   **Top three.**
4. **Checked piece: the deficit forecast against the result, year by year.**
   2025-26: $78.3 billion (budget), $66.9 billion (spring), $39.3 billion
   (accounts). The single year is covered; a run of years from the Fiscal
   Reference Tables was not searched. Medium.
5. **Brief: who does what, and who gets blamed.** The three levels' duties and
   transfers beside the Leger and Ipsos polls on housing. Explainers exist; the
   money table for one household is the new part. Cheap to medium.
6. **Canopticon feature: the receipt as a demo.** The four parts as a working
   page for one household, from the program data, Ontario's accounts and a
   municipal return, marked a concept. Big: a build, and the municipal layer
   has to be gathered.
7. **Method: label the line.** A paste-in procedure for reading any spending
   announcement: gift, loan, guarantee or investment; new money or money
   announced before; committed or paid. Joins *Pay on proof*. Cheap.
8. **Check: the mocked grants against their files.** The report's table of
   grants held up as waste, each read against its project file, with the
   Auditor General's 2023 finding that the department could not show results.
   Each side in its own words. Medium.
9. **Theory candidate: a penalty its targets can amend.** Manitoba's and
   British Columbia's salary penalties were rewritten when deficits came;
   Switzerland's rule, adopted by referendum, held. Prior work on fiscal rules
   and escape clauses is large and was not searched. Medium.
10. **Open questions.** What have Ottawa's loans and investments returned in
    all? How much Strategic Innovation Fund money has been repaid?
11. **Update to a live piece.** *Choose where your tax goes* uses 2024-25
    figures; 2025-26 is out ($565.7 billion spent; the fixed part about 57%).
    Left as dated; the fuller version uses the new year.
12. **Video.** The fuller pitch as its own film, in its own style, once the
    piece is settled.

