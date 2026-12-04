---
slug: "what-ten-clean-checks-prove"
kind: "Article"
form: "Essay"
topic: "AI-directed development"
title: "What ten clean checks prove: spot-checking an AI's answers, and how many checks a claim needs"
dek: "Ten checks that all come back right say only that the error rate is probably under about a quarter. AI legal research tools have been measured wrong 17% to 33% of the time, and a tool wrong one time in six passes ten clean checks about one time in six. The number of checks a claim needs is about three divided by the error rate you can accept."
date: "2026-12-03"
theory: "the-certainty-handoff"
based_on:
  - id: aldershot-choosing-and-composing
    label: "Aldershot, Choosing and Composing: Research Answers to the Eight Questions and the Risk Question"
thesis: "Spot-checking is a common way to trust a model's output: check a handful of answers, find them right, and accept the rest. A clean sample of n checks bounds the error rate below about 3/n at 95% confidence (the rule of three), so ten clean checks say only that the rate is under about 26%, and 200 are needed to say under 1.5%. The tools people check have measured error rates in that range: AI legal research tools were wrong 17% to 33% of the time, and 18% of GPT-4's bibliographic citations were fabricated. A tool wrong 17% of the time passes ten clean checks 15.5% of the time; one wrong 5% of the time passes them 59.9% of the time. So the size of a spot check should be set before it is run, from the error rate the use can bear, and a claim about how often something happens should count only the instances checked. The arithmetic is old and comes from medicine and auditing; what this essay adds is its use on a model's output."
cite: "Telford, C. (2026). What ten clean checks prove: spot-checking an AI's answers, and how many checks a claim needs. Canopticon. canopticon.com/articles/what-ten-clean-checks-prove"
glance_words: "Three over the error you can accept."
glance_formula: "n clean checks → error under about 3/n || 10 clean → under 26% || under 1.5% → about 200 checks"
glance_sentence: "Ten clean checks of an AI's answers show only that its error rate is probably under about a quarter, so the number of checks has to be set from the error rate the use can bear: about three divided by it."
glance_aloud: "You check ten of an AI's answers and all ten are right. That feels like proof. It isn't much. Ten clean checks only tell you the error rate is probably under about a quarter. AI legal research tools have been measured wrong between 17 and 33 percent of the time, and a tool that's wrong one time in six will pass ten clean checks about one time in six. The rule is old: divide three by the error rate you can live with. Five percent takes about sixty checks. One and a half percent takes two hundred."
chart_title: "The most the error rate can be after a run of clean checks"
chart_unit: "%"
chart_note: "The 95% upper bound on the error rate when every check comes back right, by the exact binomial calculation (this essay's arithmetic)."
chart_source: "This essay's arithmetic; the rule of three [1]"
chart_after: "What do ten clean checks prove?"
chart:
  - bar: "10 checks|25.9"
  - bar: "20 checks|13.9"
  - bar: "100 checks|3.0"
  - bar: "200 checks|1.5"
build:
  - move: "Question|How much does a run of clean spot checks prove about an AI's output?"
  - move: "Evidence|n clean checks bound the error rate below about 3/n at 95%|1"
  - move: "Evidence|Measured error rates of AI tools sit in the range ten checks cannot rule out|2,3,4"
  - move: "Evidence|A tool wrong one time in six passes ten clean checks about one time in six"
  - move: "Method|Set the number of checks from the error rate the use can bear"
  - move: "Evidence|A claim of frequency should count only the instances checked|record"
  - move: "Limit|The bound assumes a random draw and independent errors, and says nothing about how bad one error is"
  - move: "So|Size the check before running it, and report the bound with the result"
---

A common way to trust a language model's output is the way one trusts a new contractor: check a few pieces of the work, find them right, and accept the rest. This essay asks what such a check proves. The answer comes from arithmetic that medicine and auditing have used for decades, applied here to a model's answers, citations and summaries. It rests on that arithmetic, on three studies that measured how often AI tools are wrong, and on a research report in the record that met the same question while designing a video editor.

## What do ten clean checks prove?

**That the error rate is probably under about a quarter, and little more.**

When n checks all come back right, the error rate can still be anything up to a bound that shrinks as n grows. At 95% confidence the bound is close to 3 divided by n, a result known in medicine as the rule of three [1]. The exact figures (this essay's arithmetic, from the binomial distribution) are 25.9% after 10 clean checks, 13.9% after 20, 9.5% after 30, 3.0% after 100 and 1.5% after 200. The report in the record puts the same point plainly: <q doc="aldershot-choosing-and-composing" section="The risk question">Twenty clean checks bound it only below about 15%. Bounding it below 1.5% takes about 200 clean checks.</q>

Ten clean checks feel like more than that because each one is a small confirmation, and ten confirmations in a row read as a pattern. They are a pattern, of a tool that is right more often than not. They do not separate a tool that is right 99 times in 100 from one that is right 80 times in 100.

## How wrong are the tools people spot-check?

**In the measured cases, wrong often enough that ten checks cannot rule it out.**

A preregistered test of AI legal research tools sold to lawyers found that Lexis+ AI, Westlaw AI-Assisted Research and Ask Practical Law AI each produced false information between 17% and 33% of the time [3]. General-purpose models did worse on legal questions: an earlier study found public models wrong about the law at least 58% of the time [4]. Across 636 citations in 84 short literature reviews on 42 topics, 55% of ChatGPT-3.5's citations and 18% of GPT-4's were fabricated, and 24% of GPT-4's real citations carried substantive errors [2].

These figures come from particular tasks and particular model versions, and newer models may do better. What they show is that error rates of one in six or one in five are not hypothetical for tools in professional use, and those are rates ten clean checks leave open.

## How often does a bad tool pass a spot check?

**A tool wrong one time in six passes ten clean checks about one time in six.**

The chance that n random checks all come back right is the tool's accuracy multiplied by itself n times (this essay's arithmetic). For a tool wrong 17% of the time, the low end of the legal tools, ten clean checks happen 15.5% of the time. For one wrong 18% of the time, GPT-4's fabrication rate for citations, 13.7%. For one wrong 33% of the time, 1.8%. For one wrong 5% of the time, a rate many uses could not bear, ten clean checks happen 59.9% of the time: more often than not, the check finds nothing.

So a clean spot check is weak evidence against a moderately bad tool and almost no evidence against a slightly bad one. The person who checked ten and found them right has learned that the tool is not very bad, and may act as if they had learned that it is good.

## How many checks does a claim need?

**About three divided by the error rate the use can bear, decided before checking.**

Turned around, the rule of three gives the number of clean checks needed to say the error rate is below a chosen level: about 3 divided by that level [1]. To say under 5%, about 60 checks (59 by the exact calculation); under 1.5%, about 200; under 1%, about 300 (this essay's arithmetic). The same numbers answer a second question: to have a 95% chance of catching at least one error from a tool wrong 5% of the time, check 59; for one wrong 1% of the time, check 299.

If a check does find errors, the bound rises. One error in 100 checks puts the 95% bound at about 4.7%; two errors at about 6.2% (this essay's arithmetic). For a use that cannot bear errors at all, such as a citation in a court filing, no sample is enough and every item has to be checked.

Three practices follow. Decide the acceptable error rate before checking, because the number of checks depends on it. Draw the checks at random from the whole output, because the first answers, the easy ones or the ones that looked odd are not a sample of the rest. And report the result as a bound: "60 checked, none wrong, so probably under 5%" says what was learned; "checked, looks fine" does not.

## What about a claim of how often something happens?

**Count only the instances checked, and say how the rest were found.**

A model or a search can return hundreds of matches for a pattern, and the temptation is to report the total: a person "constantly" does something because a search found 212 clips of it. The report in the record, designing how a video editor should handle such claims about a named person, concludes that the product should <q doc="aldershot-choosing-and-composing" section="The risk question">count only confirmed instances and say how the rest were found</q>, and gives the form of words: "He asks for money in at least 30 clips you checked. Search found 212 more that you have not checked." The checked count is a floor anyone can verify; the search count is a claim about the search.

## What does this leave open?

The bound assumes the checks are drawn at random and the errors are independent. A model's errors are often clustered: right on common questions and wrong on rare ones, or wrong on every question of one kind. A random sample can miss a cluster entirely, so a use with distinct kinds of question should be sampled within each kind. The bound also says nothing about how bad an error is: one fabricated case in a filing can matter more than a dozen misformatted references. And it bounds the rate in the output that was sampled; a different model version, prompt or kind of question starts the count again. The error rates cited here were measured on legal research and literature reviews between 2023 and 2025, and no study was found that measured how many checks people actually run before trusting a model's output.

## Sources

1. Hanley, J. A., & Lippman-Hand, A. If nothing goes wrong, is everything all right? Interpreting zero numerators. *JAMA*, 249(13), 1743–1745, 1983. https://doi.org/10.1001/jama.1983.03330370053031
2. Walters, W. H., & Wilder, E. I. Fabrication and errors in the bibliographic citations generated by ChatGPT. *Scientific Reports*, 13, 2023. https://doi.org/10.1038/s41598-023-41032-5
3. Magesh, V., Surani, F., Dahl, M., Suzgun, M., Manning, C. D., & Ho, D. E. Hallucination-free? Assessing the reliability of leading AI legal research tools. *Journal of Empirical Legal Studies*, 22, 216–242, 2025. https://doi.org/10.1111/jels.12413
4. Dahl, M., Magesh, V., Suzgun, M., & Ho, D. E. Large legal fictions: profiling legal hallucinations in large language models. *Journal of Legal Analysis*, 16, 64–93, 2024. https://doi.org/10.1093/jla/laae003
