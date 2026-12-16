# Covers: the chart chosen for each piece

Written by the design pass, 29 November 2026 (third version). The author found the type-as-image covers goofy and the drawn illustrations (cups, a spiral, a seesaw) unprofessional, and asked for graphs and charts: elegant and simple, mostly black and white, with one quiet colour used deliberately.

So every cover stands on one light ground and names its subject plainly at the top. Its data is black, its context grey, what is missing dashed, and one mark, the point, takes its topic's colour (`TOPIC_ACCENT` in `covers.ts`): the same subject wears the same colour everywhere. The colours are clean and kept to one mark (indigo, teal, green, rose, plum, brick, amber, steel); brick red is kept to drugs and public health, where a warning colour fits.

- The data is `packages/api/content/covers.json`; `prototypes/covers_list.py` is the list and `python3 docs/blackbox/prototypes/covers_write.py` writes this file and the JSON from it.
- The units are drawn by `packages/api/src/site/pages/covers.ts`. `pnpm tsx scripts/covers-sheet.mts <dir>` (in `packages/api`) draws every cover as the site does.
- The build checks every word and figure on a cover against the piece's own file. A chart shows only figures written in the piece; a shape with no figures (two lines parting, a dip and return) carries no numbers.
- `UNITS.md` describes each chart. Pieces not listed are drawn from their type: an essay's, paper's or theory's formula as a row of words, a method's as a checklist, a report's, question's, scene's or poem's own words set as its title, a term at its roots.

173 pieces: 44 flow, 42 bars, 21 pairs, 17 paths, 14 sum, 8 checklist, 5 lists, 4 term, 3 handoff, 2 intervals, 2 curve, 2 strips, 2 tracks, 1 blocks, 1 numline, 1 slope, 1 range, 1 waffle, 1 steps, 1 quote.

| Piece | Chart | What it shows |
|---|---|---|
| `theories/the-cleared-target` | pairs | the cleared target; the target; cleared; the outcome; barely moves |
| `proposals/a-levy-on-low-wage-foreign-hiring` | bars | a levy on low-wage foreign hiring; up to 10% of staff; 10%; 10% to 30% of staff; 20%; above 30% of staff; 30% |
| `proposals/a-ceiling-on-any-one-countrys-share` | bars | a ceiling on any one country; India now; 30.2%; the ceiling; 15%; next largest; 9.4% |
| `proposals/set-intake-by-capacity` | bars | set immigration by capacity; the cap; 519,000; year to July 2026; 189,425; 2023; 1.27 million |
| `proposals/choose-where-your-tax-goes` | bars | choose where your tax goes; fixed core; $309.7 billion; departments; $237.6 billion; your choice; $47.5 billion |
| `theories/absorbed-support` | flow | absorbed support; a standing cost; budgets it in; extended |
| `theories/headcount-growth` | flow | headcount growth; add people; the total rises; per person stalls |
| `theories/the-verification-floor` | flow | the verification floor; can I check it?; set the structure; probe |
| `theories/the-buried-bottleneck` | flow | the buried bottleneck; demand at the top; fewer suppliers; one or two makers |
| `theories/trim-and-fold` | bars | trim and fold; no cue; 41%; cued to remove; 61% |
| `theories/the-retired-measure` | flow | the retired measure; a measure reads well; it turns; dropped, swapped or rebased |
| `theories/horizon-collapse` | flow | horizon collapse; open fronts; contracted horizon; front-closing choices |
| `theories/the-wrong-clock` | pairs | the wrong clock; time since the test; 3 years; half the skill lost; 6.5 months |
| `theories/the-open-seam` | checklist | the open seam; stake; open; seam; movable; worth working |
| `theories/borrowed-evidence` | checklist | borrowed evidence; in people; at this amount; in this product; in people like me; evidence distance |
| `theories/the-missing-baseline` | checklist | the missing baseline; headroom; a partner; a load; the one input can show |
| `theories/the-second-reading` | intervals | the second reading; the feeling; a measure; a period off; a blind |
| `theories/the-load-bearing-core` | sum | the load-bearing core; core; + limits; − ?frame; − ?aside; the argument |
| `theories/the-mechanism-chain` | flow | the mechanism chain; hook; hollow; push; settle; pry; where understanding stops |
| `theories/self-extinguishing-maintenance` | curve | self-extinguishing maintenance; symptom; routine; relief; symptom returns |
| `theories/the-restock-gap` | strips | the restock gap; habits; non-habits; running out |
| `theories/the-certainty-handoff` | handoff | the certainty handoff; sender; receiver; conclusion; confidence; reasons |
| `theories/cognitive-ectothermy` | paths | cognitive ectothermy; answer before guess → ~little learned; guess → answer → *learning |
| `theories/ground-blindness` | flow | ground blindness; steady use; background; seen only when removed |
| `methods/size-a-spot-check` | bars | size a spot check; 5%; 60; 1.5%; 200; 1%; 300 |
| `methods/find-the-fit-anywhere-sentences` | handoff | find the fit-anywhere sentences; this piece; any piece; the sentence; own evidence |
| `methods/check-before-you-probe` | pairs | check before you probe; below the floor; a sequence with hints; above the floor; probe |
| `methods/find-an-open-seam` | lists | find an open seam; candidate seams; two bodies of knowledge; the joined question; the checking; is it open?; can it be moved?; the question to work |
| `methods/take-a-second-reading` | checklist | take a second reading; one measure; before and after; a period off; blinded periods; second reading |
| `methods/find-the-load-bearing-core` | blocks | find the load-bearing core; paragraphs; the core, in order |
| `methods/build-a-mechanism-chain` | flow | build a mechanism chain; result; parts; actions; cue words; one cue word per link |
| `methods/check-a-handoff` | sum | check a handoff; conclusion; + its reason; + a test; handed on together |
| `methods/descend-the-bill-of-materials` | tracks | descend the bill of materials; a rising demand; one or two suppliers; tier by tier |
| `methods/trim-and-fold-a-system` | paths | trim and fold a system; add → add → ~automate the clutter; skeleton → trim → fold → *automate what is left |
| `methods/find-the-restock-gaps` | strips | find the restock gaps; routine; reminder; moved ahead of failure |
| `methods/zoom-a-piece-out` | intervals | zoom a piece out; the count; Ottawa's battery bet; Canada's car industry |
| `articles/what-ten-clean-checks-prove` | pairs | what ten clean checks prove; ten clean checks; 25.9%; 200 clean checks; 1.5% |
| `articles/ontarios-payments-to-car-and-battery-makers` | bars | Ontario's payments to car and battery makers; NextStar Energy; $611.4m; City of St. Thomas; $367.6m; General Motors of Canada; $178.2m |
| `articles/roshel-and-the-brampton-plant` | handoff | Roshel and the Brampton plant; Stellantis; Roshel; the building; the claim |
| `articles/india-trade-deals-and-mobility` | bars | Moving people in India's trade deals; Britain's quota, a year; 1,800; Indian economic immigrants to Canada, 2025; 68,085 |
| `articles/car-deals-ottawa-and-ontario-split` | pairs | The car deals Ottawa and Ontario split; Ottawa, first year; 100%; Ontario, first year; 36% |
| `articles/the-fit-anywhere-sentence` | flow | the fit-anywhere sentence; a sentence; fits anywhere; cut it, or say the specific thing |
| `articles/rumble-users-per-person` | bars | Rumble users, per person; Rumble; 4.8; Pinterest; 1.1 |
| `articles/rearmament-descended` | lists | Canada's ammunition plants and its own reserve; for the US Army; Ingersoll; a fifth; shell bodies; for Canada; $695 million; nothing received; no production target |
| `articles/ai-data-centres-descended` | lists | AI data centres, descended; the headline; chips; turbines; transformers; a tier below; insulating film; turbine castings; transformer steel |
| `articles/alcohol-blackouts-how-ethanol-blocks-memory-formation` | tracks | alcohol blackouts; awake; memory; nothing stored |
| `articles/longevity-supplements-on-the-ladder` | checklist | longevity supplements; cells; mouse lifespan; a marker in people; function in people; disease or death; the top rung |
| `articles/the-unowned-question` | checklist | the unowned question; a patent; a public mandate; a brand; small trials or none |
| `articles/ontario-gig-minimum-wage-against-driver-earnings` | bars | Ontario's gig minimum wage; gross per engaged hour; $33.18; Ontario's floor; $17.60; net per hour logged in; $5.97 |
| `articles/sleep-apnea-and-gig-drivers` | pairs | sleep apnea and gig drivers; truck drivers; screened; gig drivers; no study |
| `articles/cochrane-insufficient-evidence-a-decade-on` | bars | insufficient evidence in 2013; answered; 3; partly answered; 5; still open |
| `articles/which-open-questions-get-answered` | bars | Questions answered; Drug questions; 50%; Other questions; 10% |
| `articles/pay-on-proof` | pairs | pay on proof; Foxconn promise; nearly $3 billion; Foxconn paid; $37.4 million |
| `articles/ending-homelessness-against-the-last-target` | bars | Housed the whole of the last six months; With a support team; 62%; Usual services; 31% |
| `articles/temporary-residents-five-per-cent-target` | bars | temporary residents; need; about 215,000; highest; 183,874; latest; 138,913 |
| `articles/reach-outweighs-the-message` | pairs | reach outweighs the message; how many see it; 10 to 100 times; how much it moves them; 2 to 10 times |
| `articles/west-coast-lng-nineteen-billion` | bars | the 50 million tonnes; operating; 14; committed; 19.1; awaiting a decision; 12; not yet scheduled; 5.2 |
| `articles/bank-of-canada-mandate-and-the-december-decision` | pairs | a 2.5% policy rate; against total CPI; about −0.6% real; against CPI-trim; about +0.7% real |
| `articles/four-immigration-questions` | checklist | four immigration questions; how many; from where; which jobs; how fast; a published rule for each |
| `articles/the-cosign-problem` | pairs | the cosign problem; own side's values; 74%; other side's values; 9% |
| `articles/four-years-of-growth-from-more-people` | bars | four years of growth; real gdp; 7.2%; population; 7.3% |
| `articles/the-2024-subsidy-jump` | bars | the 2024 subsidy jump; january to march; $31.0 billion; april to june; $1.0 billion; july to september; $1.1 billion; october to december; $1.5 billion |
| `articles/canadas-car-industry-1965-to-2026` | bars | Vehicles built in Canada; 1999; 3.1 million; 2025; 1.2 million |
| `articles/ottawas-battery-bet` | bars | Stellantis and Brampton; could owe; $831 million; paid; $222 million; offered; $24 million |
| `articles/who-runs-on-public-money` | bars | The battery deals; Promised; $30.7 billion; Paid; $1.26 billion |
| `articles/temporary-support-checked` | bars | temporary support, checked; on schedule; 3; ended early; ran past; made permanent; 6 |
| `articles/auto-subsidies-what-canada-gets-back` | pairs | paid before the plan changed; Northvolt; nothing; Ford; Stellantis; $222.4 million |
| `articles/what-stellantis-owes-for-brampton` | bars | what Stellantis owes; Stellantis's offer; $24 million; paid to March 2025; $222.4 million; federal source; $831 million; Ontario's premier; $873 million |
| `articles/budget-2026-numbers-side-by-side` | bars | the 2026-27 deficit; spring update; $65.3 billion; before new measures; $43.8 billion; budget 2026; $62.3 billion |
| `articles/ai-forecasts-2016-checked-2026` | bars | what AI researchers predicted in 2016; text, code and maths; 69%; seeing, hearing and sound; 33%; games; 29%; physical tasks; 0 |
| `articles/nice-research-recommendations-a-decade-on` | bars | the research NICE asked for in 2014; answered; 2; partly answered; 6; still open; 10 |
| `articles/screening-questions-the-task-force-left-open` | bars | the oldest open screening questions; answered; 1; partly answered; 5; still open; 8 |
| `articles/patient-research-priorities-a-decade-on` | bars | patient research priorities, a decade on; answered; 8; partly answered; 5; still open; 3 |
| `articles/amyloid-plaque-and-supplements` | pairs | amyloid plaque; antibody drugs; clear it; supplements; not shown |
| `articles/bill-c-11-and-canadian-creators-in-2026` | lists | Bill C-11; the argument; foreign audiences lost; so far; no rule imposed; payments stayed; no harm measured |
| `articles/canadas-short-term-rental-bans-and-rents` | flow | short-term rental bans; rentals take homes; bans return them; lower rents; three weak links |
| `articles/canadas-short-term-rental-rules` | flow | short-term rental rules; bans; flexible supply removed; mid-term tier cut off |
| `articles/canadian-recessions-and-the-mortgage-channel` | flow | Canadian recessions; rate decision; mortgage credit; households; downturn |
| `articles/does-talking-to-ai-change-how-you-think` | paths | talking to AI; you explain → *understanding grows; the AI explains → ~understanding is replaced |
| `articles/fixed-times-versus-flexible-routines-in-exercise-habits` | pairs | exercise habits; fixed time + fixed plan; less exercise; fixed start + any movement; more exercise |
| `articles/lithium-and-alzheimers-three-doses` | flow | lithium and Alzheimer's; trace dose; supplement dose; drug dose; no trial finished |
| `articles/fluoride-in-tap-water` | numline | fluoride in tap water; mg/L; 0.7; less decay; 1.5; lower IQ; not known |
| `articles/fred-hutch-hsv-gene-therapy-in-2026` | bars | HSV gene therapy; %; mice; up to 97%; guinea pigs; above 30%; humans; no trial filed |
| `articles/guess-before-you-look` | paths | guess before you look; answer first → ~little kept; guess → answer → correction → *learning |
| `articles/how-a-small-home-narrows-what-you-do` | flow | a small home; one room; everything on one surface; rooms do some of the thinking |
| `articles/how-an-idea-changes-a-life` | flow | how an idea changes a life; event recurs; read the new way; effect builds |
| `articles/how-canadas-public-sector-employees-vote` | paths | public-sector voters; slightly left of private = *professionals + managers; a modest lean, mostly at the top |
| `articles/how-investigative-youtube-video-essays-are-built` | flow | video essays; cold open; evidence; late turn; persuaded |
| `articles/how-to-keep-an-idea-you-cant-recite` | sum | an idea you can't recite; meaning; + short cue; rebuilt on demand |
| `articles/how-youtube-instagram-and-tiktok-rank-video-in-2026` | sum | video ranking; behaviour; + a model that watches; ranking |
| `articles/immigrants-temporary-residents-and-canadas-job-growth-since-2020` | flow | Canada's job growth; since 2020; mostly immigrants + temporary residents; a figure built by hand |
| `articles/job-guarantees-in-austria-france-and-india` | paths | job guarantees; good design → *springboard; bad design → ~low-wage trap |
| `articles/lactoferrin-what-it-does` | pairs | lactoferrin; in the lab; strong; in people; modest |
| `articles/language-models-and-idea-diversity` | flow | language models; the most typical answer; much the same answer; typical by default |
| `articles/measuring-the-economy-with-new-instruments` | pairs | measuring the economy; prediction; about the same; measurement; much faster |
| `articles/missed-workouts-and-broken-streaks` | pairs | two weeks off; strength and muscle; held; mood + habit; drain |
| `articles/opioid-deaths-and-overdose-calls-in-hamilton` | slope | Hamilton's opioid deaths; since 2021; overdose calls; more than doubled; deaths; fallen every year |
| `articles/paying-to-reach-curious-readers-in-2026` | range | ChatGPT ads; feed ads; 3–8× the cost; per impression |
| `articles/paying-yourself-to-do-your-own-tasks` | paths | paying yourself; losses > equal gains; a stake → *beats a wage |
| `articles/personalised-pricing-and-the-return-of-haggling` | flow | personalised pricing; one price for everyone; the seller reads you; the haggle is back |
| `articles/portraiture-as-a-research-method` | sum | portraiture; visible researcher; + judged by resonance; − ?replication; the researcher as instrument |
| `articles/research-becomes-a-procedure` | flow | research becomes a procedure; finding; steps; run; outcomes change |
| `articles/seeing-what-you-rely-on` | paths | what you rely on; daily use → ~background; brief break → *what it does |
| `articles/self-extinguishing-maintenance` | curve | better, so you stop; problem; treatment; better; treatment stops |
| `articles/stiff-fingers-in-the-morning-after-heavy-manual-work` | bars | stiff fingers in the morning; boswellia; 17; curcumin; 11.55; chondroitin; 8.7; krill oil; 0.3 |
| `articles/learning-with-ai-helps-those-who-already-know` | pairs | learning with a language model; answers on demand; 17% lower; hints instead; largely disappeared |
| `articles/pricing-yourself-out` | checklist | pricing yourself out; the better option was affordable; a small, visible sum decided; the money problem unchanged; the cost arrived in time |
| `articles/one-supplement-on-a-missing-baseline` | pairs | B vitamins and brain shrinkage; low omega-3; no effect; high omega-3; 40% slower |
| `articles/supplements-for-parasites-and-cancer` | pairs | supplements for parasites and cancer; in a dish; works; in a person; rarely |
| `articles/temporary-foreign-workers-and-canadian-innovation` | flow | temporary foreign workers; cheap labour; less automation |
| `articles/the-child-and-the-artist` | flow | the child and the artist; make it; then compare |
| `articles/the-counter-irritant-spiral` | flow | the counter-irritant spiral; irritant; relief; baseline shifts; more relief needed |
| `articles/topping-up-low-wages-in-canada` | waffle | Canada Workers Benefit; of eligible earners; never file a return |
| `articles/unverified-hunches-in-ai-assisted-software-work` | sum | unverified hunches; hunch; + confidence; − ?check; fact |
| `articles/whey-protein-in-hot-black-coffee` | sum | whey in hot coffee; heat unfolds it; + acidity clumps it; lumps |
| `articles/who-will-count-an-ai-assistants-influence` | sum | AI assistants; new event; + new counter; a new way to pay |
| `articles/why-ai-is-bad-at-naming-things` | sum | naming things; unlikely; + fitting; good name; names come from use |
| `articles/why-people-keep-scrolling` | sum | why people keep scrolling; habit; + no stopping point; keep scrolling |
| `articles/why-people-stop-taking-medicine-that-works` | flow | medicine that works; symptom gone; feels cured; stopped; relapse |
| `articles/why-some-people-focus-better-with-background-noise` | paths | background noise; low gain + noise → *better focus; typical gain + noise → ~worse focus |
| `articles/why-streamers-never-take-a-day-off` | sum | streamers; looks like play; + visible hardship; proof it's a job |
| `articles/why-supplements-sit-at-low-certainty` | flow | supplements; few good trials; low certainty; certainty = how much careful testing |
| `articles/why-you-cant-see-your-own-addiction` | flow | addiction; drug; baseline shifts; the shift goes unnoticed; the drug feels like the fix |
| `articles/why-you-leave-it-for-the-morning` | flow | leave it for the morning; decided without the pressure; the pressure returns at dawn |
| `papers/exocrasis` | term | exocrasis; exo; crasis; outside; a tempered mixture; memory + search + network → *part of the mind outside the body |
| `papers/false-quiet` | sum | false quiet; problem remains; + warning silenced; looks solved |
| `papers/heterocrasis` | term | heterocrasis; hetero; crasis; different; a tempered mixture; outside stimulation → *supplies some of the gain |
| `papers/krasis` | flow | krasis; medium, drug or illness; re-tempers the senses |
| `papers/narcocrasis` | steps | narcocrasis; baseline; shifted baseline; the drug |
| `papers/pharmakrasis` | term | pharmakrasis; pharma; krasis; drug, remedy and poison; a tempered mixture; drug + medium = *a third thing |
| `papers/syncrasis` | sum | sensory syncrasis; weight each sense; + turn all up or down; sense ratios, literally |
| `papers/typomora` | term | typomora; typo; mora; an impression or type; delay; fifty years of typing → *return of the voice |
| `papers/why-temperature` | paths | hot and cool; hot supplies more → *you produce less; hot supplies, cool asks |
| `probes/fire-as-a-dialogue` | quote | fire as a dialogue; Fire is a kind of dialogue.; McLuhan, 1966 |
| `probes/x-has-features-it-lacks-systems` | lists | X has features. It lacks systems.; features; Articles; Spaces; video; systems; search; discovery; archival integrity |
| `probes/after-abundance` | flow | after abundance; publishing; load-bearing structure |
| `probes/exit-freedom` | flow | exit freedom; closure; the loss of exit; the psychology of entrapment |
| `probes/intuition-is-just-early-data` | paths | intuition; intuition = *early data |
| `probes/livestreaming-as-workflow` | paths | livestreaming; content creation → *process capture |
| `probes/shelf-life-is-class-war` | paths | shelf life; food prices > headline inflation; a nation that rents its survival |
| `probes/the-acoustic-panopticon-and-the-silenced` | flow | the acoustic panopticon; thin walls; someone might be listening; the silenced self |
| `probes/the-amputation` | flow | the amputation; extends; amputates; walking, remembering, being here |
| `probes/the-death-of-the-spec-script` | paths | the spec script; pitching → *shipping |
| `probes/the-end-of-writing` | flow | from script to signal; your head; words; someone else |
| `probes/the-entropy-trap` | paths | the entropy trap; malfunction → *optimization |
| `probes/the-escape-hatch-is-the-trap` | flow | the escape hatch; escape; the shrinking map; why avoidance always works |
| `probes/the-field-guide-to-recovery-architecture` | paths | recovery architecture; aging → *coordination failure; not damage |
| `probes/the-head-has-no-grammar` | flow | the head has no grammar; the head; speech; everything breaks at the crossing |
| `probes/the-illegibility-ratchet` | flow | after understanding; systems outgrow comprehension; authority moves |
| `probes/the-infinite-draft` | flow | the infinite draft; the opening; rewritten; better, or different; not done |
| `probes/the-interface-is-the-pressure` | flow | the interface is the pressure; an environment; pushes back; one mind |
| `probes/the-metabolic-ceiling` | sum | the metabolic ceiling; ping; + notification; + browser tab; + status; the cost of the extended mind |
| `probes/the-pathology-of-scrutiny` | flow | the pathology of scrutiny; the self; watching itself; the cost of visibility |
| `probes/the-signal-gating-and-resonance-sgr` | paths | the high-bandwidth brain; filters at the door → *sorts later |
| `probes/the-silent-system` | flow | the blank document; not empty; demanding; ADHD and cognitive load |
| `probes/the-volunteer-collapse` | flow | the volunteer collapse; custodians; the gates were opened |
| `articles/video-priced-by-the-second` | bars | compute per second, by clip length; 5-second clip; 1; 30-second clip; 5.23; 60-second clip; 10.31 |
| `articles/federal-sunset-clauses-checked` | bars | eight federal sunset clauses; Lapsed or ended early; 5; Renewed or extended; 2; Removed before its date; 1 |
| `articles/seaway-clauses-in-bill-c-39` | bars | who pays for the Seaway; Tolls, 2023-24; 82.6; Federal payment, 2025-26; 115.3; Federal payment forecast, 2026-27; 130.5 |
| `articles/section-107-referrals-checked` | bars | days from referral to a contract; 2023 ports; 6; WestJet; 15; CN; 228; Canada Post; 535; Montreal; 703 |
| `articles/building-canada-strong-act-who-decides` | flow | who decides under C-39; Parliament; cabinet; the minister |
| `theories/one-sided-scrutiny` | flow | one-sided scrutiny; a party reverses; opponents object; supporters discount it; called a return |
| `articles/three-immigration-reversals-checked` | bars | permanent resident admissions; 2006; 251,640; 2015; 271,845; 2024; 483,640; 2025; 393,770 |
| `articles/everyone-is-the-greengrocer` | pairs | check the bill; the speech; a standing ovation; the refusal; 50 per cent tariffs |
| `articles/same-ship-different-hands` | pairs | one course, two managers; Conservatives; 41.3%; Liberals; 43.8% |
| `articles/ai-finds-flaws-in-hours` | bars | days from a flaw's disclosure to its first use; 2018–19; 63; 2020–early 2021; 44; 2021–22; 32; 2023; 5 |
| `articles/a-third-of-the-places` | bars | one country's share; US H-1B; 73%; Express Entry; 43.5%; Economic class; 30.2%; Next country; 9.4% |
| `articles/defence-money-up-reserves-cut` | bars | where National Defence's increase came from; Coast Guard; $4,089.2m; Capital projects; $1,836.9m; Infrastructure; $1,657.1m; Arctic radar; $1,155.7m |
| `articles/ottawa-targets-follow-results` | bars | What happened to a target the next year; Missed, then eased; 15.0%; Missed, then raised; 6.5%; Met, then raised; 16.5%; Met, then eased; 4.9% |
| `articles/slopaganda-and-reach` | bars | AI fakes in the 2025 campaign, on X; Share of images; 7.9%; Share of views; 0.5%; Harmful, views; 0.1% |
| `articles/ai-mathematics-was-it-open` | bars | Thirteen Erdős problems listed as open; Already solved; 8; New solutions; 5 |
| `articles/coal-export-ban-and-the-vista-mine` | bars | Emissions in 2024, million tonnes; Coal power in Canada; 14; Shipped coal, burned abroad; 42 |
| `articles/after-the-exponential-time-hypothesis` | bars | arXiv abstracts naming the hypothesis; 2009; 2; 2014; 23; 2020; 65; 2026; 79 |
