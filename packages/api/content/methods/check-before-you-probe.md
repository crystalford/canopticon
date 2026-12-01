---
slug: "check-before-you-probe"
title: "Check before you probe"
dek: "Before learning something new from a language model or the web, find out whether you can check what comes back. Where you can, ask freely. Where you can partly, write your own answer first and compare. Where you cannot, set up structure first: a sequence, hints instead of answers, and a primary source beside the conversation."
theory: "the-verification-floor"
version: 1
date: "2026-12-01"
glance_formula: "a topic to learn → can I check it? → how much structure → probe, compare or follow a sequence → test without the source"
use_when: "When you are about to learn a topic, skill or field by asking a language model or searching the web, and want the session to teach you instead of only answering, especially in a field you are new to."
input: "The topic or question you want to learn, what you already know about it, and any primary source you have (a textbook, a table, an official document, a paper)."
output: "A placement above, near or below the verification floor for this topic, a session plan matched to it, a short list of checks to run on what comes back, and a test to take without the source at the end."
steps:
  - step: "Name the topic and what you would need to know to spot a wrong answer in it."
  - step: "Place yourself: try the first step of a problem or explain one core idea without help."
  - step: "Rate the source: is this a domain where models are often wrong, such as recent events, figures or citations?"
  - step: "Choose the session: probe above the floor, generate then compare near it, follow a sequence with hints below it."
  - step: "Keep a check beside the conversation: a primary source, or reading laterally for who else says it."
  - step: "End with a test without the source, and treat an easy session as a reason to test, not as proof."
---

This method turns the theory of [the verification floor](/theories/the-verification-floor) into a procedure. Learning by open questioning of a language model or the web teaches only above the point where you can check what comes back. Below it, the source does the selecting and connecting that would have built your knowledge, and its mistakes become yours. The method places you against the floor for one topic and sets the session to match.

## What it rests on

- **Discovery needs structure.** Across 580 comparisons, explicit instruction beat unassisted discovery; discovery with feedback, worked examples or explanation beat both.
- **The right amount of help depends on what you know.** Help that teaches novices gets in the way of people who already know the subject: the expertise reversal effect, measured across 60 experiments.
- **The same model helps and hurts.** Medical students reasoned better with a model and social-science students reasoned better with search, on the same task.
- **Answers on tap can leave you worse off.** High-school students given a model with answers did better in practice and worse once it was taken away; a model that gave hints largely avoided the loss.
- **Checking can be taught.** Fact checkers who read laterally judged websites better than historians who knew more history.

The studies, their numbers and what was read of each are on the [theory's page](/theories/the-verification-floor).

## Steps

1. **Name the topic and the check.** Write the topic, then one sentence on what you would need to know to spot a wrong answer about it. "To check a claim about a drug interaction, I would need to know what the drugs do and where interactions are listed."
2. **Place yourself.** Without help, try the first step of a problem in the topic, or explain one of its core ideas in a few sentences. Getting the first step right is a quick sign you are above the floor; not knowing where to start is a sign you are below it.
3. **Rate the source for this topic.** Models are weakest on recent events, small or specialised literatures, exact figures and citations. Where the topic is one of these, count yourself one step lower.
4. **Choose the session.** Above the floor: ask open questions, ask for the strongest counter-argument, follow what interests you. Near it: write your own answer or attempt first, then ask for the standard account and compare the two. Below it: ask for a short sequence of readings or steps, worked examples, and hints instead of answers.
5. **Keep a check beside the conversation.** A primary source for the topic open in another window, or the habit of reading laterally: when the source makes a claim that matters, look up who else says it.
6. **Test without the source.** At the end, close the conversation and explain what you learned, or solve one problem, from memory. If the session felt easy and you are new to the topic, do this before relying on anything from it.

## The instruction

Paste this into a conversation with a language model before you start learning a topic, or download it as a skill below.

```text
Before teaching me anything, help me find out whether I can check what you tell me on this topic, and set the session to match.

1. Ask me what topic I want to learn, what I already know about it, and whether I have a primary source for it (a textbook, a table, an official document, a paper).

2. Give me one short task to place me: the first step of a typical problem in the topic, or a request to explain one core idea in two or three sentences. Do not help me with it. Judge my answer plainly: above the floor (I could spot a wrong answer here), near it (I have the outline but not the details), or below it (I would not know if you were wrong).

3. Say honestly how reliable you are on this topic. Flag it if it involves recent events, a small or specialised literature, exact figures, dosages, laws or citations, and lower my placement one step if so.

4. Set the session by my placement:
   - Above the floor: answer open questions, offer the strongest counter-argument when I ask, and let me lead.
   - Near the floor: before each explanation, ask me to write my own answer or attempt first; then give the standard account and point out where mine differs.
   - Below the floor: lay out a short sequence of steps or readings, use worked examples, and give hints instead of full answers unless I ask twice. Name one primary source I should keep beside this conversation.

5. Whenever you state a fact, figure or claim that matters, tell me where I could check it, and say when you are unsure. Do not invent sources.

6. At the end, give me a short test to take without your help, and tell me that a session that felt easy is a reason to take it.
```

## Worked example

**Learning to read a federal budget's figures.** A reader new to public finance wants to understand what the deficit in Canada's Budget 2026 counts.

1. *Topic and check.* To spot a wrong answer, they would need to know what the deficit, the operating balance and new measures mean, and where the official figures are published.
2. *Placement.* Asked to explain the difference between the deficit and the operating balance, they cannot start. Below the floor.
3. *The source.* Budget figures are exact numbers from a recent document: a weak area for a model. Still below.
4. *Session.* A sequence: what a budget balance is, then what an operating balance leaves out, then how new measures are counted, with hints instead of answers and one worked example on the actual figures.
5. *Check.* The Parliamentary Budget Officer's tables open beside the conversation; each figure the model gives is checked against them. On this site, [the budget brief](/articles/budget-2026-numbers-side-by-side) found three different totals in circulation for the same new measures, the kind of discrepancy a reader below the floor would not notice.
6. *Test.* Without the conversation, they explain why the deficit fell and new spending still rose.

This example is an illustration. It shows the steps; it has not been run as a study.

## Where it fails

- **Placement is rough.** A first-step task or a short explanation sorts people into three bands; no study has located the floor for any topic.
- **A model rates its own reliability poorly.** Step 3 asks the model to judge where it is weak, and it may not know. Treat its answer as a starting point and keep the primary source regardless.
- **Structure can carry a learner below the floor.** A well-built tutor helped students on both sides of a prior-knowledge split, so a good sequence may do more than this method's bands suggest.
- **Exploring first can work.** Novices who try a problem first and are taught afterwards often learn more; "below the floor" does not mean "never try first", only "do not stop there".
- **Short horizons.** Almost every study behind it ran for one session to six weeks. How much a matched session adds over a year is not known.
