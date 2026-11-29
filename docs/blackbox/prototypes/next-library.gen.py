import hashlib, html, re, sys
P='./'  # the design project folder holding next.css and Next Front.dc.html
PAL={ # deep, mid, glow
 'cobalt':('#16267a','#3f6ff0','#a9c2ff'),
 'violet':('#24145f','#7352ea','#cdbdff'),
 'teal':('#0a3336','#1c9c92','#9be8dc'),
 'rose':('#4f1526','#cf4f66','#ffc2c9'),
 'green':('#0d3320','#2c9a5f','#b2ecc8'),
 'ink':('#090b10','#2a3346','#7f95c9'),
}
def rnd(seed):
    h=hashlib.sha256(seed.encode()).digest()
    i=0
    while True:
        yield h[i%32]/255; i+=1
        if i%32==0: h=hashlib.sha256(h).digest()
def art(seed,pal):
    d,m,g=PAL[pal]; r=rnd(seed); n=lambda a,b:a+(b-a)*next(r)
    x1=n(0,.4); y1=n(0,.3)
    big=''.join(f'<circle cx="{n(0,400):.0f}" cy="{n(0,250):.0f}" r="{n(60,130):.0f}" fill="{c}" opacity="{o}"/>' for c,o in ((m,.9),(g,.42),(m,.6)))
    discs=''.join(f'<circle cx="{n(20,380):.0f}" cy="{n(10,200):.0f}" r="{n(10,34):.0f}" fill="{g}" opacity="{n(.07,.2):.2f}" stroke="{g}" stroke-opacity=".35" stroke-width="1"/>' for _ in range(6))
    i=hashlib.md5(seed.encode()).hexdigest()[:6]
    return f'<svg class="cv-art" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="g{i}" x1="{x1:.2f}" y1="{y1:.2f}" x2="1" y2="1"><stop offset="0" stop-color="{d}"/><stop offset="1" stop-color="{m}"/></linearGradient><filter id="b{i}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter><filter id="s{i}"><feGaussianBlur stdDeviation="1.6"/></filter></defs><rect width="400" height="250" fill="url(#g{i})"/><g filter="url(#b{i})">{big}</g><g filter="url(#s{i})">{discs}</g></svg>'
def formula(f):
    e=html.escape; out=[]
    for line in f.split('||'):
        parts=[p.strip() for p in line.split('→') if p.strip()]; row=''
        for i,p in enumerate(parts):
            cls='ch'
            if p[0] in '!?*': cls+={'!':' bad','?':' open','*':' hot'}[p[0]]; p=p[1:]
            chip=f'<span class="{cls}" style="--n:{len(p)}">{e(p)}</span>'
            row+=f'<span class="pr"><span class="ar" aria-hidden="true">→</span>{chip}</span>' if i else chip
        out.append(f'<li>{row}</li>')
    return '<ul class="cv-f">'+''.join(out)+'</ul>'
L='stroke="#aab1bf" stroke-width="7" stroke-linecap="round"'
FORMS={
 'Story idea':'<path d="M60 190 C130 190 150 70 215 70 S300 150 345 150" fill="none" stroke="#aab1bf" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="190" r="9" fill="#fff" stroke="#8791a3" stroke-width="4"/><circle cx="215" cy="70" r="11" fill="#2f55d4"/><circle cx="345" cy="150" r="9" fill="#fff" stroke="#8791a3" stroke-width="4"/>',
 'Probe':'<path d="M70 108H268" stroke="#12151c" stroke-width="13" stroke-linecap="round"/><path d="M70 146H190" %s/><path d="M210 146H330" stroke="#aab1bf" stroke-width="7" stroke-linecap="round" stroke-dasharray="2 16"/>'%L,
 'Scene':'<path d="M60 62H190" stroke="#12151c" stroke-width="9" stroke-linecap="round"/><path d="M60 92H330" %s/><path d="M170 128H230" stroke="#2f55d4" stroke-width="8" stroke-linecap="round"/><path d="M120 154H280M130 178H270" %s/>'%(L,L),
 'Poem':'<path d="M90 64H250M90 90H210M90 116H270M90 160H230M90 186H190" %s/><path d="M90 160H130" stroke="#2f55d4" stroke-width="7" stroke-linecap="round"/>'%L,
}
def cover(kind, seed='', pal='blue', words='', extra=''):
    e=html.escape
    if kind=='formula': return f'<span class="cv cv-draw {pal}">{formula(words)}</span>'
    if kind=='probe': return f'<span class="cv cv-form"><svg viewBox="0 0 400 250" role="img" aria-label="{e(extra)}">{FORMS[extra]}</svg></span>'
    if kind=='doc': return f'<span class="cv cv-doc"><span class="cv-lines" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="cv-n">{e(words)}</span><span class="cv-u">{e(extra)}</span></span>'
    if kind=='term': return f'<span class="cv cv-term"><span class="cv-word">{e(words)}</span><span class="cv-say">{e(extra)}</span></span>'
    if kind=='draw': return f'<span class="cv cv-draw {pal}">{extra}</span>'

INK='#12151c'; BODY='#394050'; MUT='#6b7382'; LINE='#aab1bf'; COB='#2f55d4'; COBI='#1f44be'; BR='#c9432b'; BRS='#fbe5de'; BRI='#9e321b'
F='font-family="Geist,system-ui,sans-serif"'
def T(x,y,t,size=13,fill=MUT,w=500,anchor='start',extra=''):
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{w}" fill="{fill}" text-anchor="{anchor}" {F} {extra}>{html.escape(t)}</text>'
def chip(x,y,t,kind='',size=14,anchor='start'):
    w=round(len(t)*size*0.55+24); h=size+14
    if anchor=='middle': x=x-w/2
    if anchor=='end': x=x-w
    fill,stroke,tc,dash='#fff','none',INK,''
    if kind=='hot': fill,tc=COB,'#fff'
    if kind=='bad': fill,tc=BRS,BRI
    if kind=='ghost': fill,stroke,tc,dash='none',LINE,MUT,' stroke-dasharray="4 4"'
    if kind=='tint': fill='#f1f3f7'
    return f'<rect x="{x:.0f}" y="{y}" width="{w}" height="{h}" rx="9" fill="{fill}" stroke="{stroke}" stroke-width="1.5"{dash}/>'+T(x+w/2,y+h/2+size*0.36,t,size,tc,600 if kind=='hot' else 500,'middle'), w
def svg(body,label): return f'<svg viewBox="0 0 400 250" role="img" aria-label="{html.escape(label)}">{body}</svg>'
def ill(body,label,wash='blue'): return f'<span class="cv cv-ill {wash}">{svg(body,label)}</span>'

def m_hub():
    c=(200,118); out=''
    pts=[('Articles',70,44),('API',322,40),('Ads',346,118),('Search',318,196),('Spaces',88,196),('Video',52,120),('Grok',204,214)]
    for t,x,y in pts: out+=f'<path d="M{c[0]} {c[1]}L{x} {y}" stroke="{LINE}" stroke-width="1.6" stroke-dasharray="3 6" stroke-linecap="round"/>'
    for t,x,y in pts: out+=chip(x,y-14,t,anchor='middle')[0]
    out+=chip(c[0],c[1]-15,'the feed','hot',15,'middle')[0]
    return ill(out,'One working feed, with Articles, the API, Ads, Search, Spaces, Video and Grok around it, none connected','violet')
def m_hearth():
    import math
    out=f'<circle cx="112" cy="112" r="26" fill="{BR}" opacity=".14"/><circle cx="112" cy="112" r="10" fill="{BR}"/>'
    for i in range(6):
        a=math.radians(i*60+30); out+=f'<circle cx="{112+52*math.cos(a):.0f}" cy="{112+52*math.sin(a):.0f}" r="7" fill="{INK}"/>'
    out+=T(112,206,'a fire',13,BODY,500,'middle')
    out+=f'<path d="M182 112H216" stroke="{COB}" stroke-width="2" stroke-linecap="round"/><path d="M210 106l7 6-7 6" fill="none" stroke="{COB}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    for r in range(3):
        for c in range(2):
            x=258+c*56; y=66+r*44
            out+=f'<circle cx="{x}" cy="{y}" r="7" fill="{INK}"/><rect x="{x+13}" y="{y-9}" width="13" height="18" rx="3.5" fill="{COB}"/>'
    out+=T(292,206,'screens',13,BODY,500,'middle')
    return ill(out,'People in a circle around a fire, then each person facing a screen','rose')
def m_dots():
    out=''
    for r in range(4):
        for c in range(5):
            lit=(r==1 and c==3)
            out+=f'<circle cx="{52+c*30}" cy="{80+r*30}" r="10" fill="{COB if lit else "#fff"}" stroke="{COB if lit else "#cfd5e0"}" stroke-width="1.5"/>'
    out+=T(214,122,'1 in 20',46,INK,700,extra='letter-spacing="-2"')+T(216,150,'treatments have',14,BODY)+T(216,169,'high-quality evidence',14,BODY)
    return ill(out,'One treatment in twenty has high-quality evidence of benefit','teal')
def m_curve():
    out=f'<path d="M36 78H96C136 78 136 172 176 172H252" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round"/><path d="M252 172C292 172 292 86 332 86H366" fill="none" stroke="{BR}" stroke-width="3" stroke-linecap="round"/>'
    out+=f'<circle cx="96" cy="78" r="6" fill="#fff" stroke="{COB}" stroke-width="2.5"/><circle cx="252" cy="172" r="6.5" fill="{BR}"/>'
    out+=T(36,62,'problem',13.5,BODY)+T(96,104,'treatment',13.5,COBI,600,'end')+T(168,198,'read as cured',13.5,BODY,500,'middle')+T(244,198,'treatment stops',13.5,BRI,600)+T(366,70,'problem returns',13.5,BRI,600,'end')
    return ill(out,'The problem falls when treatment starts, is read as cured, treatment stops, and the problem returns','rose')
def m_bars():
    out=T(44,76,'answer first',14,BODY)+f'<rect x="44" y="88" width="92" height="20" rx="10" fill="#fff" stroke="#cfd5e0" stroke-width="1.5"/>'+T(148,103,'little kept',13,MUT)
    out+=T(44,150,'guess first',14,INK,600)+f'<rect x="44" y="162" width="300" height="20" rx="10" fill="{COB}"/>'+T(332,177,'learning',13,'#fff',600,'end')
    return ill(out,'Answer first, little kept; guess first, learning','violet')
def m_balance():
    out=f'<path d="M84 172L316 120" stroke="{INK}" stroke-width="3.5" stroke-linecap="round"/><path d="M200 146l22 52h-44z" fill="{INK}"/>'
    out+=chip(96,132,'a loss','bad',15,'middle')[0]+chip(306,80,'an equal gain','',15,'middle')[0]
    out+=T(200,228,'losses > equal gains',13,BODY,500,'middle')
    return ill(out,'A balance: a loss outweighs an equal gain','blue')
def m_chain():
    xs=[58,152,248,342]; out=f'<path d="M58 124H342" stroke="{LINE}" stroke-width="2.5" stroke-linecap="round"/>'
    labs=[('rate decision','start',-20),('mortgage credit','middle',32),('households','middle',-20),('downturn','end',32)]
    for i,(x,(t,an,dy)) in enumerate(zip(xs,labs)):
        last=i==3
        out+=f'<circle cx="{x}" cy="124" r="8" fill="{BR if last else "#fff"}" stroke="{BR if last else COB}" stroke-width="2.5"/>'
        if i<3: out+=f'<path d="M{(x+xs[i+1])/2-4:.0f} 118l7 6-7 6" fill="none" stroke="{COB}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
        out+=T(x+(-8 if an=='start' else 8 if an=='end' else 0),124+dy,t,13.5,BRI if last else INK,600 if last else 500,an)
    return ill(out,'A rate decision reaches mortgage credit, then households, then a downturn','teal')
def m_doc():
    out=T(30,46,'A ranked evidence review',12.5,MUT)
    x=30
    for t in ['parasites','cancer','tumours']:
        c,w=chip(x,60,t,'tint',13); out+=c; x+=w+8
    out+=T(28,206,'76',58,INK,700,extra='letter-spacing="-3"')+T(104,190,'sources',14,BODY)+T(104,208,'read and ranked',14,MUT)
    return f'<span class="cv cv-ill paper">{svg(out,"A ranked evidence review of 76 sources on parasites, cancer and tumours")}</span>'
def m_term():
    out=T(30,96,'narcocrasis',36,INK,700,extra='letter-spacing="-1.6"')+f'<text x="30" y="122" font-size="13" fill="{MUT}" font-family="IBM Plex Mono,monospace">nar-KOK-ruh-sis</text>'
    c1,w1=chip(30,160,'narkē','tint',14); out+=c1+T(30,212,'numbness',12.5,MUT)
    out+=T(30+w1+12,180,'+',16,COB,600)
    c2,w2=chip(30+w1+34,160,'krasis','tint',14); out+=c2+T(30+w1+34,212,'a tempered mixture',12.5,MUT)
    return f'<span class="cv cv-ill paper">{svg(out,"narcocrasis: from narke, numbness, and krasis, a tempered mixture")}</span>'
def m_method():
    steps=['Write','Choose','Pick','Set','Run','Compare','Read']; pos=[(46,84),(136,84),(236,84),(316,84),(86,160),(166,160),(276,160)]
    out=f'<path d="M46 84H330C356 84 356 160 330 160H70" fill="none" stroke="{LINE}" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>'
    for i,(t,(x,y)) in enumerate(zip(steps,pos)):
        last=i==6; w=round(len(t)*7.6+40)
        out+=f'<rect x="{x-14}" y="{y-15}" width="{w}" height="30" rx="15" fill="{COB if last else "#fff"}"/><circle cx="{x}" cy="{y}" r="9" fill="{"#fff" if last else "#eef1f7"}"/>'+T(x,y+4,str(i+1),11,COBI if last else MUT,600,'middle')+T(x+15,y+4.5,t,13.5,'#fff' if last else INK,600 if last else 500)
    out+=T(46,216,'a second reading',13,COBI,600)
    return ill(out,'Seven steps: write, choose, pick, set, run, compare, read','violet')
def m_scene():
    M='font-family="IBM Plex Mono,monospace"'
    out=f'<rect x="56" y="24" width="288" height="260" rx="6" fill="#fff"/>'
    out+=f'<text x="80" y="62" font-size="11.5" font-weight="500" fill="{INK}" {M}>INT. SHAWARMA SHOP - DAY</text>'
    for i,l in enumerate(['The door chimes as a MAN walks','into a small shawarma place.',"It's 3:55 PM."]): out+=f'<text x="80" y="{88+i*17}" font-size="11" fill="{BODY}" {M}>{html.escape(l)}</text>'
    out+=f'<text x="200" y="158" font-size="11.5" font-weight="500" fill="{COBI}" text-anchor="middle" {M}>MAN</text>'
    for i,l in enumerate(['Hey, I’ll take the','lunch combo.']): out+=f'<text x="200" y="{177+i*17}" font-size="11" fill="{INK}" text-anchor="middle" {M}>{html.escape(l)}</text>'
    out+=f'<text x="80" y="230" font-size="11" fill="{BODY}" {M}>The Employee raises an eyebrow,</text>'
    return f'<span class="cv cv-ill ground">{svg(out,"The opening of the scene, set as a script page")}</span>'
def m_poem():
    lines=["Within the mantle of my soul's domain,","Where shadows writhe and linger,","whispering pain,","There lies a tale of woe,","a haunting refrain,"]
    out=''
    for i,l in enumerate(lines):
        ind=i in (2,4)
        out+=T(52+(18 if ind else 0),70+i*28,l,15.5 if i==0 else 14.5,INK if i==0 else BODY,600 if i==0 else 400)
    return f'<span class="cv cv-ill ground">{svg(out,"The first lines of the poem")}</span>'
EMBLEM=open(P+'Next Front.dc.html').read()
EMBLEM=re.search(r'<svg viewBox="0 0 386 200".*?</svg>',EMBLEM,re.S).group(0)
FLUOR=re.search(r'<svg viewBox="0 0 520 150".*?</svg>',open(P+'Next Front.dc.html').read(),re.S).group(0)
METHOD='<svg viewBox="0 0 300 190" role="img" aria-label="A checklist of seven steps ending in a second reading"><rect x="60" y="14" width="180" height="162" rx="14" fill="#fff"/>'+''.join(f'<rect x="78" y="{32+i*22}" width="12" height="12" rx="3" fill="{"#2f55d4" if i==5 else "none"}" stroke="{"#2f55d4" if i==5 else "#aab0bd"}" stroke-width="1.5"/><rect x="100" y="{35+i*22}" width="{[96,70,104,80,88,112][i]}" height="6" rx="3" fill="{"#2f55d4" if i==5 else "#d5d9e2"}"/>' for i in range(6))+'</svg>'
items=[
 dict(k='Theory',meta='Health & self-care, 10 propositions',t='The second reading',s='What you notice about whether something works is real early data; a second reading, taken where its errors cannot reach, turns it into a finding.',d='29 Nov',cv=cover('draw','',pal='rose',extra=EMBLEM)),
 dict(k='Essay',meta='Health & self-care, 9 min',t='Why the research on supplements so often says low certainty',s='Low certainty says how much careful testing has been done, which for most supplements is little.',d='29 Nov',cv=m_dots()),
 dict(k='Brief',meta='Health & self-care, 9 min',t='Fluoride in tap water: what the evidence says, and where the two sides part',s='Fluoridated water still lowers decay a little; whether the tap-water level carries any risk to the brain is not known.',d='29 Nov',cv=cover('draw','',pal='blue',extra=FLUOR)),
 dict(k='Report',meta='Health & self-care',t='Supplements, OTC drugs and high-dose dietary compounds for parasites, cancer and tumours',s='The best-supported over-the-counter options are narrow and specific; several supplements have documented harms.',d='29 Nov',cv=m_doc()),
 dict(k='Method',meta='7 steps, from The second reading',t='Take a second reading',s='Check whether something you take or do is working for you: a measurement, a period off, or a blinded test of one.',d='29 Nov',cv=m_method()),
 dict(k='Essay',meta='Habits & maintenance, 10 min',t='Self-extinguishing maintenance',s='Some treatments stop because they work: the problem that reminded you vanishes, it looks cured, you stop, and it comes back.',d='4 Oct',cv=m_curve()),
 dict(k='Term',meta='The krasis family',t='Narcocrasis',s='The shifted baseline of drug dependence: what goes unseen is the new normal, and the drug only restores it.',d='Oct 2026',cv=m_term()),
 dict(k='Probe',meta='Story idea, draft',t='Fire as a dialogue',s='How to build a story whose theme runs through every layer: people talking by a fire, and the screens that took its place.',d='28 Nov',cv=m_hearth()),
 dict(k='Brief',meta='ADHD & attention, 7 min',t='Paying yourself to do your own tasks',s='Paying yourself a wage for your own tasks loses most of what incentive trials rely on; a stake you earn back is the stronger version.',d='10 Oct',cv=m_balance()),
 dict(k='Essay',meta='McLuhan & media theory, 7 min',t='Guess before you look',s='What you keep from a book, a map or an AI depends on whether you guessed before the answer arrived.',d='22 Nov',cv=m_bars()),
 dict(k='Brief',meta='Housing, 10 min',t='Canadian recessions and the mortgage channel',s='Every major Canadian downturn since 1980 carries a monetary-policy decision, and housing credit is the channel it reaches households through.',d='10 Oct',cv=m_chain()),
 dict(k='Probe',meta='Scene, seed',t='Dealbreaker: the shawarma scene',s='A man walks into a shawarma shop five minutes before the lunch combo ends.',d='2024',cv=m_scene()),
 dict(k='Probe',meta='Poem, seed',t='Los Vanuit',s='A poem of loss and twilight.',d='23 Jan 2024',cv=m_poem()),
 dict(k='Probe',meta='Probe, finished',t='X Has Features. It Lacks Systems.',s='Why feature velocity, broken incentives, and Grok are hollowing out the platform.',d='29 Dec 2025',cv=m_hub()),
]
e=html.escape
def card(i): return f'<a href="#" class="en"><span class="en-c">{i["cv"]}</span><span class="en-b"><span class="en-k"><b>{e(i["k"])}</b>{e(i["meta"])}</span><span class="en-t">{e(i["t"])}</span><span class="en-s">{e(i["s"])}</span><span class="en-d">{e(i["d"])}</span></span></a>'
def row(i): return f'<a href="#" class="er"><span class="er-c">{i["cv"]}</span><span class="er-b"><span class="en-t">{e(i["t"])}</span><span class="en-s">{e(i["s"])}</span></span><span class="er-f"><b>{e(i["k"])}</b><span>{e(i["meta"])}</span><span>{e(i["d"])}</span></span></a>'
lead=items[1]
body=f'''<div class="nx">
<div class="nx-top"><header class="nx-top-in">
  <a href="Next Front.dc.html" class="nx-wm">canopticon</a>
  <nav aria-label="Primary" class="nx-nav"><a href="#">Theories</a><a href="#">Essays</a><a href="#">Research</a><a href="#">Lexicon</a><a href="#">Methods</a><a href="#">Probes</a><a href="#" class="on lib">Library</a></nav>
  <a href="#" class="nx-search">Search</a>
</header></div>
<main class="nx-wrap">
  <div class="nx-ph"><h1>Library</h1><p>Everything published here in one list: theories, essays, research, words, methods and probes.</p></div>
  <div class="lb-bar">
    <span class="lb-q">Filter by title, summary or topic</span>
    <div class="nx-seg" role="group" aria-label="Type"><a href="#" class="on">All</a><a href="#">Theories</a><a href="#">Essays</a><a href="#">Briefs</a><a href="#">Reports</a><a href="#">Terms</a><a href="#">Methods</a><a href="#">Probes</a></div>
    <span class="lb-sel">All topics</span><span class="lb-sel">Newest first</span>
    <div class="nx-seg lb-view" role="group" aria-label="View"><a href="#" class="on">Cards</a><a href="#">List</a></div>
  </div>
  <a href="#" class="en lead"><span class="en-c">{lead["cv"]}</span><span class="en-b"><span class="en-k"><b>{e(lead["k"])}</b>{e(lead["meta"])}</span><span class="en-t">{e(lead["t"])}</span><span class="en-s">You take something, you feel better, and the research rates the evidence low. Low certainty measures how much careful testing has been done, and the bar is so high that almost nothing in medicine clears it.</span><span class="en-d">{e(lead["d"])}</span></span></a>
  <div class="en-grid">{''.join(card(i) for i in items if i is not lead)}</div>
  <section class="nx-sec"><div class="nx-sec-h"><h2>The same pieces as a list</h2><p>The List view: the same drawing as a thumbnail, and the facts in their own column.</p></div>
  <div class="er-list">{''.join(row(i) for i in items[:9])}</div></section>
  <div style="height:72px"></div>
</main>
<footer class="fo"><div class="fo-in">
  <div class="fo-a"><a href="#" class="fo-wm">canopticon</a><p>An independent research publication by Chris Telford.</p>
    <div class="fo-f"><span class="fo-i">you@example.com</span><span class="fo-b">Follow along</span></div><p class="fo-n">One email a week, only when something new is published.</p></div>
  <nav class="fo-c" aria-label="Sections"><b>Sections</b><a href="#">Theories<span>the ideas</span></a><a href="#">Essays<span>the arguments</span></a><a href="#">Research<span>the evidence</span></a><a href="#">Lexicon<span>the words</span></a><a href="#">Methods<span>the tools</span></a><a href="#">Probes<span>ideas in progress</span></a></nav>
  <nav class="fo-c" aria-label="Browse"><b>Browse</b><a href="#">Library</a><a href="#">Open questions</a><a href="#">Topics</a><a href="#">Search</a></nav>
  <nav class="fo-c" aria-label="The site"><b>The site</b><a href="#">About</a><a href="#">Follow</a><a href="#">RSS feed</a><a href="#">For AI agents</a></nav>
  <div class="fo-e"><span>Written and published by Chris Telford.</span><span>Free to share and adapt with credit (CC BY 4.0).</span></div>
</div></footer>
</div>'''
CSS='''
/* the Library: one entry unit in two densities, each with a cover */
.nx-nav a.lib{margin-left:10px;padding-left:22px;border-left:1px solid var(--rule)}
.lb-bar{display:flex;flex-wrap:wrap;gap:10px 12px;align-items:center;padding:22px 0 26px;font-size:14px}
.lb-q{flex:1 1 260px;min-width:0;padding:10px 14px;border:1px solid var(--rule);border-radius:12px;background:#fff;color:var(--muted)}
.lb-sel{padding:9px 14px;border:1px solid var(--rule);border-radius:12px;background:#fff;color:var(--ink);font-weight:500}
.lb-sel::after{content:"";display:inline-block;margin-left:10px;border:4px solid transparent;border-top-color:var(--muted);vertical-align:-2px}
.lb-view{margin-left:auto}
.cv{position:relative;display:flex;flex-direction:column;justify-content:flex-end;gap:6px;width:100%;aspect-ratio:16/10;border-radius:12px;overflow:hidden;padding:20px 22px;background:var(--ground)}
.cv-art{position:absolute;inset:0;width:100%;height:100%}
.cv-f{list-style:none;margin:0;padding:0 6px;display:flex;flex-direction:column;gap:8px;font-size:14px}
.cv-f li{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.ch{background:#fff;border-radius:8px;padding:4px 10px;color:var(--ink);font-weight:500}
.ch.hot{background:#2f55d4;color:#fff}.ch.bad{background:var(--brick-soft);color:#8a2f1f}.ch.open{background:none;border:1.5px dashed #aab0bd;color:var(--muted)}
.pr{display:inline-flex;align-items:center;gap:6px}.ar{color:var(--cobalt)}
.cv-ill{padding:0;background:linear-gradient(135deg,#f3f6ff,#dfe7fd)}.cv-ill.violet{background:linear-gradient(135deg,#f6f3ff,#e2d9fb)}.cv-ill.teal{background:linear-gradient(135deg,#effaf7,#d0ece4)}.cv-ill.rose{background:linear-gradient(135deg,#fff5f2,#f7ddd5)}.cv-ill.paper{background:#fff;border:1px solid var(--rule)}.cv-ill.ground{background:var(--ground)}
.cv-ill svg{display:block;width:100%;height:100%}
.cv-form{padding:0;background:var(--ground)}
.cv-form svg{display:block;width:100%;height:100%}
.cv-doc{justify-content:flex-end;background:#fff;border:1px solid var(--rule);gap:0}
.cv-lines{position:absolute;left:22px;right:22px;top:22px;display:flex;flex-direction:column;gap:9px}
.cv-lines i{height:7px;border-radius:4px;background:var(--hair)}
.cv-lines i:nth-child(1){width:62%;background:#d5d9e2}.cv-lines i:nth-child(2){width:92%}.cv-lines i:nth-child(3){width:84%}.cv-lines i:nth-child(4){width:48%}
.cv-n{position:relative;font-size:44px;line-height:1;letter-spacing:-.04em;font-weight:700;color:var(--ink)}
.cv-u{position:relative;font-size:14px;color:var(--muted);margin-top:4px}
.cv-term{justify-content:center;background:#fff;border:1px solid var(--rule);gap:4px}
.cv-word{font-size:30px;letter-spacing:-.035em;font-weight:700;color:var(--ink)}
.cv-say{font-size:14px;color:var(--muted);font-family:'IBM Plex Mono',monospace}
.cv-draw{justify-content:center;padding:14px;background:linear-gradient(135deg,#f3f6ff,#dfe7fd)}
.cv-draw.teal{background:linear-gradient(135deg,#effaf7,#d0ece4)}.cv-draw.rose{background:linear-gradient(135deg,#fff5f2,#f7ddd5)}.cv-draw.violet{background:linear-gradient(135deg,#f6f3ff,#e2d9fb)}
.cv-draw>svg{display:block;width:100%;height:100%}
.cv-draw{align-items:stretch}
.en-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:28px 20px;margin-top:28px}
.en{display:flex;flex-direction:column;gap:14px;text-decoration:none;min-width:0}
.en-b{display:flex;flex-direction:column;gap:6px;padding:0 2px}
.en-k{font-size:13px;color:var(--muted)}
.en-k b{color:var(--cobalt-ink);font-weight:600;margin-right:8px}
.en-t{font-size:18px;line-height:1.25;letter-spacing:-.02em;font-weight:600;color:var(--ink);text-wrap:balance}
.en-s{font-size:15px;line-height:1.5;color:var(--body);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.en-d{font-size:13px;color:var(--muted)}
.en.lead{flex-direction:row;flex-wrap:wrap;gap:20px 36px;align-items:center;padding:14px;border-radius:22px;background:#fff;border:1px solid var(--rule)}
.en.lead .en-c{flex:1 1 440px;min-width:0}
.en.lead .en-b{flex:1 1 380px;min-width:0;gap:12px;padding:10px 18px 10px 0}
.en.lead .cv-f{font-size:19px;gap:12px;padding:0 18px}.en.lead .ch{padding:6px 14px;border-radius:10px}
.en.lead .en-t{font-size:30px;line-height:1.12;letter-spacing:-.03em;font-weight:700}
.en.lead .en-s{font-size:17px;-webkit-line-clamp:4}
.er-list{background:#fff;border:1px solid var(--rule);border-radius:18px;overflow:hidden}
.er{display:flex;flex-wrap:wrap;gap:10px 22px;align-items:center;padding:14px 18px;border-top:1px solid var(--hair);text-decoration:none}
.er:first-child{border-top:0}
.er-c{flex:0 0 168px;max-width:168px;overflow:hidden;border-radius:9px}
.er-c .cv{padding:8px 10px;border-radius:9px}
.er-c .cv-f{gap:5px;padding:0 2px}.er-c .cv-f li{gap:3px}.er-c .ch{font-size:0;padding:0;height:7px;width:calc(var(--n)*1.5px);min-width:8px;border-radius:4px;border-width:1px}.er-c .ch:not(.hot):not(.bad):not(.open){background:#fff}.er-c .ar{font-size:8px;line-height:1}.er-c .pr{gap:3px}
.er-c .cv-k,.er-c .cv-u,.er-c .cv-say{display:none}
.er-c .cv-n{font-size:24px}
.er-c .cv-word{font-size:15px}
.er-c .cv-lines{left:10px;right:10px;top:10px;gap:5px}.er-c .cv-lines i{height:4px}
.er-c .cv-draw{padding:6px}
.er-b{flex:999 1 340px;min-width:0;display:flex;flex-direction:column;gap:4px}
.er-b .en-t{font-size:17px}
.er-b .en-s{-webkit-line-clamp:2}
.er-f{flex:0 0 190px;display:flex;flex-direction:column;gap:2px;font-size:13px;color:var(--muted)}
.er-f b{color:var(--cobalt-ink);font-weight:600}
.fo{margin-top:40px;background:#fff;border-top:1px solid var(--rule)}
.fo-in{max-width:1240px;margin:0 auto;padding:56px 28px 28px;display:grid;grid-template-columns:minmax(260px,1.6fr) repeat(3,minmax(140px,1fr));gap:36px 40px}
.fo-wm{font-size:26px;font-weight:700;letter-spacing:-.035em;color:var(--ink);text-decoration:none}
.fo-a p{margin:10px 0 0;font-size:15px;line-height:1.5;color:var(--body);max-width:34ch}
.fo-f{display:flex;gap:8px;margin-top:20px;max-width:380px}
.fo-i{flex:1;padding:11px 14px;border:1px solid var(--rule);border-radius:12px;font-size:14px;color:var(--muted)}
.fo-b{padding:11px 16px;border-radius:12px;background:var(--ink);color:#fff;font-size:14px;font-weight:600}
.fo-a .fo-n{font-size:13px;color:var(--muted);margin-top:8px}
.fo-c{display:flex;flex-direction:column;gap:10px;font-size:15px}
.fo-c b{font-size:13px;font-weight:600;color:var(--muted);margin-bottom:4px}
.fo-c a{text-decoration:none;color:var(--ink);font-weight:500}
.fo-c a span{margin-left:8px;font-weight:400;color:var(--muted);font-size:13px}
.fo-e{grid-column:1/-1;display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 24px;padding-top:22px;border-top:1px solid var(--hair);font-size:13px;color:var(--muted)}
@media (max-width:800px){.fo-in{grid-template-columns:1fr 1fr}.fo-a{grid-column:1/-1}}
'''
css=open(P+'next.css').read()
if '/* the Library:' in css: css=css[:css.index('\n/* the Library:')]
open(P+'next.css','w').write(css+CSS)
tpl=open(P+'Next Index Page.dc.html').read()
head=tpl[:tpl.index('<div class="nx">')].replace('Next: an index page','Next: the Library')
open(P+'Next Library.dc.html','w').write(head+body+'\n</x-dc>\n</body>\n</html>\n')
open('preview.html','w').write(f'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap"><style>body{{margin:0}}{css+CSS}</style>{body}')
