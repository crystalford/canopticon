---
slug: "find-the-fit-anywhere-sentences"
title: "Find the fit-anywhere sentences"
dek: "Go through a draft sentence by sentence and name what in each one only this piece could say. A sentence with nothing of its own would fit any piece on the topic; cut it, or replace it with the specific thing it stands for. Works on your own drafts and on anything a model writes."
theory: "the-load-bearing-core"
version: 1
date: "2026-12-03"
glance_formula: "each sentence → what only this piece could say? → nothing → cut, or say the specific thing"
use_when: "Before a draft goes out, on any piece a language model drafted or helped draft, and on a section that reads smoothly but leaves nothing behind."
input: "The draft, and if possible one or two other pieces on the same topic to swap against."
output: "Every sentence marked with what only this piece could say, the fit-anywhere sentences listed, and for each a cut, a specific replacement, or a reason to keep it."
steps:
  - step: "For each sentence, write what in it only this piece could say: a name, a figure, a source, a case, a step, or a claim the piece goes on to support."
  - step: "Mark the sentences where nothing can be written: they fit anywhere."
  - step: "Check a marked sentence by swapping it into another piece on the topic. If it reads as well there, it is confirmed."
  - step: "For each confirmed sentence, cut it, or replace it with the specific thing it was standing in for, taken from the piece's own evidence."
  - step: "Keep only the few that do a job no specific sentence could: a needed transition, a definition, a reminder of the question."
---

This method applies [the load-bearing core](/theories/the-load-bearing-core) at the level of the sentence. The theory sorts paragraphs by the job each does, and finds that the core and its limits carry the argument. A fit-anywhere sentence does no job for this piece: it is about the topic in general and would read the same in any other piece on it. The method finds those sentences and turns each into a cut or a specific claim.

## What it rests on

- **Company filings have measured the same thing.** Annual reports grew more boilerplate and less specific from 1996 to 2013, and risk disclosures with more specific words drew larger market reactions and helped analysts assess risk.
- **Extraneous material costs readers.** Removing interesting but extraneous material improved learning, with a median effect size of 0.90 in the experiments summarized by Mayer and Moreno.
- **Concrete statements are believed more.** The same content was judged more probably true in concrete language than in abstract language.
- **Writing with a model's ideas makes pieces more alike.** Stories written with a language model's ideas were more similar to each other than stories written without them.

The studies are set out in the essay [The fit-anywhere sentence](/articles/the-fit-anywhere-sentence).

## Steps

1. **Name what only this piece could say.** Beside each sentence, write in a word or two the thing in it that no other piece on the topic would contain: a person or organization, a figure, a source, a case, a step, or a claim the piece goes on to support.
2. **Mark the empty ones.** A sentence where nothing can be written fits anywhere.
3. **Confirm by swapping.** Drop a marked sentence into another piece on the same topic, or read it against that piece's evidence. If it reads as well there, it is confirmed.
4. **Cut or replace.** Cut a confirmed sentence, or replace it with the specific thing it was standing in for, taken from this piece's own evidence. "There are both opportunities and challenges" becomes the one opportunity and the one challenge the piece is about, with their figures.
5. **Keep the few with a job.** A transition between long sections, a definition a reader needs, or a reminder of the question before its answer can fit anywhere and still earn its place.

## The instruction

Paste this, followed by the draft (and, if you have them, one or two other pieces on the same topic), into a conversation with a language model, or download it as a skill below.

```text
Find the fit-anywhere sentences in the draft that follows: sentences that could move, unchanged, into any other piece on the same topic, because they say nothing that only this piece could say.

1. Go through the draft sentence by sentence. For each, write in a few words what in it only this piece could say: a named person or organization, a figure, a source, a particular case, a step in a procedure, or a claim the piece goes on to support. Quote the words that carry it.
2. Where nothing can be written, mark the sentence FIT-ANYWHERE.
3. If other pieces on the same topic are given, test each marked sentence by asking whether it would read as well in one of them. Say which.
4. For each FIT-ANYWHERE sentence, give one of three verdicts:
   - CUT, if the paragraph reads as well without it;
   - REPLACE, with a rewrite that says the specific thing it stood for, using only facts, names and figures already in the draft;
   - KEEP, if it does a job no specific sentence could (a needed transition, a definition, a reminder of the question), and say which job.
5. End with the count: how many sentences in all, how many fit anywhere, and how many of those are cut, replaced or kept.

Do not add facts, figures or sources that are not in the draft. If a replacement would need a fact the draft does not have, say what fact is missing instead of inventing it.
```

## Worked example

**A paragraph from a draft on AI legal research** (an illustration).

> Artificial intelligence is transforming the legal profession. A preregistered test found that three AI legal research tools sold to lawyers were each wrong between 17% and 33% of the time. These tools bring both opportunities and challenges. Lawyers who rely on them without checking have already cited cases that do not exist.

| Sentence | Only this piece could say | Verdict |
| --- | --- | --- |
| Artificial intelligence is transforming the legal profession. | Nothing | CUT: the next sentence says how, with a figure. |
| A preregistered test found … 17% and 33% of the time. | The test, the tools, the figures | Keep. |
| These tools bring both opportunities and challenges. | Nothing | REPLACE: "They answer in seconds and are wrong one time in six or more." |
| Lawyers who rely on them … cases that do not exist. | A specific failure | Keep; a source is needed. |

Two of four sentences fit anywhere. The paragraph is shorter after the pass, and every sentence left in it could only belong to this piece.

## Where it fails

- **The swap needs judgment at its edges.** A definition fits any piece on its topic and may still be the sentence a new reader needs most.
- **Names can be added to pass the test.** A sentence stuffed with names that do no work passes the first step; the swap in step 3 catches more of these than the count does.
- **The test has not been measured on readers.** The evidence comes from company filings, learning studies and judged truth, each measured for its own purpose; whether cutting fit-anywhere sentences makes a piece better remembered or trusted is untested.
- **Pieces for beginners carry more general sentences.** A piece introducing a topic may need some sentences that set the scene; the test finds them, and the writer decides how many the reader needs.
