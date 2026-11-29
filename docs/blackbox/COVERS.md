# Covers: the drawing chosen for each piece

Written by the design pass, 29 November 2026. The data is `packages/api/content/covers.json` (the same list, as the site will read it); this file is the same list for reading. Reference drawings are in `prototypes/covers.py`, one function per motif; `python3 prototypes/covers_sheet.py` checks that every word on a cover is in its piece and writes `sheet.html`, every cover on one page.

A mark on a label: `*` lit (cobalt), `!` failing (brick), `?` missing or unknown (dashed), `~` plain. The words below are shown without their marks.

Pieces not listed take the cover their type draws from their own text: a scene its opening as a script page (`page`), a poem its first lines (`verse`), a report its subject words and one number (`document`), a term the word split at its roots (`word`). See `BUILD-PLAN.md`, section 3.

| Piece | Motif | Words on the cover | Wash |
|---|---|---|---|
| `theories/the-second-reading` | outside | the feeling, first reading, second reading | teal |
| `theories/the-load-bearing-core` | paragraphs | paragraphs, core | violet |
| `theories/the-mechanism-chain` | chain | hook, hollow, push, settle, pry | violet |
| `theories/self-extinguishing-maintenance` | curve | symptom, routine, read as cured, routine stops, symptom returns | rose |
| `theories/the-restock-gap` | stack | habit, supply runs out | rose |
| `theories/the-certainty-handoff` | handoff | sender, receiver, conclusion, confidence, reasons | blue |
| `theories/cognitive-ectothermy` | bars | answer before guess, nothing to correct, guess first, learning | violet |
| `theories/ground-blindness` | states3 | it arrives, becomes ground, removed | violet |
| `methods/take-a-second-reading` | steps | Write, Choose, Pick, Set, Run, Compare, Say, a second reading | teal |
| `methods/find-the-load-bearing-core` | steps | Number, Write, Mark, Ask, Total, Read, Write, Decide, the core, in order | violet |
| `methods/build-a-mechanism-chain` | steps | Name, List, Give, Compress, Learn, Rebuild, Mark, one cue word per link | violet |
| `methods/check-a-handoff` | steps | Write, Mark, Turn, Ask, Treat, the reason in one sentence | blue |
| `methods/find-the-restock-gaps` | steps | Walk, Note, Note, Find, Move, Tie, Write, what each routine rests on | rose |
| `articles/alcohol-blackouts-how-ethanol-blocks-memory-formation` | tracks | awake, memory, nothing stored | teal |
| `articles/bill-c-11-and-canadian-creators-in-2026` | versus | the argument, foreign audiences lost, so far, no rule imposed, payments stayed, no harm measured | violet |
| `articles/canadas-short-term-rental-bans-and-rents` | chain | rentals take homes, bans return them, lower rents | blue |
| `articles/canadas-short-term-rental-rules` | stack | places to stay, mid-term tier, year-long rents | blue |
| `articles/canadian-recessions-and-the-mortgage-channel` | chain | rate decision, mortgage credit, households, downturn | blue |
| `articles/does-talking-to-ai-change-how-you-think` | bars | you explain, understanding grows, the AI explains, understanding is replaced | violet |
| `articles/fixed-times-versus-flexible-routines-in-exercise-habits` | bars | fixed time + fixed plan, less exercise, fixed start + any movement, more exercise | rose |
| `articles/fluoride-in-tap-water` | scale | less decay, not known, lower IQ, 0.7, 1.5 | teal |
| `articles/fred-hutch-hsv-gene-therapy-in-2026` | bars | mice, up to 97%, guinea pigs, above 30%, humans, no trial filed | rose |
| `articles/guess-before-you-look` | bars | answer first, little kept, guess first, learning | violet |
| `articles/how-a-small-home-narrows-what-you-do` | rooms | separate tasks, visible reminders, space for projects, one room | blue |
| `articles/how-an-idea-changes-a-life` | build | event recurs, read the new way, effect builds | rose |
| `articles/how-canadas-public-sector-employees-vote` | axis | left, professionals + managers, public sector, private | blue |
| `articles/how-investigative-youtube-video-essays-are-built` | chain | cold open, evidence, late turn, persuaded | blue |
| `articles/how-to-keep-an-idea-you-cant-recite` | equation | meaning, +, short cue, rebuilt on demand | violet |
| `articles/how-youtube-instagram-and-tiktok-rank-video-in-2026` | equation | behaviour, +, a model that watches, ranking | rose |
| `articles/immigrants-temporary-residents-and-canadas-job-growth-since-2020` | share | job growth since 2020, immigrants + temporary residents, no monthly official split | teal |
| `articles/job-guarantees-in-austria-france-and-india` | split | job guarantee, good design, springboard, bad design, low-wage trap | teal |
| `articles/lactoferrin-what-it-does` | bars | in the lab, strong, in people, modest | teal |
| `articles/language-models-and-idea-diversity` | bell | the most typical answer, novelty | blue |
| `articles/measuring-the-economy-with-new-instruments` | bars | prediction, about the same, measurement, much faster | teal |
| `articles/missed-workouts-and-broken-streaks` | bars | strength and muscle, held, mood, drain, habit, drain | blue |
| `articles/opioid-deaths-and-overdose-calls-in-hamilton` | diverge | overdose calls, deaths, since 2021 | rose |
| `articles/paying-to-reach-curious-readers-in-2026` | bars | ChatGPT ads, 3–8× the cost, feed ads, newsletter recommendations | blue |
| `articles/paying-yourself-to-do-your-own-tasks` | balance | losses, equal gains, a stake beats a wage | blue |
| `articles/personalised-pricing-and-the-return-of-haggling` | versus | price tag, one price for everyone, personalised price, the seller reads you, you see one number | teal |
| `articles/portraiture-as-a-research-method` | hub | the researcher, resonance, replication, what doesn't fit | blue |
| `articles/research-becomes-a-procedure` | chain | finding, steps, run, outcomes change | blue |
| `articles/seeing-what-you-rely-on` | tracks | daily use, brief break | violet |
| `articles/self-extinguishing-maintenance` | curve | problem, treatment, read as cured, treatment stops, problem returns | rose |
| `articles/supplements-for-parasites-and-cancer` | funnel | works in a dish, reaches that dose in a person?, tested in people?, safe?, in the bottle? | teal |
| `articles/temporary-foreign-workers-and-canadian-innovation` | bars | skilled, selected migrants, more innovation, temporary, low-wage intake, automation postponed | teal |
| `articles/the-child-and-the-artist` | gap | makes something, the world, the difference | violet |
| `articles/the-counter-irritant-spiral` | spiral | irritant, relief, baseline shifts, more relief needed | violet |
| `articles/topping-up-low-wages-in-canada` | leaks | Canada Workers Benefit, low wages, employers absorb part, 9% never file | teal |
| `articles/unverified-hunches-in-ai-assisted-software-work` | equation | hunch, +, confidence, −, check, handed on as fact | blue |
| `articles/whey-protein-in-hot-black-coffee` | cups | collagen dissolves, whey curdles | teal |
| `articles/who-will-count-an-ai-assistants-influence` | equation | new event, +, new counter, a new way to pay | blue |
| `articles/why-ai-is-bad-at-naming-things` | bell | the most likely words, a good name: unlikely + fitting | blue |
| `articles/why-people-keep-scrolling` | feed | habit, no stopping point | rose |
| `articles/why-people-stop-taking-medicine-that-works` | curve | symptom, medicine, feels cured, stopped, relapse | teal |
| `articles/why-some-people-focus-better-with-background-noise` | arch | the best level, low gain + noise, typical gain + noise | blue |
| `articles/why-streamers-never-take-a-day-off` | equation | work that looks like play, +, visible hardship, proof it's a job | rose |
| `articles/why-supplements-sit-at-low-certainty` | count | one in twenty, treatments has, high-quality evidence | teal |
| `articles/why-you-cant-see-your-own-addiction` | baseline | baseline, the baseline shifts, the drug, feels like the fix | rose |
| `articles/why-you-leave-it-for-the-morning` | late | evening, the plan, pressure returns at dawn | rose |
| `papers/exocrasis` | hub | the mind, keyboard, memory, search, network | violet |
| `papers/false-quiet` | tracks | problem remains, warning, silenced | violet |
| `papers/heterocrasis` | slider | overall gain, lower overall gain, outside stimulation supplies some of the gain | violet |
| `papers/krasis` | mixer | re-tempers the senses, medium, drug, illness | violet |
| `papers/narcocrasis` | baseline | baseline, shifted baseline = the medium, the drug = the content, unseen | violet |
| `papers/pharmakrasis` | presets | its own balance of the senses | violet |
| `papers/syncrasis` | mixer | weight each sense | violet |
| `papers/typomora` | tracks | the voice, fifty years of typing | violet |
| `papers/why-temperature` | versus | hot medium, supplies more, you produce less, cool stretches, it returns | violet |
| `probes/fire-as-a-dialogue` | hearth | a fire, screens | rose |
| `probes/x-has-features-it-lacks-systems` | hub | the feed, Articles, API, Ads, Search, Spaces, Video, Grok | violet |
| `probes/after-abundance` | count | released, stopped meaning, selected | violet |
| `probes/exit-freedom` | door | closure, the loss of exit | blue |
| `probes/intuition-is-just-early-data` | chain | noticed, early data, explained | teal |
| `probes/livestreaming-as-workflow` | shift | content creation, process capture | blue |
| `probes/shelf-life-is-class-war` | diverge | food, headline inflation, prices | rose |
| `probes/the-acoustic-panopticon-and-the-silenced` | wall | shared wall, someone might be listening | blue |
| `probes/the-amputation` | versus | extends, the foot, memory, presence, amputates, walking, remembering, being here | violet |
| `probes/the-death-of-the-spec-script` | shift | pitching, shipping | rose |
| `probes/the-end-of-writing` | gap | your head, someone else, words | violet |
| `probes/the-entropy-trap` | shift | malfunction, optimization | rose |
| `probes/the-escape-hatch-is-the-trap` | nest | the shrinking map, escape | rose |
| `probes/the-field-guide-to-recovery-architecture` | waves | timing, coordination failure | teal |
| `probes/the-head-has-no-grammar` | gap | the head, speech, the crossing | violet |
| `probes/the-illegibility-ratchet` | build | scale, ratchets forward | blue |
| `probes/the-infinite-draft` | spiral | the opening, rewritten, better, or different, not done | blue |
| `probes/the-interface-is-the-pressure` | gap | one mind, an environment, pushes back | blue |
| `probes/the-metabolic-ceiling` | hub | integration layer, ping, notification, browser tab, status | teal |
| `probes/the-pathology-of-scrutiny` | gap | the self, the self, watching itself | violet |
| `probes/the-signal-gating-and-resonance-sgr` | gates | filters at the door, sorts later | blue |
| `probes/the-silent-system` | blank | not empty, demanding | blue |
| `probes/the-volunteer-collapse` | door | custodians, the gates were opened | rose |
