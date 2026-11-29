"""The cover chosen for each piece (design pass, 2026-11-29): unit, ground, ink, and the piece's own words.
SPECS[slug] = (unit, ground, ink or None, args). Drawn by units.py; covers_sheet.py checks every word and
figure against the piece's file and writes them all to one page."""
S = {}
def add(slug, unit, ground, ink=None, **args): S[slug] = (unit, ground, ink, args)

# ---- theories ----
add('theories/the-second-reading', 'stack', 'mint', lines=[('first reading', 'pale'), ('second reading', 'hot')], cap='from outside the feeling')
add('theories/the-load-bearing-core', 'para', 'lilac', text='core limit elaboration aside restatement frame', hot=('core', 'limit'), pale=('elaboration', 'aside', 'restatement', 'frame'), maxs=64)
add('theories/the-mechanism-chain', 'para', 'lemon', text='hook hollow push settle pry', gap=('settle',), maxs=92, y1=232)
add('theories/self-extinguishing-maintenance', 'truncate', 'blush', sentence='Better, so you stop.')
add('theories/the-restock-gap', 'over', 'sky', top='habits', base='supplies money services people', struck=('services',), cap='rest on non-habits')
add('theories/the-certainty-handoff', 'stack', 'white', 'violet', lines=['confidence', ('without', 'small'), ('reasons', 'struck')])
add('theories/cognitive-ectothermy', 'stack', 'black', 'red', lines=['borrowed', ('heat', 'hot')])
add('theories/ground-blindness', 'fade', 'fog', word='ground', labels=['it arrives', 'becomes ground', 'removed'])

# ---- methods: each acts out its own procedure; what comes out is lit at the foot ----
add('methods/take-a-second-reading', 'checklist', 'mint', items=['one measure', 'before and after', 'a period off', 'blinded periods'], done=3, out_line='second reading')
add('methods/find-the-load-bearing-core', 'marked', 'lilac', count=8, lit=(1, 3, 4, 7), top='paragraphs', label='core', out_line='the core, in order')
add('methods/build-a-mechanism-chain', 'links', 'lemon', words=['result', 'parts', 'actions', 'cue words'], out_line='one cue word per link')
add('methods/check-a-handoff', 'formula', 'fog', 'violet', rows=[('', 'conclusion'), ('+', 'its reason'), ('+', 'a test'), ('→', 'handed on together', 'hot')])
add('methods/find-the-restock-gaps', 'drain', 'sky', 'red', word='routine', marker='reminder', end='running out', out_line='moved ahead of failure')

# ---- essays and briefs ----
A = 'articles/'
add(A + 'alcohol-blackouts-how-ethanol-blocks-memory-formation', 'redact', 'mint', 'cobalt', top='awake', small='but not', word='recording', frm=3, to=7, cap='fast rise in blood alcohol')
add(A + 'bill-c-11-and-canadian-creators-in-2026', 'stack', 'white', lines=[('forecast', 'struck'), ('finding', 'hot')], cap='no harm measured')
add(A + 'canadas-short-term-rental-bans-and-rents', 'formula', 'sky', rows=[('', 'rentals take homes'), ('→', 'bans return them'), ('→', 'lower rents', 'pale')], cap='three weak links')
add(A + 'canadas-short-term-rental-rules', 'stack', 'fog', 'pink', lines=['places to stay', ('mid-term tier', 'gap'), 'year-long rents'], lead=0.98)
add(A + 'canadian-recessions-and-the-mortgage-channel', 'formula', 'black', rows=[('', 'rate decision'), ('→', 'mortgage credit'), ('→', 'households'), ('→', 'downturn', 'hot')])
add(A + 'does-talking-to-ai-change-how-you-think', 'bars', 'lilac', rws=[('you explain', 'grows', .95, True), ('the AI explains', 'replaced', .4, False)])
add(A + 'fixed-times-versus-flexible-routines-in-exercise-habits', 'bars', 'mint', rws=[('fixed time + fixed plan', 'less', .34, False), ('fixed start + any movement', 'more', .95, True)])
add(A + 'fluoride-in-tap-water', 'axis', 'sky', 'red', points=[(0.05, '0.7', 'less decay', None), (0.56, '1.5', 'lower IQ', 'bad')], per='mg/L')
add(A + 'fred-hutch-hsv-gene-therapy-in-2026', 'numbers', 'sky', 'red', big='97%', blabel='mice', others=[('30%', 'guinea pigs', None), ('—', 'humans:|no trial filed', 'bad')], cap='dormant virus cleared')
add(A + 'guess-before-you-look', 'missing', 'lilac', word='guess', hide=(1, 2), tail='first.')
add(A + 'how-a-small-home-narrows-what-you-do', 'stack', 'lemon', lines=['separate tasks', 'visible reminders', 'space for projects', ('one room', 'band')], lead=0.9)
add(A + 'how-an-idea-changes-a-life', 'stack', 'violet', lines=[('event recurs', 'pale'), ('event recurs', 'pale'), ('event recurs', 'hot')], cap='read the new way')
add(A + 'how-canadas-public-sector-employees-vote', 'stack', 'blush', lines=['a modest', ('lean', 'lean')], cap='mostly at the top')
add(A + 'how-investigative-youtube-video-essays-are-built', 'formula', 'red', rows=[('', 'cold open'), ('→', 'evidence'), ('→', 'late turn'), ('→', 'persuaded')])
add(A + 'how-to-keep-an-idea-you-cant-recite', 'formula', 'mint', rows=[('', 'meaning'), ('+', 'short cue'), ('→', 'rebuilt on demand', 'hot')])
add(A + 'how-youtube-instagram-and-tiktok-rank-video-in-2026', 'stack', 'cobalt', lines=['the machine', ('watches', 'hot'), 'now.'])
add(A + 'immigrants-temporary-residents-and-canadas-job-growth-since-2020', 'stack', 'fog', lines=['a figure', ('built by hand', 'jitter')], cap='no monthly official split')
add(A + 'job-guarantees-in-austria-france-and-india', 'versus', 'white', left=('springboard', ['good design']), right=('low-wage trap', ['bad design']), inks=('green', 'red'), across=True)
add(A + 'lactoferrin-what-it-does', 'bars', 'blush', 'pink', rws=[('in the lab', 'strong', .95, True), ('in people', 'modest', .38, False)])
add(A + 'language-models-and-idea-diversity', 'curve', 'lemon', 'pink', kind='bell', mid='typical', tail='novelty', cap='the most typical answer')
add(A + 'measuring-the-economy-with-new-instruments', 'bars', 'fog', 'green', rws=[('prediction', 'same', .36, False), ('measurement', 'faster', .95, True)])
add(A + 'missed-workouts-and-broken-streaks', 'dissolve', 'cobalt', word='the habit', top='strength held', cap='two weeks off')
add(A + 'opioid-deaths-and-overdose-calls-in-hamilton', 'curve', 'black', 'red', kind='cross', up='overdoses', down='deaths', start='2021')
add(A + 'paying-to-reach-curious-readers-in-2026', 'number', 'cobalt', fig='3–8×', label='the cost per impression', sub='feed ads', sublabel='still cheaper')
add(A + 'paying-yourself-to-do-your-own-tasks', 'formula', 'yellow', rows=[('', 'losses'), ('>', 'equal gains')], maxs=118)
add(A + 'personalised-pricing-and-the-return-of-haggling', 'stack', 'white', 'pink', lines=[('one price', 'struck'), ('the haggle', 'hot'), 'is back.'])
add(A + 'portraiture-as-a-research-method', 'stack', 'lilac', lines=['the researcher', ('as', 'small'), ('instrument', 'band')])
add(A + 'research-becomes-a-procedure', 'stack', 'green', lines=[('finding', 'pale'), 'steps', 'run', ('outcomes change', 'hot')], maxs=72)
add(A + 'seeing-what-you-rely-on', 'rows', 'sky', word='daily use', n=4, gap=2, label='brief break')
add(A + 'self-extinguishing-maintenance', 'curve', 'white', kind='dip', labels=['problem', 'treatment', 'treatment stops'], line='better, so you stop.')
add(A + 'supplements-for-parasites-and-cancer', 'funnel', 'black', 'pink', lines=['works in a dish', 'tested in people?', 'safe?', 'in the bottle?'])
add(A + 'temporary-foreign-workers-and-canadian-innovation', 'ratio', 'mint', a='1%', la='rise in low-skill|wages', b='2–5%', lb='more automation patents')
add(A + 'the-child-and-the-artist', 'stack', 'yellow', lines=['make it,', ('then', 'small'), ('compare.', 'hot')])
add(A + 'the-counter-irritant-spiral', 'grow', 'violet', lines='relief', notes=['more relief needed', 'baseline shifts'])
add(A + 'topping-up-low-wages-in-canada', 'stack', 'blush', lines=[('top-up', ('leak', [1, 4]))], top='two leaks', cap='9% never file', maxs=120)
add(A + 'unverified-hunches-in-ai-assisted-software-work', 'formula', 'lilac', rows=[('', 'hunch'), ('+', 'confidence'), ('−', 'check', 'struck'), ('=', 'fact', 'hot')], ink='violet')
add(A + 'whey-protein-in-hot-black-coffee', 'curdle', 'white', a_label='collagen', a_word='dissolves', b_label='whey', b_word='curdles')
add(A + 'who-will-count-an-ai-assistants-influence', 'formula', 'pink', rows=[('', 'new event'), ('+', 'new counter'), ('=', 'a new way to pay')])
add(A + 'why-ai-is-bad-at-naming-things', 'formula', 'white', 'violet', rows=[('', 'good name'), ('=', 'unlikely'), ('+', 'fitting', 'hot')])
add(A + 'why-people-keep-scrolling', 'runoff', 'pink', head='habit +', ln='no stopping point')
add(A + 'why-people-stop-taking-medicine-that-works', 'dipshape', 'red', top='medicine', bottom='feels cured, stopped.')
add(A + 'why-some-people-focus-better-with-background-noise', 'curve', 'yellow', kind='arch', title='the best level', left='low gain + noise', right='typical gain + noise')
add(A + 'why-streamers-never-take-a-day-off', 'formula', 'green', rows=[('', 'looks like play'), ('+', 'visible hardship'), ('=', "proof it's a job")])
add(A + 'why-supplements-sit-at-low-certainty', 'dissolve', 'black', word='certainty', top='low', cap='few good trials')
add(A + 'why-you-cant-see-your-own-addiction', 'step', 'blush', a='base', b='line', cap='the shift goes unnoticed')
add(A + 'why-you-leave-it-for-the-morning', 'press', 'lilac', a='evening', b='morning', cap='the pressure returns')

# ---- papers ----
Pp = 'papers/'
add(Pp + 'exocrasis', 'straddle', 'sky', word='memory', frac=0.47, top='the mind', cap='moved outside')
add(Pp + 'false-quiet', 'quiet', 'white', a='problem', b='warning', la='remains', lb='silenced')
add(Pp + 'heterocrasis', 'stack', 'lemon', lines=[('lower gain', 'small'), ('outside', 'hot'), ('stimulation', 'hot')], cap='supplies some of the gain')
add(Pp + 'krasis', 'mix', 'white', lines=['medium', 'drug', 'illness'], cap='re-tempers the senses')
add(Pp + 'narcocrasis', 'figureground', 'violet', big='baseline', small='the drug', lbig='= the medium', lsmall='= the content')
add(Pp + 'pharmakrasis', 'overprint', 'blush', a='drug', b='medium', cap='= a third thing')
add(Pp + 'syncrasis', 'funnel', 'fog', 'violet', lines=['sight', 'hearing', 'touch'], cap='weight each sense')
add(Pp + 'typomora', 'spread', 'black', 'cobalt', a='voi', b='ce', filler='typing typing', cap='fifty years of typing')
add(Pp + 'why-temperature', 'versus', 'white', left=('hot', ['supplies more', 'you produce less']), right=('cool', ['it returns']), inks=('red', 'cobalt'))

# ---- probes ----
R = 'probes/'
add(R + 'fire-as-a-dialogue', 'tittle', 'black', 'red', pre='f', post='re', line1='is a kind of dialogue.', line2='McLuhan, 1966')
add(R + 'x-has-features-it-lacks-systems', 'bigx', 'black', stamp=True, top='Grok', left=['Articles', 'Spaces', 'Video'], right=['API', 'Ads', 'Search'], foot='features')
add(R + 'after-abundance', 'grid', 'green', lit=[(1, 3)], nrows=4, ncols=5, words=['selected'], cap='released|stopped meaning')
add(R + 'exit-freedom', 'leave', 'red', word='exit', top='closure', cap='the loss of exit')
add(R + 'intuition-is-just-early-data', 'formula', 'yellow', rows=[('', 'intuition'), ('=', 'early data')], maxs=100)
add(R + 'livestreaming-as-workflow', 'formula', 'pink', rows=[('', 'content creation'), ('→', 'process capture', 'hot')])
add(R + 'shelf-life-is-class-war', 'curve', 'lemon', kind='diverge', up='food', down='headline inflation')
add(R + 'the-acoustic-panopticon-and-the-silenced', 'wall', 'fog', 'pink', a='shared', b='wall', whisper='someone might be listening')
add(R + 'the-amputation', 'stack', 'blush', lines=['extends', ('amputates', 'cut')], cap='walking, remembering, being here')
add(R + 'the-death-of-the-spec-script', 'stack', 'fog', 'green', lines=[('pitching', 'struck'), ('shipping', 'hot')])
add(R + 'the-end-of-writing', 'stack', 'cobalt', lines=['your head', ('words', 'small'), 'someone else'])
add(R + 'the-entropy-trap', 'stack', 'mint', lines=[('malfunction', 'pale'), 'optimization'])
add(R + 'the-escape-hatch-is-the-trap', 'shrink', 'black', word='escape', n=5, cap='the shrinking map')
add(R + 'the-field-guide-to-recovery-architecture', 'stagger', 'sky', word='timing', n=4, cap='coordination failure')
add(R + 'the-head-has-no-grammar', 'stack', 'lilac', lines=[('the head', 'jitter'), 'speech'], cap='the crossing')
add(R + 'the-illegibility-ratchet', 'curve', 'yellow', kind='ratchet', word='scale', line='ratchets forward')
add(R + 'the-infinite-draft', 'rows', 'white', word='the opening', n=4, struck=(0, 1, 2), cap='better, or different')
add(R + 'the-interface-is-the-pressure', 'push', 'lemon', 'green', a='one|mind', b='pushes|back', label='an environment')
add(R + 'the-metabolic-ceiling', 'ceiling', 'pink', label='integration layer', text='ping notification browser tab status ping notification')
add(R + 'the-pathology-of-scrutiny', 'mirror', 'violet', word='the self', cap='watching itself')
add(R + 'the-signal-gating-and-resonance-sgr', 'versus', 'white', left=('filters', ['at the door']), right=('sorts', ['later']), inks=('fog', 'black'))
add(R + 'the-silent-system', 'blank', 'white', 'cobalt', text='not empty.', cap='demanding')
add(R + 'the-volunteer-collapse', 'stack', 'lemon', lines=[('custodians', ('leak', [3, 6, 8]))], top='the gates were opened', maxs=120)
SPECS = S

# What a piece with no entry gets, from its type's own fields (examples drawn on the sheet).
BY_TYPE = [
    ('a term: the word at its roots', 'roots', 'white', 'violet', dict(a='narco', b='crasis', ma='numbness', mb='a tempered mixture', say='nar-KOK-ruh-sis')),
    ('an open question: its own words', 'para', 'white', 'red', dict(text='Why does whey curdle in hot coffee?', hot=('curdle',), maxs=66, y1=232)),
    ('a report: its subject and its key figure', 'stack', 'fog', 'cobalt', dict(lines=['parasites', ('cancer', 'hot')], top='a ranked evidence review', cap='76 sources read')),
    ('a scene: its heading and first spoken line', 'page', 'lemon', 'red', dict(heading='INT. SHAWARMA SHOP - DAY', cue='MAN', speech='Hey, I’ll take the lunch combo.')),
    ('a poem: its first lines', 'para', 'lilac', 'violet', dict(text="Within the mantle of my soul's domain,", maxs=60, y1=232, lead=0.92)),
]
