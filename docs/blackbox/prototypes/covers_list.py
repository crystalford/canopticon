"""The cover chosen for each piece (design pass 3, 2026-11-29): charts.
SPECS[slug] = (unit, args). Drawn by packages/api/src/site/pages/covers.ts; the
build (scripts/build-content.mjs) checks every word and figure against the
piece's own file. covers_write.py writes content/covers.json and COVERS.md.

Marks on a word: * the point (the topic's colour), ! where it fails, ? missing
(dashed), ~ context (grey). Numbers in a chart are the piece's own figures;
a shape with no figures carries none."""
S = {}
def add(slug, unit, **args): S[slug] = (unit, args)

T = 'theories/'; M = 'methods/'; A = 'articles/'; P = 'papers/'; PR = 'probes/'

# ---- theories ----
add(T + 'the-cleared-target', 'pairs', subj='the cleared target', rows=[('the target', 'cleared', .92, False), ('the outcome', 'barely moves', .18, True)])
add(T + 'the-wrong-clock', 'pairs', subj='the wrong clock', rows=[('time since the test', '3 years', .9, False), ('half the skill lost', '6.5 months', .18, True)])
add(T + 'the-open-seam', 'checklist', subj='the open seam', items=['stake', 'open', 'seam', 'movable'], done=4, out='worth working')
add(T + 'borrowed-evidence', 'checklist', subj='borrowed evidence', items=['in people', 'at this amount', 'in this product', 'in people like me'], done=1, out='evidence distance')
add(T + 'the-missing-baseline', 'checklist', subj='the missing baseline', items=['headroom', 'a partner', 'a load'], done=3, out='the one input can show')
add(T + 'the-second-reading', 'intervals', subj='the second reading',
    rows=[('the feeling', 110, False), ('a measure', 66, False), ('a period off', 44, False), ('a blind', 20, True)])
add(T + 'the-load-bearing-core', 'sum', subj='the load-bearing core', terms=['core', '+ limits', '− ?frame', '− ?aside'], result='the argument')
add(T + 'the-mechanism-chain', 'flow', subj='the mechanism chain', nodes=['hook', 'hollow', 'push', '?settle', 'pry'], plain=True, note='where understanding stops')
add(T + 'self-extinguishing-maintenance', 'curve', subj='self-extinguishing maintenance', labels=['symptom', 'routine', 'relief', 'symptom returns'])
add(T + 'the-restock-gap', 'strips', subj='the restock gap', a='habits', b='non-habits', out='running out')
add(T + 'the-certainty-handoff', 'handoff', subj='the certainty handoff', **{'from': 'sender'}, to='receiver', passed=['conclusion', 'confidence'], kept='reasons')
add(T + 'cognitive-ectothermy', 'paths', subj='cognitive ectothermy', rows=['answer before guess → ~little learned', 'guess → answer → *learning'])
add(T + 'ground-blindness', 'flow', subj='ground blindness', nodes=['steady use', 'background', 'seen only when removed'])

# ---- methods: no two drawn alike ----
add(M + 'find-an-open-seam', 'lists', subj='find an open seam', lh='candidate seams', left=['two bodies of knowledge', 'the joined question'], rh='the checking', right=['is it open?', 'can it be moved?', '*the question to work'])
add(M + 'take-a-second-reading', 'checklist', subj='take a second reading', items=['one measure', 'before and after', 'a period off', 'blinded periods'], done=3, out='second reading')
add(M + 'find-the-load-bearing-core', 'blocks', subj='find the load-bearing core', count=8, lit=[1, 3, 4, 7], label='paragraphs', out='the core, in order')
add(M + 'build-a-mechanism-chain', 'flow', subj='build a mechanism chain', nodes=['result', 'parts', 'actions', 'cue words'], note='one cue word per link')
add(M + 'check-a-handoff', 'sum', subj='check a handoff', terms=['conclusion', '+ its reason', '+ a test'], result='handed on together')
add(M + 'find-the-restock-gaps', 'strips', subj='find the restock gaps', a='routine', b='reminder', out='moved ahead of failure')

# ---- essays and briefs ----
add(A + 'alcohol-blackouts-how-ethanol-blocks-memory-formation', 'tracks', subj='alcohol blackouts', a='awake', b='memory', gap='nothing stored')
add(A + 'longevity-supplements-on-the-ladder', 'checklist', subj='longevity supplements', items=['cells', 'mouse lifespan', 'a marker in people', 'function in people', 'disease or death'], done=3, out='the top rung')
add(A + 'the-unowned-question', 'checklist', subj='the unowned question', items=['a patent', 'a public mandate', 'a brand'], done=0, out='small trials or none')
add(A + 'ontario-gig-minimum-wage-against-driver-earnings', 'bars', subj="Ontario's gig minimum wage", max=35, rows=[('gross per engaged hour', 33.18, '$33.18', False), ("Ontario's floor", 17.60, '$17.60', True), ('net per hour logged in', 5.97, '$5.97', False)])
add(A + 'sleep-apnea-and-gig-drivers', 'pairs', subj='sleep apnea and gig drivers', rows=[('truck drivers', 'screened', .9, False), ('gig drivers', 'no study', .1, True)])
add(A + 'cochrane-insufficient-evidence-a-decade-on', 'bars', subj='insufficient evidence in 2013', max=10, rows=[('answered', 3, '3', True), ('partly answered', 5, '5', False), ('still open', 5, '5', False)])
add(A + 'which-open-questions-get-answered', 'bars', subj='which open medical questions get answered', max=100, rows=[('questions about a drug', 50, '50%', True), ('all other questions', 10, '10%', False)])
add(A + 'ai-forecasts-2016-checked-2026', 'bars', subj='what AI researchers predicted in 2016', max=100, rows=[('text, code and maths', 69, '69%', True), ('seeing, hearing and sound', 33, '33%', False), ('games', 29, '29%', False), ('physical tasks', 0, '0', False)])
add(A + 'nice-research-recommendations-a-decade-on', 'bars', subj='the research NICE asked for in 2014', max=10, rows=[('answered', 2, '2', True), ('partly answered', 6, '6', False), ('still open', 10, '10', False)])
add(A + 'screening-questions-the-task-force-left-open', 'bars', subj='the oldest open screening questions', max=10, rows=[('answered', 1, '1', True), ('partly answered', 5, '5', False), ('still open', 8, '8', False)])
add(A + 'patient-research-priorities-a-decade-on', 'bars', subj='patient research priorities, a decade on', max=10, rows=[('answered', 8, '8', True), ('partly answered', 5, '5', False), ('still open', 3, '3', False)])
add(A + 'amyloid-plaque-and-supplements', 'pairs', subj='amyloid plaque', rows=[('antibody drugs', 'clear it', .9, False), ('supplements', 'not shown', .1, True)])
add(A + 'bill-c-11-and-canadian-creators-in-2026', 'lists', subj='Bill C-11', lh='the argument', left=['?foreign audiences lost'], rh='so far', right=['no rule imposed', 'payments stayed', '*no harm measured'])
add(A + 'canadas-short-term-rental-bans-and-rents', 'flow', subj='short-term rental bans', nodes=['rentals take homes', 'bans return them', '?lower rents'], note='three weak links')
add(A + 'canadas-short-term-rental-rules', 'flow', subj='short-term rental rules', nodes=['bans', 'flexible supply removed', 'mid-term tier cut off'])
add(A + 'canadian-recessions-and-the-mortgage-channel', 'flow', subj='Canadian recessions', nodes=['rate decision', 'mortgage credit', 'households', 'downturn'])
add(A + 'does-talking-to-ai-change-how-you-think', 'paths', subj='talking to AI', rows=['you explain → *understanding grows', 'the AI explains → ~understanding is replaced'])
add(A + 'fixed-times-versus-flexible-routines-in-exercise-habits', 'pairs', subj='exercise habits',
    rows=[('fixed time + fixed plan', 'less exercise', .4, False), ('fixed start + any movement', 'more exercise', .92, True)])
add(A + 'lithium-and-alzheimers-three-doses', 'flow', subj="lithium and Alzheimer's", nodes=['trace dose', '*supplement dose', 'drug dose'], note='no trial finished')
add(A + 'fluoride-in-tap-water', 'numline', subj='fluoride in tap water', lo=0, hi=2, ticks=[0, 1, 2], per='mg/L',
    points=[(0.7, '0.7', 'less decay', False), (1.5, '1.5', 'lower IQ', True)], zone=(0.7, 1.5, 'not known'))
add(A + 'fred-hutch-hsv-gene-therapy-in-2026', 'bars', subj='HSV gene therapy', tick='%',
    rows=[('mice', 97, 'up to 97%', True), ('guinea pigs', 32, 'above 30%', False), ('humans', None, 'no trial filed', False)])
add(A + 'guess-before-you-look', 'paths', subj='guess before you look', rows=['answer first → ~little kept', 'guess → answer → correction → *learning'])
add(A + 'how-a-small-home-narrows-what-you-do', 'flow', subj='a small home', nodes=['one room', 'everything on one surface'], note='rooms do some of the thinking')
add(A + 'how-an-idea-changes-a-life', 'flow', subj='how an idea changes a life', nodes=['event recurs', 'read the new way', 'effect builds'])
add(A + 'how-canadas-public-sector-employees-vote', 'paths', subj='public-sector voters', rows=['slightly left of private = *professionals + managers'], note='a modest lean, mostly at the top')
add(A + 'how-investigative-youtube-video-essays-are-built', 'flow', subj='video essays', nodes=['cold open', 'evidence', 'late turn', 'persuaded'])
add(A + 'how-to-keep-an-idea-you-cant-recite', 'sum', subj="an idea you can't recite", terms=['meaning', '+ short cue'], result='rebuilt on demand')
add(A + 'how-youtube-instagram-and-tiktok-rank-video-in-2026', 'sum', subj='video ranking', terms=['behaviour', '+ a model that watches'], result='ranking')
add(A + 'immigrants-temporary-residents-and-canadas-job-growth-since-2020', 'flow', subj="Canada's job growth", nodes=['since 2020', 'mostly immigrants + temporary residents'], note='a figure built by hand')
add(A + 'job-guarantees-in-austria-france-and-india', 'paths', subj='job guarantees', rows=['good design → *springboard', 'bad design → ~low-wage trap'])
add(A + 'lactoferrin-what-it-does', 'pairs', subj='lactoferrin', rows=[('in the lab', 'strong', .9, False), ('in people', 'modest', .38, True)])
add(A + 'language-models-and-idea-diversity', 'flow', subj='language models', nodes=['the most typical answer', 'much the same answer'], note='typical by default')
add(A + 'measuring-the-economy-with-new-instruments', 'pairs', subj='measuring the economy', rows=[('prediction', 'about the same', .4, False), ('measurement', 'much faster', .92, True)])
add(A + 'missed-workouts-and-broken-streaks', 'pairs', subj='two weeks off', rows=[('strength and muscle', 'held', .9, False), ('mood + habit', 'drain', .34, True)])
add(A + 'opioid-deaths-and-overdose-calls-in-hamilton', 'slope', subj="Hamilton's opioid deaths", start='since 2021', up=['overdose calls', 'more than doubled'], down=['deaths', 'fallen every year'])
add(A + 'paying-to-reach-curious-readers-in-2026', 'range', subj='ChatGPT ads', lo=3, hi=8, max=9, ref='feed ads', label='3–8× the cost', per='per impression')
add(A + 'paying-yourself-to-do-your-own-tasks', 'paths', subj='paying yourself', rows=['losses > equal gains', 'a stake → *beats a wage'])
add(A + 'personalised-pricing-and-the-return-of-haggling', 'flow', subj='personalised pricing', nodes=['?one price for everyone', 'the seller reads you', '*the haggle is back'])
add(A + 'portraiture-as-a-research-method', 'sum', subj='portraiture', terms=['visible researcher', '+ judged by resonance', '− ?replication'], result='the researcher as instrument')
add(A + 'research-becomes-a-procedure', 'flow', subj='research becomes a procedure', nodes=['finding', 'steps', 'run', 'outcomes change'])
add(A + 'seeing-what-you-rely-on', 'paths', subj='what you rely on', rows=['daily use → ~background', 'brief break → *what it does'])
add(A + 'self-extinguishing-maintenance', 'curve', subj='better, so you stop', labels=['problem', 'treatment', 'better', 'treatment stops'])
add(A + 'stiff-fingers-in-the-morning-after-heavy-manual-work', 'bars', subj='stiff fingers in the morning', max=20, rows=[('boswellia', 17, '17', True), ('curcumin', 11.55, '11.55', False), ('chondroitin', 8.7, '8.7', False), ('krill oil', 0.3, '0.3', False)])
add(A + 'one-supplement-on-a-missing-baseline', 'pairs', subj='B vitamins and brain shrinkage', rows=[('low omega-3', 'no effect', .06, False), ('high omega-3', '40% slower', .8, True)])
add(A + 'supplements-for-parasites-and-cancer', 'pairs', subj='supplements for parasites and cancer', rows=[('in a dish', 'works', .9, False), ('in a person', 'rarely', .16, True)])
add(A + 'temporary-foreign-workers-and-canadian-innovation', 'flow', subj='temporary foreign workers', nodes=['cheap labour', 'less automation'])
add(A + 'the-child-and-the-artist', 'flow', subj='the child and the artist', nodes=['make it', 'then compare'])
add(A + 'the-counter-irritant-spiral', 'flow', subj='the counter-irritant spiral', nodes=['irritant', 'relief', 'baseline shifts', 'more relief needed'])
add(A + 'topping-up-low-wages-in-canada', 'waffle', subj='Canada Workers Benefit', n=9, label='of eligible earners', rest='never file a return')
add(A + 'unverified-hunches-in-ai-assisted-software-work', 'sum', subj='unverified hunches', terms=['hunch', '+ confidence', '− ?check'], result='fact')
add(A + 'whey-protein-in-hot-black-coffee', 'sum', subj='whey in hot coffee', terms=['heat unfolds it', '+ acidity clumps it'], result='lumps')
add(A + 'who-will-count-an-ai-assistants-influence', 'sum', subj='AI assistants', terms=['new event', '+ new counter'], result='a new way to pay')
add(A + 'why-ai-is-bad-at-naming-things', 'sum', subj='naming things', terms=['unlikely', '+ fitting'], result='good name', note='names come from use')
add(A + 'why-people-keep-scrolling', 'sum', subj='why people keep scrolling', terms=['habit', '+ no stopping point'], result='keep scrolling')
add(A + 'why-people-stop-taking-medicine-that-works', 'flow', subj='medicine that works', nodes=['symptom gone', 'feels cured', 'stopped', '*relapse'])
add(A + 'why-some-people-focus-better-with-background-noise', 'paths', subj='background noise', rows=['low gain + noise → *better focus', 'typical gain + noise → ~worse focus'])
add(A + 'why-streamers-never-take-a-day-off', 'sum', subj='streamers', terms=['looks like play', '+ visible hardship'], result="proof it's a job")
add(A + 'why-supplements-sit-at-low-certainty', 'flow', subj='supplements', nodes=['few good trials', 'low certainty'], note='certainty = how much careful testing')
add(A + 'why-you-cant-see-your-own-addiction', 'flow', subj='addiction', nodes=['drug', 'baseline shifts', 'the shift goes unnoticed', 'the drug feels like the fix'])
add(A + 'why-you-leave-it-for-the-morning', 'flow', subj='leave it for the morning', nodes=['decided without the pressure', 'the pressure returns at dawn'])

# ---- papers ----
add(P + 'exocrasis', 'term', subj='exocrasis', a='exo', b='crasis', ma='outside', mb='a tempered mixture', row='memory + search + network → *part of the mind outside the body')
add(P + 'false-quiet', 'sum', subj='false quiet', terms=['problem remains', '+ warning silenced'], result='looks solved')
add(P + 'heterocrasis', 'term', subj='heterocrasis', a='hetero', b='crasis', ma='different', mb='a tempered mixture', row='outside stimulation → *supplies some of the gain')
add(P + 'krasis', 'flow', subj='krasis', nodes=['medium, drug or illness', 're-tempers the senses'])
add(P + 'narcocrasis', 'steps', subj='narcocrasis', a='baseline', b='shifted baseline', spike='the drug')
add(P + 'pharmakrasis', 'term', subj='pharmakrasis', a='pharma', b='krasis', ma='drug, remedy and poison', mb='a tempered mixture', row='drug + medium = *a third thing')
add(P + 'syncrasis', 'sum', subj='sensory syncrasis', terms=['weight each sense', '+ turn all up or down'], result='sense ratios, literally')
add(P + 'typomora', 'term', subj='typomora', a='typo', b='mora', ma='an impression or type', mb='delay', row='fifty years of typing → *return of the voice')
add(P + 'why-temperature', 'paths', subj='hot and cool', rows=['hot supplies more → *you produce less'], note='hot supplies, cool asks')

# ---- probes ----
add(PR + 'fire-as-a-dialogue', 'quote', subj='fire as a dialogue', line='Fire is a kind of dialogue.', by='McLuhan, 1966')
add(PR + 'x-has-features-it-lacks-systems', 'lists', subj='X has features. It lacks systems.', lh='features', left=['Articles', 'Spaces', 'video'], rh='systems', right=['?search', '?discovery', '?archival integrity'])
add(PR + 'after-abundance', 'flow', subj='after abundance', nodes=['publishing', 'load-bearing structure'])
add(PR + 'exit-freedom', 'flow', subj='exit freedom', nodes=['closure', 'the loss of exit'], note='the psychology of entrapment')
add(PR + 'intuition-is-just-early-data', 'paths', subj='intuition', rows=['intuition = *early data'])
add(PR + 'livestreaming-as-workflow', 'paths', subj='livestreaming', rows=['~content creation → *process capture'])
add(PR + 'shelf-life-is-class-war', 'paths', subj='shelf life', rows=['*food prices > headline inflation'], note='a nation that rents its survival')
add(PR + 'the-acoustic-panopticon-and-the-silenced', 'flow', subj='the acoustic panopticon', nodes=['thin walls', 'someone might be listening', 'the silenced self'])
add(PR + 'the-amputation', 'flow', subj='the amputation', nodes=['extends', 'amputates'], note='walking, remembering, being here')
add(PR + 'the-death-of-the-spec-script', 'paths', subj='the spec script', rows=['~pitching → *shipping'])
add(PR + 'the-end-of-writing', 'flow', subj='from script to signal', nodes=['your head', 'words', 'someone else'])
add(PR + 'the-entropy-trap', 'paths', subj='the entropy trap', rows=['~malfunction → *optimization'])
add(PR + 'the-escape-hatch-is-the-trap', 'flow', subj='the escape hatch', nodes=['escape', 'the shrinking map'], note='why avoidance always works')
add(PR + 'the-field-guide-to-recovery-architecture', 'paths', subj='recovery architecture', rows=['aging → *coordination failure'], note='not damage')
add(PR + 'the-head-has-no-grammar', 'flow', subj='the head has no grammar', nodes=['the head', 'speech'], note='everything breaks at the crossing')
add(PR + 'the-illegibility-ratchet', 'flow', subj='after understanding', nodes=['systems outgrow comprehension', 'authority moves'])
add(PR + 'the-infinite-draft', 'flow', subj='the infinite draft', nodes=['the opening', 'rewritten', '~better, or different', '*not done'])
add(PR + 'the-interface-is-the-pressure', 'flow', subj='the interface is the pressure', nodes=['an environment', 'pushes back', 'one mind'])
add(PR + 'the-metabolic-ceiling', 'sum', subj='the metabolic ceiling', terms=['ping', '+ notification', '+ browser tab', '+ status'], result='the cost of the extended mind')
add(PR + 'the-pathology-of-scrutiny', 'flow', subj='the pathology of scrutiny', nodes=['the self', 'watching itself'], note='the cost of visibility')
add(PR + 'the-signal-gating-and-resonance-sgr', 'paths', subj='the high-bandwidth brain', rows=['~filters at the door → *sorts later'])
add(PR + 'the-silent-system', 'flow', subj='the blank document', nodes=['not empty', 'demanding'], note='ADHD and cognitive load')
add(PR + 'the-volunteer-collapse', 'flow', subj='the volunteer collapse', nodes=['custodians', 'the gates were opened'])

SPECS = S
