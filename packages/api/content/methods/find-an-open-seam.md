---
slug: "find-an-open-seam"
title: "Find an open seam"
dek: "Choose what to research or write next: start from a stake, have a language model propose seams between bodies of knowledge, then check each one for openness and for a cheap way to make the join. What survives is worth working."
theory: "the-open-seam"
version: 1
date: "2026-11-30"
glance_formula: "a stake → candidate seams → is it open? → can it be moved? → seam score → the question to work"
use_when: "When you are choosing a research question, an essay, an investigation or a problem to work on, especially with a language model proposing ideas, and want to avoid extending what is already done or chasing a join someone has already made."
input: "A stake: a problem someone has, an observation, or a decision pending. Optionally, what you have already worked on and the means you have (reading, arithmetic, data, a test)."
output: "A short list of candidate seams, each naming the two bodies of knowledge and the part each holds, with what was searched to check it is open, the cheapest step that would make the join, a score from none to four, and the one or two worth working."
steps:
  - step: "Write the stake in one sentence: whose decision would the answer change?"
  - step: "List the bodies of knowledge that bear on it."
  - step: "Ask for seams: places where two of them each hold part of an answer neither states."
  - step: "Check each seam is open by searching for the join, and record what was searched."
  - step: "Name the cheapest step that would make each join, and drop those beyond your means."
  - step: "Score each on stake, open, seam and movable, and drop extensions of one body of knowledge."
  - step: "Work the best one, labelling the join as your own reasoning, and check it against both sides."
---

This method turns the theory of [the open seam](/theories/the-open-seam) into a procedure. A question is worth working when someone has a stake in the answer, the answer is still open, two bodies of knowledge each hold part of it, and the means at hand can join them. A language model is good at proposing the third. The other three have to be checked, and most of the method is the checking.

## What it rests on

- **Answers wait in two halves.** In 1986 Swanson joined a literature on fish oil and blood flow to one on Raynaud's syndrome that never cited it; a trial in 1989 found fish oil delayed attacks.
- **Joins are where impact is.** Across 17.9 million papers, work grounded in convention with an unusual combination added was twice as likely to be highly cited.
- **Seams stay open.** Researchers mostly work within established knowledge, and the extra reward for risky innovation does not cover its risk.
- **Model ideas look better than they are.** Experts rated language-model research ideas more novel than their own, but when the ideas were carried out the model ideas fell further on every measure.
- **Checking is what makes model search work.** Paired with an automatic checker, model search found results beyond the best known on an open problem in mathematics.

The studies, their numbers and what was read of each are on the [theory's page](/theories/the-open-seam).

## Steps

1. **Write the stake.** One sentence naming whose decision the answer would change and what the decision is. "People buying 5 mg lithium capsules want to know if they protect memory." A topic ("lithium") is not a stake.
2. **List the bodies of knowledge.** The fields, literatures, datasets or laws that each bear on the stake. Aim for four to eight.
3. **Ask for seams.** For each pair, what does one hold that the other needs? A model can list twenty candidates in a minute. For each, ask it to name the two sides and a source on each.
4. **Check openness.** Search for the join itself, in the literature, the news and the web, and record what was searched. In a database such as PubMed, a quick sign of a seam is many papers on each side and few that mention both. Drop a seam whose join has been made, unless the made join is wrong.
5. **Check movability.** Name the cheapest step that would make the join: arithmetic on published numbers, reading a handful of named sources, a small test, a dataset, or a checker that runs by itself. Drop a seam that needs what you lack.
6. **Score and cut.** Give each candidate one point for each of stake, open, seam and movable. Cut any that extends one body of knowledge without needing the other, and any that counts or measures without a question behind it.
7. **Work the best one.** Make the join, say plainly which reasoning is your own, and check the result against the sources on both sides before handing it on.

## The instruction

Paste this, followed by your stake and anything you have already worked on, into a conversation with a language model that can search, or download it as a skill below.

```text
Help me find an open seam: a question worth working on, where two bodies of knowledge each hold part of an answer that no one has joined.

1. Ask for my stake: whose decision would the answer change, and what is the decision? If I give a topic instead, ask whose decision it bears on. Ask what I have already worked on and what means I have (reading, arithmetic, data, a test, time).

2. List four to eight bodies of knowledge that bear on the stake: fields, literatures, datasets, laws or practices.

3. Propose up to fifteen candidate seams. For each, give: the two bodies of knowledge; the part each holds, with one real source on each side that you are confident exists; and the joined question in one sentence. Prefer joins between bodies that rarely cite each other. Do not propose extensions of one body of knowledge, or counts and scorecards with no question behind them.

4. Check each candidate is open. Search for the joined answer itself. Report exactly what you searched and what you found. If you cannot search, say so, mark openness as unchecked, and tell me which searches to run. Never call a seam open or novel without a search.

5. Check each is movable: name the cheapest step that would make the join (a calculation on published numbers, reading named sources, a small test, a dataset, an automatic check) and roughly how much work it is.

6. Score each from 0 to 4, one point each for stake, open (checked), seam and movable, and show the scores in a table.

7. Recommend one or two to work, and say what would make each fail. For the one I choose, outline the join: the numbers or passages from each side, the step that joins them, and what to check afterwards.

Throughout: separate what sources say from your own reasoning, give your confidence plainly, and do not invent sources. A candidate that sounds novel but has not been searched is unchecked.
```

## Worked example

**Lithium capsules and memory.** The [lithium brief](/articles/lithium-and-alzheimers-three-doses) on this site, set out after the fact as the method's steps.

1. *Stake.* People buying 5 mg lithium orotate capsules after a 2025 study in mice want to know whether the capsules protect memory.
2. *Bodies of knowledge.* The mouse study; the human trials of lithium as a drug; the physiology of lithium in the blood and kidney; the chemistry of lithium salts; trial registries.
3. *Seams.* (a) The mouse study gave blood levels at a natural trace; the human pilot trial gave blood levels per milligram of drug. Where does a capsule fall between them? (b) Human blood lithium and kidney clearance, taken together, give an ordinary daily intake. (c) The chemistry of salts in water bears on whether orotate holds its lithium.
4. *Openness.* The mouse paper noted the gap between doses. A search found no estimate of where a capsule falls, and the registries showed three capsule trials registered with none recruiting.
5. *Movability.* All three joins needed only arithmetic on published numbers.
6. *Scores.* Each scored four.
7. *The join.* The brief estimated that a 5 mg capsule gives about 15 to 100 times natural blood levels, labelled as its own arithmetic, and checked each input against its source.

A candidate from the same day that failed: counting how much of early film, television and the web reused the medium before. It extended one thread already on the site, no one's decision turned on the count, and the count was large. It scored one or two.

## Where it fails

- **Openness is hard to prove.** A search that finds nothing may have searched the wrong words. Record the searches so someone else can repeat them.
- **Models invent sources.** A model proposing a seam may name a paper that does not exist; check every source it gives before relying on it.
- **The stake narrows the field.** Starting from a stake finds useful questions and misses ones no one has asked for yet.
- **A met score is not a result.** Many joins, once made, turn out empty or already known in a field the search missed.
- **Some of the best work has no seam.** Deep work within one field is outside what this method finds.
- **The four conditions are untested.** They come from one person's choices on one day; treat the score as a filter.
