"""Type as image: sample covers (design pass, 2026-11-29). One device per cover;
the words and numbers are each piece's own. Flat inks only."""
import html, mark
K='#0b0c0f'; W='#ffffff'; GR='#8a909c'
INK={'cobalt':'#2b50d6','red':'#dc3b2c','violet':'#6f4fe8','green':'#0c9a6e','pink':'#ee5396','yellow':'#ffdd00'}
TINT={'sky':'#dbe5ff','lilac':'#e6defd','mint':'#cdeede','blush':'#fbd9e2','lemon':'#fbf3b4','fog':'#e9ecf1'}
F='font-family="Geist,system-ui,sans-serif"'; M='font-family="IBM Plex Mono,ui-monospace,monospace"'
E=html.escape
def T(x,y,t,size,w=900,fill=K,anchor='start',ls=None,mono=False,extra=''):
    if ls is None and not mono: ls=-size*.045
    l=f' letter-spacing="{ls:.2f}"' if ls is not None else ''
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{w}" fill="{fill}" text-anchor="{anchor}"{l} {M if mono else F} {extra}>{E(t)}</text>'
def m(x,y,t,fill=K,anchor='start',size=10.5,w=500): return T(x,y,t,size,w,fill,anchor,mono=True)
def svg(body,bg=W,label='',stamp=None): return f'<svg viewBox="0 0 400 250" role="img" aria-label="{E(label)}"><rect width="400" height="250" fill="{bg}"/>{body}{mark.at(364,214,24,bg!=K if stamp is None else stamp)}</svg>'

def dissolve():
    dots=''
    for i,cx in enumerate(range(150,404,6)):
        r=max(.35,3.7*max(0,1-(cx-150)/236)**1.15)
        for cy in range(56,184,6): dots+=f'<circle cx="{cx}" cy="{cy+(3 if i%2 else 0)}" r="{r:.2f}" fill="#fff"/>'
    b=f'<mask id="dv"><rect width="150" height="250" fill="#fff"/>{dots}</mask>'+T(20,60,'low',34,800,W)+'<g mask="url(#dv)">'+T(-4,156,'certainty',100,900,W)+'</g>'
    return svg(b+m(20,222,'one treatment in twenty has high-quality evidence',GR,w=400),K)
def truncate():
    b=''
    for i,wd in enumerate((400,360,286,198,104)):
        y=50+i*42
        b+=f'<clipPath id="tr{i}"><rect x="0" y="{y-40}" width="{wd}" height="50"/></clipPath><g clip-path="url(#tr{i})">'+T(18,y,'Better, so you stop.',39)+'</g>'
        if i: b+=f'<rect x="{wd}" y="{y-31}" width="7" height="38" fill="{INK["red"]}"/>'
    return svg(b,TINT['blush'])
def missing():
    b=T(14,152,'g',132)+f'<rect x="98" y="142" width="68" height="11" fill="{INK["violet"]}"/><rect x="174" y="142" width="64" height="11" fill="{INK["violet"]}"/>'+T(242,152,'ss',132)
    return svg(b+T(20,222,'first.',44),TINT['lilac'])
def bigx():
    b=f'<path d="M30 -30L370 280M370 -30L30 280" stroke="{W}" stroke-width="74"/>'
    for x,y,t,a in ((14,112,'Articles','start'),(14,130,'Spaces','start'),(14,148,'Video','start'),(386,112,'API','end'),(386,130,'Ads','end'),(386,148,'Search','end'),(200,24,'Grok','middle')): b+=m(x,y,t,W,a)
    return svg(b+m(200,240,'features',INK['pink'],'middle'),K,stamp=True)
def redact():
    b=T(12,108,'awake',104)+m(18,134,'but not',K)+T(14,196,'recording',70,900,INK['cobalt'])+f'<rect x="112" y="142" width="176" height="62" fill="{K}"/>'
    return svg(b+m(18,232,'fast rise in blood alcohol',K,w=400),TINT['mint'])
def grow():
    b=''; y=0
    for s in (15,24,40,66,112):
        y+=s*1.0+6; b+=T(16,y,'relief',s,900,W)
    return svg(b+m(384,30,'more relief needed',W,'end')+m(384,46,'baseline shifts',W,'end',w=400),INK['violet'])
def step():
    b=f'<path d="M0 122H196V172H400" fill="none" stroke="{K}" stroke-width="4"/>'+T(12,116,'base',92)+T(200,166,'line',92,900,INK['red'])
    return svg(b+m(18,226,'the shift goes unnoticed',K,w=400),TINT['blush'])
def outline():
    b=T(10,108,'problem',92)+T(10,202,'warning',92,900,'#dfe3ea')
    return svg(b+m(386,36,'remains',K,'end')+m(350,230,'silenced',INK['red'],'end'),W)
def spread():
    b=T(6,164,'voi',118,900,W)+T(396,164,'ce',118,900,W,'end')
    for i in range(5): b+=m(190,112+i*13,'typing typing',INK['cobalt'] if i!=2 else '#9db3ff','start',8.6,400)
    return svg(b+m(14,228,'fifty years of typing',GR,w=400),K)
def curdle():
    b=m(20,36,'collagen',K)
    for i,ch in enumerate('dissolves'): b+=f'<text x="{20+i*41}" y="84" font-size="42" font-weight="{800-i*50 if 800-i*50>=300 else 300}" fill="{K}" opacity="{max(.12,1-i*.11):.2f}" {F}>{ch}</text>'
    b+=m(20,122,'whey',INK['red'])+T(12,206,'curdles',104,900,INK['red'],ls=-15)
    return svg(b,W)
def endless():
    b=T(16,46,'habit +',30,900,K)
    for i in range(6): b+=T(16,84+i*38,'no stopping point',38,900,W)
    return svg(b,INK['pink'])
def fade3():
    b=T(10,80,'ground',76)+T(10,154,'ground',76,900,'#d3d8e1')+f'<rect x="0" y="166" width="300" height="74" fill="{INK["cobalt"]}"/>'+T(10,228,'ground',76,900,TINT['fog'])
    return svg(b+m(388,36,'it arrives',K,'end')+m(388,110,'becomes ground',GR,'end')+m(388,184,'removed',INK['cobalt'],'end'),TINT['fog'])
def numbers():
    b=T(4,150,'97%',128)+m(14,178,'mice',K)+T(262,98,'30%',62)+m(264,116,'guinea pigs',K)+T(262,170,'—',62,900,INK['red'])+m(264,188,'humans:',INK['red'])+m(264,202,'no trial filed',INK['red'])
    return svg(b+m(14,232,'dormant virus cleared',GR,w=400),TINT['sky'])
def scale2():
    b=m(14,44,'more',INK['red'])+T(8,120,'overdoses',76,900,W)+m(14,160,'fewer',GR)+T(14,190,'deaths',30,900,W,extra='opacity=".7"')
    return svg(b+m(352,232,'Hamilton, since 2021',GR,'end',w=400),K)
def multiple():
    b=T(4,150,'3–8×',140,900,W)+m(14,182,'the cost per impression',W)+T(14,228,'feed ads',20,900,K)+m(112,227,'still cheaper',K)
    return svg(b,INK['cobalt'])
def ratio():
    b=T(14,150,'1%',46)+T(88,150,'→',46,900,INK['green'])+T(146,160,'2–5%',98)+m(16,176,'rise in low-skill',K)+m(16,190,'wages',K)+m(150,196,'more automation patents',K)
    return svg(b,TINT['mint'])
def disc():
    b=f'<clipPath id="dc"><circle cx="96" cy="125" r="152"/></clipPath><circle cx="96" cy="125" r="152" fill="{W}"/><g clip-path="url(#dc)">'+T(8,160,'feed',104)+'</g>'
    for x,y,r,t,side in ((296,42,12,'Articles','r'),(352,84,9,'API','l'),(304,122,14,'Ads','r'),(350,160,11,'Search','l'),(292,196,10,'Spaces','r'),(334,222,8,'Video','l')):
        b+=f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{INK["pink"]}" stroke-width="2"/>'+m(x+r+6 if side=='r' else x-r-6,y+3.5,t,W,'start' if side=='r' else 'end',9.5,400)
    return svg(b,K)
def dip():
    b=f'<path d="M-20 70H104C150 70 150 176 196 176H236C282 176 282 70 328 70H420" fill="none" stroke="{K}" stroke-width="22"/><circle cx="238" cy="176" r="14" fill="{W}"/>'
    return svg(b+T(20,232,'so you stop.',30,900,W)+m(20,36,'better,',W),INK['red'])
def tittle():
    b=T(10,176,'f',170,900,W)+f'<rect x="82" y="88" width="34" height="88" fill="{W}"/><circle cx="99" cy="50" r="27" fill="{INK["red"]}"/>'+T(124,176,'re',170,900,W)
    return svg(b+m(16,212,'is a kind of dialogue.',W)+m(16,228,'McLuhan, 1966',GR,w=400),K)
def twenty():
    b=''
    for r in range(4):
        for c in range(5):
            lit=(r,c)==(1,3); b+=f'<circle cx="{40+c*46}" cy="{42+r*52}" r="18" fill="{W if lit else "none"}" stroke="{W}" stroke-width="2.2"/>'
    return svg(b+T(262,112,'one in',36,900,W)+T(262,148,'twenty',36,900,W)+m(264,170,'high-quality evidence',K,size=9.5),INK['green'])

# ---- graphs: a real plot, with the line and the words at poster weight ----
def g_dip():
    b=f'<path d="M30 28V204H384" fill="none" stroke="{K}" stroke-width="1.5"/><path d="M112 28V204M242 28V204" stroke="{K}" stroke-width="1" stroke-dasharray="2 4"/>'
    b+=f'<path d="M30 72H112C152 72 152 176 192 176H242" fill="none" stroke="{K}" stroke-width="12"/><path d="M242 176C282 176 282 84 322 84H384" fill="none" stroke="{INK["red"]}" stroke-width="12"/>'
    return svg(b+m(36,44,'problem',K)+m(118,44,'treatment',INK['cobalt'])+m(248,44,'treatment stops',INK['red'])+T(30,238,'better, so you stop.',30),W)
def g_cross():
    b=f'<path d="M26 128C150 128 200 122 384 56" fill="none" stroke="{INK["red"]}" stroke-width="13"/><path d="M26 128C150 128 200 136 384 196" fill="none" stroke="{W}" stroke-width="13"/><circle cx="26" cy="128" r="11" fill="{INK["yellow"]}"/>'
    return svg(b+T(384,40,'overdoses',40,900,INK['red'],'end')+T(352,238,'deaths',40,900,W,'end')+m(22,160,'2021',INK['yellow']),K)
def g_arch():
    b=f'<path d="M14 200C116 200 128 70 200 70S284 200 386 200" fill="none" stroke="{K}" stroke-width="13"/><circle cx="200" cy="70" r="15" fill="{INK["cobalt"]}"/><circle cx="270" cy="131" r="12" fill="{INK["red"]}"/>'
    return svg(b+T(200,40,'the best level',32,900,K,'middle')+m(16,240,'low gain + noise',INK['cobalt'],w=600)+m(352,240,'typical gain + noise',INK['red'],'end',w=600),INK['yellow'])
def g_bars():
    b=m(20,34,'answer first',K)+f'<clipPath id="gb1"><rect x="20" y="44" width="74" height="62"/></clipPath><rect x="20" y="44" width="74" height="62" fill="{K}"/><g clip-path="url(#gb1)">'+T(28,92,'kept',52,900,W)+'</g>'+m(104,80,'little kept',K,w=400)
    b+=m(20,134,'guess first',INK['cobalt'],w=600)+f'<clipPath id="gb2"><rect x="20" y="144" width="364" height="62"/></clipPath><rect x="20" y="144" width="364" height="62" fill="{INK["cobalt"]}"/><g clip-path="url(#gb2)">'+T(28,192,'kept kept kept kept',52,900,W)+'</g>'
    return svg(b,TINT['sky'])
def g_bell():
    b=f'<path d="M-10 206C118 206 128 40 200 40S282 206 410 206z" fill="{K}"/>'+T(200,184,'typical',46,900,W,'middle')+f'<circle cx="322" cy="170" r="10" fill="{INK["pink"]}"/>'
    return svg(b+T(388,124,'novelty',26,900,INK['pink'],'end')+m(16,232,'the most typical answer',K),TINT['lemon'])
# ---- formulas: the piece's own formula, with the operators at full size ----
def f_scroll():
    Y=INK['yellow']
    return svg(T(14,76,'habit',76,900,W)+T(14,148,'+',76,900,Y)+T(64,148,'no end',76,900,W)+T(14,222,'→',76,900,Y)+T(92,222,'keep scrolling',36,900,W),K)
def f_hunch():
    V=INK['violet']
    b=T(16,60,'hunch',52)+T(16,114,'+',52,900,V)+T(54,114,'confidence',52)+T(16,168,'−',52,900,V)+T(54,168,'check',52)+f'<rect x="48" y="146" width="150" height="9" fill="{V}"/>'+T(16,226,'=',52,900,V)+T(54,226,'fact',52,900,INK['red'])
    return svg(b,TINT['lilac'])
def f_greater():
    b=T(8,112,'losses',118)+T(12,214,'>',104,900,INK['red'])+T(92,196,'equal gains',44)
    return svg(b,INK['yellow'])
def f_overprint():
    b=f'<g style="mix-blend-mode:multiply">'+T(4,132,'drug',150,900,INK['pink'])+'</g><g style="mix-blend-mode:multiply">'+T(14,204,'medium',100,900,INK['cobalt'])+'</g>'
    return svg(b+m(18,236,'= a third thing',K,w=600),TINT['blush'])

SETS=[('Words','The piece\'s own words, set so the type does what the idea says. One device each: dissolving, cutting short, leaving letters out, a letter as a shape, blacking out, growing, stepping down, fading out, spreading apart, crowding, running off the edge, reversing out.',
 [(dissolve,'Why the research on supplements says low certainty'),(truncate,'Self-extinguishing maintenance'),(missing,'Guess before you look'),(bigx,'X Has Features. It Lacks Systems.'),(redact,'Alcohol blackouts'),(grow,'The counter-irritant spiral'),(step,'Why you can\'t see your own addiction'),(outline,'False Quiet'),(spread,'Typomora'),(curdle,'Whey protein in hot black coffee'),(endless,'Why people keep scrolling'),(fade3,'Ground blindness')]),
('Numbers','The chart, done the same way: the figures themselves are the picture, sized by what they say.',
 [(numbers,'Fred Hutch\'s HSV gene therapy'),(scale2,'Opioid deaths and overdose calls in Hamilton'),(multiple,'Paying to reach curious readers'),(ratio,'Temporary foreign workers and innovation')]),
('Graphs','A real plot, with the line and its words at poster weight.',
 [(g_dip,'Self-extinguishing maintenance'),(g_cross,'Opioid deaths and overdose calls in Hamilton'),(g_arch,'Why some people focus better with background noise'),(g_bars,'Guess before you look'),(g_bell,'Language models and idea diversity')]),
('Formulas','The piece\'s own formula, with the operators at full size.',
 [(f_scroll,'Why people keep scrolling'),(f_hunch,'Unverified hunches in AI-assisted work'),(f_greater,'Paying yourself to do your own tasks'),(f_overprint,'Pharmakrasis')]),
('Shapes','The poster, done the same way: one shape and the words, cropped by the frame.',
 [(disc,'X Has Features. It Lacks Systems.'),(dip,'Self-extinguishing maintenance'),(tittle,'Fire as a dialogue'),(twenty,'Why the research on supplements says low certainty')])]
css='body{margin:0;padding:34px 40px 44px;background:#eef1f5;font-family:Geist,sans-serif;color:#0b0c0f}h1{font-size:30px;letter-spacing:-.03em;margin:0 0 6px}p.lede{font-size:15px;color:#3a4150;max-width:86ch;margin:0 0 8px;line-height:1.5}.row{margin-top:28px}.row h2{font-size:19px;letter-spacing:-.02em;margin:0 0 4px}.row p{font-size:13.5px;color:#3a4150;margin:0 0 14px;max-width:100ch;line-height:1.45}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:22px 16px}figure{margin:0}.c{border-radius:10px;overflow:hidden;aspect-ratio:16/10}.c svg{display:block;width:100%;height:100%}figcaption{font-size:11.5px;color:#5d6370;margin-top:6px}.pal{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}.sw{width:92px;font-size:11px;color:#5d6370}.sw i{display:block;height:44px;border-radius:8px;margin-bottom:5px;border:1px solid rgba(0,0,0,.06)}.th{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.th .c{width:150px;border-radius:7px}'
out=f'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700;800;900&family=IBM+Plex+Mono:wght@400;500;600&display=swap"><style>{css}</style><h1>Type as image</h1><p class="lede">One family, five ways in: words, numbers, graphs, formulas, shapes. Every mark is the piece\'s own word or figure. Flat inks: black and white, six colours, six tints. No outlined type. The mark sits in the bottom right corner of every cover.</p>'
for name,desc,items in SETS:
    out+=f'<div class="row"><h2>{E(name)}</h2><p>{E(desc)}</p><div class="g">'+''.join(f'<figure><div class="c">{f()}</div><figcaption>{E(cap)}</figcaption></figure>' for f,cap in items)+'</div></div>'
out+='<div class="row"><h2>At thumbnail size</h2><div class="th">'+''.join(f'<div class="c">{f()}</div>' for _,_,items in SETS for f,_ in items[:6])+'</div></div>'
out+='<div class="row"><h2>The inks</h2><div class="pal">'+''.join(f'<div class="sw"><i style="background:{v}"></i>{k}</div>' for k,v in [('black',K),('white',W)]+list(INK.items())+list(TINT.items()))+'</div></div>'
open('cover-type.html','w').write(out)
