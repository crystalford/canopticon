---
slug: "size-a-spot-check"
title: "Size a spot check"
dek: "Before checking a sample of an AI's answers, citations or extractions, set how many to check from the error rate the use can bear, draw them at random, and report what the result does and does not show. About three divided by the acceptable error rate, checked clean, bounds it at 95%."
theory: "the-certainty-handoff"
version: 1
date: "2026-12-03"
glance_formula: "acceptable error rate → checks = 3 ÷ rate → random draw → checked → a bound, stated"
use_when: "Before trusting a batch of AI output (answers, citations, summaries, extracted figures, labels) on a sample, and before reporting how often something happens from search or model results."
input: "How many items there are, what each item claims, what an error would cost, and the error rate the use can bear."
output: "The number of items to check, which ones (drawn at random), a record of each check, and a sentence stating the bound the result supports."
steps:
  - step: "Name the error rate the use can bear: 5% for a first draft, 1% for something published, none for a court filing or a claim about a named person."
  - step: "Set the number of checks to about 3 divided by that rate (60 for 5%, 200 for 1.5%, 300 for 1%); if none can be borne, check every item."
  - step: "Draw the items at random from the whole batch, within each kind of item if the batch has kinds."
  - step: "Check each against its source and record right or wrong, with the reason for each wrong one."
  - step: "State the result as a bound: none wrong in n means probably under 3/n; one or two wrong raises it to about 4.7/n or 6.3/n."
  - step: "For a claim of how often something happens, count only the items checked, and say how many more were found and not checked."
---

This method turns part of [the certainty handoff](/theories/the-certainty-handoff) into a procedure. A conclusion handed on carries the sender's confidence without its grounds; a batch of AI output that passed a few checks carries more confidence than the checks can support. The method sets the size of the check from the error the use can bear, so the confidence that travels is the confidence that was earned.

## What it rests on

- **A clean sample bounds the error rate, and the bound is wide.** When n checks all come back right, the error rate is below about 3/n at 95% confidence, the rule of three from medicine. Ten clean checks bound it only below about 26%.
- **AI tools in professional use have been measured wrong at rates a small sample cannot rule out.** Legal research tools were wrong 17% to 33% of the time, and 18% of GPT-4's citations in one study were fabricated.
- **A moderately bad tool often passes a small check.** A tool wrong 17% of the time passes ten clean checks 15.5% of the time; one wrong 5% of the time passes them 59.9% of the time.
- **A count from search is a claim about the search.** Only checked instances can be stated as fact.

The studies and the arithmetic are in the essay [What ten clean checks prove](/articles/what-ten-clean-checks-prove).

## Steps

1. **Name the error rate the use can bear.** A first draft for your own reading can bear 5%; something published under your name, perhaps 1%; a citation in a court filing or a claim about a named person, none.
2. **Set the number of checks.** About 3 divided by that rate: 60 for 5%, 200 for 1.5%, 300 for 1%. If the use can bear no errors, check every item.
3. **Draw the items at random.** Number the items and pick by random numbers. If the batch has distinct kinds (common questions and rare ones, long documents and short), draw within each kind.
4. **Check each item against its source.** Open the cited paper, the quoted page, the original figure. Record right or wrong, and why for each wrong one.
5. **State the result as a bound.** None wrong in n: "probably under 3/n". One wrong: about 4.7/n. Two wrong: about 6.3/n. More than that, or any error of a kind the use cannot bear: check everything, or stop using the batch.
6. **For a claim of frequency, count only what was checked.** "At least 30 that I checked; search found 212 more that I have not."

## The instruction

Paste this, followed by a description of the batch, into a conversation with a language model, or download it as a skill below. The model sizes and draws the sample; a person, or a tool with access to the sources, does the checking.

```text
Help me size and run a spot check of a batch of AI output before I trust it.

I will describe the batch: how many items there are, what each item claims (an answer, a citation, a summary, an extracted figure, a label), what an error would cost, and the error rate I can accept. If I have not said the acceptable rate, ask for it, and suggest 5% for a draft for my own use, 1% for anything published, and zero for court filings or claims about a named person.

1. Compute the number of items to check: about 3 divided by the acceptable error rate, rounded up (60 for 5%, 200 for 1.5%, 300 for 1%). If the acceptable rate is zero, say that every item must be checked and stop.
2. If the batch has distinct kinds of item, say so and split the sample across the kinds in proportion to their size.
3. Draw the items at random: give me a list of item numbers chosen by random draw, not the first items, the easiest or the ones that look suspicious.
4. Give me a short record sheet: item number, what to check it against, right or wrong, and a reason column for wrong ones.
5. When I give you the results, state the bound: with no errors in n checks, the error rate is probably under 3/n; with one error, under about 4.7/n; with two, under about 6.3/n. If there are more errors, or any error of a kind that cannot be accepted, say the batch should be checked in full or not used.
6. If I want to report how often something happens, count only the checked items that show it, and write the sentence as "at least [checked count] that were checked; [search count] more were found and not checked."

Do not call any unchecked item verified, and do not round a bound down. If the checks were not drawn at random, say that the bound does not apply.
```

## Worked example

**An AI-drafted literature review with 120 citations** (an illustration). The review will be published under the writer's name, so the acceptable error rate is set at about 2.5%.

| Step | Result |
| --- | --- |
| Checks needed | 3 ÷ 0.025 = 120: every citation. The batch is no larger than the sample. |
| Revised plan | Check all 120, since the sample would be the whole batch. |
| If the rate were 5% instead | 60 checks, drawn at random from the 120. |
| Result at 5%, none wrong | "60 of 120 checked at random, none wrong: probably under 5%." |
| Result at 5%, two wrong | Bound rises to about 6.3/60, about 10%: above the acceptable rate, so check the other 60. |

The arithmetic often shows that a sample big enough to say something useful is close to the whole batch. For a batch of a few hundred items or fewer, checking everything costs little more than checking properly.

## Where it fails

- **Errors are not always independent.** A model can be right on common questions and wrong on every rare one. A random sample of the whole batch can miss a cluster; sampling within each kind reduces this, and does not remove it.
- **The bound says nothing about how bad an error is.** One fabricated court case can outweigh many small slips. Set the acceptable rate by the worst error the use can bear.
- **A result holds for the batch checked.** A new model version, prompt or kind of question starts the count again.
- **Checking can itself be wrong.** A checker who only skims a cited paper can pass a citation that misstates it. The method sizes the sample; it does not make each check careful.
