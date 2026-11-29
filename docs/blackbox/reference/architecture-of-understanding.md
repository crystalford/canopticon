# CANOPTICON: A Research-Backed Architecture of Understanding

**Answer first:** Build CANOPTICON as a graph of small, versioned claim objects. Each claim carries its own evidence and its own retrieval prompts. Every essay, brief, video and news analysis is then one rendering of that graph, opening with the same skeleton block. The strongest learning evidence available says understanding comes from what a reader reconstructs, so every rendering should end by asking the reader (and you) to rebuild the skeleton.

## TL;DR

- **What the science supports most strongly:** understanding forms when a learner organizes new material into a structure and then generates or retrieves it. The big effects come from that generative and retrieval work. Self-explanation prompts average g = 0.55 across 69 effect sizes. Practice testing averages g = 0.61 across 272 effect sizes. Showing structure first helps too, but less: advance organizers average about 0.21. So the "skeleton first" instinct is correct, and it only pays off fully when the reader later has to rebuild that skeleton.
- **What should be atomic:** the *claim*, meaning one assertion plus its warrant, evidence, strength rating and version. Research reports, briefs, essays, theories, methods, news analyses and media assets become containers or renderings of claims. Lexicon terms become a separate "pre-training" layer, which Mayer measured at a median d = 0.78.
- **How educational media differs from social-media scripting:** an educational script is engineered so a viewer can reconstruct a causal or argumentative structure afterward. An engagement script is engineered for retention-to-the-next-second. The evidence warns specifically about irrelevant "seductive details" (g ≈ −0.33), fluent delivery that inflates confidence without improving recall, fragmented short clips (d = −0.79 on memory in one 2026 fMRI study), and unguarded AI answers. In a 2025 RCT, unguarded GPT-4 lifted practice scores 48% but cut later exam scores 17%.

## Key Findings

| Finding | Best estimate | Evidence strength | Design consequence |
|---|---|---|---|
| Self-explanation prompts improve learning | g = 0.55 (Bisra et al., 2018; 69 effects, 5,917 participants); g = 0.35 vs. receiving instructional explanations\[1\] | Strong (meta-analysis) | Every piece ends with "explain why" prompts |
| Practice testing beats restudy | g = 0.61 overall; g = 0.51 vs. restudy and 0.93 vs. filler or no activity (Adesope et al., 2017); g = 0.50 (Rowland, 2014) | Strong, replicated in classrooms | Retrieval cards attached to claims |
| Spacing retrieval episodes | g ≈ 0.71 (Latimier, Peyre & Ramus, 2021)\[2\] | Strong | Scheduled review (FSRS-style) |
| Advance organizers | ES ≈ 0.21 learning, 0.26 retention (Luiten et al., 1980; 135 studies)\[3\] | Old, heterogeneous, small | Skeleton block is useful but not sufficient |
| Pre-training of key terms | median d = 0.78, 10 of 10 tests (Mayer, 2021) | Moderate (one lab dominates) | Lexicon as a pre-training layer |
| Removing irrelevant interesting material | g = 0.33 benefit (Sundararajan & Adesope, 2020); Cheng et al. (2026; 177 effects, 50 studies) estimate g = −0.16 for including them | Strong direction, size debated | "Necessary vs unnecessary" audit on every script |
| Expertise reversal | novices gain from high assistance d = 0.505; experts gain from low assistance d = 0.428 (Tetzlaff et al., 2025)\[4\] | Strong (meta-analysis) | Layered depth; let experts collapse scaffolds |
| Fluent delivery inflates felt learning | d = 1.03 on predicted recall, no difference in actual recall (Carpenter et al., 2013)\[5\] | Replicated with caveats | Never use viewer confidence as a quality metric |
| Unguarded LLM help harms later independent performance | −17% exam grades for GPT Base; guarded tutor mitigated (Bastani et al., 2025)\[6\] | Strong (preregistered field RCT) | AI must withhold answers until the user tries |
| Well-designed AI tutor beats active-learning class | effect 0.63 SD (regression), 0.73–1.3 SD (quantile) (Kestin et al., 2025)\[7\] | One RCT, short-term | AI tutoring with pedagogical scaffolds is worth building |

## Details

### 1. The science of understanding: mechanisms and evidence

**Working memory is the bottleneck; schemas are how experts get around it.** Miller (1956, *Psychological Review*) put short-term span at about seven items; Cowan (2001, *Behavioral and Brain Sciences*) revised this to about four chunks. Experts hold more because each chunk is bigger: Chase and Simon (1973) and Gobet and Simon's template theory showed chess masters encode positions as meaningful configurations, an advantage that vanishes on random boards. Sweller's cognitive load theory (1988, *Cognitive Science*) builds on this. *Intrinsic* load comes from element interactivity, meaning how many elements must be processed together. *Extraneous* load is imposed by poor design. "Germane" load has since been folded into intrinsic load in Sweller's later formulations because it proved hard to measure separately. Mechanism: when total demand exceeds working memory, encoding fails.

**Expert–novice differences are differences of organization.** Chi, Feltovich and Glaser (1981, *Cognitive Science*) found novices sorted physics problems by surface features (inclined planes), while experts sorted by deep principle (conservation of energy). For CANOPTICON, this means translating a field's language comes down to translating its *principles of organization*. Swapping vocabulary is the smaller part of the job.

**The expertise reversal effect** (Kalyuga, 2007, *Educational Psychology Review* 19:509–539) says scaffolds that help novices become redundant load for experts.\[8\] A 2025 meta-analysis (Tetzlaff, Simonsmeier, Peters & Brod, *Learning and Instruction* 98:102142; 176 effects, 60 studies, N = 5,924) found low-prior-knowledge learners benefited from high-assistance instruction (d = 0.505). High-prior-knowledge learners benefited from low assistance (d = −0.428). The effect is asymmetric: helping novices matters more than removing help from experts.\[9\] A layered site should therefore default to scaffolded views and let experts collapse them.

**Mental models** (Johnson-Laird, 1983) are runnable internal simulations of how a system works. That gives a usable test: a reader understands a piece when they can predict what it implies in a case it did not discuss.

**Generative learning.** Fiorella and Mayer (2016, *Educational Psychology Review*) group eight strategies under a select–organize–integrate model: summarizing, mapping, drawing, imagining, self-testing, self-explaining, teaching and enacting. Chi's ICAP framework (Chi & Wylie, 2014, *Educational Psychologist*) orders engagement as Interactive > Constructive > Active > Passive. Reading is passive or active. Writing an explanation is constructive. Debating it is interactive.

**Self-explanation** (Chi et al., 1989, *Cognitive Science*): good students explained worked-example steps to themselves and learned more. Prompting for it yields g = 0.55 (Bisra, Liu, Nesbit, Salimi & Winne, 2018, *Educational Psychology Review* 30:703–725).\[10\] Mechanism: generating inferences exposes gaps and repairs the mental model. Interrogative prompts ("why does…?") outperformed imperative ones (g = 0.56 vs 0.40 in moderator analysis).\[11\]

**Retrieval practice and the testing effect** (Roediger & Karpicke, 2006, *Psychological Science*). Adesope, Trevisan and Sundararajan (2017, *Review of Educational Research* 87:659–701) pooled 272 effects from 118 articles (15,427 participants) and found g = 0.61.\[12\] Karpicke and Blunt (2011, *Science*) found retrieval practice outperformed concept mapping, even on concept-map tests. Mechanism: reconstruction adds retrieval routes and reveals what was never encoded.

**Spacing and desirable difficulties.** Spacing retrieval episodes yields g ≈ 0.71 (Latimier, Peyre & Ramus, 2021, *Educational Psychology Review*).\[2\] Bjork's "desirable difficulties" (1994) holds that conditions which slow apparent progress (spacing, interleaving, generation, testing) often improve long-term retention. The catch: they feel worse. Deslauriers et al. (2019, *PNAS* 116:19251–19257) found students in active-learning physics classes learned more but *felt* they learned less, and that feeling of learning was anticorrelated with actual learning.\[13\]\[14\]

**Elaborative interrogation and summarizing.** Dunlosky et al. (2013, *Psychological Science in the Public Interest*) rated elaborative interrogation "moderate utility", practice testing and distributed practice "high", and highlighting, re-reading and summarization "low". Summarizing helps only learners trained to summarize well.

**Illusion of explanatory depth** (Rozenblit & Keil, 2002, *Cognitive Science*). People rate their understanding of zippers or flush toilets highly until asked to write a step-by-step causal explanation, and then their ratings drop. This is the cleanest argument for making users produce explanations: producing one is both the diagnostic and the cure.

**Learning by teaching, worked examples, analogy.** Expecting to teach improves organization of recall (Nestojko et al., 2014, *Memory & Cognition*); teachable agents such as Betty's Brain operationalize this, with positive but heterogeneous evidence. For novices, studying worked examples beats unguided problem solving, and fading steps hands the work back; the effect reverses with expertise. Gentner's structure-mapping theory (1983, *Cognitive Science*) shows analogies transfer *relations*, not attributes, and comparing two cases side by side helps learners extract the shared schema.

**Conceptual change and threshold concepts.** Posner, Strike, Hewson and Gertzog (1982, *Science Education*) set the conditions for replacing a misconception: dissatisfaction with the old conception, plus a new one that is intelligible, plausible and fruitful. Chi argues the hardest cases are category errors, such as treating heat as a "substance" when it is an emergent process. Threshold concepts (Meyer & Land, 2003) are transformative, integrative, "troublesome" ideas; the framing is widely used but weakly tested, so treat it as a design heuristic.

### 2. "Know what it is before you read it": advance organizers and structure-first

- **Advance organizers** (Ausubel, 1960). Luiten, Ames and Ackerson (1980, *American Educational Research Journal* 17:211–218) found a small facilitative effect across 135 studies: about 0.21 on learning and 0.26 on retention. Effects grew with delay, and high-ability learners gained more, against the common assumption that they help weak learners most.\[15\]\[16\]\[17\] Mechanism: the organizer supplies an "anchoring" schema so new details have somewhere to attach.
- **Text-structure instruction.** Bogaerds-Hazenberg, Evers-Vermeul and van den Bergh (2021, *Reading Research Quarterly* 56:435–462) pooled 44 studies in grades 4–6.\[18\] Teaching students to recognize text structure (cause–effect, problem–solution, compare–contrast) improved immediate comprehension and summarization, but the effect faded at delayed posttests.\[19\] Interventions with individual practice kept more of the effect.\[18\]
- **Signaling** (Mayer, 2021): verbal cues (headings, "the second cause is…") median d ≈ 0.69; visual cues median ≈ 0.71.\[20\]
- **Pre-training** (Mayer, 2021): teaching the names and characteristics of key components first, median d = 0.78 across 10 of 10 tests.\[20\]\[21\]
- **Structured abstracts, BLUF, Minto, inverted pyramid.** Structured abstracts in medicine (Haynes et al., 1990, *Annals of Internal Medicine*) are easier to search and judged more informative. BLUF, the Minto Pyramid Principle (Minto, 1987) and the inverted pyramid are practitioner conventions with little controlled evidence on comprehension. Treat them as plausible applications of advance-organizer and signaling evidence.

**What a skeleton must contain to work as a scaffold.** Read together, these results say a scaffold works when it (1) names the type of piece and its question, (2) states the thesis, (3) names the few load-bearing claims in order, with their relations (cause, contrast, sequence), (4) introduces the key terms first (pre-training), and (5) is later *retrieved* by the reader. Organizers alone give small effects. Organizers followed by reconstruction combine a small effect with a medium-to-large one. Experts can skip the skeleton (expertise reversal). Novices need it more but also need terms defined.

### 3. Argument structure: what carries the weight

- **Toulmin (1958)**: claim, data (grounds), warrant (why the data support the claim), backing, qualifier and rebuttal. The warrant is the part most often left implicit, and it is where most arguments fail.
- **Argument mapping.** Alvarez-Ortiz (2007, University of Melbourne MA thesis, 52 studies) found critical-thinking courses using some argument mapping gained 0.68 SD. Courses with lots of mapping practice gained 0.78 SD, against about 0.12 for a semester of college generally. van Gelder (2015) puts it near 0.7.\[22\]\[23\]\[24\] Caveat: much of this is grey literature by tool developers. In an 8-week trial with 81 psychology undergraduates, Dwyer, Hogan and Stewart (2011) found argument mapping beat a control group on evaluation and inductive reasoning but did not beat hierarchical outlining, which itself beat control on analysis. The value seems to lie in making structure explicit and doing the work, more than in the box-and-arrow format.
- **Rhetorical Structure Theory** (Mann & Thompson, 1988, *Text* 8:243–281) labels each text span as a *nucleus* or *satellite* in relations such as evidence, elaboration, concession and background. Nuclearity is the closest formal analogue to the "load-bearing strip-down" method: delete satellites and the text keeps its core.
- **Kintsch and van Dijk's macrostructure** (1978, *Psychological Review*) describes how readers reduce a text to macropropositions by deletion, generalization and construction. This is the cognitive account of what a good summary does.
- **Walton's argumentation schemes** (Walton, Reed & Macagno, 2008) catalogue about 60 recurring patterns (argument from expert opinion, from analogy, from cause to effect). Each comes with *critical questions* that test it. These map well onto a news-analysis checklist.
- **Argument mining** (Lawrence & Reed, 2019, *Computational Linguistics*; Stab & Gurevych, 2017) extracts claims and premises from text. Accuracy on relation identification has historically been modest. No benchmark I found establishes LLM reliability at identifying *warrants* or load-bearing status in long essays. That is an open gap.

**Recommended representation:** a Toulmin-flavoured argument graph. It has one thesis node, 3–7 load-bearing claims, explicit warrants, evidence nodes with strength ratings, and rebuttal/qualifier nodes, with RST nucleus/satellite tags at paragraph level. For AI extraction, use a two-pass procedure. Pass one: the model proposes the graph. Pass two: an ablation test deletes each claim and asks whether the thesis still follows. You confirm or edit, and the confirmed graph is versioned.

**How much of a text is load-bearing?** No good empirical estimate exists for nonfiction books or essays. This is a real gap, and Thread 2 below proposes measuring it.

### 4. Translating expert language

- **Curse of knowledge.** Hinds (1999, *Journal of Experimental Psychology: Applied*) found experts underestimated how long novices take, and simple debiasing did not fix it. Translation needs testing with actual novices.
- **Jargon.** In an experiment with N = 650, jargon impaired processing fluency, which increased motivated resistance and risk perception and reduced support for the technology (Bullock, Colón Amill, Shulman & Dixon, 2019, *Public Understanding of Science* 28:845–853).\[25\] A follow-up found jargon reduced engagement and identification with science *even when definitions were supplied* (Shulman, Dixon, Bullock & Colón Amill, 2020, *Journal of Language and Social Psychology* 39:579–597).\[26\]\[27\] This directly affects the Lexicon. Coined terms carry a fluency cost unless pre-trained before they are used.
- **Readability formulas** count word and sentence length and miss coherence and prior-knowledge demands, so they are a weak proxy for comprehension. Supplying facts rarely shifts contested beliefs on its own (the critique of the deficit model); trust, identity and framing moderate uptake.
- **Explanatory exemplars** (practitioner evidence, mostly unstudied). Distill.pub, 3Blue1Brown, Nicky Case's explorables and Bret Victor's "Explorable Explanations" (2011) hold one causal structure constant, let the reader manipulate it, build from concrete cases to abstraction, and cut decoration. Controlled evaluations of these outlets are scarce.

**Translation layer design (recommended):** a field "phrasebook" with three entries per field. (a) Organizing principles, meaning how experts in this field sort problems (per Chi et al., 1981). (b) Evidence hierarchy, meaning what counts as proof here (RCT vs. precedent vs. formal proof vs. textual argument). (c) Term cards with layered definitions: one-line plain, mechanism-level and expert, each linked to where the term is used. Show the plain layer by default and let readers expand it (progressive disclosure, supported by expertise reversal).

### 5. Multimedia and educational media in every form

**Mayer's principles** (Mayer, 2021, *Multimedia Learning*, 3rd ed.; medians from his own tests):

| Principle | What it means | Median d (tests positive) |
|---|---|---|
| Coherence | Delete extraneous material | 0.86 (18 of 19)\[20\] |
| Signaling | Highlight organization | ≈0.69 verbal / 0.71 visual |
| Segmenting | Learner-paced segments | 0.67 (7 of 7)\[20\]\[28\] |
| Pre-training | Teach key terms/components first | 0.78 (10 of 10) |
| Spatial contiguity | Words next to the picture parts they describe | ≈1.10 (earlier handbook)\[29\] |
| Modality | Spoken narration with graphics, rather than on-screen text | ≈0.97–1.00 (earlier handbook)\[30\] |

Noetel et al. (2022, *Review of Educational Research* 92:413–454), a meta-meta-analysis of 29 reviews covering 1,189 studies and 78,177 participants, confirmed 11 design principles with significant positive effects on learning, with the largest benefits for captioning second-language videos, temporal/spatial contiguity and signaling. Treat these as upper bounds.

**Dual coding** (Paivio, 1971/1986): verbal and imagery systems are separate, and linking them gives two retrieval routes. **Multiple external representations** (Ainsworth, 2006, *Learning and Instruction*, the DeFT framework): different representations help when they complement each other, constrain each other's interpretation, or build abstraction. They hurt when learners cannot translate between them. Readers need explicit cross-representation links ("this bar is that sentence").

**Concept maps**: Nesbit and Adesope (2006, *Review of Educational Research* 76:413–448; 55 studies, 5,818 participants) found benefits across settings. Schroeder et al. (2018, *Educational Psychology Review*) found g = 0.58 across 142 effects. Constructing maps generally beats studying them, but Nesbit and Adesope note that other constructive activities (outlines, lists) produce similar effects.\[31\]\[32\]\[33\] Constructive work is the active ingredient.

**Educational video.** Guo, Kim and Rubin (2014, ACM Learning@Scale; 6.9 million sessions, about 128,000 learners) found median engagement time capped at about 6 minutes regardless of video length.\[34\]\[35\] Planned-for-video lectures and informal tablet-drawing styles engaged better than studio lecture capture.\[36\] This measures engagement and says nothing about learning.

**The fluency trap.** Carpenter, Wilford, Kornell and Mullaney (2013, *Psychonomic Bulletin & Review* 20:1350–1356) had one instructor deliver an identical 65-second script either fluently or haltingly. The fluent version raised predicted recall (d = 1.03) and self-rated learning, but actual recall did not differ.\[5\] Toftness et al. (2018, *Metacognition and Learning* 13:1–14) replicated the pattern with a 31-minute lecture.\[37\] Nuance: Wilford et al. (2020, *Applied Cognitive Psychology*) found fluency sometimes did improve learning, and auditory disfluency that disrupts the message (rushed speech, fillers) can reduce learning.\[38\]\[39\] So polish is fine, but it must not be confused with understanding.

**Short-form video.** The direct evidence on learning outcomes is thin and recent:
- Chiossi et al. (2023, CHI; N = 60): a TikTok-style feed degraded prospective memory (remembering to carry out a planned action) after interruption. Twitter and YouTube did not.\[40\]\[41\]
- Barton and Smyth (2025, *Memory* 33:788–801) attributed the decline to rapid context switching.\[42\]\[43\]
- Wei, Liu, Wang, Li and Dong (2026, *npj Science of Learning* 11:15; fMRI, N = 57): a 10-minute video split into about seven clips produced lower memory accuracy than the same content shown continuously (d = −0.79).\[44\]\[45\]
- Wei et al. (2026, *Communications Psychology* 4:120) reported lower immediate memory accuracy and lower inter-subject neural synchrony for fragmented clips of 30 s to 2.5 min.\[46\]
- Limits: both Wei studies come from one lab, use travelogue content and test fact memory only.\[45\]\[46\] No peer-reviewed RCT I found compares sub-90-second educational clips with text on transfer.
- Reconciling with segmenting: Mayer's segmenting principle segments *one* coherent lesson, under learner control, with the structure preserved. Feed fragmentation interleaves unrelated content and destroys the structure. Short pieces can work when each is one segment of a visible sequence.

**Seductive details.** Interesting but irrelevant material reduces learning: removing it yields g = 0.33 (Sundararajan & Adesope, 2020, *Educational Psychology Review* 32:707–734; 68 effects, 7,521 participants).\[47\]\[48\] The effect is larger when the detail stays on screen (g = 0.43) than when it is transient.\[48\] Cheng, Wu, Wang and Wang (2026, *Educational Psychology Review* 38:28; 177 effects from 50 studies) estimate a smaller g = −0.16 (comprehension −0.19, recall −0.17, transfer −0.12). The direction is consistent.

**What separates educational from engagement content.** Plainly stated:

| Dimension | Educational script | Engagement (social-media) script |
|---|---|---|
| Opening | States the question and what the viewer will be able to explain | Hook built on curiosity gap or provocation |
| Unit of structure | The causal or argumentative chain; each beat is a link | Retention beats every 2–5 seconds; each beat resets attention |
| Material | Only what the chain needs (coherence) | Whatever keeps watching: jokes, b-roll, trending audio (seductive details) |
| Terms | Introduced before use (pre-training) | Avoided or dropped in for flavour |
| Ending | Recaps the skeleton, then asks the viewer to reconstruct or predict | Cliffhanger, call to follow, loop |
| Success metric | Can the viewer explain or predict afterwards | Watch-time, completion, shares |
| Viewer's role | Generator | Consumer |

When you ask an AI for "a script", it defaults to the right-hand column because that is the dominant genre in its training data. The fix is to specify the left-hand column as hard constraints (see §d below).

### 6. Knowledge organization and precedents

**Tools-for-thought lineage.** Bush's memex (1945, "As We May Think", *The Atlantic*) proposed associative trails. Engelbart (1962, *Augmenting Human Intellect*) framed computers as amplifiers of collective problem-solving. Nelson's Xanadu proposed transclusion: a passage exists once and appears by live reference in many places. Luhmann's Zettelkasten and Matuschak's "evergreen notes" use atomic, densely linked notes revised over time. Matuschak and Nielsen's *Quantum Country* (2019) embedded spaced-repetition prompts inside an essay and report months-long retention with modest review time (self-reported platform data, not an RCT).

**Standards to use.** schema.org `Claim`, `ClaimReview`, `DefinedTerm` (Lexicon) and `HowTo` (Methods); SKOS for concept hierarchies; Wikidata QIDs for entities. Faceted classification (Ranganathan's PMEST) lets one object be found by several facets (field, mechanism, kind, status). Rosenfeld, Morville and Arango (*Information Architecture*, 4th ed., 2015) and Abby Covert (*How to Make Sense of Any Mess*, 2014) supply the practical discipline.

**Precedents and what each does well:**

| Precedent | Content unit | Why it works |
|---|---|---|
| Wikipedia | Article + talk page + revision history | Atomic topics, visible versioning |
| Stanford Encyclopedia of Philosophy | Expert entry, revised, archived versions | Authority + citable dated versions |
| Our World in Data | Topic page → charts → data + definitions | Every claim traceable to data |
| Distill | Interactive article with reviewer reports | Explanation treated as research |
| Examine.com | Supplement page + outcome-by-evidence-grade table | Claim-level evidence grading |
| Cochrane | Systematic review + plain summary + GRADE certainty | Certainty stated per outcome |
| Elicit / Consensus / Semantic Scholar | Paper → extracted findings | Claim extraction at scale |
| Kialo | Thesis → pro/con tree | Argument structure is the interface |
| Metaculus | Question → forecast → resolution | Calibrated, scored uncertainty |
| Full Fact / PolitiFact / Snopes | Claim → verdict → sources (ClaimReview) | Claim as the atomic unit |
| Ground News | Story cluster → coverage by outlet leaning | Shows framing differences |

The common pattern across the strongest precedents: **the claim, or a claim-like finding, is the atomic unit; evidence strength is stated per claim; versions are visible.**

### 7. News analysis and getting to the truth

- **Lateral reading.** Professional fact-checkers leave a site to check what others say about it before reading it closely (Wineburg & McGrew, 2019, *Teachers College Record*). In a district-wide field study, six 50-minute lessons improved students' credibility judgments (treatment n = 271 vs. 228; Wineburg et al., 2022, *Journal of Educational Psychology* 114:893–909).\[49\] Caulfield's SIFT (Stop, Investigate the source, Find better coverage, Trace claims) packages this.
- **Prebunking / inoculation.** Five short animated videos, each exposing one manipulation technique (emotional language, false dichotomy, scapegoating, incoherence, ad hominem), improved recognition of those techniques.\[50\] The work ran across six preregistered RCTs (n = 6,464) and a YouTube field study, with tests about 18 hours after viewing (Roozenbeek, van der Linden, Goldberg, Rathje & Lewandowsky, 2022, *Science Advances* 8:eabo6254).\[50\]\[51\]\[52\]\[53\]\[54\] Durability without boosters is a known weakness.
- **Fact-check corrections** reduce belief in false claims on average, but effects are partial and decay. The continued-influence effect means retracted information keeps shaping inferences unless an alternative causal explanation replaces it (Lewandowsky et al., 2012, *Psychological Science in the Public Interest*). Design implication: every correction should supply the replacement explanation.
- **Analysis of Competing Hypotheses** (Heuer, 1999, *Psychology of Intelligence Analysis*, CIA). In the only randomized test with working analysts I found (Dhami, Belton & Mandel, 2019, *Applied Cognitive Psychology* 33:1080–1090; N = 50), ACH-trained analysts did not identify more hypotheses or rank them better. They also applied their scoring rules *less* consistently.\[55\]\[56\] ACH is useful as a display of alternatives and diagnostic evidence, but it is weakly supported as a debiasing procedure.\[57\] A simpler Bayesian framing is sounder: prior plausibility, how much more likely the evidence is under one explanation than another, and what would change the estimate.
- **Framing** (Entman, 1993, *Journal of Communication* 43(4):51–58). A frame selects aspects of reality to promote a problem definition, causal interpretation, moral evaluation and treatment recommendation. These four functions make a usable analysis template. **Agenda-setting** (McCombs & Shaw, 1972, *Public Opinion Quarterly*): media influence what people think about, so coverage *selection* is part of the analysis.
- **Open-source investigation** (Bellingcat practice): geolocation, chronolocation and metadata checks, with the method published so readers can repeat it. This is practitioner standard, not an experimental literature.

### 8. Building an understanding system: AI, tutoring, spaced repetition

- **Bloom's 2-sigma** (Bloom, 1984, *Educational Researcher*): tutored students outperformed classroom students by about 2 SD. Nickow, Oreopoulos and Quan's review of 96 randomized tutoring experiments found a pooled effect of 0.37 SD (NBER Working Paper w27476, 2020; 0.288 SD in the 2024 *American Educational Research Journal* version), so treat 2-sigma as an aspiration.
- **Kestin et al.** (2025, *Scientific Reports* 15:17458): a Harvard physics AI tutor built on pedagogical best practice (scaffolded steps, no answer-dumping, managed cognitive load) produced median learning gains more than double those of an in-class active-learning session. The regression effect was 0.63 SD; ceiling-corrected estimates ranged 0.73–1.3 SD.\[7\]\[58\] This was a short crossover RCT with a ceiling effect on the post-test.
- **Bastani et al.** (2025, *PNAS* 122:e2422633122): in a preregistered field experiment with Turkish high-school students, GPT-4 access improved practice performance (+48% with base GPT, +127% with a tutor version). When access was removed, the base-GPT group scored 17% lower than controls. The tutor version, with teacher-designed guardrails and hints in place of answers, largely removed the harm.\[6\]\[59\]\[60\]
- **Melumad and Yun** (2025, *PNAS Nexus* 4:pgaf316): across seven experiments, people who learned a topic from LLM syntheses developed shallower knowledge than those using web links.\[61\]\[62\] They spent less effort, and their advice was shorter, less factual and more similar to others'. Independent evaluators (N = 1,501) rated it less helpful.\[63\] Mechanism proposed: the LLM does the synthesis the learner would otherwise do.\[64\]
- **Spaced repetition**: SuperMemo's SM-2 and the open-source FSRS (Free Spaced Repetition Scheduler, now default in Anki) model memory stability and retrievability to schedule reviews. The **Feynman technique** has no direct trials under that name, but its components (self-explanation, IOED, retrieval) are well supported.

**Design rule from this cluster:** the AI should do retrieval, scheduling, critique and question-asking. It should not do the user's synthesis. Gate AI explanations behind a user attempt.

### 9. Media theory lens

- **McLuhan** (*Understanding Media*, 1964): a medium reshapes the scale and pattern of human activity regardless of content. The tetrad (McLuhan & McLuhan, *Laws of Media*, 1988) asks what a medium enhances, obsolesces, retrieves and reverses into. Applied to the AI summary: it enhances access, obsolesces the reader's own synthesis, retrieves the oracle or authority, and reverses into shallow knowledge when pushed to the limit. Melumad and Yun (2025) is close to an empirical test of that reversal.
- **Walter Ong** (*Orality and Literacy*, 1982): oral cultures store knowledge in formulaic, rhythmic patterns because memory is the only storage. A 60-second spoken piece is "secondary orality" and should use oral memory devices (a repeated thesis, parallel structure, few named parts).
- **Neil Postman** (*Amusing Ourselves to Death*, 1985) argued television's form makes entertainment the default frame for all content; the seductive-details and fluency findings give that polemic measurable mechanisms. **Harold Innis** (*The Bias of Communication*, 1951) contrasted time-binding and space-binding media; a versioned claim graph is time-binding, feed posts are space-binding.
- **Bruner**: the *spiral curriculum* (*The Process of Education*, 1960) revisits the same core ideas at increasing levels of formality, on the hypothesis that any subject can be taught in "some intellectually honest form" at any stage. The *three modes of representation* (*Toward a Theory of Instruction*, 1966) are enactive (knowing through action), iconic (through images and diagrams) and symbolic (through language and formal notation). CANOPTICON's re-encoding loop is a spiral. Each rendering should be assigned a mode: Method = enactive, diagram/illustration = iconic, essay/formula = symbolic.
- **Papert's constructionism** (*Mindstorms*, 1980): people learn best when constructing a public, shareable artifact (originally Logo programs). This extends Piaget's constructivism from building knowledge in the head to building things in the world, and directly supports the user-produces-explanations goal. **Alan Kay** (Kay & Goldberg, 1977) framed the Dynabook as a medium for thinking in simulations.

## Established vs. contested vs. gaps

**Established** (multiple meta-analyses, classroom replication): retrieval practice; spacing; self-explanation prompts; worked examples for novices; expertise reversal; removing irrelevant material; feeling of learning ≠ learning; jargon lowers processing fluency; lateral reading is teachable; inoculation improves technique recognition short-term.

**Contested or limited:** effect sizes of Mayer's principles outside his lab; advance organizers (small, old studies); argument mapping (grey literature, outlining equivalent); ACH (weak or negative experimental support); threshold concepts (descriptive); the size of seductive-detail effects; durability of prebunking; AI tutoring (strong short-term RCTs, no long-term evidence); short-form video (few, single-lab studies, fact recall only); the comprehension value of BLUF, Minto and structured abstracts.

**Gaps nobody has filled** (CANOPTICON could contribute):
1. No measured "load-bearing ratio" for nonfiction: what share of a book or essay its thesis cannot lose.
2. No controlled test of *skeleton-first + reconstruct-after* against either alone, in adult self-directed reading.
3. No test of whether understanding survives transmedia re-encoding, for example by having viewers of the short video, readers of the essay and users of the diagram reconstruct the same claim graph.
4. No benchmark for LLM extraction of warrants and load-bearing claims from long-form argument.
5. No good evidence on coined-term glossaries (neologisms) as aids versus barriers.
6. No sub-90-second educational video RCT measuring transfer.

## Synthesis: building the system

### (a) The overall model: a Reconstruction Loop

Six stages, each grounded above:

1. **Source → Research.** Gather and grade evidence (Cochrane/Examine-style claim-level grading).
2. **Research → Claims.** Extract the argument graph: thesis, load-bearing claims, warrants, evidence, rebuttals (Toulmin + RST nuclearity). Confirm with an ablation test.
3. **Claims → Skeleton.** Generate the standard skeleton block: kind, question, thesis, 3–7 claims, terms to pre-train, formula, one diagram (advance organizer + pre-training + signaling).
4. **Skeleton → Renderings.** Produce brief, essay, diagram, short video, long video and interactive versions, each assigned a Bruner mode and each holding the claim graph invariant (Ainsworth's complementary representations).
5. **Renderings → Reconstruction.** Each rendering ends with prompts: explain why, predict a new case, rebuild the skeleton from memory (self-explanation, retrieval, IOED).
6. **Reconstruction → New version.** Readers' and your reconstructions expose gaps. Gaps generate new questions and a new version (spiral curriculum, versioning).

You already do stages 1–4 informally. Stages 5 and 6 are missing, and the research says they carry most of the learning effect.

### (b) Content model / object graph

**Atomic unit — options:**
- **Option A: Claim (recommended).** One assertion with its own evidence and status. It matches the strongest precedents (fact-checkers, Examine, Kialo, Elicit) and maps to schema.org `Claim`. It also makes the load-bearing strip-down computable.
- **Option B: Evergreen note.** One concept per note, Matuschak-style. Flexible, but harder to grade evidence on.
- **Option C: Piece.** The current state. Simple, but nothing is reusable or checkable below the article level.

**Core objects and fields (Option A):**

| Object | Key fields | Links |
|---|---|---|
| **Claim** | id; statement (one sentence); type (empirical / causal / definitional / normative / predictive); warrant; qualifier; evidence strength (established / supported / contested / speculative); confidence; version; retrieval prompts (2–3) | supported-by Evidence; attacked-by Claim; uses Term; part-of Argument |
| **Evidence** | citation; DOI/URL; study design; N; effect size; quote (short); verified flag | supports/undermines Claim |
| **Term** (Lexicon) | label; plain definition; mechanism definition; expert definition; coined-by (you / field); first-use; SKOS broader/narrower | used-in Claim, Piece |
| **Argument** | thesis Claim; ordered load-bearing Claims; rebuttals; formula; diagram | rendered-as Piece |
| **Piece** (Research, Brief, Essay, Theory, Investigation, News analysis) | kind; skeleton block; body; version; date; changelog; Bruner mode | renders Argument; cites Evidence |
| **Method** | procedure steps; inputs; outputs; prompt text; the theory and research it derives from; worked example | operationalizes Argument |
| **Media asset** (illustration, video, interactive) | form; duration; script; which Claims shown; reconstruction prompt | renders Argument |
| **Probe** | fragment; status (open / adopted); spawned Claims | may become Claim or Theory |
| **Question** | open question; spawned-from; status | answered-by Argument |

**The skeleton block** (top of every piece, same order everywhere):

1. **Kind:** what this is (research report / brief / essay / theory / method / news analysis / probe) and its version.
2. **Question:** the single question it answers.
3. **Thesis:** one sentence.
4. **Load-bearing claims:** 3–7, numbered, each with an evidence-strength tag.
5. **How they connect:** one line naming the relation (cause chain, contrast, sequence, problem–solution).
6. **Terms first:** 2–5 Lexicon terms with plain definitions.
7. **Formula:** the compressed structure, e.g. "A + B → C, unless D".
8. **Map:** one diagram of the argument graph.
9. **Strongest objection:** the best rebuttal and where it is answered.
10. **Rebuild it:** 2–3 prompts that the reader answers at the end, with the skeleton hidden.

### (c) Site structure and section consolidation

**Option 1 (recommended): three layers plus a workshop**
- **Evidence:** Research, Briefs, Investigations, News analyses. What is known and how we know it.
- **Ideas:** Theories, Essays, Claims index, Lexicon. What it means.
- **Practice:** Methods, Review (spaced-repetition queue), Rebuild (explanation exercises). What you can do with it.
- **Workshop:** Probes, drafts, open Questions. Where new threads start, marked as exploratory.
- Media (illustration, video, interactive) is attached to the object it renders, and also browsable as a "Watch/See" view. It gets no top-level section of its own, because a video without its claim graph loses the property you care about.

Rationale: these three layers follow the select–organize–integrate model and Bruner's modes. A reader can enter at any layer and the graph links them.

**Option 2:** topic hubs (one page per thread, e.g. "Lactoferrin") with all forms nested inside. Strong for newcomers. Weaker for cross-topic theories.

**Option 3:** keep the current sections and add a skeleton block and claim links. The lowest effort, but the sprawl stays.

### (d) Spec: one research report → educational media in each form

**Invariants (must stay constant across every form):** thesis; the load-bearing claims and their order; the relation between them; evidence-strength labels; the defined terms; the strongest objection; the reconstruction prompt.

**What varies:** length, mode (enactive / iconic / symbolic), how many supporting details, and pacing.

| Form | Length | Mode | What changes | Ends with |
|---|---|---|---|---|
| Brief | 300–600 words | Symbolic | Claims stated with one line of evidence each; no digressions | 3 retrieval questions |
| Essay | 2,000–6,000 words | Symbolic | Full warrants, evidence, rebuttals, worked examples; each section = one claim | "Explain the chain in your own words" |
| Formula / skeleton | 1 screen | Symbolic + iconic | Claims only, relations explicit | Blank-skeleton rebuild |
| Illustration / diagram | 1 image | Iconic | Claims as labelled nodes; words placed on the parts they describe (spatial contiguity); zero decorative elements | Caption question: "what happens if X is removed?" |
| Short video (60–90 s) | 1 claim, or the thesis + 3 claims | Iconic + spoken | Spoken narration over diagram (modality); first 5 s state the question; one segment of a numbered series | On-screen prompt to predict a case; link to the next segment |
| Long video (6–15 min, chaptered) | Full argument | Iconic + spoken | Chapters = claims (segmenting); terms introduced first (pre-training); recap at each chapter boundary | Pause-and-explain prompts; final rebuild |
| Interactive | Open-ended | Enactive | Reader manipulates assumptions and sees consequences (Victor-style); argument map the reader completes | Reader's own explanation saved and compared |

**Script prompt constraint (use with any AI):** "Write an educational script. Open with the question and what the viewer will be able to explain. Each beat must advance one link of this claim chain: [chain]. Include no material that does not serve a link. Introduce these terms before use: [terms]. Narrate over the diagram; do not duplicate narration as on-screen text. End by restating the chain in one sentence and asking the viewer to predict: [case]. Do not use hooks, cliffhangers, calls to follow or curiosity gaps."

### (e) News-analysis unit structure

1. **Skeleton block** (as above), with Kind = News analysis and a timestamp.
2. **The claims in the story:** decompose the story into individual checkable claims, each tagged with a Walton scheme (expert opinion, cause-to-effect, statistics).
3. **Source check:** lateral-reading results for each key source: who they are, and what others say about them.
4. **What is established / reported / unknown:** three explicit lists.
5. **Competing explanations:** 2–4 hypotheses. Mark which evidence actually distinguishes them, as an ACH-style display. Do not present it as a scoring machine.
6. **Frame analysis:** Entman's four functions for the dominant coverage, plus a comparison of how 2–3 outlets frame it (Ground News-style).
7. **Base rates and numbers:** denominators, trends and comparison classes.
8. **Replacement explanation:** if a claim is false, what actually explains the facts. This guards against the continued-influence effect.
9. **Technique tag:** name any manipulation technique present (prebunking vocabulary).
10. **What would change this assessment:** explicit update triggers.
11. **Confidence and update log:** versioned. Publish as schema.org `ClaimReview`.

### (f) Features that build understanding, ranked

| Rank | Feature | Evidence strength | Build effort (Cloudflare stack) |
|---|---|---|---|
| 1 | Retrieval prompts attached to every claim + spaced review queue (FSRS) | Strong | Low–medium (D1 tables + open-source FSRS scheduler + Workers cron) |
| 2 | "Rebuild it": user writes the skeleton/explanation before seeing it; AI compares against the claim graph and points out gaps without supplying answers | Strong (self-explanation, IOED, Bastani guardrails) | Medium (Workers AI or external LLM + rubric) |
| 3 | Skeleton block auto-generated, human-confirmed | Moderate (organizers, signaling, pre-training) | Low |
| 4 | Lexicon pre-training cards shown before pieces that use the terms | Moderate (pre-training d = 0.78; jargon effects) | Low |
| 5 | Layered depth toggle (plain / mechanism / expert) | Moderate (expertise reversal) | Medium |
| 6 | Guarded AI tutor: Socratic, hint-first, answer only after attempts | Strong short-term (Kestin; Bastani) | Medium–high |
| 7 | Load-bearing strip-down tool for any text (claim graph + ablation) | Plausible (RST, macrostructure); unvalidated | Medium |
| 8 | Reader-built argument/concept maps | Moderate (g = 0.58; constructive activity) | High (graph editor) |
| 9 | Explorable interactives for causal models | Plausible, few trials | High per piece |
| 10 | Versioned claim history with diffs and "what changed" notes | Indirect (SEP, Wikipedia precedent) | Low (Durable Objects or D1 versioning) |

**App/SaaS framing:** the sellable product is features 1, 2 and 7 applied to *any* document a user brings. Your own corpus serves as the showcase and test bed.

## Threads to pull

1. **Skeleton-then-rebuild beats either alone.** *Thesis:* showing a piece's argument skeleton first and requiring the reader to rebuild it afterward yields more durable understanding than either step by itself. *Supporting:* organizers produce small effects (≈0.21); retrieval produces larger ones (g ≈ 0.61); organizer effects grow with delay. *Opposing:* advance-organizer effects may be redundant for experts; retrieval may carry the whole effect. *Closest work:* Mayer's pre-training; Karpicke and Blunt (2011).
2. **Load-bearing ratio.** *Thesis:* most nonfiction can be reduced to a small fraction of its paragraphs without losing its thesis, and this ratio is a measurable property that differs by genre. *Supporting:* RST nuclearity; Kintsch–van Dijk macrorules. *Opposing:* satellites (examples, elaboration) may be the part that produces understanding for novices, as the worked-example literature suggests. *Closest work:* extractive summarization, argument mining.
3. **Invariant-preserving re-encoding.** *Thesis:* understanding survives a change of medium when the claim graph is held constant, and this can be tested by having audiences of different forms reconstruct the same graph. *Supporting:* Ainsworth's DeFT; Bruner's spiral. *Opposing:* fragmentation studies (Wei et al., 2026) suggest short forms lose structure. *Closest work:* multiple-representations research.
4. **Explanation-gated AI.** *Thesis:* an AI that withholds its synthesis until the user produces one preserves learning and keeps the productivity benefit. *Supporting:* Bastani's guarded tutor; Kestin's scaffolded tutor; Melumad and Yun's mechanism. *Opposing:* users may abandon high-friction tools; the evidence is all short-term. *Closest work:* Khanmigo; intelligent tutoring systems.
5. **Coined terms help only after pre-training.** *Thesis:* neologisms improve retrieval and transfer when introduced before use with a concrete example, and reduce engagement when introduced cold. *Supporting:* pre-training d = 0.78; jargon costs fluency even with definitions (Shulman et al., 2020). *Opposing:* no study tests coined, as opposed to established, terms. *Closest work:* Bullock/Shulman jargon studies.
6. **Compression as generative practice.** *Thesis:* repeatedly re-encoding one's own work into shorter forms (paper → synthesis → 60-second piece) is a generative learning strategy for the author. *Supporting:* Fiorella and Mayer's summarizing; the protégé effect. *Opposing:* Dunlosky et al. rate summarizing low utility for untrained learners. *Closest work:* Feynman technique; ICAP.

## Caveats

- Effect sizes for Mayer's principles come largely from his own lab, with short lessons and immediate tests. Expect smaller effects in practice.
- The argument-mapping figures rest partly on an unpublished MA thesis and developer-authored reviews.
- Short-form video evidence is thin. The two key 2026 studies come from one lab, use travelogue content and test fact memory only.\[45\]\[46\]
- The AI tutoring RCTs are short-term. Long-term effects of AI-assisted learning are unknown.
- Some classic citations (e.g., Miller 1956; Chi et al. 1981; Rozenblit & Keil 2002; Posner et al. 1982; the media theorists) are cited from the established literature; their specific details were not re-verified in this session.

## Breakdown

**Core idea:** Reconstruction.

**Formula:** Understanding = Structure shown + Structure rebuilt + Structure re-encoded, checked by retrieval over time.
(map + make + remake)

**Said aloud in about a minute:**
"Understanding is a structure you can rebuild. Research on learning keeps finding the same thing. People learn most when they have to produce: explain why something is true, recall it from memory, rebuild the argument, predict a new case. Showing them the structure first helps a little. Making them rebuild it helps a lot. Fluent videos and AI summaries make people feel they understand without building anything, and in some trials that feeling runs opposite to real learning. So CANOPTICON should break every piece into its claims, show the skeleton at the top, render it into any medium while keeping those claims fixed, and end every version by asking the reader to rebuild it. Each rebuild shows what is missing, and that becomes the next version."

**Necessary vs. unnecessary check:**
- *Necessary (carries the weight):* retrieval and self-explanation effects; expertise reversal; coherence/seductive details; fluency illusion; Bastani's guardrail result; claim as the atomic unit.
- *Supporting (useful, smaller):* advance organizers; signaling; pre-training; concept maps; argument mapping; lateral reading; inoculation.
- *Context (informs framing, not design decisions):* McLuhan, Ong, Postman, Innis; threshold concepts; BLUF/Minto conventions; the precedent survey.

## Sources

1. [Inducing self-explanation: A meta-analysis and experiment by Kiran Bisra](https://summit.sfu.ca/_flysystem/fedora/2025-07/etd21092.pdf)
2. [A Meta-Analytic Review of the Benefit of Spacing out Retrieval Practice Episodes on Retention](http://www.lscp.net/persons/ramus/docs/EPR20.pdf)
3. [How Advance Organizers Work](https://edukatesg.com/2026/09/12/how-advance-organizers-work-give-new-knowledge-somewhere-to-attach/)
4. [AI, problem solving, and the future of STEM education](https://mappingignorance.org/2026/10/14/ai-problem-solving-and-the-future-of-stem-education/)
5. <https://senate.illinois.edu/ep/ep130909article.pdf>
6. [RESEARCH ARTICLE ECONOMIC SCIENCES](https://www.pnas.org/doi/pdf/10.1073/pnas.2422633122)
7. [Page 1/14 AI Tutoring Outperforms Active Learning Gregory Kestin\*](https://assets-eu.researchsquare.com/files/rs-4243877/v1/5ebc554a-9a22-4dbf-a25c-8998783fd358.pdf?c=1750944764)
8. [Expertise Reversal Effect and Its Implications for Learner-Tailored Instruction](https://www.semanticscholar.org/paper/Expertise-Reversal-Effect-and-Its-Implications-for-Kalyuga/430ffaecc7de3c489cc0f0da440f1134d5a822ff)
9. [A cornerstone of adaptivity. A meta-analysis of the expertise reversal effect. - pedocs](https://www.pedocs.de/frontdoor.php?la=en&source_opus=34113&nr=1&anker=start&zeitschriftentitel=Learning+and+instruction&zeitschriftenjahr=2025&zeitschriftenband=98)
10. [Inducing Self-Explanation: a Meta-Analysis](https://www.semanticscholar.org/paper/Inducing-Self-Explanation:-a-Meta-Analysis-Bisra-Liu/de1816b72878cfa538613aa02662373a0706accc)
11. [Tum](https://www.clearinghouse.edu.tum.de/wp-content/uploads/2023/09/KR_25_ENG_Table.pdf)
12. [Active Recall Statistics: 45 Findings on the Testing Effect](https://studycardsai.com/blog/active-recall-statistics)
13. [Measuring actual learning versus feeling of learning in response to being actively engaged in the classroom - ADS](https://ui.adsabs.harvard.edu/abs/2019PNAS..11619251D/abstract)
14. [Measuring actual learning versus feeling of learning in response to being actively engaged in the classroom](https://e.math.cornell.edu/sites/activelearn/active-learning-resources/active_learning_Deslauriers_et_al.pdf)
15. [learning-wiki/claims/advance-organizers-improve-learning.md at main · Learning-Design-Alliance/learning-wiki · GitHub](https://github.com/Learning-Design-Alliance/learning-wiki/blob/main/claims/advance-organizers-improve-learning.md)
16. [The Efficacy of Advance Organizers in Upper Elementary School Curriculum](https://digitalcommons.unf.edu/cgi/viewcontent.cgi?article=1078&context=etd)
17. [ERIC - EJ233231 - A Meta-analysis of the Effects of Advance Organizers on Learning and Retention., American Educational Research Journal, 1980](https://eric.ed.gov/?id=EJ233231)
18. [ERIC - EJ1299814 - A Meta-Analysis on the Effects of Text Structure Instruction on Reading Comprehension in the Upper Elementary Grades, Reading Research Quarterly, 2021](https://eric.ed.gov/?id=EJ1299814)
19. [Teaching Text Structure Boosts Comprehension What did they find?](https://education.wm.edu/centers/literacy-lab/translating-research-into-practice/documents/comprehension/teaching-text-structure-boosts-comprehension.pdf)
20. [143 Research-Based Principles for Designing Multimedia Instruction Richard E.](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf)
21. [Mayer's principles of multimedia learning for video (2026)](https://scenema.ai/articles/mayers-principles-of-multimedia-learning)
22. [(PDF) An evaluation of argument mapping as a method of enhancing critical thinking performance in e-learning environments](https://www.researchgate.net/publication/257681352_An_evaluation_of_argument_mapping_as_a_method_of_enhancing_critical_thinking_performance_in_e-learning_environments)
23. [(PDF) The promotion of critical thinking skills through argument mapping](https://www.researchgate.net/publication/259286333_The_promotion_of_critical_thinking_skills_through_argument_mapping)
24. [Using Argument Mapping to Improve Critical Thinking Skills](https://www.reasoninglab.com/wp-content/uploads/2013/10/TvG-Using-argument-mapping-to-improve-critical-thinking-skills-2015.pdf)
25. [\[PDF\] Jargon as a barrier to effective science communication: Evidence from metacognition](https://www.semanticscholar.org/paper/Jargon-as-a-barrier-to-effective-science-Evidence-Bullock-Amill/5c07cfc7c46a4ad1cabe9176f508e2911b8aa2c8)
26. [The Effects of Jargon on Processing Fluency, Self-Perceptions, and Scientific Engagement](https://www.researchgate.net/publication/338897300_Shulman_et_al_2019)
27. [The Effects of Jargon on Processing Fluency, Self-Perceptions, and Scientific Engagement](https://www.semanticscholar.org/paper/The-Effects-of-Jargon-on-Processing-Fluency,-and-Shulman-Dixon/63a4114a83f5b9a8c7a0461c20e4a1059c06fcbc)
28. [Cognitive Theory of Multimedia Learning: Mayer's Principles](https://www.coursebox.ai/blog/mayers-cognitive-theory-of-multimedia-learning)
29. [(PDF) Principles for Reducing Extraneous Processing in Multimedia Learning: Coherence, Signaling, Redundancy, Spatial Contiguity, and Temporal Contiguity Principles](https://www.researchgate.net/publication/262915119_Principles_for_reducing_extraneous_processing_in_multimedia_learning_Coherence_signaling_redundancy_spatial_contiguity_and_temporal_contiguity_principles)
30. [Principles for Managing Essential Processing in Multimedia Learning : Segmenting, Pretraining, and Modality Principles (Chapter 11) - The Cambridge Handbook of Multimedia Learning](https://www.cambridge.org/core/books/abs/cambridge-handbook-of-multimedia-learning/principles-for-managing-essential-processing-in-multimedia-learning-segmenting-pretraining-and-modality-principles/4110A2275F6DCD02DAB1F8B37BA7E5CE)
31. [Learning With Concept and Knowledge Maps: A Meta-Analysis](http://www.sfu.ca/~jcnesbit/articles/nesbitadesope2006.htm)
32. [Studying and Constructing Concept Maps: a Meta-Analysis](https://link.springer.com/article/10.1007/s10648-017-9403-9)
33. [Ziele und M\\"oglichkeiten des Einsatzes von Knowledge-Maps in mathematik-historischen Veranstaltungen](https://arxiv.org/pdf/1912.08088)
34. [(PDF) How video production affects student engagement: An empirical study of MOOC videos](https://www.researchgate.net/publication/262393281_How_video_production_affects_student_engagement_An_empirical_study_of_MOOC_videos)
35. [Philip Guo - How Video Production Affects Student Engagement: An Empirical Study of MOOC Videos](http://pgbovine.net/edX-video-production-research.htm)
36. [How Video Production Affects Student Engagement:](https://learningatscale.acm.org/las2014/talks/paper_philip_guo2.pdf)
37. [ERIC - EJ1172606 - Instructor Fluency Leads to Higher Confidence in Learning, but Not Better Learning, Metacognition and Learning, 2018-Apr](https://eric.ed.gov/?id=EJ1172606)
38. [(PDF) Lecturer fluency can impact students' judgments of learning and actual learning performance](https://www.researchgate.net/publication/343225336_Lecturer_fluency_can_impact_students'_judgments_of_learning_and_actual_learning_performance)
39. [Frontiers](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2022.817291/full)
40. [Short-Form Videos Degrade Our Capacity to Retain Intentions: Effect of Context Switching On Prospective Memory (Chiossi et al., 2023)](https://sites.psu.edu/digitalshred/2025/10/29/short-form-videos-degrade-our-capacity-to-retain-intentions-effect-of-context-switching-on-prospective-memory-chiossi-et-al-2023/)
41. [Short-form video makes it hard to remember what you're doing and worse at doing it - Boing Boing](https://boingboing.net/2025/12/31/short-form-video-makes-it-hard-to-remember-what-youre-doing-and-worse-at-doing-it.html)
42. [Full article: Context-switching in short-form videos: What is the impact on prospective memory?](https://www.tandfonline.com/doi/full/10.1080/09658211.2025.2521076)
43. [Context-switching in short-form videos: What is the impact ...](https://www.tandfonline.com/doi/pdf/10.1080/09658211.2025.2521076)
44. [Fragmented learning from short videos modulates neural activity and connectivity during memory retrieval](https://www.nature.com/articles/s41539-025-00399-y)
45. [Fragmented Short Videos Weaken Memory, Brain Study Finds](https://mentalhealthinsider.news/category/neuroscience/what-short-videos-do-to-how-you-remember)
46. <https://www.nature.com/articles/s44271-026-00476-x_reference.pdf>
47. [Inconsistent seduction: Addressing confounds and methodological issues in the study of the seductive detail effect - Tislar - 2021 - Brain and Behavior - Wiley Online Library](https://onlinelibrary.wiley.com/doi/10.1002/brb3.2322)
48. [Multimedia Design for Learning: An Overview of Reviews With Meta-Meta-Analysis - Michael Noetel, Shantell Griffith, Oscar Delaney, Nicola Rose Harris, Taren Sanders, Philip Parker, Borja del Pozo Cruz, Chris Lonsdale, 2022](https://journals.sagepub.com/stoken/default+domain/PU8EQQCTDRBZ2SADDIRW/full)
49. [Lateral Reading on the Open Internet : Journal of Educational Psychology](https://www.ovid.com/journals/jedup/abstract/10.1037/edu0000740~lateral-reading-on-the-open-internet-a-district-wide-field?redirectionsource=fulltextview)
50. [From Diagnosis to Inoculation: Building Cognitive Resistance to AI Disempowerment](https://arxiv.org/pdf/2602.15265)
51. [Psychological inoculation improves resilience against misinformation on social media - the UWA Profiles and Research Repository](https://research-repository.uwa.edu.au/en/publications/psychological-inoculation-improves-resilience-against-misinformat/)
52. [Psychological inoculation improves resilience... : Science Advances](https://www.ovid.com/journals/sciad/fulltext/10.1126/sciadv.abo6254~psychological-inoculation-improves-resilience-against)
53. [Experiment on YouTube reveals potential to 'inoculate' millions of users against misinformation](https://phys.org/news/2022-08-youtube-reveals-potential-inoculate-millions.html)
54. [Roozenbeek et al., Sci. Adv. 8, eabo6254 (2022) 24 August 2022](https://moodle2.units.it/pluginfile.php/745151/mod_resource/content/0/Roozenbeek,%20vander%20Linden,%20Goldberg,%20Rathje,%20Lewandowsky%202021.pdf)
55. [The “analysis of competing hypotheses” in intelligence analysis - Dhami - 2019 - Applied Cognitive Psychology - Wiley Online Library](https://onlinelibrary.wiley.com/doi/full/10.1002/acp.3550)
56. [The “analysis of competing hypotheses” in intelligence analysis - Dhami - 2019 - Applied Cognitive Psychology - Wiley Online Library](https://onlinelibrary.wiley.com/doi/10.1002/acp.3550)
57. [The “analysis of competing hypotheses” in intelligence analysis](https://ouci.dntb.gov.ua/en/works/4ydknVm7/)
58. [AI tutoring outperforms in-class active learning: an RCT introducing a novel research-based design in an authentic educational setting](https://www.nature.com/articles/s41598-025-97652-6)
59. [Generative AI without guardrails can harm learning: Evidence from high school mathematics - ADS](https://ui.adsabs.harvard.edu/abs/2025PNAS..12222633B/abstract)
60. [Generative AI Without Guardrails Can Harm Learning: Evidence from High School Mathematics by Hamsa Bastani, Osbert Bastani, Alp Sungu, Haosen Ge, Özge Kabakcı, Rei Mariman :: SSRN](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=4895486)
61. [AI produces shallower knowledge than web search](https://www.eurekalert.org/news-releases/1103235)
62. [\[PDF\] Experimental evidence of the effects of large language models versus web search on depth of learning](https://www.semanticscholar.org/paper/Experimental-evidence-of-the-effects-of-large-web-Melumad-Yun/7e228fe979eb57d9d94f8272448a86afd332ed01)
63. [AI produces shallower knowledge than web search, study finds](https://techxplore.com/news/2025-10-ai-shallower-knowledge-web.html)
64. [LLMs vs. Web Search: Learning Depth Study](https://www.scribd.com/document/977644728/Effects-of-LLMs-Versus-Web-Search-on-Depth-of-Learning)
