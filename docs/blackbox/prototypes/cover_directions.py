import html, math
K='#0b0c0f'; W='#ffffff'; C='#2f55d4'; R='#c9432b'; G='#8a909c'; L='#e4e7ed'
F='font-family="Geist,system-ui,sans-serif"'; M='font-family="IBM Plex Mono,ui-monospace,monospace"'
E=html.escape
def T(x,y,t,size,w=800,fill=K,anchor='start',ls=None,mono=False,extra=''):
    l=f' letter-spacing="{ls}"' if ls is not None else ''
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{w}" fill="{fill}" text-anchor="{anchor}"{l} {M if mono else F} {extra}>{E(t)}</text>'
def svg(body,bg=W,label=''): return f'<svg viewBox="0 0 400 250" role="img" aria-label="{E(label)}"><rect width="400" height="250" fill="{bg}"/>{body}</svg>'

# ---------- A. Type as image (after Fiore's The Medium is the Massage) ----------
def A1():
    dots=''
    for i,cx in enumerate(range(150,404,6)):
        r=max(.35,3.7*max(0,1-(cx-150)/236)**1.15)
        for cy in range(56,184,6): dots+=f'<circle cx="{cx}" cy="{cy+(3 if i%2 else 0)}" r="{r:.2f}" fill="#fff"/>'
    m=f'<mask id="a1"><rect x="0" y="0" width="150" height="250" fill="#fff"/>{dots}</mask>'
    b=m+T(20,60,'low',34,800,W,ls=-1.5)+f'<g mask="url(#a1)">'+T(-4,156,'certainty',100,900,W,ls=-5.5)+'</g>'
    return svg(b+T(20,222,'one treatment in twenty has high-quality evidence',10.5,400,G,mono=True),K,'low certainty, the word dissolving into dots')
def A2():
    b=''
    for i,wd in enumerate((400,360,286,198,104)):
        y=50+i*42
        b+=f'<clipPath id="a2{i}"><rect x="0" y="{y-40}" width="{wd}" height="50"/></clipPath><g clip-path="url(#a2{i})">'+T(18,y,'Better, so you stop.',39,900,K,ls=-2)+'</g>'
        if i: b+=f'<rect x="{wd}" y="{y-31}" width="7" height="38" fill="{R}"/>'
    return svg(b,W,'Better, so you stop, repeated and cut shorter each time')
def A3():
    b=f'<path d="M30 -30L370 280M370 -30L30 280" stroke="{W}" stroke-width="74"/>'
    for x,y,t,a in ((14,112,'Articles','start'),(14,130,'Spaces','start'),(14,148,'Video','start'),(386,112,'API','end'),(386,130,'Ads','end'),(386,148,'Search','end'),(200,24,'Grok','middle')):
        b+=T(x,y,t,10.5,500,W,a,mono=True)
    return svg(b+T(200,240,'features',10.5,500,G,'middle',mono=True),K,'A giant X with its features scattered in the gaps')
def A4():
    b=T(14,152,'g',132,900,K,ls=-5)+f'<rect x="98" y="142" width="68" height="11" fill="{C}"/><rect x="174" y="142" width="64" height="11" fill="{C}"/>'+T(242,152,'ss',132,900,K,ls=-5)
    return svg(b+T(20,222,'first.',44,900,K,ls=-2),W,'The word guess with two letters left for the reader to fill')

# ---------- B. The chart (newsroom statistical graphic, Isotype) ----------
def B1():
    b=T(24,74,'5.6%',60,800,K,ls=-3)+T(170,52,'of 1567 treatments had',12.5,500,K)+T(170,70,'high-quality evidence',12.5,500,K)
    n=0
    for r in range(5):
        for c in range(20):
            lit=n in (3,27,41,58,76,92); n+=1
            b+=f'<rect x="{24+c*17.6:.1f}" y="{104+r*17.6:.1f}" width="13" height="13" fill="{C if lit else L}"/>'
    return svg(b+f'<path d="M24 210H376" stroke="{K}" stroke-width="1"/>'+T(24,228,'Howick, 2022',10.5,400,G,mono=True)+T(376,228,'each square: about 16 treatments',10.5,400,G,'end',mono=True),W,'5.6 percent of 1567 treatments, as squares')
def B2():
    b=''.join(f'<path d="M44 {y}H376" stroke="{L}" stroke-width="1"/>' for y in (70,112,154))
    b+=f'<rect x="120" y="40" width="130" height="156" fill="{C}" opacity=".08"/>'
    b+=f'<path d="M120 40V196M250 40V196" stroke="{K}" stroke-width="1" stroke-dasharray="2 3"/>'
    b+=f'<path d="M44 40V196H376" fill="none" stroke="{K}" stroke-width="1.5"/>'
    b+=f'<path d="M44 70H120C150 70 150 170 185 170H250" fill="none" stroke="{K}" stroke-width="3"/><path d="M250 170C285 170 285 80 320 80H376" fill="none" stroke="{R}" stroke-width="3"/><circle cx="250" cy="170" r="4.5" fill="{R}"/>'
    b+=T(50,34,'problem',10.5,500,K,mono=True)+T(124,34,'treatment',10.5,500,C,mono=True)+T(254,34,'treatment stops',10.5,500,R,mono=True)
    b+=T(185,188,'read as cured',10.5,400,K,'middle',mono=True)+T(376,70,'problem returns',10.5,500,R,'end',mono=True)
    return svg(b+T(44,226,'Better, so you stop.',15,800,K,ls=-.4),W,'A line chart: the problem falls with treatment and returns when it stops')
def B3():
    rows=['the feed','Articles','API','Ads','Search','Spaces','Video','Grok']; cols=[('shipped',228),('finished',292),('integrated',356)]
    b=''.join(T(x,34,t,10.5,500,K,'middle',mono=True) for t,x in cols)+f'<path d="M24 44H376" stroke="{K}" stroke-width="1.5"/>'
    for i,r in enumerate(rows):
        y=64+i*22; first=i==0
        b+=T(24,y+4,r,13,800 if first else 500,K)+(f'<path d="M24 {y+11}H376" stroke="{L}" stroke-width="1"/>' if i<7 else '')
        for j,(t,x) in enumerate(cols):
            on=first or j==0
            b+=f'<circle cx="{x}" cy="{y}" r="6" fill="{(C if first else K) if on else "none"}" stroke="{(C if first else K) if on else G}" stroke-width="1.5"/>'
    return svg(b,W,'A table: each feature shipped, but only the feed finished and integrated')
def B4():
    b=f'<path d="M132 46V190" stroke="{K}" stroke-width="1.5"/>'+''.join(f'<path d="M{x} 46V190" stroke="{L}" stroke-width="1"/>' for x in (193,254,315,376))
    b+=T(124,92,'answer first',13,500,K,'end')+f'<rect x="132" y="74" width="58" height="28" fill="{G}"/>'+T(198,93,'little kept',11,400,K,mono=True)
    b+=T(124,152,'guess first',13,800,K,'end')+f'<rect x="132" y="134" width="226" height="28" fill="{C}"/>'+T(350,153,'learning',11,500,W,'end',mono=True)
    return svg(b+T(132,34,'what you keep',10.5,500,K,mono=True)+T(24,228,'Guess first.',15,800,K,ls=-.4),W,'Two bars: little kept when the answer comes first, more when you guess first')

# ---------- C. The poster (Swiss colour field, one shape) ----------
def C1():
    b=''
    for r in range(4):
        for c in range(5):
            lit=(r,c)==(1,3)
            b+=f'<circle cx="{42+c*50}" cy="{44+r*54}" r="19" fill="{W if lit else "none"}" stroke="{W}" stroke-width="2"/>'
    return svg(b+T(284,176,'one in',27,800,W,ls=-1)+T(284,204,'twenty',27,800,W,ls=-1)+T(284,226,'high-quality',9.5,400,W,mono=True)+T(284,238,'evidence',9.5,400,W,mono=True),C,'Twenty circles on blue, one filled')
def C2():
    b=f'<path d="M-20 72H104C150 72 150 182 196 182H236C282 182 282 72 328 72H420" fill="none" stroke="{W}" stroke-width="20"/><circle cx="238" cy="182" r="13" fill="{K}"/>'
    return svg(b+T(22,228,'Better, so you stop.',15,700,W,ls=-.3),R,'A thick line that dips and comes back, on red')
def C3():
    b=f'<circle cx="138" cy="122" r="74" fill="{W}"/>'+T(138,128,'the feed',17,800,K,'middle',ls=-.4)
    for x,y,r,t in ((258,50,13,'Articles'),(330,92,10,'API'),(282,128,15,'Ads'),(326,168,12,'Search'),(256,198,11,'Spaces'),(318,220,9,'Video'),(232,104,8,'Grok')):
        b+=f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{W}" stroke-width="1.8"/>'+T(x+r+6,y+3.5,t,9.5,400,W,mono=True)
    return svg(b,K,'One large white disc, the feed, and seven small unconnected rings')
def C4():
    b=f'<circle cx="316" cy="125" r="168" fill="{C}"/><circle cx="66" cy="125" r="22" fill="{K}"/>'
    return svg(b+T(66,176,'guess',13,700,K,'middle')+T(250,133,'answer',30,800,W,'middle',ls=-1)+T(22,232,'first.',15,800,K),W,'A small black dot before a large blue disc')

# ---------- D. The record card (type-only, an archive's own card) ----------
def card(kind,date,lines,topic,fact,col=C):
    b=f'<rect x="0" y="0" width="8" height="250" fill="{col}"/>'+T(28,30,kind,10.5,500,K,mono=True)+T(378,30,date,10.5,400,G,'end',mono=True)+f'<path d="M28 42H378" stroke="{K}" stroke-width="1.5"/>'
    size=44 if max(map(len,lines))<=13 else 37 if max(map(len,lines))<=17 else 31
    y0=42+ (164-len(lines)*size*1.04)/2 + size*.86
    for i,l in enumerate(lines): b+=T(27,y0+i*size*1.04,l,size,900,K,ls=-size*.045)
    return b+f'<path d="M28 206H378" stroke="{L}" stroke-width="1"/>'+T(28,228,topic,10.5,400,K,mono=True)+T(378,228,fact,10.5,500,K,'end',mono=True)
def D1(): return svg(card('essay','29 Nov 2026',['Low certainty','measures','the research.'],'health & self-care','9 min, 9 sources'),W,'A type-only card')
def D2(): return svg(card('essay','4 Oct 2026',['Better,','so you stop.'],'habits & maintenance','10 min',R),W,'A type-only card')
def D3(): return svg(card('probe','29 Dec 2025',['X has features.','It lacks systems.'],'finished','probe',K),W,'A type-only card')
def D4(): return svg(card('essay','22 Nov 2026',['Guess first.'],'McLuhan & media theory','7 min'),W,'A type-only card')

ROWS=[('A. Type as image','After Quentin Fiore\'s pages for McLuhan: black and white, the piece\'s own words set huge, cropped and repeated so the type itself does what the idea says.',[A1,A2,A3,A4]),
('B. The chart','A newsroom statistical graphic: thin axes, flat colour, direct labels, one series marked. The piece\'s own figure or structure, plotted.',[B1,B2,B3,B4]),
('C. The poster','A Swiss-style colour field: one flat colour, one bold shape that enacts the idea, a few small words.',[C1,C2,C3,C4]),
('D. The record card','Type only, the same card for every piece: its short version set large, its facts in the mono face, a colour bar for its kind. Needs no drawing, so it can cover all 300 pieces at once.',[D1,D2,D3,D4])]
PIECES=['Why the research on supplements so often says low certainty','Self-extinguishing maintenance','X Has Features. It Lacks Systems.','Guess before you look']
css='body{margin:0;padding:34px 40px 40px;background:#eef1f5;font-family:Geist,sans-serif;color:#0b0c0f}h1{font-size:30px;letter-spacing:-.03em;margin:0 0 6px}p.lede{font-size:15px;color:#3a4150;max-width:78ch;margin:0 0 26px;line-height:1.5}.cols{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:0 0 6px;font-size:12px;color:#5d6370}.row{margin-top:26px}.row h2{font-size:19px;letter-spacing:-.02em;margin:0 0 4px}.row p{font-size:13.5px;color:#3a4150;margin:0 0 12px;max-width:92ch;line-height:1.45}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.c{border-radius:10px;overflow:hidden;aspect-ratio:16/10;background:#fff}.c svg{display:block;width:100%;height:100%}.t{display:flex;gap:12px;margin-top:12px;align-items:center;font-size:12px;color:#5d6370}.t .c{width:150px;flex:0 0 150px;border-radius:7px}'
out=f'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700;800;900&family=IBM+Plex+Mono:wght@400;500;600&display=swap"><style>{css}</style><h1>Four directions for the covers</h1><p class="lede">The same four pieces in each row, so the styles can be compared. Under each row, the same covers at list-thumbnail size.</p><div class="cols">'+''.join(f'<span>{E(p)}</span>' for p in PIECES)+'</div>'
for name,desc,fns in ROWS:
    out+=f'<div class="row"><h2>{E(name)}</h2><p>{E(desc)}</p><div class="g">'+''.join(f'<div class="c">{f()}</div>' for f in fns)+'</div><div class="t"><span>as thumbnails</span>'+''.join(f'<div class="c">{f()}</div>' for f in fns)+'</div></div>'
open('styles.html','w').write(out)
