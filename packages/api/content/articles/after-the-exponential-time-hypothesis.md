---
slug: "after-the-exponential-time-hypothesis"
kind: "Article"
form: "Brief"
topic: "AI-directed development"
tags: "AI, Mathematics"
title: "The exponential time hypothesis, 1999 to 2026"
dek: "What happened after AI models disproved the exponential time hypothesis in October 2026, and to the work that rested on it. The algorithms have no practical use; the lower bounds built on the hypothesis were restated under a weaker one from 1990 within a week; problems it had ruled out are getting new algorithms; and at least six more standard assumptions fell in the same weeks."
date: "2026-12-05"
news: true
theory: "the-open-seam"
thesis: "The exponential time hypothesis, stated in 1999, said 3-SAT cannot be solved in subexponential time. On 26 October 2026 OpenAI and Anthropic each published an algorithm found by an internal model that does it, with no advantage at any size that could be written down. By this brief's count 635 arXiv abstracts had named the hypothesis by then, 517 of them as an assumption, and Anthropic's paper counted more than 800 papers with a result that depends on it. Six weeks of arXiv papers show what happened to that work. The reductions stand, and on 2 November the MIT Hardness Group showed that the lower-bound method survives under Stearns and Hunt's 1990 Satisfiability Hypothesis with slightly weaker exponents. Problems the hypothesis had ruled out are getting subexponential algorithms, Cluster Editing first, 25 days after the refutation. At least six more hardness hypotheses were refuted in the same weeks, one of them ten days after it had been offered as a replacement footing. On the brief's reading the hypothesis did two jobs: its job as a premise was handed to an older hypothesis within a week, and its job of deciding where effort went, holding some problems behind it, ended with it."
cite: "Telford, C. (2026). The exponential time hypothesis, 1999 to 2026. Canopticon. canopticon.com/articles/after-the-exponential-time-hypothesis"
glance_words: "The exponential time hypothesis, after it fell"
glance_formula: "635 abstracts before October → one unproven hypothesis || hypothesis refuted → lower bounds restated under a 1990 one || what it had ruled out → new algorithms"
glance_sentence: "An algorithm with no practical use refuted the exponential time hypothesis; the lower bounds built on it can be restated under a weaker hypothesis from 1990, and the problems it had ruled out are getting algorithms."
glance_aloud: "Since 1999, computer scientists assumed one kind of logic puzzle can only be solved slowly. In October, AI models found a faster way, faster only on paper. Within a week, researchers showed most of the work built on the old assumption still holds under a weaker one from 1990. Problems it had ruled out are being solved. And at least six more standard assumptions fell in the same weeks."
chart_title: "arXiv abstracts naming the exponential time hypothesis, by year"
chart_unit: ""
chart_note: "By year of first submission. 2026 runs to 5 December; 64 of its 79 came before the refutations were published on 26 October."
chart_source: "arXiv API, this brief's count [5]"
chart_after: "How much rested on it"
chart:
  - bar: "2009|2"
  - bar: "2010|2"
  - bar: "2011|8"
  - bar: "2012|9"
  - bar: "2013|8"
  - bar: "2014|23"
  - bar: "2015|33"
  - bar: "2016|31"
  - bar: "2017|43"
  - bar: "2018|48"
  - bar: "2019|49"
  - bar: "2020|65"
  - bar: "2021|47"
  - bar: "2022|35"
  - bar: "2023|56"
  - bar: "2024|55"
  - bar: "2025|57"
  - bar: "2026|79"
sequence_title: "How the exponential time hypothesis fell, and what replaced it"
sequence_kind: "timeline"
sequence_after: "top"
sequence:
  - when: "1990"
    what: "Stearns and Hunt publish the Satisfiability Hypothesis, a claim about how long satisfiability problems must take."
    refs: "7,10"
  - when: "1999"
    what: "Impagliazzo and Paturi propose the exponential time hypothesis: no algorithm solves 3-SAT in subexponential time."
    refs: "6,10"
  - when: "5 October 2026"
    what: "Algorithms posted to arXiv refute the 3SUM and APSP hypotheses, two other standard assumptions about hard problems."
    refs: "18"
  - when: "16 October 2026"
    what: "An internal Claude model finds a subexponential algorithm for 3-SAT. OpenAI's manuscript on its own algorithm is dated the next day."
    refs: "1,2"
  - when: "26 October 2026"
    what: "Both companies publish. Anthropic's paper counts more than 800 papers with a result that depends on the hypothesis."
    refs: "1,2"
  - when: "2 November 2026"
    what: "The MIT Hardness Group shows the lower-bound method survives under the 1990 hypothesis, with slightly weaker exponents."
    refs: "10"
  - when: "2 November 2026"
    what: "The Hyperclique Hypothesis is refuted, and with it the k-AP Hypothesis, offered ten days earlier as a new footing for 3SUM-based bounds."
    refs: "19,24"
  - when: "20 November 2026"
    what: "Cluster Editing gets a subexponential algorithm, proving a conjecture that had contradicted the hypothesis."
    refs: "13"
  - when: "3 December 2026"
    what: "Two papers refute the Set Cover Conjecture of 2016 using the new 3-SAT algorithms."
    refs: "16,17"
  - when: "Now"
    what: "Lower bounds are being restated under older, unproven hypotheses, and problems the old one had ruled out are getting subexponential algorithms."
    refs: "10,12,14"
build:
  - move: "Opening|Two algorithms found by AI models refuted the exponential time hypothesis on 26 October, and neither has any use in practice|1,2,9"
  - move: "Evidence|635 arXiv abstracts had named the hypothesis, 517 of them as an assumption, and Anthropic counted more than 800 papers that depend on it|5,1"
  - move: "Evidence|Seven days later the lower-bound method was shown to survive under a 1990 hypothesis, with slightly weaker exponents|10,7"
  - move: "Evidence|Problems the hypothesis had ruled out got subexponential algorithms within six weeks, Cluster Editing first|13,14,16"
  - move: "Evidence|At least six more hardness hypotheses were refuted, one of them ten days after it was offered as a replacement|19,24,20"
  - move: "Limit|Whether the formal statements match the papers is still a check for people, and no algorithm here is faster at a practical size|1,4"
  - move: "So|The hypothesis's job as a premise was handed to an older one; its job of deciding where effort went, holding some problems behind it, ended with it|13,19"
---

In October, AI models at OpenAI and Anthropic disproved an assumption computer scientists had relied on since 1999. This piece follows what that did to the people and the work that rested on it.

First, it looked as if years of work were lost. The field had assumed that a common kind of logic puzzle can only be solved slowly. Hundreds of papers used that assumption to show other problems were as hard as they looked. Daniel Lokshtanov of UC Santa Barbara told WIRED that about 50 of his papers had become "pointless" or needed another look. The faster method the models found works only on puzzles far too large ever to write down. One counterexample was still enough to make the assumption false.

Second, most of that work survived. Within a week, a group at MIT showed that the results still hold under a weaker assumption from 1990, with slightly weaker numbers.

Third, the assumption had also decided where effort went, and problems that waited behind it are now being tried. While it stood, a faster method for some problems would first have meant disproving the assumption itself. Nick Fischer, a researcher in the field, wrote that such assumptions "show us where to concentrate our efforts". One problem's best method had stood for more than ten years. It was beaten 25 days after the assumption fell. Thore Husfeldt, who had called a year-long project "all irrelevant", described the mood a few weeks later: "we just run around like overexcited bunnies". Fischer himself had moved some results onto a replacement assumption. Ten days later he proved the replacement wrong.

## What the hypothesis held up

The assumption was a working rule. Computer scientists could not prove that certain problems take a long time to solve, so they assumed one of them did and worked out what followed.

3-SAT asks whether a logical formula, built from clauses of up to three terms, can be made true. The obvious method tries every assignment of true and false, and the number of assignments doubles with each variable added. Faster methods were found over the decades, and every one still took time that grows exponentially with the number of variables [1]. In 1999 Russell Impagliazzo and Ramamohan Paturi proposed that this cannot be avoided: no algorithm solves 3-SAT in subexponential time [6][10].

Nobody could prove it, and assuming it turned out to be useful. A great many problems can be translated into 3-SAT, so a claim about 3-SAT becomes a claim about them. A typical result reads: unless the exponential time hypothesis fails, this graph problem needs this much time, so the best algorithm known is the best there can be [1]. A stronger version, the strong exponential time hypothesis, did the same job for problems that already have polynomial-time algorithms, such as measuring the edit distance between two strings [1][2].

## How much rested on it

When the hypothesis fell, the people whose work rested on it said what the news meant to them. Daniel Lokshtanov of UC Santa Barbara told WIRED he would be "galactically wrong" if the result is confirmed, and that about 50 of his papers become "pointless" or need another look. Peter Jonsson of Linköping University called much of his work "dead". Thore Husfeldt of the IT University of Copenhagen said of a year-long project: "As far as I can tell, it's now all irrelevant" [4]. In 2019 Ryan Williams of MIT had put the chance that the hypothesis was true at 70%, and the chance for the strong version at 25% [1].

How much work rested on it can be counted roughly. By this brief's count, 635 abstracts on arXiv named the hypothesis before 26 October, most of them as an assumption [5]. Anthropic's paper reports a literature search, run by Claude, that "found more than 800 papers that prove at least one result of their own only under ETH or under a hypothesis that implies it" [1]. The MIT group wrote of "the hundreds if not thousands of ETH-based lower bounds in the literature" [10]. Neither count says how many results are now wrong: as the next sections show, most can be restated. How the arXiv count was made is at the end.

## An algorithm with no use in practice

Both algorithms count the satisfying assignments of a formula in time whose exponent grows more slowly than the number of variables n: roughly n multiplied by log log n and divided by the square root of log n [1][2]. That is enough to refute the hypothesis, which fails as soon as the exponent can be pushed below every fixed fraction of n [1]. Anthropic's paper says its algorithm was found on 16 October by an internal Claude research model "with 14M output tokens and no human input"; OpenAI's manuscript is dated 17 October [1][2].

Neither result computes anything faster today. Anthropic's README says the result "is purely asymptotic and says nothing about solving formulas in practice" [1]. Two notes posted to arXiv within five days worked out the sizes. One, on OpenAI's proof, found that it "certifies no speed-up over brute force for any input of bounded density that could ever be written down" [9]. The other lowered the point at which Anthropic's algorithm overtakes the best earlier ones to about 2 to the power 8.6 billion variables, from 2 to the power 2.2 trillion [8]. OpenAI's paper adds that its result "does not imply that general NP problems admit subexponential time algorithms" [2], and Williams told TechCrunch that OpenAI had checked and was "reasonably confident" that no cryptographic system is broken [3].

Two kinds of check have begun, and neither is finished. Anthropic's is formalized in Lean, a proof checker, and its README is exact about where that stops: "Lean checks the proofs, but no machine checks that this file says what the paper says" [1]. Impagliazzo and Paturi helped interpret OpenAI's result, and Williams is organizing the field's response [3]. The reviewers' open letter says their involvement "should not be taken as certification of the claim" [4]. The arXiv papers that followed build on the algorithms and treat the hypothesis as refuted [10][13][16].

## The lower bounds were moved in a week

A conditional lower bound has two parts. One is a reduction: a proof that a fast algorithm for some problem would give a fast algorithm for 3-SAT. The other is the hypothesis that 3-SAT has no fast algorithm. The refutation removes the hypothesis and leaves every reduction standing. The reviewers' letter made the same point: the ideas, reductions and techniques built on the hypothesis "retain their value, even as some of their interpretations may change" [4].

On 2 November the MIT Hardness Group posted a paper titled "ETH is Dead, Long Live SH" [10]. SH is the Satisfiability Hypothesis that Richard Stearns and Harry Hunt published in 1990, nine years before the exponential time hypothesis [7]. The group proves it equivalent to a "Weak ETH", which rules out only 3-SAT algorithms whose exponent is a fixed power of n below one [10]. The new algorithms are nowhere near that fast, so the 1990 hypothesis is untouched by them.

Under it, the usual recipe carries over. A reduction from 3-SAT that enlarges the instance by a known amount used to rule out every running time below a certain exponent; under the 1990 hypothesis it rules out the same exponent less an arbitrarily small amount [10]. In the group's words, the lower bounds in the literature need to change "not much -- if we are willing to change the exponents ever so slightly" [10].

Other footings followed. A paper of 11 November repaired a lower bound for k-means clustering under an "Almost ETH" [11]. On 19 November another surveyed the bounds that can be recovered under FPT ≠ W[1], a separate standard conjecture, and proved seven more under it [12]. OpenAI's paper notes that some bounds proved from the strong hypothesis also follow from the Orthogonal Vectors Conjecture, which neither 3-SAT paper refutes [1][2].

## What it had ruled out

The reductions run one way, from 3-SAT to the other problem, so the new algorithms do not carry over by themselves. "To obtain a faster algorithm for a target problem from our SAT algorithm, we need a reduction in the other direction," OpenAI's paper says [2]. Building those is the work now appearing.

Cluster Editing is the clearest case. The problem asks whether a graph can be turned into a set of separate, fully connected groups with at most k edge changes. Its fastest algorithm had stood for more than a decade. Two researchers, Cao and Chen, had conjectured that a subexponential one was possible, "but this contradicts the Exponential Time Hypothesis" [13]. On 20 November Alexander Firbas and Manuel Sorge posted a way to transfer running times from 3-SAT to Cluster Editing. Combined with the new algorithms, they write, "this proves Cao and Chen's conjecture" [13].

More came in the first days of December: subexponential algorithms for a family of graph modification problems [15], for d-Hitting Set and Max Leaf Spanning Tree [14], and for k-Set Cover and Hamiltonicity [16]. The k-Set Cover result, and a second paper posted the same day, refute the Set Cover Conjecture of 2016 [16][17]. One of the December papers also marks where the transfer stops: for Connected Vertex Cover, an algorithm of the same kind "would imply" that FPT equals W[1], the collapse the surviving conjecture forbids [14]. Husfeldt described the mood to WIRED: "we just run around like overexcited bunnies" [4].

Each of these algorithms is built on the 3-SAT ones, so each inherits their sizes. They are results about what is possible, with no speed-up on any input of practical size. That is this brief's reading: the papers give running times and do not work out break-even points.

## The other hypotheses

The exponential time hypothesis was one of a handful of standard assumptions, and two others had gone three weeks earlier. On 5 October Josh Alman and Virginia Vassilevska Williams posted algorithms that refute the 3SUM and APSP hypotheses [18], on which many lower bounds for polynomial-time problems had rested [24]. A later paper describes those algorithms as "found by Anthropic, as reported by" the two authors [22]. After 26 October the list grew.

*Hardness hypotheses named in this brief's sources, and where each stood on 5 December 2026.*

| Hypothesis | Status | Source |
|---|---|---|
| 3SUM and APSP hypotheses | Refuted, 5 October, by a new algorithm an Anthropic model found | [18][22] |
| Exponential time hypothesis (1999) | Refuted, 26 October, by new algorithms from models at OpenAI and Anthropic | [1][2] |
| Strong exponential time hypothesis and Gap-ETH | Refuted with it, since each implies it | [1] |
| k-SUM hypothesis, odd k | Refuted, 30 October | [22] |
| Sparse Max-3-SAT hypothesis | Refuted, 30 October, as a consequence of the 3-SAT algorithms | [8] |
| Hyperclique hypothesis | Refuted, 2 November, by an algorithm its author credits "almost entirely" to AI; two more papers by 4 November | [19][21][23] |
| k-AP hypothesis | Refuted, 2 November, through known reductions | [19] |
| k-Clique conjecture | Refuted, 6 November | [20] |
| Set Cover Conjecture (2016) | Refuted, 3 December, in two papers | [16][17] |
| Satisfiability Hypothesis (1990), or Weak ETH | Standing | [10] |
| FPT ≠ W[1] | Standing | [12] |
| Orthogonal Vectors | Standing; not refuted by either 3-SAT paper | [1][2] |

The table shows how short a replacement's life can be. On 23 October Nick Fischer posted a note on the geometric lower bounds that had rested on the refuted 3SUM hypothesis. Many of them, he wrote, "can be recovered under an alternative hardness assumption, the k-AP Hypothesis", with changes to the proofs that are "trivial" [24]. Ten days later his own paper refuting the Hyperclique Hypothesis reported that "this also refutes the recently proposed k-AP Hypothesis" [19]. Its abstract ends: "This result is almost entirely due to AI" [19].

The refutations also share tools. A paper of 18 November builds on "a decomposition of an equality indicator function underlying, among others, the refutations of the Exponential Time Hypothesis by OpenAI and Anthropic, and of the k-Clique Conjecture" [25].

## What this leaves

Two things are not settled by what has been published. Whether the formal statements say what the papers say is a check for people, and the reviewers have not certified the claim [1][4]. And whether any algorithm of this kind can be brought down to a size that matters is unknown: Anthropic's paper says its general approach "seems unlikely to yield any general improvement unless" the formula has more than ten million variables, however it is carried out [1].

On this brief's reading, the hypothesis did two jobs. It was the premise of lower bounds, and that job was handed within a week to an older, weaker hypothesis, at the cost of an arbitrarily small amount in each exponent. It also decided where effort went. Fischer describes such hypotheses as marking "the current frontier of our algorithmic knowledge": if a problem cannot be solved faster without refuting one, "one should first try to refute that hypothesis" [19]. So a faster algorithm that contradicted the hypothesis waited behind it, as Cao and Chen's conjectured one for Cluster Editing did. That problem's fastest algorithm stood for more than a decade and was beaten 25 days after the hypothesis fell [13]. That second job, holding such problems behind the hypothesis, ended with it and has no replacement. When the work on the new algorithms began, before 26 October or after, the papers do not say; what they show is that each depends on the 3-SAT algorithms [13][14][16].

This site's [theory of the open seam](/theories/the-open-seam) treats "open" as a label on a question that should be checked before the question is worked on. "Ruled out, unless the hypothesis fails" is a label of the same kind, and for 27 years it was attached to results across hundreds of papers. An earlier piece here looked at the label from the other side: [whether problems solved by machine were open in the first place](/articles/ai-mathematics-was-it-open).

The repairs now rest on three hypotheses still standing: the Satisfiability Hypothesis of 1990, FPT ≠ W[1] and Orthogonal Vectors. This brief found no paper on arXiv, up to 5 December, that claims to refute any of them [5]. Each is unproven, as the exponential time hypothesis was.

## How the count was made

The phrase "exponential time hypothesis" is in the abstract of 650 papers on arXiv, 635 of them submitted before 26 October. The first two are from 2009. The year 2020 had 65. This year had 64 before the announcement and has 79 with the 15 posted since. In 517 of the 635, the name follows "assuming", "under" or "unless" in the same sentence. The strong version is named in 223; it is refuted too, since it implies the weaker one [1]. And 492 are filed under arXiv's categories for algorithms and for computational complexity [5].

The figures come from arXiv's public API, queried on 5 December 2026 for abstracts containing the phrase "exponential time hypothesis", with or without a hyphen [5]. Papers are dated by first submission. An abstract that uses only the abbreviation is not counted. Neither is a paper that uses the hypothesis in its body and leaves it out of its abstract, or a paper that is not on arXiv, so 650 is a floor. An abstract can name the hypothesis without depending on it, and a few of the 650 are about refuting variants of it. Anthropic's figure of more than 800 counts something else: papers with at least one result that holds only under the hypothesis or a stronger one [1].

*arXiv abstracts containing "exponential time hypothesis", by year of first submission.*

| Year | Abstracts | Year | Abstracts |
|---|---|---|---|
| 2009 | 2 | 2018 | 48 |
| 2010 | 2 | 2019 | 49 |
| 2011 | 8 | 2020 | 65 |
| 2012 | 9 | 2021 | 47 |
| 2013 | 8 | 2022 | 35 |
| 2014 | 23 | 2023 | 56 |
| 2015 | 33 | 2024 | 55 |
| 2016 | 31 | 2025 | 57 |
| 2017 | 43 | 2026 | 79 |

*Disclosure: this brief was researched and drafted with Claude, Anthropic's model. A Claude model is the credited author of one of the two refutations it discusses.*

## Sources

1. Claude (Anthropic). A 2^o(n) Time Algorithm for 3-SAT. Paper dated 26 October 2026, with its Lean formalization and README. https://github.com/anthropics/formal-math/tree/main/eth
2. OpenAI. The Exponential Time Hypothesis is False. Preprint dated 17 October 2026, revised 25 October 2026. https://github.com/openai/math/blob/main/preprints/The-Exponential-Time-Hypothesis-is-False-October-25-2026/paper.pdf
3. Fernholz T. Frontier AI labs say their models refuted the Exponential Time Hypothesis. What does that mean? TechCrunch, 27 October 2026. https://techcrunch.com/2026/10/27/frontier-ai-labs-say-their-models-refuted-the-exponential-time-hypothesis-what-does-that-mean/
4. Saunders D. OpenAI and Anthropic Claim AI Has Disproved a 27-Year-Old Computer Science Hypothesis. HackerNoon, 4 November 2026. Quotes WIRED's interviews with researchers and the reviewers' open letter. https://hackernoon.com/openai-and-anthropic-claim-ai-has-disproved-a-27-year-old-computer-science-hypothesis
5. arXiv. Abstracts containing "exponential time hypothesis", and searches of abstracts since 1 October 2026, retrieved through the arXiv API on 5 December 2026. https://export.arxiv.org/api/query?search_query=abs:%22exponential+time+hypothesis%22
6. Impagliazzo R, Paturi R. On the Complexity of k-SAT. Journal of Computer and System Sciences 62(2):367–375, 2001; first presented in 1999. https://doi.org/10.1006/jcss.2000.1727
7. Stearns RE, Hunt HB III. Power indices and easier hard problems. Mathematical Systems Theory 23:209–225, 1990. https://doi.org/10.1007/BF02090776
8. Majdoddin R. Lowered crossover points of Anthropic's subexponential 3-SAT algorithm. arXiv:2610.41622, 30 October 2026. https://arxiv.org/abs/2610.41622
9. Dias F, Lima Y. Limits and Constants of OpenAI's Claimed ETH Refutation. arXiv:2611.00517, 31 October 2026. https://arxiv.org/abs/2611.00517
10. MIT Hardness Group, Brunner J, Demaine ED, Frei F, Gomez T, Hecher M, Li J, Lynch J. ETH is Dead, Long Live SH. arXiv:2611.02650, 2 November 2026. https://arxiv.org/abs/2611.02650
11. Karthik C. S., Minzer D. Almost Optimal Lower Bounds under Almost ETH for Approximating Euclidean k-means. arXiv:2611.14892, 11 November 2026. https://arxiv.org/abs/2611.14892
12. Molter H. Running-Time Lower Bounds under FPT ≠ W[1]. arXiv:2611.26080, 19 November 2026. https://arxiv.org/abs/2611.26080
13. Firbas A, Sorge M. Cluster Editing in Subexponential Fixed-Parameter Time. arXiv:2611.27956, 20 November 2026. https://arxiv.org/abs/2611.27956
14. Kundu M, Panolan F, Saurabh S, Xue J, Zehavi M. After ETH: Foundations of Subexponential Parameterized Algorithms. arXiv:2612.03668, 2 December 2026. https://arxiv.org/abs/2612.03668
15. Tsur D. Subexponential parameterized algorithms for graph modification problems. arXiv:2612.04656, 2 December 2026. https://arxiv.org/abs/2612.04656
16. Koana T, Kumabe S, Nederlof J. Subexponential-Time Algorithms for k-Set Cover and Hamiltonicity via Containers. arXiv:2612.05927, 3 December 2026. https://arxiv.org/abs/2612.05927
17. Chen L, Mao Y, Zhang G. Refuting the Set Cover Conjecture via Decision Sparsification. arXiv:2612.05587, 3 December 2026. https://arxiv.org/abs/2612.05587
18. Alman J, Vassilevska Williams V. Truly Subquadratic 3SUM and Truly Subcubic APSP via Triangles in Sparse Lopsided Graphs. arXiv:2610.06783, 5 October 2026. https://arxiv.org/abs/2610.06783
19. Fischer N. The Hyperclique Hypothesis is False. arXiv:2611.03880, 2 November 2026. https://arxiv.org/abs/2611.03880
20. Vassilevska Williams V, Zamir O. The k-Clique hypothesis is dead, for good. arXiv:2611.09764, 6 November 2026. https://arxiv.org/abs/2611.09764
21. Alman J, Li B, Pant N, Pratt K, Williams R. Finding Hypercliques Faster Than Brute Force. arXiv:2611.05082, 3 November 2026. https://arxiv.org/abs/2611.05082
22. Chan TM, Itakura R, Ma Z, Yu Y. 3SUM Made Simpler (Without Matrix Multiplication), k-SUM Hypothesis Refuted for Odd k, and Real 3SUM/APSP Derandomized. arXiv:2610.42012, 30 October 2026. https://arxiv.org/abs/2610.42012
23. Chan TM, Itakura R, Ma Z, Yu Y. The 3-Uniform Hyperclique Hypothesis is False. arXiv:2611.06813, 4 November 2026. https://arxiv.org/abs/2611.06813
24. Fischer N. Beyond 3SUM-Hardness for Geometric Problems. arXiv:2610.32162, 23 October 2026. https://arxiv.org/abs/2610.32162
25. Jabal Ameli A, Mohrin N, Nederlof J. Counting 6-Cliques in O(n^5.97) time and O(log n) space. arXiv:2611.24750, 18 November 2026. https://arxiv.org/abs/2611.24750
