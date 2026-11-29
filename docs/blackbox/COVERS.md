# Covers: the unit and the words chosen for each piece

Written by the design pass, 29 November 2026, in the type-as-image style the author approved. This replaces the earlier list of drawn motifs.

- The data is `packages/api/content/covers.json`: for each piece its unit, its ground, its ink where that is not the ground's usual one, and the unit's arguments (the piece's own words and figures).
- The units are drawn by `prototypes/units.py`, one function each. `prototypes/covers_list.py` is the same list as the script reads it.
- `python3 docs/blackbox/prototypes/covers_sheet.py` checks every word and figure on every cover against the piece's own file and writes them all to `prototypes/covers-all.html`. It reports 0 not found.
- `docs/blackbox/UNITS.md` describes each unit. `BUILD-PLAN.md` section 3 says how to build them.

91 pieces: 22 stack, 12 formula, 6 curve, 4 bars, 3 versus, 2 para, 2 dissolve, 2 rows, 2 funnel, 1 truncate, 1 over, 1 fade, 1 checklist, 1 marked, 1 links, 1 drain, 1 redact, 1 axis, 1 numbers, 1 missing, 1 number, 1 ratio, 1 grow, 1 curdle, 1 runoff, 1 dipshape, 1 step, 1 press, 1 straddle, 1 quiet, 1 mix, 1 figureground, 1 overprint, 1 spread, 1 tittle, 1 bigx, 1 grid, 1 leave, 1 wall, 1 shrink, 1 stagger, 1 push, 1 ceiling, 1 mirror, 1 blank.

A piece that is not listed (a report, a term, an open question, a seed probe, an article published from the workspace) is drawn from its type's own fields; the last row of `covers-all.html` shows one of each, and `BUILD-PLAN.md` section 3 gives the rule.

| Piece | Unit | Ground, ink | What it shows |
|---|---|---|---|
| `theories/the-second-reading` | stack | mint | first reading; second reading; from outside the feeling |
| `theories/the-load-bearing-core` | para | lilac | core; limit; elaboration; aside; restatement; frame |
| `theories/the-mechanism-chain` | para | lemon | hook; hollow; push; settle; pry |
| `theories/self-extinguishing-maintenance` | truncate | blush | Better, so you stop. |
| `theories/the-restock-gap` | over | sky | habits; supplies; money; services; people; rest on non-habits |
| `theories/the-certainty-handoff` | stack | white, violet | confidence; without; reasons |
| `theories/cognitive-ectothermy` | stack | black, red | borrowed; heat |
| `theories/ground-blindness` | fade | fog | ground; it arrives; becomes ground; removed |
| `methods/take-a-second-reading` | checklist | mint | one measure; before and after; a period off; blinded periods; second reading |
| `methods/find-the-load-bearing-core` | marked | lilac | 1; 2; 3; 4; 5; 6; 7; 8; paragraphs; core; the core, in order |
| `methods/build-a-mechanism-chain` | links | lemon | result; parts; actions; cue words; one cue word per link |
| `methods/check-a-handoff` | formula | fog, violet | conclusion; its reason; a test; handed on together |
| `methods/find-the-restock-gaps` | drain | sky, red | routine routine routine routine routine routine; reminder; running out; moved ahead of failure |
| `articles/alcohol-blackouts-how-ethanol-blocks-memory-formation` | redact | mint, cobalt | awake; but not; recording; fast rise in blood alcohol |
| `articles/bill-c-11-and-canadian-creators-in-2026` | stack | white | forecast; finding; no harm measured |
| `articles/canadas-short-term-rental-bans-and-rents` | formula | sky | rentals take homes; bans return them; lower rents; three weak links |
| `articles/canadas-short-term-rental-rules` | stack | fog, pink | places to stay; mid-term tier; year-long rents |
| `articles/canadian-recessions-and-the-mortgage-channel` | formula | black | rate decision; mortgage credit; households; downturn |
| `articles/does-talking-to-ai-change-how-you-think` | bars | lilac | you explain; grows grows grows grows grows grows grows grows; the AI explains; replaced replaced replaced replaced replaced replaced replaced replaced |
| `articles/fixed-times-versus-flexible-routines-in-exercise-habits` | bars | mint | fixed time + fixed plan; less less less less less less less less; fixed start + any movement; more more more more more more more more |
| `articles/fluoride-in-tap-water` | axis | sky, red | 0.7; less decay; 1.5; lower IQ; mg/L |
| `articles/fred-hutch-hsv-gene-therapy-in-2026` | numbers | sky, red | 97%; mice; 30%; guinea pigs; —; humans:; no trial filed; dormant virus cleared |
| `articles/guess-before-you-look` | missing | lilac | guess; first. |
| `articles/how-a-small-home-narrows-what-you-do` | stack | lemon | separate tasks; visible reminders; space for projects; one room |
| `articles/how-an-idea-changes-a-life` | stack | violet | event recurs; read the new way |
| `articles/how-canadas-public-sector-employees-vote` | stack | blush | a modest; lean; mostly at the top |
| `articles/how-investigative-youtube-video-essays-are-built` | formula | red | cold open; evidence; late turn; persuaded |
| `articles/how-to-keep-an-idea-you-cant-recite` | formula | mint | meaning; short cue; rebuilt on demand |
| `articles/how-youtube-instagram-and-tiktok-rank-video-in-2026` | stack | cobalt | the machine; watches; now. |
| `articles/immigrants-temporary-residents-and-canadas-job-growth-since-2020` | stack | fog | a figure; built by hand; no monthly official split |
| `articles/job-guarantees-in-austria-france-and-india` | versus | white | springboard; low-wage trap; good design; bad design |
| `articles/lactoferrin-what-it-does` | bars | blush, pink | in the lab; strong strong strong strong strong strong strong strong; in people; modest modest modest modest modest modest modest modest |
| `articles/language-models-and-idea-diversity` | curve | lemon, pink | typical; novelty; the most typical answer |
| `articles/measuring-the-economy-with-new-instruments` | bars | fog, green | prediction; same same same same same same same same; measurement; faster faster faster faster faster faster faster faster |
| `articles/missed-workouts-and-broken-streaks` | dissolve | cobalt | strength held; the habit; two weeks off |
| `articles/opioid-deaths-and-overdose-calls-in-hamilton` | curve | black, red | overdoses; deaths; 2021 |
| `articles/paying-to-reach-curious-readers-in-2026` | number | cobalt | 3–8×; the cost per impression; feed ads; still cheaper |
| `articles/paying-yourself-to-do-your-own-tasks` | formula | yellow | losses; equal gains |
| `articles/personalised-pricing-and-the-return-of-haggling` | stack | white, pink | one price; the haggle; is back. |
| `articles/portraiture-as-a-research-method` | stack | lilac | the researcher; as; instrument |
| `articles/research-becomes-a-procedure` | stack | green | finding; steps; run; outcomes change |
| `articles/seeing-what-you-rely-on` | rows | sky | daily use; brief break |
| `articles/self-extinguishing-maintenance` | curve | white | problem; treatment; treatment stops; better, so you stop. |
| `articles/supplements-for-parasites-and-cancer` | funnel | black, pink | works in a dish; tested in people?; safe?; in the bottle? |
| `articles/temporary-foreign-workers-and-canadian-innovation` | ratio | mint | 1%; 2–5%; rise in low-skill; wages; more automation patents |
| `articles/the-child-and-the-artist` | stack | yellow | make it,; then; compare. |
| `articles/the-counter-irritant-spiral` | grow | violet | relief; more relief needed; baseline shifts |
| `articles/topping-up-low-wages-in-canada` | stack | blush | top-up; two leaks; 9% never file |
| `articles/unverified-hunches-in-ai-assisted-software-work` | formula | lilac, violet | hunch; confidence; check; fact |
| `articles/whey-protein-in-hot-black-coffee` | curdle | white | dissolves; collagen; whey; curdles |
| `articles/who-will-count-an-ai-assistants-influence` | formula | pink | new event; new counter; a new way to pay |
| `articles/why-ai-is-bad-at-naming-things` | formula | white, violet | good name; unlikely; fitting |
| `articles/why-people-keep-scrolling` | runoff | pink | habit +; no stopping point |
| `articles/why-people-stop-taking-medicine-that-works` | dipshape | red | feels cured, stopped.; medicine |
| `articles/why-some-people-focus-better-with-background-noise` | curve | yellow | the best level; low gain + noise; typical gain + noise |
| `articles/why-streamers-never-take-a-day-off` | formula | green | looks like play; visible hardship; proof it's a job |
| `articles/why-supplements-sit-at-low-certainty` | dissolve | black | low; certainty; few good trials |
| `articles/why-you-cant-see-your-own-addiction` | step | blush | base; line; the shift goes unnoticed |
| `articles/why-you-leave-it-for-the-morning` | press | lilac | evening; morning; the pressure returns |
| `papers/exocrasis` | straddle | sky | memory; the mind; moved outside |
| `papers/false-quiet` | quiet | white | problem; warning; remains; silenced |
| `papers/heterocrasis` | stack | lemon | lower gain; outside; stimulation; supplies some of the gain |
| `papers/krasis` | mix | white | medium; drug; illness; re-tempers the senses |
| `papers/narcocrasis` | figureground | violet | baseline; the drug; = the content; = the medium |
| `papers/pharmakrasis` | overprint | blush | drug; medium; = a third thing |
| `papers/syncrasis` | funnel | fog, violet | sight; hearing; touch; weight each sense |
| `papers/typomora` | spread | black, cobalt | voi; ce; typing typing; fifty years of typing |
| `papers/why-temperature` | versus | white | hot; cool; supplies more; you produce less; it returns |
| `probes/fire-as-a-dialogue` | tittle | black, red | fire; is a kind of dialogue.; McLuhan, 1966 |
| `probes/x-has-features-it-lacks-systems` | bigx | black | Grok; Articles; Spaces; Video; API; Ads; Search; features |
| `probes/after-abundance` | grid | green | selected; released; stopped meaning |
| `probes/exit-freedom` | leave | red | exit; closure; the loss of exit |
| `probes/intuition-is-just-early-data` | formula | yellow | intuition; early data |
| `probes/livestreaming-as-workflow` | formula | pink | content creation; process capture |
| `probes/shelf-life-is-class-war` | curve | lemon | food; headline inflation |
| `probes/the-acoustic-panopticon-and-the-silenced` | wall | fog, pink | shared; wall; someone might be listening |
| `probes/the-amputation` | stack | blush | extends; amputates; walking, remembering, being here |
| `probes/the-death-of-the-spec-script` | stack | fog, green | pitching; shipping |
| `probes/the-end-of-writing` | stack | cobalt | your head; words; someone else |
| `probes/the-entropy-trap` | stack | mint | malfunction; optimization |
| `probes/the-escape-hatch-is-the-trap` | shrink | black | escape; the shrinking map |
| `probes/the-field-guide-to-recovery-architecture` | stagger | sky | timing; coordination failure |
| `probes/the-head-has-no-grammar` | stack | lilac | the head; speech; the crossing |
| `probes/the-illegibility-ratchet` | curve | yellow | scale; ratchets forward |
| `probes/the-infinite-draft` | rows | white | the opening; better, or different |
| `probes/the-interface-is-the-pressure` | push | lemon, green | one; mind; pushes; back; an environment |
| `probes/the-metabolic-ceiling` | ceiling | pink | integration layer; ping; notification; browser; tab; status |
| `probes/the-pathology-of-scrutiny` | mirror | violet | the self; watching itself |
| `probes/the-signal-gating-and-resonance-sgr` | versus | white | filters; sorts; at the door; later |
| `probes/the-silent-system` | blank | white, cobalt | not empty.; demanding |
| `probes/the-volunteer-collapse` | stack | lemon | custodians; the gates were opened |
