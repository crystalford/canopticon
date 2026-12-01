---
slug: "the-verification-floor"
title: "The verification floor"
dek: "When a language model or the web can answer anything, learning by open probing pays only for someone who can check what comes back. Below that point the source does the work that would have built the knowledge, its errors go unseen, and the learner feels they learned more than they did. The answer is more structure, not less access."
topic: "McLuhan & media theory"
date: "2026-12-01"
version: 1
claim: "Open, self-directed probing of an abundant source, a language model or the web, teaches a learner only above the point at which they can check what comes back in that domain: the verification floor. Where the floor sits depends on three things: what the learner already knows in the domain, their skill at checking sources, and how reliable the source is there. Above the floor, open probing works and heavy guidance gets in the way. Below it, the source takes over the selecting and connecting that would have built the learner's knowledge, its errors pass unnoticed, and the ease of the session is mistaken for learning. Structure moves a learner up: a sequence, worked examples, hints instead of answers, and a primary source to check against. Structure falls as checkable knowledge rises."
coined: "Chris Telford, Canopticon, 1 December 2026, from his research report Teaching When Information Is Everywhere"
based_on:
  - id: teaching-when-information-is-everywhere
    label: "Teaching When Information Is Everywhere"
related:
  - route: /theories/the-certainty-handoff
    label: "Theory: The certainty handoff (a conclusion travels without its grounds, so no one checks it)"
  - route: /theories/the-mechanism-chain
    label: "Theory: The mechanism chain (rebuilding from cue words shows where understanding stops)"
  - route: /theories/the-second-reading
    label: "Theory: The second reading (a check through a channel the error cannot reach)"
propositions:
  - statement: "Discovery teaches well only with structure: unassisted discovery teaches less than explicit instruction, while discovery with guidance, or followed by instruction, teaches more."
    grade: "Strong"
    refs: "1,2"
    basis: "Across 580 comparisons, explicit instruction beat unassisted discovery (d = -0.38); across 360, enhanced discovery with feedback, worked examples, scaffolding or elicited explanation beat other instruction (d = 0.30). In 53 studies, problem solving followed by instruction beat instruction followed by problem solving (g = 0.36)."
  - statement: "Help that teaches novices becomes neutral or harmful as the learner's knowledge grows: the expertise reversal effect."
    grade: "Strong"
    refs: "3,4,5"
    basis: "Reviewed across cognitive-load studies since the mid-1990s, and meta-analysed in 60 experiments with 5,924 participants: low-prior-knowledge learners learned better with high assistance (d = 0.505), high-prior-knowledge learners with low assistance (d = -0.428)."
  - statement: "Giving help to a novice matters more than withholding it from an expert."
    grade: "Moderate"
    refs: "5"
    basis: "The meta-analysis reports that providing novices with assistance has a stronger effect than withholding assistance from experts."
  - statement: "With open access to a language model, what the learner already knows decides whether it helps or hurts."
    grade: "Moderate"
    refs: "6,8"
    basis: "In a sunscreen-safety reasoning task, medical students wrote stronger justifications with the model and social-science students with a search engine. In Python learning, model access widened the gap between students with low and high prior knowledge. Both are preprints, and an earlier version of the second reported the reverse."
  - statement: "A model that gives answers can raise practice scores and lower later performance without it; one that gives hints removes most of the harm."
    grade: "Moderate"
    refs: "9"
    basis: "In a field experiment with nearly a thousand high-school mathematics students, GPT-4 access raised practice grades by 48%, and when it was taken away grades fell 17% below students who never had it; a tutor with safeguards raised practice 127% and largely avoided the loss."
  - statement: "Lower effort with a model is no evidence of learning."
    grade: "Moderate"
    refs: "6,7"
    basis: "Students using a model reported lower cognitive load whatever their knowledge, and in the earlier study they wrote weaker justifications than students using search."
  - statement: "People who know a domain catch a model's errors in it better than people who do not."
    grade: "Moderate"
    refs: "10,11"
    basis: "Medical experts detected hallucinations in answers to health questions better than laypeople (macro-F1 0.70 against 0.57). In a qualitative study of 192 users, expertise and domain knowledge were among the factors that shaped how they detected hallucinations. The first is a preprint, the second qualitative."
  - statement: "A taught checking skill can stand in for domain knowledge when judging a source."
    grade: "Moderate"
    refs: "12"
    basis: "Professional fact checkers, reading laterally, reached better-warranted conclusions about websites than PhD historians and undergraduates, who were often fooled by logos and domain names."
  - statement: "Structure delivered through a model can teach learners on both sides of a prior-knowledge split."
    grade: "Moderate"
    refs: "13"
    basis: "In a randomised trial with 194 Harvard physics students, a model-based tutor built on sequenced, step-by-step pedagogy beat in-class active learning, for students both below and above 40% on the pre-test."
  - statement: "Open probing of a source produces learning only above the level at which the learner can catch the source's errors in that domain."
    grade: "Proposed"
    basis: "Follows from propositions 2, 4, 6 and 7. No study has measured error detection and learning gain in the same people."
  - statement: "When everyone has the same abundant source, how much information surrounds a learner no longer separates one learner from another; what they can check does."
    grade: "Proposed"
    basis: "McLuhan's argument was comparative, the information outside the school against the information inside it. A model available to everyone brings both to the same level, and the studies of model use find their differences in prior knowledge. Not tested."
  - statement: "The amount of structure a session needs can be set by the check: below the floor, a sequence and hints; near it, generate first and compare; above it, open probing with occasional checks."
    grade: "Proposed"
    basis: "Combines propositions 1, 2 and 5 with the floor. No study has set structure this way and measured the result."
cycle_exit: "Ask first whether you can check what comes back; below the floor, add structure before probing."
glance_words: "Probe only what you can check."
glance_formula: "can I check it? → domain knowledge + checking skill + the source's reliability || above the floor → probe || below the floor → structure, then probe"
glance_sentence: "Learning by open probing of a language model or the web pays only for someone who can check what comes back, so the right amount of structure falls as checkable knowledge rises."
glance_aloud: "With a language model, everyone can ask anything. So access no longer decides who learns. What decides it is whether you can check what comes back. Studies of learning with these tools keep finding the same split: people who already know the field reason better with the model, and people who don't do better with a slower search, or a tutor that gives hints instead of answers. Below the point where you can catch the model's mistakes, it does the thinking that would have taught you, and it feels easy. So ask one question before you start: can I check this? If not, add structure first."
references:
  - text: "Alfieri, L., Brooks, P. J., Aldrich, N. J., & Tenenbaum, H. R. (2011). Does discovery-based instruction enhance learning? *Journal of Educational Psychology*, 103(1), 1–18. doi:10.1037/a0021017"
    url: "https://doi.org/10.1037/a0021017"
    read: "abstract"
  - text: "Sinha, T., & Kapur, M. (2021). When problem solving followed by instruction works: evidence for productive failure. *Review of Educational Research*, 91(5), 761–798. doi:10.3102/00346543211019105"
    url: "https://doi.org/10.3102/00346543211019105"
    read: "abstract"
  - text: "Kalyuga, S., Ayres, P., Chandler, P., & Sweller, J. (2003). The expertise reversal effect. *Educational Psychologist*, 38(1), 23–31. doi:10.1207/S15326985EP3801_4"
    url: "https://doi.org/10.1207/S15326985EP3801_4"
    read: "secondary"
  - text: "Kalyuga, S. (2007). Expertise reversal effect and its implications for learner-tailored instruction. *Educational Psychology Review*, 19(4), 509–539. doi:10.1007/s10648-007-9054-3"
    url: "https://doi.org/10.1007/s10648-007-9054-3"
    read: "abstract"
  - text: "Tetzlaff, L., Simonsmeier, B. A., Peters, T., & Brod, G. (2025). A cornerstone of adaptivity: a meta-analysis of the expertise reversal effect. *Learning and Instruction*, 98, 102142. doi:10.1016/j.learninstruc.2025.102142"
    url: "https://doi.org/10.1016/j.learninstruc.2025.102142"
    read: "secondary"
  - text: "Stadler, M., Kirikaidou, E., Sailer, M., Bannert, M., & Richters, C. (2026). Redistributing epistemic labor: prior knowledge shapes how effectively students use large language models. Research Square preprint. doi:10.21203/rs.3.rs-9084455/v1"
    url: "https://doi.org/10.21203/rs.3.rs-9084455/v1"
    read: "abstract"
  - text: "Stadler, M., Bannert, M., & Sailer, M. (2024). Cognitive ease at a cost: LLMs reduce mental effort but compromise depth in student scientific inquiry. *Computers in Human Behavior*, 160, 108386. doi:10.1016/j.chb.2024.108386"
    url: "https://doi.org/10.1016/j.chb.2024.108386"
    read: "secondary"
  - text: "Lehmann, M., Cornelius, P. B., & Sting, F. J. (2025). AI meets the classroom: when do large language models harm learning? arXiv:2409.09047 (preprint)."
    url: "https://arxiv.org/abs/2409.09047"
    read: "abstract"
  - text: "Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2025). Generative AI without guardrails can harm learning: evidence from high school mathematics. *Proceedings of the National Academy of Sciences*, 122(26), e2422633122. doi:10.1073/pnas.2422633122"
    url: "https://doi.org/10.1073/pnas.2422633122"
    read: "abstract"
  - text: "Agarwal, V., Jin, Y., Chandra, M., De Choudhury, M., Kumar, S., & Sastry, N. (2024). MedHalu: hallucinations in responses to healthcare queries by large language models. arXiv:2409.19492 (preprint)."
    url: "https://arxiv.org/abs/2409.19492"
    read: "secondary"
  - text: "Ryser, A., Allwein, F., & Schlippe, T. (2025). Calibrated trust in dealing with LLM hallucinations: a qualitative study. arXiv:2512.09088 (preprint)."
    url: "https://arxiv.org/abs/2512.09088"
    read: "abstract"
  - text: "Wineburg, S., & McGrew, S. (2019). Lateral reading and the nature of expertise: reading less and learning more when evaluating digital information. *Teachers College Record*, 121(11), 1–40. doi:10.1177/016146811912101102"
    url: "https://doi.org/10.1177/016146811912101102"
    read: "abstract"
  - text: "Kestin, G., Miller, K., Klales, A., Milbourne, T., & Ponti, G. (2025). AI tutoring outperforms in-class active learning: an RCT introducing a novel research-based design in an authentic educational setting. *Scientific Reports*, 15, 17458. doi:10.1038/s41598-025-97652-6"
    url: "https://doi.org/10.1038/s41598-025-97652-6"
    read: "secondary"
  - text: "McLuhan, M. (1966). Introduction to the second edition. *Understanding Media: The Extensions of Man*. New York: Signet. Critical edition, ed. W. T. Gordon, Gingko Press, 2003, p. 10."
    read: "secondary"
  - text: "Postman, N. (1979). *Teaching as a Conserving Activity*. New York: Delacorte."
    read: "secondary"
  - text: "Ausubel, D. P. (1968). *Educational Psychology: A Cognitive View*. New York: Holt, Rinehart and Winston."
    read: "secondary"
---

## Definition

**The verification floor** is the level of checking a learner needs before open probing of a source teaches them anything: the point at which they can tell when what comes back is wrong. A source here is anything that answers on demand, a language model above all, and the web.

Three things set where a learner stands against the floor: **what they already know** in the domain, **their skill at checking sources**, and **how reliable the source is** in that domain. A learner above the floor can probe freely. A learner below it needs structure: a sequence, worked examples, hints instead of answers, and a primary source to check against. The rule this gives, in the research report's words: <q doc="teaching-when-information-is-everywhere" section="Details: Evaluating the Handle">structure falls as checkable knowledge rises</q>.

## Prior work

Most of this has a name already. Ausubel put the learner's side in one line in 1968: what the learner already knows is the most important single factor in learning [16]. The **expertise reversal effect** is its measured form: help that teaches novices gets in the way of experts [3, 4, 5]. The **guidance debate** settled that unassisted discovery is weak and guided discovery strong [1], and **productive failure** showed that exploring first works when instruction follows [2]. **Lateral reading** is the checking skill fact checkers use [12]. Stadler and colleagues have shown that prior knowledge decides whether a language model helps or hurts reasoning, and call the shift of work from learner to tool **redistributed epistemic labour** [6].

McLuhan supplied the environment's side. In 1966 he wrote that "We are entering the new age of education that is programmed for discovery rather than instruction," because the information outside the school had come to exceed the information inside it [14]. His variable was the environment, never the learner. Postman drew the opposite conclusion from the same premise in 1979: a school surrounded by information should supply what the environment lacks, sequence and sustained attention [15].

What this theory adds is the join and one condition. It joins McLuhan's variable to the learner's, and says that once a model gives everyone the same reach, the environment stops deciding who learns. And it names the condition that separates the two sides of the expertise reversal when the source is a model: whether the learner can **check** what comes back, which depends on the source's reliability and on a checking skill as well as on knowledge. The research report behind this theory found no source that joins the environment's information level with the learner's.

## Mechanism

Learning from a source takes work: choosing what to look at, connecting it to what is known, and noticing what does not fit. Unassisted discovery leaves all of that to the learner, and it teaches less than explicit instruction (d = -0.38 across 580 comparisons); discovery with feedback, worked examples, scaffolding or elicited explanation teaches more than either (d = 0.30) [1]. Exploring first and being taught second also beats the reverse (g = 0.36) [2].

How much help is right depends on the learner. Help that stands in for missing knowledge teaches a novice; the same help, given to someone who already has the knowledge, adds load and nothing else [3, 4]. Across 60 experiments, low-prior-knowledge learners learned better with high assistance (d = 0.505) and high-prior-knowledge learners with low assistance (d = -0.428), and the first effect was the larger [5].

A language model changes what the source does. It selects, organises and connects on the learner's behalf. For a learner who knows the domain, that frees attention for judging and extending, and medical students wrote stronger justifications with a model than with search; social-science students, on the same task, wrote stronger ones with search [6]. In Python learning, model access widened the gap between students with low and high prior knowledge [8]. Both groups in the reasoning study reported less effort with the model [6], and in the earlier study less effort came with weaker justifications [7]. With answers on tap, high-school students did better in practice and 17% worse once the model was taken away; a tutor that gave hints instead of answers largely avoided the loss [9].

The model's errors are the second half. Medical experts caught hallucinations in health answers better than laypeople [10], and users' domain knowledge shaped how they caught them [11]. A learner below the floor cannot see where the source is wrong, so its errors become their knowledge. Checking is not only knowledge: fact checkers who read laterally judged websites better than historians who knew more history [12].

Structure moves the floor's demand down. A tutor built on sequenced, step-by-step pedagogy beat in-class active learning for students on both sides of a prior-knowledge split [13]. The structure was the active ingredient, and a model delivered it.

## Evidence

That discovery needs structure is measured in two meta-analyses [1, 2]. The expertise reversal effect is measured across many studies and one meta-analysis [3, 4, 5]. That prior knowledge decides whether a model helps rests on two preprints [6, 8], and that lower effort with a model is no sign of learning on two studies from one team [6, 7]. The harm of answer-giving access and its removal by a hint-giving tutor rest on one field experiment [9]. That domain knowledge improves error detection rests on a preprint and a qualitative study [10, 11]; that a checking skill can substitute for it, on one expert-novice study [12]. That structure delivered by a model helps learners at all levels rests on one trial [13].

That open probing teaches only above the floor, that the environment's information level has stopped separating learners, and that structure can be set by the check are proposed and untested.

## Measures

1. **Prior knowledge.** A short test in the domain before the session: a concept inventory where one exists, or asking for the first step of a problem.
2. **Checking skill.** Whether the learner reads laterally: leaves the source to see what others say about it.
3. **The source's reliability in the domain.** Known weak areas for a model: recent events, niche literatures, figures and citations.
4. **Error detection.** Plant a known error in what the source returns and see whether the learner catches it.
5. **Learning without the source.** A test taken with the source removed, which is where answer-giving access showed its cost [9].

## Protocol

Before a learning session with a model or the web:

1. **Ask: can I check what comes back?** Say how: from what you know, from a primary source beside you, or by reading laterally.
2. **If yes, probe.** Open questions, follow-ups, contrasts, with a check now and then to confirm the level.
3. **If partly, generate first and compare.** Write your own answer or step, then ask for the standard account and compare the two.
4. **If no, set the structure first.** A sequence of short readings, worked examples, a model told to give hints instead of answers, and one primary source to check claims against.
5. **Treat ease as a warning.** If a session felt effortless and you are new to the field, test yourself without the source before you rely on what you learned.

## A four-question check

1. Do I know enough here to spot a wrong answer?
2. If not, do I have a source or a method to check it against?
3. Is this a domain where the source is often wrong?
4. Could I explain it without the source open?

## Worked examples

**Two students, one model.** In the sunscreen study, medical and social-science students asked the same question of the same model [6]. Both found it easier than searching. The medical students, who could judge the answers against what they knew, reasoned better with the model; the social-science students reasoned better with a slower search that made them choose and connect for themselves. On this theory, the two groups stood on opposite sides of the floor.

**Answers against hints.** In the mathematics experiment, the same model was offered two ways [9]. Given freely, it raised practice grades and lowered grades once it was gone. Told to give hints, it raised practice more and largely avoided the loss. The model was the same; the structure moved the students' work back to them.

**A reader on this site.** This example is an illustration. A reader new to economics asks a model to explain a federal budget's figures. The model's arithmetic and terms will sound right whether or not they are. Below the floor, the useful move is to keep the primary table beside the conversation and check each figure the model gives against it, which is the third measure put to work.

## Scope

The theory applies to learning from a source that answers on demand, a language model above all, and to the choice between open probing and structured study. It is strongest where the source is often wrong in ways that look right, and where the learner will later have to act without it. It says little about fluent experts using a model to save time on work they could check line by line, or about skills learned by practice rather than by asking. Almost all of the studies run for one session to six weeks [6, 8, 9, 13]; none measures retention over a year.

## Counter-evidence

The strongest challenge is the physics tutor: structure delivered by a model helped students below and above the prior-knowledge split alike, with no reversal [13]. That fits the theory's remedy, structure, but shows that a well-built session can carry a learner below the floor without first raising their knowledge. Productive failure shows that novices can explore first and still learn more, provided instruction follows [2], so "below the floor, do not probe" is too strong; "below the floor, do not probe without the instruction to follow" is closer. An earlier version of the Python study reported that students with less prior knowledge gained more from model access [8], so the direction of that result is not settled across versions. Historians with deep knowledge were fooled by websites [12], so domain knowledge alone does not place a learner above the floor. And no study has located the floor for any domain: the evidence supports a continuous interaction, not a cut point.
