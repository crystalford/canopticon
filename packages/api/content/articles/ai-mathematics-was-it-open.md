---
slug: "ai-mathematics-was-it-open"
kind: "Article"
form: "Essay"
topic: "AI-directed development"
tags: "AI, Mathematics"
title: "A machine can now check a proof in a day. Whether the problem was still open is checked by hand"
headline: "A machine can check a proof in a day. Was the problem still open?"
dek: "A proof of the Riemann hypothesis made with an AI model was certified by Lean's checkers the day after it was posted, and OpenAI has released 736 manuscripts from a model that was set about 4,000 problems. A proof checker settles whether the steps follow. It does not settle whether the problem was open, whose result it is, or what it means. In one study, 8 of 13 problems listed as open that an AI took on had already been solved, and OpenAI says it defers \"completely\" on precedence to mathematicians."
date: "2026-12-05"
news: true
theory: "the-open-seam"
thesis: "Machine checking has made one part of verifying mathematics fast: on 21 November 2026 the Lean and Mathlib teams certified, a day after it was posted, a 17.4-million-line formal proof of the Riemann hypothesis that Levent Alpöge, a mathematician at Anthropic, made with an unreleased Claude model. OpenAI's collection of results from an internal model, posed about 4,000 problems, now holds 736 manuscripts in 376 families, about 42% of the top-line results with Lean proofs. A kernel checks that each step follows from the last. Kallel and El Louadi have argued that two further layers stay with people: whether the formal statement means the intended question, and what the result is worth. This essay adds a third, precedence: whether the question was open and whose result it is. When Google DeepMind's team took 13 problems marked open in the Erdős problems database, 8 turned out to have been solved in the literature already, and they concluded the problems were open through obscurity rather than difficulty. OpenAI's repository says it defers completely to mathematicians on credit, precedence and concurrent work, and one of its families credits a human proof made public the day before the release. Even the Riemann hypothesis has a concurrent human-written attempt, and the Clay Institute's rules let it split or withhold its prize where credit is unresolved. The essay argues that the precedence check grows with the number of results released and is the one the companies hand back, and that a released result should carry its own record of the search for earlier work. The case against is that famous problems need no openness check, that obscure results matter less, and that models can search the literature too."
cite: "Telford, C. (2026). A machine can now check a proof in a day. Whether the problem was still open is checked by hand. Canopticon. canopticon.com/articles/ai-mathematics-was-it-open"
glance_words: "Checked by machine, credited by hand."
glance_formula: "Lean checks → each step follows || people check → the right statement, whether it was open, what it means || 13 'open' Erdős problems → 8 already solved"
glance_sentence: "A proof checker can certify an AI-made proof within a day, but whether the problem was still open and whose result it is are still checked by people, and that work grows with every result released."
glance_aloud: "A proof of the Riemann hypothesis, made with an AI model, was checked by machine the day after it was posted. OpenAI has released more than seven hundred manuscripts from a model it set about four thousand problems. A proof checker tells you every step follows. It doesn't tell you whether the problem was still open, or whose result it is. When one team had an AI take on thirteen problems listed as open, eight had already been solved in papers nobody had connected to the list. OpenAI says it leaves questions of credit and precedence entirely to mathematicians. So the machine part got fast. The part that got bigger is checking whether it was new."
chart_title: "Thirteen Erdős problems listed as open, taken on with an AI model"
chart_unit: ""
chart_note: "Problems marked open in Bloom's Erdős Problems database that the team addressed after screening about 700 with Gemini."
chart_source: "Feng et al., arXiv 2601.22401 [5]"
chart_after: "Was it open?"
chart:
  - bar: "Already solved in the literature|8"
  - bar: "New solutions|5"
build:
  - move: "Opening|A Riemann hypothesis proof made with an AI model was certified by Lean a day after it was posted, and OpenAI has released 736 manuscripts|1,2,3"
  - move: "Reframe|A kernel checks that each step follows; whether the statement is the intended one and what the result means stay with people|7"
  - move: "Claim|A third check also stays with people: whether the problem was open and whose result it is|5,3"
  - move: "Evidence|Of 13 Erdős problems listed as open that an AI took on, 8 were already solved; open through obscurity rather than difficulty|5"
  - move: "Evidence|OpenAI defers completely to mathematicians on precedence, and credits a human proof made public the day before its release|3"
  - move: "Evidence|The Riemann hypothesis has a concurrent human attempt, and the Clay rules let the prize be split or withheld where credit is unresolved|2"
  - move: "Objection|Famous problems need no openness check, obscure ones matter less, and models can search the literature too|5"
  - move: "So|A released result should carry its own record of the search for earlier work|5,7"
---

On 20 November Levent Alpöge, a mathematician at Anthropic, posted a proof of the Riemann hypothesis that he had made with an unreleased version of Claude [1][2]. The proof is a Lean library of about 17.4 million lines. The next day the Lean and Mathlib teams certified it, and several independent checkers confirmed its deductions [2]. "We have full confidence that Alpöge's proof of the Riemann hypothesis is correct," their joint statement said [1]. A question that had stood for 167 years was checked by machine in about a day.

OpenAI, meanwhile, has been releasing results from an unnamed internal model that it set about 4,000 problems. Its public collection now holds 736 manuscripts in 376 families, with Lean proofs for about 42% of the top-line results [3]. A Nature headline put the mood in a phrase, "the end of mathematics as we know it" [4]. Terence Tao described OpenAI's output as "dumping carcasses of raw meat onto our table" [8], and Scott Aaronson wrote after the October release that "no human has understood just about any of these proofs yet" [6].

## What the checker checks

A proof checker answers one question: does each step follow from the ones before it? It answers it completely, and now quickly. Maher Kallel and Mohamed El Louadi have pointed out what it leaves over [7]. Whether the formal statement means the question people care about is a second check, done by people; in an August batch of ten Lean-certified results from OpenAI, one was still in dispute four weeks later over whether its formalization "meant what it claimed" [7]. Whether the result matters is a third.

The Riemann case shows the second check being done. Mathlib states the hypothesis in one line of its own [9], and when Anthropic researchers produced a shorter Lean version of about 113,000 lines, MIT's Andrew Sutherland checked that it proves the same five statements, the Riemann hypothesis among them [2].

There is another check that neither the kernel nor the formal statement touches: whether the problem was open, and whose result it is.

## Was it open?

When a team at Google DeepMind used Gemini to screen about 700 conjectures marked open in Thomas Bloom's Erdős problems database, it ended up addressing 13 of them [5]. Five got what looked like new solutions. Eight had been solved already, in papers nobody had connected to the list. The authors' conclusion: the problems' open status came "through obscurity rather than difficulty", and they warned of the risk of "subconscious plagiarism" by a model that has read the answer somewhere [5].

The same thing shows up outside mathematics. This site checked [61 medical questions listed as open](/articles/which-open-questions-get-answered) by patient groups, guideline bodies and reviews against the trials since: some had been answered before or around the time they were listed. A list that says "open" records what its keeper knew on the day it was written.

## Who checks it

OpenAI's repository is plain about who does this work. "We defer to the math community completely on matters of credit, precedence, and concurrent work," its README says [3]. Its catalogue already holds one case: in family 235, on random satisfiability, OpenAI credits a mathematician "with priority for resolving the threshold-existence conjecture in her concurrent" report, made public on 5 October, the day before the release [3].

Precedence is a live question even at the top. On the day Alpöge posted his proof, the Stanford mathematician Ravi Vakil shared a separate, human-written proof of the generalized hypothesis by Alessandro Maria Masullo, which Brian Conrad had been reviewing for months and which was still being revised [2]. The Clay Mathematics Institute, which offers $1 million for the problem, has not decided what to do; its president said its rules were drafted in a "pre-AI era" [2]. Those rules ask for publication, two years and broad acceptance, and let the institute split the prize, credit earlier published work or withhold the award where credit cannot be resolved. They say nothing about crediting an AI [2].

## The case against

For the Riemann hypothesis, the openness check is trivial: everyone knows it was open. The obscure problems where the label fails are, by the same token, the ones that matter least. And a model can search the literature as well as it can prove: the Erdős team used one to narrow the search and experts to judge what it found, which is how the eight earlier solutions came to light [5].

All three points are fair. They also describe where the work is going: the famous problems are few, and OpenAI posed about 4,000 [3]. A search by the same kind of model that may have half-remembered the answer is the check the Erdős team said needed human experts to judge correctness and novelty [5].

## What it adds up to

This essay's argument is that machine checking made one check fast and left the precedence check where it was, with people, at a volume no one has had to handle before. Kallel and El Louadi propose a disclosure schema for machine-made claims [7]. A precedence record belongs in it: for each result, what was searched, where, by whom or by what, and what earlier work was found. The companies already say who should judge precedence. The record would let them show what they checked before handing it over.

*Disclosure: this essay was researched and drafted with Claude, Anthropic's model, which was used to make the Riemann hypothesis proof it discusses.*

## Sources

1. Conover, E., and Hulick, K. Math's holy grail, the Riemann hypothesis, appears solved with AI's help. Science News, 23 November 2026. https://www.sciencenews.org/article/riemann-hypothesis-solved-math-ai
2. WinBuzzer. AI-assisted proof of Riemann hypothesis: Clay Mathematics Institute unsure about granting $1 million prize. 2 December 2026. https://winbuzzer.com/2026/12/02/ai-assisted-proof-of-riemann-hypothesis-leaves-1-million-prize-undecided-xcxwbn/
3. OpenAI. Mathematics manuscript collection: README, catalogue (CONTENTS) and history. GitHub, accessed 5 December 2026. https://github.com/openai/math
4. Nature. AI is "the end of mathematics as we know it": where does the field go next? 2026. https://www.nature.com/articles/d41586-026-03719-3
5. Feng, T., Trinh, T., Bingham, G., et al. Semi-autonomous mathematics discovery with Gemini: a case study on the Erdős problems. arXiv:2601.22401, 2026. https://arxiv.org/abs/2601.22401
6. Implicator. OpenAI's 372 AI math results leave mathematicians racing to read them. 8 October 2026. https://www.implicator.ai/openai-372-math-results-mathematicians-race-to-read/
7. Kallel, M., and El Louadi, M. Verification abundance, adjudication scarcity: what happens to mathematical knowledge when proof checking becomes free. arXiv:2608.28997, 2026. https://arxiv.org/abs/2608.28997
8. Saunders, N. AI has solved a host of big maths problems: here's why it threatens the whole field of mathematics. The Conversation, via City St George's, University of London, November 2026. https://www.citystgeorges.ac.uk/news-and-events/news/2026/november/ai-solved-host-big-maths-problems-heres-why-threatens-whole-field-mathematics
9. Mathlib. Mathlib/NumberTheory/LSeries/RiemannZeta.lean, definition RiemannHypothesis. GitHub, accessed 5 December 2026. https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/NumberTheory/LSeries/RiemannZeta.lean
